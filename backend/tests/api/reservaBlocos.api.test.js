import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

jest.unstable_mockModule('../../src/services/reservaBlocoServices.js', () => ({
  isValidBlocoId: jest.fn(),
  iniciarAula: jest.fn(),
  finalizarAula: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const service = await import('../../src/services/reservaBlocoServices.js');
const { default: app } = await import('../../src/app.js');

describe('API /api/reserva-blocos', () => {
  const docente = { id: 2, perfil: 'DOCENTE' };
  const tecnico = { id: 3, perfil: 'TECNICO' };
  const coordenacao = { id: 4, perfil: 'COORDENACAO' };

  beforeEach(() => {
    userModel.findActiveById.mockImplementation(async (id) => {
      const u = [docente, tecnico, coordenacao].find((x) => x.id === Number(id));
      return u ? { ...u, ativo: 1 } : null;
    });
    service.isValidBlocoId.mockImplementation((id) => Number.isInteger(id) && id > 0);
  });

  describe('POST /:id/inicio', () => {
    it('responde 401 sem token de autenticação', async () => {
      await request(app).post('/api/reserva-blocos/10/inicio').expect(401);
    });

    it('aceita qualquer perfil logado (Docente, Técnico, Coordenação)', async () => {
      service.iniciarAula.mockResolvedValue({
        bloco_id: 10,
        situacao_aula: 'EM_ANDAMENTO',
        iniciado_em: '2026-11-12 14:00:00',
      });

      for (const perfil of [docente, tecnico, coordenacao]) {
        const res = await request(app)
          .post('/api/reserva-blocos/10/inicio')
          .set('Authorization', bearer(perfil))
          .expect(200);

        expect(res.body.data.situacao_aula).toBe('EM_ANDAMENTO');
      }
    });

    it('responde 400 se id do bloco inválido', async () => {
      await request(app)
        .post('/api/reserva-blocos/abc/inicio')
        .set('Authorization', bearer(docente))
        .expect(400);
    });

    it('responde 404 se bloco não encontrado', async () => {
      const err = new Error('Bloco de reserva não encontrado');
      err.code = 'BLOCK_NOT_FOUND';
      service.iniciarAula.mockRejectedValueOnce(err);

      const res = await request(app)
        .post('/api/reserva-blocos/999/inicio')
        .set('Authorization', bearer(docente))
        .expect(404);

      expect(res.body.error).toMatch(/não encontrado/i);
    });

    it('responde 409 se reserva não aprovada, fora de hoje ou já iniciada', async () => {
      const errAprovada = new Error('Apenas reservas aprovadas');
      errAprovada.code = 'RESERVATION_NOT_APPROVED';
      service.iniciarAula.mockRejectedValueOnce(errAprovada);
      await request(app)
        .post('/api/reserva-blocos/10/inicio')
        .set('Authorization', bearer(docente))
        .expect(409);

      const errData = new Error('Data diferente');
      errData.code = 'CLASS_DATE_MISMATCH';
      service.iniciarAula.mockRejectedValueOnce(errData);
      await request(app)
        .post('/api/reserva-blocos/10/inicio')
        .set('Authorization', bearer(docente))
        .expect(409);

      const errJaIniciada = new Error('Já iniciada');
      errJaIniciada.code = 'CLASS_ALREADY_STARTED';
      service.iniciarAula.mockRejectedValueOnce(errJaIniciada);
      await request(app)
        .post('/api/reserva-blocos/10/inicio')
        .set('Authorization', bearer(docente))
        .expect(409);
    });
  });

  describe('POST /:id/fim', () => {
    it('responde 401 sem autenticação', async () => {
      await request(app).post('/api/reserva-blocos/10/fim').expect(401);
    });

    it('responde 400 se id inválido', async () => {
      await request(app)
        .post('/api/reserva-blocos/-5/fim')
        .set('Authorization', bearer(tecnico))
        .expect(400);
    });

    it('responde 404 se bloco inexistente', async () => {
      const err = new Error('Bloco de reserva não encontrado');
      err.code = 'BLOCK_NOT_FOUND';
      service.finalizarAula.mockRejectedValueOnce(err);

      await request(app)
        .post('/api/reserva-blocos/999/fim')
        .set('Authorization', bearer(tecnico))
        .expect(404);
    });

    it('responde 409 se aula não iniciada ou já finalizada', async () => {
      const errNaoIniciada = new Error('Esta aula ainda não foi iniciada');
      errNaoIniciada.code = 'CLASS_NOT_STARTED';
      service.finalizarAula.mockRejectedValueOnce(errNaoIniciada);
      await request(app)
        .post('/api/reserva-blocos/10/fim')
        .set('Authorization', bearer(docente))
        .expect(409);

      const errJaFim = new Error('Esta aula já foi finalizada');
      errJaFim.code = 'CLASS_ALREADY_FINISHED';
      service.finalizarAula.mockRejectedValueOnce(errJaFim);
      await request(app)
        .post('/api/reserva-blocos/10/fim')
        .set('Authorization', bearer(docente))
        .expect(409);
    });

    it('responde 200 ao finalizar com sucesso', async () => {
      service.finalizarAula.mockResolvedValueOnce({
        bloco_id: 10,
        situacao_aula: 'FINALIZADA',
        encerrado_em: '2026-11-12 16:00:00',
      });

      const res = await request(app)
        .post('/api/reserva-blocos/10/fim')
        .set('Authorization', bearer(coordenacao))
        .expect(200);

      expect(res.body.data.situacao_aula).toBe('FINALIZADA');
      expect(res.body.message).toMatch(/finalizada/i);
    });
  });
});
