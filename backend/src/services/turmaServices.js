import * as turmaModel from '../models/turmaModel.js';

const TURNOS = new Set(['MANHA', 'TARDE', 'NOITE']);

export function validateTurma(body) {
  const {
    docente_id,
    curso,
    disciplina,
    periodo,
    turma,
    qtd_alunos,
    lider,
    turno,
    modalidade,
    horario,
    dias_semana,
    ativo,
  } = body ?? {};
  if (!Number.isSafeInteger(Number(docente_id)) || Number(docente_id) < 1)
    return { error: 'docente_id inválido' };
  if (typeof curso !== 'string' || !curso.trim()) return { error: 'curso é obrigatório' };
  if (typeof turma !== 'string' || !turma.trim()) return { error: 'turma é obrigatória' };
  if (!Number.isSafeInteger(Number(qtd_alunos)) || Number(qtd_alunos) < 1) {
    return { error: 'qtd_alunos deve ser um inteiro positivo' };
  }
  if (turno != null && !TURNOS.has(turno)) return { error: 'turno inválido' };
  return {
    data: {
      docente_id: Number(docente_id),
      curso: curso.trim(),
      disciplina: disciplina?.trim() || null,
      periodo: periodo?.trim() || null,
      turma: turma.trim(),
      qtd_alunos: Number(qtd_alunos),
      lider: lider?.trim() || null,
      turno: turno || null,
      modalidade: modalidade?.trim() || null,
      horario: horario?.trim() || null,
      dias_semana: dias_semana?.trim() || null,
      ativo: ativo ?? true,
    },
  };
}

export const getMinhasTurmas = (id) => turmaModel.findMine(id);
export const getTurmas = () => turmaModel.findAll();
export const createTurma = (data) => turmaModel.create(data);
export const updateTurma = (id, data) => turmaModel.update(id, data);
export const deleteTurma = (id) => turmaModel.remove(id);
