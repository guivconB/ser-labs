import { get, getBlob } from '@/shared/api/http.js';

function buildAuditoriaQueryString({
  de,
  ate,
  acao,
  entidade,
  resultado,
  usuario_id,
  unidade_id,
  page,
  limit,
} = {}) {
  const params = new URLSearchParams();
  if (de) params.set('de', String(de).trim());
  if (ate) params.set('ate', String(ate).trim());
  if (acao) params.set('acao', String(acao).trim());
  if (entidade) params.set('entidade', String(entidade).trim());
  if (resultado) params.set('resultado', String(resultado).trim());
  if (usuario_id !== undefined && usuario_id !== null && String(usuario_id).trim() !== '') {
    params.set('usuario_id', String(usuario_id).trim());
  }
  if (unidade_id !== undefined && unidade_id !== null && String(unidade_id).trim() !== '') {
    params.set('unidade_id', String(unidade_id).trim());
  }
  if (page) params.set('page', String(page));
  if (limit) params.set('limit', String(limit));
  return params.toString();
}

export async function getAuditoria({
  de,
  ate,
  acao,
  entidade,
  resultado,
  usuario_id,
  unidade_id,
  page = 1,
  limit = 20,
} = {}) {
  const qs = buildAuditoriaQueryString({
    de,
    ate,
    acao,
    entidade,
    resultado,
    usuario_id,
    unidade_id,
    page,
    limit,
  });
  const res = await get(`/api/auditoria${qs ? `?${qs}` : ''}`);
  return {
    data: Array.isArray(res?.data) ? res.data : [],
    pagination: res?.pagination ?? { page: 1, limit: 20, total: 0, total_pages: 0 },
  };
}

export async function exportarAuditoriaCsv({
  de,
  ate,
  acao,
  entidade,
  resultado,
  usuario_id,
  unidade_id,
} = {}) {
  const qs = buildAuditoriaQueryString({
    de,
    ate,
    acao,
    entidade,
    resultado,
    usuario_id,
    unidade_id,
  });
  return getBlob(`/api/auditoria/export${qs ? `?${qs}` : ''}`);
}
