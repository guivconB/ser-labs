import { parseDateParts, timeToMinutes } from '../model/regras.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Definições oficiais dos turnos acadêmicos:
 * - MANHA: 07:30 – 12:40 (310 min)
 * - TARDE: 13:00 – 17:20 (260 min)
 * - NOITE: 18:30 – 22:00 (210 min)
 */
export const TURNOS_HORARIOS = Object.freeze({
  MANHA: { inicio: '07:30', fim: '12:40', minutos: 310 },
  TARDE: { inicio: '13:00', fim: '17:20', minutos: 260 },
  NOITE: { inicio: '18:30', fim: '22:00', minutos: 210 },
});

export const STATUS_TURNO = Object.freeze({
  LIVRE: 'LIVRE',
  QUASE_OCUPADO: 'QUASE_OCUPADO',
  OCUPADO: 'OCUPADO',
});

// Grade semanal padrão coerente com MOCK_STATUS_AO_VIVO e MOCK_LABORATORIOS
// Dias da semana: 0 = Dom, 1 = Seg, 2 = Ter, 3 = Qua, 4 = Qui, 5 = Sex, 6 = Sáb
const GRADE_SEMANAL = {
  1: {
    // Informática LAB 01 (TI)
    1: [
      {
        inicio: '18:30',
        fim: '20:10',
        docente: 'Prof. Diego',
        docente_id: 2,
        disciplina: 'Banco de Dados',
        codigo: 'TEC172730402',
      },
    ],
    2: [
      {
        inicio: '18:30',
        fim: '21:00',
        docente: 'Prof. Marcos',
        docente_id: 5,
        disciplina: 'Redes de Computadores',
        codigo: 'TEC172730403',
      },
    ],
    3: [
      {
        inicio: '14:00',
        fim: '16:30',
        docente: 'Prof. Diego',
        docente_id: 2,
        disciplina: 'Programação Web',
        codigo: 'TEC172730404',
      },
      {
        inicio: '18:30',
        fim: '20:10',
        docente: 'Prof. Diego',
        docente_id: 2,
        disciplina: 'Banco de Dados',
        codigo: 'TEC172730402',
      },
    ],
    4: [
      // Tarde inteira ocupada: 13:00 - 17:20 (260 min) -> OCUPADO
      {
        inicio: '13:00',
        fim: '17:20',
        docente: 'Prof. Marcos',
        docente_id: 5,
        disciplina: 'Sistemas Operacionais',
        codigo: 'TEC172730410',
      },
      {
        inicio: '18:30',
        fim: '21:00',
        docente: 'Prof. Marcos',
        docente_id: 5,
        disciplina: 'Redes de Computadores',
        codigo: 'TEC172730403',
      },
    ],
    5: [
      {
        inicio: '18:30',
        fim: '20:10',
        docente: 'Prof. Diego',
        docente_id: 2,
        disciplina: 'Banco de Dados',
        codigo: 'TEC172730402',
      },
    ],
  },
  2: {
    // Anatomia 1 (Saúde)
    2: [
      {
        inicio: '14:00',
        fim: '16:30',
        docente: 'Prof. Roberto',
        docente_id: 6,
        disciplina: 'Anatomia Geral',
        codigo: 'ANA172730403',
      },
    ],
    4: [
      {
        inicio: '14:00',
        fim: '16:30',
        docente: 'Prof. Roberto',
        docente_id: 6,
        disciplina: 'Anatomia Geral',
        codigo: 'ANA172730403',
      },
    ],
    5: [
      // Manhã inteira ocupada: 07:30 - 12:40 (310 min) -> OCUPADO
      {
        inicio: '07:30',
        fim: '12:40',
        docente: 'Prof. Roberto',
        docente_id: 6,
        disciplina: 'Anatomia Prática Integral',
        codigo: 'ANA172730499',
      },
    ],
  },
  3: {
    // Anatomia 2 (Saúde)
    1: [
      {
        inicio: '18:30',
        fim: '19:20',
        docente: 'Profa. Marina',
        docente_id: 3,
        disciplina: 'Anatomia Humana',
        codigo: 'ANA172730401',
      },
    ],
    2: [
      // 08:00 - 09:40: 100 min de 310 min -> LIVRE (<= 50%)
      {
        inicio: '08:00',
        fim: '09:40',
        docente: 'Profa. Marina',
        docente_id: 3,
        disciplina: 'Neuroanatomia',
        codigo: 'ANA172730402',
      },
    ],
    3: [
      {
        inicio: '18:30',
        fim: '19:20',
        docente: 'Profa. Marina',
        docente_id: 3,
        disciplina: 'Anatomia Humana',
        codigo: 'ANA172730401',
      },
    ],
  },
  4: {
    // Enfermagem 1 (Saúde)
    1: [
      {
        inicio: '08:30',
        fim: '11:00',
        docente: 'Profa. Carla',
        docente_id: 7,
        disciplina: 'Práticas de Enfermagem',
        codigo: 'ENF172730401',
      },
    ],
    5: [
      {
        inicio: '08:30',
        fim: '11:00',
        docente: 'Profa. Carla',
        docente_id: 7,
        disciplina: 'Práticas de Enfermagem',
        codigo: 'ENF172730401',
      },
    ],
  },
  5: {
    // Microbiologia e Parasitologia (Saúde)
    2: [
      {
        inicio: '13:30',
        fim: '16:00',
        docente: 'Prof. Renato',
        docente_id: 8,
        disciplina: 'Parasitologia Clínica',
        codigo: 'MIC172730401',
      },
    ],
    5: [
      {
        inicio: '13:30',
        fim: '16:00',
        docente: 'Prof. Renato',
        docente_id: 8,
        disciplina: 'Parasitologia Clínica',
        codigo: 'MIC172730401',
      },
    ],
  },
  6: {
    // Farmacotécnica, Farmacognosia e Bromatologia (Saúde)
    1: [
      {
        inicio: '14:30',
        fim: '15:20',
        docente: 'Prof. Diego',
        docente_id: 2,
        disciplina: 'Farmacotécnica',
        codigo: 'FFB172730402',
      },
      {
        inicio: '18:30',
        fim: '20:10',
        docente: 'Prof. Diego',
        docente_id: 2,
        disciplina: 'Farmacotécnica',
        codigo: 'FFB172730403',
      },
    ],
    3: [
      {
        inicio: '08:00',
        fim: '09:40',
        docente: 'Profa. Juliana',
        docente_id: 4,
        disciplina: 'Bromatologia',
        codigo: 'FFB172730405',
      },
    ],
    4: [
      {
        inicio: '18:30',
        fim: '20:10',
        docente: 'Prof. Diego',
        docente_id: 2,
        disciplina: 'Farmacologia',
        codigo: 'FFB172730406',
      },
    ],
  },
  7: {
    // Habilidades para Odontologia (Saúde)
    3: [
      {
        inicio: '18:30',
        fim: '20:10',
        docente: 'Profa. Fernanda',
        docente_id: 9,
        disciplina: 'Habilidades Pré-Clínicas',
        codigo: 'ODO172730401',
      },
    ],
  },
};

/**
 * Função pura que classifica o estado de disponibilidade de um turno com base nas regras da PO:
 * - LIVRE (verde): menos de 50% dos minutos ocupados e há espaço para novos blocos.
 * - QUASE_OCUPADO (amarelo): MAIS de 50% dos minutos ocupados, mas ainda cabe ao menos um bloco de aula (50 min + 5 min buffer).
 * - OCUPADO (vermelho): não cabe mais nenhum bloco livre no turno (considerando o buffer técnico de 5 min).
 *
 * @param {Array<{ inicio?: string, fim?: string, hora_inicio?: string, hora_fim?: string }>} ocupados
 * @param {string|{ inicio: string, fim: string }} turno - 'MANHA' | 'TARDE' | 'NOITE' ou objeto com limites
 * @param {{ duracaoBloco?: number, buffer?: number }} [opcoes]
 * @returns {'LIVRE' | 'QUASE_OCUPADO' | 'OCUPADO'}
 */
export function classificarTurno(ocupados, turno, { duracaoBloco = 50, buffer = 5 } = {}) {
  let tInicioStr = '00:00';
  let tFimStr = '23:59';

  if (typeof turno === 'string') {
    const chave = turno.toUpperCase();
    const def = TURNOS_HORARIOS[chave];
    if (def) {
      tInicioStr = def.inicio;
      tFimStr = def.fim;
    }
  } else if (turno && typeof turno === 'object') {
    tInicioStr = turno.inicio || turno.hora_inicio || '00:00';
    tFimStr = turno.fim || turno.hora_fim || '23:59';
  }

  const tStart = timeToMinutes(tInicioStr);
  const tEnd = timeToMinutes(tFimStr);
  const duracaoTurno = tEnd - tStart;

  if (!Array.isArray(ocupados) || ocupados.length === 0 || duracaoTurno <= 0) {
    return STATUS_TURNO.LIVRE;
  }

  const intervalos = [];

  for (const oc of ocupados) {
    if (!oc) continue;
    const ocStart = timeToMinutes(oc.inicio || oc.hora_inicio);
    const ocEnd = timeToMinutes(oc.fim || oc.hora_fim);
    if (ocStart === null || ocEnd === null || ocEnd <= ocStart) continue;

    const clipStart = Math.max(ocStart, tStart);
    const clipEnd = Math.min(ocEnd, tEnd);

    if (clipEnd > clipStart) {
      intervalos.push([clipStart, clipEnd]);
    }
  }

  if (intervalos.length === 0) {
    return STATUS_TURNO.LIVRE;
  }

  intervalos.sort((a, b) => a[0] - b[0]);

  const mesclados = [intervalos[0]];
  for (let i = 1; i < intervalos.length; i += 1) {
    const ultimo = mesclados[mesclados.length - 1];
    const atual = intervalos[i];
    if (atual[0] <= ultimo[1]) {
      ultimo[1] = Math.max(ultimo[1], atual[1]);
    } else {
      mesclados.push(atual);
    }
  }

  let minutosOcupados = 0;
  for (const [start, end] of mesclados) {
    minutosOcupados += end - start;
  }

  // Verifica se ainda cabe algum bloco livre de `duracaoBloco` respeitando `buffer`
  let cabeBloco = false;

  // 1. Gap antes do primeiro bloco
  const primeiro = mesclados[0];
  if (primeiro[0] > tStart && tStart + duracaoBloco + buffer <= primeiro[0]) {
    cabeBloco = true;
  }

  // 2. Gaps intermediários entre blocos
  if (!cabeBloco) {
    for (let i = 0; i < mesclados.length - 1; i += 1) {
      const fimAtual = mesclados[i][1];
      const inicioProx = mesclados[i + 1][0];
      if (fimAtual + buffer + duracaoBloco + buffer <= inicioProx) {
        cabeBloco = true;
        break;
      }
    }
  }

  // 3. Gap após o último bloco
  if (!cabeBloco) {
    const ultimo = mesclados[mesclados.length - 1];
    if (ultimo[1] < tEnd && ultimo[1] + buffer + duracaoBloco <= tEnd) {
      cabeBloco = true;
    }
  }

  if (!cabeBloco) {
    return STATUS_TURNO.OCUPADO;
  }

  if (minutosOcupados / duracaoTurno > 0.5) {
    return STATUS_TURNO.QUASE_OCUPADO;
  }

  return STATUS_TURNO.LIVRE;
}

/**
 * Gera os blocos ocupados de um laboratório em uma data específica.
 * Completamente determinístico (baseado no dia da semana da data).
 * Retorna no formato exato estipulado no contrato do plano:
 * [{ id, reserva_id, data, hora_inicio, hora_fim, grupo, docente_id, docente_nome, disciplina }]
 */
export function buildMockDisponibilidadeDia(laboratorioId, dataISO) {
  const labId = Number(laboratorioId);
  const dParts = parseDateParts(dataISO);
  if (!dParts) return [];

  // Fuso local sem deslocamento
  const localDate = new Date(dParts.year, dParts.month - 1, dParts.day);
  const dayOfWeek = localDate.getDay();

  // Finais de semana sem agendamento regular
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return [];
  }

  const labSchedule = GRADE_SEMANAL[labId];
  const daySlots = labSchedule?.[dayOfWeek] ?? [];

  return daySlots.map((slot, index) => ({
    id: labId * 1000 + dParts.day * 10 + (index + 1),
    reserva_id: 100 + labId * 10 + index,
    // ⚠️ Campo extra mantido para compatibilidade com telas/testes legados
    codigo: slot.codigo,
    data: dataISO,
    hora_inicio: slot.inicio,
    hora_fim: slot.fim,
    grupo: 1,
    docente_id: slot.docente_id,
    docente_nome: slot.docente,
    disciplina: slot.disciplina,
  }));
}

/**
 * Gera a disponibilidade mensal de um laboratório no formato das esferas do calendário:
 * Por dia: { data, turnos: { MANHA, TARDE, NOITE } }
 * com valores em 'LIVRE' | 'QUASE_OCUPADO' | 'OCUPADO'.
 */
export function buildMockDisponibilidadeMes(laboratorioId, anoMes) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(anoMes).trim());
  if (!match) return [];

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return [];

  // Dias no mês selecionado (suporta 28, 29 bissexto, 30 e 31 dias)
  const daysInMonth = new Date(year, month, 0).getDate();
  const dias = [];

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dataISO = `${year}-${pad2(month)}-${pad2(d)}`;
    const blocosDoDia = buildMockDisponibilidadeDia(laboratorioId, dataISO);

    dias.push({
      data: dataISO,
      turnos: {
        MANHA: classificarTurno(blocosDoDia, 'MANHA'),
        TARDE: classificarTurno(blocosDoDia, 'TARDE'),
        NOITE: classificarTurno(blocosDoDia, 'NOITE'),
      },
    });
  }

  return dias;
}
