import * as reservaBlocoService from '../services/reservaBlocoServices.js';
import { recordAuditLog } from '../services/auditLogService.js';

const STATUS_POR_CODIGO = {
  INVALID_BLOCO_ID: 400,
  BLOCK_NOT_FOUND: 404,
  RESERVATION_NOT_APPROVED: 409,
  BLOCK_INACTIVE: 409,
  CLASS_DATE_MISMATCH: 409,
  CLASS_ALREADY_STARTED: 409,
  CLASS_NOT_STARTED: 409,
  CLASS_ALREADY_FINISHED: 409,
};

function respondWithError(res, error) {
  if (!Object.hasOwn(STATUS_POR_CODIGO, error.code ?? '')) return null;
  return res.status(STATUS_POR_CODIGO[error.code]).json({ error: error.message });
}

function getScopedOptions(req) {
  const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = Number(unidadeId);
  const scopedUnit = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
  const timezone = req?.user?.timezone;

  return { unidadeId: scopedUnit, ...(timezone ? { timezone } : {}) };
}

export async function iniciar(req, res, next) {
  try {
    const blocoId = Number(req.params.id);
    if (!reservaBlocoService.isValidBlocoId(blocoId)) {
      return res.status(400).json({ error: 'ID do bloco inválido' });
    }

    const options = getScopedOptions(req);
    const data =
      options !== undefined
        ? await reservaBlocoService.iniciarAula(blocoId, Number(req.user.id), null, options)
        : await reservaBlocoService.iniciarAula(blocoId, Number(req.user.id));

    await recordAuditLog({
      unidadeId: options.unidadeId,
      usuarioId: Number(req.user.id),
      perfil: req.user.perfil,
      acao: 'START_CLASS',
      entidade: 'uso_laboratorio',
      entidadeId: blocoId,
      detalhes: {
        reserva_id: data.reserva_id,
        laboratorio_id: data.laboratorio_id,
      },
    });

    return res.status(200).json({
      message: 'Aula iniciada com sucesso',
      data,
    });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}

export async function finalizar(req, res, next) {
  try {
    const blocoId = Number(req.params.id);
    if (!reservaBlocoService.isValidBlocoId(blocoId)) {
      return res.status(400).json({ error: 'ID do bloco inválido' });
    }

    const options = getScopedOptions(req);
    const data =
      options !== undefined
        ? await reservaBlocoService.finalizarAula(blocoId, Number(req.user.id), null, options)
        : await reservaBlocoService.finalizarAula(blocoId, Number(req.user.id));

    await recordAuditLog({
      unidadeId: options.unidadeId,
      usuarioId: Number(req.user.id),
      perfil: req.user.perfil,
      acao: 'FINISH_CLASS',
      entidade: 'uso_laboratorio',
      entidadeId: blocoId,
      detalhes: {
        reserva_id: data.reserva_id,
        laboratorio_id: data.laboratorio_id,
      },
    });

    return res.status(200).json({
      message: 'Aula finalizada com sucesso',
      data,
    });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}
