import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

jest.unstable_mockModule('../../src/services/feedbackServices.js', () => ({
  validateFeedbackInput: jest.fn(),
  enviarFeedback: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const service = await import('../../src/services/feedbackServices.js');
const { default: app } = await import('../../src/app.js');

describe('API /api/feedbacks', () => {
  const docente = { id: 2, perfil: 'DOCENTE' };
  const tecnico = { id: 3, perfil: 'TECNICO' };

  beforeEach(() => {
    userModel.findActiveById.mockImplementation(async (id) => {
      const u = [docente, tecnico].find((x) => x.id === Number(id));
      return u ? { ...u, ativo: 1 } : null;
    });
  });

  describe('POST /', () => {
    it('responde 401 sem autenticação', async () => {
      await request(app).post('/api/feedbacks').send({}).expect(401);
    });

    it('responde 400 se validação falhar', async () => {
      service.validateFeedbackInput.mockReturnValueOnce({
        error: 'A nota deve ser um número inteiro entre 1 e 5',
      });

      const res = await request(app)
        .post('/api/feedbacks')
        .set('Authorization', bearer(docente))
        .send({ reserva_bloco_id: 10, nota: 0 })
        .expect(400);

      expect(res.body.error).toMatch(/nota/i);
    });

    it('responde 404 se bloco de reserva não encontrado', async () => {
      service.validateFeedbackInput.mockReturnValueOnce({
        data: { reserva_bloco_id: 999, nota: 5, comentario: null },
      });
      const err = new Error('Bloco de reserva não encontrado');
      err.code = 'BLOCK_NOT_FOUND';
      service.enviarFeedback.mockRejectedValueOnce(err);

      const res = await request(app)
        .post('/api/feedbacks')
        .set('Authorization', bearer(docente))
        .send({ reserva_bloco_id: 999, nota: 5 })
        .expect(404);

      expect(res.body.error).toMatch(/não encontrado/i);
    });

    it('responde 409 se aula não finalizada ou feedback já enviado', async () => {
      service.validateFeedbackInput.mockReturnValue({
        data: { reserva_bloco_id: 10, nota: 5, comentario: null },
      });

      const errNotFinished = new Error('O feedback só pode ser enviado após a finalização da aula');
      errNotFinished.code = 'CLASS_NOT_FINISHED';
      service.enviarFeedback.mockRejectedValueOnce(errNotFinished);
      await request(app)
        .post('/api/feedbacks')
        .set('Authorization', bearer(docente))
        .send({ reserva_bloco_id: 10, nota: 5 })
        .expect(409);

      const errDup = new Error('Você já enviou feedback para esta aula');
      errDup.code = 'FEEDBACK_ALREADY_SENT';
      service.enviarFeedback.mockRejectedValueOnce(errDup);
      await request(app)
        .post('/api/feedbacks')
        .set('Authorization', bearer(docente))
        .send({ reserva_bloco_id: 10, nota: 5 })
        .expect(409);
    });

    it('responde 201 com dados do feedback criado', async () => {
      const criado = {
        id: 15,
        reserva_bloco_id: 10,
        usuario_id: 2,
        nota: 5,
        comentario: 'Tudo perfeito',
        criado_em: '2026-11-12T16:30:00.000Z',
      };

      service.validateFeedbackInput.mockReturnValueOnce({
        data: { reserva_bloco_id: 10, nota: 5, comentario: 'Tudo perfeito' },
      });
      service.enviarFeedback.mockResolvedValueOnce(criado);

      const res = await request(app)
        .post('/api/feedbacks')
        .set('Authorization', bearer(docente))
        .send({ reserva_bloco_id: 10, nota: 5, comentario: 'Tudo perfeito' })
        .expect(201);

      expect(res.body.message).toMatch(/sucesso/i);
      expect(res.body.data).toEqual(criado);
    });
  });
});
