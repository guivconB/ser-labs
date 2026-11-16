import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PrivacidadePage } from './PrivacidadePage.jsx';
import { TermosPage } from './TermosPage.jsx';

describe('Páginas legais (LGPD)', () => {
  it('renderiza a Política de Privacidade com seções da LGPD', () => {
    render(
      <MemoryRouter>
        <PrivacidadePage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /política de privacidade/i })).toBeInTheDocument();
    expect(screen.getByText(/lei nº 13\.709\/2018/i)).toBeInTheDocument();
    expect(screen.getByText(/direitos do titular/i)).toBeInTheDocument();
  });

  it('renderiza os Termos de Uso', () => {
    render(
      <MemoryRouter>
        <TermosPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /termos de uso/i })).toBeInTheDocument();
    expect(screen.getByText(/regras de utilização dos laboratórios/i)).toBeInTheDocument();
  });
});
