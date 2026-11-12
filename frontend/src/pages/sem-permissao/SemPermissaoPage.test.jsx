import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SemPermissaoPage } from './SemPermissaoPage.jsx';

describe('SemPermissaoPage', () => {
  it('mostra mensagem 403 e botão para o painel', () => {
    render(
      <MemoryRouter>
        <SemPermissaoPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /403/i })).toBeInTheDocument();
    expect(
      screen.getByText(/você não tem permissão para acessar esta página/i),
    ).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Ir para o painel' });
    expect(link).toHaveAttribute('href', '/painel');
  });
});
