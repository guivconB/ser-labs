import * as reservaBlocoModel from '../models/reservaBlocoModel.js';

function serviceError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function isValidBlocoId(id) {
  return Number.isSafeInteger(id) && id > 0 && id <= 4_294_967_295;
}

export async function iniciarAula(blocoId, usuarioId, now = null, options = undefined) {
  if (!isValidBlocoId(blocoId)) {
    throw serviceError('INVALID_BLOCO_ID', 'ID do bloco inválido');
  }

  const resultado =
    options !== undefined
      ? await reservaBlocoModel.iniciarAula(blocoId, usuarioId, now, options)
      : await reservaBlocoModel.iniciarAula(blocoId, usuarioId, now);
  if (!resultado) {
    throw serviceError('BLOCK_NOT_FOUND', 'Bloco de reserva não encontrado');
  }

  return resultado;
}

export async function finalizarAula(blocoId, usuarioId, now = null, options = undefined) {
  if (!isValidBlocoId(blocoId)) {
    throw serviceError('INVALID_BLOCO_ID', 'ID do bloco inválido');
  }

  const resultado =
    options !== undefined
      ? await reservaBlocoModel.finalizarAula(blocoId, usuarioId, now, options)
      : await reservaBlocoModel.finalizarAula(blocoId, usuarioId, now);
  if (!resultado) {
    throw serviceError('BLOCK_NOT_FOUND', 'Bloco de reserva não encontrado');
  }

  return resultado;
}

export const getBlocoById = (id, unidadeId = undefined) =>
  unidadeId !== undefined
    ? reservaBlocoModel.findBlocoById(id, unidadeId)
    : reservaBlocoModel.findBlocoById(id);
export const calcularSituacaoAula = reservaBlocoModel.calcularSituacaoAula;
