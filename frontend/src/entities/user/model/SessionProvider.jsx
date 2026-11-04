import { useCallback, useEffect, useMemo, useState } from 'react';
import { SessionContext } from './SessionContext.js';
import {
  clearStoredSession,
  createSession,
  isSessionExpired,
  readStoredSession,
  storeSession,
} from './session.js';

// setTimeout não aceita atrasos maiores que ~24,8 dias
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export function SessionProvider({ children }) {
  const [session, setSession] = useState(readStoredSession);

  const signOut = useCallback(() => {
    clearStoredSession();
    setSession(null);
  }, []);

  // Recebe a resposta do login ({ token, user }) e inicia a sessão
  const signIn = useCallback(({ token, user }) => {
    const next = createSession(token, user);

    if (isSessionExpired(next)) {
      throw new Error('Não foi possível iniciar a sessão. Tente entrar novamente.');
    }

    storeSession(next);
    setSession(next);
    return next;
  }, []);

  // Encerra a sessão sozinho quando o token expira (o backend emite tokens de 8h)
  useEffect(() => {
    if (!session) return undefined;

    const timeoutId = setTimeout(
      signOut,
      Math.min(Math.max(session.expiresAt - Date.now(), 0), MAX_TIMEOUT_MS),
    );
    return () => clearTimeout(timeoutId);
  }, [session, signOut]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session),
      signIn,
      signOut,
    }),
    [session, signIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
