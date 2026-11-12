import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useSession } from '@/entities/user';
import { NaoEncontradaPage } from './NaoEncontradaPage.jsx';

jest.mock('@/entities/user', () => ({
  useSession: jest.fn(),
}));

describe('NaoEncontradaPage', () => {
  it('mostra mensagem 404 e botão para o início quando deslogado', () => {
    useSession.mockReturnValue({ isAuthenticated: false });

    render(
      <MemoryRouter>
        <NaoEncontradaPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /404/i })).toBeInTheDocument();
    expect(screen.getByText(/página que você está procurando não existe/i)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Ir para o início' });
    expect(link).toHaveAttribute('href', '/');
  });

  it('botão aponta para "/painel" quando logado', () => {
    useSession.mockReturnValue({ isAuthenticated: true });

    render(
      <MemoryRouter>
        <NaoEncontradaPage />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: 'Ir para o início' });
    expect(link).toHaveAttribute('href', '/painel');
  });
});
