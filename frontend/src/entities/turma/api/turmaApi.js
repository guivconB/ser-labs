import { mockError, mockResponse } from '@/shared/api';
import { MOCK_TURMAS } from './turmas.mock.js';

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

function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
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

  // Validação de dias da semana (ao menos 1 dia selecionado)
  if (!Array.isArray(dados.dias_semana) || dados.dias_semana.length === 0) {
    return {
      valido: false,
      mensagem: 'A turma deve ter ao menos um dia da semana selecionado',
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

  // Validação de código único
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
// Retorna apenas as turmas ATIVAS pertencentes ao docente logado (padrão: docente_id = 2)
export function getMinhasTurmas(docenteId = 2) {
  const idNum = Number(docenteId ?? 2);
  const minhas = turmasState.filter((t) => t.docente_id === idNum && t.ativa === true);
  return mockResponse(minhas);
}

// GET /api/turmas
// Listagem geral de turmas (Coordenação) com filtros opcionais
export function listTurmas({ busca, curso, turno, ativa } = {}) {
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

// GET /api/turmas/:id
export function getTurma(id) {
  const turmaId = typeof id === 'object' && id !== null ? id.id : id;
  const turma = turmasState.find((t) => t.id === Number(turmaId));
  if (!turma) {
    return mockError('Turma não encontrada', 404);
  }
  return mockResponse(turma);
}

// POST /api/turmas
// Cadastro de nova turma (somente Coordenação)
export function createTurma(dados) {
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
    turno: dados.turno,
    modalidade: dados.modalidade,
    horario_inicio: dados.horario_inicio.trim(),
    horario_fim: dados.horario_fim.trim(),
    dias_semana: [...dados.dias_semana],
    docente_id: Number(dados.docente_id),
    ativa: dados.ativa ?? true,
  };

  turmasState.push(novaTurma);
  return mockResponse(novaTurma);
}

// PUT /api/turmas/:id
// Edição de turma (somente Coordenação)
export function updateTurma(id, dados) {
  const turmaId = typeof id === 'object' && id !== null ? id.id : id;
  const index = turmasState.findIndex((t) => t.id === Number(turmaId));

  if (index === -1) {
    return mockError('Turma não encontrada', 404);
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

  const turmaAtualizada = {
    ...turmaAtual,
    ...dados,
    id: turmaAtual.id,
    codigo: (dados.codigo ?? turmaAtual.codigo).trim().toUpperCase(),
    qtd_alunos: Number(dados.qtd_alunos ?? turmaAtual.qtd_alunos),
    docente_id: Number(dados.docente_id ?? turmaAtual.docente_id),
    ativa: dados.ativa !== undefined ? Boolean(dados.ativa) : turmaAtual.ativa,
  };

  turmasState[index] = turmaAtualizada;
  return mockResponse(turmaAtualizada);
}

// DELETE /api/turmas/:id ou PATCH /api/turmas/:id/desativar
// Desativação lógica de turma pela Coordenação
export function deactivateTurma(id) {
  const turmaId = typeof id === 'object' && id !== null ? id.id : id;
  const index = turmasState.findIndex((t) => t.id === Number(turmaId));

  if (index === -1) {
    return mockError('Turma não encontrada', 404);
  }

  turmasState[index].ativa = false;
  return mockResponse(turmasState[index]);
}
