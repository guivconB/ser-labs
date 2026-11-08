export const AREA_LABEL = Object.freeze({
  SAUDE: 'Saúde',
  TI: 'Tecnologia',
});

export const STATUS_LABEL = Object.freeze({
  APROVADA: 'Aprovada',
  PENDENTE: 'Pendente',
  REJEITADA: 'Rejeitada',
  CANCELADA: 'Cancelada',
});

export function getStatusLabel(status) {
  if (!status || !String(status).trim()) return '—';
  const key = String(status).toUpperCase();
  return STATUS_LABEL[key] ?? status;
}

export function getAreaLabel(codigo) {
  if (!codigo || !String(codigo).trim()) return '—';
  const key = String(codigo).toUpperCase();
  return AREA_LABEL[key] ?? codigo;
}
