import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/reservaBlocoModel.js', () => ({
  findBlocoById: jest.fn(),
  iniciarAula: jest.fn(),
  finalizarAula: jest.fn(),
  calcularSituacaoAula: jest.fn(),
}));

const model = await import('../../../src/models/reservaBlocoModel.js');
const service = await import('../../../src/services/reservaBlocoServices.js');

describe('reservaBlocoServices (unit)', () => {
  describe('isValidBlocoId', () => {
    it('valida inteiros positivos válidos', () => {
      expect(service.isValidBlocoId(1)).toBe(true);
      expect(service.isValidBlocoId(42)).toBe(true);
      expect(service.isValidBlocoId(0)).toBe(false);
      expect(service.isValidBlocoId(-5)).toBe(false);
      expect(service.isValidBlocoId(1.5)).toBe(false);
      expect(service.isValidBlocoId('10')).toBe(false);
      expect(service.isValidBlocoId(null)).toBe(false);
    });
  });

  describe('iniciarAula', () => {
    it('rejeita com INVALID_BLOCO_ID se id inválido', async () => {
      await expect(service.iniciarAula(-1, 2)).rejects.toMatchObject({
        code: 'INVALID_BLOCO_ID',
      });
    });

    it('rejeita com BLOCK_NOT_FOUND se model retornar null', async () => {
      model.iniciarAula.mockResolvedValueOnce(null);
      await expect(service.iniciarAula(10, 2)).rejects.toMatchObject({
        code: 'BLOCK_NOT_FOUND',
      });
    });

    it('repassa sucesso do model', async () => {
      const payload = { bloco_id: 10, situacao_aula: 'EM_ANDAMENTO' };
      model.iniciarAula.mockResolvedValueOnce(payload);
      await expect(service.iniciarAula(10, 2)).resolves.toEqual(payload);
    });
  });

  describe('finalizarAula', () => {
    it('rejeita com INVALID_BLOCO_ID se id inválido', async () => {
      await expect(service.finalizarAula(0, 2)).rejects.toMatchObject({
        code: 'INVALID_BLOCO_ID',
      });
    });

    it('rejeita com BLOCK_NOT_FOUND se model retornar null', async () => {
      model.finalizarAula.mockResolvedValueOnce(null);
      await expect(service.finalizarAula(10, 2)).rejects.toMatchObject({
        code: 'BLOCK_NOT_FOUND',
      });
    });

    it('repassa sucesso do model', async () => {
      const payload = { bloco_id: 10, situacao_aula: 'FINALIZADA' };
      model.finalizarAula.mockResolvedValueOnce(payload);
      await expect(service.finalizarAula(10, 2)).resolves.toEqual(payload);
    });
  });

  describe('getBlocoById', () => {
    it('chama findBlocoById do model', async () => {
      model.findBlocoById.mockResolvedValueOnce({ id: 5 });
      await expect(service.getBlocoById(5)).resolves.toEqual({ id: 5 });
    });
  });
});
