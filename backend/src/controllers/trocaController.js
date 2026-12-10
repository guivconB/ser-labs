import * as trocaService from '../services/trocaServices.js';
import { recordAuditLog } from '../services/auditLogService.js';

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

const ACAO_AUDITORIA_TROCA = {
  ACEITAR: 'ACCEPT_TROCA',
  RECUSAR: 'REJECT_TROCA',
  CANCELAR: 'CANCEL_TROCA',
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

    await recordAuditLog({
      unidadeId: resto.unidadeId,
      usuarioId,
      perfil: req.user.perfil,
      acao: 'REQUEST_TROCA',
      entidade: 'solicitacoes_troca',
      entidadeId: data.id,
      detalhes: {
        tipo: data.tipo,
        laboratorio_id: data.laboratorio_id,
      },
    });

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
    const ctx = contexto(req);
    const data = await trocaService.responderTroca(id, ctx, req.body ?? {});

    const acaoBody = String(req.body?.acao ?? '')
      .trim()
      .toUpperCase();
    const acaoAuditoria = ACAO_AUDITORIA_TROCA[acaoBody] ?? 'UPDATE_TROCA';

    await recordAuditLog({
      unidadeId: ctx.unidadeId,
      usuarioId: ctx.usuarioId,
      perfil: req.user.perfil,
      acao: acaoAuditoria,
      entidade: 'solicitacoes_troca',
      entidadeId: id,
      detalhes: {
        tipo: data.tipo,
        status: data.status,
      },
    });

    return res.status(200).json({ message: 'Pedido de troca atualizado', data });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}
