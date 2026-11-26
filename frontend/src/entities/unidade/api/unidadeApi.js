import { del, get, post, put } from '@/shared/api';

export async function listUnidades({ ativo = 'todos' } = {}) {
  const query = ativo ? `?ativo=${encodeURIComponent(ativo)}` : '';
  const response = await get(`/api/unidades${query}`);
  return Array.isArray(response?.data) ? response.data : [];
}

export async function createUnidade(payload) {
  const response = await post('/api/unidades', payload);
  return response?.data ?? response;
}

export async function updateUnidade(id, payload) {
  const response = await put(`/api/unidades/${id}`, payload);
  return response?.data ?? response;
}

export async function listInstituicoes({ ativo = 'todos' } = {}) {
  const query = ativo ? `?ativo=${encodeURIComponent(ativo)}` : '';
  const response = await get(`/api/instituicoes${query}`);
  return Array.isArray(response?.data) ? response.data : [];
}

export async function createInstituicao(payload) {
  const response = await post('/api/instituicoes', payload);
  return response?.data ?? response;
}

export async function updateInstituicao(id, payload) {
  const response = await put(`/api/instituicoes/${id}`, payload);
  return response?.data ?? response;
}

export async function listVinculos(unidadeId) {
  const response = await get(`/api/unidades/${unidadeId}/vinculos`);
  return Array.isArray(response?.data) ? response.data : [];
}

export async function upsertVinculo(unidadeId, payload) {
  const response = await post(`/api/unidades/${unidadeId}/vinculos`, payload);
  return response?.data ?? response;
}

export async function updateVinculo(unidadeId, usuarioId, payload) {
  const response = await put(`/api/unidades/${unidadeId}/vinculos/${usuarioId}`, payload);
  return response?.data ?? response;
}

export async function deleteVinculo(unidadeId, usuarioId) {
  return await del(`/api/unidades/${unidadeId}/vinculos/${usuarioId}`);
}
