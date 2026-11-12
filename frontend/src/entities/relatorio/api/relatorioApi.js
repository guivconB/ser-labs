import { get, getBlob, mockResponse } from '@/shared/api';
import { env } from '@/shared/config/env.js';

const MOCK_RELATORIO = {
  ocupacaoGeral: { percentual: 72, saude: 78, tecnologia: 64 },
  horasReservadas: 486,
  docentesTop: [
    { nome: 'Profa. Marina Costa', horas: 84 },
    { nome: 'Prof. Diego Santos', horas: 72 },
    { nome: 'Profa. Ana Lima', horas: 61 },
  ],
  horariosPico: [
    { horario: '18:30 - 20:10', solicitacoes: 38 },
    { horario: '20:15 - 21:55', solicitacoes: 31 },
    { horario: '16:00 - 17:40', solicitacoes: 24 },
  ],
};

const MOCK_METRICAS = {
  porStatus: { pendentes: 2, aprovadas: 14, rejeitadas: 3, canceladas: 1 },
  taxaAprovacao: 82.4,
  taxaRejeicao: 17.6,
  tempoMedioAprovacaoHoras: 4.2,
};

function deveUsarMocks(opcoes = {}) {
  if (typeof opcoes?.useMocks === 'boolean') {
    return opcoes.useMocks;
  }
  return Boolean(env.useMocks);
}

function montarQueryRelatorio({ area = 'TODAS', area_codigo, mesAno, mes_ano } = {}) {
  const params = new URLSearchParams();
  const areaValor = area_codigo ?? area;
  const mesValor = mes_ano ?? mesAno;
  if (area_codigo && area_codigo !== 'TODAS') {
    params.set('area_codigo', area_codigo);
  } else if (areaValor && areaValor !== 'TODAS') {
    params.set('area', areaValor);
  }
  if (mesValor) params.set('mes_ano', mesValor);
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

export async function getRelatorioOcupacao(filtros = {}, opcoes = {}) {
  const { area = 'TODAS', area_codigo } = filtros;
  const areaEfetiva = area_codigo ?? area;
  if (!deveUsarMocks(opcoes)) {
    const query = montarQueryRelatorio(filtros);
    const res = await get(`/api/relatorios/ocupacao${query}`);
    return res?.data ?? res;
  }

  const result = {
    ...MOCK_RELATORIO,
    ocupacaoGeral: { ...MOCK_RELATORIO.ocupacaoGeral },
    docentesTop: [...MOCK_RELATORIO.docentesTop],
    horariosPico: [...MOCK_RELATORIO.horariosPico],
  };
  if (areaEfetiva === 'SAUDE') {
    result.ocupacaoGeral.percentual = result.ocupacaoGeral.saude;
    result.horasReservadas = 301;
  } else if (areaEfetiva === 'TI') {
    result.ocupacaoGeral.percentual = result.ocupacaoGeral.tecnologia;
    result.horasReservadas = 185;
  }
  return mockResponse(result);
}

export async function getMetricas(filtros = {}, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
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

  return mockResponse({
    ...MOCK_METRICAS,
    porStatus: normalizarPorStatus(MOCK_METRICAS.porStatus),
  });
}

export async function exportarRelatorio(filtros = {}, opcoes = {}) {
  const { mesAno, mes_ano } = filtros;
  const mesEfetivo = mes_ano ?? mesAno;
  const nomeArquivo = `relatorio-reservas-${mesEfetivo || 'mes'}.csv`;
  let blob;
  if (!deveUsarMocks(opcoes)) {
    const query = montarQueryRelatorio(filtros);
    blob = await getBlob(`/api/relatorios/exportar${query}`);
  } else {
    const conteudoMock =
      '\uFEFFCodigo;Data;Hora Inicio;Hora Fim;Laboratorio;Area;Docente;Curso;Disciplina;Qtd Alunos;Status\n' +
      'SAU-2026-00001;2026-11-20;08:00;09:40;Anatomia 1;SAUDE;Prof. Diego;Enfermagem;Semiologia;35;APROVADA\n';
    blob = new Blob([conteudoMock], { type: 'text/csv;charset=utf-8;' });
  }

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
