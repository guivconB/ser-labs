import * as feedbackService from '../services/feedbackServices.js';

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
    const scopedUnit =
      unidadeId !== undefined && unidadeId !== null && Number(unidadeId) !== 1
        ? Number(unidadeId)
        : undefined;

    const payload = {
      ...data,
      usuario_id: Number(req.user.id),
      ...(scopedUnit !== undefined ? { unidade_id: scopedUnit } : {}),
      ...(req.user?.timezone ? { timezone: req.user.timezone } : {}),
    };

    const resultado = await feedbackService.enviarFeedback(payload);

    return res.status(201).json({
      message: 'Feedback registrado com sucesso',
      data: resultado,
    });
  } catch (error) {
    return respondWithError(res, error) ?? next(error);
  }
}
