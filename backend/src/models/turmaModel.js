import { query } from '../config/db.js';

const FIELDS = `id, unidade_id, docente_id, curso, disciplina, periodo, turma, qtd_alunos,
  lider, turno, modalidade, horario, dias_semana, ativo, criado_em`;

export async function findMine(docenteId, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    return await query(
      `SELECT ${FIELDS} FROM turmas WHERE docente_id = ? AND unidade_id = ? AND ativo = TRUE ORDER BY curso, turma`,
      [docenteId, unidadeId],
    );
  }
  return await query(
    `SELECT ${FIELDS} FROM turmas WHERE docente_id = ? AND ativo = TRUE ORDER BY curso, turma`,
    [docenteId],
  );
}

export async function findAll(unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    return await query(`SELECT ${FIELDS} FROM turmas WHERE unidade_id = ? ORDER BY curso, turma`, [
      unidadeId,
    ]);
  }
  return await query(`SELECT ${FIELDS} FROM turmas ORDER BY curso, turma`);
}

export async function create(data) {
  let result;
  if (data.unidade_id !== undefined && data.unidade_id !== null) {
    result = await query(
      `INSERT INTO turmas
        (unidade_id, docente_id, curso, disciplina, periodo, turma, qtd_alunos, lider, turno, modalidade, horario, dias_semana)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.unidade_id,
        data.docente_id,
        data.curso,
        data.disciplina,
        data.periodo,
        data.turma,
        data.qtd_alunos,
        data.lider,
        data.turno,
        data.modalidade,
        data.horario,
        data.dias_semana,
      ],
    );
  } else {
    result = await query(
      `INSERT INTO turmas
        (docente_id, curso, disciplina, periodo, turma, qtd_alunos, lider, turno, modalidade, horario, dias_semana)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.docente_id,
        data.curso,
        data.disciplina,
        data.periodo,
        data.turma,
        data.qtd_alunos,
        data.lider,
        data.turno,
        data.modalidade,
        data.horario,
        data.dias_semana,
      ],
    );
  }
  const rows = await query(`SELECT ${FIELDS} FROM turmas WHERE id = ?`, [result.insertId]);
  return rows[0];
}

export async function update(id, data) {
  await query(
    `UPDATE turmas SET docente_id = ?, curso = ?, disciplina = ?, periodo = ?, turma = ?,
      qtd_alunos = ?, lider = ?, turno = ?, modalidade = ?, horario = ?, dias_semana = ?, ativo = ?
     WHERE id = ?`,
    [
      data.docente_id,
      data.curso,
      data.disciplina,
      data.periodo,
      data.turma,
      data.qtd_alunos,
      data.lider,
      data.turno,
      data.modalidade,
      data.horario,
      data.dias_semana,
      data.ativo ?? true,
      id,
    ],
  );
  const rows = await query(`SELECT ${FIELDS} FROM turmas WHERE id = ?`, [id]);
  return rows[0] ?? null;
}

export async function findById(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const rows = await query(`SELECT ${FIELDS} FROM turmas WHERE id = ? AND unidade_id = ?`, [
      id,
      unidadeId,
    ]);
    return rows[0] ?? null;
  }
  const rows = await query(`SELECT ${FIELDS} FROM turmas WHERE id = ?`, [id]);
  return rows[0] ?? null;
}

export async function remove(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const result = await query('UPDATE turmas SET ativo = FALSE WHERE id = ? AND unidade_id = ?', [
      id,
      unidadeId,
    ]);
    return result.affectedRows > 0;
  }
  const result = await query('UPDATE turmas SET ativo = FALSE WHERE id = ?', [id]);
  return result.affectedRows > 0;
}
