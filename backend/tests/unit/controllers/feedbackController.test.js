import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/services/feedbackServices.js', () => ({
  validateFeedbackInput: jest.fn(),
  enviarFeedback: jest.fn(),
}));

const service = await import('../../../src/services/feedbackServices.js');
const controller = await import('../../../src/controllers/feedbackController.js');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('feedbackController (unit)', () => {
  let next;

  beforeEach(() => {
    next = jest.fn();
  });

  describe('criar', () => {
    it('responde 400 se validação falhar', async () => {
      service.validateFeedbackInput.mockReturnValueOnce({ error: 'nota inválida' });
      const req = { body: {}, user: { id: 2 } };
      const res = mockRes();

      await controller.criar(req, res, next);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'nota inválida' });
    });

    it('responde 201 com mensagem e data em caso de sucesso', async () => {
      service.validateFeedbackInput.mockReturnValueOnce({
        data: { reserva_bloco_id: 10, nota: 5, comentario: null },
      });
      const criado = { id: 1, reserva_bloco_id: 10, nota: 5, comentario: null };
      service.enviarFeedback.mockResolvedValueOnce(criado);

      const req = { body: { reserva_bloco_id: 10, nota: 5 }, user: { id: 2 } };
      const res = mockRes();

      await controller.criar(req, res, next);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'Feedback registrado com sucesso',
        data: criado,
      });
    });

    it('mapeia erros de negócio 404 e 409', async () => {
      service.validateFeedbackInput.mockReturnValue({
        data: { reserva_bloco_id: 10, nota: 5, comentario: null },
      });

      const errNotFound = new Error('Bloco não encontrado');
      errNotFound.code = 'BLOCK_NOT_FOUND';
      service.enviarFeedback.mockRejectedValueOnce(errNotFound);
      const res404 = mockRes();
      await controller.criar({ body: {}, user: { id: 2 } }, res404, next);
      expect(res404.status).toHaveBeenCalledWith(404);

      const errDup = new Error('Já enviado');
      errDup.code = 'FEEDBACK_ALREADY_SENT';
      service.enviarFeedback.mockRejectedValueOnce(errDup);
      const res409 = mockRes();
      await controller.criar({ body: {}, user: { id: 2 } }, res409, next);
      expect(res409.status).toHaveBeenCalledWith(409);
    });

    it('encaminha erro inesperado para next', async () => {
      service.validateFeedbackInput.mockReturnValue({
        data: { reserva_bloco_id: 10, nota: 5, comentario: null },
      });
      const unexpected = new Error('500');
      service.enviarFeedback.mockRejectedValueOnce(unexpected);
      const res = mockRes();

      await controller.criar({ body: {}, user: { id: 2 } }, res, next);
      expect(next).toHaveBeenCalledWith(unexpected);
    });
  });
});
