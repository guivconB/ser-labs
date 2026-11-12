import { query } from '../config/db.js';

// Junta o código da área (SAUDE/TI), que o frontend usa para separar os laboratórios.
const SELECT_LABORATORIO = `
  SELECT
    l.id,
    l.area_id,
    a.codigo AS area_codigo,
    l.nome,
    l.localizacao,
    l.capacidade,
    l.descricao,
    l.ativo
  FROM laboratorios l
  JOIN areas a ON a.id = l.area_id
`;

// O MySQL devolve BOOLEAN como 0/1; a API responde true/false.
function toLaboratorio(row) {
  return { ...row, ativo: Boolean(row.ativo) };
}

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
    conditions.push('l.area_id = ?');
    params.push(area_id);
  }

  if (ativo !== undefined) {
    conditions.push('l.ativo = ?');
    params.push(ativo);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `${SELECT_LABORATORIO} ${where} ORDER BY l.area_id, l.nome`;
  const rows = await query(sql, params);

  return rows.map(toLaboratorio);
}

export async function findById(id) {
  const sql = `${SELECT_LABORATORIO} WHERE l.id = ?`;
  const results = await query(sql, [id]);

  return results.length > 0 ? toLaboratorio(results[0]) : null;
}

// Equipamentos do laboratório para a tela de agendamento. Os INATIVO (baixados) ficam de fora;
// EM_MANUTENCAO continua na lista, com o estado, para o docente saber que não está disponível.
export async function findEquipamentos(laboratorioId) {
  const sql = `
    SELECT id, nome, descricao, quantidade, estado
    FROM equipamentos
    WHERE laboratorio_id = ? AND estado <> 'INATIVO'
    ORDER BY nome
  `;

  return await query(sql, [laboratorioId]);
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

// Desfaz a desativação. Só afeta laboratórios inativos.
export async function reactivateById(id) {
  const sql = `
    UPDATE laboratorios
    SET ativo = TRUE
    WHERE id = ? AND ativo = FALSE
  `;

  const result = await query(sql, [id]);

  return result.affectedRows > 0;
}

export async function availability(id, { mes, data }) {
  const rows = await query(
    `SELECT rb.id, rb.reserva_id, rb.data,
      TIME_FORMAT(rb.hora_inicio, '%H:%i') AS hora_inicio,
      TIME_FORMAT(rb.hora_fim, '%H:%i') AS hora_fim,
      rb.grupo, rb.qtd_alunos, r.status, r.codigo, r.docente_id, u.nome AS docente_nome,
      r.disciplina
     FROM reserva_blocos rb
     JOIN reservas r ON r.id = rb.reserva_id
     JOIN usuarios u ON u.id = r.docente_id
     WHERE rb.laboratorio_id = ?
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND ${data ? 'rb.data = ?' : 'DATE_FORMAT(rb.data, "%Y-%m") = ?'}
     ORDER BY rb.data, rb.hora_inicio, rb.grupo`,
    [id, data || mes],
  );
  return rows;
}

export async function availabilityRules(id) {
  const rows = await query(
    `SELECT a.duracao_bloco_min, a.buffer_min
     FROM laboratorios l JOIN areas a ON a.id = l.area_id
     WHERE l.id = ?`,
    [id],
  );
  return rows[0] ?? null;
}
