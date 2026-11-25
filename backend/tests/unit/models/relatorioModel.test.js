import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const relatorioModel = await import('../../../src/models/relatorioModel.js');

describe('relatorioModel', () => {
  it('getHorasPorArea consulta horas e laboratórios ativos por área no mês', async () => {
    query.mockResolvedValueOnce([
      { area_codigo: 'SAUDE', total_laboratorios: 2, horas_reservadas: 40 },
    ]);

    const rows = await relatorioModel.getHorasPorArea({ mes_ano: '2026-11' });

    expect(rows).toHaveLength(1);
    expect(query).toHaveBeenCalledWith(expect.stringMatching(/FROM areas a/), ['2026-11']);
  });

  it('getDocentesTop filtra por mês e opcionalmente por área', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await relatorioModel.getDocentesTop({ mes_ano: '2026-11' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11']);

    await relatorioModel.getDocentesTop({ mes_ano: '2026-11', area_codigo: 'SAUDE' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11', 'SAUDE']);
  });

  it('getHorariosPico filtra por mês e opcionalmente por área', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await relatorioModel.getHorariosPico({ mes_ano: '2026-11' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11']);

    await relatorioModel.getHorariosPico({ mes_ano: '2026-11', area_codigo: 'TI' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11', 'TI']);
  });

  it('getContagemPorStatus e getTempoMedioAprovacao aplicam filtro de área quando informado', async () => {
    query
      .mockResolvedValueOnce([{ status: 'APROVADA', total: 3 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ tempo_medio_horas: 2.5 }])
      .mockResolvedValueOnce([]);

    await relatorioModel.getContagemPorStatus({ mes_ano: '2026-11', area_codigo: 'SAUDE' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11', 'SAUDE']);

    await relatorioModel.getContagemPorStatus({ mes_ano: '2026-11' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11']);

    await expect(
      relatorioModel.getTempoMedioAprovacao({ mes_ano: '2026-11', area_codigo: 'TI' }),
    ).resolves.toBe(2.5);
    expect(query.mock.calls[2][1]).toEqual(['2026-11', 'TI']);

    await expect(relatorioModel.getTempoMedioAprovacao({ mes_ano: '2026-11' })).resolves.toBeNull();
  });

  it('getDadosExportacao busca reservas do mês com e sem filtro de área', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await relatorioModel.getDadosExportacao({ mes_ano: '2026-11' });
    expect(query.mock.calls[0][1]).toEqual(['2026-11']);

    await relatorioModel.getDadosExportacao({ mes_ano: '2026-11', area_codigo: 'SAUDE' });
    expect(query.mock.calls[1][1]).toEqual(['2026-11', 'SAUDE']);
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
    expect(query.mock.calls[0][1]).toEqual([2, '2026-11']);

    await relatorioModel.getDocentesTop({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[1][1]).toEqual(['2026-11', 2]);

    await relatorioModel.getHorariosPico({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[2][1]).toEqual(['2026-11', 2]);

    await relatorioModel.getContagemPorStatus({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[3][1]).toEqual(['2026-11', 2]);

    await relatorioModel.getTempoMedioAprovacao({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[4][1]).toEqual(['2026-11', 2]);

    await relatorioModel.getDadosExportacao({ mes_ano: '2026-11', unidade_id: 2 });
    expect(query.mock.calls[5][1]).toEqual(['2026-11', 2]);
  });
});
