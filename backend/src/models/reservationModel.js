import pool, { query } from '../config/db.js';

const LABORATORY_RULES_SELECT = `
  SELECT
    l.id,
    l.ativo,
    l.area_id,
    a.codigo,
    a.antecedencia_min_horas,
    a.antecedencia_max_dias,
    a.lotacao_padrao,
    a.buffer_min,
    a.max_datas_por_reserva
  FROM laboratorios l
  JOIN areas a ON a.id = l.area_id
`;

const RESERVATION_SELECT = `
  SELECT r.*, a.codigo AS area
  FROM reservas r
  JOIN laboratorios l ON l.id = r.laboratorio_id
  JOIN areas a ON a.id = l.area_id
`;

function modelError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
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

    const [result] = await connection.execute(
      `
        INSERT INTO reservas
          (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos, observacao)
        VALUES (?, ?, 'PENDENTE', ?, ?, ?, ?)
      `,
      [docente_id, laboratorio_id, curso, disciplina, qtd_alunos, observacao],
    );

    if (pap) {
      await connection.execute(
        'INSERT INTO paps (reserva_id, codigo, descricao) VALUES (?, ?, ?)',
        [result.insertId, pap.codigo, pap.descricao],
      );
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
          false,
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

    await connection.commit();
    return { ...rows[0], horarios };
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

async function lockPendingReservation(connection, id) {
  const [rows] = await connection.execute(
    `
      SELECT r.id, r.status, r.laboratorio_id, l.ativo AS laboratorio_ativo, a.buffer_min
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

export async function approveById(id, evaluatorId, justification = null) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const reservation = await lockPendingReservation(connection, id);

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

export async function rejectById(id, evaluatorId, justification = null) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const reservation = await lockPendingReservation(connection, id);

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

export async function findAll() {
  return await query(`${RESERVATION_SELECT} ORDER BY r.id`);
}

export async function findById(id) {
  const rows = await query(`${RESERVATION_SELECT} WHERE r.id = ?`, [id]);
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

export async function cancelById(id, { usuarioId, perfil }) {
  const connection = await pool.getConnection();
  const canCancelAny = perfil === 'TECNICO' || perfil === 'COORDENACAO';

  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      'SELECT docente_id, status FROM reservas WHERE id = ? FOR UPDATE',
      [id],
    );

    if (rows.length === 0) {
      await connection.commit();
      return false;
    }

    if (!canCancelAny && Number(rows[0].docente_id) !== usuarioId) {
      throw modelError('RESERVATION_FORBIDDEN', 'Você não pode cancelar esta reserva');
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
