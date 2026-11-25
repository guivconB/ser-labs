import { query } from '../config/db.js';

async function runSql(connectionOrNull, sql, params) {
  if (connectionOrNull && typeof connectionOrNull.execute === 'function') {
    const [rows] = await connectionOrNull.execute(sql, params);
    return rows;
  }
  return await query(sql, params);
}

export async function insert(
  connectionOrNull,
  { usuario_id, unidade_id = null, tipo, titulo, mensagem, link = null },
) {
  const sql = `
    INSERT INTO notificacoes (usuario_id, unidade_id, tipo, titulo, mensagem, link)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const result = await runSql(connectionOrNull, sql, [
    usuario_id,
    unidade_id,
    tipo,
    titulo,
    mensagem,
    link,
  ]);
  return result?.insertId ?? null;
}

export async function insertMany(connectionOrNull, items) {
  if (!Array.isArray(items) || items.length === 0) return 0;

  const placeholders = items.map(() => '(?, ?, ?, ?, ?, ?)').join(', ');
  const values = [];
  for (const item of items) {
    values.push(
      item.usuario_id,
      item.unidade_id ?? null,
      item.tipo,
      item.titulo,
      item.mensagem,
      item.link ?? null,
    );
  }

  const sql = `
    INSERT INTO notificacoes (usuario_id, unidade_id, tipo, titulo, mensagem, link)
    VALUES ${placeholders}
  `;
  const result = await runSql(connectionOrNull, sql, values);
  return result?.affectedRows ?? items.length;
}

export async function findByUsuario({ usuario_id, unidade_id = null, limit = 30 }) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const unitClause = unidade_id != null ? 'AND (unidade_id IS NULL OR unidade_id = ?)' : '';
  const params = unidade_id != null ? [usuario_id, unidade_id, safeLimit] : [usuario_id, safeLimit];

  const sql = `
    SELECT id, usuario_id, unidade_id, tipo, titulo, mensagem, link, lida, lida_em, criado_em
    FROM notificacoes
    WHERE usuario_id = ? ${unitClause}
    ORDER BY lida ASC, criado_em DESC, id DESC
    LIMIT ?
  `;
  const rows = await query(sql, params);
  return rows.map((row) => ({ ...row, lida: Boolean(row.lida) }));
}

export async function countUnread({ usuario_id, unidade_id = null }) {
  const unitClause = unidade_id != null ? 'AND (unidade_id IS NULL OR unidade_id = ?)' : '';
  const params = unidade_id != null ? [usuario_id, unidade_id] : [usuario_id];
  const rows = await query(
    `SELECT COUNT(*) AS total FROM notificacoes WHERE usuario_id = ? AND lida = FALSE ${unitClause}`,
    params,
  );
  return Number(rows[0]?.total ?? 0);
}

export async function markAsRead(id, { usuario_id, unidade_id = null }) {
  const unitClause = unidade_id != null ? 'AND (unidade_id IS NULL OR unidade_id = ?)' : '';
  const params = unidade_id != null ? [id, usuario_id, unidade_id] : [id, usuario_id];

  const result = await query(
    `UPDATE notificacoes
     SET lida = TRUE, lida_em = COALESCE(lida_em, CURRENT_TIMESTAMP)
     WHERE id = ? AND usuario_id = ? ${unitClause}`,
    params,
  );
  if (!result || result.affectedRows === 0) return null;

  const rows = await query(
    'SELECT id, usuario_id, unidade_id, tipo, titulo, mensagem, link, lida, lida_em, criado_em FROM notificacoes WHERE id = ?',
    [id],
  );
  return rows[0] ? { ...rows[0], lida: Boolean(rows[0].lida) } : null;
}

export async function markAllAsRead({ usuario_id, unidade_id = null }) {
  const unitClause = unidade_id != null ? 'AND (unidade_id IS NULL OR unidade_id = ?)' : '';
  const params = unidade_id != null ? [usuario_id, unidade_id] : [usuario_id];

  const result = await query(
    `UPDATE notificacoes
     SET lida = TRUE, lida_em = CURRENT_TIMESTAMP
     WHERE usuario_id = ? AND lida = FALSE ${unitClause}`,
    params,
  );
  return Number(result?.affectedRows ?? 0);
}

export async function findDestinatariosReserva(connectionOrNull, { unidade_id, area_id }) {
  const sql = `
    SELECT DISTINCT u.id, COALESCE(uu.perfil, u.perfil) AS perfil
    FROM usuarios u
    LEFT JOIN usuario_unidades uu
      ON uu.usuario_id = u.id AND uu.unidade_id = ? AND uu.ativo = TRUE
    WHERE u.ativo = TRUE
      AND u.anonimizado_em IS NULL
      AND (uu.id IS NOT NULL OR u.unidade_id = ?)
      AND (
        COALESCE(uu.perfil, u.perfil) = 'COORDENACAO'
        OR (
          COALESCE(uu.perfil, u.perfil) = 'TECNICO'
          AND (COALESCE(uu.area_id, u.area_id) IS NULL OR COALESCE(uu.area_id, u.area_id) = ?)
        )
      )
  `;
  return await runSql(connectionOrNull, sql, [unidade_id ?? 1, unidade_id ?? 1, area_id]);
}

export async function findReservaResumo(connectionOrNull, reservaId) {
  const sql = `
    SELECT r.id, r.codigo, r.docente_id, r.unidade_id, l.nome AS laboratorio_nome, l.area_id
    FROM reservas r
    JOIN laboratorios l ON l.id = r.laboratorio_id
    WHERE r.id = ?
  `;
  const rows = await runSql(connectionOrNull, sql, [reservaId]);
  return rows?.[0] ?? null;
}
