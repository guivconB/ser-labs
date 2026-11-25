import {
  descreverJanela,
  nomeArquivoRelatorio,
  PERIODOS_RELATORIO,
  primeiroMesDaJanela,
} from './periodo.js';

describe('periodo do relatório', () => {
  it('aceita janelas de 1, 3 e 6 meses', () => {
    expect(PERIODOS_RELATORIO).toEqual([1, 3, 6]);
  });

  it('calcula o primeiro mês da janela, inclusive virando o ano', () => {
    expect(primeiroMesDaJanela('2026-11', 1)).toBe('2026-11');
    expect(primeiroMesDaJanela('2026-11', 3)).toBe('2026-09');
    expect(primeiroMesDaJanela('2026-02', 6)).toBe('2025-09');
  });

  it('descreve a janela em texto curto', () => {
    expect(descreverJanela('2026-11', 1)).toBe('nov/2026');
    expect(descreverJanela('2027-01', 3)).toBe('nov/2026 a jan/2027');
    expect(descreverJanela('', 3)).toBe('');
  });

  it('usa o mesmo nome de arquivo CSV que o backend', () => {
    expect(nomeArquivoRelatorio('2026-11', 1)).toBe('relatorio-reservas-2026-11.csv');
    expect(nomeArquivoRelatorio('2026-11', 6)).toBe('relatorio-reservas-2026-06-a-2026-11.csv');
  });

  it('lida com mesAno ou meses inválidos sem gerar NaN ou undefined', () => {
    expect(primeiroMesDaJanela('invalido', 3)).toBe('');
    expect(primeiroMesDaJanela('2026-13', 3)).toBe('');
    expect(primeiroMesDaJanela('2026-11', 0)).toBe('2026-11');
    expect(primeiroMesDaJanela('2026-11', 'abc')).toBe('2026-11');

    expect(descreverJanela('invalido', 3)).toBe('');
    expect(descreverJanela('2026-13', 3)).toBe('');
    expect(descreverJanela('2026-11', -2)).toBe('nov/2026');

    expect(nomeArquivoRelatorio('invalido', 3)).toBe('relatorio-reservas-mes.csv');
    expect(nomeArquivoRelatorio('2026-11', 'abc')).toBe('relatorio-reservas-2026-11.csv');
  });
});
