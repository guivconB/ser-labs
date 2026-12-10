import { ApiError, del, get, post, put } from '@/shared/api';
import { validarId } from '@/shared/lib';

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

// GET /api/turmas/minhas
// Retorna apenas as turmas ATIVAS pertencentes ao docente logado
export async function getMinhasTurmas() {
  const res = await get('/api/turmas/minhas');
  const list = res?.data ?? res ?? [];
  return list.map(adaptarTurma);
}

// GET /api/turmas
// Listagem geral de turmas (Coordenação) com filtros opcionais
export async function listTurmas({ busca, curso, turno, ativa } = {}) {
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

// POST /api/turmas
// Cadastro de nova turma (somente Coordenação)
export async function createTurma(dados) {
  const payload = desadaptarTurma(dados);
  const res = await post(TURMAS_ENDPOINT, payload);
  const turma = res?.data ?? res;
  return adaptarTurma(turma);
}

// PUT /api/turmas/:id
// Edição de turma (somente Coordenação - substituição completa)
export async function updateTurma(id, dados) {
  const turmaId = validarId(id);
  if (turmaId === null) {
    throw new ApiError('ID da turma inválido', 400);
  }

  const payload = desadaptarTurma(dados);
  const res = await put(`${TURMAS_ENDPOINT}/${encodeURIComponent(turmaId)}`, payload);
  const turma = res?.data ?? res;
  return adaptarTurma(turma);
}

// DELETE /api/turmas/:id
// Desativação lógica de turma pela Coordenação
export async function deactivateTurma(id) {
  const turmaId = validarId(id);
  if (turmaId === null) {
    throw new ApiError('ID da turma inválido', 400);
  }

  return del(`${TURMAS_ENDPOINT}/${encodeURIComponent(turmaId)}`);
}

// PUT /api/turmas/:id (com ativo: true e os demais campos atuais)
// Reativação de turma pela Coordenação
export async function reativarTurma(id, dadosAtuais = {}) {
  const turmaId = validarId(id);
  if (turmaId === null) {
    throw new ApiError('ID da turma inválido', 400);
  }

  const payload = desadaptarTurma({ ...dadosAtuais, ativo: true, ativa: true });
  const res = await put(`${TURMAS_ENDPOINT}/${encodeURIComponent(turmaId)}`, payload);
  const turma = res?.data ?? res;
  return adaptarTurma(turma);
}

// POST /api/turmas/import
// Importação em lote de turmas via CSV (somente Coordenação)
export async function importTurmasCsv(file) {
  if (!file) {
    throw new ApiError('Selecione um arquivo CSV para importar', 400);
  }
  const formData = new FormData();
  formData.append('arquivo', file);
  return post(`${TURMAS_ENDPOINT}/import`, formData);
}
