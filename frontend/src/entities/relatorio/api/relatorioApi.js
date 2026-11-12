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

export async function getRelatorioOcupacao({ area = 'TODAS', mesAno } = {}, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const params = new URLSearchParams();
    if (area && area !== 'TODAS') params.set('area', area);
    if (mesAno) params.set('mes_ano', mesAno);
    const query = params.toString();
    const res = await get(`/api/relatorios/ocupacao${query ? `?${query}` : ''}`);
    return res?.data ?? res;
  }

  const result = {
    ...MOCK_RELATORIO,
    ocupacaoGeral: { ...MOCK_RELATORIO.ocupacaoGeral },
    docentesTop: [...MOCK_RELATORIO.docentesTop],
    horariosPico: [...MOCK_RELATORIO.horariosPico],
  };
  if (area === 'SAUDE') {
    result.ocupacaoGeral.percentual = result.ocupacaoGeral.saude;
    result.horasReservadas = 301;
  } else if (area === 'TI') {
    result.ocupacaoGeral.percentual = result.ocupacaoGeral.tecnologia;
    result.horasReservadas = 185;
  }
  return mockResponse(result);
}

export async function getMetricas({ area = 'TODAS', mesAno } = {}, opcoes = {}) {
  if (!deveUsarMocks(opcoes)) {
    const params = new URLSearchParams();
    if (area && area !== 'TODAS') params.set('area', area);
    if (mesAno) params.set('mes_ano', mesAno);
    const query = params.toString();
    const res = await get(`/api/relatorios/metricas${query ? `?${query}` : ''}`);
    return res?.data ?? res;
  }

  return mockResponse(MOCK_METRICAS);
}

export async function exportarRelatorio({ area = 'TODAS', mesAno } = {}, opcoes = {}) {
  const nomeArquivo = `relatorio-reservas-${mesAno || 'mes'}.csv`;
  let blob;
  if (!deveUsarMocks(opcoes)) {
    const params = new URLSearchParams();
    if (area && area !== 'TODAS') params.set('area', area);
    if (mesAno) params.set('mes_ano', mesAno);
    const query = params.toString();
    blob = await getBlob(`/api/relatorios/exportar${query ? `?${query}` : ''}`);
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
