import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { changeOwnPassword } from '@/entities/user';
import { validateChangePassword } from '../model/validation.js';
import { ChangePasswordForm } from './ChangePasswordForm.jsx';

jest.mock('@/entities/user', () => ({ changeOwnPassword: jest.fn() }));

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function preencherValido() {
  fill('Senha temporária', 'temp-123456');
  fill('Nova senha', 'minha-senha-nova');
  fill('Confirmar nova senha', 'minha-senha-nova');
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

describe('ChangePasswordForm', () => {
  beforeEach(() => jest.resetAllMocks());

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
});
