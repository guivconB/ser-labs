import { mockError, mockResponse } from '@/shared/api';
import { buildMockDashboard } from './dashboard.mock.js';
import { MOCK_LABORATORIOS, MOCK_STATUS_AO_VIVO } from './laboratorios.mock.js';

// Por enquanto tudo vem dos mocks. Ao conectar, troque o corpo de cada função pela chamada real
// (o endpoint previsto está no comentário) sem mudar o nome nem o formato do retorno.

// GET /api/laboratorios  (já existe na branch feat/laboratorios)
export function getLaboratorios() {
  return mockResponse(MOCK_LABORATORIOS);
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
export function getLaboratorio(id) {
  const labId = typeof id === 'object' && id !== null ? id.id : id;
  const laboratorio = MOCK_LABORATORIOS.find((item) => item.id === Number(labId));
  if (!laboratorio) return mockError('Laboratório não encontrado', 404);
  return mockResponse(laboratorio);
}

// GET /api/laboratorios/:id/dashboard?periodo=DIA|SEMANA|MES  (ainda não existe no backend)
// Números do laboratório no período escolhido, mais os agendamentos da semana.
export function getDashboardLaboratorio(id, periodo = 'SEMANA') {
  const laboratorio = MOCK_LABORATORIOS.find((item) => item.id === Number(id));
  if (!laboratorio) return mockError('Laboratório não encontrado', 404);
  return mockResponse(buildMockDashboard(laboratorio, periodo));
}
