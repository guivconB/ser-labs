import { DateTime } from 'luxon';
import * as auditLogModel from '../models/auditLogModel.js';

export const DEFAULT_AUDIT_LIMIT = 20;
export const MAX_AUDIT_LIMIT = 100;

const CAMPOS_PESSOAIS_PROIBIDOS = new Set([
  'email',
  'nome',
  'matricula',
  'curso_vinculado',
  'setor',
  'turno',
  'senha',
  'senha_hash',
]);

function sanitizeDetalhesValue(value) {
  if (value == null) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDetalhesValue(item));
  }
  if (typeof value !== 'object') {
    return value;
  }

  const sanitized = {};
  for (const [key, item] of Object.entries(value)) {
    if (CAMPOS_PESSOAIS_PROIBIDOS.has(key)) continue;
    sanitized[key] = sanitizeDetalhesValue(item);
  }
  return sanitized;
}

function sanitizeDetalhes(detalhes) {
  if (!detalhes || typeof detalhes !== 'object' || Array.isArray(detalhes)) {
    return detalhes ?? null;
  }

  const sanitized = sanitizeDetalhesValue(detalhes);
  return Object.keys(sanitized).length > 0 ? sanitized : null;
}

function normalizeComparable(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim();
  return value;
}

function normalizeBooleanish(field, value) {
  if (field === 'ativo' || field === 'padrao') {
    if (value === undefined || value === null) return null;
    return Boolean(Number(value));
  }
  return normalizeComparable(value);
}

/**
 * Monta um resumo seguro de alterações entre o estado anterior e o posterior.
 * Registra apenas os nomes dos campos alterados e, para campos não pessoais
 * listados em `camposComValor`, os valores `antes` e `depois`.
 */
export function buildAuditDiff(before, after, { campos = [], camposComValor = [] } = {}) {
  const comValorSet = new Set(camposComValor);
  const camposAlterados = [];
  const alteracoes = {};

  for (const campo of campos) {
    const antes = normalizeBooleanish(campo, before?.[campo]);
    const depois = normalizeBooleanish(campo, after?.[campo]);

    if (antes !== depois) {
      camposAlterados.push(campo);
      if (comValorSet.has(campo) && !CAMPOS_PESSOAIS_PROIBIDOS.has(campo)) {
        alteracoes[campo] = { antes, depois };
      }
    }
  }

  const detalhes = { campos_alterados: camposAlterados };
  if (Object.keys(alteracoes).length > 0) {
    detalhes.alteracoes = alteracoes;
  }
  return detalhes;
}

function parsePositiveInt(raw, fieldName) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { value: null };
  }
  const str = String(raw).trim();
  if (!/^\d+$/.test(str)) {
    return { error: `${fieldName} deve ser um inteiro positivo` };
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return { error: `${fieldName} deve ser um inteiro positivo` };
  }
  return { value: num };
}

function parseIsoDate(raw, fieldName) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { value: null };
  }
  const str = String(raw).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return { error: `${fieldName} deve estar no formato AAAA-MM-DD` };
  }
  const parsed = DateTime.fromFormat(str, 'yyyy-MM-dd', { zone: 'utc' });
  if (!parsed.isValid) {
    return { error: `${fieldName} contém uma data inválida` };
  }
  return { value: str, dt: parsed };
}

export function validateAuditoriaFiltros(queryParams = {}) {
  const deParsed = parseIsoDate(queryParams.de, 'de');
  if (deParsed.error) return { error: deParsed.error };

  const ateParsed = parseIsoDate(queryParams.ate, 'ate');
  if (ateParsed.error) return { error: ateParsed.error };

  if (deParsed.value && ateParsed.value && deParsed.value > ateParsed.value) {
    return { error: 'A data inicial (de) não pode ser maior que a data final (ate)' };
  }

  const usuarioParsed = parsePositiveInt(queryParams.usuario_id, 'usuario_id');
  if (usuarioParsed.error) return { error: usuarioParsed.error };

  const unidadeParsed = parsePositiveInt(queryParams.unidade_id, 'unidade_id');
  if (unidadeParsed.error) return { error: unidadeParsed.error };

  const pageParsed = parsePositiveInt(queryParams.page, 'page');
  if (pageParsed.error) return { error: pageParsed.error };

  const limitParsed = parsePositiveInt(queryParams.limit, 'limit');
  if (limitParsed.error) return { error: limitParsed.error };

  let acao = null;
  if (
    queryParams.acao !== undefined &&
    queryParams.acao !== null &&
    String(queryParams.acao).trim() !== ''
  ) {
    acao = String(queryParams.acao).trim().toUpperCase();
    if (acao.length > 60) {
      return { error: 'acao deve ter no máximo 60 caracteres' };
    }
  }

  let entidade = null;
  if (
    queryParams.entidade !== undefined &&
    queryParams.entidade !== null &&
    String(queryParams.entidade).trim() !== ''
  ) {
    entidade = String(queryParams.entidade).trim().toLowerCase();
    if (entidade.length > 60) {
      return { error: 'entidade deve ter no máximo 60 caracteres' };
    }
  }

  const page = pageParsed.value ?? 1;
  const limit = Math.min(limitParsed.value ?? DEFAULT_AUDIT_LIMIT, MAX_AUDIT_LIMIT);

  return {
    filtros: {
      de: deParsed.value,
      ate: ateParsed.value,
      deSql: deParsed.value ? `${deParsed.value} 00:00:00` : null,
      ateExclusiveSql: ateParsed.dt
        ? ateParsed.dt.plus({ days: 1 }).toFormat('yyyy-MM-dd 00:00:00')
        : null,
      acao,
      entidade,
      usuarioId: usuarioParsed.value,
      unidadeId: unidadeParsed.value,
      page,
      limit,
    },
  };
}

/**
 * Registra um evento administrativo crítico na trilha de auditoria.
 * Falhas de gravação não devem interromper o fluxo principal da requisição.
 * Dados pessoais (ex.: e-mail, nome, matrícula) são removidos de `detalhes` em conformidade com a LGPD.
 */
export async function recordAuditLog({
  unidadeId = null,
  usuarioId = null,
  acao,
  entidade,
  entidadeId = null,
  detalhes = null,
}) {
  try {
    if (!acao || !entidade) return null;
    return await auditLogModel.create({
      unidade_id: unidadeId ?? null,
      usuario_id: usuarioId ?? null,
      acao: String(acao).slice(0, 60),
      entidade: String(entidade).slice(0, 60),
      entidade_id: entidadeId ?? null,
      detalhes: sanitizeDetalhes(detalhes),
    });
  } catch {
    return null;
  }
}

export async function listAuditLogs({ unidadeId, limit } = {}) {
  return await auditLogModel.findAll({ unidadeId, limit });
}

export async function queryAuditLogs({
  unidadeIds = null,
  deSql = null,
  ateExclusiveSql = null,
  acao = null,
  entidade = null,
  usuarioId = null,
  ocultarAdmin = false,
  page = 1,
  limit = DEFAULT_AUDIT_LIMIT,
} = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || DEFAULT_AUDIT_LIMIT, 1), MAX_AUDIT_LIMIT);
  const safePage = Math.max(Number(page) || 1, 1);

  const { items, total } = await auditLogModel.findPaginated({
    unidadeIds,
    deSql,
    ateExclusiveSql,
    acao,
    entidade,
    usuarioId,
    ocultarAdmin,
    page: safePage,
    limit: safeLimit,
  });

  return {
    data: items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      total_pages: total === 0 ? 0 : Math.ceil(total / safeLimit),
    },
  };
}
