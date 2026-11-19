import * as turmaService from '../services/turmaServices.js';

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!turmaService.isValidTurmaId(id)) {
    res.status(400).json({ error: 'ID da turma inválido' });
    return null;
  }
  return id;
}

export async function listMinhasTurmas(req, res) {
  if (req.user.perfil === 'TECNICO' || req.user.perfil === 'COORDENACAO') {
    const todas = await turmaService.getTurmas();
    return res.status(200).json({ data: todas.filter((t) => Boolean(t.ativo)) });
  }
  return res.status(200).json({ data: await turmaService.getMinhasTurmas(Number(req.user.id)) });
}

export async function listTurmas(_req, res) {
  return res.status(200).json({ data: await turmaService.getTurmas() });
}

export async function createTurma(req, res) {
  const { error, data } = turmaService.validateTurma(req.body);
  if (error) return res.status(400).json({ error });
  try {
    return res.status(201).json({ data: await turmaService.createTurma(data) });
  } catch (error) {
    if (error.code === 'INVALID_TURMA') return res.status(400).json({ error: error.message });
    throw error;
  }
}

export async function updateTurma(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;
  const { error, data } = turmaService.validateTurma(req.body);
  if (error) return res.status(400).json({ error });
  let turma;
  try {
    turma = await turmaService.updateTurma(id, data);
  } catch (error) {
    if (error.code === 'INVALID_TURMA') return res.status(400).json({ error: error.message });
    throw error;
  }
  if (!turma) return res.status(404).json({ error: 'Turma não encontrada' });
  return res.status(200).json({ data: turma });
}

export async function deleteTurma(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;
  if (!(await turmaService.deleteTurma(id))) {
    return res.status(404).json({ error: 'Turma não encontrada' });
  }
  return res.status(200).json({ message: 'Turma removida com sucesso' });
}
