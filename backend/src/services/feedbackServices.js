import * as feedbackModel from '../models/feedbackModel.js';
import * as reservaBlocoModel from '../models/reservaBlocoModel.js';

function serviceError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function validateFeedbackInput({ reserva_bloco_id, nota, comentario }) {
  const blocoId = Number(reserva_bloco_id);
  if (!Number.isSafeInteger(blocoId) || blocoId <= 0 || blocoId > 4_294_967_295) {
    return { error: 'reserva_bloco_id inválido ou não informado' };
  }

  if (nota === undefined || nota === null || !Number.isInteger(nota) || nota < 1 || nota > 5) {
    return { error: 'A nota deve ser um número inteiro entre 1 e 5' };
  }

  let comentarioNormalizado = null;
  if (comentario !== undefined && comentario !== null) {
    if (typeof comentario !== 'string') {
      return { error: 'comentario deve ser um texto' };
    }
    const trimmed = comentario.trim();
    if (trimmed.length > 500) {
      return { error: 'comentario deve ter no máximo 500 caracteres' };
    }
    if (trimmed !== '') {
      comentarioNormalizado = trimmed;
    }
  }

  return {
    data: {
      reserva_bloco_id: blocoId,
      nota,
      comentario: comentarioNormalizado,
    },
  };
}

export async function enviarFeedback(
  { reserva_bloco_id, usuario_id, nota, comentario = null, unidade_id, timezone },
  now = null,
) {
  const bloco =
    unidade_id !== undefined
      ? await reservaBlocoModel.findBlocoById(reserva_bloco_id, unidade_id)
      : await reservaBlocoModel.findBlocoById(reserva_bloco_id);
  if (!bloco) {
    throw serviceError('BLOCK_NOT_FOUND', 'Bloco de reserva não encontrado');
  }

  const situacao =
    timezone !== undefined
      ? reservaBlocoModel.calcularSituacaoAula(bloco, now, timezone)
      : reservaBlocoModel.calcularSituacaoAula(bloco, now);
  if (situacao !== 'FINALIZADA') {
    throw serviceError(
      'CLASS_NOT_FINISHED',
      'O feedback só pode ser enviado após a finalização da aula',
    );
  }

  const existente = await feedbackModel.findByBlocoAndUsuario(reserva_bloco_id, usuario_id);
  if (existente) {
    throw serviceError('FEEDBACK_ALREADY_SENT', 'Você já enviou feedback para esta aula');
  }

  try {
    return await feedbackModel.createFeedback({
      reserva_bloco_id,
      usuario_id,
      nota,
      comentario,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw serviceError('FEEDBACK_ALREADY_SENT', 'Você já enviou feedback para esta aula');
    }
    throw error;
  }
}
