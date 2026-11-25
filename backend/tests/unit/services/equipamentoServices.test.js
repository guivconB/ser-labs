import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/equipamentoModel.js', () => ({
  findAll: jest.fn(),
  findByLaboratorio: jest.fn(),
  findById: jest.fn(),
  findBancadaById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  hasOcorrencias: jest.fn(),
  deleteById: jest.fn(),
  inactivateById: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/laboratorioModel.js', () => ({
  findById: jest.fn(),
}));

const equipamentoModel = await import('../../../src/models/equipamentoModel.js');
const laboratorioModel = await import('../../../src/models/laboratorioModel.js');
const service = await import('../../../src/services/equipamentoServices.js');

describe('equipamentoServices', () => {
  const coord = { id: 1, perfil: 'COORDENACAO' };
  const tecSaude = { id: 2, perfil: 'TECNICO', area_id: 1 };
  const tecSemArea = { id: 3, perfil: 'TECNICO', area_id: null };

  describe('validateEquipamentoPayload', () => {
    it('aplica defaults na criação e normaliza campos opcionais', () => {
      const result = service.validateEquipamentoPayload(
        { nome: '  Microscópio  ', descricao: '  Óptico  ', patrimonio: '  PAT-01 ' },
        { isCreate: true },
      );
      expect(result).toEqual({
        nome: 'Microscópio',
        descricao: 'Óptico',
        patrimonio: 'PAT-01',
        quantidade: 1,
        estado: 'OPERACIONAL',
        bancada_id: null,
      });
    });

    it('rejeita nome vazio, quantidade < 1 ou estado inválido', () => {
      expect(() => service.validateEquipamentoPayload({ nome: '   ' }, { isCreate: true })).toThrow(
        /nome é obrigatório/,
      );
      expect(() =>
        service.validateEquipamentoPayload({ nome: 'PC', quantidade: 0, estado: 'OPERACIONAL' }),
      ).toThrow(/quantidade/);
      expect(() =>
        service.validateEquipamentoPayload({ nome: 'PC', quantidade: 1, estado: 'QUEBRADO' }),
      ).toThrow(/estado/);
      expect(() =>
        service.validateEquipamentoPayload({
          nome: 'PC',
          quantidade: 1,
          estado: 'OPERACIONAL',
          descricao: 'a'.repeat(2001),
        }),
      ).toThrow(/descricao/);
      expect(() =>
        service.validateEquipamentoPayload({
          nome: 'PC',
          quantidade: 1,
          estado: 'OPERACIONAL',
          patrimonio: 'a'.repeat(41),
        }),
      ).toThrow(/patrimonio/);
      expect(() =>
        service.validateEquipamentoPayload({
          nome: 'PC',
          quantidade: 1,
          estado: 'OPERACIONAL',
          bancada_id: -1,
        }),
      ).toThrow(/bancada_id/);
      expect(
        service.validateEquipamentoPayload({
          nome: 'PC',
          quantidade: 1,
          estado: 'OPERACIONAL',
          bancada_id: '3',
        }).bancada_id,
      ).toBe(3);
    });
  });

  describe('listEquipamentos', () => {
    it('filtra por area_id do técnico, laboratorio_id, estado e unidadeId', async () => {
      equipamentoModel.findAll.mockResolvedValueOnce([]);
      await service.listEquipamentos({
        user: tecSaude,
        unidadeId: 2,
        laboratorio_id: '4',
        estado: 'OPERACIONAL',
      });
      expect(equipamentoModel.findAll).toHaveBeenCalledWith({
        unidade_id: 2,
        laboratorio_id: 4,
        estado: 'OPERACIONAL',
        area_id: 1,
      });
    });

    it('rejeita estado inválido na listagem', async () => {
      await expect(
        service.listEquipamentos({ user: coord, unidadeId: 1, estado: 'INVALIDO' }),
      ).rejects.toMatchObject({ status: 400 });
    });

    it('bloqueia técnico sem área atribuída', async () => {
      await expect(
        service.listEquipamentos({ user: tecSemArea, unidadeId: 1 }),
      ).rejects.toMatchObject({
        status: 403,
      });
    });
  });

  describe('createEquipamento', () => {
    it('cria equipamento no laboratório da mesma unidade e área', async () => {
      laboratorioModel.findById.mockResolvedValueOnce({ id: 5, area_id: 1, unidade_id: 1 });
      const created = { id: 10, nome: 'Osciloscópio', laboratorio_id: 5 };
      equipamentoModel.create.mockResolvedValueOnce(created);

      const res = await service.createEquipamento(
        5,
        { nome: 'Osciloscópio', quantidade: 2, patrimonio: 'PAT-100' },
        tecSaude,
        1,
      );

      expect(res).toBe(created);
      expect(equipamentoModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          laboratorio_id: 5,
          nome: 'Osciloscópio',
          quantidade: 2,
          patrimonio: 'PAT-100',
          atualizado_por: 2,
        }),
      );
    });

    it('rejeita técnico tentando criar em laboratório de outra área (403)', async () => {
      laboratorioModel.findById.mockResolvedValueOnce({ id: 5, area_id: 2, unidade_id: 1 });

      await expect(service.createEquipamento(5, { nome: 'PC' }, tecSaude, 1)).rejects.toMatchObject(
        { status: 403 },
      );
    });

    it('retorna 409 quando patrimônio já existe (ER_DUP_ENTRY)', async () => {
      laboratorioModel.findById.mockResolvedValueOnce({ id: 5, area_id: 1, unidade_id: 1 });
      const dupErr = new Error('Duplicate');
      dupErr.code = 'ER_DUP_ENTRY';
      equipamentoModel.create.mockRejectedValueOnce(dupErr);

      await expect(
        service.createEquipamento(5, { nome: 'PC', patrimonio: 'PAT-1' }, coord, 1),
      ).rejects.toMatchObject({ status: 409 });
    });
  });

  describe('updateEquipamento', () => {
    it('atualiza equipamento existente', async () => {
      equipamentoModel.findById.mockResolvedValueOnce({ id: 9, area_id: 1, unidade_id: 1 });
      const updated = { id: 9, nome: 'PC Novo', estado: 'EM_MANUTENCAO' };
      equipamentoModel.updateById.mockResolvedValueOnce(updated);

      const res = await service.updateEquipamento(
        9,
        { nome: 'PC Novo', quantidade: 3, estado: 'EM_MANUTENCAO' },
        coord,
        1,
      );
      expect(res).toBe(updated);
    });

    it('retorna 404 se equipamento não existe na unidade', async () => {
      equipamentoModel.findById.mockResolvedValueOnce(null);
      await expect(
        service.updateEquipamento(
          99,
          { nome: 'X', quantidade: 1, estado: 'OPERACIONAL' },
          coord,
          1,
        ),
      ).rejects.toMatchObject({ status: 404 });
    });

    it('retorna 409 em patrimônio duplicado ao atualizar', async () => {
      equipamentoModel.findById.mockResolvedValueOnce({ id: 9, area_id: 1, unidade_id: 1 });
      const dupErr = new Error('Duplicate');
      dupErr.code = 'ER_DUP_ENTRY';
      equipamentoModel.updateById.mockRejectedValueOnce(dupErr);

      await expect(
        service.updateEquipamento(
          9,
          { nome: 'X', patrimonio: 'PAT-1', quantidade: 1, estado: 'OPERACIONAL' },
          coord,
          1,
        ),
      ).rejects.toMatchObject({ status: 409 });
    });
  });

  describe('deleteEquipamento', () => {
    it('retorna 404 quando equipamento não existe', async () => {
      equipamentoModel.findById.mockResolvedValueOnce(null);
      await expect(service.deleteEquipamento(99, coord, 1)).rejects.toMatchObject({ status: 404 });
    });
    it('remove fisicamente quando não há ocorrências', async () => {
      equipamentoModel.findById.mockResolvedValueOnce({ id: 9, area_id: 1, unidade_id: 1 });
      equipamentoModel.hasOcorrencias.mockResolvedValueOnce(false);
      equipamentoModel.deleteById.mockResolvedValueOnce(true);

      const res = await service.deleteEquipamento(9, coord, 1);
      expect(res).toMatchObject({ deleted: true, inactivated: false });
      expect(equipamentoModel.deleteById).toHaveBeenCalledWith(9);
    });

    it('inativa logicamente para INATIVO quando há ocorrências registradas', async () => {
      equipamentoModel.findById.mockResolvedValueOnce({ id: 9, area_id: 1, unidade_id: 1 });
      equipamentoModel.hasOcorrencias.mockResolvedValueOnce(true);
      equipamentoModel.inactivateById.mockResolvedValueOnce({ id: 9, estado: 'INATIVO' });

      const res = await service.deleteEquipamento(9, tecSaude, 1);
      expect(res).toMatchObject({
        deleted: false,
        inactivated: true,
        equipamento: { id: 9, estado: 'INATIVO' },
      });
      expect(equipamentoModel.deleteById).not.toHaveBeenCalled();
    });

    it('faz fallback para inativação lógica se FK impedir DELETE', async () => {
      equipamentoModel.findById.mockResolvedValueOnce({ id: 9, area_id: 1, unidade_id: 1 });
      equipamentoModel.hasOcorrencias.mockResolvedValueOnce(false);
      const fkErr = new Error('FK');
      fkErr.code = 'ER_ROW_IS_REFERENCED_2';
      equipamentoModel.deleteById.mockRejectedValueOnce(fkErr);
      equipamentoModel.inactivateById.mockResolvedValueOnce({ id: 9, estado: 'INATIVO' });

      const res = await service.deleteEquipamento(9, coord, 1);
      expect(res).toMatchObject({ deleted: false, inactivated: true });
    });
  });

  describe('validação de bancada_id', () => {
    it('retorna 400 quando bancada_id não pertence ao laboratório', async () => {
      laboratorioModel.findById.mockResolvedValueOnce({ id: 5, area_id: 1, unidade_id: 1 });
      equipamentoModel.findBancadaById.mockResolvedValueOnce({ id: 12, laboratorio_id: 99 });

      await expect(
        service.createEquipamento(5, { nome: 'Balança', bancada_id: 12 }, coord, 1),
      ).rejects.toMatchObject({ status: 400, code: 'INVALID_BANCADA' });
    });

    it('permite criação quando bancada_id pertence ao laboratório e trata ER_NO_REFERENCED_ROW_2', async () => {
      laboratorioModel.findById.mockResolvedValueOnce({ id: 5, area_id: 1, unidade_id: 1 });
      equipamentoModel.findBancadaById.mockResolvedValueOnce({ id: 12, laboratorio_id: 5 });
      const fkErr = new Error('FK');
      fkErr.code = 'ER_NO_REFERENCED_ROW_2';
      equipamentoModel.create.mockRejectedValueOnce(fkErr);

      await expect(
        service.createEquipamento(5, { nome: 'Balança', bancada_id: 12 }, coord, 1),
      ).rejects.toMatchObject({ status: 400, code: 'INVALID_BANCADA' });

      equipamentoModel.findById.mockResolvedValueOnce({
        id: 2,
        laboratorio_id: 5,
        area_id: 1,
        unidade_id: 1,
      });
      equipamentoModel.findBancadaById.mockResolvedValueOnce({ id: 12, laboratorio_id: 5 });
      equipamentoModel.updateById.mockRejectedValueOnce(fkErr);

      await expect(
        service.updateEquipamento(
          2,
          { nome: 'Balança', quantidade: 1, estado: 'OPERACIONAL', bancada_id: 12 },
          coord,
          1,
        ),
      ).rejects.toMatchObject({ status: 400, code: 'INVALID_BANCADA' });
    });
  });
});
