import { DateTime } from 'luxon';
import * as reservationModel from '../models/reservationModel.js';

function invalidReservation(message) {
  const error = new Error(message);
  error.code = 'INVALID_RESERVATION';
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

function validateOptionalText(value, field, maxLength) {
  if (
    value != null &&
    (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength)
  ) {
    throw invalidReservation(`${field} inválido`);
  }

  return value?.trim() || null;
}

function normalizePap(pap, required) {
  if (pap == null && !required) return null;
  if (!pap || typeof pap !== 'object' || Array.isArray(pap)) {
    throw invalidReservation('Informe os dados do PAP');
  }

  const codigo = validateOptionalText(pap.codigo, 'codigo do PAP', 30);
  if (!codigo) throw invalidReservation('Informe o codigo do PAP');
  if (pap.descricao != null && typeof pap.descricao !== 'string') {
    throw invalidReservation('descricao do PAP inválida');
  }

  return { codigo, descricao: pap.descricao?.trim() || null };
}

function validateReservationFields({ curso, disciplina, qtd_alunos, pap }, rules) {
  if (!Number.isSafeInteger(qtd_alunos) || qtd_alunos < 1 || qtd_alunos > 65_535) {
    throw invalidReservation('qtd_alunos deve ser um inteiro entre 1 e 65535');
  }

  const isHealth = rules.codigo === 'SAUDE';
  const normalizedCurso = validateOptionalText(curso, 'curso', 120);
  const normalizedDisciplina = validateOptionalText(disciplina, 'disciplina', 120);

  if (!normalizedCurso) {
    throw invalidReservation('curso é obrigatório para todas as áreas');
  }
  if (isHealth && !normalizedDisciplina) {
    throw invalidReservation('disciplina é obrigatória para laboratórios de Saúde');
  }

  return {
    curso: normalizedCurso,
    disciplina: normalizedDisciplina,
    pap: normalizePap(pap, isHealth),
  };
}

export function validateReservationTimes(horarios, rules, now = new Date()) {
  if (!Array.isArray(horarios) || horarios.length === 0) {
    throw invalidReservation('Informe ao menos um horário para a reserva');
  }

  const minimumNoticeHours = Number(rules.antecedencia_min_horas);
  const minimumStart = DateTime.fromJSDate(now).plus({ hours: minimumNoticeHours });
  const today = DateTime.fromJSDate(now).startOf('day');
  const maxDate =
    rules.antecedencia_max_dias == null
      ? null
      : today.plus({ days: Number(rules.antecedencia_max_dias) });
  const maxDates = Number(rules.max_datas_por_reserva);
  const uniqueDates = new Set();
  const parsed = [];

  for (const [index, horario] of horarios.entries()) {
    if (!horario || typeof horario !== 'object' || Array.isArray(horario)) {
      throw invalidReservation(`Horário ${index + 1} inválido`);
    }

    const start = parseLocalDateTime(horario.data, horario.hora_inicio);
    const end = parseLocalDateTime(horario.data, horario.hora_fim);

    if (!start || !end || end <= start) {
      throw invalidReservation(
        `Horário ${index + 1} deve ter data, hora_inicio e hora_fim válidos, com hora_fim posterior`,
      );
    }

    if (
      (horario.grupo != null &&
        (!Number.isSafeInteger(horario.grupo) || horario.grupo < 1 || horario.grupo > 65_535)) ||
      (horario.qtd_alunos != null &&
        (!Number.isSafeInteger(horario.qtd_alunos) ||
          horario.qtd_alunos < 0 ||
          horario.qtd_alunos > 65_535))
    ) {
      throw invalidReservation(`Horário ${index + 1} contém grupo ou qtd_alunos inválido`);
    }

    if (start.toMillis() < minimumStart.toMillis()) {
      throw invalidReservation(
        `Todos os horários devem começar com pelo menos ${minimumNoticeHours} horas de antecedência`,
      );
    }

    if (maxDate && start.startOf('day') > maxDate) {
      throw invalidReservation(
        `Laboratórios de Saúde aceitam reservas com no máximo ${rules.antecedencia_max_dias} dias de antecedência`,
      );
    }

    uniqueDates.add(horario.data);
    parsed.push({ data: horario.data, start, end });
  }

  if (uniqueDates.size > maxDates) {
    throw invalidReservation(`Uma reserva pode conter no máximo ${maxDates} datas distintas`);
  }

  for (let index = 0; index < parsed.length; index += 1) {
    for (let otherIndex = index + 1; otherIndex < parsed.length; otherIndex += 1) {
      const current = parsed[index];
      const other = parsed[otherIndex];

      if (current.data === other.data && current.start < other.end && current.end > other.start) {
        throw invalidReservation('Os horários informados na reserva não podem se sobrepor');
      }
    }
  }
}

function createReservationBlocks(horarios, rules, qtdAlunos) {
  const capacity = Number(rules.lotacao_padrao);
  if (!Number.isSafeInteger(capacity) || capacity < 1) {
    throw invalidReservation('A lotação padrão da área está inválida');
  }

  const groupCount = Math.ceil(qtdAlunos / capacity);
  return horarios.flatMap((horario) =>
    Array.from({ length: groupCount }, (_, index) => ({
      data: horario.data,
      hora_inicio: horario.hora_inicio,
      hora_fim: horario.hora_fim,
      grupo: index + 1,
      qtd_alunos: Math.min(capacity, qtdAlunos - index * capacity),
    })),
  );
}

export async function createReservation({
  docente_id,
  laboratorio_id,
  curso,
  disciplina,
  qtd_alunos,
  observacao,
  pap,
  horarios,
}) {
  const rules = await reservationModel.getLaboratoryRules(laboratorio_id);
  if (!rules) {
    const error = new Error('Laboratório não encontrado');
    error.code = 'LABORATORY_NOT_FOUND';
    throw error;
  }
  if (Number(rules.ativo) !== 1) {
    const error = new Error('O laboratório está inativo');
    error.code = 'LABORATORY_INACTIVE';
    throw error;
  }

  const fields = validateReservationFields({ curso, disciplina, qtd_alunos, pap }, rules);
  validateReservationTimes(horarios, rules);

  return await reservationModel.create({
    docente_id,
    laboratorio_id,
    ...fields,
    qtd_alunos,
    observacao: observacao ?? null,
    horarios: createReservationBlocks(horarios, rules, qtd_alunos),
  });
}

export async function getReservations() {
  return await reservationModel.findAll();
}

export async function getReservationById(id) {
  return await reservationModel.findById(id);
}

export async function approveReservation(id, user, justification = null) {
  return await reservationModel.approveById(id, Number(user.id), justification);
}

export async function rejectReservation(id, user, justification = null) {
  return await reservationModel.rejectById(id, Number(user.id), justification);
}

export async function cancelReservation(id, user) {
  return await reservationModel.cancelById(id, {
    usuarioId: Number(user.id),
    perfil: user.perfil,
  });
}
