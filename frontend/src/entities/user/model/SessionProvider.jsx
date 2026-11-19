import { useCallback, useEffect, useMemo, useState } from 'react';
import { SESSION_EXPIRED_EVENT } from '@/shared/api';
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
  // true quando o backend recusou o token (expirado ou conta inativada)
  const [sessionExpired, setSessionExpired] = useState(false);

  const signOut = useCallback(() => {
    clearStoredSession();
    setSession(null);
  }, []);

  // Depois de trocar a senha temporária, libera o acesso ao restante do app
  const completePasswordChange = useCallback(() => {
    setSession((current) => {
      if (!current) return current;
      const next = { ...current, user: { ...current.user, must_change_password: false } };
      storeSession(next);
      return next;
    });
  }, []);

  // Recebe a resposta do login ({ token, user }) e inicia a sessão
  const signIn = useCallback(({ token, user }) => {
    const next = createSession(token, user);

    if (isSessionExpired(next)) {
      throw new Error('Não foi possível iniciar a sessão. Tente entrar novamente.');
    }

    storeSession(next);
    setSession(next);
    setSessionExpired(false);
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

  // O cliente HTTP já limpou o armazenamento; aqui zera a sessão em memória
  useEffect(() => {
    function handleExpired() {
      setSession(null);
      setSessionExpired(true);
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired);
  }, []);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session),
      sessionExpired,
      signIn,
      signOut,
      completePasswordChange,
    }),
    [session, sessionExpired, signIn, signOut, completePasswordChange],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
