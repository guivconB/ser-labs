import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Button } from './Button.jsx';

describe('Button', () => {
  it('sem "to", é um botão comum com a variante padrão', () => {
    render(<Button>Salvar</Button>);
    const botao = screen.getByRole('button', { name: 'Salvar' });
    expect(botao).toHaveAttribute('type', 'button');
    expect(botao).toHaveClass('ui-button', 'ui-button--primary');
  });

  it('com "to", vira um link para a rota', () => {
    render(
      <MemoryRouter>
        <Button to="/login">Entrar</Button>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
  });

  it('aplica a classe da variante', () => {
    render(
      <MemoryRouter>
        <Button to="/login" variant="outline">
          Técnico
        </Button>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Técnico' })).toHaveClass('ui-button--outline');
  });
});
