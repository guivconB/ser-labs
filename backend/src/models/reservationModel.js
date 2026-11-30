import { query } from '../config/db.js';
import { fromSQLInTimezone, nowInTimezone } from '../config/timezone.js';
import { calcularSituacaoAula } from './reservaBlocoModel.js';

const LABORATORY_RULES_SELECT = `
  SELECT
    l.id,
    l.unidade_id,
    l.ativo,
    l.area_id,
    a.codigo,
    a.antecedencia_min_horas,
    a.antecedencia_max_dias,
    a.lotacao_padrao,
    a.duracao_bloco_min,
    a.buffer_min,
    a.max_datas_por_reserva
  FROM laboratorios l
  JOIN areas a ON a.id = l.area_id
`;

const RESERVATION_SELECT = `
  SELECT r.*, COALESCE(r.turma, t.turma) AS periodo_turma,
    a.id AS area_id, a.codigo AS area, l.nome AS laboratorio_nome,
    u.nome AS docente_nome, p.codigo AS pap_codigo,
    p.nome_arquivo AS pap_nome_arquivo, p.mime_type AS pap_mime_type,
    p.tamanho_bytes AS pap_tamanho_bytes
  FROM reservas r
  JOIN laboratorios l ON l.id = r.laboratorio_id
  JOIN areas a ON a.id = l.area_id
  JOIN usuarios u ON u.id = r.docente_id
  LEFT JOIN turmas t ON t.id = r.turma_id
  LEFT JOIN paps p ON p.reserva_id = r.id
`;

function modelError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function normalizeBlock(block, now = null, timezone = null) {
  const normalized = {
    ...block,
    data: String(block.data).slice(0, 10),
    hora_inicio: String(block.hora_inicio).slice(0, 5),
    hora_fim: String(block.hora_fim).slice(0, 5),
  };

  if (block.bloco_id != null || block.id != null) {
    normalized.bloco_id = block.bloco_id ?? block.id;
  }

  if (
    block.reserva_id != null ||
    block.iniciado_em !== undefined ||
    block.encerrado_em !== undefined
  ) {
    normalized.situacao_aula = calcularSituacaoAula(block, now, timezone);
    normalized.iniciado_em = block.iniciado_em ?? null;
    normalized.encerrado_em = block.encerrado_em ?? null;
  }

  return normalized;
}

export async function getLaboratoryRules(laboratorioId, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const rows = await query(`${LABORATORY_RULES_SELECT} WHERE l.id = ? AND l.unidade_id = ?`, [
      laboratorioId,
      unidadeId,
    ]);
    return rows[0] ?? null;
  }
  const rows = await query(`${LABORATORY_RULES_SELECT} WHERE l.id = ?`, [laboratorioId]);
  return rows[0] ?? null;
}

export async function create(
  connection,
  {
    unidade_id,
    docente_id,
    laboratorio_id,
    turma_id = null,
    turma = null,
    curso = null,
    disciplina = null,
    qtd_alunos,
    observacao = null,
    pap = null,
    horarios,
    timezone = null,
  },
) {
  const [laboratories] = await connection.execute(
    `${LABORATORY_RULES_SELECT} WHERE l.id = ? FOR UPDATE`,
    [laboratorio_id],
  );
  const rules = laboratories[0];

  if (!rules) {
    throw modelError('LABORATORY_NOT_FOUND', 'Laboratório não encontrado');
  }
  if (
    unidade_id !== undefined &&
    unidade_id !== null &&
    rules.unidade_id != null &&
    Number(rules.unidade_id) !== Number(unidade_id)
  ) {
    throw modelError('LABORATORY_NOT_FOUND', 'Laboratório não encontrado');
  }
  if (Number(rules.ativo) !== 1) {
    throw modelError('LABORATORY_INACTIVE', 'O laboratório está inativo');
  }

  const [conflictRows] = await connection.execute(
    `SELECT rb.id FROM reserva_blocos rb
       JOIN reservas r ON r.id = rb.reserva_id
       WHERE rb.laboratorio_id = ? AND r.status IN ('PENDENTE', 'APROVADA')
         AND rb.ativo = TRUE
         AND (${horarios
           .map(
             () =>
               `(rb.data = ? AND TIMESTAMP(rb.data, rb.hora_inicio) < DATE_ADD(TIMESTAMP(?, ?), INTERVAL ? MINUTE)
                 AND TIMESTAMP(rb.data, rb.hora_fim) > DATE_SUB(TIMESTAMP(?, ?), INTERVAL ? MINUTE))`,
           )
           .join(' OR ')}) LIMIT 1`,
    [
      laboratorio_id,
      ...horarios.flatMap((block) => [
        block.data,
        block.data,
        block.hora_fim,
        rules.buffer_min,
        block.data,
        block.hora_inicio,
        rules.buffer_min,
      ]),
    ],
  );
  if (conflictRows.length > 0) {
    throw modelError('RESERVATION_TIME_CONFLICT', 'O horário solicitado já está ocupado');
  }

  const [docenteConflictRows] = await connection.execute(
    `SELECT rb.id FROM reserva_blocos rb
       JOIN reservas r ON r.id = rb.reserva_id
       WHERE r.docente_id = ? AND rb.laboratorio_id <> ?
         AND r.status IN ('PENDENTE', 'APROVADA')
         AND rb.ativo = TRUE
         AND (${horarios
           .map(
             () =>
               `(rb.data = ? AND TIMESTAMP(rb.data, rb.hora_inicio) < TIMESTAMP(?, ?)
                 AND TIMESTAMP(rb.data, rb.hora_fim) > TIMESTAMP(?, ?))`,
           )
           .join(' OR ')}) LIMIT 1`,
    [
      docente_id,
      laboratorio_id,
      ...horarios.flatMap((block) => [
        block.data,
        block.data,
        block.hora_fim,
        block.data,
        block.hora_inicio,
      ]),
    ],
  );
  if (docenteConflictRows.length > 0) {
    throw modelError(
      'DOCENTE_TIME_CONFLICT',
      'Você já possui uma reserva neste horário em outro laboratório',
    );
  }

  let result;
  const targetUnidadeId = rules.unidade_id ?? unidade_id;
  if (targetUnidadeId !== undefined && targetUnidadeId !== null) {
    [result] = await connection.execute(
      `
          INSERT INTO reservas
            (unidade_id, docente_id, laboratorio_id, turma_id, turma, status, curso, disciplina, qtd_alunos, observacao)
          VALUES (?, ?, ?, ?, ?, 'PENDENTE', ?, ?, ?, ?)
        `,
      [
        targetUnidadeId,
        docente_id,
        laboratorio_id,
        turma_id ?? null,
        turma ?? null,
        curso,
        disciplina,
        qtd_alunos,
        observacao,
      ],
    );
  } else {
    [result] = await connection.execute(
      `
          INSERT INTO reservas
            (docente_id, laboratorio_id, turma_id, turma, status, curso, disciplina, qtd_alunos, observacao)
          VALUES (?, ?, ?, ?, 'PENDENTE', ?, ?, ?, ?)
        `,
      [
        docente_id,
        laboratorio_id,
        turma_id ?? null,
        turma ?? null,
        curso,
        disciplina,
        qtd_alunos,
        observacao,
      ],
    );
  }

  if (pap) {
    if (pap.conteudo || pap.storage_key) {
      await connection.execute(
        `INSERT INTO paps
            (reserva_id, codigo, descricao, nome_arquivo, mime_type, tamanho_bytes, storage_key, storage_provider, conteudo)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          result.insertId,
          pap.codigo ?? null,
          pap.descricao ?? null,
          pap.nome_arquivo ?? null,
          pap.mime_type ?? null,
          pap.tamanho_bytes ?? null,
          pap.storage_key ?? null,
          pap.storage_provider ?? null,
          pap.conteudo ?? null,
        ],
      );
    } else {
      await connection.execute(
        'INSERT INTO paps (reserva_id, codigo, descricao) VALUES (?, ?, ?)',
        [result.insertId, pap.codigo, pap.descricao],
      );
    }
  }

  const values = [];
  const placeholders = horarios
    .map((horario) => {
      values.push(
        result.insertId,
        laboratorio_id,
        horario.data,
        horario.hora_inicio,
        horario.hora_fim,
        horario.grupo ?? 1,
        horario.qtd_alunos ?? null,
        true,
      );
      return '(?, ?, ?, ?, ?, ?, ?, ?)';
    })
    .join(', ');

  await connection.execute(
    `
        INSERT INTO reserva_blocos
          (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, qtd_alunos, ativo)
        VALUES ${placeholders}
      `,
    values,
  );

  const [rows] = await connection.execute(`${RESERVATION_SELECT} WHERE r.id = ?`, [
    result.insertId,
  ]);
  if (rows[0]) {
    const ano = nowInTimezone(timezone).year;
    const codigo = `${rules.codigo === 'SAUDE' ? 'SAU' : 'TI'}-${ano}-${String(result.insertId).padStart(5, '0')}`;
    await connection.execute('UPDATE reservas SET codigo = ? WHERE id = ?', [
      codigo,
      result.insertId,
    ]);
    rows[0].codigo = codigo;
  }
  rows[0].horarios = horarios.map((h) => normalizeBlock(h, null, timezone));
  rows[0].pap =
    rows[0].pap_codigo == null && rows[0].pap_nome_arquivo == null
      ? null
      : {
          codigo: rows[0].pap_codigo,
          nome_arquivo: rows[0].pap_nome_arquivo,
          mime_type: rows[0].pap_mime_type,
          tamanho_bytes: rows[0].pap_tamanho_bytes,
        };

  return rows[0];
}

async function lockPendingReservation(connection, id, areaId = null, unidadeId = undefined) {
  const [rows] = await connection.execute(
    `
      SELECT r.id, r.unidade_id, r.status, r.laboratorio_id, l.area_id,
        l.ativo AS laboratorio_ativo, a.buffer_min
      FROM reservas r
      JOIN laboratorios l ON l.id = r.laboratorio_id
      JOIN areas a ON a.id = l.area_id
      WHERE r.id = ?
      FOR UPDATE
    `,
    [id],
  );
  const reservation = rows[0];

  if (!reservation) return null;
  if (
    unidadeId !== undefined &&
    unidadeId !== null &&
    reservation.unidade_id != null &&
    Number(reservation.unidade_id) !== Number(unidadeId)
  ) {
    return null;
  }
  if (areaId != null && Number(reservation.area_id) !== Number(areaId)) {
    throw modelError('RESERVATION_FORBIDDEN', 'Você só pode operar reservas da sua área');
  }
  if (reservation.status !== 'PENDENTE') {
    throw modelError(
      'RESERVATION_NOT_PENDING',
      `A reserva não pode ser decidida porque está ${reservation.status}`,
    );
  }
  if (Number(reservation.laboratorio_ativo) !== 1) {
    throw modelError('LABORATORY_INACTIVE', 'O laboratório está inativo');
  }

  return reservation;
}

async function recordDecision(connection, id, evaluatorId, decision, justification) {
  await connection.execute(
    'INSERT INTO aprovacoes (reserva_id, avaliador_id, decisao, justificativa) VALUES (?, ?, ?, ?)',
    [id, evaluatorId, decision, justification],
  );
}

export async function approveById(
  connection,
  id,
  evaluatorId,
  justification = null,
  areaId = null,
  unidadeId = undefined,
) {
  const reservation = await lockPendingReservation(connection, id, areaId, unidadeId);

  if (!reservation) {
    return false;
  }

  await connection.execute('SELECT id FROM laboratorios WHERE id = ? FOR UPDATE', [
    reservation.laboratorio_id,
  ]);

  const [blocks] = await connection.execute(
    'SELECT data, hora_inicio, hora_fim FROM reserva_blocos WHERE reserva_id = ?',
    [id],
  );

  for (const block of blocks) {
    const [conflicts] = await connection.execute(
      `
          SELECT rb.id
          FROM reserva_blocos rb
          JOIN reservas r ON r.id = rb.reserva_id
          WHERE rb.laboratorio_id = ?
            AND rb.reserva_id <> ?
            AND rb.ativo = TRUE
            AND r.status = 'APROVADA'
            AND rb.data = ?
            AND TIMESTAMP(rb.data, rb.hora_inicio) < DATE_ADD(TIMESTAMP(?, ?), INTERVAL ? MINUTE)
            AND TIMESTAMP(rb.data, rb.hora_fim) > DATE_SUB(TIMESTAMP(?, ?), INTERVAL ? MINUTE)
          LIMIT 1
        `,
      [
        reservation.laboratorio_id,
        id,
        block.data,
        block.data,
        block.hora_fim,
        reservation.buffer_min,
        block.data,
        block.hora_inicio,
        reservation.buffer_min,
      ],
    );

    if (conflicts.length > 0) {
      throw modelError(
        'RESERVATION_TIME_CONFLICT',
        `O horário não está disponível considerando o buffer de ${reservation.buffer_min} minutos`,
      );
    }
  }

  await recordDecision(connection, id, evaluatorId, 'APROVADA', justification);
  await connection.execute("UPDATE reservas SET status = 'APROVADA' WHERE id = ?", [id]);
  await connection.execute('UPDATE reserva_blocos SET ativo = TRUE WHERE reserva_id = ?', [id]);

  return true;
}

export async function rejectById(
  connection,
  id,
  evaluatorId,
  justification = null,
  areaId = null,
  unidadeId = undefined,
) {
  const reservation = await lockPendingReservation(connection, id, areaId, unidadeId);

  if (!reservation) {
    return false;
  }

  await recordDecision(connection, id, evaluatorId, 'REJEITADA', justification);
  await connection.execute("UPDATE reservas SET status = 'REJEITADA' WHERE id = ?", [id]);
  await connection.execute('UPDATE reserva_blocos SET ativo = FALSE WHERE reserva_id = ?', [id]);

  return true;
}

export async function findAll(filters = {}) {
  return await findWithFilters(filters);
}

async function hydrate(rows, now = null, timezone = null) {
  if (rows.length === 0) return rows;
  if (!Object.hasOwn(rows[0], 'pap_codigo')) return rows;
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => '?').join(', ');
  const blocks = await query(
    `SELECT rb.id AS bloco_id, rb.reserva_id, rb.data, rb.hora_inicio, rb.hora_fim, rb.grupo, rb.qtd_alunos,
            ul.iniciado_em, ul.encerrado_em
     FROM reserva_blocos rb
     LEFT JOIN uso_laboratorio ul ON ul.reserva_bloco_id = rb.id
     WHERE rb.reserva_id IN (${placeholders}) ORDER BY rb.data, rb.hora_inicio, rb.grupo`,
    ids,
  );
  const grouped = new Map();
  for (const block of blocks) {
    const list = grouped.get(block.reserva_id) ?? [];
    list.push(normalizeBlock(block, now, timezone));
    grouped.set(block.reserva_id, list);
  }
  return rows.map((row) => ({
    ...row,
    horarios: grouped.get(row.id) ?? [],
    pap:
      row.pap_codigo == null && row.pap_nome_arquivo == null
        ? null
        : {
            codigo: row.pap_codigo,
            nome_arquivo: row.pap_nome_arquivo,
            mime_type: row.pap_mime_type,
            tamanho_bytes: row.pap_tamanho_bytes,
          },
  }));
}

export async function findWithFilters({
  unidade_id,
  status,
  area,
  laboratorio_id,
  data,
  area_id,
} = {}) {
  const conditions = [];
  const values = [];
  if (unidade_id !== undefined && unidade_id !== null) {
    conditions.push('r.unidade_id = ?');
    values.push(unidade_id);
  }
  if (status) {
    conditions.push('r.status = ?');
    values.push(status);
  }
  if (area) {
    conditions.push('a.codigo = ?');
    values.push(area);
  }
  if (laboratorio_id) {
    conditions.push('r.laboratorio_id = ?');
    values.push(laboratorio_id);
  }
  if (data) {
    conditions.push(
      'EXISTS (SELECT 1 FROM reserva_blocos rb_data WHERE rb_data.reserva_id = r.id AND rb_data.data = ?)',
    );
    values.push(data);
  }
  if (area_id) {
    conditions.push('l.area_id = ?');
    values.push(area_id);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return await hydrate(await query(`${RESERVATION_SELECT} ${where} ORDER BY r.id`, values));
}

export async function findById(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const rows = await query(`${RESERVATION_SELECT} WHERE r.id = ? AND r.unidade_id = ?`, [
      id,
      unidadeId,
    ]);
    return (await hydrate(rows))[0] ?? null;
  }
  const rows = await query(`${RESERVATION_SELECT} WHERE r.id = ?`, [id]);
  return (await hydrate(rows))[0] ?? null;
}

export async function findByCodigo(codigo, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const rows = await query(`${RESERVATION_SELECT} WHERE r.codigo = ? AND r.unidade_id = ?`, [
      codigo,
      unidadeId,
    ]);
    return (await hydrate(rows))[0] ?? null;
  }
  const rows = await query(`${RESERVATION_SELECT} WHERE r.codigo = ?`, [codigo]);
  return (await hydrate(rows))[0] ?? null;
}

export async function findMine(docenteId, periodo, now = null, options = {}) {
  const { unidade_id, timezone } = options ?? {};
  const agora = nowInTimezone(timezone, now);
  if (!agora.isValid) throw new Error('Data de referência inválida');
  const agoraSql = agora.toFormat('yyyy-MM-dd HH:mm:ss');
  const condition =
    periodo === 'historico'
      ? `AND (r.status IN ('REJEITADA','CANCELADA') OR TIMESTAMP(rb.data, rb.hora_fim) < ?)`
      : `AND r.status IN ('PENDENTE','APROVADA') AND TIMESTAMP(rb.data, rb.hora_fim) >= ?`;

  const unitClause = unidade_id !== undefined && unidade_id !== null ? 'AND r.unidade_id = ?' : '';
  const params =
    unidade_id !== undefined && unidade_id !== null
      ? [docenteId, unidade_id, agoraSql]
      : [docenteId, agoraSql];

  const rows = await query(
    `SELECT r.id, r.unidade_id, r.codigo, r.status, r.docente_id, r.turma_id, r.turma,
      COALESCE(r.turma, t.turma) AS periodo_turma, r.curso, r.disciplina, r.qtd_alunos, r.observacao,
      rb.id AS bloco_id, rb.data,
      TIME_FORMAT(rb.hora_inicio, '%H:%i') AS hora_inicio,
      TIME_FORMAT(rb.hora_fim, '%H:%i') AS hora_fim,
      rb.grupo, rb.qtd_alunos AS bloco_qtd_alunos, l.id AS laboratorio_id, l.nome AS laboratorio_nome,
      a.id AS area_id, a.codigo AS area, a.nome AS area_nome, u.nome AS docente_nome,
      p.codigo AS pap_codigo,
      ul.iniciado_em, ul.encerrado_em
     FROM reservas r
     JOIN reserva_blocos rb ON rb.reserva_id = r.id
     JOIN laboratorios l ON l.id = r.laboratorio_id
     JOIN areas a ON a.id = l.area_id
     JOIN usuarios u ON u.id = r.docente_id
     LEFT JOIN turmas t ON t.id = r.turma_id
     LEFT JOIN paps p ON p.reserva_id = r.id
     LEFT JOIN uso_laboratorio ul ON ul.reserva_bloco_id = rb.id
     WHERE r.docente_id = ? ${unitClause} ${condition}
     ORDER BY rb.data, rb.hora_inicio, r.id`,
    params,
  );
  return rows.map((row) => ({
    ...row,
    situacao_aula: calcularSituacaoAula(row, agora, timezone),
    iniciado_em: row.iniciado_em ?? null,
    encerrado_em: row.encerrado_em ?? null,
  }));
}

export async function findPapFile(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const rows = await query(
      `SELECT p.conteudo, p.storage_key, p.storage_provider, p.mime_type, p.nome_arquivo, r.docente_id, r.unidade_id, l.area_id
       FROM paps p JOIN reservas r ON r.id = p.reserva_id
       JOIN laboratorios l ON l.id = r.laboratorio_id
       WHERE p.reserva_id = ? AND r.unidade_id = ?`,
      [id, unidadeId],
    );
    return rows[0] ?? null;
  }
  const rows = await query(
    `SELECT p.conteudo, p.storage_key, p.storage_provider, p.mime_type, p.nome_arquivo, r.docente_id, l.area_id
     FROM paps p JOIN reservas r ON r.id = p.reserva_id
     JOIN laboratorios l ON l.id = r.laboratorio_id
     WHERE p.reserva_id = ?`,
    [id],
  );
  return rows[0] ?? null;
}

// Dados que os emails da reserva precisam: quem avisar, onde e quando.
// As datas e horas já saem formatadas como texto para não dependerem do fuso do driver.
export async function findNotificationDataById(id) {
  const rows = await query(
    `
      SELECT
        r.id,
        r.status,
        r.docente_id,
        r.curso,
        r.disciplina,
        u.nome AS docente_nome,
        -- Conta anonimizada (LGPD) não recebe mais email.
        CASE WHEN u.anonimizado_em IS NULL THEN u.email END AS docente_email,
        l.nome AS laboratorio_nome,
        l.localizacao AS laboratorio_localizacao,
        (
          SELECT ap.justificativa
          FROM aprovacoes ap
          WHERE ap.reserva_id = r.id
          ORDER BY ap.id DESC
          LIMIT 1
        ) AS justificativa
      FROM reservas r
      JOIN usuarios u ON u.id = r.docente_id
      JOIN laboratorios l ON l.id = r.laboratorio_id
      WHERE r.id = ?
    `,
    [id],
  );

  if (rows.length === 0) return null;

  const blocos = await query(
    `
      SELECT
        DATE_FORMAT(data, '%Y-%m-%d') AS data,
        TIME_FORMAT(hora_inicio, '%H:%i') AS hora_inicio,
        TIME_FORMAT(hora_fim, '%H:%i') AS hora_fim,
        grupo
      FROM reserva_blocos
      WHERE reserva_id = ?
      ORDER BY data, hora_inicio, grupo
    `,
    [id],
  );

  return { ...rows[0], blocos };
}

export async function cancelById(
  connection,
  id,
  { usuarioId, perfil, areaId, unidadeId, timezone = null, now = null },
) {
  const canCancelAny = perfil === 'TECNICO' || perfil === 'COORDENACAO';

  const [rows] = await connection.execute(
    `SELECT r.docente_id, r.unidade_id, r.status, l.area_id,
        MIN(TIMESTAMP(rb.data, rb.hora_inicio)) AS inicio
       FROM reservas r
       JOIN laboratorios l ON l.id = r.laboratorio_id
       LEFT JOIN reserva_blocos rb ON rb.reserva_id = r.id
       WHERE r.id = ? GROUP BY r.id, l.area_id FOR UPDATE`,
    [id],
  );

  if (rows.length === 0) {
    return false;
  }

  if (
    unidadeId !== undefined &&
    unidadeId !== null &&
    rows[0].unidade_id != null &&
    Number(rows[0].unidade_id) !== Number(unidadeId)
  ) {
    return false;
  }

  if (!canCancelAny && Number(rows[0].docente_id) !== usuarioId) {
    throw modelError('RESERVATION_FORBIDDEN', 'Você não pode cancelar esta reserva');
  }
  if (perfil === 'TECNICO' && Number(rows[0].area_id) !== Number(areaId)) {
    throw modelError('RESERVATION_FORBIDDEN', 'Você só pode operar reservas da sua área');
  }
  if (perfil === 'DOCENTE' && rows[0].status === 'APROVADA') {
    const inicio =
      rows[0].inicio instanceof Date
        ? nowInTimezone(timezone, rows[0].inicio)
        : fromSQLInTimezone(rows[0].inicio, timezone);
    const limite = nowInTimezone(timezone, now).plus({ hours: 24 });
    if (!inicio.isValid || inicio <= limite) {
      throw modelError(
        'RESERVATION_CANCEL_DEADLINE',
        'Reservas aprovadas só podem ser canceladas até 24 horas antes do início',
      );
    }
  }
  if (!['PENDENTE', 'APROVADA'].includes(rows[0].status)) {
    throw modelError(
      'RESERVATION_NOT_CANCELLABLE',
      `A reserva não pode ser cancelada porque está ${rows[0].status}`,
    );
  }

  await connection.execute("UPDATE reservas SET status = 'CANCELADA' WHERE id = ?", [id]);
  await connection.execute('UPDATE reserva_blocos SET ativo = FALSE WHERE reserva_id = ?', [id]);

  return true;
}
