import * as reservationService from '../services/reservationServices.js';

// Erros inesperados não são tratados aqui: o Express 5 encaminha as promises rejeitadas para o
// handler central (middlewares/errorHandler.js), que responde 500 genérico e registra o log.

// Erros de regra de negócio que viram respostas 4xx. São lançados pelo service/model de
// reservas com error.code, e a mensagem deles pode ir para o cliente.
const STATUS_POR_CODIGO = {
  INVALID_RESERVATION: 400,
  RESERVATION_FORBIDDEN: 403,
  LABORATORY_NOT_FOUND: 404,
  LABORATORY_INACTIVE: 409,
  RESERVATION_NOT_PENDING: 409,
  RESERVATION_TIME_CONFLICT: 409,
  RESERVATION_NOT_CANCELLABLE: 409,
};

// Constraints do MySQL que só fazem sentido na criação: as mensagens falam dos dados enviados
// no cadastro. Nas outras rotas, um erro desses é inesperado e segue para o handler central.
const ERRO_DE_CONSTRAINT_NA_CRIACAO = {
  ER_DUP_ENTRY: [409, 'Já existe uma reserva deste laboratório ou horário.'],
  ER_NO_REFERENCED_ROW_2: [
    400,
    'docente_id ou laboratorio_id não corresponde a um registro cadastrado',
  ],
};

// Responde o erro de negócio e devolve a resposta; devolve null se o erro for inesperado.
function respondWithReservationError(res, error) {
  if (!Object.hasOwn(STATUS_POR_CODIGO, error.code ?? '')) return null;

  return res.status(STATUS_POR_CODIGO[error.code]).json({ error: error.message });
}

function respondWithCreationConstraintError(res, error) {
  if (!Object.hasOwn(ERRO_DE_CONSTRAINT_NA_CRIACAO, error.code ?? '')) return null;

  const [status, mensagem] = ERRO_DE_CONSTRAINT_NA_CRIACAO[error.code];
  return res.status(status).json({ error: mensagem });
}

function isValidReservationId(id) {
  return Number.isSafeInteger(id) && id > 0 && id <= 4_294_967_295;
}

function getJustification(req, res) {
  const { justificativa } = req.body ?? {};

  if (
    justificativa != null &&
    (typeof justificativa !== 'string' || justificativa.trim().length > 2_000)
  ) {
    res.status(400).json({ error: 'justificativa deve ser um texto de até 2000 caracteres' });
    return undefined;
  }

  return justificativa?.trim() || null;
}

export async function createReservation(req, res, next) {
  try {
    const { laboratorio_id, curso, disciplina, qtd_alunos, observacao, pap, horarios } =
      req.body ?? {};
    const docenteId = Number(req.user.id);
    const laboratorioId = Number(laboratorio_id);
    const quantidadeAlunos =
      typeof qtd_alunos === 'number' || (typeof qtd_alunos === 'string' && qtd_alunos.trim() !== '')
        ? Number(qtd_alunos)
        : NaN;

    if (!isValidReservationId(docenteId)) {
      return res.status(400).json({ error: 'docente_id inválido ou não informado' });
    }

    if (!isValidReservationId(laboratorioId)) {
      return res.status(400).json({ error: 'laboratorio_id inválido ou não informado' });
    }

    const reservation = await reservationService.createReservation({
      docente_id: docenteId,
      laboratorio_id: laboratorioId,
      curso,
      disciplina,
      qtd_alunos: quantidadeAlunos,
      observacao,
      pap,
      horarios,
    });

    return res.status(201).json({
      message: 'Reserva criada com sucesso',
      data: reservation,
    });
  } catch (error) {
    return (
      respondWithReservationError(res, error) ??
      respondWithCreationConstraintError(res, error) ??
      next(error)
    );
  }
}

export async function listReservations(_req, res) {
  const reservations = await reservationService.getReservations();

  return res.status(200).json({
    message: 'Lista de reservas retornada com sucesso',
    data: reservations,
  });
}

export async function getReservation(req, res) {
  const reservationId = Number(req.params.id);

  if (!isValidReservationId(reservationId)) {
    return res.status(400).json({ error: 'ID da reserva inválido' });
  }

  const reservation = await reservationService.getReservationById(reservationId);

  if (!reservation) {
    return res.status(404).json({ error: 'Reserva não encontrada' });
  }

  const isStaff = ['TECNICO', 'COORDENACAO'].includes(req.user.perfil);
  if (!isStaff && Number(reservation.docente_id) !== Number(req.user.id)) {
    return res.status(403).json({ error: 'Você não pode visualizar esta reserva' });
  }

  return res.status(200).json({
    message: 'Reserva encontrada com sucesso',
    data: reservation,
  });
}

export async function approveReservation(req, res, next) {
  try {
    const reservationId = Number(req.params.id);
    if (!isValidReservationId(reservationId)) {
      return res.status(400).json({ error: 'ID da reserva inválido' });
    }

    const justification = getJustification(req, res);
    if (justification === undefined) return res;

    const approved = await reservationService.approveReservation(
      reservationId,
      req.user,
      justification,
    );
    if (!approved) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    return res.status(200).json({ message: 'Reserva aprovada com sucesso' });
  } catch (error) {
    return respondWithReservationError(res, error) ?? next(error);
  }
}

export async function rejectReservation(req, res, next) {
  try {
    const reservationId = Number(req.params.id);
    if (!isValidReservationId(reservationId)) {
      return res.status(400).json({ error: 'ID da reserva inválido' });
    }

    const justification = getJustification(req, res);
    if (justification === undefined) return res;

    const rejected = await reservationService.rejectReservation(
      reservationId,
      req.user,
      justification,
    );
    if (!rejected) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    return res.status(200).json({ message: 'Reserva rejeitada com sucesso' });
  } catch (error) {
    return respondWithReservationError(res, error) ?? next(error);
  }
}

export async function cancelReservation(req, res, next) {
  try {
    const reservationId = Number(req.params.id);

    if (!isValidReservationId(reservationId)) {
      return res.status(400).json({ error: 'ID da reserva inválido' });
    }

    const cancelled = await reservationService.cancelReservation(reservationId, req.user);

    if (!cancelled) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    return res.status(200).json({ message: 'Reserva cancelada com sucesso' });
  } catch (error) {
    return respondWithReservationError(res, error) ?? next(error);
  }
}
