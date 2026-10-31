import { render, screen } from '@testing-library/react';
import App from './App.jsx';

function renderAt(path) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

describe('App (rotas)', () => {
  it('renderiza a página inicial em "/"', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: /SERLabs - Frontend/i })).toBeInTheDocument();
  });

  it('renderiza a página de cadastro em "/registrar"', () => {
    renderAt('/registrar');
    expect(screen.getByRole('heading', { name: 'Registrar' })).toBeInTheDocument();
  });

  it('renderiza a página de login em "/login"', () => {
    renderAt('/login');
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('renderiza a página de senha esquecida em "/esqueci-senha"', () => {
    renderAt('/esqueci-senha');
    expect(screen.getByRole('heading', { name: 'Esqueci a senha' })).toBeInTheDocument();
  });

  it('renderiza a página 404 em rotas inexistentes', () => {
    renderAt('/rota-que-nao-existe');
    expect(screen.getByRole('heading', { name: /404/i })).toBeInTheDocument();
  });
});
