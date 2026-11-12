import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { COOKIE_CONSENT_KEY } from '@/shared/lib';
import { CookieBanner } from './CookieBanner.jsx';

describe('CookieBanner', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exibe o banner quando não há consentimento salvo e oculta após aceitar', () => {
    render(
      <MemoryRouter>
        <CookieBanner />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('region', { name: /aviso de privacidade e armazenamento local/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /aceitar todos/i }));

    expect(
      screen.queryByRole('region', { name: /aviso de privacidade e armazenamento local/i }),
    ).not.toBeInTheDocument();

    const salvo = JSON.parse(window.localStorage.getItem(COOKIE_CONSENT_KEY));
    expect(salvo.essencial).toBe(true);
    expect(salvo.preferencias).toBe(true);
  });

  it('permite configurar e salvar apenas essenciais', () => {
    render(
      <MemoryRouter>
        <CookieBanner />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /configurar/i }));
    expect(screen.getByText(/armazenamento essencial/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /apenas essenciais/i }));

    const salvo = JSON.parse(window.localStorage.getItem(COOKIE_CONSENT_KEY));
    expect(salvo.essencial).toBe(true);
    expect(salvo.preferencias).toBe(false);
  });
});
