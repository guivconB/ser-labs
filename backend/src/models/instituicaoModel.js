import { query } from '../config/db.js';

const SELECT_INSTITUICAO = `
  SELECT
    id,
    codigo,
    nome,
    cnpj,
    dominio_email,
    ativo,
    criado_em
  FROM instituicoes
`;

function toInstituicao(row) {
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
    conditions.push('ativo = ?');
    params.push(Boolean(ativo));
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await query(`${SELECT_INSTITUICAO} ${where} ORDER BY id ASC`, params);
  return rows.map(toInstituicao);
}

export async function findById(id) {
  const rows = await query(`${SELECT_INSTITUICAO} WHERE id = ? LIMIT 1`, [id]);
  return toInstituicao(rows[0] ?? null);
}

export async function create({ codigo, nome, cnpj = null, dominio_email = null }) {
  const result = await query(
    `INSERT INTO instituicoes (codigo, nome, cnpj, dominio_email)
     VALUES (?, ?, ?, ?)`,
    [codigo, nome, cnpj, dominio_email],
  );
  return await findById(result.insertId);
}

export async function updateById(
  id,
  { codigo, nome, cnpj = null, dominio_email = null, ativo = true },
) {
  await query(
    `UPDATE instituicoes
     SET codigo = ?, nome = ?, cnpj = ?, dominio_email = ?, ativo = ?
     WHERE id = ?`,
    [codigo, nome, cnpj, dominio_email, Boolean(ativo), id],
  );
  return await findById(id);
}

export async function countActiveUnidades(instituicaoId) {
  const rows = await query(
    'SELECT COUNT(*) AS total FROM unidades WHERE instituicao_id = ? AND ativo = TRUE',
    [instituicaoId],
  );
  return Number(rows[0]?.total ?? 0);
}
