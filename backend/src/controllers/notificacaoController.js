import * as notificacaoService from '../services/notificacaoService.js';

function handleServiceError(res, error, next) {
  if (error?.status && error.status < 500) {
    return res.status(error.status).json({ error: error.message });
  }
  return next(error);
}

export async function listNotificacoes(req, res, next) {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 30;
    const data = await notificacaoService.listMinhasNotificacoes({
      usuario_id: req.user.id,
      unidade_id: req.unidadeId ?? null,
      limit,
    });
    return res.status(200).json({ data });
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}

export async function marcarNotificacaoLida(req, res, next) {
  try {
    const data = await notificacaoService.marcarComoLida(req.params.id, {
      usuario_id: req.user.id,
      unidade_id: req.unidadeId ?? null,
    });
    return res.status(200).json({
      message: 'Notificação marcada como lida',
      data,
    });
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}

export async function marcarTodasNotificacoesLidas(req, res, next) {
  try {
    const data = await notificacaoService.marcarTodasComoLidas({
      usuario_id: req.user.id,
      unidade_id: req.unidadeId ?? null,
    });
    return res.status(200).json({
      message: 'Notificações marcadas como lidas',
      data,
    });
  } catch (error) {
    return handleServiceError(res, error, next);
  }
}
