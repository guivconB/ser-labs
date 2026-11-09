/**
 * Regras puras de negócio para agendamento de laboratórios no SERLabs.
 *
 * Todas as funções são puras (sem Date.now() ou relógio do sistema).
 * O "agora" sempre entra como parâmetro para garantir testabilidade total.
 * Datas sempre como 'YYYY-MM-DD' e horas como 'HH:MM' em tempo local,
 * sem uso de toISOString() para evitar deslocamento de fuso horário.
 */

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * Converte 'HH:MM' ou 'HH:MM:SS' para minutos a partir de 00:00.
 */
export function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = /^(\d{2}):(\d{2})/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/**
 * Converte minutos a partir de 00:00 para 'HH:MM'.
 */
export function minutesToTime(totalMinutes) {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) return '00:00';
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Decompõe uma string de data 'YYYY-MM-DD' em componentes numéricos locais.
 */
export function parseDateParts(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/**
 * Normaliza o parâmetro `agora` em componentes de tempo local { year, month, day, hour, minute }.
 */
function normalizeAgora(agora) {
  if (agora instanceof Date) {
    return {
      year: agora.getFullYear(),
      month: agora.getMonth() + 1,
      day: agora.getDate(),
      hour: agora.getHours(),
      minute: agora.getMinutes(),
      dateStr: `${agora.getFullYear()}-${pad2(agora.getMonth() + 1)}-${pad2(agora.getDate())}`,
      timeStr: `${pad2(agora.getHours())}:${pad2(agora.getMinutes())}`,
      timestamp: agora.getTime(),
    };
  }

  if (typeof agora === 'string') {
    let dStr = agora;
    let tStr = '00:00';
    if (agora.includes('T') || agora.includes(' ')) {
      const parts = agora.includes('T') ? agora.split('T') : agora.split(' ');
      dStr = parts[0];
      tStr = parts[1] || '00:00';
    }
    const dParts = parseDateParts(dStr);
    const mins = timeToMinutes(tStr);
    if (dParts && mins !== null) {
      const hour = Math.floor(mins / 60);
      const minute = mins % 60;
      const dateObj = new Date(dParts.year, dParts.month - 1, dParts.day, hour, minute, 0, 0);
      return {
        year: dParts.year,
        month: dParts.month,
        day: dParts.day,
        hour,
        minute,
        dateStr: `${dParts.year}-${pad2(dParts.month)}-${pad2(dParts.day)}`,
        timeStr: `${pad2(hour)}:${pad2(minute)}`,
        timestamp: dateObj.getTime(),
      };
    }
  }

  // Fallback caso não informado
  const fallback = new Date();
  return {
    year: fallback.getFullYear(),
    month: fallback.getMonth() + 1,
    day: fallback.getDate(),
    hour: fallback.getHours(),
    minute: fallback.getMinutes(),
    dateStr: `${fallback.getFullYear()}-${pad2(fallback.getMonth() + 1)}-${pad2(fallback.getDate())}`,
    timeStr: `${pad2(fallback.getHours())}:${pad2(fallback.getMinutes())}`,
    timestamp: fallback.getTime(),
  };
}

/**
 * diaPermitido(dataISO, area, agora) → { permitido, motivo }
 *
 * Avalia se uma data ('YYYY-MM-DD' ou com horário) é elegível para reserva,
 * considerando:
 * 1. Data no passado.
 * 2. Antecedência mínima (ex.: 72 h).
 * 3. Antecedência máxima (ex.: 15 dias em Saúde; em TI, NULL = sem limite, conforme Q-W9).
 */
export function diaPermitido(dataISO, area, agora) {
  if (!dataISO || typeof dataISO !== 'string') {
    return { permitido: false, motivo: 'Data inválida' };
  }

  let datePart = dataISO.trim();
  let timePart = null;

  if (datePart.includes('T') || datePart.includes(' ')) {
    const parts = datePart.includes('T') ? datePart.split('T') : datePart.split(' ');
    datePart = parts[0];
    timePart = parts[1] || null;
  }

  const dParts = parseDateParts(datePart);
  if (!dParts) {
    return { permitido: false, motivo: 'Data inválida' };
  }

  const current = normalizeAgora(agora);

  // 1. Passado (data anterior ao dia de hoje)
  if (datePart < current.dateStr) {
    return { permitido: false, motivo: 'Não é permitido agendar em datas passadas' };
  }

  const minNoticeHours = Number(area?.antecedencia_min_horas ?? 72);
  const minNoticeMs = minNoticeHours * 60 * 60 * 1000;
  const earliestAllowedMs = current.timestamp + minNoticeMs;

  // 2. Antecedência mínima
  if (timePart) {
    const timeMins = timeToMinutes(timePart);
    if (timeMins === null) {
      return { permitido: false, motivo: 'Horário inválido' };
    }
    const targetMs = new Date(
      dParts.year,
      dParts.month - 1,
      dParts.day,
      Math.floor(timeMins / 60),
      timeMins % 60,
      0,
      0,
    ).getTime();

    if (targetMs < earliestAllowedMs) {
      return {
        permitido: false,
        motivo: `Todos os horários devem começar com pelo menos ${minNoticeHours} horas de antecedência`,
      };
    }
  } else {
    // Para seleção do dia no calendário: o dia é bloqueado se mesmo o último minuto do dia (23:59:59)
    // for anterior à antecedência mínima requerida.
    const endOfDayMs = new Date(
      dParts.year,
      dParts.month - 1,
      dParts.day,
      23,
      59,
      59,
      999,
    ).getTime();
    if (endOfDayMs < earliestAllowedMs) {
      return {
        permitido: false,
        motivo: `Todos os horários devem começar com pelo menos ${minNoticeHours} horas de antecedência`,
      };
    }
  }

  // 3. Antecedência máxima (ex.: 15 dias em Saúde; NULL = sem limite em TI, conforme Q-W9)
  const maxDays = area?.antecedencia_max_dias == null ? null : Number(area.antecedencia_max_dias);

  if (maxDays !== null && Number.isFinite(maxDays)) {
    const todayStart = new Date(current.year, current.month - 1, current.day, 0, 0, 0, 0).getTime();
    const maxDateLimit = todayStart + maxDays * 24 * 60 * 60 * 1000;
    const targetDayStart = new Date(
      dParts.year,
      dParts.month - 1,
      dParts.day,
      0,
      0,
      0,
      0,
    ).getTime();

    if (targetDayStart > maxDateLimit) {
      return {
        permitido: false,
        motivo: `Laboratórios de ${area?.nome || 'Saúde'} aceitam reservas com no máximo ${maxDays} dias de antecedência`,
      };
    }
  }

  return { permitido: true, motivo: null };
}

/**
 * gerarBlocos(inicio, fim, area) → [{ inicio, fim, hora_inicio, hora_fim }]
 *
 * Gera os blocos de aula no intervalo:
 * - Em Saúde: blocos de duracao_bloco_min (50 min) com buffer_min (5 min) entre eles.
 * - Em TI: sem bloco fixo (duracao_bloco_min = NULL), devolve o intervalo contínuo único.
 */
export function gerarBlocos(inicio, fim, area) {
  const startMins = timeToMinutes(inicio);
  const endMins = timeToMinutes(fim);

  if (startMins === null || endMins === null || endMins <= startMins) {
    return [];
  }

  const blocoMin = area?.duracao_bloco_min != null ? Number(area.duracao_bloco_min) : null;
  const bufferMin = area?.buffer_min != null ? Number(area.buffer_min) : 0;

  // TI ou sem duração de bloco fixo: bloco contínuo
  if (blocoMin === null || blocoMin <= 0) {
    return [
      {
        inicio,
        fim,
        hora_inicio: inicio,
        hora_fim: fim,
      },
    ];
  }

  const blocos = [];
  let cursor = startMins;

  while (cursor + blocoMin <= endMins) {
    const bInicio = minutesToTime(cursor);
    const bFim = minutesToTime(cursor + blocoMin);
    blocos.push({
      inicio: bInicio,
      fim: bFim,
      hora_inicio: bInicio,
      hora_fim: bFim,
    });
    cursor = cursor + blocoMin + bufferMin;
  }

  return blocos;
}

/**
 * temConflito(proposto, ocupados, bufferMin) → boolean
 *
 * Verifica se um horário proposto ({ inicio, fim }) colide com qualquer bloco ocupado,
 * respeitando o buffer técnico obrigatório (ex.: 5 minutos).
 */
export function temConflito(proposto, ocupados, bufferMin = 0) {
  if (!proposto || !Array.isArray(ocupados) || ocupados.length === 0) {
    return false;
  }

  const propStart = timeToMinutes(proposto.inicio || proposto.hora_inicio);
  const propEnd = timeToMinutes(proposto.fim || proposto.hora_fim);

  if (propStart === null || propEnd === null || propEnd <= propStart) {
    return false;
  }

  const buffer =
    typeof bufferMin === 'object' && bufferMin !== null
      ? Number(bufferMin.buffer_min ?? 0)
      : Number(bufferMin ?? 0);

  for (const oc of ocupados) {
    if (!oc) continue;

    // Se ambos tiverem data e forem dias distintos, não colidem
    if (proposto.data && oc.data && proposto.data !== oc.data) {
      continue;
    }

    const ocStart = timeToMinutes(oc.inicio || oc.hora_inicio);
    const ocEnd = timeToMinutes(oc.fim || oc.hora_fim);

    if (ocStart === null || ocEnd === null || ocEnd <= ocStart) {
      continue;
    }

    // Há conflito quando o intervalo proposto não mantém ao menos `buffer` de distância
    // do intervalo ocupado:
    // Não conflita se: propEnd + buffer <= ocStart  OU  propStart >= ocEnd + buffer
    if (propStart < ocEnd + buffer && propEnd + buffer > ocStart) {
      return true;
    }
  }

  return false;
}

/**
 * fracionar(qtdAlunos, lotacao = 35) → [{ grupo, qtd_alunos }]
 *
 * Divide turmas que ultrapassam a lotação padrão (ex.: Saúde = 35) em grupos sequenciais.
 * Ex.:
 * - 35 alunos → 1 grupo de 35
 * - 36 alunos → grupo 1: 35, grupo 2: 1
 * - 70 alunos → grupo 1: 35, grupo 2: 35
 * - 71 alunos → grupo 1: 35, grupo 2: 35, grupo 3: 1 (conforme backend Math.ceil(71/35) = 3)
 */
export function fracionar(qtdAlunos, lotacao = 35) {
  const qtd = Number(qtdAlunos);
  if (!Number.isFinite(qtd) || qtd <= 0) {
    return [];
  }

  let capacity = null;
  if (typeof lotacao === 'object' && lotacao !== null) {
    capacity = lotacao.lotacao_padrao != null ? Number(lotacao.lotacao_padrao) : null;
  } else if (lotacao !== null && lotacao !== undefined) {
    capacity = Number(lotacao);
  }

  if (capacity === null || capacity <= 0) {
    return [{ grupo: 1, qtd_alunos: qtd }];
  }

  const groupCount = Math.ceil(qtd / capacity);
  return Array.from({ length: groupCount }, (_, index) => ({
    grupo: index + 1,
    qtd_alunos: Math.min(capacity, qtd - index * capacity),
  }));
}

/**
 * validarReserva(rascunho, area, agora) → string[]
 *
 * Valida o rascunho de uma reserva contra os parâmetros dinâmicos da área,
 * retornando uma lista com todas as mensagens de erro legíveis encontradas.
 */
export function validarReserva(rascunho, area, agora) {
  const erros = [];

  if (!rascunho || typeof rascunho !== 'object') {
    erros.push('Dados da reserva não fornecidos.');
    erros.valido = false;
    return erros;
  }

  const isHealth = area?.codigo === 'SAUDE';
  const minNoticeHours = Number(area?.antecedencia_min_horas ?? 72);
  const maxDays = area?.antecedencia_max_dias == null ? null : Number(area.antecedencia_max_dias);
  const maxDates = Number(area?.max_datas_por_reserva ?? 10);

  // 1. Curso (obrigatório para todas as áreas conforme backend reservationServices.js)
  if (!rascunho.curso || typeof rascunho.curso !== 'string' || !rascunho.curso.trim()) {
    erros.push('curso é obrigatório para todas as áreas');
  }

  // 2. Disciplina (obrigatória para laboratórios de Saúde)
  if (
    isHealth &&
    (!rascunho.disciplina || typeof rascunho.disciplina !== 'string' || !rascunho.disciplina.trim())
  ) {
    erros.push('disciplina é obrigatória para laboratórios de Saúde');
  }

  // 3. Quantidade de alunos (inteiro entre 1 e 65535)
  const qtdAlunos = rascunho.qtd_alunos;
  if (!Number.isSafeInteger(qtdAlunos) || qtdAlunos < 1 || qtdAlunos > 65535) {
    erros.push('qtd_alunos deve ser um inteiro entre 1 e 65535');
  }

  // 4. PAP (obrigatório para laboratórios de Saúde)
  if (isHealth) {
    if (
      !rascunho.pap ||
      typeof rascunho.pap !== 'object' ||
      Array.isArray(rascunho.pap) ||
      !rascunho.pap.codigo ||
      typeof rascunho.pap.codigo !== 'string' ||
      !rascunho.pap.codigo.trim()
    ) {
      erros.push('Informe o codigo do PAP');
    }
  }

  // 5. Horários / Blocos
  const blocos = rascunho.blocos || rascunho.horarios || [];
  if (!Array.isArray(blocos) || blocos.length === 0) {
    erros.push('Informe ao menos um horário para a reserva');
    erros.valido = erros.length === 0;
    return erros;
  }

  const current = normalizeAgora(agora);
  const earliestAllowedMs = current.timestamp + minNoticeHours * 60 * 60 * 1000;
  const todayStart = new Date(current.year, current.month - 1, current.day, 0, 0, 0, 0).getTime();
  const maxDateLimit = maxDays !== null ? todayStart + maxDays * 24 * 60 * 60 * 1000 : null;

  const uniqueDates = new Set();
  const parsedSlots = [];

  for (const [index, horario] of blocos.entries()) {
    if (!horario || typeof horario !== 'object') {
      erros.push(`Horário ${index + 1} inválido`);
      continue;
    }

    const dStr = horario.data;
    const hInicioStr = horario.hora_inicio || horario.inicio;
    const hFimStr = horario.hora_fim || horario.fim;

    const dParts = parseDateParts(dStr);
    const startMins = timeToMinutes(hInicioStr);
    const endMins = timeToMinutes(hFimStr);

    if (!dParts || startMins === null || endMins === null || endMins <= startMins) {
      erros.push(
        `Horário ${index + 1} deve ter data, hora_inicio e hora_fim válidos, com hora_fim posterior`,
      );
      continue;
    }

    const slotStartMs = new Date(
      dParts.year,
      dParts.month - 1,
      dParts.day,
      Math.floor(startMins / 60),
      startMins % 60,
      0,
      0,
    ).getTime();

    const slotEndMs = new Date(
      dParts.year,
      dParts.month - 1,
      dParts.day,
      Math.floor(endMins / 60),
      endMins % 60,
      0,
      0,
    ).getTime();

    // Antecedência mínima (ex.: 72 h exatas é permitido; 71h59 é rejeitado)
    if (slotStartMs < earliestAllowedMs) {
      erros.push(
        `Todos os horários devem começar com pelo menos ${minNoticeHours} horas de antecedência`,
      );
    }

    // Antecedência máxima (ex.: 15º dia permitido; 16º dia rejeitado)
    const slotDayStart = new Date(dParts.year, dParts.month - 1, dParts.day, 0, 0, 0, 0).getTime();
    if (maxDateLimit !== null && slotDayStart > maxDateLimit) {
      erros.push(
        `Laboratórios de ${area?.nome || 'Saúde'} aceitam reservas com no máximo ${maxDays} dias de antecedência`,
      );
    }

    uniqueDates.add(dStr);
    parsedSlots.push({
      index,
      data: dStr,
      startMins,
      endMins,
      slotStartMs,
      slotEndMs,
    });
  }

  // Trava de bloqueio em massa: máximo de datas distintas
  if (uniqueDates.size > maxDates) {
    erros.push(`Uma reserva pode conter no máximo ${maxDates} datas distintas`);
  }

  // Sobreposição direta entre os horários solicitados na mesma data
  for (let i = 0; i < parsedSlots.length; i += 1) {
    for (let j = i + 1; j < parsedSlots.length; j += 1) {
      const a = parsedSlots[i];
      const b = parsedSlots[j];
      if (a.data === b.data) {
        if (a.startMins < b.endMins && a.endMins > b.startMins) {
          erros.push('Os horários informados na reserva não podem se sobrepor');
          break;
        }
      }
    }
  }

  erros.valido = erros.length === 0;
  return erros;
}
