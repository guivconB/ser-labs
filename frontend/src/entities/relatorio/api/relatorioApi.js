import { get, getBlob } from '@/shared/api';
import { nomeArquivoRelatorio } from '../model/periodo.js';

function montarQueryRelatorio({
  area = 'TODAS',
  area_codigo,
  mesAno,
  mes_ano,
  periodoMeses,
  periodo_meses,
} = {}) {
  const params = new URLSearchParams();
  const areaValor = area_codigo ?? area;
  const mesValor = mes_ano ?? mesAno;
  if (area_codigo && area_codigo !== 'TODAS') {
    params.set('area_codigo', area_codigo);
  } else if (areaValor && areaValor !== 'TODAS') {
    params.set('area', areaValor);
  }
  if (mesValor) params.set('mes_ano', mesValor);
  const meses = Number(periodo_meses ?? periodoMeses ?? 1);
  if (meses > 1) params.set('periodo_meses', String(meses));
  const query = params.toString();
  return query ? `?${query}` : '';
}

function normalizarPorStatus(porStatus = {}) {
  const aprovadas = porStatus.aprovadas ?? porStatus.APROVADA ?? 0;
  const pendentes = porStatus.pendentes ?? porStatus.PENDENTE ?? 0;
  const rejeitadas = porStatus.rejeitadas ?? porStatus.REJEITADA ?? 0;
  const canceladas = porStatus.canceladas ?? porStatus.CANCELADA ?? 0;
  return {
    ...porStatus,
    APROVADA: porStatus.APROVADA ?? aprovadas,
    PENDENTE: porStatus.PENDENTE ?? pendentes,
    REJEITADA: porStatus.REJEITADA ?? rejeitadas,
    CANCELADA: porStatus.CANCELADA ?? canceladas,
    aprovadas,
    pendentes,
    rejeitadas,
    canceladas,
  };
}

export async function getRelatorioOcupacao(filtros = {}) {
  const query = montarQueryRelatorio(filtros);
  const res = await get(`/api/relatorios/ocupacao${query}`);
  return res?.data ?? res;
}

export async function getMetricas(filtros = {}) {
  const query = montarQueryRelatorio(filtros);
  const res = await get(`/api/relatorios/metricas${query}`);
  const dados = res?.data ?? res;
  if (dados && typeof dados === 'object') {
    return {
      ...dados,
      porStatus: normalizarPorStatus(dados.porStatus),
    };
  }
  return dados;
}

async function baixarBlobArquivo(urlPath, nomeArquivo) {
  const blob = await getBlob(urlPath);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = 'none';
  document.body.appendChild(link);
  if (typeof window !== 'undefined' && window.navigator?.userAgent?.includes('jsdom')) {
    link.addEventListener('click', (e) => e.preventDefault());
  }
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}

export async function getRelatorioCompleto(filtros = {}) {
  const query = montarQueryRelatorio(filtros);
  const res = await get(`/api/relatorios/completo${query}`);
  return res?.data ?? res;
}

export async function exportarRelatorio(filtros = {}) {
  const { mesAno, mes_ano, periodoMeses, periodo_meses } = filtros;
  const nomeArquivo = nomeArquivoRelatorio(
    mes_ano ?? mesAno,
    Number(periodo_meses ?? periodoMeses ?? 1),
  );
  const query = montarQueryRelatorio(filtros);
  return baixarBlobArquivo(`/api/relatorios/exportar${query}`, nomeArquivo);
}

export async function exportarRelatorioPdf(filtros = {}) {
  const { mesAno, mes_ano } = filtros;
  const mesEfetivo = mes_ano ?? mesAno;
  const nomeArquivo = `relatorio-bi-${mesEfetivo || 'mes'}.pdf`;
  const query = montarQueryRelatorio(filtros);
  return baixarBlobArquivo(`/api/relatorios/exportar-pdf${query}`, nomeArquivo);
}
