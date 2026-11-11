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

const DIRECTORY_COLUMNS = 'id, nome, email, perfil, ativo';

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
      (nome, email, senha_hash, matricula, perfil, curso_vinculado, setor, turno, area_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    'SELECT id, perfil, area_id, ativo FROM usuarios WHERE id = ? LIMIT 1',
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
