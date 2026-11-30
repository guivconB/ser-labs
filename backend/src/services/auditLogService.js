import * as auditLogModel from '../models/auditLogModel.js';

/**
 * Registra um evento administrativo crítico na trilha de auditoria.
 * Falhas de gravação não devem interromper o fluxo principal da requisição.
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
      detalhes,
    });
  } catch (error) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('Falha ao registrar trilha de auditoria:', error?.message || error);
    }
    return null;
  }
}

export async function listAuditLogs({ unidadeId, limit } = {}) {
  return await auditLogModel.findAll({ unidadeId, limit });
}
