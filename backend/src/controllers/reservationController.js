import * as reservationService from '../services/reservationServices.js';

function isValidReservationId(id) {
  return Number.isSafeInteger(id) && id > 0 && id <= 4_294_967_295;
}

function respondWithInternalError(res, message, error) {
  console.error(message, error);
  return res.status(500).json({ error: message });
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

export async function createReservation(req, res) {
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
    if (error.code === 'INVALID_RESERVATION') {
      return res.status(400).json({ error: error.message });
    }

    if (error.code === 'LABORATORY_NOT_FOUND') {
      return res.status(404).json({ error: error.message });
    }

    if (error.code === 'LABORATORY_INACTIVE') {
      return res.status(409).json({ error: error.message });
    }

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Já existe uma reserva deste laboratório ou horário.',
      });
    }

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({
        error: 'docente_id ou laboratorio_id não corresponde a um registro cadastrado',
      });
    }

    return respondWithInternalError(res, 'Não foi possível criar a reserva', error);
  }
}

export async function listReservations(_req, res) {
  try {
    const reservations = await reservationService.getReservations();

    return res.status(200).json({
      message: 'Lista de reservas retornada com sucesso',
      data: reservations,
    });
  } catch (error) {
    return respondWithInternalError(res, 'Não foi possível listar as reservas', error);
  }
}

export async function getReservation(req, res) {
  try {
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
  } catch (error) {
    return respondWithInternalError(res, 'Não foi possível buscar a reserva', error);
  }
}

export async function approveReservation(req, res) {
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
    if (error.code === 'RESERVATION_NOT_PENDING') {
      return res.status(409).json({ error: error.message });
    }
    if (error.code === 'LABORATORY_INACTIVE') {
      return res.status(409).json({ error: error.message });
    }
    if (error.code === 'RESERVATION_TIME_CONFLICT') {
      return res.status(409).json({ error: error.message });
    }

    return respondWithInternalError(res, 'Não foi possível aprovar a reserva', error);
  }
}

export async function rejectReservation(req, res) {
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
    if (error.code === 'RESERVATION_NOT_PENDING') {
      return res.status(409).json({ error: error.message });
    }

    if (error.code === 'LABORATORY_INACTIVE') {
      return res.status(409).json({ error: error.message });
    }

    return respondWithInternalError(res, 'Não foi possível rejeitar a reserva', error);
  }
}

export async function cancelReservation(req, res) {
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
    if (error.code === 'RESERVATION_FORBIDDEN') {
      return res.status(403).json({ error: error.message });
    }
    if (error.code === 'RESERVATION_NOT_CANCELLABLE') {
      return res.status(409).json({ error: error.message });
    }

    return respondWithInternalError(res, 'Não foi possível cancelar a reserva', error);
  }
}
