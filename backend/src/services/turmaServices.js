import * as turmaModel from '../models/turmaModel.js';
import * as userModel from '../models/userModel.js';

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
  if (ativo !== undefined && typeof ativo !== 'boolean') {
    return { error: 'ativo deve ser booleano' };
  }
  const data = {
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
  };
  if (ativo !== undefined) data.ativo = ativo;
  return { data };
}

export const getMinhasTurmas = (id) => turmaModel.findMine(id);
export const getTurmas = () => turmaModel.findAll();
async function validateDocente(docenteId) {
  const docente = await userModel.findById(docenteId);
  if (!docente || docente.perfil !== 'DOCENTE') {
    const error = new Error('docente_id deve corresponder a um Docente existente');
    error.code = 'INVALID_TURMA';
    throw error;
  }
}

export async function createTurma(data) {
  await validateDocente(data.docente_id);
  return await turmaModel.create({ ...data, ativo: true });
}

export async function updateTurma(id, data) {
  await validateDocente(data.docente_id);
  const existing = await turmaModel.findById(id);
  if (!existing) return null;
  return await turmaModel.update(id, { ...data, ativo: data.ativo ?? existing.ativo });
}
export const deleteTurma = (id) => turmaModel.remove(id);
