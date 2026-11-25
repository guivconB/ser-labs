import * as trocaService from '../services/trocaServices.js';

const STATUS_POR_CODIGO = {
  INVALID_TROCA: 400,
  TROCA_FORBIDDEN: 403,
  TROCA_NOT_FOUND: 404,
  BLOCK_NOT_FOUND: 404,
  TROCA_NOT_PENDING: 409,
  TROCA_DEADLINE: 409,
  TROCA_DUPLICADA: 409,
  TROCA_INDISPONIVEL: 409,
  RESERVATION_TIME_CONFLICT: 409,
};

function respondWithError(res, error) {
  if (!Object.hasOwn(STATUS_POR_CODIGO, error.code ?? '')) return null;
  return res.status(STATUS_POR_CODIGO[error.code]).json({ error: error.message });
}

function contexto(req) {
  const raw = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = typeof raw === 'boolean' ? NaN : Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    const error = new Error('Unidade do usuário não identificada');
    error.code = 'TROCA_FORBIDDEN';
    throw error;
  }
  return {
    usuarioId: Number(req.user.id),
    unidadeId: parsed,
    ...(req.user?.timezone ? { timezone: req.user.timezone } : {}),
  };
}

export async function solicitar(req, res, next) {
  try {
    const { usuarioId, ...resto } = contexto(req);
    const data = await trocaService.solicitarTroca(
      { solicitanteId: usuarioId, ...resto },
      req.body ?? {},
    );
    return res.status(201).json({ message: 'Pedido de troca enviado', data });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}

export async function listar(req, res, next) {
  try {
    const tipo = String(req.query.tipo ?? 'recebidas');
    const data = await trocaService.listarTrocas({ ...contexto(req), tipo });
    return res.status(200).json({ message: 'Pedidos de troca', data });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}

export async function responder(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!trocaService.isValidId(id)) {
      return res.status(400).json({ error: 'ID da troca inválido' });
    }
    const data = await trocaService.responderTroca(id, contexto(req), req.body ?? {});
    return res.status(200).json({ message: 'Pedido de troca atualizado', data });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}
