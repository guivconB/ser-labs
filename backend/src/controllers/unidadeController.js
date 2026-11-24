import * as unidadeService from '../services/unidadeServices.js';
import * as userService from '../services/userServices.js';

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!unidadeService.isValidUnidadeId(id)) {
    res.status(400).json({ error: 'ID da unidade inválido' });
    return null;
  }
  return id;
}

function respondWithConstraintError(res, error) {
  if (error.code === 'ER_DUP_ENTRY') {
    return res
      .status(409)
      .json({ error: 'Já existe uma unidade com este código nesta instituição' });
  }
  if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ error: 'Instituição não encontrada' });
  }
  return null;
}

async function canCoordinatorManageUnit(req, targetUnidadeId) {
  const activeUnitId = Number(req?.unidadeId ?? req?.user?.unidade_id);
  if (activeUnitId === targetUnidadeId && req?.user?.perfil === 'COORDENACAO') {
    return true;
  }
  if (typeof userService.validateUserUnitAccess === 'function') {
    const link = await userService.validateUserUnitAccess(Number(req?.user?.id), targetUnidadeId);
    return Boolean(link && link.perfil === 'COORDENACAO');
  }
  return false;
}

export async function listMinhasUnidades(req, res) {
  const unidades = await unidadeService.getMinhasUnidades(Number(req.user.id));
  return res.status(200).json({
    message: 'Unidades disponíveis retornadas com sucesso',
    data: unidades,
  });
}

export async function listUnidades(req, res) {
  const { ativo } = req.query ?? {};
  const filtros = {};
  if (ativo !== undefined) {
    if (ativo === 'true') filtros.ativo = true;
    else if (ativo === 'false') filtros.ativo = false;
    else if (ativo !== 'todos') {
      return res.status(400).json({ error: 'ativo deve ser true, false ou todos' });
    }
  }
  const unidades = await unidadeService.getUnidades(filtros);
  return res.status(200).json({
    message: 'Lista de unidades retornada com sucesso',
    data: unidades,
  });
}

export async function getUnidade(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const unidade = await unidadeService.getUnidadeById(id);
  if (!unidade) {
    return res.status(404).json({ error: 'Unidade não encontrada' });
  }

  return res.status(200).json({
    message: 'Unidade encontrada com sucesso',
    data: unidade,
  });
}

export async function createUnidade(req, res, next) {
  try {
    const { error, data } = unidadeService.validateUnidade(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const unidade = await unidadeService.createUnidade(data);
    return res.status(201).json({
      message: 'Unidade criada com sucesso',
      data: unidade,
    });
  } catch (error) {
    return respondWithConstraintError(res, error) ?? next(error);
  }
}

export async function updateUnidade(req, res, next) {
  try {
    const id = parseId(req, res);
    if (id === null) return res;

    const allowed = await canCoordinatorManageUnit(req, id);
    if (!allowed) {
      return res.status(403).json({
        error: 'Você só pode editar ou desativar unidades às quais está vinculado como Coordenação',
      });
    }

    const { error, data } = unidadeService.validateUnidade(req.body, { partial: true });
    if (error) {
      return res.status(400).json({ error });
    }

    const unidade = await unidadeService.updateUnidade(id, data);
    if (!unidade) {
      return res.status(404).json({ error: 'Unidade não encontrada' });
    }

    return res.status(200).json({
      message: 'Unidade atualizada com sucesso',
      data: unidade,
    });
  } catch (error) {
    return respondWithConstraintError(res, error) ?? next(error);
  }
}
