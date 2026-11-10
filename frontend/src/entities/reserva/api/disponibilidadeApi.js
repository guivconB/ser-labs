import { mockError, mockResponse } from '@/shared/api';
import { MOCK_LABORATORIOS } from '@/entities/laboratorio/api/laboratorios.mock.js';
import { parseDateParts } from '../model/regras.js';
import {
  buildMockDisponibilidadeDia,
  buildMockDisponibilidadeMes,
  classificarTurno,
  STATUS_TURNO,
  TURNOS_HORARIOS,
} from './disponibilidade.mock.js';

export { classificarTurno, STATUS_TURNO, TURNOS_HORARIOS };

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

// GET /api/laboratorios/:id/disponibilidade?mes=YYYY-MM
// Ocupação agregada de cada dia do mês por turno (MANHA, TARDE, NOITE: LIVRE | QUASE_OCUPADO | OCUPADO)
export function getDisponibilidadeMes(laboratorioId, anoMes) {
  const labId = validarIdLaboratorio(laboratorioId);
  if (labId === null) {
    return mockError('ID do laboratório inválido', 400);
  }

  const lab = MOCK_LABORATORIOS.find((l) => l.id === labId);
  if (!lab) {
    return mockError('Laboratório não encontrado', 404);
  }

  if (!anoMes || !/^\d{4}-\d{2}$/.test(String(anoMes).trim())) {
    return mockError('Formato de mês inválido (esperado YYYY-MM)', 400);
  }

  const [, mes] = String(anoMes).trim().split('-').map(Number);
  if (mes < 1 || mes > 12) {
    return mockError('Formato de mês inválido (esperado YYYY-MM)', 400);
  }

  return mockResponse(buildMockDisponibilidadeMes(lab.id, anoMes));
}

// GET /api/laboratorios/:id/disponibilidade?data=YYYY-MM-DD
// Lista dos blocos já ocupados no laboratório na data escolhida
export function getDisponibilidadeDia(laboratorioId, dataISO) {
  const labId = validarIdLaboratorio(laboratorioId);
  if (labId === null) {
    return mockError('ID do laboratório inválido', 400);
  }

  const lab = MOCK_LABORATORIOS.find((l) => l.id === labId);
  if (!lab) {
    return mockError('Laboratório não encontrado', 404);
  }

  if (!dataISO || !/^\d{4}-\d{2}-\d{2}$/.test(String(dataISO).trim())) {
    return mockError('Formato de data inválido (esperado YYYY-MM-DD)', 400);
  }

  const dParts = parseDateParts(String(dataISO).trim());
  if (!dParts) {
    return mockError('Formato de data inválido (esperado YYYY-MM-DD)', 400);
  }

  return mockResponse(buildMockDisponibilidadeDia(lab.id, dataISO));
}
