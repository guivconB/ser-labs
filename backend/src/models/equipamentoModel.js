import { query } from '../config/db.js';

const SELECT_EQUIPAMENTO = `
  SELECT
    e.id,
    e.laboratorio_id,
    e.bancada_id,
    e.nome,
    e.descricao,
    e.patrimonio,
    e.quantidade,
    e.estado,
    e.atualizado_por,
    e.atualizado_em,
    l.nome AS laboratorio_nome,
    l.unidade_id,
    l.area_id,
    u.nome AS atualizado_por_nome
  FROM equipamentos e
  JOIN laboratorios l ON l.id = e.laboratorio_id
  LEFT JOIN usuarios u ON u.id = e.atualizado_por
`;

export async function findAll({
  unidade_id = null,
  laboratorio_id = null,
  area_id = null,
  estado = null,
} = {}) {
  const conditions = [];
  const params = [];

  if (unidade_id != null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }
  if (laboratorio_id != null) {
    conditions.push('e.laboratorio_id = ?');
    params.push(laboratorio_id);
  }
  if (area_id != null) {
    conditions.push('l.area_id = ?');
    params.push(area_id);
  }
  if (estado != null) {
    conditions.push('e.estado = ?');
    params.push(estado);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `${SELECT_EQUIPAMENTO} ${where} ORDER BY l.nome, e.nome`;
  return await query(sql, params);
}

export async function findByLaboratorio(laboratorioId, unidadeId = null) {
  return await findAll({ laboratorio_id: laboratorioId, unidade_id: unidadeId });
}

export async function findById(id, unidadeId = null) {
  const conditions = ['e.id = ?'];
  const params = [id];

  if (unidadeId != null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidadeId);
  }

  const sql = `${SELECT_EQUIPAMENTO} WHERE ${conditions.join(' AND ')}`;
  const rows = await query(sql, params);
  return rows[0] ?? null;
}

export async function create({
  laboratorio_id,
  bancada_id = null,
  nome,
  descricao = null,
  patrimonio = null,
  quantidade = 1,
  estado = 'OPERACIONAL',
  atualizado_por = null,
}) {
  const sql = `
    INSERT INTO equipamentos
      (laboratorio_id, bancada_id, nome, descricao, patrimonio, quantidade, estado, atualizado_por)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const result = await query(sql, [
    laboratorio_id,
    bancada_id,
    nome,
    descricao,
    patrimonio,
    quantidade,
    estado,
    atualizado_por,
  ]);
  return await findById(result.insertId);
}

export async function updateById(
  id,
  {
    bancada_id = null,
    nome,
    descricao = null,
    patrimonio = null,
    quantidade,
    estado,
    atualizado_por = null,
  },
) {
  const sql = `
    UPDATE equipamentos
    SET
      bancada_id = ?,
      nome = ?,
      descricao = ?,
      patrimonio = ?,
      quantidade = ?,
      estado = ?,
      atualizado_por = ?
    WHERE id = ?
  `;
  await query(sql, [
    bancada_id,
    nome,
    descricao,
    patrimonio,
    quantidade,
    estado,
    atualizado_por,
    id,
  ]);
  return await findById(id);
}

export async function hasOcorrencias(id) {
  const rows = await query('SELECT 1 FROM ocorrencias WHERE equipamento_id = ? LIMIT 1', [id]);
  return rows.length > 0;
}

export async function deleteById(id) {
  const result = await query('DELETE FROM equipamentos WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

export async function findBancadaById(bancadaId) {
  const rows = await query('SELECT id, laboratorio_id FROM bancadas WHERE id = ? LIMIT 1', [
    bancadaId,
  ]);
  return rows[0] ?? null;
}

export async function inactivateById(id, atualizadoPor = null) {
  await query("UPDATE equipamentos SET estado = 'INATIVO', atualizado_por = ? WHERE id = ?", [
    atualizadoPor,
    id,
  ]);
  return await findById(id);
}
