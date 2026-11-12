import pool, { query } from '../config/db.js';
import { DateTime } from 'luxon';

function modelError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function parseAgora(now = null) {
  if (now == null) return DateTime.now().setZone('America/Maceio');
  if (DateTime.isDateTime(now)) return now.setZone('America/Maceio');
  if (now instanceof Date) return DateTime.fromJSDate(now, { zone: 'America/Maceio' });
  return DateTime.fromISO(String(now), { zone: 'America/Maceio' });
}

export function calcularSituacaoAula({ data, hora_fim, iniciado_em, encerrado_em }, now = null) {
  if (!iniciado_em) {
    return 'NAO_INICIADA';
  }
  if (encerrado_em) {
    return 'FINALIZADA';
  }

  const agora = parseAgora(now);
  if (!agora.isValid) return 'NAO_INICIADA';

  const dataStr = String(data).slice(0, 10);
  const horaFimStr = String(hora_fim).slice(0, 5);
  const fimBloco = DateTime.fromISO(`${dataStr}T${horaFimStr}:00`, { zone: 'America/Maceio' });

  if (fimBloco.isValid && agora <= fimBloco) {
    return 'EM_ANDAMENTO';
  }

  return 'FINALIZADA';
}

export async function findBlocoById(blocoId) {
  const rows = await query(
    `SELECT rb.id, rb.reserva_id, rb.laboratorio_id, rb.data, rb.hora_inicio, rb.hora_fim,
            rb.grupo, rb.qtd_alunos, rb.ativo, r.status AS reserva_status,
            ul.iniciado_em, ul.encerrado_em
     FROM reserva_blocos rb
     JOIN reservas r ON r.id = rb.reserva_id
     LEFT JOIN uso_laboratorio ul ON ul.reserva_bloco_id = rb.id
     WHERE rb.id = ?`,
    [blocoId],
  );
  return rows[0] ?? null;
}

export async function iniciarAula(blocoId, usuarioId, now = null) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [blocos] = await connection.execute(
      `SELECT rb.id, rb.reserva_id, rb.laboratorio_id, rb.data, rb.hora_inicio, rb.hora_fim,
              rb.ativo, r.status AS reserva_status
       FROM reserva_blocos rb
       JOIN reservas r ON r.id = rb.reserva_id
       WHERE rb.id = ?
       FOR UPDATE`,
      [blocoId],
    );

    const bloco = blocos[0];
    if (!bloco) {
      await connection.rollback();
      return null;
    }

    if (bloco.reserva_status !== 'APROVADA') {
      throw modelError(
        'RESERVATION_NOT_APPROVED',
        'Apenas reservas aprovadas podem ter a aula iniciada',
      );
    }

    if (Number(bloco.ativo) !== 1) {
      throw modelError('BLOCK_INACTIVE', 'Este bloco de reserva está inativo');
    }

    const agora = parseAgora(now);
    if (!agora.isValid) {
      throw modelError('INVALID_DATE', 'Data de referência inválida');
    }

    const hoje = agora.toFormat('yyyy-MM-dd');
    const dataBloco = String(bloco.data).slice(0, 10);
    if (dataBloco !== hoje) {
      throw modelError('CLASS_DATE_MISMATCH', 'A aula só pode ser iniciada na data agendada');
    }

    const [usos] = await connection.execute(
      'SELECT id, iniciado_em, encerrado_em FROM uso_laboratorio WHERE reserva_bloco_id = ? FOR UPDATE',
      [blocoId],
    );

    if (usos.length > 0) {
      throw modelError('CLASS_ALREADY_STARTED', 'Esta aula já foi iniciada');
    }

    const iniciadoEmSql = agora.toFormat('yyyy-MM-dd HH:mm:ss');

    await connection.execute(
      `INSERT INTO uso_laboratorio (reserva_bloco_id, laboratorio_id, iniciado_em, iniciado_por)
       VALUES (?, ?, ?, ?)`,
      [blocoId, bloco.laboratorio_id, iniciadoEmSql, usuarioId],
    );

    await connection.commit();

    return {
      bloco_id: Number(bloco.id),
      reserva_id: Number(bloco.reserva_id),
      situacao_aula: 'EM_ANDAMENTO',
      iniciado_em: iniciadoEmSql,
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Falha ao reverter início da aula:', rollbackError);
    }
    throw error;
  } finally {
    connection.release();
  }
}

export async function finalizarAula(blocoId, usuarioId, now = null) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [blocos] = await connection.execute(
      `SELECT rb.id, rb.reserva_id, rb.laboratorio_id, rb.data, rb.hora_inicio, rb.hora_fim
       FROM reserva_blocos rb
       WHERE rb.id = ?
       FOR UPDATE`,
      [blocoId],
    );

    const bloco = blocos[0];
    if (!bloco) {
      await connection.rollback();
      return null;
    }

    const [usos] = await connection.execute(
      'SELECT id, iniciado_em, encerrado_em FROM uso_laboratorio WHERE reserva_bloco_id = ? FOR UPDATE',
      [blocoId],
    );

    const uso = usos[0];
    if (!uso) {
      throw modelError('CLASS_NOT_STARTED', 'Esta aula ainda não foi iniciada');
    }

    if (uso.encerrado_em != null) {
      throw modelError('CLASS_ALREADY_FINISHED', 'Esta aula já foi finalizada');
    }

    const agora = parseAgora(now);
    if (!agora.isValid) {
      throw modelError('INVALID_DATE', 'Data de referência inválida');
    }
    const encerradoEmSql = agora.toFormat('yyyy-MM-dd HH:mm:ss');

    await connection.execute(
      'UPDATE uso_laboratorio SET encerrado_em = ?, encerrado_por = ? WHERE id = ?',
      [encerradoEmSql, usuarioId, uso.id],
    );

    await connection.commit();

    return {
      bloco_id: Number(bloco.id),
      reserva_id: Number(bloco.reserva_id),
      situacao_aula: 'FINALIZADA',
      encerrado_em: encerradoEmSql,
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Falha ao reverter finalização da aula:', rollbackError);
    }
    throw error;
  } finally {
    connection.release();
  }
}
