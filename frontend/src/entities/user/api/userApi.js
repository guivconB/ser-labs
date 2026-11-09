import { del, get, post, put } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import {
  mockCreateUser,
  mockDeactivateUser,
  mockGetUser,
  mockListUsers,
  mockUpdateUser,
} from './userApi.mock.js';

export const USERS_ENDPOINT = '/api/users';

export function listUsers() {
  if (env.useMocks) return mockListUsers();
  return get(USERS_ENDPOINT);
}

export function getUser(id) {
  if (env.useMocks) return mockGetUser(id);
  return get(`${USERS_ENDPOINT}/${id}`);
}

export function createUser(userData) {
  if (env.useMocks) return mockCreateUser(userData);

  const payload = {
    nome: userData.nome?.trim(),
    email: userData.email?.trim().toLowerCase(),
    perfil: userData.perfil,
    matricula: userData.matricula ? userData.matricula.trim() : null,
    curso_vinculado: userData.perfil === 'DOCENTE' ? (userData.curso_vinculado ?? null) : null,
    setor: userData.perfil === 'COORDENACAO' ? (userData.setor ?? null) : null,
    turno: userData.perfil === 'TECNICO' ? (userData.turno ?? null) : null,
    area_id: userData.area_id ? Number(userData.area_id) : null,
  };

  return post(USERS_ENDPOINT, payload);
}

export function updateUser(id, { nome, email }) {
  if (env.useMocks) return mockUpdateUser(id, { nome, email });

  return put(`${USERS_ENDPOINT}/${id}`, {
    nome: nome?.trim(),
    email: email?.trim().toLowerCase(),
  });
}

export function deactivateUser(id) {
  if (env.useMocks) return mockDeactivateUser(id);
  return del(`${USERS_ENDPOINT}/${id}`);
}
