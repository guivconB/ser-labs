import { mockError, mockResponse } from '@/shared/api';
import { buildMockDashboard } from './dashboard.mock.js';
import { MOCK_LABORATORIOS, MOCK_STATUS_AO_VIVO } from './laboratorios.mock.js';

// Por enquanto tudo vem dos mocks. Ao conectar, troque o corpo de cada função pela chamada real
// (o endpoint previsto está no comentário) sem mudar o nome nem o formato do retorno.

function validarIdLaboratorio(id) {
  if (typeof id === 'number') {
    if (Number.isSafeInteger(id) && id > 0) {
      return id;
    }
    return null;
  }
  if (typeof id === 'string') {
    const trimmed = id.trim();
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isSafeInteger(num) && num > 0) {
        return num;
      }
    }
    return null;
  }
  return null;
}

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
  const labId = validarIdLaboratorio(id);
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
