import { MOCK_AREAS } from '@/entities/area/api/areas.mock.js';
import { MOCK_LABORATORIOS } from '@/entities/laboratorio';
import { MOCK_TURMAS } from '@/entities/turma/api/turmas.mock.js';
import { ApiError, get, getBlob, mockError, mockResponse, patch, post } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { getUser } from '@/shared/lib';
import { isoDateFromToday } from '@/shared/lib/date.js';
import { validarReserva } from '../model/regras.js';
import { buildMockDisponibilidadeDia } from './disponibilidade.mock.js';
import {
  atualizarStatusReservaMock,
  buildMockReservas,
  enviarFeedbackMock,
  finalizarAulaMock,
  iniciarAulaMock,
  registrarReservaMock,
  resetMockReservas,
} from './reservas.mock.js';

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

function erroDeEnvio(mensagem) {
  return new ApiError(mensagem, 400);
}

function nomeDoArquivoPap(pap) {
  if (pap instanceof File) return pap.name;
  if (pap?.arquivo instanceof File) return pap.arquivo.name;
  return pap?.name || null;
}

/**
 * Monta o corpo do POST /api/reservations (W10), enviando todos os grupos explícitos
 * e utilizando FormData com o arquivo da PAP quando for Saúde e houver anexo.
 */
export function montarPayloadBackend(dadosReserva, horarios) {
  const { turma, laboratorio, area } = dadosReserva;
  const laboratorioId = dadosReserva.laboratorio_id ?? laboratorio?.id;

  if (!turma || !laboratorioId || !area) {
    throw erroDeEnvio('Dados da turma, do laboratório ou da área ausentes no pedido.');
  }
  if (!horarios || horarios.length === 0) {
    throw erroDeEnvio('Informe ao menos um horário para a reserva.');
  }

  const ehSaude = area?.codigo === 'SAUDE' || laboratorio?.area_codigo === 'SAUDE';
  const papArquivo =
    dadosReserva.pap instanceof File
      ? dadosReserva.pap
      : dadosReserva.pap?.arquivo instanceof File
        ? dadosReserva.pap.arquivo
        : null;

  if (ehSaude && papArquivo) {
    if (papArquivo.size > 5 * 1024 * 1024) {
      throw erroDeEnvio('Arquivo do PAP não pode exceder 5 MB.');
    }
  }

  const nomeArquivo = papArquivo?.name || nomeDoArquivoPap(dadosReserva.pap);
  const codigoPap = (dadosReserva.pap_codigo || nomeArquivo?.replace(/\.[^/.]+$/, '') || '')
    .trim()
    .slice(0, 30);

  const totalAlunos = Number(turma.qtd_alunos ?? 0);
  const horariosCompletos = horarios.map((h, idx) => {
    const grupo = h.grupo != null ? Number(h.grupo) : idx + 1;
    let qtdAlunos = h.qtd_alunos;
    if (qtdAlunos === undefined || qtdAlunos === null) {
      if (horarios.length === 1) {
        qtdAlunos = totalAlunos;
      } else {
        const base = Math.floor(totalAlunos / horarios.length);
        const resto = totalAlunos % horarios.length;
        qtdAlunos = idx === 0 ? base + resto : base;
      }
    }
    return {
      data: h.data ?? dadosReserva.data,
      hora_inicio: h.hora_inicio,
      hora_fim: h.hora_fim,
      grupo,
      qtd_alunos: Number(qtdAlunos),
    };
  });

  if (ehSaude && papArquivo) {
    const formData = new FormData();
    formData.append('laboratorio_id', String(laboratorioId));
    if (turma.curso) formData.append('curso', turma.curso);
    if (turma.disciplina) formData.append('disciplina', turma.disciplina);
    formData.append('qtd_alunos', String(totalAlunos));
    if (dadosReserva.observacao) formData.append('observacao', dadosReserva.observacao);
    if (codigoPap) formData.append('pap_codigo', codigoPap);
    formData.append('pap_arquivo', papArquivo);
    formData.append('horarios', JSON.stringify(horariosCompletos));
    return formData;
  }

  return {
    laboratorio_id: laboratorioId,
    curso: turma.curso ?? null,
    disciplina: turma.disciplina ?? null,
    qtd_alunos: totalAlunos || null,
    observacao: dadosReserva.observacao || null,
    pap: ehSaude && codigoPap ? { codigo: codigoPap } : null,
    horarios: horariosCompletos,
  };
}

export function adaptarReservaMine(item) {
  return {
    ...item,
    bloco_id: item.bloco_id ?? item.id,
    situacao_aula: item.situacao_aula || 'NAO_INICIADA',
    iniciado_em: item.iniciado_em ?? null,
    encerrado_em: item.encerrado_em ?? null,
    data: item.data ? String(item.data).slice(0, 10) : item.data,
    laboratorio: {
      id: item.laboratorio_id,
      nome: item.laboratorio_nome,
      area_id: item.area_id,
      area_codigo: item.area,
    },
    disciplina: item.disciplina || '—',
    curso: item.curso || '—',
    periodo_turma: item.periodo_turma || item.curso || '—',
    pap_codigo: item.pap_codigo || item.pap?.codigo || null,
  };
}

export function adaptarReservaListagem(item) {
  const areaCodigo = item.area || item.area_codigo;
  const primeiroHorario = item.horarios?.[0] || {};
  const ultimoHorario = item.horarios?.[item.horarios?.length - 1] || primeiroHorario;
  return {
    ...item,
    area_codigo: areaCodigo,
    laboratorio: {
      id: item.laboratorio_id,
      nome: item.laboratorio_nome,
      area_codigo: areaCodigo,
      area_id: item.area_id,
    },
    data: item.data || primeiroHorario.data,
    hora_inicio: item.hora_inicio || primeiroHorario.hora_inicio,
    hora_fim: item.hora_fim || ultimoHorario.hora_fim,
    pap_codigo: item.pap?.codigo || item.pap_codigo || null,
  };
}

// GET /api/reservations/mine?periodo=proximas
export async function getMinhasReservas(docenteId, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const response = await get('/api/reservations/mine?periodo=proximas');
    const list = response?.data ?? response ?? [];
    return list.map(adaptarReservaMine);
  }
  const hoje = isoDateFromToday(0);
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.docente_id === docenteId && r.data >= hoje && r.status !== 'CANCELADA')
      .sort(porDataHora),
  );
}

// GET /api/reservations/mine?periodo=historico
export async function getHistorico(docenteId, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const response = await get('/api/reservations/mine?periodo=historico');
    const list = response?.data ?? response ?? [];
    return list.map(adaptarReservaMine);
  }
  const hoje = isoDateFromToday(0);
  return mockResponse(
    buildMockReservas()
      .filter((r) => r.docente_id === docenteId && r.data < hoje)
      .sort((a, b) => porDataHora(b, a)),
  );
}

// GET /api/reservations?status=&area=&laboratorio_id=&data=
export async function getReservas(filtros = {}, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const params = new URLSearchParams();
    if (filtros.status && filtros.status !== 'TODAS') {
      params.set('status', filtros.status);
    }
    if (filtros.area && filtros.area !== 'TODAS') {
      params.set('area', filtros.area);
    }
    if (filtros.laboratorio_id) {
      params.set('laboratorio_id', String(filtros.laboratorio_id));
    }
    if (filtros.data) {
      params.set('data', filtros.data);
    }

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const response = await get(`/api/reservations${queryStr}`);
    const list = response?.data ?? response ?? [];
    return list.map(adaptarReservaListagem);
  }

  let lista = buildMockReservas();
  if (filtros.status && filtros.status !== 'TODAS') {
    lista = lista.filter((r) => r.status === filtros.status);
  }
  if (filtros.area && filtros.area !== 'TODAS') {
    lista = lista.filter((r) => (r.laboratorio?.area_codigo || r.area_codigo) === filtros.area);
  }
  if (filtros.laboratorio_id) {
    lista = lista.filter(
      (r) => Number(r.laboratorio?.id ?? r.laboratorio_id) === Number(filtros.laboratorio_id),
    );
  }
  if (filtros.data) {
    lista = lista.filter((r) => r.data === filtros.data);
  }
  return mockResponse(lista.sort(porDataHora));
}

// GET /api/reservations?status=PENDENTE (retrocompatibilidade)
export async function getReservasPendentes(filtros = {}, opcoes = {}) {
  return getReservas({ ...filtros, status: filtros?.status || 'PENDENTE' }, opcoes);
}

// GET /api/reservations/:id/pap
export async function downloadPap(id, nomeArquivo = 'pap.pdf', opcoes = {}) {
  const url = deveUsarMocks(opcoes)
    ? URL.createObjectURL(new Blob(['PAP Simulado SERLabs'], { type: 'application/pdf' }))
    : URL.createObjectURL(await getBlob(`/api/reservations/${id}/pap`));
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = 'none';
  document.body.appendChild(link);
  if (typeof window !== 'undefined' && window.navigator?.userAgent?.includes('jsdom')) {
    link.addEventListener('click', (e) => e.preventDefault());
  }
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}

// GET /api/reservations/:id
export async function getReserva(id, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const response = await get(`/api/reservations/${id}`);
    const reserva = response?.data ?? response;
    return {
      ...reserva,
      laboratorio: {
        id: reserva.laboratorio_id,
        nome: reserva.laboratorio_nome,
        area_codigo: reserva.area,
      },
    };
  }
  const reserva = buildMockReservas().find((r) => Number(r.id) === Number(id));
  if (!reserva) {
    return mockError('Reserva não encontrada', 404);
  }
  return mockResponse(reserva);
}

// PATCH /api/reservations/:id/approve
export async function aprovarReserva(id, justificativa = null, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    return await patch(`/api/reservations/${id}/approve`, {
      justificativa: justificativa || undefined,
    });
  }
  atualizarStatusReservaMock(id, 'APROVADA', justificativa);
  return mockResponse({ message: 'Reserva aprovada com sucesso' });
}

// PATCH /api/reservations/:id/reject
export async function rejeitarReserva(id, justificativa, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    return await patch(`/api/reservations/${id}/reject`, {
      justificativa,
    });
  }
  atualizarStatusReservaMock(id, 'REJEITADA', justificativa);
  return mockResponse({ message: 'Reserva rejeitada com sucesso' });
}

// PATCH /api/reservations/:id/cancel
export async function cancelarReserva(id, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    return await patch(`/api/reservations/${id}/cancel`);
  }
  atualizarStatusReservaMock(id, 'CANCELADA');
  return mockResponse({ message: 'Reserva cancelada com sucesso' });
}

// POST /api/reserva-blocos/:id/inicio
export async function iniciarAula(id, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const response = await post(`/api/reserva-blocos/${id}/inicio`);
    return response?.data ?? response;
  }
  return mockResponse(iniciarAulaMock(id));
}

// POST /api/reserva-blocos/:id/fim
export async function finalizarAula(id, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const response = await post(`/api/reserva-blocos/${id}/fim`);
    return response?.data ?? response;
  }
  return mockResponse(finalizarAulaMock(id));
}

// POST /api/feedbacks
export async function enviarFeedback(
  { reservaBlocoId, reservaId, nota, comentario = null },
  opcoes = {},
) {
  if (!nota || Number(nota) < 1 || Number(nota) > 5) {
    return mockError('A nota de avaliação deve ser entre 1 e 5.', 400);
  }
  const blocoId = reservaBlocoId ?? reservaId;
  if (!deveUsarMocks(opcoes)) {
    const payload = {
      reserva_bloco_id: Number(blocoId),
      nota: Number(nota),
      comentario: comentario?.trim() || null,
    };
    const response = await post('/api/feedbacks', payload);
    return response?.data ?? response;
  }
  return mockResponse(enviarFeedbackMock(blocoId, { nota, comentario }));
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
    const payload = montarPayloadBackend(dadosReserva, horarios);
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
