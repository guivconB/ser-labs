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
