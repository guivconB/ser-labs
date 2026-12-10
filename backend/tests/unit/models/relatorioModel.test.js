import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const relatorioModel = await import('../../../src/models/relatorioModel.js');

describe('relatorioModel', () => {
  it.each([
    ['2026-11', 1, ['2026-11-01', '2026-12-01']],
    ['2026-11', 3, ['2026-09-01', '2026-12-01']],
    ['2026-12', 1, ['2026-12-01', '2027-01-01']],
    ['2026-02', 6, ['2025-09-01', '2026-03-01']],
  ])('intervaloDoPeriodo(%s, %i) cobre os meses da janela', (mesAno, meses, esperado) => {
    expect(relatorioModel.intervaloDoPeriodo(mesAno, meses)).toEqual(esperado);
  });

  it('usa a janela de meses no filtro de datas das consultas', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await relatorioModel.getDocentesTop({ mes_ano: '2026-11', meses: 6, area_codigo: 'TI' });
    expect(query.mock.calls[0][0]).toMatch(/rb\.data >= \?/);
    expect(query.mock.calls[0][1]).toEqual(['2026-06-01', '2026-12-01', 'TI']);

    await relatorioModel.getHorasPorArea({ mes_ano: '2026-11', meses: 3, unidade_id: 2 });
    expect(query.mock.calls[1][1]).toEqual([2, '2026-09-01', '2026-12-01']);
  });

  it('getHorasPorArea consulta horas e laboratórios ativos por área no mês', async () => {
    query.mockResolvedValueOnce([
      { area_codigo: 'SAUDE', total_laboratorios: 2, horas_reservadas: 40 },
    ]);

    const rows = await relatorioModel.getHorasPorArea({ mes_ano: '2026-11' });

    expect(rows).toHaveLength(1);
    expect(query).toHaveBeenCalledWith(expect.stringMatching(/FROM areas a/), [
      '2026-11-01',
      '2026-12-01',
    ]);
  });

  it('getDocentesTop filtra por mês e opcionalmente por área', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await relatorioModel.getDocentesTop({ mes_ano: '2026-11' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11-01', '2026-12-01']);

    await relatorioModel.getDocentesTop({ mes_ano: '2026-11', area_codigo: 'SAUDE' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11-01', '2026-12-01', 'SAUDE']);
  });

  it('getHorariosPico filtra por mês e opcionalmente por área', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await relatorioModel.getHorariosPico({ mes_ano: '2026-11' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11-01', '2026-12-01']);

    await relatorioModel.getHorariosPico({ mes_ano: '2026-11', area_codigo: 'TI' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11-01', '2026-12-01', 'TI']);
  });

  it('getContagemPorStatus e getTempoMedioAprovacao aplicam filtro de área quando informado', async () => {
    query
      .mockResolvedValueOnce([{ status: 'APROVADA', total: 3 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ tempo_medio_horas: 2.5 }])
      .mockResolvedValueOnce([]);

    await relatorioModel.getContagemPorStatus({ mes_ano: '2026-11', area_codigo: 'SAUDE' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11-01', '2026-12-01', 'SAUDE']);

    await relatorioModel.getContagemPorStatus({ mes_ano: '2026-11' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11-01', '2026-12-01']);

    await expect(
      relatorioModel.getTempoMedioAprovacao({ mes_ano: '2026-11', area_codigo: 'TI' }),
    ).resolves.toBe(2.5);
    expect(query.mock.calls[2][1]).toEqual(['2026-11-01', '2026-12-01', 'TI']);

    await expect(relatorioModel.getTempoMedioAprovacao({ mes_ano: '2026-11' })).resolves.toBeNull();
  });

  it('getDadosExportacao busca reservas do mês com e sem filtro de área', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await relatorioModel.getDadosExportacao({ mes_ano: '2026-11' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11-01', '2026-12-01']);

    await relatorioModel.getDadosExportacao({ mes_ano: '2026-11', area_codigo: 'SAUDE' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11-01', '2026-12-01', 'SAUDE']);
  });

  it('aplica filtro de unidade_id em todas as consultas de relatório quando informado', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ tempo_medio_horas: 1.5 }])
      .mockResolvedValueOnce([]);

    await relatorioModel.getHorasPorArea({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[0][1]).toEqual([2, '2026-11-01', '2026-12-01']);

    await relatorioModel.getDocentesTop({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[1][1]).toEqual(['2026-11-01', '2026-12-01', 2]);

    await relatorioModel.getHorariosPico({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[2][1]).toEqual(['2026-11-01', '2026-12-01', 2]);

    await relatorioModel.getContagemPorStatus({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[3][1]).toEqual(['2026-11-01', '2026-12-01', 2]);

    await relatorioModel.getTempoMedioAprovacao({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[4][1]).toEqual(['2026-11-01', '2026-12-01', 2]);

    await relatorioModel.getDadosExportacao({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[5][1]).toEqual(['2026-11-01', '2026-12-01', 2]);
  });
});
