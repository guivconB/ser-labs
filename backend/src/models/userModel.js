import { query } from '../config/db.js';

export async function create({ nome, email, senha, matricula, perfil, curso_vinculado, setor, turno, area_id, criado_em, ativo}) {
  const sql = `
    INSERT INTO usuarios
      (nome, email, senha, matricula, perfil, curso_vinculado, setor, turno, area_id, criado_em, ativo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const result = await query(sql, [
    nome,
    email,
    senha,
    matricula,
    perfil,
    curso_vinculado,
    setor,
    turno,
    area_id,
    criado_em,
    ativo
  ]);

  return await findById(result.insertId);
}

export async function findAll() {
  const sql = `
    SELECT
      id,
      nome,
      email,
      perfil,
      curso_vinculado,
      setor,
      turno,
      area_id,
      criado_em,
      ativo
    FROM usuarios
    ORDER BY id
  `;

  return await query(sql);
}

export async function findByEmail(email) {
  const sql = 'SELECT * FROM usuarios WHERE email = ?';
  const results = await query(sql, [email]);

  return results.length > 0 ? results[0] : null;
}

export async function findById(id) {
  const sql = `
    SELECT
     id,
      nome,
      email,
      perfil,
      curso_vinculado,
      setor,
      turno,
      area_id,
      criado_em,
      ativo
    FROM usuarios
    WHERE id = ?
  `;

  const results = await query(sql, [id]);

  return results.length > 0 ? results[0] : null;
}

export async function findByRole(perfil) {
  const sql = `
    SELECT
      id,
      nome,
      email,
      perfil,
      curso_vinculado,
      setor,
      turno,
      area_id,
      criado_em,
      ativo
    FROM usuarios
    WHERE perfil = ?
    ORDER BY id
  `;

  return await query(sql, [perfil]);
}

export async function updateRoleById(id, perfil) {
  const sql = `
    UPDATE usuarios
    SET
      perfil = ?,
      data_atualizacao = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  await query(sql, [perfil, id]);

  return await findById(id);
}

export async function updateById(id, { nome, email }) {
  const sql = `
    UPDATE usuarios
    SET
      nome = ?,
      email = ?,
      data_atualizacao = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  await query(sql, [nome, email, id]);

  return await findById(id);
}

export async function deleteById(id) {
  const sql = `
    DELETE FROM usuarios
    WHERE id = ?
  `;

  const result = await query(sql, [id]);

  return result.affectedRows > 0;
}