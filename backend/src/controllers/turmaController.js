import * as turmaService from '../services/turmaServices.js';
import { recordAuditLog } from '../services/auditLogService.js';

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!turmaService.isValidTurmaId(id)) {
    res.status(400).json({ error: 'ID da turma inválido' });
    return null;
  }
  return id;
}

function getScopedUnidadeId(req) {
  const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = Number(unidadeId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export async function listMinhasTurmas(req, res) {
  const unidadeId = getScopedUnidadeId(req);
  if (req.user.perfil === 'TECNICO' || req.user.perfil === 'COORDENACAO') {
    const todas = await turmaService.getTurmas(unidadeId);
    return res.status(200).json({ data: todas.filter((t) => Boolean(t.ativo)) });
  }
  const data = await turmaService.getMinhasTurmas(Number(req.user.id), unidadeId);
  return res.status(200).json({ data });
}

export async function listTurmas(req, res) {
  const unidadeId = getScopedUnidadeId(req);
  const data =
    unidadeId !== undefined
      ? await turmaService.getTurmas(unidadeId)
      : await turmaService.getTurmas();
  return res.status(200).json({ data });
}

export async function createTurma(req, res) {
  const { error, data } = turmaService.validateTurma(req.body);
  if (error) return res.status(400).json({ error });
  const unidadeId = getScopedUnidadeId(req);
  const payload = unidadeId !== undefined ? { ...data, unidade_id: unidadeId } : data;
  try {
    const created = await turmaService.createTurma(payload);

    await recordAuditLog({
      req,
      unidadeId,
      acao: 'CREATE_TURMA',
      entidade: 'turmas',
      entidadeId: created.id,
      detalhes: {
        codigo: created.codigo,
        qtd_alunos: created.qtd_alunos,
      },
    });

    return res.status(201).json({ data: created });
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
  const unidadeId = getScopedUnidadeId(req);
  let turma;
  try {
    turma =
      unidadeId !== undefined
        ? await turmaService.updateTurma(id, data, unidadeId)
        : await turmaService.updateTurma(id, data);
  } catch (error) {
    if (error.code === 'INVALID_TURMA') return res.status(400).json({ error: error.message });
    throw error;
  }
  if (!turma) return res.status(404).json({ error: 'Turma não encontrada' });

  await recordAuditLog({
    req,
    unidadeId,
    acao: 'UPDATE_TURMA',
    entidade: 'turmas',
    entidadeId: id,
    detalhes: {
      codigo: turma.codigo,
      ativo: turma.ativo,
    },
  });

  return res.status(200).json({ data: turma });
}

export async function deleteTurma(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;
  const unidadeId = getScopedUnidadeId(req);
  const removed =
    unidadeId !== undefined
      ? await turmaService.deleteTurma(id, unidadeId)
      : await turmaService.deleteTurma(id);
  if (!removed) {
    return res.status(404).json({ error: 'Turma não encontrada' });
  }

  await recordAuditLog({
    req,
    unidadeId,
    acao: 'DELETE_TURMA',
    entidade: 'turmas',
    entidadeId: id,
  });

  return res.status(200).json({ message: 'Turma removida com sucesso' });
}

export async function importTurmas(req, res, next) {
  try {
    if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
      return res.status(400).json({ error: 'Arquivo CSV obrigatório' });
    }

    const unidadeId = getScopedUnidadeId(req);
    const result = await turmaService.importTurmasFromCsv(req.file.buffer, {
      unidade_id: unidadeId,
    });

    await recordAuditLog({
      req,
      unidadeId,
      acao: 'IMPORT_TURMAS',
      entidade: 'turmas',
      detalhes: { criados: result.criados, erros: result.erros.length },
    });

    return res.status(200).json({
      message: 'Importação processada',
      criados: result.criados,
      erros: result.erros,
    });
  } catch (error) {
    if (error.code === 'INVALID_CSV') {
      return res.status(400).json({ error: error.message });
    }
    return next(error);
  }
}
