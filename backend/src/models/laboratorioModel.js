import { query } from '../config/db.js';

export async function create({ area_id, nome, localizacao = null, capacidade, descricao = null }) {
  const sql = `
    INSERT INTO laboratorios (area_id, nome, localizacao, capacidade, descricao)
    VALUES (?, ?, ?, ?, ?)
  `;

  const result = await query(sql, [area_id, nome, localizacao, capacidade, descricao]);

  return await findById(result.insertId);
}

// Filtros opcionais: area_id (número) e ativo (boolean). Sem filtro, lista todos.
export async function findAll({ area_id, ativo } = {}) {
  const conditions = [];
  const params = [];

  if (area_id !== undefined) {
    conditions.push('area_id = ?');
    params.push(area_id);
  }

  if (ativo !== undefined) {
    conditions.push('ativo = ?');
    params.push(ativo);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `SELECT * FROM laboratorios ${where} ORDER BY area_id, nome`;

  return await query(sql, params);
}

export async function findById(id) {
  const sql = 'SELECT * FROM laboratorios WHERE id = ?';
  const results = await query(sql, [id]);

  return results.length > 0 ? results[0] : null;
}

// area_id não é atualizado: a área de um laboratório é fixa (ver validateTrocaDeArea)
export async function updateById(id, { nome, localizacao = null, capacidade, descricao = null }) {
  const sql = `
    UPDATE laboratorios
    SET
      nome = ?,
      localizacao = ?,
      capacidade = ?,
      descricao = ?
    WHERE id = ?
  `;

  await query(sql, [nome, localizacao, capacidade, descricao, id]);

  return await findById(id);
}

// Desativa em vez de apagar: reservas, bancadas e equipamentos referenciam laboratorios(id)
export async function deactivateById(id) {
  const sql = `
    UPDATE laboratorios
    SET ativo = FALSE
    WHERE id = ? AND ativo = TRUE
  `;

  const result = await query(sql, [id]);

  return result.affectedRows > 0;
}
