import { parseDateParts, timeToMinutes } from '../model/regras.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Definições oficiais dos turnos acadêmicos:
 * - MANHA: 07:30 – 12:40
 * - TARDE: 13:00 – 17:20
 * - NOITE: 18:30 – 22:00
 */
export const TURNOS_HORARIOS = {
  MANHA: { inicio: '07:30', fim: '12:40' },
  TARDE: { inicio: '13:00', fim: '17:20' },
  NOITE: { inicio: '18:30', fim: '22:00' },
};

export const STATUS_TURNO = {
  LIVRE: 'LIVRE',
  QUASE: 'QUASE',
  CHEIO: 'CHEIO',
};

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
 * Calcula a classificação do turno com base nos minutos ocupados.
 * - 0 min: LIVRE
 * - > 0 e <= 100 min: QUASE (quase ocupado)
 * - > 100 min: CHEIO (ocupado)
 */
function classificarTurno(minutosOcupados) {
  if (minutosOcupados <= 0) return STATUS_TURNO.LIVRE;
  if (minutosOcupados <= 100) return STATUS_TURNO.QUASE;
  return STATUS_TURNO.CHEIO;
}

/**
 * Gera os blocos ocupados de um laboratório em uma data específica.
 * Completamente determinístico (baseado no dia da semana da data e dados do laboratório).
 */
export function buildMockDisponibilidadeDia(laboratorioId, dataISO) {
  const labId = Number(laboratorioId);
  const dParts = parseDateParts(dataISO);
  if (!dParts) return [];

  // Cria objeto Date no fuso local sem deslocamento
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
    codigo: slot.codigo,
    data: dataISO,
    inicio: slot.inicio,
    fim: slot.fim,
    hora_inicio: slot.inicio,
    hora_fim: slot.fim,
    grupo: 1,
    docente: slot.docente,
    docente_nome: slot.docente,
    docente_id: slot.docente_id,
    disciplina: slot.disciplina,
  }));
}

/**
 * Gera a disponibilidade mensal de um laboratório no formato das esferas do calendário:
 * Por dia: { data, turnos: { MANHA, TARDE, NOITE, manha, tarde, noite } }
 * em LIVRE | QUASE | CHEIO.
 */
export function buildMockDisponibilidadeMes(laboratorioId, anoMes) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(anoMes).trim());
  if (!match) return [];

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return [];

  // Dias no mês selecionado
  const daysInMonth = new Date(year, month, 0).getDate();
  const dias = [];

  const turnosLimites = {
    MANHA: {
      inicio: timeToMinutes(TURNOS_HORARIOS.MANHA.inicio),
      fim: timeToMinutes(TURNOS_HORARIOS.MANHA.fim),
    },
    TARDE: {
      inicio: timeToMinutes(TURNOS_HORARIOS.TARDE.inicio),
      fim: timeToMinutes(TURNOS_HORARIOS.TARDE.fim),
    },
    NOITE: {
      inicio: timeToMinutes(TURNOS_HORARIOS.NOITE.inicio),
      fim: timeToMinutes(TURNOS_HORARIOS.NOITE.fim),
    },
  };

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dataISO = `${year}-${pad2(month)}-${pad2(d)}`;
    const blocosDoDia = buildMockDisponibilidadeDia(laboratorioId, dataISO);

    const minutosPorTurno = {
      MANHA: 0,
      TARDE: 0,
      NOITE: 0,
    };

    for (const bloco of blocosDoDia) {
      const bStart = timeToMinutes(bloco.inicio);
      const bEnd = timeToMinutes(bloco.fim);
      if (bStart === null || bEnd === null || bEnd <= bStart) continue;

      for (const [turnoNome, limites] of Object.entries(turnosLimites)) {
        // Interseção entre o bloco e o intervalo do turno
        const interInicio = Math.max(bStart, limites.inicio);
        const interFim = Math.min(bEnd, limites.fim);
        if (interFim > interInicio) {
          minutosPorTurno[turnoNome] += interFim - interInicio;
        }
      }
    }

    const stManha = classificarTurno(minutosPorTurno.MANHA);
    const stTarde = classificarTurno(minutosPorTurno.TARDE);
    const stNoite = classificarTurno(minutosPorTurno.NOITE);

    dias.push({
      data: dataISO,
      turnos: {
        MANHA: stManha,
        TARDE: stTarde,
        NOITE: stNoite,
        manha: stManha,
        tarde: stTarde,
        noite: stNoite,
      },
    });
  }

  return dias;
}
