import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/laboratorioModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  updateById: jest.fn(),
  deactivateById: jest.fn(),
}));

const laboratorioModel = await import('../../../src/models/laboratorioModel.js');
const service = await import('../../../src/services/laboratorioServices.js');

const VALIDO = { area_id: 1, nome: 'Lab de Anatomia', capacidade: 35 };

describe('laboratorioServices', () => {
  describe('validateLaboratorio', () => {
    it('normaliza os campos: tira espaços e transforma texto vazio em null', () => {
      const result = service.validateLaboratorio({
        ...VALIDO,
        nome: '  Lab de Anatomia  ',
        localizacao: '   ',
        descricao: ' Bancadas novas ',
      });

      expect(result).toEqual({
        data: {
          area_id: 1,
          nome: 'Lab de Anatomia',
          localizacao: null,
          capacidade: 35,
          descricao: 'Bancadas novas',
        },
      });
    });

    it('ignora campos que não pertencem ao laboratório', () => {
      const { data } = service.validateLaboratorio({ ...VALIDO, ativo: false, id: 99 });

      expect(data).not.toHaveProperty('ativo');
      expect(data).not.toHaveProperty('id');
    });

    it.each([
      ['sem corpo', undefined],
      ['sem nome', { area_id: 1, capacidade: 35 }],
      ['nome só com espaços', { ...VALIDO, nome: '   ' }],
      ['nome que não é texto', { ...VALIDO, nome: 123 }],
      ['sem area_id', { nome: 'Lab', capacidade: 35 }],
      ['sem capacidade', { nome: 'Lab', area_id: 1 }],
    ])('exige os obrigatórios: %s', (_caso, body) => {
      expect(service.validateLaboratorio(body)).toEqual({
        error: 'nome, area_id e capacidade são obrigatórios',
      });
    });

    it.each([
      ['nome com mais de 100 caracteres', { nome: 'a'.repeat(101) }, /nome deve ter no máximo 100/],
      ['area_id texto', { area_id: '1' }, /area_id inválido/],
      ['area_id zero', { area_id: 0 }, /area_id inválido/],
      ['capacidade zero', { capacidade: 0 }, /capacidade deve ser/],
      ['capacidade negativa', { capacidade: -5 }, /capacidade deve ser/],
      ['capacidade decimal', { capacidade: 10.5 }, /capacidade deve ser/],
      ['capacidade texto', { capacidade: '35' }, /capacidade deve ser/],
      ['capacidade acima do SMALLINT', { capacidade: 65536 }, /capacidade deve ser/],
      ['localizacao longa', { localizacao: 'x'.repeat(121) }, /localizacao deve ter no máximo/],
    ])('rejeita %s', (_caso, override, mensagem) => {
      const { error } = service.validateLaboratorio({ ...VALIDO, ...override });

      expect(error).toMatch(mensagem);
    });
  });

  describe('parseFiltros', () => {
    it.each([
      ['sem parâmetros lista só os ativos', {}, { ativo: true }],
      ['ativo=true', { ativo: 'true' }, { ativo: true }],
      ['ativo=false', { ativo: 'false' }, { ativo: false }],
      ['ativo=todos não filtra por ativo', { ativo: 'todos' }, {}],
      ['area_id vira número', { area_id: '2' }, { area_id: 2, ativo: true }],
    ])('%s', (_caso, query, filtros) => {
      expect(service.parseFiltros(query)).toEqual({ filtros });
    });

    it('sem argumento usa o padrão', () => {
      expect(service.parseFiltros()).toEqual({ filtros: { ativo: true } });
    });

    it.each([
      ['area_id texto', { area_id: 'abc' }, 'area_id inválido'],
      ['area_id zero', { area_id: '0' }, 'area_id inválido'],
      ['ativo desconhecido', { ativo: 'sim' }, 'ativo deve ser true, false ou todos'],
    ])('rejeita %s', (_caso, query, error) => {
      expect(service.parseFiltros(query)).toEqual({ error });
    });
  });

  describe('repasse ao model', () => {
    it('createLaboratorio', async () => {
      laboratorioModel.create.mockResolvedValue('criado');
      await expect(service.createLaboratorio(VALIDO)).resolves.toBe('criado');
      expect(laboratorioModel.create).toHaveBeenCalledWith(VALIDO);
    });

    it('getLaboratorios', async () => {
      laboratorioModel.findAll.mockResolvedValue([]);
      await expect(service.getLaboratorios({ ativo: true })).resolves.toEqual([]);
      expect(laboratorioModel.findAll).toHaveBeenCalledWith({ ativo: true });
    });

    it('getLaboratorioById', async () => {
      laboratorioModel.findById.mockResolvedValue(null);
      await expect(service.getLaboratorioById(3)).resolves.toBeNull();
      expect(laboratorioModel.findById).toHaveBeenCalledWith(3);
    });

    it('updateLaboratorio', async () => {
      laboratorioModel.updateById.mockResolvedValue('atualizado');
      await expect(service.updateLaboratorio(3, VALIDO)).resolves.toBe('atualizado');
      expect(laboratorioModel.updateById).toHaveBeenCalledWith(3, VALIDO);
    });

    it('deactivateLaboratorio', async () => {
      laboratorioModel.deactivateById.mockResolvedValue(true);
      await expect(service.deactivateLaboratorio(3)).resolves.toBe(true);
      expect(laboratorioModel.deactivateById).toHaveBeenCalledWith(3);
    });
  });
});
