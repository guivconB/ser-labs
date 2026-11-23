import { jest } from '@jest/globals';
import { buildLaboratorio } from '../../helpers/factories.js';

// Só a função `query` é falsa: o teste confere o SQL e os parâmetros enviados ao banco.
jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const laboratorioModel = await import('../../../src/models/laboratorioModel.js');
const areaModel = await import('../../../src/models/areaModel.js');

// Linha como o MySQL devolve: BOOLEAN vem como 0/1.
const linhaDoBanco = (overrides = {}) => ({ ...buildLaboratorio(), ativo: 1, ...overrides });

const sqlDaChamada = (n = 0) => query.mock.calls[n][0];
const paramsDaChamada = (n = 0) => query.mock.calls[n][1];

describe('laboratorioModel', () => {
  describe('create', () => {
    it('insere com os opcionais como NULL e devolve o laboratório recém-criado', async () => {
      query.mockResolvedValueOnce({ insertId: 7 }).mockResolvedValueOnce([linhaDoBanco({ id: 7 })]);

      const result = await laboratorioModel.create({
        area_id: 2,
        nome: 'Lab TI 1',
        capacidade: 40,
      });

      expect(sqlDaChamada(0)).toMatch(/INSERT INTO laboratorios/);
      expect(paramsDaChamada(0)).toEqual([2, 'Lab TI 1', null, 40, null]);
      expect(paramsDaChamada(1)).toEqual([7]);
      expect(result).toEqual(buildLaboratorio({ id: 7 }));
    });

    it('insere unidade_id explícito quando fornecido', async () => {
      query
        .mockResolvedValueOnce({ insertId: 8 })
        .mockResolvedValueOnce([linhaDoBanco({ id: 8, unidade_id: 2 })]);

      const result = await laboratorioModel.create({
        unidade_id: 2,
        area_id: 1,
        nome: 'Lab Manaus',
        capacidade: 30,
      });

      expect(sqlDaChamada(0)).toMatch(/INSERT INTO laboratorios \(unidade_id,/);
      expect(paramsDaChamada(0)).toEqual([2, 1, 'Lab Manaus', null, 30, null]);
      expect(result).toMatchObject({ id: 8, unidade_id: 2 });
    });
  });

  describe('findAll', () => {
    it('sem filtros não monta WHERE', async () => {
      query.mockResolvedValueOnce([]);

      await laboratorioModel.findAll();

      expect(sqlDaChamada()).not.toMatch(/WHERE/);
      expect(paramsDaChamada()).toEqual([]);
    });

    it('combina area_id e ativo com AND, na ordem dos parâmetros', async () => {
      query.mockResolvedValueOnce([linhaDoBanco({ ativo: 0 })]);

      const result = await laboratorioModel.findAll({ area_id: 1, ativo: false });

      expect(sqlDaChamada()).toMatch(/WHERE l\.area_id = \? AND l\.ativo = \?/);
      expect(paramsDaChamada()).toEqual([1, false]);
      expect(result).toEqual([buildLaboratorio({ ativo: false })]);
    });

    it('traz o código da área junto com o laboratório', async () => {
      query.mockResolvedValueOnce([]);

      await laboratorioModel.findAll();

      expect(sqlDaChamada()).toMatch(/a\.codigo AS area_codigo/);
      expect(sqlDaChamada()).toMatch(/JOIN areas a ON a\.id = l\.area_id/);
    });

    it('aceita só o filtro de ativo e também filtra por unidade_id', async () => {
      query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

      await laboratorioModel.findAll({ ativo: true });
      expect(sqlDaChamada(0)).toMatch(/WHERE l\.ativo = \?/);
      expect(paramsDaChamada(0)).toEqual([true]);

      await laboratorioModel.findAll({ unidade_id: 2, ativo: true });
      expect(sqlDaChamada(1)).toMatch(/l\.unidade_id = \?/);
      expect(paramsDaChamada(1)).toEqual([2, true]);
    });
  });

  describe('escopo por unidade em findById, deactivateById, reactivateById e findLiveStatus', () => {
    it('filtra por unidadeId quando informado', async () => {
      query
        .mockResolvedValueOnce([linhaDoBanco({ id: 5, unidade_id: 2 })])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce([{ laboratorio_id: 5 }]);

      await expect(laboratorioModel.findById(5, 2)).resolves.toMatchObject({
        id: 5,
        unidade_id: 2,
      });
      await expect(laboratorioModel.findById(5, 99)).resolves.toBeNull();
      await expect(laboratorioModel.deactivateById(5, 2)).resolves.toBe(true);
      await expect(laboratorioModel.reactivateById(5, 2)).resolves.toBe(true);
      await expect(laboratorioModel.findLiveStatus(2)).resolves.toEqual([{ laboratorio_id: 5 }]);
    });
  });

  describe('findById', () => {
    it('devolve o laboratório encontrado, com ativo em boolean', async () => {
      query.mockResolvedValueOnce([linhaDoBanco()]);

      await expect(laboratorioModel.findById(5)).resolves.toEqual(buildLaboratorio());
      expect(sqlDaChamada()).toMatch(/WHERE l\.id = \?/);
      expect(paramsDaChamada()).toEqual([5]);
    });

    it('devolve null quando não existe', async () => {
      query.mockResolvedValueOnce([]);

      await expect(laboratorioModel.findById(999)).resolves.toBeNull();
    });
  });

  describe('findEquipamentos', () => {
    it('busca os equipamentos do laboratório, sem os inativos, em ordem alfabética', async () => {
      const equipamentos = [
        { id: 1, nome: 'Projetor', descricao: null, quantidade: 1, estado: 'OPERACIONAL' },
      ];
      query.mockResolvedValueOnce(equipamentos);

      await expect(laboratorioModel.findEquipamentos(5)).resolves.toEqual(equipamentos);
      expect(sqlDaChamada()).toMatch(/FROM equipamentos/);
      expect(sqlDaChamada()).toMatch(/laboratorio_id = \?/);
      expect(sqlDaChamada()).toMatch(/estado <> 'INATIVO'/);
      expect(sqlDaChamada()).toMatch(/ORDER BY nome/);
      expect(paramsDaChamada()).toEqual([5]);
    });
  });

  describe('updateById', () => {
    it('atualiza os campos editáveis (sem a área) e devolve o laboratório atualizado', async () => {
      query
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce([linhaDoBanco({ nome: 'Novo nome' })]);

      const result = await laboratorioModel.updateById(5, {
        area_id: 1,
        nome: 'Novo nome',
        capacidade: 30,
      });

      expect(sqlDaChamada(0)).toMatch(/UPDATE laboratorios/);
      expect(sqlDaChamada(0)).not.toMatch(/area_id/);
      expect(paramsDaChamada(0)).toEqual(['Novo nome', null, 30, null, 5]);
      expect(result).toEqual(buildLaboratorio({ nome: 'Novo nome' }));
    });
  });

  describe('deactivateById', () => {
    it.each([
      [1, true],
      [0, false],
    ])('com affectedRows = %i devolve %s', async (affectedRows, esperado) => {
      query.mockResolvedValueOnce({ affectedRows });

      await expect(laboratorioModel.deactivateById(5)).resolves.toBe(esperado);
      expect(sqlDaChamada()).toMatch(/SET ativo = FALSE/);
      expect(paramsDaChamada()).toEqual([5]);
    });
  });

  describe('reactivateById', () => {
    it.each([
      [1, true],
      [0, false],
    ])('com affectedRows = %i devolve %s', async (affectedRows, esperado) => {
      query.mockResolvedValueOnce({ affectedRows });

      await expect(laboratorioModel.reactivateById(5)).resolves.toBe(esperado);
      expect(sqlDaChamada()).toMatch(/SET ativo = TRUE/);
      expect(sqlDaChamada()).toMatch(/ativo = FALSE/);
      expect(paramsDaChamada()).toEqual([5]);
    });
  });

  describe('status ao vivo e dashboard', () => {
    it('findLiveStatus consulta laboratórios ativos em tempo real', async () => {
      query.mockResolvedValueOnce([{ laboratorio_id: 1 }]);
      await expect(laboratorioModel.findLiveStatus()).resolves.toEqual([{ laboratorio_id: 1 }]);
      expect(sqlDaChamada()).toMatch(/CURDATE\(\)/);
      expect(sqlDaChamada()).toMatch(/CURTIME\(\)/);
      expect(sqlDaChamada()).toMatch(/uso_laboratorio/);
    });

    it('countAgendamentosPeriodo, findProfessoresFrequentes, findHorariosMaisSolicitados e findAgendamentosSemana', async () => {
      query
        .mockResolvedValueOnce([{ total: 5 }])
        .mockResolvedValueOnce([{ docente_id: 2, docente_nome: 'Prof', total: 3 }])
        .mockResolvedValueOnce([{ hora_inicio: '18:30', total: 2 }])
        .mockResolvedValueOnce([{ reserva_id: 9 }]);

      const periodo = { inicio: '2026-11-01', fim: '2026-11-30' };
      const semana = { inicioSemana: '2026-11-09', fimSemana: '2026-11-14' };

      await expect(laboratorioModel.countAgendamentosPeriodo(5, periodo)).resolves.toBe(5);
      await expect(laboratorioModel.findProfessoresFrequentes(5, periodo)).resolves.toHaveLength(1);
      await expect(laboratorioModel.findHorariosMaisSolicitados(5, periodo)).resolves.toHaveLength(
        1,
      );
      await expect(laboratorioModel.findAgendamentosSemana(5, semana)).resolves.toHaveLength(1);
    });
  });
});

describe('areaModel', () => {
  it('findAll lista as áreas ordenadas por id', async () => {
    const rows = [{ id: 1, codigo: 'SAUDE' }];
    query.mockResolvedValueOnce(rows);

    await expect(areaModel.findAll()).resolves.toBe(rows);
    expect(sqlDaChamada()).toMatch(/FROM areas ORDER BY id/);
  });
});
