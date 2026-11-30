import { query } from '../config/db.js';

const SELECT_UNIDADE = `
  SELECT
    un.id,
    un.instituicao_id,
    i.codigo AS instituicao_codigo,
    i.nome AS instituicao_nome,
    un.codigo,
    un.nome,
    un.cidade,
    un.uf,
    un.timezone,
    un.ativo,
    un.criado_em
  FROM unidades un
  JOIN instituicoes i ON i.id = un.instituicao_id
`;

function toUnidade(row) {
  if (!row) return null;
  return {
    ...row,
    ativo: Boolean(Number(row.ativo)),
  };
}

export async function findAll({ ativo } = {}) {
  const conditions = [];
  const params = [];

  if (ativo !== undefined) {
    conditions.push('un.ativo = ?');
    params.push(Boolean(ativo));
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await query(`${SELECT_UNIDADE} ${where} ORDER BY un.id`, params);
  return rows.map(toUnidade);
}

export async function findById(id) {
  const rows = await query(`${SELECT_UNIDADE} WHERE un.id = ? LIMIT 1`, [id]);
  return toUnidade(rows[0] ?? null);
}

export async function findByUsuario(usuarioId) {
  const rows = await query(
    `SELECT
       un.id,
       un.instituicao_id,
       i.codigo AS instituicao_codigo,
       i.nome AS instituicao_nome,
       un.codigo,
       un.nome,
       un.cidade,
       un.uf,
       un.timezone,
       un.ativo,
       uu.perfil,
       uu.area_id,
       uu.padrao
     FROM usuario_unidades uu
     JOIN unidades un ON un.id = uu.unidade_id
     JOIN instituicoes i ON i.id = un.instituicao_id
     WHERE uu.usuario_id = ? AND uu.ativo = TRUE AND un.ativo = TRUE
     ORDER BY uu.padrao DESC, un.id ASC`,
    [usuarioId],
  );

  if (rows.length > 0) {
    return rows.map((row) => ({
      ...row,
      ativo: Boolean(Number(row.ativo)),
      padrao: Boolean(Number(row.padrao)),
    }));
  }

  const fallback = await query(
    `SELECT
       un.id,
       un.instituicao_id,
       i.codigo AS instituicao_codigo,
       i.nome AS instituicao_nome,
       un.codigo,
       un.nome,
       un.cidade,
       un.uf,
       un.timezone,
       un.ativo,
       u.perfil,
       u.area_id,
       TRUE AS padrao
     FROM usuarios u
     JOIN unidades un ON un.id = u.unidade_id
     JOIN instituicoes i ON i.id = un.instituicao_id
     WHERE u.id = ? AND un.ativo = TRUE
       AND NOT EXISTS (SELECT 1 FROM usuario_unidades uu_check WHERE uu_check.usuario_id = u.id)
     LIMIT 1`,
    [usuarioId],
  );

  return fallback.map((row) => ({
    ...row,
    ativo: Boolean(Number(row.ativo)),
    padrao: Boolean(Number(row.padrao)),
  }));
}

export async function create({
  instituicao_id = 1,
  codigo,
  nome,
  cidade,
  uf,
  timezone = 'America/Maceio',
}) {
  const result = await query(
    `INSERT INTO unidades (instituicao_id, codigo, nome, cidade, uf, timezone)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [instituicao_id, codigo, nome, cidade, uf, timezone],
  );
  return await findById(result.insertId);
}

export async function updateById(
  id,
  { codigo, nome, cidade, uf, timezone = 'America/Maceio', ativo = true },
) {
  await query(
    `UPDATE unidades
     SET codigo = ?, nome = ?, cidade = ?, uf = ?, timezone = ?, ativo = ?
     WHERE id = ?`,
    [codigo, nome, cidade, uf, timezone, Boolean(ativo), id],
  );
  return await findById(id);
}

export async function findByCoordenacao(usuarioId, { ativo } = {}) {
  const conditions = [
    `(
      (uu.usuario_id = ? AND uu.ativo = TRUE AND uu.perfil = 'COORDENACAO')
      OR (uu.id IS NULL AND u.id = ? AND u.unidade_id = un.id AND u.perfil = 'COORDENACAO'
          AND NOT EXISTS (SELECT 1 FROM usuario_unidades uu2 WHERE uu2.usuario_id = u.id))
    )`,
  ];
  const params = [usuarioId, usuarioId];

  if (ativo !== undefined) {
    conditions.push('un.ativo = ?');
    params.push(Boolean(ativo));
  }

  const rows = await query(
    `SELECT DISTINCT
       un.id,
       un.instituicao_id,
       i.codigo AS instituicao_codigo,
       i.nome AS instituicao_nome,
       un.codigo,
       un.nome,
       un.cidade,
       un.uf,
       un.timezone,
       un.ativo,
       un.criado_em
     FROM unidades un
     JOIN instituicoes i ON i.id = un.instituicao_id
     LEFT JOIN usuario_unidades uu ON uu.unidade_id = un.id AND uu.usuario_id = ?
     LEFT JOIN usuarios u ON u.id = ?
     WHERE ${conditions.join(' AND ')}
     ORDER BY un.id ASC`,
    [usuarioId, usuarioId, ...params],
  );
  return rows.map(toUnidade);
}

export async function countFutureActiveReservations(unidadeId, hojeSql) {
  const rows = await query(
    `SELECT COUNT(DISTINCT r.id) AS total
     FROM reservas r
     JOIN reserva_blocos rb ON rb.reserva_id = r.id
     WHERE r.unidade_id = ?
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND rb.ativo = TRUE
       AND rb.data >= ?`,
    [unidadeId, hojeSql],
  );
  return Number(rows[0]?.total ?? 0);
}

export async function countActiveUserLinks(unidadeId) {
  const rows = await query(
    `SELECT COUNT(*) AS total
     FROM usuario_unidades uu
     JOIN usuarios u ON u.id = uu.usuario_id
     WHERE uu.unidade_id = ?
       AND uu.ativo = TRUE
       AND u.ativo = TRUE
       AND u.perfil <> 'ADMIN'
       AND uu.perfil <> 'ADMIN'`,
    [unidadeId],
  );
  return Number(rows[0]?.total ?? 0);
}

export async function findVinculos(unidadeId) {
  const rows = await query(
    `SELECT
       uu.id,
       uu.usuario_id,
       uu.unidade_id,
       u.nome,
       u.email,
       u.matricula,
       uu.perfil,
       uu.area_id,
       uu.padrao,
       uu.ativo,
       u.ativo AS usuario_ativo
     FROM usuario_unidades uu
     JOIN usuarios u ON u.id = uu.usuario_id
     WHERE uu.unidade_id = ?
       AND u.perfil <> 'ADMIN'
       AND uu.perfil <> 'ADMIN'
     ORDER BY uu.ativo DESC, u.nome ASC`,
    [unidadeId],
  );
  return rows.map((row) => ({
    ...row,
    padrao: Boolean(Number(row.padrao)),
    ativo: Boolean(Number(row.ativo)),
    usuario_ativo: Boolean(Number(row.usuario_ativo)),
  }));
}

export async function upsertVinculo({
  unidade_id,
  usuario_id,
  perfil,
  area_id = null,
  padrao = false,
  ativo = true,
}) {
  await query(
    `INSERT INTO usuario_unidades (usuario_id, unidade_id, perfil, area_id, padrao, ativo)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       perfil = VALUES(perfil),
       area_id = VALUES(area_id),
       padrao = VALUES(padrao),
       ativo = VALUES(ativo)`,
    [usuario_id, unidade_id, perfil, area_id, Boolean(padrao), Boolean(ativo)],
  );
  const rows = await query(
    `SELECT
       uu.id,
       uu.usuario_id,
       uu.unidade_id,
       u.nome,
       u.email,
       u.matricula,
       uu.perfil,
       uu.area_id,
       uu.padrao,
       uu.ativo
     FROM usuario_unidades uu
     JOIN usuarios u ON u.id = uu.usuario_id
     WHERE uu.unidade_id = ? AND uu.usuario_id = ?
     LIMIT 1`,
    [unidade_id, usuario_id],
  );
  const row = rows[0];
  return row
    ? {
        ...row,
        padrao: Boolean(Number(row.padrao)),
        ativo: Boolean(Number(row.ativo)),
      }
    : null;
}

export async function deactivateVinculo(unidadeId, usuarioId) {
  const result = await query(
    `UPDATE usuario_unidades
     SET ativo = FALSE
     WHERE unidade_id = ? AND usuario_id = ? AND ativo = TRUE`,
    [unidadeId, usuarioId],
  );
  return result.affectedRows > 0;
}
