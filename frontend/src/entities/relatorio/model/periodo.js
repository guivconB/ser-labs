// Janelas de relatório aceitas pelo backend (periodo_meses). A janela termina no mês escolhido.
export const PERIODOS_RELATORIO = [1, 3, 6];

const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

// Primeiro mês (AAAA-MM) de uma janela de `meses` que termina em `mesAno`
export function primeiroMesDaJanela(mesAno, meses = 1) {
  const [ano, mes] = String(mesAno).split('-').map(Number);
  const indice = ano * 12 + (mes - 1) - (Math.max(1, meses) - 1);
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}`;
}

function mesCurto(mesAno) {
  const [ano, mes] = String(mesAno).split('-').map(Number);
  return `${MESES_CURTOS[mes - 1]}/${ano}`;
}

// Ex.: '2026-11', 3 => 'set/2026 a nov/2026'; '2026-11', 1 => 'nov/2026'
export function descreverJanela(mesAno, meses = 1) {
  if (!mesAno) return '';
  if (meses <= 1) return mesCurto(mesAno);
  return `${mesCurto(primeiroMesDaJanela(mesAno, meses))} a ${mesCurto(mesAno)}`;
}

// Mesmo nome que o backend manda no Content-Disposition
export function nomeArquivoRelatorio(mesAno, meses = 1) {
  if (!mesAno) return 'relatorio-reservas-mes.csv';
  if (meses <= 1) return `relatorio-reservas-${mesAno}.csv`;
  return `relatorio-reservas-${primeiroMesDaJanela(mesAno, meses)}-a-${mesAno}.csv`;
}
