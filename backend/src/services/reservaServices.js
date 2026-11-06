import * as areaModel from '../models/areaModel.js';
import * as laboratorioModel from '../models/laboratorioModel.js';
import * as reservaModel from '../models/reservaModel.js';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = { curso: 120, disciplina: 120, pap_codigo: 30 };

export function isValidId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function cleanText(value, max, label, required = false) {
  const text = value == null ? '' : String(value).trim();
  if (required && !text) return { error: `${label} é obrigatório` };
  if (text.length > max) return { error: `${label} deve ter no máximo ${max} caracteres` };
  return { value: text || null };
}

function minutes(time) {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
}

function timeString(value) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}:00`;
}

function validCalendarDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateDates(dates, rules, startTime) {
  if (!Array.isArray(dates) || dates.length === 0) return { error: 'Informe ao menos uma data' };
  if (dates.length > rules.max_datas_por_reserva) {
    return { error: `Uma solicitação pode incluir no máximo ${rules.max_datas_por_reserva} datas` };
  }
  if (new Set(dates).size !== dates.length) return { error: 'As datas não podem se repetir' };

  const now = Date.now();
  const minimum = now + Number(rules.antecedencia_min_horas) * 60 * 60 * 1000;
  const maximum =
    rules.antecedencia_max_dias == null
      ? null
      : now + Number(rules.antecedencia_max_dias) * 24 * 60 * 60 * 1000;

  for (const date of dates) {
    if (!validCalendarDate(date)) return { error: 'Uma das datas informadas é inválida' };
    const start = new Date(`${date}T${startTime}:00`).getTime();
    if (start < minimum)
      return {
        error: `A reserva exige antecedência mínima de ${rules.antecedencia_min_horas} horas`,
      };
    if (maximum !== null && start > maximum) {
      return {
        error: `Esta área permite reservas com até ${rules.antecedencia_max_dias} dias de antecedência`,
      };
    }
  }

  return {};
}

export async function validateReservation(body, docenteId) {
  if (!isValidId(body?.laboratorio_id)) return { error: 'laboratorio_id inválido' };
  const laboratorio = await laboratorioModel.findById(body.laboratorio_id);
  if (!laboratorio || !laboratorio.ativo)
    return { error: 'Laboratório não encontrado ou inativo', status: 404 };

  const areas = await areaModel.findAll();
  const area = areas.find((item) => Number(item.id) === Number(laboratorio.area_id));
  if (!area) return { error: 'Área do laboratório não encontrada', status: 400 };

  if (typeof body.hora_inicio !== 'string' || !TIME_PATTERN.test(body.hora_inicio)) {
    return { error: 'hora_inicio deve usar o formato HH:MM' };
  }
  if (typeof body.hora_fim !== 'string' || !TIME_PATTERN.test(body.hora_fim)) {
    return { error: 'hora_fim deve usar o formato HH:MM' };
  }

  const startMinutes = minutes(body.hora_inicio);
  const endMinutes = minutes(body.hora_fim);
  if (endMinutes <= startMinutes)
    return { error: 'hora_fim deve ser posterior a hora_inicio no mesmo dia' };

  const dates = body.datas ?? (body.data ? [body.data] : null);
  const dateValidation = validateDates(dates, area, body.hora_inicio);
  if (dateValidation.error) return dateValidation;

  let students = null;
  let groups = [{ start: startMinutes, end: endMinutes, students: null }];
  if (area.codigo === 'SAUDE') {
    const count = Number(body.qtd_alunos);
    if (!Number.isInteger(count) || count < 1)
      return { error: 'qtd_alunos deve ser um inteiro positivo para Saúde' };
    if (count > 65535) return { error: 'qtd_alunos excede o limite suportado pelo sistema' };
    students = count;
    const discipline = cleanText(body.disciplina, MAX_TEXT.disciplina, 'disciplina', true);
    const course = cleanText(body.curso, MAX_TEXT.curso, 'curso', true);
    const pap = cleanText(body.pap_codigo, MAX_TEXT.pap_codigo, 'pap_codigo', true);
    if (discipline.error || course.error || pap.error)
      return { error: discipline.error || course.error || pap.error };

    const groupCapacity = Math.min(Number(area.lotacao_padrao), Number(laboratorio.capacidade));
    const groupCount = Math.ceil(count / groupCapacity);
    const expectedDuration =
      groupCount * Number(area.duracao_bloco_min) + (groupCount - 1) * Number(area.buffer_min);
    if (endMinutes - startMinutes !== expectedDuration) {
      return {
        error: `Para ${groupCount} grupo(s), informe ${expectedDuration} minutos incluindo o intervalo técnico`,
      };
    }
    groups = [];
    let cursor = startMinutes;
    let remaining = count;
    for (let index = 0; index < groupCount; index += 1) {
      const groupStudents = Math.min(groupCapacity, remaining);
      groups.push({
        start: cursor,
        end: cursor + Number(area.duracao_bloco_min),
        students: groupStudents,
      });
      cursor += Number(area.duracao_bloco_min) + Number(area.buffer_min);
      remaining -= groupStudents;
    }
    body = { ...body, curso: course.value, disciplina: discipline.value, pap_codigo: pap.value };
  } else {
    const course = cleanText(body.curso, MAX_TEXT.curso, 'curso');
    const discipline = cleanText(body.disciplina, MAX_TEXT.disciplina, 'disciplina');
    if (course.error || discipline.error) return { error: course.error || discipline.error };
    body = { ...body, curso: course.value, disciplina: discipline.value };
  }

  const observation = cleanText(body.observacao, 2000, 'observacao');
  if (observation.error) return { error: observation.error };

  return {
    data: {
      docente_id: docenteId,
      laboratorio_id: laboratorio.id,
      curso: body.curso ?? null,
      disciplina: body.disciplina ?? null,
      qtd_alunos: students,
      observacao: observation.value,
      pap_codigo: body.pap_codigo ?? null,
      blocos: dates.flatMap((date) =>
        groups.map((group, index) => ({
          data: date,
          hora_inicio: timeString(group.start),
          hora_fim: timeString(group.end),
          grupo: index + 1,
          qtd_alunos: group.students,
          buffer_min: Number(area.buffer_min),
        })),
      ),
    },
  };
}

export async function createReservation(data) {
  return reservaModel.create(data);
}

export async function getTeacherReservations(id, periodo) {
  return groupBlocks(await reservaModel.findForTeacher(id, periodo));
}

export async function getPendingReservations() {
  return groupBlocks(await reservaModel.findPending());
}

function groupBlocks(rows) {
  const reservations = new Map();
  for (const row of rows) {
    let reservation = reservations.get(row.id);
    if (!reservation) {
      reservation = { ...row, blocos: [] };
      delete reservation.bloco_id;
      delete reservation.data;
      delete reservation.hora_inicio;
      delete reservation.hora_fim;
      delete reservation.grupo;
      reservations.set(row.id, reservation);
    }
    reservation.blocos.push({
      id: row.bloco_id,
      data: row.data,
      hora_inicio: row.hora_inicio,
      hora_fim: row.hora_fim,
      grupo: row.grupo,
    });
  }
  return [...reservations.values()];
}

export async function getLiveStatus() {
  return reservaModel.findLive();
}

export async function decideReservation(id, avaliadorId, decisao, justificativa) {
  return reservaModel.decide(id, avaliadorId, decisao, justificativa);
}

export async function getOccupancyReport() {
  return reservaModel.findOccupancyReport();
}

export async function getOccurrences() {
  return reservaModel.findOccurrences();
}
