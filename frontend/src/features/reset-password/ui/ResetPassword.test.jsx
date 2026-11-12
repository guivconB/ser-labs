import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { post } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import {
  ESQUECI_SENHA_ENDPOINT,
  MOCK_TOKEN_EXPIRADO,
  REDEFINIR_SENHA_ENDPOINT,
  requestPasswordReset,
  resetPassword,
} from '../api/resetPassword.js';
import { mapearErroDoBackend, validateEmail, validateNewPassword } from '../model/validation.js';
import { ForgotPasswordForm } from './ForgotPasswordForm.jsx';
import { ResetPasswordForm } from './ResetPasswordForm.jsx';

jest.mock('@/shared/api', () => ({
  ...jest.requireActual('@/shared/api'),
  post: jest.fn(),
}));

// O Jest do frontend não zera os mocks sozinho entre um teste e outro.
beforeEach(() => {
  post.mockReset();
});

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function erroDoBackend(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

describe('validação', () => {
  it.each([
    ['', 'Informe seu e-mail.'],
    ['   ', 'Informe seu e-mail.'],
    ['sem-arroba', 'Informe um e-mail válido.'],
    ['a@b', 'Informe um e-mail válido.'],
    [' maria@faculdade.edu.br ', ''],
  ])('validateEmail(%p)', (email, esperado) => {
    expect(validateEmail(email)).toBe(esperado);
  });

  it('aceita 8 e 72 caracteres e rejeita 7 e 73', () => {
    const checar = (tamanho) =>
      validateNewPassword({ senhaNova: 'x'.repeat(tamanho), confirmarSenha: 'x'.repeat(tamanho) });

    expect(checar(8)).toEqual({});
    expect(checar(72)).toEqual({});
    expect(checar(7).senhaNova).toMatch(/ao menos 8/);
    expect(checar(73).senhaNova).toMatch(/no máximo 72/);
  });

  it('exige a nova senha e a confirmação igual', () => {
    expect(validateNewPassword({ senhaNova: '', confirmarSenha: '' })).toEqual({
      senhaNova: 'Informe a nova senha.',
      confirmarSenha: 'Confirme a nova senha.',
    });
    expect(
      validateNewPassword({ senhaNova: 'senha-nova-1', confirmarSenha: 'outra-coisa' }),
    ).toEqual({ confirmarSenha: 'As senhas não coincidem.' });
  });

  it('separa link inválido, erro da senha e erro geral', () => {
    expect(mapearErroDoBackend(erroDoBackend('Link de redefinição inválido ou expirado'))).toEqual({
      linkInvalido: true,
      message: 'Link de redefinição inválido ou expirado',
    });
    expect(
      mapearErroDoBackend(erroDoBackend('A nova senha deve ter entre 8 e 72 caracteres')),
    ).toEqual({ field: 'senhaNova', message: 'A nova senha deve ter entre 8 e 72 caracteres' });
    expect(mapearErroDoBackend(erroDoBackend('token é obrigatório'))).toEqual({
      message: 'token é obrigatório',
    });
    expect(mapearErroDoBackend(erroDoBackend('Erro interno no servidor.', 500))).toEqual({
      message: 'Erro interno no servidor.',
    });
    expect(mapearErroDoBackend(undefined)).toEqual({
      message: 'Não foi possível redefinir a senha. Tente novamente.',
    });
  });
});

describe('api', () => {
  afterEach(() => {
    env.useMocks = false;
    jest.useRealTimers();
  });

  it('pede o link com o email sem espaços', async () => {
    post.mockResolvedValue({ message: 'ok' });

    await requestPasswordReset('  maria@faculdade.edu.br ');

    expect(post).toHaveBeenCalledWith(ESQUECI_SENHA_ENDPOINT, { email: 'maria@faculdade.edu.br' });
  });

  it('envia o token e a senha no formato do backend', async () => {
    post.mockResolvedValue({ message: 'ok' });

    await resetPassword({ token: 'abc', senhaNova: 'senha-nova-1' });

    expect(post).toHaveBeenCalledWith(REDEFINIR_SENHA_ENDPOINT, {
      token: 'abc',
      senha_nova: 'senha-nova-1',
    });
  });

  it('no modo mock não chama o backend e simula o link vencido', async () => {
    env.useMocks = true;
    jest.useFakeTimers();

    const pedido = requestPasswordReset('maria@faculdade.edu.br');
    const troca = resetPassword({ token: 'qualquer', senhaNova: 'senha-nova-1' });
    const vencido = resetPassword({ token: MOCK_TOKEN_EXPIRADO, senhaNova: 'senha-nova-1' });
    const falha = expect(vencido).rejects.toMatchObject({ status: 400 });
    await jest.runAllTimersAsync();

    await expect(pedido).resolves.toHaveProperty('message');
    await expect(troca).resolves.toEqual({ message: 'Senha redefinida com sucesso' });
    await falha;
    expect(post).not.toHaveBeenCalled();
  });
});

describe('ForgotPasswordForm', () => {
  function renderForm() {
    return render(
      <MemoryRouter>
        <ForgotPasswordForm loginPath="/login" />
      </MemoryRouter>,
    );
  }

  it('valida o email antes de chamar o backend', () => {
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Enviar link' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe seu e-mail.');

    fill('Email', 'sem-arroba');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar link' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um e-mail válido.');
    expect(post).not.toHaveBeenCalled();
  });

  it('envia o pedido e mostra a confirmação com o email informado', async () => {
    post.mockResolvedValue({ message: 'ok' });
    renderForm();

    fill('Email', 'maria@faculdade.edu.br');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar link' }));

    expect(await screen.findByRole('heading', { name: 'Confira seu e-mail' })).toBeInTheDocument();
    expect(screen.getByText('maria@faculdade.edu.br')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar para o login' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(post).toHaveBeenCalledWith(ESQUECI_SENHA_ENDPOINT, { email: 'maria@faculdade.edu.br' });
  });

  it('mostra o erro e mantém o formulário quando o envio falha', async () => {
    post.mockRejectedValue(erroDoBackend('Erro interno no servidor.', 500));
    renderForm();

    fill('Email', 'maria@faculdade.edu.br');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar link' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno no servidor.');
    expect(screen.getByRole('heading', { name: 'Esqueci a senha' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviar link' })).toBeEnabled());
  });

  it('usa uma mensagem padrão quando o erro vem sem texto', async () => {
    post.mockRejectedValue({});
    renderForm();

    fill('Email', 'maria@faculdade.edu.br');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar link' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível enviar o link');
  });
});

describe('ResetPasswordForm', () => {
  function renderForm(props = {}) {
    const onDone = jest.fn();
    render(
      <MemoryRouter>
        <ResetPasswordForm
          token="token-do-link"
          forgotPasswordPath="/esqueci-senha"
          loginPath="/login"
          onDone={onDone}
          {...props}
        />
      </MemoryRouter>,
    );
    return { onDone };
  }

  function preencher(senha = 'senha-nova-123', confirmacao = senha) {
    fill('Nova senha', senha);
    fill('Confirmar nova senha', confirmacao);
  }

  it('sem token, avisa que o link é inválido e oferece pedir outro', () => {
    renderForm({ token: '' });

    expect(screen.getByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pedir um novo link' })).toHaveAttribute(
      'href',
      '/esqueci-senha',
    );
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument();
  });

  it('valida os campos antes de chamar o backend', () => {
    const { onDone } = renderForm();

    preencher('curta', 'curta');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));
    expect(screen.getByText('A nova senha deve ter ao menos 8 caracteres.')).toBeInTheDocument();

    preencher('senha-nova-123', 'outra-coisa');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));
    expect(screen.getByText('As senhas não coincidem.')).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('troca a senha com o token do link e avisa quem chamou', async () => {
    post.mockResolvedValue({ message: 'Senha redefinida com sucesso' });
    const { onDone } = renderForm();

    preencher();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith(REDEFINIR_SENHA_ENDPOINT, {
      token: 'token-do-link',
      senha_nova: 'senha-nova-123',
    });
  });

  it('quando o backend recusa o link, troca o formulário pelo aviso', async () => {
    post.mockRejectedValue(erroDoBackend('Link de redefinição inválido ou expirado'));
    const { onDone } = renderForm();

    preencher();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('mostra no campo o erro de senha devolvido pelo backend', async () => {
    post.mockRejectedValue(erroDoBackend('A nova senha deve ter entre 8 e 72 caracteres'));
    renderForm();

    preencher();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(
      await screen.findByText('A nova senha deve ter entre 8 e 72 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Nova senha')).toHaveAttribute('aria-invalid', 'true');
  });

  it('mostra erro geral quando o servidor falha e permite tentar de novo', async () => {
    post.mockRejectedValue(erroDoBackend('Erro interno no servidor.', 500));
    renderForm();

    preencher();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(await screen.findByText('Erro interno no servidor.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Salvar nova senha' })).toBeEnabled(),
    );
  });

  it('permite mostrar e ocultar a senha digitada', () => {
    renderForm();

    const campo = screen.getByLabelText('Nova senha');
    expect(campo).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar nova senha' }));
    expect(campo).toHaveAttribute('type', 'text');
  });
});
