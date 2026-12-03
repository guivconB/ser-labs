import * as equipamentoService from '../services/equipamentoServices.js';
import { recordAuditLog } from '../services/auditLogService.js';

function parseId(raw, label) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    return { error: `${label} inválido` };
  }
  return { id };
}

function getScopedUnidadeId(req) {
  const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = Number(unidadeId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function handleServiceError(res, error, next) {
  if (error?.status && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }
  return next(error);
}

export async function listEquipamentos(req, res, next) {
  try {
    const { laboratorio_id, estado } = req.query;
    if (laboratorio_id !== undefined) {
      const parsed = parseId(laboratorio_id, 'laboratorio_id');
      if (parsed.error) return res.status(400).json({ error: parsed.error });
    }
    const data = await equipamentoService.listEquipamentos({
      user: req.user,
      unidadeId: req.unidadeId ?? null,
      laboratorio_id,
      estado,
    });
    return res.status(200).json({ data });
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}

export async function listEquipamentosByLaboratorio(req, res, next) {
  try {
    const parsed = parseId(req.params.id, 'ID do laboratório');
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const data = await equipamentoService.listEquipamentosByLaboratorio(
      parsed.id,
      req.unidadeId ?? null,
    );
    return res.status(200).json({ data });
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}

export async function createEquipamento(req, res, next) {
  try {
    const parsed = parseId(req.params.id, 'ID do laboratório');
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const data = await equipamentoService.createEquipamento(
      parsed.id,
      req.body,
      req.user,
      req.unidadeId ?? null,
    );

    await recordAuditLog({
      unidadeId: getScopedUnidadeId(req),
      usuarioId: Number(req.user.id),
      perfil: req.user.perfil,
      acao: 'CREATE_EQUIPAMENTO',
      entidade: 'equipamentos',
      entidadeId: data.id,
      detalhes: {
        laboratorio_id: parsed.id,
        quantidade: data.quantidade,
        estado: data.estado,
      },
    });

    return res.status(201).json({
      message: 'Equipamento cadastrado com sucesso',
      data,
    });
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}

export async function updateEquipamento(req, res, next) {
  try {
    const parsed = parseId(req.params.id, 'ID do equipamento');
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const data = await equipamentoService.updateEquipamento(
      parsed.id,
      req.body,
      req.user,
      req.unidadeId ?? null,
    );

    await recordAuditLog({
      unidadeId: getScopedUnidadeId(req),
      usuarioId: Number(req.user.id),
      perfil: req.user.perfil,
      acao: 'UPDATE_EQUIPAMENTO',
      entidade: 'equipamentos',
      entidadeId: parsed.id,
      detalhes: {
        laboratorio_id: data.laboratorio_id,
        quantidade: data.quantidade,
        estado: data.estado,
      },
    });

    return res.status(200).json({
      message: 'Equipamento atualizado com sucesso',
      data,
    });
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}

export async function deleteEquipamento(req, res, next) {
  try {
    const parsed = parseId(req.params.id, 'ID do equipamento');
    if (parsed.error) return res.status(400).json({ error: parsed.error });

    const result = await equipamentoService.deleteEquipamento(
      parsed.id,
      req.user,
      req.unidadeId ?? null,
    );

    await recordAuditLog({
      unidadeId: getScopedUnidadeId(req),
      usuarioId: Number(req.user.id),
      perfil: req.user.perfil,
      acao: 'DELETE_EQUIPAMENTO',
      entidade: 'equipamentos',
      entidadeId: parsed.id,
      detalhes: { inativado: Boolean(result?.inativado) },
    });

    return res.status(200).json(result);
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}
