import * as feedbackService from '../services/feedbackServices.js';
import { recordAuditLog } from '../services/auditLogService.js';

const STATUS_POR_CODIGO = {
  BLOCK_NOT_FOUND: 404,
  CLASS_NOT_FINISHED: 409,
  FEEDBACK_ALREADY_SENT: 409,
};

function respondWithError(res, error) {
  if (!Object.hasOwn(STATUS_POR_CODIGO, error.code ?? '')) return null;
  return res.status(STATUS_POR_CODIGO[error.code]).json({ error: error.message });
}

export async function criar(req, res, next) {
  try {
    const { error, data } = feedbackService.validateFeedbackInput(req.body ?? {});
    if (error) {
      return res.status(400).json({ error });
    }

    const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
    const parsedUnit = Number(unidadeId);
    const scopedUnit = Number.isSafeInteger(parsedUnit) && parsedUnit > 0 ? parsedUnit : 1;

    const payload = {
      ...data,
      usuario_id: Number(req.user.id),
      unidade_id: scopedUnit,
      ...(req.user?.timezone ? { timezone: req.user.timezone } : {}),
    };

    const resultado = await feedbackService.enviarFeedback(payload);

    await recordAuditLog({
      unidadeId: scopedUnit,
      usuarioId: Number(req.user.id),
      perfil: req.user.perfil,
      acao: 'CREATE_FEEDBACK',
      entidade: 'feedbacks',
      entidadeId: resultado.id,
      detalhes: {
        reserva_bloco_id: data.reserva_bloco_id,
        nota: data.nota,
      },
    });

    return res.status(201).json({
      message: 'Feedback registrado com sucesso',
      data: resultado,
    });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}
