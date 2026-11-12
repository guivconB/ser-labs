import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  default: {},
  query: jest.fn(),
}));

const { query } = await import('../../../src/config/db.js');
const model = await import('../../../src/models/feedbackModel.js');

describe('feedbackModel (unit)', () => {
  describe('findByBlocoAndUsuario', () => {
    it('retorna feedback quando encontrado', async () => {
      const fb = { id: 1, reserva_bloco_id: 10, usuario_id: 2, nota: 5, comentario: 'Ótimo' };
      query.mockResolvedValueOnce([fb]);

      await expect(model.findByBlocoAndUsuario(10, 2)).resolves.toEqual(fb);
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE reserva_bloco_id = ?'),
        [10, 2],
      );
    });

    it('retorna null quando não encontrado', async () => {
      query.mockResolvedValueOnce([]);
      await expect(model.findByBlocoAndUsuario(10, 2)).resolves.toBeNull();
    });
  });

  describe('createFeedback', () => {
    it('insere e retorna o feedback criado', async () => {
      const fb = { id: 7, reserva_bloco_id: 10, usuario_id: 2, nota: 4, comentario: null };
      query.mockResolvedValueOnce({ insertId: 7 }).mockResolvedValueOnce([fb]);

      const res = await model.createFeedback({
        reserva_bloco_id: 10,
        usuario_id: 2,
        nota: 4,
        comentario: null,
      });

      expect(res).toEqual(fb);
      expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO feedbacks'), [
        10,
        2,
        4,
        null,
      ]);
    });
  });
});
