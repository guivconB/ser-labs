import { get, mockResponse } from '@/shared/api';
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

export function getRelatorioOcupacao({ area = 'TODAS', mesAno } = {}) {
  if (!env.useMocks) {
    const params = new URLSearchParams();
    if (area !== 'TODAS') params.set('area', area);
    if (mesAno) params.set('mes_ano', mesAno);
    const query = params.toString();
    return get(`/api/relatorios/ocupacao${query ? `?${query}` : ''}`);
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
