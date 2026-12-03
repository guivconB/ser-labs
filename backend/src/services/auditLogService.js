import { DateTime } from 'luxon';
import { nowInTimezone, resolveTimezone } from '../config/timezone.js';
import * as auditLogModel from '../models/auditLogModel.js';

export const DEFAULT_AUDIT_LIMIT = 20;
export const MAX_AUDIT_LIMIT = 100;
export const MAX_AUDIT_EXPORT_LIMIT = 5000;
export const AUDIT_RESULTADOS = ['SUCESSO', 'FALHA'];

/**
 * Retenção de registros de auditoria (decisão pendente com PO e jurídico — tarefa #40).
 * Mantido como `null` (sem expurgo automático) até definição formal do prazo legal.
 */
export const AUDIT_RETENTION_DAYS = null;

export function getAuditRetentionPolicy() {
  return {
    enabled: Number.isInteger(AUDIT_RETENTION_DAYS) && AUDIT_RETENTION_DAYS > 0,
    retentionDays: AUDIT_RETENTION_DAYS,
  };
}

const CAMPOS_PESSOAIS_PROIBIDOS = new Set([
  'email',
  'nome',
  'matricula',
  'curso_vinculado',
  'setor',
  'turno',
  'senha',
  'senha_hash',
  'senha_atual',
  'senha_nova',
  'token',
  'ip',
  'user_agent',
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

  let resultado = null;
  if (
    queryParams.resultado !== undefined &&
    queryParams.resultado !== null &&
    String(queryParams.resultado).trim() !== ''
  ) {
    resultado = String(queryParams.resultado).trim().toUpperCase();
    if (!AUDIT_RESULTADOS.includes(resultado)) {
      return { error: `resultado inválido. Valores aceitos: ${AUDIT_RESULTADOS.join(', ')}` };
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
      resultado,
      usuarioId: usuarioParsed.value,
      unidadeId: unidadeParsed.value,
      page,
      limit,
    },
  };
}

export function formatCriadoEmNaUnidade(criadoEm, timezone = null) {
  if (!criadoEm) return null;
  const zone = resolveTimezone(timezone);
  let dt;
  if (criadoEm instanceof Date) {
    dt = DateTime.fromJSDate(criadoEm, { zone });
  } else {
    const str = String(criadoEm);
    dt = str.includes('T') ? DateTime.fromISO(str, { zone }) : DateTime.fromSQL(str, { zone });
    if (!dt.isValid) {
      dt = nowInTimezone(zone, str);
    }
  }
  return dt.isValid ? dt.setZone(zone).toFormat('dd/MM/yyyy HH:mm') : String(criadoEm);
}

function enrichAuditItem(item, fallbackTimezone = null) {
  if (!item || typeof item !== 'object') return item;
  const zone = resolveTimezone(item.unidade_timezone || fallbackTimezone);
  return {
    ...item,
    unidade_timezone: item.unidade_timezone ?? zone,
    criado_em_local: formatCriadoEmNaUnidade(item.criado_em, zone),
  };
}

/**
 * Registra um evento na trilha de auditoria / histórico de atividades.
 * Falhas de gravação nunca devem interromper o fluxo principal da requisição.
 * Dados pessoais (ex.: e-mail, nome, matrícula, senha) são removidos de `detalhes` em conformidade com a LGPD.
 */
export async function recordAuditLog({
  req = null,
  unidadeId = null,
  usuarioId = null,
  perfil = null,
  acao,
  resultado = 'SUCESSO',
  entidade,
  entidadeId = null,
  detalhes = null,
}) {
  try {
    if (!acao || !entidade) return null;
    const resolvedUsuarioId = usuarioId ?? (Number(req?.user?.id) || null);
    const rawPerfil = perfil ?? req?.user?.perfil ?? null;
    const normalizedResultado = AUDIT_RESULTADOS.includes(String(resultado).toUpperCase())
      ? String(resultado).toUpperCase()
      : 'SUCESSO';
    const normalizedPerfil =
      typeof rawPerfil === 'string' && rawPerfil.trim()
        ? rawPerfil.trim().toUpperCase().slice(0, 20)
        : null;

    return await auditLogModel.create({
      unidade_id: unidadeId ?? null,
      usuario_id: resolvedUsuarioId,
      perfil: normalizedPerfil,
      acao: String(acao).slice(0, 60),
      resultado: normalizedResultado,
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
  resultado = null,
  usuarioId = null,
  ocultarAdmin = false,
  page = 1,
  limit = DEFAULT_AUDIT_LIMIT,
  fallbackTimezone = null,
} = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || DEFAULT_AUDIT_LIMIT, 1), MAX_AUDIT_LIMIT);
  const safePage = Math.max(Number(page) || 1, 1);

  const { items, total } = await auditLogModel.findPaginated({
    unidadeIds,
    deSql,
    ateExclusiveSql,
    acao,
    entidade,
    resultado,
    usuarioId,
    ocultarAdmin,
    page: safePage,
    limit: safeLimit,
  });

  return {
    data: items.map((item) => enrichAuditItem(item, fallbackTimezone)),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      total_pages: total === 0 ? 0 : Math.ceil(total / safeLimit),
    },
  };
}

function escapeCsvCell(raw) {
  if (raw === null || raw === undefined) return '';
  let str = String(raw).replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(';') || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const AUDIT_CSV_HEADER =
  'DataHora;Fuso;Unidade;Usuario;Perfil;Acao;Resultado;Entidade;EntidadeId;Codigo;Detalhes';

export async function exportAuditLogsCsv({
  unidadeIds = null,
  deSql = null,
  ateExclusiveSql = null,
  de = null,
  ate = null,
  acao = null,
  entidade = null,
  resultado = null,
  usuarioId = null,
  ocultarAdmin = false,
  fallbackTimezone = null,
  maxRows = MAX_AUDIT_EXPORT_LIMIT,
} = {}) {
  const { items, truncated } = await auditLogModel.findForExport({
    unidadeIds,
    deSql,
    ateExclusiveSql,
    acao,
    entidade,
    resultado,
    usuarioId,
    ocultarAdmin,
    maxRows,
  });

  const lines = [AUDIT_CSV_HEADER];
  for (const rawItem of items) {
    const item = enrichAuditItem(rawItem, fallbackTimezone);
    const unidadeLabel = item.unidade_codigo
      ? `${item.unidade_codigo} - ${item.unidade_nome ?? ''}`.trim()
      : item.unidade_id != null
        ? `#${item.unidade_id}`
        : 'Global';
    const detalhesStr = item.detalhes ? JSON.stringify(item.detalhes) : '';
    lines.push(
      [
        item.criado_em_local ?? item.criado_em,
        item.unidade_timezone ?? '',
        unidadeLabel,
        item.usuario_nome ?? 'Sistema',
        item.usuario_perfil ?? '',
        item.acao,
        item.resultado ?? 'SUCESSO',
        item.entidade,
        item.entidade_id ?? '',
        item.entidade_codigo ?? '',
        detalhesStr,
      ]
        .map(escapeCsvCell)
        .join(';'),
    );
  }

  const sufixoPeriodo =
    de && ate
      ? `${de}-a-${ate}`
      : de
        ? `a-partir-${de}`
        : ate
          ? `ate-${ate}`
          : nowInTimezone(fallbackTimezone).toFormat('yyyy-MM-dd');

  return {
    csv: `\uFEFF${lines.join('\n')}`,
    filename: `historico-atividades-${sufixoPeriodo}.csv`,
    total: items.length,
    truncated,
  };
}
