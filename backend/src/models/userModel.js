import { query } from '../config/db.js';

// Colunas públicas (nunca retorna senha_hash)
const PUBLIC_COLUMNS = `
  id,
  nome,
  email,
  matricula,
  perfil,
  curso_vinculado,
  setor,
  turno,
  area_id,
  ativo,
  criado_em
`;

const DIRECTORY_COLUMNS = 'id, nome, email, matricula, perfil, area_id, ativo, anonimizado_em';

// Toda conta criada aqui nasce com senha temporária, então exige troca no primeiro acesso.
export async function create({
  nome,
  email,
  senha_hash,
  matricula = null,
  perfil,
  curso_vinculado = null,
  setor = null,
  turno = null,
  area_id = null,
}) {
  const sql = `
    INSERT INTO usuarios
      (nome, email, senha_hash, matricula, perfil, curso_vinculado, setor, turno, area_id, must_change_password)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)
  `;

  const result = await query(sql, [
    nome,
    email,
    senha_hash,
    matricula,
    perfil,
    curso_vinculado,
    setor,
    turno,
    area_id,
  ]);

  return await findById(result.insertId);
}

export async function findAll() {
  const sql = `SELECT ${DIRECTORY_COLUMNS} FROM usuarios ORDER BY id`;

  return await query(sql);
}

export async function findActiveById(id) {
  const results = await query(
    'SELECT id, perfil, area_id, ativo, must_change_password FROM usuarios WHERE id = ? LIMIT 1',
    [id],
  );
  return results.length > 0 ? results[0] : null;
}

// Usado só no login: é a única consulta que traz senha_hash
export async function findByEmail(email) {
  const sql = 'SELECT * FROM usuarios WHERE email = ?';
  const results = await query(sql, [email]);

  return results.length > 0 ? results[0] : null;
}

export async function findById(id) {
  const sql = `SELECT ${PUBLIC_COLUMNS} FROM usuarios WHERE id = ?`;
  const results = await query(sql, [id]);

  return results.length > 0 ? results[0] : null;
}

export async function findByPerfil(perfil) {
  const sql = `SELECT ${PUBLIC_COLUMNS} FROM usuarios WHERE perfil = ? ORDER BY id`;

  return await query(sql, [perfil]);
}

export async function findPasswordHashById(id) {
  const results = await query('SELECT senha_hash FROM usuarios WHERE id = ? LIMIT 1', [id]);

  return results.length > 0 ? results[0].senha_hash : null;
}

// Grava a nova senha e encerra a obrigação de troca do primeiro acesso
export async function updatePasswordById(id, senha_hash) {
  const result = await query(
    'UPDATE usuarios SET senha_hash = ?, must_change_password = FALSE WHERE id = ? AND ativo = TRUE',
    [senha_hash, id],
  );

  return result.affectedRows > 0;
}

export async function updateById(id, { nome, email }) {
  const sql = `
    UPDATE usuarios
    SET
      nome = ?,
      email = ?
    WHERE id = ?
  `;

  await query(sql, [nome, email, id]);

  return await findById(id);
}

// Desativa em vez de apagar: reservas, aprovações e ocorrências referenciam usuarios(id)
export async function deactivateById(id) {
  const sql = `
    UPDATE usuarios
    SET ativo = FALSE
    WHERE id = ? AND ativo = TRUE
  `;

  const result = await query(sql, [id]);

  return result.affectedRows > 0;
}

export async function countActiveByPerfil(perfil) {
  const results = await query(
    'SELECT COUNT(*) AS total FROM usuarios WHERE perfil = ? AND ativo = TRUE AND anonimizado_em IS NULL',
    [perfil],
  );

  return Number(results[0]?.total ?? 0);
}

export async function findStatusById(id) {
  const results = await query(
    'SELECT id, ativo, anonimizado_em FROM usuarios WHERE id = ? LIMIT 1',
    [id],
  );

  return results.length > 0 ? results[0] : null;
}

export async function reactivateById(id) {
  const sql = `
    UPDATE usuarios
    SET ativo = TRUE
    WHERE id = ? AND anonimizado_em IS NULL
  `;

  const result = await query(sql, [id]);

  if (result.affectedRows === 0) {
    return null;
  }

  return await findById(id);
}
