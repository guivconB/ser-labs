import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
}));

const { query } = await import('../../../src/config/db.js');
const auditLogModel = await import('../../../src/models/auditLogModel.js');

describe('auditLogModel', () => {
  it('cria registro na tabela audit_logs', async () => {
    query.mockResolvedValue({ insertId: 12 });

    const res = await auditLogModel.create({
      unidade_id: 1,
      usuario_id: 3,
      acao: 'CREATE_USER',
      entidade: 'usuarios',
      entidade_id: 9,
      detalhes: { perfil: 'DOCENTE' },
    });

    expect(res).toEqual({ id: 12 });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO audit_logs'), [
      1,
      3,
      'CREATE_USER',
      'usuarios',
      9,
      '{"perfil":"DOCENTE"}',
    ]);
  });

  it('lista logs filtrando por unidadeId ou globalmente', async () => {
    query.mockResolvedValue([{ id: 1, acao: 'CREATE_USER' }]);

    const comUnidade = await auditLogModel.findAll({ unidadeId: 2, limit: 20 });
    expect(comUnidade).toEqual([{ id: 1, acao: 'CREATE_USER' }]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('WHERE al.unidade_id = ?'), [2, 20]);

    const semUnidade = await auditLogModel.findAll({ limit: 500 });
    expect(semUnidade).toEqual([{ id: 1, acao: 'CREATE_USER' }]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('FROM audit_logs al'), [200]);
  });
});
