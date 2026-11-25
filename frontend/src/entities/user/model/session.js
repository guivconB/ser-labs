import { clearSession, getToken, getUser, saveSession } from '@/shared/lib';
import { decodeJwtPayload } from '@/shared/lib/jwt.js';

// Regras da sessão (perfil e expiração). Onde ela fica guardada é com shared/lib/session.js,
// o mesmo armazenamento que o cliente HTTP usa para mandar o token no Authorization.

// Monta a sessão a partir da resposta do login ({ token, user }).
// Retorna null se o token não tiver data de expiração (exp) ou perfil.
export function createSession(token, user) {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return null;

  const perfil = payload.perfil ?? user?.perfil;
  if (!perfil) return null;

  return {
    token,
    expiresAt: payload.exp * 1000,
    user: {
      ...user,
      id: user?.id ?? payload.id,
      perfil,
      ...((user?.unidade_id ?? payload.unidade_id)
        ? { unidade_id: user?.unidade_id ?? payload.unidade_id }
        : {}),
    },
  };
}

export function isSessionExpired(session, now = Date.now()) {
  return !session || session.expiresAt <= now;
}

// Lê a sessão guardada; descarta se estiver inválida ou expirada
export function readStoredSession() {
  const token = getToken();
  if (!token) return null;

  const session = createSession(token, getUser());

  if (isSessionExpired(session)) {
    clearSession();
    return null;
  }

  return session;
}

export function storeSession(session) {
  saveSession({ token: session.token, user: session.user });
}

export function clearStoredSession() {
  clearSession();
}
