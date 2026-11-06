import { isoDateFromToday } from '@/shared/lib/date.js';

// Dados de exemplo: uma reserva (tabela "reservas") já juntada com o bloco de data e horário
// ("reserva_blocos"), o laboratório e o PAP. As datas são relativas a hoje para que
// "Hoje", "Amanhã" e o histórico façam sentido em qualquer dia.
// status: PENDENTE | APROVADA | REJEITADA | CANCELADA
function reserva(overrides) {
  return {
    docente_id: 2,
    docente_nome: 'Prof. Diego',
    status: 'APROVADA',
    curso: 'Ciências da Computação',
    disciplina: 'Banco de Dados',
    periodo_turma: '6º A',
    qtd_alunos: 30,
    pap_codigo: null,
    observacao: null,
    ...overrides,
  };
}

const FARMACIA = {
  id: 6,
  nome: 'Farmacotécnica, Farmacognosia e Bromatologia',
  area_codigo: 'SAUDE',
};
const ANATOMIA_2 = { id: 3, nome: 'Anatomia 2', area_codigo: 'SAUDE' };
const LAB_01 = { id: 1, nome: 'Informática LAB 01', area_codigo: 'TI' };

export function buildMockReservas() {
  return [
    // Próximas
    reserva({
      id: 101,
      codigo: 'FFB172730402',
      laboratorio: FARMACIA,
      data: isoDateFromToday(0),
      hora_inicio: '14:30',
      hora_fim: '15:20',
      pap_codigo: '00000',
    }),
    reserva({
      id: 102,
      codigo: 'FFB172730403',
      laboratorio: FARMACIA,
      data: isoDateFromToday(0),
      hora_inicio: '18:30',
      hora_fim: '20:10',
      pap_codigo: '00000',
    }),
    reserva({
      id: 103,
      codigo: 'TEC172730402',
      laboratorio: LAB_01,
      data: isoDateFromToday(1),
      hora_inicio: '18:30',
      hora_fim: '20:10',
    }),
    reserva({
      id: 104,
      codigo: 'ANA172730402',
      laboratorio: ANATOMIA_2,
      data: isoDateFromToday(5),
      hora_inicio: '18:30',
      hora_fim: '20:10',
      pap_codigo: '00012',
      status: 'PENDENTE',
    }),

    // Histórico
    reserva({
      id: 90,
      codigo: 'FFB172730390',
      laboratorio: FARMACIA,
      data: isoDateFromToday(-1),
      hora_inicio: '18:30',
      hora_fim: '20:10',
      pap_codigo: '00000',
    }),
    reserva({
      id: 89,
      codigo: 'FFB172730389',
      laboratorio: FARMACIA,
      data: isoDateFromToday(-7),
      hora_inicio: '18:30',
      hora_fim: '20:10',
      pap_codigo: '00000',
    }),
    reserva({
      id: 88,
      codigo: 'TEC172730388',
      laboratorio: LAB_01,
      data: isoDateFromToday(-9),
      hora_inicio: '18:30',
      hora_fim: '20:10',
    }),
    reserva({
      id: 87,
      codigo: 'ANA172730387',
      laboratorio: ANATOMIA_2,
      data: isoDateFromToday(-12),
      hora_inicio: '18:30',
      hora_fim: '20:10',
      pap_codigo: '00012',
      status: 'REJEITADA',
    }),
    reserva({
      id: 86,
      codigo: 'FFB172730386',
      laboratorio: FARMACIA,
      data: isoDateFromToday(-14),
      hora_inicio: '18:30',
      hora_fim: '20:10',
      pap_codigo: '00000',
      status: 'CANCELADA',
    }),

    // De outros docentes, aguardando aprovação (aparecem para Técnico e Coordenação)
    reserva({
      id: 120,
      docente_id: 4,
      docente_nome: 'Profa. Marina',
      codigo: 'ANA172730420',
      laboratorio: ANATOMIA_2,
      data: isoDateFromToday(4),
      hora_inicio: '13:00',
      hora_fim: '13:50',
      curso: 'Enfermagem',
      disciplina: 'Anatomia Humana',
      periodo_turma: '2º B',
      qtd_alunos: 60,
      pap_codigo: '00031',
      status: 'PENDENTE',
    }),
    reserva({
      id: 121,
      docente_id: 5,
      docente_nome: 'Prof. Rafael',
      codigo: 'TEC172730421',
      laboratorio: LAB_01,
      data: isoDateFromToday(6),
      hora_inicio: '07:30',
      hora_fim: '09:10',
      curso: 'Sistemas de Informação',
      disciplina: 'Algoritmos',
      periodo_turma: '1º A',
      qtd_alunos: 40,
      status: 'PENDENTE',
    }),
  ];
}
