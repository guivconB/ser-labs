import { clearSession, getActiveUnitId, getToken } from '@/shared/lib';

// Disparado quando o backend recusa o token (expirado ou conta inativada).
// O App escuta este evento para zerar a sessão em memória e voltar ao login.
export const SESSION_EXPIRED_EVENT = 'serlabs:session-expired';

// No login, 401 significa só "email ou senha inválidos": quem trata é o formulário.
function isAuthRoute(path) {
  return path.includes('/login');
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(method, path, body) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = {};
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const activeUnitId = getActiveUnitId();
  if (activeUnitId) headers['X-Unidade-Id'] = String(activeUnitId);

  let response;

  try {
    response = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.',
      0,
    );
  }

  const data = await response.json().catch(() => null);

  if (response.status === 401 && token && !isAuthRoute(path)) {
    clearSession();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  if (!response.ok) {
    throw new ApiError(
      data?.error ?? 'Algo deu errado do nosso lado. Tente novamente em instantes.',
      response.status,
    );
  }

  return data;
}

// Em desenvolvimento, o Vite encaminha "/api" para o backend (veja vite.config.js).
// Quando há sessão salva, o token vai automaticamente no cabeçalho Authorization.
export async function get(path) {
  return request('GET', path);
}

export async function post(path, body) {
  return request('POST', path, body);
}

export async function put(path, body) {
  return request('PUT', path, body);
}

export async function patch(path, body) {
  return request('PATCH', path, body);
}

export async function del(path, body) {
  return request('DELETE', path, body);
}

export async function getBlob(path) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const activeUnitId = getActiveUnitId();
  if (activeUnitId) headers['X-Unidade-Id'] = String(activeUnitId);

  let response;
  try {
    response = await fetch(path, { method: 'GET', headers });
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente de novo.',
      0,
    );
  }

  if (response.status === 401 && token && !isAuthRoute(path)) {
    clearSession();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.error ?? 'Não foi possível baixar o arquivo.', response.status);
  }

  return await response.blob();
}
