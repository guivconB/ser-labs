import * as auditLogModel from '../models/auditLogModel.js';

const CAMPOS_PESSOAIS_PROIBIDOS = new Set([
  'email',
  'nome',
  'matricula',
  'curso_vinculado',
  'setor',
  'turno',
]);

function sanitizeDetalhes(detalhes) {
  if (!detalhes || typeof detalhes !== 'object' || Array.isArray(detalhes)) {
    return detalhes ?? null;
  }

  const sanitized = {};
  for (const [key, value] of Object.entries(detalhes)) {
    if (!CAMPOS_PESSOAIS_PROIBIDOS.has(key)) {
      sanitized[key] = value;
    }
  }

  return Object.keys(sanitized).length > 0 ? sanitized : null;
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
