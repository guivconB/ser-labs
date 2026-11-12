import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/feedbackModel.js', () => ({
  findByBlocoAndUsuario: jest.fn(),
  createFeedback: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/reservaBlocoModel.js', () => ({
  findBlocoById: jest.fn(),
  calcularSituacaoAula: jest.fn(),
}));

const feedbackModel = await import('../../../src/models/feedbackModel.js');
const reservaBlocoModel = await import('../../../src/models/reservaBlocoModel.js');
const service = await import('../../../src/services/feedbackServices.js');

describe('feedbackServices (unit)', () => {
  describe('validateFeedbackInput', () => {
    it('rejeita reserva_bloco_id inválido', () => {
      expect(service.validateFeedbackInput({ reserva_bloco_id: null, nota: 5 }).error).toMatch(
        /reserva_bloco_id/i,
      );
      expect(service.validateFeedbackInput({ reserva_bloco_id: -1, nota: 5 }).error).toMatch(
        /reserva_bloco_id/i,
      );
      expect(service.validateFeedbackInput({ reserva_bloco_id: 'abc', nota: 5 }).error).toMatch(
        /reserva_bloco_id/i,
      );
    });

    it('rejeita nota inválida', () => {
      expect(service.validateFeedbackInput({ reserva_bloco_id: 1, nota: 0 }).error).toMatch(
        /nota/i,
      );
      expect(service.validateFeedbackInput({ reserva_bloco_id: 1, nota: 6 }).error).toMatch(
        /nota/i,
      );
      expect(service.validateFeedbackInput({ reserva_bloco_id: 1, nota: 3.5 }).error).toMatch(
        /nota/i,
      );
      expect(service.validateFeedbackInput({ reserva_bloco_id: 1, nota: '5' }).error).toMatch(
        /nota/i,
      );
    });

    it('rejeita comentário não texto ou maior que 500 caracteres', () => {
      expect(
        service.validateFeedbackInput({ reserva_bloco_id: 1, nota: 5, comentario: 123 }).error,
      ).toMatch(/comentario/i);
      expect(
        service.validateFeedbackInput({
          reserva_bloco_id: 1,
          nota: 5,
          comentario: 'a'.repeat(501),
        }).error,
      ).toMatch(/500 caracteres/i);
    });

    it('normaliza comentário vazio para null e valida com sucesso', () => {
      const res = service.validateFeedbackInput({
        reserva_bloco_id: 1,
        nota: 5,
        comentario: '   ',
      });
      expect(res.error).toBeUndefined();
      expect(res.data).toEqual({
        reserva_bloco_id: 1,
        nota: 5,
        comentario: null,
      });
    });
  });

  describe('enviarFeedback', () => {
    it('rejeita com BLOCK_NOT_FOUND se bloco não existe', async () => {
      reservaBlocoModel.findBlocoById.mockResolvedValueOnce(null);
      await expect(
        service.enviarFeedback({ reserva_bloco_id: 10, usuario_id: 2, nota: 5 }),
      ).rejects.toMatchObject({ code: 'BLOCK_NOT_FOUND' });
    });

    it('rejeita com CLASS_NOT_FINISHED se aula ainda não foi finalizada', async () => {
      reservaBlocoModel.findBlocoById.mockResolvedValueOnce({ id: 10 });
      reservaBlocoModel.calcularSituacaoAula.mockReturnValueOnce('EM_ANDAMENTO');

      await expect(
        service.enviarFeedback({ reserva_bloco_id: 10, usuario_id: 2, nota: 5 }),
      ).rejects.toMatchObject({ code: 'CLASS_NOT_FINISHED' });
    });

    it('rejeita com FEEDBACK_ALREADY_SENT se usuário já enviou', async () => {
      reservaBlocoModel.findBlocoById.mockResolvedValueOnce({ id: 10 });
      reservaBlocoModel.calcularSituacaoAula.mockReturnValueOnce('FINALIZADA');
      feedbackModel.findByBlocoAndUsuario.mockResolvedValueOnce({ id: 99 });

      await expect(
        service.enviarFeedback({ reserva_bloco_id: 10, usuario_id: 2, nota: 5 }),
      ).rejects.toMatchObject({ code: 'FEEDBACK_ALREADY_SENT' });
    });

    it('cria com sucesso quando tudo correto', async () => {
      const criado = {
        id: 1,
        reserva_bloco_id: 10,
        usuario_id: 2,
        nota: 5,
        comentario: 'Muito bom',
      };
      reservaBlocoModel.findBlocoById.mockResolvedValueOnce({ id: 10 });
      reservaBlocoModel.calcularSituacaoAula.mockReturnValueOnce('FINALIZADA');
      feedbackModel.findByBlocoAndUsuario.mockResolvedValueOnce(null);
      feedbackModel.createFeedback.mockResolvedValueOnce(criado);

      await expect(
        service.enviarFeedback({
          reserva_bloco_id: 10,
          usuario_id: 2,
          nota: 5,
          comentario: 'Muito bom',
        }),
      ).resolves.toEqual(criado);
    });

    it('trata ER_DUP_ENTRY como FEEDBACK_ALREADY_SENT', async () => {
      reservaBlocoModel.findBlocoById.mockResolvedValueOnce({ id: 10 });
      reservaBlocoModel.calcularSituacaoAula.mockReturnValueOnce('FINALIZADA');
      feedbackModel.findByBlocoAndUsuario.mockResolvedValueOnce(null);
      const dupError = new Error('Duplicate');
      dupError.code = 'ER_DUP_ENTRY';
      feedbackModel.createFeedback.mockRejectedValueOnce(dupError);

      await expect(
        service.enviarFeedback({ reserva_bloco_id: 10, usuario_id: 2, nota: 5 }),
      ).rejects.toMatchObject({ code: 'FEEDBACK_ALREADY_SENT' });
    });
  });
});
