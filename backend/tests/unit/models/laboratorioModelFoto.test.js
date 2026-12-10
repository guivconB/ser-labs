import { jest } from '@jest/globals';
import { buildLaboratorio } from '../../helpers/factories.js';

// Só a função `query` é falsa: o teste confere o SQL e os parâmetros enviados ao banco.
jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const laboratorioModel = await import('../../../src/models/laboratorioModel.js');

// Linha como o MySQL devolve: BOOLEAN vem como 0/1.
const linhaDoBanco = (overrides = {}) => ({ ...buildLaboratorio(), ativo: 1, ...overrides });

describe('laboratorioModel: foto', () => {
  describe('saveFoto', () => {
    it('grava url, bytes e tipo e devolve o laboratório atualizado', async () => {
      const bytes = Buffer.from([1, 2, 3]);
      query.mockResolvedValueOnce({ affectedRows: 1 }).mockResolvedValueOnce([linhaDoBanco()]);

      const result = await laboratorioModel.saveFoto(5, {
        foto_url: '/api/laboratorios/5/foto?v=1',
        foto_blob: bytes,
        foto_mime: 'image/png',
      });

      expect(query).toHaveBeenCalledTimes(2);
      expect(query.mock.calls[0][0]).toMatch(
        /UPDATE laboratorios SET foto_url = \?, foto_blob = \?, foto_mime = \?, foto_storage_key = \?, foto_storage_provider = \?/,
      );
      expect(query.mock.calls[0][1]).toEqual([
        '/api/laboratorios/5/foto?v=1',
        bytes,
        'image/png',
        null,
        null,
        5,
      ]);
      expect(result).toMatchObject({ id: 5, ativo: true });
    });
  });

  describe('findFoto', () => {
    it('devolve os bytes e o tipo da foto', async () => {
      const linha = { foto_blob: Buffer.from([9]), foto_mime: 'image/webp' };
      query.mockResolvedValueOnce([linha]);

      const result = await laboratorioModel.findFoto(5);

      expect(query.mock.calls[0][0]).toMatch(
        /SELECT foto_blob, foto_mime, foto_storage_key, foto_storage_provider FROM laboratorios WHERE id = \?/,
      );
      expect(query.mock.calls[0][1]).toEqual([5]);
      expect(result).toEqual(linha);
    });

    it('devolve null quando o laboratório não existe', async () => {
      query.mockResolvedValueOnce([]);

      await expect(laboratorioModel.findFoto(999)).resolves.toBeNull();
    });
  });

  describe('removeFoto', () => {
    it('zera os três campos e devolve o laboratório atualizado', async () => {
      query
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce([linhaDoBanco({ foto_url: null })]);

      const result = await laboratorioModel.removeFoto(5);

      expect(query.mock.calls[0][0]).toMatch(
        /foto_url = NULL, foto_blob = NULL, foto_mime = NULL, foto_storage_key = NULL, foto_storage_provider = NULL WHERE id = \?/,
      );
      expect(query.mock.calls[0][1]).toEqual([5]);
      expect(result).toMatchObject({ id: 5, ativo: true });
    });
  });
});
