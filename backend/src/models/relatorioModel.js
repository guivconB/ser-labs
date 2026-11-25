import { query } from '../config/db.js';

// Converte o mês final e a quantidade de meses em um intervalo de datas [início, fim).
// Ex.: mes_ano '2026-11' e meses 3 => ['2026-09-01', '2026-12-01'].
export function intervaloDoPeriodo(mes_ano, meses = 1) {
  const [ano, mes] = String(mes_ano).split('-').map(Number);
  const total = Number.isInteger(meses) && meses > 0 ? meses : 1;
  const primeiroDia = (indiceMes) => {
    const a = ano + Math.floor(indiceMes / 12);
    const m = (((indiceMes % 12) + 12) % 12) + 1;
    return `${a}-${String(m).padStart(2, '0')}-01`;
  };
  const indiceFinal = mes - 1;
  return [primeiroDia(indiceFinal - total + 1), primeiroDia(indiceFinal + 1)];
}

export async function getHorasPorArea({ mes_ano, meses = 1, unidade_id }) {
  const unitCondition =
    unidade_id !== undefined && unidade_id !== null ? 'AND l.unidade_id = ?' : '';
  const sql = `
    SELECT
      a.codigo AS area_codigo,
      COUNT(DISTINCT l.id) AS total_laboratorios,
      COALESCE(SUM(
        CASE
          WHEN r.id IS NOT NULL
          THEN TIMESTAMPDIFF(MINUTE, rb.hora_inicio, rb.hora_fim) / 60
          ELSE 0
        END
      ), 0) AS horas_reservadas
    FROM areas a
    LEFT JOIN laboratorios l ON l.area_id = a.id AND l.ativo = TRUE ${unitCondition}
    LEFT JOIN reserva_blocos rb
      ON rb.laboratorio_id = l.id
      AND rb.ativo = TRUE
      AND rb.data >= ?
      AND rb.data < ?
    LEFT JOIN reservas r
      ON r.id = rb.reserva_id
      AND r.status = 'APROVADA'
    GROUP BY a.id, a.codigo
    ORDER BY a.id
  `;

  const intervalo = intervaloDoPeriodo(mes_ano, meses);
  const params =
    unidade_id !== undefined && unidade_id !== null ? [unidade_id, ...intervalo] : intervalo;
  return await query(sql, params);
}

export async function getDocentesTop({ mes_ano, meses = 1, area_codigo = null, unidade_id }) {
  const conditions = ["r.status = 'APROVADA'", 'rb.ativo = TRUE', 'rb.data >= ?', 'rb.data < ?'];
  const params = intervaloDoPeriodo(mes_ano, meses);

  if (unidade_id !== undefined && unidade_id !== null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }

  if (area_codigo) {
    conditions.push('a.codigo = ?');
    params.push(area_codigo);
  }

  const sql = `
    SELECT
      u.nome AS nome,
      ROUND(SUM(TIMESTAMPDIFF(MINUTE, rb.hora_inicio, rb.hora_fim)) / 60, 1) AS horas
    FROM reserva_blocos rb
    JOIN reservas r ON r.id = rb.reserva_id
    JOIN usuarios u ON u.id = r.docente_id
    JOIN laboratorios l ON l.id = rb.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    WHERE ${conditions.join(' AND ')}
    GROUP BY u.id, u.nome
    ORDER BY horas DESC, u.nome ASC
    LIMIT 5
  `;

  return await query(sql, params);
}

export async function getHorariosPico({ mes_ano, meses = 1, area_codigo = null, unidade_id }) {
  const conditions = ["r.status = 'APROVADA'", 'rb.ativo = TRUE', 'rb.data >= ?', 'rb.data < ?'];
  const params = intervaloDoPeriodo(mes_ano, meses);

  if (unidade_id !== undefined && unidade_id !== null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }

  if (area_codigo) {
    conditions.push('a.codigo = ?');
    params.push(area_codigo);
  }

  const sql = `
    SELECT
      CONCAT(TIME_FORMAT(rb.hora_inicio, '%H:%i'), ' - ', TIME_FORMAT(rb.hora_fim, '%H:%i')) AS horario,
      COUNT(*) AS solicitacoes
    FROM reserva_blocos rb
    JOIN reservas r ON r.id = rb.reserva_id
    JOIN laboratorios l ON l.id = rb.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    WHERE ${conditions.join(' AND ')}
    GROUP BY rb.hora_inicio, rb.hora_fim
    ORDER BY solicitacoes DESC, rb.hora_inicio ASC
    LIMIT 5
  `;

  return await query(sql, params);
}

export async function getContagemPorStatus({ mes_ano, meses = 1, area_codigo = null, unidade_id }) {
  const conditions = [
    `EXISTS (
      SELECT 1 FROM reserva_blocos rb
      WHERE rb.reserva_id = r.id AND rb.data >= ? AND rb.data < ?
    )`,
  ];
  const params = intervaloDoPeriodo(mes_ano, meses);

  if (unidade_id !== undefined && unidade_id !== null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }

  if (area_codigo) {
    conditions.push('a.codigo = ?');
    params.push(area_codigo);
  }

  const sql = `
    SELECT
      r.status AS status,
      COUNT(*) AS total
    FROM reservas r
    JOIN laboratorios l ON l.id = r.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    WHERE ${conditions.join(' AND ')}
    GROUP BY r.status
  `;

  return await query(sql, params);
}

export async function getTempoMedioAprovacao({
  mes_ano,
  meses = 1,
  area_codigo = null,
  unidade_id,
}) {
  const conditions = [
    `EXISTS (
      SELECT 1 FROM reserva_blocos rb
      WHERE rb.reserva_id = r.id AND rb.data >= ? AND rb.data < ?
    )`,
  ];
  const params = intervaloDoPeriodo(mes_ano, meses);

  if (unidade_id !== undefined && unidade_id !== null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }

  if (area_codigo) {
    conditions.push('a.codigo = ?');
    params.push(area_codigo);
  }

  const sql = `
    SELECT
      AVG(TIMESTAMPDIFF(MINUTE, r.criado_em, ap.decidido_em) / 60) AS tempo_medio_horas
    FROM aprovacoes ap
    JOIN reservas r ON r.id = ap.reserva_id
    JOIN laboratorios l ON l.id = r.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    WHERE ${conditions.join(' AND ')}
  `;

  const rows = await query(sql, params);
  return rows[0]?.tempo_medio_horas ?? null;
}

export async function getDadosExportacao({ mes_ano, meses = 1, area_codigo = null, unidade_id }) {
  const conditions = ['rb.data >= ?', 'rb.data < ?'];
  const params = intervaloDoPeriodo(mes_ano, meses);

  if (unidade_id !== undefined && unidade_id !== null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }

  if (area_codigo) {
    conditions.push('a.codigo = ?');
    params.push(area_codigo);
  }

  const sql = `
    SELECT
      r.codigo AS codigo,
      DATE_FORMAT(rb.data, '%Y-%m-%d') AS data,
      TIME_FORMAT(rb.hora_inicio, '%H:%i') AS hora_inicio,
      TIME_FORMAT(rb.hora_fim, '%H:%i') AS hora_fim,
      l.nome AS laboratorio,
      a.codigo AS area,
      u.nome AS docente,
      r.curso AS curso,
      r.disciplina AS disciplina,
      COALESCE(rb.qtd_alunos, r.qtd_alunos) AS qtd_alunos,
      r.status AS status,
      DATE_FORMAT(r.criado_em, '%Y-%m-%d %H:%i:%s') AS criado_em,
      ap.decisao AS decisao,
      ap.justificativa AS justificativa
    FROM reserva_blocos rb
    JOIN reservas r ON r.id = rb.reserva_id
    JOIN laboratorios l ON l.id = rb.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    JOIN usuarios u ON u.id = r.docente_id
    LEFT JOIN aprovacoes ap ON ap.id = (
      SELECT ap2.id
      FROM aprovacoes ap2
      WHERE ap2.reserva_id = r.id
      ORDER BY ap2.decidido_em DESC, ap2.id DESC
      LIMIT 1
    )
    WHERE ${conditions.join(' AND ')}
    ORDER BY rb.data ASC, rb.hora_inicio ASC, r.id ASC
  `;

  return await query(sql, params);
}
