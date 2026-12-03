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

export function SessionProvider({ children, restoreSession }) {
  const [session, setSession] = useState(() => (restoreSession ? null : readStoredSession()));
  const [isRestoring, setIsRestoring] = useState(() => Boolean(restoreSession));
  // true quando o backend recusou o token (expirado ou conta inativada)
  const [sessionExpired, setSessionExpired] = useState(false);

  // Restaura sessão de forma assíncrona quando um restaurador customizado é fornecido
  useEffect(() => {
    if (!restoreSession) return undefined;

    let active = true;

    let result;
    try {
      result = Promise.resolve(restoreSession());
    } catch (error) {
      result = Promise.reject(error);
    }

    result
      .then((restored) => {
        if (!active) return;
        if (!restored || isSessionExpired(restored)) {
          clearStoredSession();
          setSession(null);
        } else {
          setSession(restored);
        }
      })
      .catch(() => {
        if (!active) return;
        clearStoredSession();
        setSession(null);
      })
      .finally(() => {
        if (active) setIsRestoring(false);
      });

    return () => {
      active = false;
    };
  }, [restoreSession]);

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

  // Alterna a unidade ativa na sessão quando o usuário possui acesso a múltiplas unidades
  const switchUnit = useCallback((unidadeId) => {
    const parsedId = Number(unidadeId);
    if (!Number.isSafeInteger(parsedId) || parsedId <= 0) return;

    setSession((current) => {
      if (!current?.user) return current;
      const unidades = Array.isArray(current.user.unidades) ? current.user.unidades : [];
      const selected = unidades.find((u) => Number(u.id) === parsedId) ?? null;

      const nextUser = {
        ...current.user,
        unidade_id: parsedId,
        ...(selected ? { unidade: selected } : {}),
        ...(selected?.perfil ? { perfil: selected.perfil } : {}),
        ...(selected?.area_id !== undefined ? { area_id: selected.area_id } : {}),
      };
      const next = { ...current, user: nextUser };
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
      isRestoring,
      sessionExpired,
      signIn,
      signOut,
      completePasswordChange,
      switchUnit,
    }),
    [session, isRestoring, sessionExpired, signIn, signOut, completePasswordChange, switchUnit],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
