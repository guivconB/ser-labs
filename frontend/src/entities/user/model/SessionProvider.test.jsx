import { act, render, screen } from '@testing-library/react';
import { getToken } from '@/shared/lib';
import { makeToken } from '@/shared/lib/testing/makeToken.js';
import { SessionProvider } from './SessionProvider.jsx';
import { useSession } from './useSession.js';

function Probe() {
  const { user, isAuthenticated, signIn, signOut } = useSession();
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

  it('expõe isRestoring=true enquanto restoreSession assíncrono não termina', async () => {
    let resolver;
    const restoreSession = jest.fn(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );

    function RestoreProbe() {
      const { isRestoring, isAuthenticated, user } = useSession();
      if (isRestoring) return <p>restaurando</p>;
      return <p>{isAuthenticated ? `restaurado: ${user.nome}` : 'sem sessão'}</p>;
    }

    render(
      <SessionProvider restoreSession={restoreSession}>
        <RestoreProbe />
      </SessionProvider>,
    );

    expect(screen.getByText('restaurando')).toBeInTheDocument();

    await act(async () => {
      resolver({
        token: makeToken({ id: 3, perfil: 'TECNICO' }),
        expiresAt: Date.now() + 60_000,
        user: { id: 3, nome: 'Carla', perfil: 'TECNICO' },
      });
    });

    expect(screen.getByText('restaurado: Carla')).toBeInTheDocument();
  });
});
