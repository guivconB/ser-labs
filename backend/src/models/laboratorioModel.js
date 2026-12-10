import { query } from '../config/db.js';

// Junta o código da área (SAUDE/TI), que o frontend usa para separar os laboratórios.
const SELECT_LABORATORIO = `
  SELECT
    l.id,
    l.unidade_id,
    l.area_id,
    a.codigo AS area_codigo,
    l.nome,
    l.localizacao,
    l.capacidade,
    l.descricao,
    l.foto_url,
    l.ativo
  FROM laboratorios l
  JOIN areas a ON a.id = l.area_id
`;

// O MySQL devolve BOOLEAN como 0/1; a API responde true/false.
function toLaboratorio(row) {
  return { ...row, ativo: Boolean(row.ativo) };
}

export async function create({
  unidade_id,
  area_id,
  nome,
  localizacao = null,
  capacidade,
  descricao = null,
}) {
  let result;
  if (unidade_id !== undefined && unidade_id !== null) {
    const sql = `
      INSERT INTO laboratorios (unidade_id, area_id, nome, localizacao, capacidade, descricao)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    result = await query(sql, [unidade_id, area_id, nome, localizacao, capacidade, descricao]);
  } else {
    const sql = `
      INSERT INTO laboratorios (area_id, nome, localizacao, capacidade, descricao)
      VALUES (?, ?, ?, ?, ?)
    `;
    result = await query(sql, [area_id, nome, localizacao, capacidade, descricao]);
  }

  return await findById(result.insertId);
}

// Filtros opcionais: unidade_id, area_id (número) e ativo (boolean). Sem filtro, lista todos.
export async function findAll({ unidade_id, area_id, ativo } = {}) {
  const conditions = [];
  const params = [];

  if (unidade_id !== undefined) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }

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

export async function findById(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const sql = `${SELECT_LABORATORIO} WHERE l.id = ? AND l.unidade_id = ?`;
    const results = await query(sql, [id, unidadeId]);
    return results.length > 0 ? toLaboratorio(results[0]) : null;
  }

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

export async function saveFoto(
  id,
  { foto_url, foto_blob, foto_mime, foto_storage_key = null, foto_storage_provider = null },
) {
  await query(
    'UPDATE laboratorios SET foto_url = ?, foto_blob = ?, foto_mime = ?, foto_storage_key = ?, foto_storage_provider = ? WHERE id = ?',
    [foto_url, foto_blob, foto_mime, foto_storage_key, foto_storage_provider, id],
  );

  return await findById(id);
}

export async function findFoto(id) {
  const rows = await query(
    'SELECT foto_blob, foto_mime, foto_storage_key, foto_storage_provider FROM laboratorios WHERE id = ?',
    [id],
  );
  return rows[0] ?? null;
}

export async function removeFoto(id) {
  await query(
    'UPDATE laboratorios SET foto_url = NULL, foto_blob = NULL, foto_mime = NULL, foto_storage_key = NULL, foto_storage_provider = NULL WHERE id = ?',
    [id],
  );

  return await findById(id);
}

// Desativa em vez de apagar: reservas, bancadas e equipamentos referenciam laboratorios(id)
export async function deactivateById(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const sql = `
      UPDATE laboratorios
      SET ativo = FALSE
      WHERE id = ? AND unidade_id = ? AND ativo = TRUE
    `;
    const result = await query(sql, [id, unidadeId]);
    return result.affectedRows > 0;
  }

  const sql = `
    UPDATE laboratorios
    SET ativo = FALSE
    WHERE id = ? AND ativo = TRUE
  `;

  const result = await query(sql, [id]);

  return result.affectedRows > 0;
}

// Desfaz a desativação. Só afeta laboratórios inativos.
export async function reactivateById(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const sql = `
      UPDATE laboratorios
      SET ativo = TRUE
      WHERE id = ? AND unidade_id = ? AND ativo = FALSE
    `;
    const result = await query(sql, [id, unidadeId]);
    return result.affectedRows > 0;
  }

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

export async function findLiveStatus(unidadeId = undefined) {
  const unitCondition = unidadeId !== undefined && unidadeId !== null ? 'AND l.unidade_id = ?' : '';
  const sql = `
    SELECT
      l.id AS laboratorio_id,
      l.nome,
      l.localizacao,
      a.codigo AS area_codigo,
      u_atual.nome AS docente,
      r_atual.disciplina AS disciplina,
      TIME_FORMAT(rb_atual.hora_inicio, '%H:%i') AS hora_inicio,
      TIME_FORMAT(rb_atual.hora_fim, '%H:%i') AS hora_fim,
      (
        SELECT TIME_FORMAT(MIN(rb_prox.hora_inicio), '%H:%i')
        FROM reserva_blocos rb_prox
        JOIN reservas r_prox ON r_prox.id = rb_prox.reserva_id
        WHERE rb_prox.laboratorio_id = l.id
          AND rb_prox.ativo = TRUE
          AND r_prox.status = 'APROVADA'
          AND rb_prox.data = CURDATE()
          AND rb_prox.hora_inicio > CURTIME()
      ) AS proxima_reserva
    FROM laboratorios l
    JOIN areas a ON a.id = l.area_id
    LEFT JOIN reserva_blocos rb_atual ON rb_atual.id = (
      SELECT rb1.id
      FROM reserva_blocos rb1
      JOIN reservas r1 ON r1.id = rb1.reserva_id
      LEFT JOIN uso_laboratorio ul1 ON ul1.reserva_bloco_id = rb1.id
      WHERE rb1.laboratorio_id = l.id
        AND rb1.ativo = TRUE
        AND r1.status = 'APROVADA'
        AND rb1.data = CURDATE()
        AND (
          (ul1.iniciado_em IS NOT NULL AND ul1.encerrado_em IS NULL AND CURTIME() <= rb1.hora_fim)
          OR
          (rb1.hora_inicio <= CURTIME() AND rb1.hora_fim > CURTIME() AND ul1.encerrado_em IS NULL)
        )
      ORDER BY rb1.hora_inicio ASC, rb1.id ASC
      LIMIT 1
    )
    LEFT JOIN reservas r_atual ON r_atual.id = rb_atual.reserva_id
    LEFT JOIN usuarios u_atual ON u_atual.id = r_atual.docente_id
    WHERE l.ativo = TRUE ${unitCondition}
    ORDER BY l.area_id, l.nome
  `;

  return unidadeId !== undefined && unidadeId !== null
    ? await query(sql, [unidadeId])
    : await query(sql);
}

export async function countAgendamentosPeriodo(id, { inicio, fim }) {
  const rows = await query(
    `SELECT COUNT(*) AS total
     FROM reserva_blocos rb
     JOIN reservas r ON r.id = rb.reserva_id
     WHERE rb.laboratorio_id = ?
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND rb.ativo = TRUE
       AND rb.data BETWEEN ? AND ?`,
    [id, inicio, fim],
  );
  return Number(rows[0]?.total) || 0;
}

export async function findProfessoresFrequentes(id, { inicio, fim }) {
  return await query(
    `SELECT
       u.id AS docente_id,
       u.nome AS docente_nome,
       COUNT(*) AS total
     FROM reserva_blocos rb
     JOIN reservas r ON r.id = rb.reserva_id
     JOIN usuarios u ON u.id = r.docente_id
     WHERE rb.laboratorio_id = ?
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND rb.ativo = TRUE
       AND rb.data BETWEEN ? AND ?
     GROUP BY u.id, u.nome
     ORDER BY total DESC, u.nome ASC
     LIMIT 5`,
    [id, inicio, fim],
  );
}

export async function findHorariosMaisSolicitados(id, { inicio, fim }) {
  return await query(
    `SELECT
       TIME_FORMAT(rb.hora_inicio, '%H:%i') AS hora_inicio,
       COUNT(*) AS total
     FROM reserva_blocos rb
     JOIN reservas r ON r.id = rb.reserva_id
     WHERE rb.laboratorio_id = ?
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND rb.ativo = TRUE
       AND rb.data BETWEEN ? AND ?
     GROUP BY TIME_FORMAT(rb.hora_inicio, '%H:%i')
     ORDER BY total DESC, hora_inicio ASC
     LIMIT 5`,
    [id, inicio, fim],
  );
}

export async function findAgendamentosSemana(id, { inicioSemana, fimSemana }) {
  return await query(
    `SELECT
       r.id AS reserva_id,
       DATE_FORMAT(rb.data, '%Y-%m-%d') AS data,
       TIME_FORMAT(rb.hora_inicio, '%H:%i') AS hora_inicio,
       TIME_FORMAT(rb.hora_fim, '%H:%i') AS hora_fim,
       u.nome AS docente_nome,
       r.disciplina AS disciplina,
       r.status AS status
     FROM reserva_blocos rb
     JOIN reservas r ON r.id = rb.reserva_id
     JOIN usuarios u ON u.id = r.docente_id
     WHERE rb.laboratorio_id = ?
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND rb.ativo = TRUE
       AND rb.data BETWEEN ? AND ?
     ORDER BY rb.data ASC, rb.hora_inicio ASC, r.id ASC`,
    [id, inicioSemana, fimSemana],
  );
}
