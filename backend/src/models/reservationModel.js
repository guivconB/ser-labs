import pool, { query } from '../config/db.js';
import { DateTime } from 'luxon';

const LABORATORY_RULES_SELECT = `
  SELECT
    l.id,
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
  SELECT r.*, a.id AS area_id, a.codigo AS area, l.nome AS laboratorio_nome,
    u.nome AS docente_nome, p.codigo AS pap_codigo,
    p.nome_arquivo AS pap_nome_arquivo, p.mime_type AS pap_mime_type,
    p.tamanho_bytes AS pap_tamanho_bytes
  FROM reservas r
  JOIN laboratorios l ON l.id = r.laboratorio_id
  JOIN areas a ON a.id = l.area_id
  JOIN usuarios u ON u.id = r.docente_id
  LEFT JOIN paps p ON p.reserva_id = r.id
`;

function modelError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function normalizeBlock(block) {
  return {
    ...block,
    data: String(block.data).slice(0, 10),
    hora_inicio: String(block.hora_inicio).slice(0, 5),
    hora_fim: String(block.hora_fim).slice(0, 5),
  };
}

export async function getLaboratoryRules(laboratorioId) {
  const rows = await query(`${LABORATORY_RULES_SELECT} WHERE l.id = ?`, [laboratorioId]);
  return rows[0] ?? null;
}

export async function create({
  docente_id,
  laboratorio_id,
  curso = null,
  disciplina = null,
  qtd_alunos,
  observacao = null,
  pap = null,
  horarios,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [laboratories] = await connection.execute(
      `${LABORATORY_RULES_SELECT} WHERE l.id = ? FOR UPDATE`,
      [laboratorio_id],
    );
    const rules = laboratories[0];

    if (!rules) {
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

    const [result] = await connection.execute(
      `
        INSERT INTO reservas
          (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos, observacao)
        VALUES (?, ?, 'PENDENTE', ?, ?, ?, ?)
      `,
      [docente_id, laboratorio_id, curso, disciplina, qtd_alunos, observacao],
    );

    if (pap) {
      if (pap.conteudo) {
        await connection.execute(
          `INSERT INTO paps
            (reserva_id, codigo, descricao, nome_arquivo, mime_type, tamanho_bytes, conteudo)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            result.insertId,
            pap.codigo ?? null,
            pap.descricao ?? null,
            pap.nome_arquivo ?? null,
            pap.mime_type ?? null,
            pap.tamanho_bytes ?? null,
            pap.conteudo,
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
      const codigo = `${rules.codigo === 'SAUDE' ? 'SAU' : 'TI'}-${DateTime.now().setZone('America/Maceio').year}-${String(result.insertId).padStart(5, '0')}`;
      await connection.execute('UPDATE reservas SET codigo = ? WHERE id = ?', [
        codigo,
        result.insertId,
      ]);
      rows[0].codigo = codigo;
    }
    rows[0].horarios = horarios.map(normalizeBlock);
    rows[0].pap =
      rows[0].pap_codigo == null && rows[0].pap_nome_arquivo == null
        ? null
        : {
            codigo: rows[0].pap_codigo,
            nome_arquivo: rows[0].pap_nome_arquivo,
            mime_type: rows[0].pap_mime_type,
            tamanho_bytes: rows[0].pap_tamanho_bytes,
          };

    await connection.commit();
    return rows[0];
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Falha ao reverter a transação da reserva:', rollbackError);
    }

    throw error;
  } finally {
    connection.release();
  }
}

async function lockPendingReservation(connection, id, areaId = null) {
  const [rows] = await connection.execute(
    `
      SELECT r.id, r.status, r.laboratorio_id, l.area_id,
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

export async function approveById(id, evaluatorId, justification = null, areaId = null) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const reservation = await lockPendingReservation(connection, id, areaId);

    if (!reservation) {
      await connection.commit();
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

    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Falha ao reverter a aprovação da reserva:', rollbackError);
    }

    throw error;
  } finally {
    connection.release();
  }
}

export async function rejectById(id, evaluatorId, justification = null, areaId = null) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const reservation = await lockPendingReservation(connection, id, areaId);

    if (!reservation) {
      await connection.commit();
      return false;
    }

    await recordDecision(connection, id, evaluatorId, 'REJEITADA', justification);
    await connection.execute("UPDATE reservas SET status = 'REJEITADA' WHERE id = ?", [id]);
    await connection.execute('UPDATE reserva_blocos SET ativo = FALSE WHERE reserva_id = ?', [id]);

    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Falha ao reverter a rejeição da reserva:', rollbackError);
    }

    throw error;
  } finally {
    connection.release();
  }
}

export async function findAll(filters = {}) {
  return await findWithFilters(filters);
}

async function hydrate(rows) {
  if (rows.length === 0) return rows;
  if (!Object.hasOwn(rows[0], 'pap_codigo')) return rows;
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => '?').join(', ');
  const blocks = await query(
    `SELECT reserva_id, data, hora_inicio, hora_fim, grupo, qtd_alunos
     FROM reserva_blocos WHERE reserva_id IN (${placeholders}) ORDER BY data, hora_inicio, grupo`,
    ids,
  );
  const grouped = new Map();
  for (const block of blocks) {
    const list = grouped.get(block.reserva_id) ?? [];
    list.push(normalizeBlock(block));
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

export async function findWithFilters({ status, area, laboratorio_id, data, area_id } = {}) {
  const conditions = [];
  const values = [];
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

export async function findById(id) {
  const rows = await query(`${RESERVATION_SELECT} WHERE r.id = ?`, [id]);
  return (await hydrate(rows))[0] ?? null;
}

export async function findMine(docenteId, periodo, now = null) {
  const agora =
    now == null
      ? DateTime.now().setZone('America/Maceio')
      : DateTime.isDateTime(now)
        ? now.setZone('America/Maceio')
        : now instanceof Date
          ? DateTime.fromJSDate(now, { zone: 'America/Maceio' })
          : DateTime.fromISO(String(now), { zone: 'America/Maceio' });
  if (!agora.isValid) throw new Error('Data de referência inválida');
  const agoraSql = agora.toFormat('yyyy-MM-dd HH:mm:ss');
  const condition =
    periodo === 'historico'
      ? `AND (r.status IN ('REJEITADA','CANCELADA') OR TIMESTAMP(rb.data, rb.hora_fim) < ?)`
      : `AND r.status IN ('PENDENTE','APROVADA') AND TIMESTAMP(rb.data, rb.hora_fim) >= ?`;
  return await query(
    `SELECT r.id, r.codigo, r.status, r.docente_id, r.curso, r.disciplina, r.qtd_alunos, r.observacao,
      rb.id AS bloco_id, rb.data,
      TIME_FORMAT(rb.hora_inicio, '%H:%i') AS hora_inicio,
      TIME_FORMAT(rb.hora_fim, '%H:%i') AS hora_fim,
      rb.grupo, rb.qtd_alunos AS bloco_qtd_alunos, l.id AS laboratorio_id, l.nome AS laboratorio_nome,
      a.id AS area_id, a.codigo AS area, a.nome AS area_nome, u.nome AS docente_nome,
      p.codigo AS pap_codigo
     FROM reservas r
     JOIN reserva_blocos rb ON rb.reserva_id = r.id
     JOIN laboratorios l ON l.id = r.laboratorio_id
     JOIN areas a ON a.id = l.area_id
     JOIN usuarios u ON u.id = r.docente_id
     LEFT JOIN paps p ON p.reserva_id = r.id
     WHERE r.docente_id = ? ${condition}
     ORDER BY rb.data, rb.hora_inicio, r.id`,
    [docenteId, agoraSql],
  );
}

export async function findPapFile(id) {
  const rows = await query(
    `SELECT p.conteudo, p.mime_type, p.nome_arquivo, r.docente_id, l.area_id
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
        u.email AS docente_email,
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

export async function cancelById(id, { usuarioId, perfil, areaId, now = null }) {
  const connection = await pool.getConnection();
  const canCancelAny = perfil === 'TECNICO' || perfil === 'COORDENACAO';

  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT r.docente_id, r.status, l.area_id,
        MIN(TIMESTAMP(rb.data, rb.hora_inicio)) AS inicio
       FROM reservas r
       JOIN laboratorios l ON l.id = r.laboratorio_id
       LEFT JOIN reserva_blocos rb ON rb.reserva_id = r.id
       WHERE r.id = ? GROUP BY r.id, l.area_id FOR UPDATE`,
      [id],
    );

    if (rows.length === 0) {
      await connection.commit();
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
          ? DateTime.fromJSDate(rows[0].inicio, { zone: 'America/Maceio' })
          : DateTime.fromSQL(String(rows[0].inicio), { zone: 'America/Maceio' });
      const limite = (now ?? DateTime.now().setZone('America/Maceio')).plus({ hours: 24 });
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

    await connection.commit();
    return true;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Falha ao reverter o cancelamento da reserva:', rollbackError);
    }

    throw error;
  } finally {
    connection.release();
  }
}
