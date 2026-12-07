import { useCallback, useEffect, useMemo, useState } from 'react';
import { SESSION_EXPIRED_EVENT } from '@/shared/api';
import { logoutUser } from '../api/userApi.js';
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

  const clearLocalSession = useCallback(() => {
    clearStoredSession();
    setSession(null);
  }, []);

  const signOut = useCallback(() => {
    // Registra o logout no histórico de atividades antes de limpar o token local.
    // É best-effort: nunca impede o encerramento da sessão no navegador.
    if (typeof fetch === 'function' && readStoredSession()?.token) {
      Promise.resolve(logoutUser()).catch(() => {});
    }
    clearLocalSession();
  }, [clearLocalSession]);

  // Depois de trocar a senha temporária, libera o acesso ao restante do app
  const completePasswordChange = useCallback(() => {
    setSession((current) => {
      if (!current) return current;
      const next = { ...current, user: { ...current.user, must_change_password: false } };
      storeSession(next);
      return next;
    });
  }, []);

  // Atualiza dados do usuário logado na sessão (ex.: edição de perfil em /minha-conta)
  const updateSessionUser = useCallback((updates) => {
    if (!updates || typeof updates !== 'object') return;

    setSession((current) => {
      if (!current?.user) return current;
      const next = {
        ...current,
        user: {
          ...current.user,
          ...updates,
        },
      };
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
      clearLocalSession,
      Math.min(Math.max(session.expiresAt - Date.now(), 0), MAX_TIMEOUT_MS),
    );
    return () => clearTimeout(timeoutId);
  }, [session, clearLocalSession]);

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
      updateSessionUser,
      switchUnit,
    }),
    [
      session,
      sessionExpired,
      signIn,
      signOut,
      completePasswordChange,
      updateSessionUser,
      switchUnit,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
