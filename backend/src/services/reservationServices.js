import { DateTime } from 'luxon';
import * as reservationModel from '../models/reservationModel.js';

const MINIMUM_NOTICE_HOURS = 72;

function invalidReservationTimes(message) {
  const error = new Error(message);
  error.code = 'INVALID_RESERVATION_TIMES';
  return error;
}

function parseLocalDateTime(date, time) {
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof time !== 'string' ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)
  ) {
    return null;
  }

  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  const value = DateTime.fromFormat(`${date} ${normalizedTime}`, 'yyyy-MM-dd HH:mm:ss', {
    zone: 'local',
  });

  return value.isValid ? value : null;
}

export function validateReservationTimes(horarios, now = new Date()) {
  if (!Array.isArray(horarios) || horarios.length === 0) {
    throw invalidReservationTimes('Informe ao menos um horário para a reserva');
  }

  const minimumStart = DateTime.fromJSDate(now).plus({ hours: MINIMUM_NOTICE_HOURS });

  for (const [index, horario] of horarios.entries()) {
    if (!horario || typeof horario !== 'object' || Array.isArray(horario)) {
      throw invalidReservationTimes(`Horário ${index + 1} inválido`);
    }

    const start = parseLocalDateTime(horario.data, horario.hora_inicio);
    const end = parseLocalDateTime(horario.data, horario.hora_fim);

    if (!start || !end || end <= start) {
      throw invalidReservationTimes(
        `Horário ${index + 1} deve ter data, hora_inicio e hora_fim válidos, com hora_fim posterior`,
      );
    }

    if (
      (horario.grupo != null &&
        (!Number.isSafeInteger(horario.grupo) || horario.grupo < 1 || horario.grupo > 255)) ||
      (horario.qtd_alunos != null &&
        (!Number.isSafeInteger(horario.qtd_alunos) ||
          horario.qtd_alunos < 0 ||
          horario.qtd_alunos > 65_535))
    ) {
      throw invalidReservationTimes(`Horário ${index + 1} contém grupo ou qtd_alunos inválido`);
    }

    if (start.toMillis() < minimumStart.toMillis()) {
      throw invalidReservationTimes(
        `Todos os horários devem começar com pelo menos ${MINIMUM_NOTICE_HOURS} horas de antecedência`,
      );
    }
  }
}

export async function createReservation({
  docente_id,
  laboratorio_id,
  curso,
  disciplina,
  qtd_alunos,
  observacao,
  criado_em,
  horarios,
}) {
  validateReservationTimes(horarios);

  return await reservationModel.create({
    docente_id,
    laboratorio_id,
    curso,
    disciplina,
    qtd_alunos,
    observacao,
    criado_em,
    horarios,
  });
}

export async function getReservations() {
  return await reservationModel.findAll();
}

export async function getReservationById(id) {
  return await reservationModel.findById(id);
}

export async function deleteReservation(id) {
  return await reservationModel.deleteById(id);
}