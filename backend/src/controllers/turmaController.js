import * as turmaService from '../services/turmaServices.js';

export async function listMinhasTurmas(req, res) {
  return res.status(200).json({ data: await turmaService.getMinhasTurmas(Number(req.user.id)) });
}

export async function listTurmas(_req, res) {
  return res.status(200).json({ data: await turmaService.getTurmas() });
}

export async function createTurma(req, res) {
  const { error, data } = turmaService.validateTurma(req.body);
  if (error) return res.status(400).json({ error });
  return res.status(201).json({ data: await turmaService.createTurma(data) });
}

export async function updateTurma(req, res) {
  const { error, data } = turmaService.validateTurma(req.body);
  if (error) return res.status(400).json({ error });
  const turma = await turmaService.updateTurma(Number(req.params.id), data);
  if (!turma) return res.status(404).json({ error: 'Turma não encontrada' });
  return res.status(200).json({ data: turma });
}

export async function deleteTurma(req, res) {
  if (!(await turmaService.deleteTurma(Number(req.params.id)))) {
    return res.status(404).json({ error: 'Turma não encontrada' });
  }
  return res.status(200).json({ message: 'Turma removida com sucesso' });
}
