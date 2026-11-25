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

const MES_ANO_RE = /^\d{4}-\d{2}$/;

function normalizarMeses(meses) {
  const n = Number(meses);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

function parseMesAno(mesAno) {
  const texto = String(mesAno ?? '').trim();
  if (!MES_ANO_RE.test(texto)) return null;
  const [ano, mes] = texto.split('-').map(Number);
  if (mes < 1 || mes > 12) return null;
  return { ano, mes, texto };
}

// Primeiro mês (AAAA-MM) de uma janela de `meses` que termina em `mesAno`
export function primeiroMesDaJanela(mesAno, meses = 1) {
  const parsed = parseMesAno(mesAno);
  if (!parsed) return '';
  const totalMeses = normalizarMeses(meses);
  const indice = parsed.ano * 12 + (parsed.mes - 1) - (totalMeses - 1);
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}`;
}

function mesCurto(mesAno) {
  const parsed = parseMesAno(mesAno);
  if (!parsed) return '';
  return `${MESES_CURTOS[parsed.mes - 1]}/${parsed.ano}`;
}

// Ex.: '2026-11', 3 => 'set/2026 a nov/2026'; '2026-11', 1 => 'nov/2026'
export function descreverJanela(mesAno, meses = 1) {
  const parsed = parseMesAno(mesAno);
  if (!parsed) return '';
  const totalMeses = normalizarMeses(meses);
  if (totalMeses <= 1) return mesCurto(parsed.texto);
  return `${mesCurto(primeiroMesDaJanela(parsed.texto, totalMeses))} a ${mesCurto(parsed.texto)}`;
}

// Mesmo nome que o backend manda no Content-Disposition
export function nomeArquivoRelatorio(mesAno, meses = 1) {
  const parsed = parseMesAno(mesAno);
  if (!parsed) return 'relatorio-reservas-mes.csv';
  const totalMeses = normalizarMeses(meses);
  if (totalMeses <= 1) return `relatorio-reservas-${parsed.texto}.csv`;
  return `relatorio-reservas-${primeiroMesDaJanela(parsed.texto, totalMeses)}-a-${parsed.texto}.csv`;
}
