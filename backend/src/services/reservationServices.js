import { randomUUID } from 'node:crypto';
import { withTransaction } from '../config/db.js';
import { fromFormatInTimezone, nowInTimezone } from '../config/timezone.js';
import * as notificationOutboxModel from '../models/notificationOutboxModel.js';
import * as reservationModel from '../models/reservationModel.js';
import * as turmaModel from '../models/turmaModel.js';
import * as notificacaoService from './notificacaoService.js';
import * as storageService from './storageService.js';

// Cada mudança de estado da reserva grava um evento na outbox, na mesma transação. Quem envia
// o email é o notificationService, que lê a outbox depois do commit.
function reservationEvent(eventType, reservationId, actorId, payload = {}) {
  return {
    event_type: eventType,
    reservation_id: reservationId,
    actor_id: actorId,
    idempotency_key: `reservation:${reservationId}:${eventType.toLowerCase()}`,
    payload,
  };
}

function invalidReservation(message) {
  const error = new Error(message);
  error.code = 'INVALID_RESERVATION';
  return error;
}

function parseLocalDateTime(date, time, timezone = null) {
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    typeof time !== 'string' ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)
  ) {
    return null;
  }

  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  const value = fromFormatInTimezone(`${date} ${normalizedTime}`, 'yyyy-MM-dd HH:mm:ss', timezone);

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
  if (required && !pap.conteudo && !codigo)
    throw invalidReservation('Informe o arquivo ou codigo do PAP');
  if (required && pap.require_arquivo && !pap.conteudo) {
    throw invalidReservation('Informe o arquivo do PAP');
  }
  if (!required && !pap.conteudo && !codigo && !pap.descricao?.trim()) {
    return null;
  }
  if (
    pap.conteudo &&
    (!['image/jpeg', 'image/png', 'application/pdf'].includes(pap.mime_type) ||
      pap.tamanho_bytes > 5 * 1024 * 1024 ||
      !hasValidPapSignature(pap.conteudo, pap.mime_type))
  ) {
    throw invalidReservation('O arquivo PAP deve ser JPG, PNG ou PDF com até 5 MB');
  }

  function hasValidPapSignature(content, mimeType) {
    if (!Buffer.isBuffer(content)) return false;
    if (mimeType === 'application/pdf') return content.subarray(0, 5).toString() === '%PDF-';
    if (mimeType === 'image/png') {
      return content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    return content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
  }
  if (pap.descricao != null && typeof pap.descricao !== 'string') {
    throw invalidReservation('descricao do PAP inválida');
  }

  return {
    codigo,
    descricao: pap.descricao?.trim() || null,
    nome_arquivo: pap.nome_arquivo,
    mime_type: pap.mime_type,
    tamanho_bytes: pap.tamanho_bytes,
    conteudo: pap.conteudo,
  };
}

function validateReservationFields({ turma, curso, disciplina, qtd_alunos, pap }, rules) {
  if (!Number.isSafeInteger(qtd_alunos) || qtd_alunos < 1 || qtd_alunos > 65_535) {
    throw invalidReservation('qtd_alunos deve ser um inteiro entre 1 e 65535');
  }

  const isHealth = rules.codigo === 'SAUDE';
  const normalizedTurma = validateOptionalText(turma, 'turma', 60);
  const normalizedCurso = validateOptionalText(curso, 'curso', 120);
  const normalizedDisciplina = validateOptionalText(disciplina, 'disciplina', 120);

  if (!normalizedCurso) {
    throw invalidReservation('curso é obrigatório para todas as áreas');
  }
  if (isHealth && !normalizedDisciplina) {
    throw invalidReservation('disciplina é obrigatória para laboratórios de Saúde');
  }

  return {
    turma: normalizedTurma,
    curso: normalizedCurso,
    disciplina: normalizedDisciplina,
    pap: normalizePap(pap, false),
  };
}

export function validateReservationTimes(horarios, rules, now = new Date(), timezone = null) {
  if (!Array.isArray(horarios) || horarios.length === 0) {
    throw invalidReservation('Informe ao menos um horário para a reserva');
  }

  const referenceNow = nowInTimezone(timezone, now);
  const minimumNoticeHours = Number(rules.antecedencia_min_horas);
  const minimumStart = referenceNow.plus({ hours: minimumNoticeHours });
  const today = referenceNow.startOf('day');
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

    const start = parseLocalDateTime(horario.data, horario.hora_inicio, timezone);
    const end = parseLocalDateTime(horario.data, horario.hora_fim, timezone);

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
        `Laboratórios desta área aceitam reservas com no máximo ${rules.antecedencia_max_dias} dias de antecedência`,
      );
    }

    // Em Saúde, um horário é feito de blocos de 50 min colados (18:30–20:10 = 2 blocos).
    const blockDuration = Number(rules.duracao_bloco_min);
    if (blockDuration > 0 && end.diff(start, 'minutes').minutes % blockDuration !== 0) {
      throw invalidReservation(
        `Cada horário deve ter duração múltipla de ${blockDuration} minutos (blocos de ${blockDuration} minutos colados)`,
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

function createReservationBlocks(horarios, rules, qtdAlunos, timezone = null) {
  const capacity = rules.lotacao_padrao == null ? null : Number(rules.lotacao_padrao);
  if (capacity !== null && (!Number.isSafeInteger(capacity) || capacity < 1)) {
    throw invalidReservation('A lotação padrão da área está inválida');
  }

  const bufferMinutes = Number(rules.buffer_min);
  if (!Number.isSafeInteger(bufferMinutes) || bufferMinutes < 0) {
    throw invalidReservation('O buffer da área está inválido');
  }

  const hasExplicitGroups = horarios.some((horario) => horario.grupo != null);
  if (hasExplicitGroups && horarios.some((horario) => horario.grupo == null)) {
    throw invalidReservation('Informe grupo em todos os horários ou em nenhum');
  }
  let blocks;
  if (hasExplicitGroups) {
    const groups = new Set();
    blocks = horarios.map((horario) => {
      if (groups.has(horario.grupo)) {
        throw invalidReservation('Não pode haver grupos repetidos na reserva');
      }
      groups.add(horario.grupo);
      if (!Number.isSafeInteger(horario.qtd_alunos) || horario.qtd_alunos < 1) {
        throw invalidReservation('Informe a quantidade de alunos de cada grupo');
      }
      if (capacity !== null && horario.qtd_alunos > capacity) {
        throw invalidReservation('A quantidade do grupo excede a lotação do laboratório');
      }
      return {
        ...horario,
      };
    });
    if (blocks.reduce((sum, block) => sum + block.qtd_alunos, 0) !== qtdAlunos) {
      throw invalidReservation(
        'A soma das quantidades dos grupos deve corresponder ao total de alunos',
      );
    }
    const sortedGroups = [...groups].sort((left, right) => left - right);
    if (sortedGroups.some((group, index) => group !== index + 1)) {
      throw invalidReservation('Os grupos explícitos devem ser sequenciais a partir de 1');
    }
  } else {
    const groupCount = capacity === null ? 1 : Math.ceil(qtdAlunos / capacity);
    const bufferSeconds = bufferMinutes * 60;

    blocks = horarios.flatMap((horario) => {
      const start = parseLocalDateTime(horario.data, horario.hora_inicio, timezone);
      const end = parseLocalDateTime(horario.data, horario.hora_fim, timezone);
      const durationSeconds = end.diff(start, 'seconds').seconds;
      const useSeconds = horario.hora_inicio.length > 5 || horario.hora_fim.length > 5;

      return Array.from({ length: groupCount }, (_, index) => {
        const offsetSeconds = index * (durationSeconds + bufferSeconds);
        const groupStart = start.plus({ seconds: offsetSeconds });
        const groupEnd = groupStart.plus({ seconds: durationSeconds });
        if (groupEnd.toISODate() !== horario.data) {
          throw invalidReservation('A divisão em grupos ultrapassa o limite do dia');
        }

        return {
          data: horario.data,
          hora_inicio: groupStart.toFormat(useSeconds ? 'HH:mm:ss' : 'HH:mm'),
          hora_fim: groupEnd.toFormat(useSeconds ? 'HH:mm:ss' : 'HH:mm'),
          grupo: index + 1,
          qtd_alunos:
            capacity === null ? qtdAlunos : Math.min(capacity, qtdAlunos - index * capacity),
        };
      });
    });
  }

  const bufferSeconds = bufferMinutes * 60;

  const blocksByDate = new Map();
  for (const block of blocks) {
    const dateBlocks = blocksByDate.get(block.data) ?? [];
    dateBlocks.push(block);
    blocksByDate.set(block.data, dateBlocks);
  }

  for (const dateBlocks of blocksByDate.values()) {
    dateBlocks.sort((left, right) => left.hora_inicio.localeCompare(right.hora_inicio));
    for (let index = 1; index < dateBlocks.length; index += 1) {
      const previousEnd = parseLocalDateTime(
        dateBlocks[index - 1].data,
        dateBlocks[index - 1].hora_fim,
        timezone,
      );
      const currentStart = parseLocalDateTime(
        dateBlocks[index].data,
        dateBlocks[index].hora_inicio,
        timezone,
      );
      if (currentStart < previousEnd.plus({ seconds: bufferSeconds })) {
        throw invalidReservation(
          `Os horários dos grupos devem respeitar o buffer de ${bufferMinutes} minutos`,
        );
      }
    }
  }

  return blocks;
}

export async function createReservation({
  unidade_id,
  docente_id,
  laboratorio_id,
  turma_id = null,
  turma: turmaNome = null,
  curso,
  disciplina,
  qtd_alunos,
  observacao,
  pap,
  horarios,
  timezone,
}) {
  const rules =
    unidade_id !== undefined
      ? await reservationModel.getLaboratoryRules(laboratorio_id, unidade_id)
      : await reservationModel.getLaboratoryRules(laboratorio_id);
  if (
    !rules ||
    (unidade_id !== undefined &&
      unidade_id !== null &&
      rules.unidade_id != null &&
      Number(rules.unidade_id) !== Number(unidade_id))
  ) {
    const error = new Error('Laboratório não encontrado');
    error.code = 'LABORATORY_NOT_FOUND';
    throw error;
  }
  if (Number(rules.ativo) !== 1) {
    const error = new Error('O laboratório está inativo');
    error.code = 'LABORATORY_INACTIVE';
    throw error;
  }

  let turma = null;
  if (turma_id != null) {
    turma =
      unidade_id !== undefined
        ? await turmaModel.findById(turma_id, unidade_id)
        : await turmaModel.findById(turma_id);
    if (
      !turma ||
      (unidade_id !== undefined &&
        unidade_id !== null &&
        turma.unidade_id != null &&
        Number(turma.unidade_id) !== Number(unidade_id))
    ) {
      const error = new Error('Turma não encontrada');
      error.code = 'TURMA_NOT_FOUND';
      throw error;
    }
    if (Number(turma.ativo) !== 1) {
      const error = new Error('A turma está inativa');
      error.code = 'TURMA_INACTIVE';
      throw error;
    }
    if (Number(turma.docente_id) !== Number(docente_id)) {
      const error = new Error('A turma informada não pertence ao docente');
      error.code = 'RESERVATION_FORBIDDEN';
      throw error;
    }
  }

  const resolvedTurma =
    turmaNome != null && String(turmaNome).trim() !== '' ? turmaNome : turma?.turma;
  const resolvedCurso = curso != null && String(curso).trim() !== '' ? curso : turma?.curso;
  const resolvedDisciplina =
    disciplina != null && String(disciplina).trim() !== '' ? disciplina : turma?.disciplina;
  const resolvedQtdAlunos = Number.isSafeInteger(qtd_alunos)
    ? qtd_alunos
    : turma
      ? Number(turma.qtd_alunos)
      : qtd_alunos;

  const fields = validateReservationFields(
    {
      turma: resolvedTurma,
      curso: resolvedCurso,
      disciplina: resolvedDisciplina,
      qtd_alunos: resolvedQtdAlunos,
      pap,
    },
    rules,
  );
  validateReservationTimes(horarios, rules, new Date(), timezone);

  let uploadedStorageKey = null;
  if (fields.pap?.conteudo) {
    const ext =
      fields.pap.mime_type === 'application/pdf'
        ? 'pdf'
        : fields.pap.mime_type === 'image/png'
          ? 'png'
          : 'jpg';
    const key = `paps/${docente_id}/${Date.now()}-${randomUUID()}.${ext}`;
    const stored = await storageService.uploadFile({
      key,
      buffer: fields.pap.conteudo,
      contentType: fields.pap.mime_type,
    });
    uploadedStorageKey = stored.key;
    fields.pap = {
      ...fields.pap,
      storage_key: stored.key,
      storage_provider: stored.provider,
      conteudo: stored.buffer,
    };
  }

  try {
    return await withTransaction(async (connection) => {
      const targetUnidadeId = rules.unidade_id ?? unidade_id;
      const payload = {
        docente_id,
        laboratorio_id,
        ...fields,
        qtd_alunos: resolvedQtdAlunos,
        observacao: observacao ?? null,
        horarios: createReservationBlocks(horarios, rules, resolvedQtdAlunos, timezone),
      };
      if (turma_id != null) payload.turma_id = turma_id;
      if (targetUnidadeId !== undefined) payload.unidade_id = targetUnidadeId;
      if (timezone) payload.timezone = timezone;

      const reservation = await reservationModel.create(connection, payload);

      await notificationOutboxModel.insert(
        connection,
        reservationEvent('RESERVATION_REQUESTED', reservation.id, docente_id),
      );
      await notificacaoService.notificarReservaSolicitada(connection, {
        reservation,
        area_id: rules.area_id,
        unidade_id: targetUnidadeId,
      });

      return reservation;
    });
  } catch (error) {
    if (uploadedStorageKey) {
      await storageService.deleteFile(uploadedStorageKey).catch(() => {});
    }
    throw error;
  }
}

export async function getReservations(filters = {}) {
  return await reservationModel.findAll(filters);
}

export async function getReservationById(id, unidadeId = undefined) {
  return unidadeId !== undefined
    ? await reservationModel.findById(id, unidadeId)
    : await reservationModel.findById(id);
}

export async function getReservationByCodigo(codigo, unidadeId = undefined) {
  const normalized = typeof codigo === 'string' ? codigo.trim().toUpperCase() : '';
  if (!normalized) {
    return null;
  }
  return unidadeId !== undefined
    ? await reservationModel.findByCodigo(normalized, unidadeId)
    : await reservationModel.findByCodigo(normalized);
}

export async function approveReservation(id, user, justification = null, unidadeId = undefined) {
  if (user.perfil === 'TECNICO' && user.area_id == null) {
    const error = new Error('Técnico sem área atribuída');
    error.code = 'RESERVATION_FORBIDDEN';
    throw error;
  }
  const actorId = Number(user.id);
  return await withTransaction(async (connection) => {
    const args = [connection, id, actorId, justification];
    if (user.perfil === 'TECNICO') args.push(user.area_id);
    else if (unidadeId !== undefined) args.push(null);
    if (unidadeId !== undefined) args.push(unidadeId);
    const approved = await reservationModel.approveById(...args);

    if (approved) {
      await notificationOutboxModel.insert(
        connection,
        reservationEvent('RESERVATION_APPROVED', id, actorId),
      );
      await notificacaoService.notificarStatusReserva(connection, {
        reservationId: id,
        status: 'APROVADA',
      });
    }

    return approved;
  });
}

export async function rejectReservation(id, user, justification = null, unidadeId = undefined) {
  if (user.perfil === 'TECNICO' && user.area_id == null) {
    const error = new Error('Técnico sem área atribuída');
    error.code = 'RESERVATION_FORBIDDEN';
    throw error;
  }
  if (justification === undefined || justification === null) {
    throw invalidReservation('justificativa é obrigatória para rejeitar uma reserva');
  }
  if (typeof justification !== 'string') {
    throw invalidReservation('justificativa deve ser um texto de até 2000 caracteres');
  }
  const trimmed = justification.trim();
  if (trimmed.length === 0) {
    throw invalidReservation('justificativa é obrigatória para rejeitar uma reserva');
  }
  if (trimmed.length > 2000) {
    throw invalidReservation('justificativa deve ser um texto de até 2000 caracteres');
  }
  const actorId = Number(user.id);
  return await withTransaction(async (connection) => {
    const args = [connection, id, actorId, trimmed];
    if (user.perfil === 'TECNICO') args.push(user.area_id);
    else if (unidadeId !== undefined) args.push(null);
    if (unidadeId !== undefined) args.push(unidadeId);
    const rejected = await reservationModel.rejectById(...args);

    if (rejected) {
      await notificationOutboxModel.insert(
        connection,
        reservationEvent('RESERVATION_REJECTED', id, actorId, { justification: trimmed }),
      );
      await notificacaoService.notificarStatusReserva(connection, {
        reservationId: id,
        status: 'REJEITADA',
        justificativa: trimmed,
      });
    }

    return rejected;
  });
}

export async function cancelReservation(id, user, now = null, unidadeId = undefined) {
  if (user.perfil === 'TECNICO' && user.area_id == null) {
    const error = new Error('Técnico sem área atribuída');
    error.code = 'RESERVATION_FORBIDDEN';
    throw error;
  }
  const options = {
    usuarioId: Number(user.id),
    perfil: user.perfil,
  };
  if (user.perfil === 'TECNICO') options.areaId = user.area_id;
  if (unidadeId !== undefined) options.unidadeId = unidadeId;
  if (user.timezone) options.timezone = user.timezone;
  if (now != null) options.now = now;
  const actorId = Number(user.id);
  return await withTransaction(async (connection) => {
    const cancelled = await reservationModel.cancelById(connection, id, options);

    if (cancelled) {
      await notificationOutboxModel.insert(
        connection,
        reservationEvent('RESERVATION_CANCELLED', id, actorId),
      );
      await notificacaoService.notificarStatusReserva(connection, {
        reservationId: id,
        status: 'CANCELADA',
      });
    }

    return cancelled;
  });
}

export async function getMine(docenteId, periodo = 'proximas', now = null, options = undefined) {
  if (!['proximas', 'historico'].includes(periodo)) {
    const error = new Error('periodo deve ser proximas ou historico');
    error.code = 'INVALID_RESERVATION';
    throw error;
  }
  const timezone = options?.timezone ?? null;
  if (options !== undefined) {
    return await reservationModel.findMine(
      docenteId,
      periodo,
      now ?? nowInTimezone(timezone),
      options,
    );
  }
  return await reservationModel.findMine(docenteId, periodo, now ?? nowInTimezone(timezone));
}

export async function getPapFile(id, unidadeId = undefined) {
  const pap =
    unidadeId !== undefined
      ? await reservationModel.findPapFile(id, unidadeId)
      : await reservationModel.findPapFile(id);
  if (!pap) return null;
  if (pap.conteudo) return pap;
  if (pap.storage_key) {
    const buffer = await storageService.getFile(pap.storage_key);
    if (!buffer) return null;
    return { ...pap, conteudo: buffer };
  }
  return null;
}
