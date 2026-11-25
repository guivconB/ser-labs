import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const model = await import('../../../src/models/equipamentoModel.js');

describe('equipamentoModel', () => {
  beforeEach(() => {
    query.mockReset();
  });

  it('findAll aplica filtros opcionais de unidade, laboratorio, area e estado', async () => {
    query.mockResolvedValueOnce([{ id: 1, nome: 'Microscópio' }]);

    const res = await model.findAll({
      unidade_id: 2,
      laboratorio_id: 5,
      area_id: 1,
      estado: 'OPERACIONAL',
    });

    expect(res).toEqual([{ id: 1, nome: 'Microscópio' }]);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('l.unidade_id = ?');
    expect(sql).toContain('e.laboratorio_id = ?');
    expect(sql).toContain('l.area_id = ?');
    expect(sql).toContain('e.estado = ?');
    expect(params).toEqual([2, 5, 1, 'OPERACIONAL']);
  });

  it('findByLaboratorio e findById consultam corretamente', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 7 }])
      .mockResolvedValueOnce([]);

    await model.findByLaboratorio(5, 1);
    await expect(model.findById(7, 1)).resolves.toEqual({ id: 7 });
    await expect(model.findById(99)).resolves.toBeNull();
  });

  it('create e updateById inserem/atualizam e retornam o registro', async () => {
    query
      .mockResolvedValueOnce({ insertId: 15 })
      .mockResolvedValueOnce([{ id: 15, nome: 'Maca' }])
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce([{ id: 15, nome: 'Maca Nova' }]);

    const created = await model.create({
      laboratorio_id: 5,
      nome: 'Maca',
      quantidade: 2,
      estado: 'OPERACIONAL',
      atualizado_por: 1,
    });
    expect(created).toEqual({ id: 15, nome: 'Maca' });

    const updated = await model.updateById(15, {
      nome: 'Maca Nova',
      quantidade: 3,
      estado: 'EM_MANUTENCAO',
      atualizado_por: 1,
    });
    expect(updated).toEqual({ id: 15, nome: 'Maca Nova' });
  });

  it('hasOcorrencias, deleteById e inactivateById funcionam corretamente', async () => {
    query
      .mockResolvedValueOnce([{ 1: 1 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce([{ id: 15, estado: 'INATIVO' }]);

    await expect(model.hasOcorrencias(15)).resolves.toBe(true);
    await expect(model.hasOcorrencias(16)).resolves.toBe(false);
    await expect(model.deleteById(16)).resolves.toBe(true);
    await expect(model.inactivateById(15, 2)).resolves.toEqual({ id: 15, estado: 'INATIVO' });
  });

  it('findBancadaById retorna a bancada ou null', async () => {
    query.mockResolvedValueOnce([{ id: 3, laboratorio_id: 5 }]).mockResolvedValueOnce([]);

    await expect(model.findBancadaById(3)).resolves.toEqual({ id: 3, laboratorio_id: 5 });
    await expect(model.findBancadaById(99)).resolves.toBeNull();
  });
});
