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

async function resolveAuditoriaScope(req, filtros) {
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
        return {
          forbiddenError:
            'Você só pode consultar a auditoria das unidades às quais está vinculado como Coordenação',
        };
      }
      unidadeIds = [filtros.unidadeId];
    } else if (req.hasUnidadeHeader && Number.isSafeInteger(Number(req.unidadeId))) {
      unidadeIds = [Number(req.unidadeId)];
    } else {
      unidadeIds = allowedIds;
    }
  }

  return { isAdmin, unidadeIds };
}

export async function listAuditoria(req, res, next) {
  try {
    const { error, filtros } = auditLogService.validateAuditoriaFiltros(req.query);
    if (error) {
      return res.status(400).json({ error });
    }

    const scope = await resolveAuditoriaScope(req, filtros);
    if (scope.forbiddenError) {
      return res.status(403).json({ error: scope.forbiddenError });
    }

    const result = await auditLogService.queryAuditLogs({
      unidadeIds: scope.unidadeIds,
      deSql: filtros.deSql,
      ateExclusiveSql: filtros.ateExclusiveSql,
      acao: filtros.acao,
      entidade: filtros.entidade,
      resultado: filtros.resultado,
      usuarioId: filtros.usuarioId,
      ocultarAdmin: !scope.isAdmin,
      page: filtros.page,
      limit: filtros.limit,
      fallbackTimezone: req.user?.timezone ?? null,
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

export async function exportAuditoria(req, res, next) {
  try {
    const { error, filtros } = auditLogService.validateAuditoriaFiltros(req.query);
    if (error) {
      return res.status(400).json({ error });
    }

    const scope = await resolveAuditoriaScope(req, filtros);
    if (scope.forbiddenError) {
      return res.status(403).json({ error: scope.forbiddenError });
    }

    const exported = await auditLogService.exportAuditLogsCsv({
      unidadeIds: scope.unidadeIds,
      deSql: filtros.deSql,
      ateExclusiveSql: filtros.ateExclusiveSql,
      de: filtros.de,
      ate: filtros.ate,
      acao: filtros.acao,
      entidade: filtros.entidade,
      resultado: filtros.resultado,
      usuarioId: filtros.usuarioId,
      ocultarAdmin: !scope.isAdmin,
      fallbackTimezone: req.user?.timezone ?? null,
    });

    await auditLogService.recordAuditLog({
      req,
      unidadeId:
        Array.isArray(scope.unidadeIds) && scope.unidadeIds.length === 1
          ? scope.unidadeIds[0]
          : (req.unidadeId ?? req.user?.unidade_id ?? null),
      acao: 'EXPORT_AUDITORIA_CSV',
      entidade: 'auditoria',
      detalhes: {
        formato: 'CSV',
        total_exportado: exported.total,
        truncado: exported.truncated,
      },
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    res.setHeader('X-Audit-Export-Truncated', String(exported.truncated));
    return res.status(200).send(exported.csv);
  } catch (error) {
    return next(error);
  }
}
