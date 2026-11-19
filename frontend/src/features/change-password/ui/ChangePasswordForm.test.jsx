import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { changeOwnPassword, registrarConsentimentoLgpd } from '@/entities/user';
import {
  SENHA_ATUAL_TERMO,
  mapearErroDoBackend,
  validateChangePassword,
} from '../model/validation.js';
import { MODO } from '../model/modo.js';
import { ChangePasswordForm } from './ChangePasswordForm.jsx';

jest.mock('@/entities/user', () => ({
  changeOwnPassword: jest.fn(),
  registrarConsentimentoLgpd: jest.fn().mockResolvedValue({ message: 'ok' }),
}));

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function preencherValido() {
  fill('Senha temporária', 'temp-123456');
  fill('Nova senha', 'minha-senha-nova');
  fill('Confirmar nova senha', 'minha-senha-nova');
  fireEvent.click(screen.getByRole('checkbox'));
}

function erroDoBackend(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

describe('validateChangePassword', () => {
  const valido = { senhaAtual: 'temp', senhaNova: 'senha-nova-1', confirmarSenha: 'senha-nova-1' };

  it('aceita valores válidos', () => {
    expect(validateChangePassword(valido)).toEqual({});
  });

  it.each([
    ['sem senha temporária', { senhaAtual: '' }, 'senhaAtual'],
    ['nova senha curta', { senhaNova: 'curta', confirmarSenha: 'curta' }, 'senhaNova'],
    ['nova senha longa demais', { senhaNova: 'x'.repeat(73), confirmarSenha: 'x' }, 'senhaNova'],
    ['nova igual à temporária', { senhaAtual: 'igual-123', senhaNova: 'igual-123' }, 'senhaNova'],
    ['confirmação diferente', { confirmarSenha: 'outra-coisa' }, 'confirmarSenha'],
  ])('rejeita %s', (_caso, override, campo) => {
    expect(validateChangePassword({ ...valido, ...override })).toHaveProperty(campo);
  });
});

describe('validateChangePassword na página Minha conta (senha atual)', () => {
  const termo = SENHA_ATUAL_TERMO.CONTA;

  it('usa "senha atual" nas mensagens', () => {
    const vazia = validateChangePassword(
      { senhaAtual: '', senhaNova: 'igual-1234', confirmarSenha: 'igual-1234' },
      termo,
    );
    expect(vazia.senhaAtual).toBe('Informe a senha atual.');

    const igual = validateChangePassword(
      { senhaAtual: 'igual-1234', senhaNova: 'igual-1234', confirmarSenha: 'igual-1234' },
      termo,
    );
    expect(igual.senhaNova).toBe('A nova senha deve ser diferente da senha atual.');
  });

  it('aceita 8 e 72 caracteres e rejeita 7 e 73', () => {
    const checar = (tamanho) =>
      validateChangePassword(
        {
          senhaAtual: 'atual-123',
          senhaNova: 'x'.repeat(tamanho),
          confirmarSenha: 'x'.repeat(tamanho),
        },
        termo,
      ).senhaNova;

    expect(checar(7)).toMatch(/ao menos 8/);
    expect(checar(8)).toBeUndefined();
    expect(checar(72)).toBeUndefined();
    expect(checar(73)).toMatch(/no máximo 72/);
  });
});

describe('mapearErroDoBackend', () => {
  it('leva "Senha atual incorreta" (400) para o campo da senha atual', () => {
    expect(mapearErroDoBackend(erroDoBackend('Senha atual incorreta'))).toMatchObject({
      field: 'senhaAtual',
      message: 'Senha atual incorreta',
    });
  });

  it.each([
    'A nova senha deve ser diferente da senha atual',
    'A nova senha deve ter entre 8 e 72 caracteres',
  ])('leva "%s" (400) para o campo da nova senha', (message) => {
    expect(mapearErroDoBackend(erroDoBackend(message))).toMatchObject({ field: 'senhaNova' });
  });

  it('deixa como aviso geral o que não tem campo (obrigatórias, 500, rede)', () => {
    const obrigatorias = 'senha_atual e senha_nova são obrigatórias';
    expect(mapearErroDoBackend(erroDoBackend(obrigatorias))).toEqual({ message: obrigatorias });
    expect(mapearErroDoBackend(erroDoBackend('Algo deu errado', 500))).toEqual({
      message: 'Algo deu errado',
    });
    expect(mapearErroDoBackend(erroDoBackend('Sem conexão', 0))).toEqual({
      message: 'Sem conexão',
    });
  });

  it('um 500 nunca vai para um campo, mesmo que a mensagem cite a senha atual', () => {
    expect(mapearErroDoBackend(erroDoBackend('Senha atual incorreta', 500)).field).toBeUndefined();
  });
});

describe('ChangePasswordForm', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    registrarConsentimentoLgpd.mockResolvedValue({ message: 'ok' });
  });

  it('mostra erros de validação e não chama a API', () => {
    render(<ChangePasswordForm />);

    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(screen.getByText('Informe a senha temporária recebida.')).toBeInTheDocument();
    expect(screen.getByText('Informe a nova senha.')).toBeInTheDocument();
    expect(changeOwnPassword).not.toHaveBeenCalled();
  });

  it('envia a troca e avisa quem usa o formulário', async () => {
    changeOwnPassword.mockResolvedValue({ message: 'ok' });
    const onChanged = jest.fn();
    render(<ChangePasswordForm onChanged={onChanged} />);

    preencherValido();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(changeOwnPassword).toHaveBeenCalledWith({
      senha_atual: 'temp-123456',
      senha_nova: 'minha-senha-nova',
    });
  });

  it('exibe a mensagem do backend quando a senha temporária está errada', async () => {
    changeOwnPassword.mockRejectedValue(new Error('Senha atual incorreta'));
    const onChanged = jest.fn();
    render(<ChangePasswordForm onChanged={onChanged} />);

    preencherValido();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Senha atual incorreta');
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('o botão Sair chama onSignOut', () => {
    const onSignOut = jest.fn();
    render(<ChangePasswordForm onSignOut={onSignOut} />);

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));

    expect(onSignOut).toHaveBeenCalled();
  });

  it('marca o erro 400 de senha incorreta no campo da senha temporária', async () => {
    changeOwnPassword.mockRejectedValue(erroDoBackend('Senha atual incorreta'));
    render(<ChangePasswordForm />);

    preencherValido();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Senha temporária')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(screen.getByLabelText('Nova senha')).not.toHaveAttribute('aria-invalid');
  });

  it('o botão Mostrar alterna a visibilidade só do campo ao lado', () => {
    render(<ChangePasswordForm />);

    const nova = screen.getByLabelText('Nova senha');
    expect(nova).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar nova senha' }));
    expect(nova).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Confirmar nova senha')).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar nova senha' }));
    expect(nova).toHaveAttribute('type', 'password');
  });

  describe('modo Minha conta', () => {
    function preencherConta(atual = 'senha-atual-1') {
      fill('Senha atual', atual);
      fill('Nova senha', 'minha-senha-nova');
      fill('Confirmar nova senha', 'minha-senha-nova');
    }

    it('mostra só os campos, com "Senha atual", sem título de primeiro acesso e sem Sair', () => {
      render(<ChangePasswordForm modo={MODO.CONTA} onSignOut={jest.fn()} />);

      expect(screen.getByLabelText('Senha atual')).toBeInTheDocument();
      expect(screen.getByLabelText('Nova senha')).toBeInTheDocument();
      expect(screen.getByLabelText('Confirmar nova senha')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Alterar senha' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument();
      expect(screen.queryByText('Defina sua senha')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Senha atual')).not.toHaveFocus();
    });

    it('valida no cliente sem chamar a API (vazio, curta, igual à atual, confirmação)', () => {
      render(<ChangePasswordForm modo={MODO.CONTA} />);

      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
      expect(screen.getByText('Informe a senha atual.')).toBeInTheDocument();
      expect(screen.getByText('Informe a nova senha.')).toBeInTheDocument();

      fill('Senha atual', 'senha-atual-1');
      fill('Nova senha', 'curta');
      fill('Confirmar nova senha', 'curta');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
      expect(screen.getByText(/ao menos 8 caracteres/)).toBeInTheDocument();

      fill('Nova senha', 'senha-atual-1');
      fill('Confirmar nova senha', 'outra-coisa-1');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
      expect(
        screen.getByText('A nova senha deve ser diferente da senha atual.'),
      ).toBeInTheDocument();
      expect(screen.getByText('As senhas não coincidem.')).toBeInTheDocument();

      expect(changeOwnPassword).not.toHaveBeenCalled();
    });

    it('no sucesso chama a API, avisa onChanged e limpa os três campos', async () => {
      changeOwnPassword.mockResolvedValue({ message: 'ok' });
      const onChanged = jest.fn();
      render(<ChangePasswordForm modo={MODO.CONTA} onChanged={onChanged} />);

      preencherConta();
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
      expect(changeOwnPassword).toHaveBeenCalledWith({
        senha_atual: 'senha-atual-1',
        senha_nova: 'minha-senha-nova',
      });
      expect(screen.getByLabelText('Senha atual')).toHaveValue('');
      expect(screen.getByLabelText('Nova senha')).toHaveValue('');
      expect(screen.getByLabelText('Confirmar nova senha')).toHaveValue('');
    });

    it('400 de senha atual errada aparece no campo da senha atual e mantém o que foi digitado', async () => {
      changeOwnPassword.mockRejectedValue(erroDoBackend('Senha atual incorreta'));
      const onChanged = jest.fn();
      render(<ChangePasswordForm modo={MODO.CONTA} onChanged={onChanged} />);

      preencherConta('errada-123');
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      const campo = screen.getByLabelText('Senha atual');
      await waitFor(() => expect(campo).toHaveAttribute('aria-invalid', 'true'));
      expect(screen.getByRole('alert')).toHaveTextContent('Senha atual incorreta');
      expect(campo).toHaveValue('errada-123');
      expect(screen.getByLabelText('Nova senha')).toHaveValue('minha-senha-nova');
      expect(onChanged).not.toHaveBeenCalled();
    });

    it('400 de nova senha igual à atual (vinda do backend) aparece no campo da nova senha', async () => {
      changeOwnPassword.mockRejectedValue(
        erroDoBackend('A nova senha deve ser diferente da senha atual'),
      );
      render(<ChangePasswordForm modo={MODO.CONTA} />);

      preencherConta();
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      await waitFor(() =>
        expect(screen.getByLabelText('Nova senha')).toHaveAttribute('aria-invalid', 'true'),
      );
      expect(screen.getByLabelText('Senha atual')).not.toHaveAttribute('aria-invalid');
    });

    it('erro sem campo (500) vira aviso geral do formulário', async () => {
      changeOwnPassword.mockRejectedValue(erroDoBackend('Algo deu errado do nosso lado.', 500));
      render(<ChangePasswordForm modo={MODO.CONTA} />);

      preencherConta();
      fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Algo deu errado do nosso lado.');
      expect(screen.getByLabelText('Senha atual')).not.toHaveAttribute('aria-invalid');
    });
  });
});
