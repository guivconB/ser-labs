import { del, mockError, mockResponse, post, put } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { validarId } from '@/shared/lib';
import { buildMockDashboard } from './dashboard.mock.js';
import { MOCK_LABORATORIOS, MOCK_STATUS_AO_VIVO } from './laboratorios.mock.js';

export const LABORATORIOS_ENDPOINT = '/api/laboratorios';

// GET /api/laboratorios  (já existe na branch feat/laboratorios)
// Lista todos os laboratórios ou filtra por área (?area_codigo=SAUDE|TI).
// Sem argumento, retorna todos os laboratórios (usado pela grade).
export function getLaboratorios(filtros = {}) {
  const { area_codigo } = filtros || {};

  if (!area_codigo) {
    return mockResponse(MOCK_LABORATORIOS);
  }

  const codigo = String(area_codigo).trim().toUpperCase();
  const filtrados = MOCK_LABORATORIOS.filter((lab) => lab.area_codigo?.toUpperCase() === codigo);
  return mockResponse(filtrados);
}

// GET /api/laboratorios/status-ao-vivo  (ainda não existe no backend)
// Junta cada laboratório com a situação dele agora, para o painel ao vivo dos técnicos.
export function getStatusAoVivo() {
  const porLaboratorio = new Map(
    MOCK_STATUS_AO_VIVO.map((status) => [status.laboratorio_id, status]),
  );
  return mockResponse(
    MOCK_LABORATORIOS.map((laboratorio) => ({
      ...laboratorio,
      status: porLaboratorio.get(laboratorio.id) ?? { situacao: 'LIVRE' },
    })),
  );
}

// GET /api/laboratorios/:id
// Detalhes completos do laboratório, incluindo descrição, local, capacidade e equipamentos.
// Aceita apenas número ou string numérica positiva; retorna 400 para ID inválido e 404 para inexistente.
export function getLaboratorio(id) {
  const labId = validarId(id);
  if (labId === null) {
    return mockError('ID do laboratório inválido', 400);
  }

  const laboratorio = MOCK_LABORATORIOS.find((item) => item.id === labId);
  if (!laboratorio) {
    return mockError('Laboratório não encontrado', 404);
  }

  return mockResponse(laboratorio);
}

// GET /api/laboratorios/:id/dashboard?periodo=DIA|SEMANA|MES  (ainda não existe no backend)
// Números do laboratório no período escolhido, mais os agendamentos da semana.
export function getDashboardLaboratorio(id, periodo = 'SEMANA') {
  const laboratorio = MOCK_LABORATORIOS.find((item) => item.id === Number(id));
  if (!laboratorio) return mockError('Laboratório não encontrado', 404);
  return mockResponse(buildMockDashboard(laboratorio, periodo));
}

export async function criarLaboratorio(dados) {
  if (!env.useMocks) return post(LABORATORIOS_ENDPOINT, dados);

  const nome = String(dados?.nome ?? '').trim();
  const areaCodigo = String(dados?.area_codigo ?? '')
    .trim()
    .toUpperCase();
  const capacidade = Number(dados?.capacidade);
  if (!nome || !areaCodigo || !Number.isInteger(capacidade) || capacidade <= 0) {
    return mockError('Preencha os campos obrigatórios do laboratório.', 400);
  }
  if (
    MOCK_LABORATORIOS.some(
      (lab) => lab.area_codigo === areaCodigo && lab.nome.toLowerCase() === nome.toLowerCase(),
    )
  ) {
    return mockError('Já existe um laboratório com este nome nesta área.', 409);
  }
  const id = Math.max(0, ...MOCK_LABORATORIOS.map((lab) => lab.id)) + 1;
  const laboratorio = {
    id,
    area_id: areaCodigo === 'SAUDE' ? 1 : 2,
    area_codigo: areaCodigo,
    nome,
    localizacao: String(dados.localizacao ?? '').trim(),
    capacidade,
    descricao: String(dados.descricao ?? '').trim(),
    ativo: dados.ativo !== false,
    foto_url: null,
    equipamentos: [],
  };
  MOCK_LABORATORIOS.push(laboratorio);
  return mockResponse(laboratorio);
}

export async function atualizarLaboratorio(id, dados) {
  if (!env.useMocks) return put(`${LABORATORIOS_ENDPOINT}/${id}`, dados);

  const labId = validarId(id);
  if (labId === null) return mockError('ID do laboratório inválido', 400);
  const index = MOCK_LABORATORIOS.findIndex((lab) => lab.id === labId);
  if (index < 0) return mockError('Laboratório não encontrado', 404);
  const atual = MOCK_LABORATORIOS[index];
  const nome = String(dados?.nome ?? atual.nome).trim();
  const capacidade = Number(dados?.capacidade ?? atual.capacidade);
  if (!nome || !Number.isInteger(capacidade) || capacidade <= 0) {
    return mockError('Preencha os campos obrigatórios do laboratório.', 400);
  }
  if (
    MOCK_LABORATORIOS.some(
      (lab) =>
        lab.id !== labId &&
        lab.area_codigo === atual.area_codigo &&
        lab.nome.toLowerCase() === nome.toLowerCase(),
    )
  ) {
    return mockError('Já existe um laboratório com este nome nesta área.', 409);
  }
  MOCK_LABORATORIOS[index] = {
    ...atual,
    ...dados,
    id: labId,
    area_codigo: atual.area_codigo,
    nome,
    localizacao: String(dados?.localizacao ?? atual.localizacao).trim(),
    capacidade,
    descricao: String(dados?.descricao ?? atual.descricao ?? '').trim(),
    ativo: dados?.ativo !== undefined ? Boolean(dados.ativo) : atual.ativo,
  };
  return mockResponse(MOCK_LABORATORIOS[index]);
}

export async function excluirLaboratorio(id) {
  if (!env.useMocks) return del(`${LABORATORIOS_ENDPOINT}/${id}`);

  const labId = validarId(id);
  if (labId === null) return mockError('ID do laboratório inválido', 400);
  const index = MOCK_LABORATORIOS.findIndex((lab) => lab.id === labId);
  if (index < 0) return mockError('Laboratório não encontrado', 404);
  MOCK_LABORATORIOS.splice(index, 1);
  return mockResponse({ id: labId });
}
