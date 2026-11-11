import { MOCK_AREAS } from '@/entities/area/api/areas.mock.js';
import { MOCK_LABORATORIOS } from '@/entities/laboratorio';
import { MOCK_TURMAS } from '@/entities/turma/api/turmas.mock.js';
import { mockError, mockResponse, post } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { getUser } from '@/shared/lib';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { validarReserva } from '../model/regras.js';
import { buildMockDisponibilidadeDia } from './disponibilidade.mock.js';
import { buildMockReservas, registrarReservaMock, resetMockReservas } from './reservas.mock.js';

export { resetMockReservas };

const porDataHora = (a, b) =>
  `${a.data} ${a.hora_inicio}`.localeCompare(`${b.data} ${b.hora_inicio}`);

function normalizarPapParaValidacao(pap) {
  if (!pap) return null;
  if (typeof pap === 'object' && 'arquivo' in pap) {
    return pap;
  }
  return { arquivo: pap };
}

function coletarOcupadosDoDia(laboratorioId, dataISO) {
  if (!laboratorioId || !dataISO) return [];
  const daGrade = buildMockDisponibilidadeDia(laboratorioId, dataISO);
  const dasReservas = buildMockReservas()
    .filter(
      (r) =>
        r.laboratorio?.id === Number(laboratorioId) &&
        r.data === dataISO &&
        r.status !== 'CANCELADA' &&
        r.status !== 'REJEITADA',
    )
    .flatMap((r) =>
      Array.isArray(r.horarios) && r.horarios.length > 0
        ? r.horarios.filter((h) => !h.data || h.data === dataISO)
        : [
            {
              data: r.data,
              hora_inicio: r.hora_inicio,
              hora_fim: r.hora_fim,
            },
          ],
    );

  return [...daGrade, ...dasReservas];
}

// GET /api/reservas?docente=me&periodo=proximas  (ainda não existe no backend)
export function getMinhasReservas(docenteId) {
  const hoje = isoDateFromToday(0);
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.docente_id === docenteId && r.data >= hoje && r.status !== 'CANCELADA')
      .sort(porDataHora),
  );
}

// GET /api/reservas?docente=me&periodo=historico  (ainda não existe no backend)
export function getHistorico(docenteId) {
  const hoje = isoDateFromToday(0);
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.docente_id === docenteId && r.data < hoje)
      .sort((a, b) => porDataHora(b, a)),
  );
}

// GET /api/reservas?status=PENDENTE  (ainda não existe no backend; Técnico e Coordenação)
export function getReservasPendentes() {
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.status === 'PENDENTE')
      .sort(porDataHora),
  );
}

function deveUsarMocks(opcoes = {}) {
  if (typeof opcoes?.useMocks === 'boolean') {
    return opcoes.useMocks;
  }
  return Boolean(env.useMocks);
}

// POST /api/reservations
export async function criarReserva(dadosReserva, opcoes = {}) {
  if (!dadosReserva || typeof dadosReserva !== 'object') {
    return mockError('Dados da reserva não fornecidos', 400);
  }

  const horarios = Array.isArray(dadosReserva.horarios)
    ? dadosReserva.horarios
    : Array.isArray(dadosReserva.grupos)
      ? dadosReserva.grupos
      : [];

  if (!deveUsarMocks(opcoes)) {
    const turmaRef =
      dadosReserva.turma || MOCK_TURMAS.find((t) => t.id === Number(dadosReserva.turma_id)) || null;

    const curso = turmaRef?.curso || dadosReserva.curso || null;
    const disciplina = turmaRef?.disciplina || dadosReserva.disciplina || null;
    const qtdAlunos = turmaRef?.qtd_alunos ?? dadosReserva.qtd_alunos ?? null;

    const labId = dadosReserva.laboratorio_id ?? dadosReserva.laboratorio?.id;
    const labRef =
      dadosReserva.laboratorio ||
      (labId != null ? MOCK_LABORATORIOS.find((l) => l.id === Number(labId)) : null) ||
      null;
    const areaRef =
      dadosReserva.area ||
      (labRef
        ? MOCK_AREAS.find((a) => a.id === labRef.area_id || a.codigo === labRef.area_codigo)
        : null) ||
      null;

    const nomeArquivoPap =
      dadosReserva.pap instanceof File
        ? dadosReserva.pap.name
        : dadosReserva.pap?.arquivo instanceof File
          ? dadosReserva.pap.arquivo.name
          : dadosReserva.pap?.name || null;

    const codigoBase = dadosReserva.pap_codigo || nomeArquivoPap?.replace(/\.[^/.]+$/, '') || 'PAP';
    const codigoFormatado = String(codigoBase).trim().slice(0, 30);

    const papPayload =
      dadosReserva.pap_codigo || nomeArquivoPap
        ? {
            codigo: codigoFormatado,
            ...(nomeArquivoPap ? { nome_arquivo: nomeArquivoPap } : {}),
          }
        : null;

    const ehSaude =
      areaRef?.codigo === 'SAUDE' ||
      dadosReserva.area_codigo === 'SAUDE' ||
      labRef?.area_codigo === 'SAUDE';
    const lotacaoPadrao = areaRef?.lotacao_padrao ?? 35;
    const precisaFracionarNoBackend = ehSaude && qtdAlunos && qtdAlunos > lotacaoPadrao;

    // Se a turma é fracionada em Saúde, o backend (createReservationBlocks) calcula os
    // blocos/grupos sequenciais com o buffer a partir do primeiro horário base.
    const horariosBase =
      precisaFracionarNoBackend && horarios.length > 1 ? [horarios[0]] : horarios;

    const payload = {
      laboratorio_id: labId,
      curso,
      disciplina,
      qtd_alunos: qtdAlunos,
      observacao: dadosReserva.observacao || null,
      pap: papPayload,
      horarios: horariosBase.map((h) => ({
        data: h.data ?? dadosReserva.data,
        hora_inicio: h.hora_inicio,
        hora_fim: h.hora_fim,
      })),
    };
    const response = await post('/api/reservations', payload);
    return response?.data ?? response;
  }

  const labId = dadosReserva.laboratorio_id ?? dadosReserva.laboratorio?.id;
  const laboratorio =
    dadosReserva.laboratorio ||
    (labId != null ? MOCK_LABORATORIOS.find((l) => l.id === Number(labId)) : null) ||
    null;

  const area =
    dadosReserva.area ||
    (laboratorio
      ? MOCK_AREAS.find((a) => a.id === laboratorio.area_id || a.codigo === laboratorio.area_codigo)
      : null) ||
    null;

  const turmaId = dadosReserva.turma_id ?? dadosReserva.turma?.id;
  const turma =
    dadosReserva.turma ||
    (turmaId != null ? MOCK_TURMAS.find((t) => t.id === Number(turmaId)) : null) ||
    null;

  const datasDosHorarios = [...new Set(horarios.map((h) => h?.data).filter(Boolean))];
  const dataPrincipal =
    dadosReserva.data || (datasDosHorarios.length === 1 ? datasDosHorarios[0] : '');

  const rascunhoParaValidar = {
    turma_id: turma?.id ?? (turmaId != null ? turmaId : null),
    turma,
    laboratorio_id: laboratorio?.id ?? null,
    laboratorio,
    data: datasDosHorarios.length > 1 ? datasDosHorarios : dataPrincipal,
    datas: datasDosHorarios.length > 1 ? datasDosHorarios : undefined,
    pap: normalizarPapParaValidacao(dadosReserva.pap),
    pap_codigo: dadosReserva.pap_codigo || '',
    observacao: dadosReserva.observacao || '',
    grupos: horarios.map((h, index) => ({
      ...h,
      grupo: h?.grupo ?? index + 1,
      data: h?.data ?? dataPrincipal,
    })),
  };

  const agora = dadosReserva.agora ?? opcoes.agora ?? new Date();
  const ocupados =
    laboratorio && dataPrincipal ? coletarOcupadosDoDia(laboratorio.id, dataPrincipal) : [];

  const validacao = validarReserva(rascunhoParaValidar, area, agora, ocupados);

  if (!validacao.valido) {
    const erroConflito = validacao.erros.find((e) => /conflita/i.test(e.mensagem));
    const erroCampoObrigatorio = validacao.erros.find((e) =>
      ['turma', 'laboratorio', 'data', 'pap', 'observacao'].includes(e.campo),
    );

    if (erroConflito && !erroCampoObrigatorio) {
      return mockError(erroConflito.mensagem, 409);
    }

    return mockError(validacao.erros[0].mensagem, 400);
  }

  const usuarioSessao = getUser();
  const criado = registrarReservaMock({
    docente_id: dadosReserva.docente_id ?? usuarioSessao?.id ?? 2,
    docente_nome: dadosReserva.docente_nome ?? usuarioSessao?.nome ?? 'Prof. Diego',
    laboratorio,
    area_codigo: area?.codigo ?? laboratorio?.area_codigo,
    turma,
    observacao: dadosReserva.observacao || null,
    pap_codigo: dadosReserva.pap_codigo || null,
    horarios: rascunhoParaValidar.grupos,
  });

  return mockResponse(criado);
}
