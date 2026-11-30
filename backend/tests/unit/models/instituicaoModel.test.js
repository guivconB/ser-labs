import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: { query: jest.fn(), execute: jest.fn(), end: jest.fn() },
}));

const { query } = await import('../../../src/config/db.js');
const instituicaoModel = await import('../../../src/models/instituicaoModel.js');

describe('instituicaoModel', () => {
  beforeEach(() => {
    query.mockReset();
  });

  it('findAll lista todas ou filtra por ativo', async () => {
    query
      .mockResolvedValueOnce([{ id: 1, codigo: 'SER', nome: 'Ser', ativo: 1 }])
      .mockResolvedValueOnce([{ id: 2, codigo: 'INA', nome: 'Inativa', ativo: 0 }]);

    const todas = await instituicaoModel.findAll();
    expect(todas[0].ativo).toBe(true);

    const inativas = await instituicaoModel.findAll({ ativo: false });
    expect(inativas[0].ativo).toBe(false);
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('WHERE ativo = ?'), [false]);
  });

  it('findById retorna instituição ou null', async () => {
    query.mockResolvedValueOnce([{ id: 1, codigo: 'SER', ativo: 1 }]).mockResolvedValueOnce([]);

    expect(await instituicaoModel.findById(1)).toMatchObject({ id: 1, ativo: true });
    expect(await instituicaoModel.findById(99)).toBeNull();
  });

  it('create e updateById persistem e retornam registro atualizado', async () => {
    query
      .mockResolvedValueOnce({ insertId: 5 })
      .mockResolvedValueOnce([{ id: 5, codigo: 'UNI', nome: 'Uni', ativo: 1 }])
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce([{ id: 5, codigo: 'UNI', nome: 'Uni 2', ativo: 0 }]);

    const created = await instituicaoModel.create({
      codigo: 'UNI',
      nome: 'Uni',
      cnpj: null,
      dominio_email: 'uni.edu.br',
    });
    expect(created.id).toBe(5);

    const updated = await instituicaoModel.updateById(5, {
      codigo: 'UNI',
      nome: 'Uni 2',
      ativo: false,
    });
    expect(updated).toMatchObject({ nome: 'Uni 2', ativo: false });
  });

  it('countActiveUnidades retorna total numérico', async () => {
    query.mockResolvedValueOnce([{ total: 3 }]);
    expect(await instituicaoModel.countActiveUnidades(1)).toBe(3);

    query.mockResolvedValueOnce([]);
    expect(await instituicaoModel.countActiveUnidades(1)).toBe(0);
  });
});
