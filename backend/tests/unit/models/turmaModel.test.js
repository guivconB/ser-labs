import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const turmaModel = await import('../../../src/models/turmaModel.js');

describe('turmaModel', () => {
  it('consulta turmas ativas do docente', async () => {
    query.mockResolvedValue([]);

    await turmaModel.findMine(3);

    expect(query).toHaveBeenCalledWith(expect.stringContaining('docente_id = ?'), [3]);
    expect(query.mock.calls[0][0]).toMatch(/ativo = TRUE/);
  });

  it('lista todas as turmas', async () => {
    query.mockResolvedValue([]);
    await turmaModel.findAll();
    expect(query.mock.calls[0][0]).toMatch(/ORDER BY curso, turma/);
  });

  it('insere e busca a turma criada', async () => {
    const data = {
      docente_id: 3,
      curso: 'TI',
      disciplina: null,
      periodo: null,
      turma: 'A',
      qtd_alunos: 20,
      lider: null,
      turno: null,
      modalidade: null,
      horario: null,
      dias_semana: null,
    };
    query.mockResolvedValueOnce({ insertId: 8 }).mockResolvedValueOnce([{ id: 8 }]);

    await expect(turmaModel.create(data)).resolves.toEqual({ id: 8 });
    expect(query.mock.calls[0][1]).toEqual(Object.values(data));
    expect(query.mock.calls[1][1]).toEqual([8]);
  });

  it('atualiza, busca por id e remove logicamente', async () => {
    const data = {
      docente_id: 3,
      curso: 'TI',
      disciplina: null,
      periodo: null,
      turma: 'A',
      qtd_alunos: 20,
      lider: null,
      turno: null,
      modalidade: null,
      horario: null,
      dias_semana: null,
      ativo: false,
    };
    query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce([{ id: 8, ativo: false }])
      .mockResolvedValueOnce([{ id: 8 }])
      .mockResolvedValueOnce({ affectedRows: 1 });

    await expect(turmaModel.update(8, data)).resolves.toEqual({ id: 8, ativo: false });
    await expect(turmaModel.findById(8)).resolves.toEqual({ id: 8 });
    await expect(turmaModel.remove(8)).resolves.toBe(true);
    expect(query.mock.calls[0][1]).toEqual([...Object.values(data), 8]);
  });

  it('filtra e grava unidade_id quando informado em findMine, findAll, create, findById e remove', async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({ insertId: 9 })
      .mockResolvedValueOnce([{ id: 9, unidade_id: 2 }])
      .mockResolvedValueOnce([{ id: 9, unidade_id: 2 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({ affectedRows: 1 });

    await turmaModel.findMine(3, 2);
    expect(query.mock.calls[0][1]).toEqual([3, 2]);

    await turmaModel.findAll(2);
    expect(query.mock.calls[1][1]).toEqual([2]);

    await expect(
      turmaModel.create({
        unidade_id: 2,
        docente_id: 3,
        curso: 'TI',
        disciplina: null,
        periodo: null,
        turma: 'B',
        qtd_alunos: 25,
        lider: null,
        turno: null,
        modalidade: null,
        horario: null,
        dias_semana: null,
      }),
    ).resolves.toEqual({ id: 9, unidade_id: 2 });

    await expect(turmaModel.findById(9, 2)).resolves.toEqual({ id: 9, unidade_id: 2 });
    await expect(turmaModel.findById(9, 99)).resolves.toBeNull();
    await expect(turmaModel.remove(9, 2)).resolves.toBe(true);
  });
});
