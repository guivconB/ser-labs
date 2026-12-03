import { act, render, screen } from '@testing-library/react';
import { getToken, getUser } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { SessionProvider } from './SessionProvider.jsx';
import { useSession } from './useSession.js';

function Probe() {
  const { user, isAuthenticated, signIn, signOut, updateSessionUser } = useSession();
  return (
    <div>
      <p>{isAuthenticated ? `logado: ${user.nome} (${user.perfil})` : 'deslogado'}</p>
      <button
        onClick={() =>
          signIn({
            token: makeToken({ id: 3, perfil: 'TECNICO', exp: Math.floor(Date.now() / 1000) + 60 }),
            user: { id: 3, nome: 'Carla' },
          })
        }
      >
        entrar
      </button>
      <button onClick={() => updateSessionUser({ nome: 'Carla Atualizada', turno: 'TARDE' })}>
        atualizar
      </button>
      <button onClick={signOut}>sair</button>
    </div>
  );
}

describe('SessionProvider', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => jest.useRealTimers());

  it('entra, mantém no navegador e sai', () => {
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    expect(screen.getByText('deslogado')).toBeInTheDocument();

    act(() => screen.getByText('entrar').click());
    expect(screen.getByText('logado: Carla (TECNICO)')).toBeInTheDocument();
    expect(getToken()).not.toBeNull();

    act(() => screen.getByText('atualizar').click());
    expect(screen.getByText('logado: Carla Atualizada (TECNICO)')).toBeInTheDocument();
    expect(getUser().nome).toBe('Carla Atualizada');
    expect(getUser().turno).toBe('TARDE');
    expect(getToken()).not.toBeNull();

    act(() => screen.getByText('sair').click());
    expect(screen.getByText('deslogado')).toBeInTheDocument();
    expect(getToken()).toBeNull();
  });

  it('sai sozinho quando o token expira', () => {
    jest.useFakeTimers();
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );

    act(() => screen.getByText('entrar').click());
    expect(screen.getByText(/logado: Carla/)).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(61 * 1000));
    expect(screen.getByText('deslogado')).toBeInTheDocument();
  });

  it('acusa uso fora do provider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(
      'useSession precisa estar dentro de <SessionProvider>.',
    );
    spy.mockRestore();
  });
});
