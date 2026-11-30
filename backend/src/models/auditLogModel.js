import { query } from '../config/db.js';

export async function create({
  unidade_id = null,
  usuario_id = null,
  acao,
  entidade,
  entidade_id = null,
  detalhes = null,
}) {
  const detailsJson = detalhes == null ? null : JSON.stringify(detalhes);
  const result = await query(
    `INSERT INTO audit_logs (unidade_id, usuario_id, acao, entidade, entidade_id, detalhes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [unidade_id, usuario_id, acao, entidade, entidade_id, detailsJson],
  );
  return { id: result.insertId };
}

export async function findAll({ unidadeId = undefined, limit = 50 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  if (unidadeId !== undefined && unidadeId !== null) {
    return await query(
      `SELECT al.id, al.unidade_id, al.usuario_id, u.nome AS usuario_nome,
              al.acao, al.entidade, al.entidade_id, al.detalhes, al.criado_em
       FROM audit_logs al
       LEFT JOIN usuarios u ON u.id = al.usuario_id
       WHERE al.unidade_id = ? OR al.unidade_id IS NULL
       ORDER BY al.criado_em DESC, al.id DESC
       LIMIT ?`,
      [unidadeId, safeLimit],
    );
  }
  return await query(
    `SELECT al.id, al.unidade_id, al.usuario_id, u.nome AS usuario_nome,
            al.acao, al.entidade, al.entidade_id, al.detalhes, al.criado_em
     FROM audit_logs al
     LEFT JOIN usuarios u ON u.id = al.usuario_id
     ORDER BY al.criado_em DESC, al.id DESC
     LIMIT ?`,
    [safeLimit],
  );
}
