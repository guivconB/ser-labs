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

  it('renderiza a página 404 em rotas inexistentes', () => {
    renderAt('/rota-que-nao-existe');
    expect(screen.getByRole('heading', { name: /404/i })).toBeInTheDocument();
  });
});
