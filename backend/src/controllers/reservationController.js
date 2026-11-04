import * as reservationService from '../services/reservationServices.js';

function isValidReservationId(id) {
  return Number.isSafeInteger(id) && id > 0 && id <= 4_294_967_295;
}

function respondWithInternalError(res, message, error) {
  console.error(message, error);
  return res.status(500).json({ error: message });
}

export async function createReservation(req, res) {
  try {
    const {
      docente_id,
      laboratorio_id,
      curso,
      disciplina,
      qtd_alunos,
      observacao,
      criado_em,
      horarios,
    } = req.body ?? {};
    const docenteId = Number(docente_id);
    const laboratorioId = Number(laboratorio_id);
    const quantidadeAlunos = Number(qtd_alunos);

    if (!isValidReservationId(docenteId)) {
      return res.status(400).json({ error: 'docente_id inválido ou não informado' });
    }

    if (!isValidReservationId(laboratorioId)) {
      return res.status(400).json({ error: 'laboratorio_id inválido ou não informado' });
    }

    if (
      typeof curso !== 'string' ||
      !curso.trim() ||
      curso.trim().length > 120 ||
      typeof disciplina !== 'string' ||
      !disciplina.trim() ||
      disciplina.trim().length > 120 ||
      !Number.isSafeInteger(quantidadeAlunos) ||
      quantidadeAlunos <= 0 ||
      quantidadeAlunos > 65_535
    ) {
      return res.status(400).json({
        error: 'curso, disciplina e qtd_alunos válidos são obrigatórios',
      });
    }

    const reservation = await reservationService.createReservation({
      docente_id: docenteId,
      laboratorio_id: laboratorioId,
      curso: curso.trim(),
      disciplina: disciplina.trim(),
      qtd_alunos: quantidadeAlunos,
      observacao,
      criado_em,
      horarios,
    });

    return res.status(201).json({
      message: 'Reserva criada com sucesso',
      data: reservation,
    });
  } catch (error) {
    if (error.code === 'INVALID_RESERVATION_TIMES') {
      return res.status(400).json({ error: error.message });
    }

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Já existe uma reserva deste laboratório ou horário.',
      });
    }

    if (error.code === 'RESERVATION_TIME_CONFLICT') {
      return res.status(409).json({ error: error.message });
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

    return res.status(200).json({
      message: 'Reserva encontrada com sucesso',
      data: reservation,
    });
  } catch (error) {
    return respondWithInternalError(res, 'Não foi possível buscar a reserva', error);
  }
}

export async function deleteReservation(req, res) {
  try {
    const reservationId = Number(req.params.id);

    if (!isValidReservationId(reservationId)) {
      return res.status(400).json({ error: 'ID da reserva inválido' });
    }

    const deleted = await reservationService.deleteReservation(reservationId);

    if (!deleted) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    return res.status(200).json({ message: 'Reserva excluída com sucesso' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      return res.status(409).json({
        error: 'Não é possível excluir a reserva porque existem registros vinculados a ela',
      });
    }

    return respondWithInternalError(res, 'Não foi possível excluir a reserva', error);
  }
}
