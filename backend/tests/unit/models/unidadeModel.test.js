import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const unidadeModel = await import('../../../src/models/unidadeModel.js');

const rowUnidade = (overrides = {}) => ({
  id: 1,
  instituicao_id: 1,
  instituicao_codigo: 'SER',
  instituicao_nome: 'Ser Educacional / UNINASSAU',
  codigo: 'AJU',
  nome: 'Unidade Aracaju',
  cidade: 'Aracaju',
  uf: 'SE',
  timezone: 'America/Maceio',
  ativo: 1,
  ...overrides,
});

describe('unidadeModel', () => {
  it('findAll lista todas ou filtra por ativo e converte ativo para boolean', async () => {
    query.mockResolvedValueOnce([rowUnidade()]).mockResolvedValueOnce([rowUnidade({ ativo: 0 })]);

    const all = await unidadeModel.findAll();
    expect(all[0].ativo).toBe(true);
    expect(query.mock.calls[0][1]).toEqual([]);

    const inactive = await unidadeModel.findAll({ ativo: false });
    expect(inactive[0].ativo).toBe(false);
    expect(query.mock.calls[1][1]).toEqual([false]);
  });

  it('findById retorna a unidade encontrada ou null', async () => {
    query.mockResolvedValueOnce([rowUnidade({ id: 2, codigo: 'MAO' })]).mockResolvedValueOnce([]);

    await expect(unidadeModel.findById(2)).resolves.toMatchObject({
      id: 2,
      codigo: 'MAO',
      ativo: true,
    });
    await expect(unidadeModel.findById(99)).resolves.toBeNull();
  });

  it('findByUsuario retorna vínculos de usuario_unidades ou faz fallback para usuarios.unidade_id', async () => {
    query.mockResolvedValueOnce([{ ...rowUnidade(), perfil: 'DOCENTE', area_id: null, padrao: 1 }]);

    const linked = await unidadeModel.findByUsuario(3);
    expect(linked).toEqual([
      expect.objectContaining({ id: 1, codigo: 'AJU', padrao: true, ativo: true }),
    ]);

    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { ...rowUnidade(), perfil: 'COORDENACAO', area_id: null, padrao: 1 },
      ]);

    const fallback = await unidadeModel.findByUsuario(1);
    expect(fallback).toEqual([
      expect.objectContaining({ id: 1, perfil: 'COORDENACAO', padrao: true }),
    ]);
  });

  it('create e updateById gravam e retornam a unidade atualizada', async () => {
    query
      .mockResolvedValueOnce({ insertId: 2 })
      .mockResolvedValueOnce([
        rowUnidade({ id: 2, codigo: 'MAO', nome: 'Unidade Manaus', timezone: 'America/Manaus' }),
      ]);

    const created = await unidadeModel.create({
      codigo: 'MAO',
      nome: 'Unidade Manaus',
      cidade: 'Manaus',
      uf: 'AM',
      timezone: 'America/Manaus',
    });

    expect(created).toMatchObject({ id: 2, codigo: 'MAO', timezone: 'America/Manaus' });

    query
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce([
        rowUnidade({ id: 2, codigo: 'MAO', nome: 'Manaus Centro', ativo: 0 }),
      ]);

    const updated = await unidadeModel.updateById(2, {
      codigo: 'MAO',
      nome: 'Manaus Centro',
      cidade: 'Manaus',
      uf: 'AM',
      timezone: 'America/Manaus',
      ativo: false,
    });

    expect(updated).toMatchObject({ id: 2, nome: 'Manaus Centro', ativo: false });
  });

  it('findByCoordenacao, contagens de bloqueio e gestão de vínculos', async () => {
    query
      .mockResolvedValueOnce([{ id: 1, codigo: 'AJU', ativo: 1 }])
      .mockResolvedValueOnce([{ total: 4 }])
      .mockResolvedValueOnce([{ total: 2 }])
      .mockResolvedValueOnce([
        { id: 10, usuario_id: 3, unidade_id: 1, padrao: 1, ativo: 1, usuario_ativo: 1 },
      ])
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce([{ id: 10, usuario_id: 3, unidade_id: 1, padrao: 0, ativo: 1 }])
      .mockResolvedValueOnce({ affectedRows: 1 });

    const coords = await unidadeModel.findByCoordenacao(1, { ativo: true });
    expect(coords[0]).toMatchObject({ id: 1, ativo: true });

    expect(await unidadeModel.countFutureActiveReservations(1, '2026-11-26')).toBe(4);
    expect(await unidadeModel.countActiveUserLinks(1)).toBe(2);

    const vinculos = await unidadeModel.findVinculos(1);
    expect(vinculos[0]).toMatchObject({ padrao: true, ativo: true, usuario_ativo: true });

    const saved = await unidadeModel.upsertVinculo({
      unidade_id: 1,
      usuario_id: 3,
      perfil: 'DOCENTE',
    });
    expect(saved).toMatchObject({ usuario_id: 3, padrao: false, ativo: true });

    expect(await unidadeModel.deactivateVinculo(1, 3)).toBe(true);
  });
});
