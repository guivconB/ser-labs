import { query } from '../config/db.js';

const FIELDS = `id, docente_id, curso, disciplina, periodo, turma, qtd_alunos,
  lider, turno, modalidade, horario, dias_semana, ativo, criado_em`;

export async function findMine(docenteId) {
  return await query(
    `SELECT ${FIELDS} FROM turmas WHERE docente_id = ? AND ativo = TRUE ORDER BY curso, turma`,
    [docenteId],
  );
}

export async function findAll() {
  return await query(`SELECT ${FIELDS} FROM turmas ORDER BY curso, turma`);
}

export async function create(data) {
  const result = await query(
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

export async function findById(id) {
  const rows = await query(`SELECT ${FIELDS} FROM turmas WHERE id = ?`, [id]);
  return rows[0] ?? null;
}

export async function remove(id) {
  const result = await query('UPDATE turmas SET ativo = FALSE WHERE id = ?', [id]);
  return result.affectedRows > 0;
}
