import { decodeJwtPayload } from '@/shared/lib/jwt.js';

const STORAGE_KEY = 'serlabs.session';

// Monta a sessão a partir da resposta do login ({ token, user }).
// Retorna null se o token não tiver data de expiração (exp) ou perfil.
export function createSession(token, user = {}) {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return null;

  const perfil = payload.perfil ?? user.perfil;
  if (!perfil) return null;

  return {
    token,
    expiresAt: payload.exp * 1000,
    user: { ...user, id: user.id ?? payload.id, perfil },
  };
}

export function isSessionExpired(session, now = Date.now()) {
  return !session || session.expiresAt <= now;
}

// O armazenamento pode estar bloqueado (janela anônima, por exemplo); nesse caso a sessão
// vale só até recarregar a página.
export function readStoredSession() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const stored = JSON.parse(raw);
    const session = createSession(stored.token, stored.user);

    if (isSessionExpired(session)) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

export function storeSession(session) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token: session.token, user: session.user }),
    );
  } catch {
    // sem armazenamento disponível
  }
}

export function clearStoredSession() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // sem armazenamento disponível
  }
}
