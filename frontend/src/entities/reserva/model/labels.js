import { AREA_LABEL } from '@/shared/config/areas.js';

export const STATUS_LABEL = Object.freeze({
  APROVADA: 'Aprovada',
  PENDENTE: 'Pendente',
  REJEITADA: 'Rejeitada',
  CANCELADA: 'Cancelada',
});

// Chave normalizada ('  aprovada ' → 'APROVADA'); vazio vira ''
export function getStatusKey(status) {
  return String(status ?? '')
    .trim()
    .toUpperCase();
}

export function getStatusLabel(status) {
  const key = getStatusKey(status);
  if (!key) return '—';
  return STATUS_LABEL[key] ?? status;
}

export function getAreaLabel(codigo) {
  const key = String(codigo ?? '')
    .trim()
    .toUpperCase();
  if (!key) return '—';
  return AREA_LABEL[key] ?? codigo;
}
