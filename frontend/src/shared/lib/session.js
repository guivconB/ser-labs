const TOKEN_KEY = 'serlabs.token';
const USER_KEY = 'serlabs.user';

// O armazenamento pode estar bloqueado (janela anônima, por exemplo); nesse caso a sessão
// vale só até recarregar a página.
function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // sem armazenamento disponível
  }
}

// user: { id, nome, email, perfil }, como devolvido por POST /api/users/login
export function saveSession({ token, user }) {
  write(TOKEN_KEY, token);
  write(USER_KEY, JSON.stringify(user));
}

export function getToken() {
  return read(TOKEN_KEY);
}

export function getUser() {
  try {
    return JSON.parse(read(USER_KEY));
  } catch {
    return null;
  }
}

export function getActiveUnitId() {
  const user = getUser();
  const unitId = user?.unidade_id ?? user?.unidade?.id;
  const parsed = Number(unitId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function clearSession() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // sem armazenamento disponível
  }
}
