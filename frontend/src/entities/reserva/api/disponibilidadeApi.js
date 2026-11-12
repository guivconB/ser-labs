import { ApiError, get } from '@/shared/api';
import { validarId } from '@/shared/lib';

// GET /api/laboratorios/:id/disponibilidade?mes=YYYY-MM
// Ocupação agregada de cada dia do mês por turno (MANHA, TARDE, NOITE: LIVRE | QUASE_OCUPADO | OCUPADO)
export async function getDisponibilidadeMes(laboratorioId, anoMes) {
  const labId = validarId(laboratorioId);
  if (labId === null) {
    throw new ApiError('ID do laboratório inválido', 400);
  }

  const res = await get(`/api/laboratorios/${labId}/disponibilidade?mes=${anoMes}`);
  return res?.data ?? res ?? [];
}

// GET /api/laboratorios/:id/disponibilidade?data=YYYY-MM-DD
// Lista dos blocos já ocupados no laboratório na data escolhida
export async function getDisponibilidadeDia(laboratorioId, dataISO) {
  const labId = validarId(laboratorioId);
  if (labId === null) {
    throw new ApiError('ID do laboratório inválido', 400);
  }

  const res = await get(`/api/laboratorios/${labId}/disponibilidade?data=${dataISO}`);
  return res?.data ?? res ?? [];
}
