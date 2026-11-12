import { del, get, mockError, mockResponse, post, put } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { getUser, timeToMinutes, validarId } from '@/shared/lib';
import { DIAS_SEMANA, MODALIDADES, TURNOS } from '../model/constants.js';
import { MOCK_TURMAS } from './turmas.mock.js';

export const TURMAS_ENDPOINT = '/api/turmas';

export const ORDEM_DIAS_SEMANA = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];

/**
 * Ordena os dias da semana de segunda a sábado e formata como string separada por vírgula.
 * Ex.: ['QUA', 'SEG'] -> 'SEG,QUA'
 */
export function ordenarDiasSemana(dias) {
  if (!dias) return null;
  const lista = Array.isArray(dias)
    ? dias
    : typeof dias === 'string'
      ? dias.split(',').map((d) => d.trim().toUpperCase())
      : [];
  const set = new Set(lista.filter(Boolean));
  const ordenados = ORDEM_DIAS_SEMANA.filter((d) => set.has(d));
  return ordenados.length > 0 ? ordenados.join(',') : null;
}

export function formatarHorarioBackend(horarioInicio, horarioFim, horarioFallback) {
  if (horarioInicio && horarioFim) {
    return `${String(horarioInicio).trim()}-${String(horarioFim).trim()}`;
  }
  if (typeof horarioFallback === 'string' && horarioFallback.trim()) {
    return horarioFallback.trim();
  }
  return null;
}

/**
 * Converte os dados do backend para a convenção utilizada no frontend.
 */
export function adaptarTurma(t) {
  if (!t || typeof t !== 'object') return t;
  let dias = t.dias_semana;
  if (typeof dias === 'string') {
    dias = dias.split(',').map((d) => d.trim().toUpperCase());
  }
  let inicio = t.horario_inicio;
  let fim = t.horario_fim;
  if (!inicio && !fim && typeof t.horario === 'string') {
    const partes = t.horario.split(/[-–—]/).map((s) => s.trim());
    inicio = partes[0] || null;
    fim = partes[1] || null;
  }
  return {
    ...t,
    codigo: t.codigo || t.turma || 'TURMA',
    turma: t.turma || t.codigo || 'TURMA',
    dias_semana: Array.isArray(dias) ? dias : [],
    horario_inicio: inicio,
    horario_fim: fim,
    ativa: t.ativa !== undefined ? Boolean(t.ativa) : Boolean(t.ativo),
  };
}

/**
 * Converte os dados do formulário frontend para o corpo aceito pelo backend.
 */
export function desadaptarTurma(dados = {}) {
  const codigo = dados.turma ?? dados.codigo;
  const horario = formatarHorarioBackend(dados.horario_inicio, dados.horario_fim, dados.horario);
  const dias = ordenarDiasSemana(dados.dias_semana);

  const payload = {
    docente_id: Number(dados.docente_id),
    curso: typeof dados.curso === 'string' ? dados.curso.trim() : dados.curso,
    disciplina: dados.disciplina?.trim() || null,
    periodo: dados.periodo?.trim() || null,
    turma: typeof codigo === 'string' ? codigo.trim() : codigo,
    qtd_alunos:
      dados.qtd_alunos !== undefined && dados.qtd_alunos !== null && dados.qtd_alunos !== ''
        ? Number(dados.qtd_alunos)
        : dados.qtd_alunos,
    lider: dados.lider?.trim() || null,
    turno: dados.turno ? String(dados.turno).trim().toUpperCase() : null,
    modalidade: dados.modalidade ? String(dados.modalidade).trim().toUpperCase() : null,
    horario,
    dias_semana: dias,
  };

  const ativo = dados.ativo !== undefined ? dados.ativo : dados.ativa;
  if (ativo !== undefined) {
    payload.ativo = Boolean(ativo);
  }

  return payload;
}

export const converterTurmaParaBackend = desadaptarTurma;

// Estado mutável em memória para simulação de CRUD da Coordenação
let turmasState = JSON.parse(JSON.stringify(MOCK_TURMAS));
let nextId = Math.max(...MOCK_TURMAS.map((t) => t.id), 0) + 1;

/**
 * Reseta o estado das turmas em memória para os dados iniciais do mock.
 * Útil para isolamento entre testes unitários.
 */
export function resetMockTurmas() {
  turmasState = JSON.parse(JSON.stringify(MOCK_TURMAS));
  nextId = Math.max(...MOCK_TURMAS.map((t) => t.id), 0) + 1;
}

function validarDadosTurma(dados, turmaIdExistente = null) {
  if (!dados || typeof dados !== 'object') {
    return { valido: false, mensagem: 'Dados da turma não informados', status: 400 };
  }

  // Campos obrigatórios no cadastro/edição
  const camposObrigatorios = [
    'curso',
    'disciplina',
    'periodo',
    'codigo',
    'qtd_alunos',
    'turno',
    'modalidade',
    'horario_inicio',
    'horario_fim',
    'dias_semana',
  ];

  for (const campo of camposObrigatorios) {
    const valor = dados[campo];
    if (valor === undefined || valor === null || (typeof valor === 'string' && !valor.trim())) {
      return {
        valido: false,
        mensagem: `O campo ${campo} é obrigatório`,
        status: 400,
      };
    }
  }

  // Validação de docente
  const docenteId = Number(dados.docente_id);
  if (!Number.isSafeInteger(docenteId) || docenteId <= 0) {
    return {
      valido: false,
      mensagem: 'Docente responsável é obrigatório e deve ser válido',
      status: 400,
    };
  }

  // Validação de quantidade de alunos
  const qtd = Number(dados.qtd_alunos);
  if (!Number.isSafeInteger(qtd) || qtd <= 0) {
    return {
      valido: false,
      mensagem: 'A quantidade de alunos deve ser um inteiro maior que zero',
      status: 400,
    };
  }

  // Validação de turno com as chaves de TURNOS
  const turnosValidos = Object.keys(TURNOS);
  const turnoNormalizado =
    typeof dados.turno === 'string' ? dados.turno.trim().toUpperCase() : dados.turno;
  if (!turnosValidos.includes(turnoNormalizado)) {
    return {
      valido: false,
      mensagem: `Turno inválido. Valores aceitos: ${turnosValidos.join(', ')}`,
      status: 400,
    };
  }

  // Validação de modalidade com as chaves de MODALIDADES
  const modalidadesValidas = Object.keys(MODALIDADES);
  const modalidadeNormalizada =
    typeof dados.modalidade === 'string' ? dados.modalidade.trim().toUpperCase() : dados.modalidade;
  if (!modalidadesValidas.includes(modalidadeNormalizada)) {
    return {
      valido: false,
      mensagem: `Modalidade inválida. Valores aceitos: ${modalidadesValidas.join(', ')}`,
      status: 400,
    };
  }

  // Validação de dias da semana (ao menos 1 dia selecionado)
  if (!Array.isArray(dados.dias_semana) || dados.dias_semana.length === 0) {
    return {
      valido: false,
      mensagem: 'A turma deve ter ao menos um dia da semana selecionado',
      status: 400,
    };
  }

  // Validação de cada dia da semana com as chaves de DIAS_SEMANA
  const diasValidos = Object.keys(DIAS_SEMANA);
  const diasSemanaNormalizados = [];
  for (const dia of dados.dias_semana) {
    const diaNorm = typeof dia === 'string' ? dia.trim().toUpperCase() : dia;
    if (!diasValidos.includes(diaNorm)) {
      return {
        valido: false,
        mensagem: `Dia da semana inválido: ${dia}. Valores aceitos: ${diasValidos.join(', ')}`,
        status: 400,
      };
    }
    diasSemanaNormalizados.push(diaNorm);
  }

  // Validação de dias repetidos
  const diasUnicos = new Set(diasSemanaNormalizados);
  if (diasUnicos.size !== diasSemanaNormalizados.length) {
    return {
      valido: false,
      mensagem: 'A turma não pode conter dias da semana repetidos',
      status: 400,
    };
  }

  // Validação de horários (horario_fim > horario_inicio)
  const inicioMins = timeToMinutes(dados.horario_inicio);
  const fimMins = timeToMinutes(dados.horario_fim);

  if (inicioMins === null || fimMins === null || fimMins <= inicioMins) {
    return {
      valido: false,
      mensagem: 'O horário de término deve ser posterior ao horário de início',
      status: 400,
    };
  }

  // Validação de código único no mock
  const codigoNormalizado = String(dados.codigo).trim().toUpperCase();
  const codigoEmUso = turmasState.some(
    (t) =>
      t.codigo.toUpperCase() === codigoNormalizado &&
      (turmaIdExistente === null || t.id !== Number(turmaIdExistente)),
  );

  if (codigoEmUso) {
    return {
      valido: false,
      mensagem: `Já existe uma turma cadastrada com o código ${codigoNormalizado}`,
      status: 409,
    };
  }

  return { valido: true };
}

// GET /api/turmas/minhas
// Retorna apenas as turmas ATIVAS pertencentes ao docente logado (obtido da sessão ou informado)
export async function getMinhasTurmas(docenteId, opcoes = {}) {
  const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
  if (!useMocks) {
    const res = await get('/api/turmas/minhas');
    const list = res?.data ?? res ?? [];
    return list.map(adaptarTurma);
  }

  const usuarioLogado = getUser();
  const idAlvo = docenteId !== undefined && docenteId !== null ? docenteId : usuarioLogado?.id;
  const idNum = validarId(idAlvo);
  if (idNum === null) {
    return mockError('ID do docente é obrigatório', 400);
  }
  const minhas = turmasState.filter((t) => t.docente_id === idNum && t.ativa === true);
  return mockResponse(minhas);
}

// GET /api/turmas
// Listagem geral de turmas (Coordenação) com filtros opcionais
export async function listTurmas({ busca, curso, turno, ativa } = {}, opcoes = {}) {
  const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
  if (!useMocks) {
    const res = await get(TURMAS_ENDPOINT);
    let resultado = (res?.data ?? res ?? []).map(adaptarTurma);

    if (busca && typeof busca === 'string' && busca.trim()) {
      const termo = busca.trim().toLowerCase();
      resultado = resultado.filter(
        (t) =>
          t.curso?.toLowerCase().includes(termo) ||
          t.disciplina?.toLowerCase().includes(termo) ||
          t.codigo?.toLowerCase().includes(termo) ||
          t.lider?.toLowerCase().includes(termo),
      );
    }

    if (curso && typeof curso === 'string' && curso.trim()) {
      resultado = resultado.filter((t) => t.curso?.toLowerCase() === curso.trim().toLowerCase());
    }

    if (turno && typeof turno === 'string' && turno.trim()) {
      resultado = resultado.filter((t) => t.turno === turno.trim().toUpperCase());
    }

    if (ativa !== undefined && ativa !== null && ativa !== '') {
      const isAtiva = String(ativa) === 'true' || ativa === true;
      resultado = resultado.filter((t) => t.ativa === isAtiva);
    }

    return resultado;
  }

  let resultado = [...turmasState];

  if (busca && typeof busca === 'string' && busca.trim()) {
    const termo = busca.trim().toLowerCase();
    resultado = resultado.filter(
      (t) =>
        t.curso?.toLowerCase().includes(termo) ||
        t.disciplina?.toLowerCase().includes(termo) ||
        t.codigo?.toLowerCase().includes(termo) ||
        t.lider?.toLowerCase().includes(termo),
    );
  }

  if (curso && typeof curso === 'string' && curso.trim()) {
    resultado = resultado.filter((t) => t.curso?.toLowerCase() === curso.trim().toLowerCase());
  }

  if (turno && typeof turno === 'string' && turno.trim()) {
    resultado = resultado.filter((t) => t.turno === turno.trim().toUpperCase());
  }

  if (ativa !== undefined && ativa !== null && ativa !== '') {
    const isAtiva = String(ativa) === 'true' || ativa === true;
    resultado = resultado.filter((t) => t.ativa === isAtiva);
  }

  return mockResponse(resultado);
}

// POST /api/turmas
// Cadastro de nova turma (somente Coordenação)
export async function createTurma(dados, opcoes = {}) {
  const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
  if (!useMocks) {
    const payload = desadaptarTurma(dados);
    const res = await post(TURMAS_ENDPOINT, payload);
    const turma = res?.data ?? res;
    return adaptarTurma(turma);
  }

  const validacao = validarDadosTurma(dados);
  if (!validacao.valido) {
    return mockError(validacao.mensagem, validacao.status);
  }

  const novaTurma = {
    id: nextId++,
    curso: dados.curso.trim(),
    disciplina: dados.disciplina.trim(),
    periodo: dados.periodo.trim(),
    codigo: dados.codigo.trim().toUpperCase(),
    qtd_alunos: Number(dados.qtd_alunos),
    lider: dados.lider?.trim() || null,
    turno: String(dados.turno).trim().toUpperCase(),
    modalidade: String(dados.modalidade).trim().toUpperCase(),
    horario_inicio: dados.horario_inicio.trim(),
    horario_fim: dados.horario_fim.trim(),
    dias_semana: dados.dias_semana.map((d) => String(d).trim().toUpperCase()),
    docente_id: Number(dados.docente_id),
    ativa: dados.ativa ?? true,
  };

  turmasState.push(novaTurma);
  return mockResponse(novaTurma);
}

// PUT /api/turmas/:id
// Edição de turma (somente Coordenação - substituição completa)
export async function updateTurma(id, dados, opcoes = {}) {
  const turmaId = validarId(id);
  if (turmaId === null) {
    const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
    if (useMocks) return mockError('ID da turma inválido', 400);
    throw new Error('ID da turma inválido');
  }

  const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
  if (!useMocks) {
    const payload = desadaptarTurma(dados);
    const res = await put(`${TURMAS_ENDPOINT}/${encodeURIComponent(turmaId)}`, payload);
    const turma = res?.data ?? res;
    return adaptarTurma(turma);
  }

  const index = turmasState.findIndex((t) => t.id === turmaId);
  if (index === -1) {
    return mockError('Turma não encontrada', 404);
  }

  if (!dados || typeof dados !== 'object') {
    return mockError('Dados da turma não informados', 400);
  }

  const turmaAtual = turmasState[index];
  const dadosMesclados = {
    ...turmaAtual,
    ...dados,
  };

  const validacao = validarDadosTurma(dadosMesclados, turmaAtual.id);
  if (!validacao.valido) {
    return mockError(validacao.mensagem, validacao.status);
  }

  const cursoFinal = (dados.curso !== undefined ? dados.curso : turmaAtual.curso)?.trim();
  const disciplinaFinal = (
    dados.disciplina !== undefined ? dados.disciplina : turmaAtual.disciplina
  )?.trim();
  const periodoFinal = (dados.periodo !== undefined ? dados.periodo : turmaAtual.periodo)?.trim();
  const liderFinal = (dados.lider !== undefined ? dados.lider : turmaAtual.lider)?.trim() || null;
  const horarioInicioFinal = (
    dados.horario_inicio !== undefined ? dados.horario_inicio : turmaAtual.horario_inicio
  )?.trim();
  const horarioFimFinal = (
    dados.horario_fim !== undefined ? dados.horario_fim : turmaAtual.horario_fim
  )?.trim();
  const turnoFinal = String(dados.turno !== undefined ? dados.turno : turmaAtual.turno)
    .trim()
    .toUpperCase();
  const modalidadeFinal = String(
    dados.modalidade !== undefined ? dados.modalidade : turmaAtual.modalidade,
  )
    .trim()
    .toUpperCase();
  const diasSemanaFinal = (
    dados.dias_semana !== undefined ? dados.dias_semana : turmaAtual.dias_semana
  ).map((d) => String(d).trim().toUpperCase());

  const turmaAtualizada = {
    id: turmaAtual.id,
    curso: cursoFinal,
    disciplina: disciplinaFinal,
    periodo: periodoFinal,
    codigo: (dados.codigo ?? turmaAtual.codigo).trim().toUpperCase(),
    qtd_alunos: Number(dados.qtd_alunos ?? turmaAtual.qtd_alunos),
    lider: liderFinal,
    turno: turnoFinal,
    modalidade: modalidadeFinal,
    horario_inicio: horarioInicioFinal,
    horario_fim: horarioFimFinal,
    dias_semana: diasSemanaFinal,
    docente_id: Number(dados.docente_id ?? turmaAtual.docente_id),
    ativa: dados.ativa !== undefined ? Boolean(dados.ativa) : turmaAtual.ativa,
  };

  turmasState[index] = turmaAtualizada;
  return mockResponse(turmaAtualizada);
}

// DELETE /api/turmas/:id
// Desativação lógica de turma pela Coordenação
export async function deactivateTurma(id, opcoes = {}) {
  const turmaId = validarId(id);
  if (turmaId === null) {
    const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
    if (useMocks) return mockError('ID da turma inválido', 400);
    throw new Error('ID da turma inválido');
  }

  const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
  if (!useMocks) {
    return del(`${TURMAS_ENDPOINT}/${encodeURIComponent(turmaId)}`);
  }

  const index = turmasState.findIndex((t) => t.id === turmaId);
  if (index === -1) {
    return mockError('Turma não encontrada', 404);
  }

  turmasState[index].ativa = false;
  return mockResponse(turmasState[index]);
}

// PUT /api/turmas/:id (com ativo: true e os demais campos atuais)
// Reativação de turma pela Coordenação
export async function reativarTurma(id, dadosAtuais = {}, opcoes = {}) {
  const turmaId = validarId(id);
  if (turmaId === null) {
    const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
    if (useMocks) return mockError('ID da turma inválido', 400);
    throw new Error('ID da turma inválido');
  }

  const useMocks = typeof opcoes?.useMocks === 'boolean' ? opcoes.useMocks : env.useMocks;
  if (!useMocks) {
    const payload = desadaptarTurma({ ...dadosAtuais, ativo: true, ativa: true });
    const res = await put(`${TURMAS_ENDPOINT}/${encodeURIComponent(turmaId)}`, payload);
    const turma = res?.data ?? res;
    return adaptarTurma(turma);
  }

  const index = turmasState.findIndex((t) => t.id === turmaId);
  if (index === -1) {
    return mockError('Turma não encontrada', 404);
  }

  turmasState[index].ativa = true;
  return mockResponse(turmasState[index]);
}
