import * as auditLogService from '../services/auditLogService.js';
import * as unidadeService from '../services/unidadeServices.js';

async function getCoordenacaoUnitIds(req) {
  const usuarioId = Number(req.user?.id);
  const unidades = await unidadeService.getUnidades({}, { usuarioId, perfil: 'COORDENACAO' });
  const ids = Array.isArray(unidades)
    ? unidades.map((u) => Number(u.id)).filter((id) => Number.isSafeInteger(id) && id > 0)
    : [];

  if (ids.length > 0) {
    return [...new Set(ids)];
  }

  const fallback = Number(req.unidadeId ?? req.user?.unidade_id);
  return Number.isSafeInteger(fallback) && fallback > 0 ? [fallback] : [];
}

export async function listAuditoria(req, res, next) {
  try {
    const { error, filtros } = auditLogService.validateAuditoriaFiltros(req.query);
    if (error) {
      return res.status(400).json({ error });
    }

    const isAdmin = req.user?.perfil === 'ADMIN';
    let unidadeIds = null;

    if (isAdmin) {
      if (filtros.unidadeId !== null) {
        unidadeIds = [filtros.unidadeId];
      } else if (req.hasUnidadeHeader && Number.isSafeInteger(Number(req.unidadeId))) {
        unidadeIds = [Number(req.unidadeId)];
      }
    } else {
      const allowedIds = await getCoordenacaoUnitIds(req);
      if (filtros.unidadeId !== null) {
        if (!allowedIds.includes(filtros.unidadeId)) {
          return res.status(403).json({
            error:
              'Você só pode consultar a auditoria das unidades às quais está vinculado como Coordenação',
          });
        }
        unidadeIds = [filtros.unidadeId];
      } else if (req.hasUnidadeHeader && Number.isSafeInteger(Number(req.unidadeId))) {
        unidadeIds = [Number(req.unidadeId)];
      } else {
        unidadeIds = allowedIds;
      }
    }

    const result = await auditLogService.queryAuditLogs({
      unidadeIds,
      deSql: filtros.deSql,
      ateExclusiveSql: filtros.ateExclusiveSql,
      acao: filtros.acao,
      entidade: filtros.entidade,
      usuarioId: filtros.usuarioId,
      ocultarAdmin: !isAdmin,
      page: filtros.page,
      limit: filtros.limit,
    });

    return res.status(200).json({
      message: 'Trilha de auditoria retornada com sucesso',
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
}
