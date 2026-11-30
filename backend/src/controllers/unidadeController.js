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

async function canManageUnit(req, targetUnidadeId) {
  if (req?.user?.perfil === 'ADMIN') return true;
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
  const unidades = await unidadeService.getMinhasUnidades(Number(req.user.id), req.user.perfil);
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
  const unidades = await unidadeService.getUnidades(filtros, {
    usuarioId: Number(req.user.id),
    perfil: req.user.perfil,
  });
  return res.status(200).json({
    message: 'Lista de unidades retornada com sucesso',
    data: unidades,
  });
}

export async function getUnidade(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const allowed = await canManageUnit(req, id);
  if (!allowed) {
    return res.status(403).json({
      error: 'Você só pode visualizar unidades às quais está vinculado como Coordenação',
    });
  }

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
    if (
      error instanceof unidadeService.UnidadeComReservasFuturasError ||
      error instanceof unidadeService.UnidadeComVinculosAtivosError
    ) {
      return res.status(409).json({ error: error.message });
    }
    return respondWithConstraintError(res, error) ?? next(error);
  }
}

export async function listVinculos(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const allowed = await canManageUnit(req, id);
  if (!allowed) {
    return res.status(403).json({
      error: 'Você só pode gerenciar vínculos de unidades às quais está vinculado como Coordenação',
    });
  }

  const unidade = await unidadeService.getUnidadeById(id);
  if (!unidade) {
    return res.status(404).json({ error: 'Unidade não encontrada' });
  }

  const vinculos = await unidadeService.getVinculosByUnidade(id);
  return res.status(200).json({
    message: 'Vínculos da unidade retornados com sucesso',
    data: vinculos,
  });
}

export async function upsertVinculo(req, res, next) {
  try {
    const id = parseId(req, res);
    if (id === null) return res;

    const allowed = await canManageUnit(req, id);
    if (!allowed) {
      return res.status(403).json({
        error:
          'Você só pode gerenciar vínculos de unidades às quais está vinculado como Coordenação',
      });
    }

    const unidade = await unidadeService.getUnidadeById(id);
    if (!unidade) {
      return res.status(404).json({ error: 'Unidade não encontrada' });
    }

    const usuarioIdParam = req.params.usuarioId ? Number(req.params.usuarioId) : undefined;
    const body =
      usuarioIdParam !== undefined ? { ...req.body, usuario_id: usuarioIdParam } : req.body;

    const { error, data } = unidadeService.validateVinculo(body);
    if (error) {
      return res.status(400).json({ error });
    }

    const vinculo = await unidadeService.upsertVinculo(id, data);
    if (!vinculo) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    return res.status(usuarioIdParam !== undefined ? 200 : 201).json({
      message: 'Vínculo salvo com sucesso',
      data: vinculo,
    });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ error: 'Área ou unidade inválida' });
    }
    return next(error);
  }
}

export async function deleteVinculo(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const usuarioId = Number(req.params.usuarioId);
  if (!unidadeService.isValidUnidadeId(usuarioId)) {
    return res.status(400).json({ error: 'ID do usuário inválido' });
  }

  const allowed = await canManageUnit(req, id);
  if (!allowed) {
    return res.status(403).json({
      error: 'Você só pode gerenciar vínculos de unidades às quais está vinculado como Coordenação',
    });
  }

  if (Number(req.user.id) === usuarioId) {
    return res.status(403).json({ error: 'Você não pode remover o próprio vínculo' });
  }

  const removed = await unidadeService.removeVinculo(id, usuarioId);
  if (!removed) {
    return res.status(404).json({ error: 'Vínculo não encontrado ou já desativado' });
  }

  return res.status(200).json({ message: 'Vínculo desativado com sucesso' });
}
