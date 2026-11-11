import { parseDateParts } from '@/entities/reserva';

const MESES_EXTENSO = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function formatarDataPorExtenso(dataISO) {
  const parts = parseDateParts(dataISO);
  if (!parts) return dataISO || 'Data não informada';
  const nomeMes = MESES_EXTENSO[parts.month - 1];
  return `${parts.day} de ${nomeMes} de ${parts.year}`;
}
