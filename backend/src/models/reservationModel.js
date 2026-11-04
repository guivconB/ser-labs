import pool, { query } from '../config/db.js';

export async function create({
  docente_id,
  laboratorio_id,
  status = null,
  curso = null,
  disciplina = null,
  qtd_alunos = null,
  observacao = null,
  criado_em = null,
  horarios,
}) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    await connection.execute('SELECT id FROM laboratorios WHERE id = ? FOR UPDATE', [
      laboratorio_id,
    ]);

    for (const horario of horarios) {
      const [conflicts] = await connection.execute(
        `
          SELECT id
          FROM reserva_blocos
          WHERE laboratorio_id = ?
            AND data = ?
            AND ativo = TRUE
            AND hora_inicio < ?
            AND hora_fim > ?
          LIMIT 1
        `,
        [laboratorio_id, horario.data, horario.hora_fim, horario.hora_inicio],
      );

      if (conflicts.length > 0) {
        const error = new Error('O laboratório já possui uma reserva neste horário');
        error.code = 'RESERVATION_TIME_CONFLICT';
        throw error;
      }
    }

    const [result] = await connection.execute(
      `
        INSERT INTO reservas
          (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos, observacao, criado_em)
        VALUES (?, ?, COALESCE(?, 'PENDENTE'), ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))
      `,
      [
        docente_id,
        laboratorio_id,
        status,
        curso,
        disciplina,
        qtd_alunos,
        observacao,
        criado_em,
      ],
    );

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
        );
        return '(?, ?, ?, ?, ?, ?, ?)';
      })
      .join(', ');

    await connection.execute(
      `
        INSERT INTO reserva_blocos
          (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, qtd_alunos)
        VALUES ${placeholders}
      `,
      values,
    );

    const [rows] = await connection.execute('SELECT * FROM reservas WHERE id = ?', [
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

export async function findAll() {
  return await query('SELECT * FROM reservas ORDER BY id');
}

export async function findById(id) {
  const rows = await query('SELECT * FROM reservas WHERE id = ?', [id]);
  return rows[0] ?? null;
}

export async function deleteById(id) {
  const result = await query('DELETE FROM reservas WHERE id = ?', [id]);

  return result.affectedRows > 0;
}
