import { query } from '../config/db.js';
import { calcularJanelaPeriodo } from '../config/timezone.js';

// Converte o mês final e a quantidade de meses em um intervalo de datas [início, fim).
// Ex.: mes_ano '2026-11' e meses 3 => ['2026-09-01', '2026-12-01'].
export function intervaloDoPeriodo(mes_ano, meses = 1) {
  const { inicioSql, fimExclusivoSql } = calcularJanelaPeriodo(mes_ano, meses);
  return [inicioSql, fimExclusivoSql];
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

export async function getOcupacaoPorLaboratorio({
  mes_ano,
  meses = 1,
  area_codigo = null,
  unidade_id,
}) {
  const conditions = ['l.ativo = TRUE'];
  const params = [...intervaloDoPeriodo(mes_ano, meses)];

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
      l.id AS id,
      l.nome AS nome,
      a.codigo AS area_codigo,
      l.capacidade AS capacidade,
      COALESCE(SUM(
        CASE
          WHEN r.id IS NOT NULL
          THEN TIMESTAMPDIFF(MINUTE, rb.hora_inicio, rb.hora_fim) / 60
          ELSE 0
        END
      ), 0) AS horas_reservadas,
      COUNT(DISTINCT r.id) AS total_reservas,
      COALESCE(SUM(
        CASE
          WHEN r.id IS NOT NULL
          THEN COALESCE(rb.qtd_alunos, r.qtd_alunos, 0)
          ELSE 0
        END
      ), 0) AS total_alunos
    FROM laboratorios l
    JOIN areas a ON a.id = l.area_id
    LEFT JOIN reserva_blocos rb
      ON rb.laboratorio_id = l.id
      AND rb.ativo = TRUE
      AND rb.data >= ?
      AND rb.data < ?
    LEFT JOIN reservas r
      ON r.id = rb.reserva_id
      AND r.status = 'APROVADA'
    WHERE ${conditions.join(' AND ')}
    GROUP BY l.id, l.nome, a.codigo, l.capacidade
    ORDER BY horas_reservadas DESC, l.nome ASC
  `;

  return await query(sql, params);
}

export async function getUsoAulas({ mes_ano, meses = 1, area_codigo = null, unidade_id }) {
  const conditions = ["r.status = 'APROVADA'", 'rb.ativo = TRUE', 'rb.data >= ?', 'rb.data < ?'];
  const params = [...intervaloDoPeriodo(mes_ano, meses)];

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
      COUNT(rb.id) AS blocos_aprovados,
      COUNT(ul.id) AS aulas_iniciadas,
      COUNT(ul.encerrado_em) AS aulas_finalizadas,
      AVG(
        CASE
          WHEN ul.encerrado_em IS NOT NULL
          THEN TIMESTAMPDIFF(MINUTE, ul.iniciado_em, ul.encerrado_em)
          ELSE NULL
        END
      ) AS duracao_media_min
    FROM reserva_blocos rb
    JOIN reservas r ON r.id = rb.reserva_id
    JOIN laboratorios l ON l.id = rb.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    LEFT JOIN uso_laboratorio ul ON ul.reserva_bloco_id = rb.id
    WHERE ${conditions.join(' AND ')}
  `;

  const rows = await query(sql, params);
  return rows[0] ?? {};
}

export async function getFeedbackResumo({ mes_ano, meses = 1, area_codigo = null, unidade_id }) {
  const conditions = ['rb.data >= ?', 'rb.data < ?'];
  const params = [...intervaloDoPeriodo(mes_ano, meses)];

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
      COUNT(f.id) AS total_avaliacoes,
      AVG(f.nota) AS nota_media
    FROM feedbacks f
    JOIN reserva_blocos rb ON rb.id = f.reserva_bloco_id
    JOIN laboratorios l ON l.id = rb.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    WHERE ${conditions.join(' AND ')}
  `;

  const rows = await query(sql, params);
  return rows[0] ?? {};
}

export async function getResumoInfraestrutura({ area_codigo = null, unidade_id }) {
  const conditions = [];
  const params = [];

  if (unidade_id !== undefined && unidade_id !== null) {
    conditions.push('l.unidade_id = ?');
    params.push(unidade_id);
  }

  if (area_codigo) {
    conditions.push('a.codigo = ?');
    params.push(area_codigo);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sqlEquip = `
    SELECT
      COALESCE(SUM(CASE WHEN e.estado = 'OPERACIONAL' THEN e.quantidade ELSE 0 END), 0) AS operacionais,
      COALESCE(SUM(CASE WHEN e.estado = 'EM_MANUTENCAO' THEN e.quantidade ELSE 0 END), 0) AS em_manutencao
    FROM equipamentos e
    JOIN laboratorios l ON l.id = e.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    ${whereClause}
  `;

  const sqlOcorr = `
    SELECT
      COALESCE(SUM(CASE WHEN o.status IN ('ABERTA', 'EM_ANALISE') THEN 1 ELSE 0 END), 0) AS abertas,
      COALESCE(SUM(CASE WHEN o.status = 'RESOLVIDA' THEN 1 ELSE 0 END), 0) AS resolvidas
    FROM ocorrencias o
    JOIN bancadas b ON b.id = o.bancada_id
    JOIN laboratorios l ON l.id = b.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    ${whereClause}
  `;

  const [equipRows, ocorrRows] = await Promise.all([
    query(sqlEquip, params),
    query(sqlOcorr, params),
  ]);

  return {
    ...(equipRows[0] ?? {}),
    ...(ocorrRows[0] ?? {}),
  };
}

export async function getTopCursos({ mes_ano, meses = 1, area_codigo = null, unidade_id }) {
  const conditions = [
    "r.status = 'APROVADA'",
    'rb.ativo = TRUE',
    'rb.data >= ?',
    'rb.data < ?',
    "r.curso IS NOT NULL AND TRIM(r.curso) <> ''",
  ];
  const params = [...intervaloDoPeriodo(mes_ano, meses)];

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
      r.curso AS curso,
      COUNT(DISTINCT r.id) AS solicitacoes,
      ROUND(SUM(TIMESTAMPDIFF(MINUTE, rb.hora_inicio, rb.hora_fim)) / 60, 1) AS horas,
      COALESCE(SUM(COALESCE(rb.qtd_alunos, r.qtd_alunos, 0)), 0) AS alunos
    FROM reserva_blocos rb
    JOIN reservas r ON r.id = rb.reserva_id
    JOIN laboratorios l ON l.id = rb.laboratorio_id
    JOIN areas a ON a.id = l.area_id
    WHERE ${conditions.join(' AND ')}
    GROUP BY r.curso
    ORDER BY horas DESC, solicitacoes DESC, r.curso ASC
    LIMIT 5
  `;

  return await query(sql, params);
}
