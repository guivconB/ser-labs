import { del, get, post, put } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { normalizeUser } from '../model/normalizeUser.js';
import { readStoredSession } from '../model/session.js';

export const USERS_ENDPOINT = '/api/users';

export async function listUsers() {
  if (env.useMocks) {
    const { mockListUsers } = await import('./userApi.mock.js');
    return mockListUsers();
  }
  const response = await get(USERS_ENDPOINT);
  if (Array.isArray(response?.data)) {
    return {
      ...response,
      data: response.data.map(normalizeUser),
    };
  }
  if (Array.isArray(response)) {
    return response.map(normalizeUser);
  }
  return response;
}

export async function getUser(id) {
  if (env.useMocks) {
    const { mockGetUser } = await import('./userApi.mock.js');
    return mockGetUser(id);
  }
  const response = await get(`${USERS_ENDPOINT}/${id}`);
  if (response?.data) {
    return {
      ...response,
      data: normalizeUser(response.data),
    };
  }
  return normalizeUser(response);
}

// Dados do próprio usuário logado: GET /api/users/:id com o id da sessão.
// O backend libera esta rota para o próprio usuário (e para a Coordenação).
export async function getMeuPerfil() {
  const id = readStoredSession()?.user?.id;
  if (!id) throw new Error('Não encontramos a sua sessão. Entre novamente.');

  const response = await getUser(id);
  return response?.data ?? response;
}

export async function createUser(userData) {
  if (env.useMocks) {
    const { mockCreateUser } = await import('./userApi.mock.js');
    return mockCreateUser(userData);
  }

  const payload = {
    nome: userData.nome?.trim(),
    email: userData.email?.trim().toLowerCase(),
    perfil: userData.perfil,
    matricula: userData.matricula ? userData.matricula.trim() : null,
    curso_vinculado: null,
    setor: null,
    turno: null,
    area_id: null,
  };

  if (userData.perfil === 'DOCENTE') {
    payload.curso_vinculado = userData.curso_vinculado?.trim() || null;
  } else if (userData.perfil === 'TECNICO') {
    payload.turno = userData.turno || null;
    payload.area_id = userData.area_id ? Number(userData.area_id) : null;
  } else if (userData.perfil === 'COORDENACAO') {
    payload.setor = userData.setor?.trim() || null;
  }

  return post(USERS_ENDPOINT, payload);
}

export async function updateUser(id, { nome, email }) {
  if (env.useMocks) {
    const { mockUpdateUser } = await import('./userApi.mock.js');
    return mockUpdateUser(id, { nome, email });
  }

  const response = await put(`${USERS_ENDPOINT}/${id}`, {
    nome: nome?.trim(),
    email: email?.trim().toLowerCase(),
  });

  if (response?.data) {
    return {
      ...response,
      data: normalizeUser(response.data),
    };
  }

  return response;
}

export async function deactivateUser(id) {
  if (env.useMocks) {
    const { mockDeactivateUser } = await import('./userApi.mock.js');
    return mockDeactivateUser(id);
  }
  return del(`${USERS_ENDPOINT}/${id}`);
}

// PUT /api/users/me/password: troca a própria senha (a temporária, no primeiro acesso).
// Erros de senha voltam como 400, para não acionar o logout global do 401.
export async function changeOwnPassword({ senha_atual, senha_nova }) {
  if (env.useMocks) {
    const { mockChangeOwnPassword } = await import('./userApi.mock.js');
    return mockChangeOwnPassword({ senha_atual, senha_nova });
  }
  return put(`${USERS_ENDPOINT}/me/password`, { senha_atual, senha_nova });
}
