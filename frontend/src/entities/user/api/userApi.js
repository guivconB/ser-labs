import { del, get, patch, post, put } from '@/shared/api';
import { normalizeUser } from '../model/normalizeUser.js';
import { readStoredSession } from '../model/session.js';

export const USERS_ENDPOINT = '/api/users';
export const UNIDADES_ENDPOINT = '/api/unidades';

export async function listMinhasUnidades() {
  const response = await get(`${UNIDADES_ENDPOINT}/minhas`);
  return Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
}

export async function listUsers() {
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
  return del(`${USERS_ENDPOINT}/${id}`);
}

export async function reactivateUser(id) {
  const response = await patch(`${USERS_ENDPOINT}/${id}/reativar`);

  if (response?.data) {
    return {
      ...response,
      data: normalizeUser(response.data),
    };
  }

  return response;
}

// PUT /api/users/me/password: troca a própria senha (a temporária, no primeiro acesso).
// Erros de senha voltam como 400, para não acionar o logout global do 401.
export async function changeOwnPassword({ senha_atual, senha_nova }) {
  return put(`${USERS_ENDPOINT}/me/password`, { senha_atual, senha_nova });
}

// PUT /api/users/me: atualiza dados não-sensíveis do próprio usuário (/minha-conta).
export async function updateOwnProfile(profileData = {}) {
  const payload = {};

  if (Object.prototype.hasOwnProperty.call(profileData, 'nome')) {
    payload.nome =
      typeof profileData.nome === 'string' ? profileData.nome.trim() : profileData.nome;
  }
  if (Object.prototype.hasOwnProperty.call(profileData, 'matricula')) {
    payload.matricula =
      typeof profileData.matricula === 'string'
        ? profileData.matricula.trim() || null
        : (profileData.matricula ?? null);
  }
  if (Object.prototype.hasOwnProperty.call(profileData, 'curso_vinculado')) {
    payload.curso_vinculado =
      typeof profileData.curso_vinculado === 'string'
        ? profileData.curso_vinculado.trim() || null
        : (profileData.curso_vinculado ?? null);
  }
  if (Object.prototype.hasOwnProperty.call(profileData, 'setor')) {
    payload.setor =
      typeof profileData.setor === 'string'
        ? profileData.setor.trim() || null
        : (profileData.setor ?? null);
  }
  if (Object.prototype.hasOwnProperty.call(profileData, 'turno')) {
    payload.turno = profileData.turno || null;
  }

  const response = await put(`${USERS_ENDPOINT}/me`, payload);

  if (response?.data) {
    return {
      ...response,
      data: normalizeUser(response.data),
    };
  }

  return response;
}

export async function importUsersCsv(file) {
  const formData = new FormData();
  formData.append('arquivo', file);
  return post(`${USERS_ENDPOINT}/import`, formData);
}

export async function logoutUser() {
  return post(`${USERS_ENDPOINT}/logout`);
}
