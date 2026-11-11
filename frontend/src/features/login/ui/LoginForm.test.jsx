import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LoginForm } from './LoginForm.jsx';
import { loginUser } from '../api/loginUser.js';

jest.mock('../api/loginUser.js');

function renderForm(props = {}) {
  return render(
    <MemoryRouter>
      <LoginForm registerPath="/registrar" forgotPasswordPath="/esqueci-senha" {...props} />
    </MemoryRouter>,
  );
}

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('LoginForm', () => {
  beforeEach(() => jest.resetAllMocks());

  it('mostra o aviso informativo quando recebe notice', () => {
    renderForm({ notice: 'Sua sessão expirou.' });
    expect(screen.getByRole('status')).toHaveTextContent('Sua sessão expirou.');
  });

  it('não mostra aviso por padrão', () => {
    renderForm();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('mostra o título e os links de apoio', () => {
    renderForm();
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Primeira vez?' })).toHaveAttribute(
      'href',
      '/registrar',
    );
    expect(screen.getByRole('link', { name: 'Esqueci a senha' })).toHaveAttribute(
      'href',
      '/esqueci-senha',
    );
  });

  it('exige e-mail e senha antes de enviar', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('Informe seu e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Informe sua senha.')).toBeInTheDocument();
    expect(loginUser).not.toHaveBeenCalled();
  });

  it('envia as credenciais e avisa o sucesso', async () => {
    loginUser.mockResolvedValue({ token: 'abc', user: { id: 1 } });
    const onLoggedIn = jest.fn();
    renderForm({ onLoggedIn });

    fill('Email', 'ana@escola.edu');
    fill('Senha', 'segredo123');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(onLoggedIn).toHaveBeenCalledWith({ token: 'abc', user: { id: 1 } }));
    expect(loginUser).toHaveBeenCalledWith({ email: 'ana@escola.edu', senha: 'segredo123' });
  });

  it('mostra o erro devolvido pelo servidor', async () => {
    loginUser.mockRejectedValue(new Error('Email ou senha inválidos'));
    renderForm();

    fill('Email', 'ana@escola.edu');
    fill('Senha', 'errada');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou senha inválidos');
  });
});
