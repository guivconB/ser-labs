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

let reservasCriadasEmMemoria = [];
let statusOverrides = new Map();
let situacaoAulaOverrides = new Map();
let feedbackStore = new Map();
let sequenciaCodigo = 42;
let ultimoIdGerado = 0;

export function resetMockReservas() {
  reservasCriadasEmMemoria = [];
  statusOverrides = new Map();
  situacaoAulaOverrides = new Map();
  feedbackStore = new Map();
  sequenciaCodigo = 42;
  ultimoIdGerado = 0;
}

export function atualizarStatusReservaMock(id, novoStatus, justificativa = null) {
  statusOverrides.set(Number(id), { status: novoStatus, justificativa });
}

export function iniciarAulaMock(id) {
  const agora = new Date().toISOString();
  situacaoAulaOverrides.set(Number(id), {
    situacao_aula: 'EM_ANDAMENTO',
    iniciado_em: agora,
  });
  return {
    id: Number(id),
    bloco_id: Number(id),
    reserva_id: Number(id),
    situacao_aula: 'EM_ANDAMENTO',
    iniciado_em: agora,
  };
}

export function finalizarAulaMock(id) {
  const atual = situacaoAulaOverrides.get(Number(id)) || {};
  const agora = new Date().toISOString();
  situacaoAulaOverrides.set(Number(id), {
    ...atual,
    situacao_aula: 'FINALIZADA',
    finalizado_em: agora,
    encerrado_em: agora,
  });
  return {
    id: Number(id),
    bloco_id: Number(id),
    reserva_id: Number(id),
    situacao_aula: 'FINALIZADA',
    finalizado_em: agora,
    encerrado_em: agora,
  };
}

export function enviarFeedbackMock(id, { nota, comentario }) {
  const agora = new Date().toISOString();
  const feedback = { nota: Number(nota), comentario: comentario || null, criado_em: agora };
  feedbackStore.set(Number(id), feedback);
  return {
    id: Number(id),
    reserva_bloco_id: Number(id),
    ...feedback,
  };
}

export function registrarReservaMock({
  docente_id = 2,
  docente_nome = 'Prof. Diego',
  laboratorio,
  area_codigo,
  turma,
  observacao = null,
  pap_codigo = null,
  horarios = [],
}) {
  const agoraMs = Date.now();
  const id = agoraMs > ultimoIdGerado ? agoraMs : ultimoIdGerado + 1;
  ultimoIdGerado = id;

  const codigoArea = area_codigo || laboratorio?.area_codigo || 'SAUDE';
  const prefixo = codigoArea === 'TI' ? 'TI' : 'SAU';
  const codigo = `${prefixo}-2026-${String(sequenciaCodigo).padStart(5, '0')}`;
  sequenciaCodigo += 1;

  const primeiroHorario = horarios[0] || {};
  const ultimoHorario = horarios[horarios.length - 1] || primeiroHorario;

  const periodoTurma = turma?.periodo
    ? `${turma.periodo}${turma.codigo ? ` (${turma.codigo})` : ''}`
    : turma?.codigo || '1º A';

  const novaReserva = reserva({
    id,
    codigo,
    docente_id,
    docente_nome,
    status: 'PENDENTE',
    curso: turma?.curso || 'Não informado',
    disciplina: turma?.disciplina || 'Não informado',
    periodo_turma: periodoTurma,
    qtd_alunos: Number(turma?.qtd_alunos ?? primeiroHorario.qtd_alunos ?? 35),
    pap_codigo: pap_codigo || null,
    observacao: observacao || null,
    laboratorio: {
      id: laboratorio.id,
      nome: laboratorio.nome,
      area_codigo: codigoArea,
    },
    data: primeiroHorario.data,
    hora_inicio: primeiroHorario.hora_inicio,
    hora_fim: ultimoHorario.hora_fim,
    horarios: horarios.map((h) => ({ ...h })),
  });

  reservasCriadasEmMemoria.push(novaReserva);

  return {
    id,
    codigo,
    status: 'PENDENTE',
  };
}

function buildBaseMockReservas() {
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

export function buildMockReservas() {
  const todas = [...buildBaseMockReservas(), ...reservasCriadasEmMemoria];
  return todas.map((r) => {
    const id = Number(r.id);
    const override = statusOverrides.get(id);
    const aulaOverride = situacaoAulaOverrides.get(id);
    const feedback = feedbackStore.get(id) ?? null;

    const item = {
      ...r,
      bloco_id: r.bloco_id ?? id,
      situacao_aula: 'NAO_INICIADA',
      iniciado_em: null,
      encerrado_em: null,
      feedback,
    };

    if (override) {
      item.status = override.status;
      item.justificativa = override.justificativa;
    }

    if (aulaOverride) {
      item.situacao_aula = aulaOverride.situacao_aula;
      item.iniciado_em = aulaOverride.iniciado_em;
      item.finalizado_em = aulaOverride.finalizado_em;
      item.encerrado_em = aulaOverride.encerrado_em || aulaOverride.finalizado_em;
    }

    return item;
  });
}
