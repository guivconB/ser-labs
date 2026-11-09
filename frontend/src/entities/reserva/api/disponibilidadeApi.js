import { mockError, mockResponse } from '@/shared/api';
import { MOCK_LABORATORIOS } from '@/entities/laboratorio/api/laboratorios.mock.js';
import {
  buildMockDisponibilidadeDia,
  buildMockDisponibilidadeMes,
} from './disponibilidade.mock.js';

function encontrarLab(id) {
  const labId = typeof id === 'object' && id !== null ? id.id : id;
  return MOCK_LABORATORIOS.find((l) => l.id === Number(labId));
}

// GET /api/laboratorios/:id/disponibilidade?mes=YYYY-MM
// Ocupação agregada de cada dia do mês por turno (MANHA, TARDE, NOITE: LIVRE | QUASE | CHEIO)
export function getDisponibilidadeMes(laboratorioId, anoMes) {
  const lab = encontrarLab(laboratorioId);
  if (!lab) {
    return mockError('Laboratório não encontrado', 404);
  }

  if (!anoMes || !/^\d{4}-\d{2}$/.test(String(anoMes).trim())) {
    return mockError('Formato de mês inválido (esperado YYYY-MM)', 400);
  }

  return mockResponse(buildMockDisponibilidadeMes(lab.id, anoMes));
}

// GET /api/laboratorios/:id/disponibilidade?data=YYYY-MM-DD
// Lista dos blocos já ocupados no laboratório na data escolhida
export function getDisponibilidadeDia(laboratorioId, dataISO) {
  const lab = encontrarLab(laboratorioId);
  if (!lab) {
    return mockError('Laboratório não encontrado', 404);
  }

  if (!dataISO || !/^\d{4}-\d{2}-\d{2}$/.test(String(dataISO).trim())) {
    return mockError('Formato de data inválido (esperado YYYY-MM-DD)', 400);
  }

  return mockResponse(buildMockDisponibilidadeDia(lab.id, dataISO));
}
