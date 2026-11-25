import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

jest.unstable_mockModule('../../src/services/trocaServices.js', () => ({
  isValidId: jest.fn(),
  solicitarTroca: jest.fn(),
  listarTrocas: jest.fn(),
  responderTroca: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const service = await import('../../src/services/trocaServices.js');
const { default: app } = await import('../../src/app.js');

const DOCENTE = { id: 2, perfil: 'DOCENTE' };
const TECNICO = { id: 3, perfil: 'TECNICO' };
const COORDENACAO = { id: 4, perfil: 'COORDENACAO' };

function erro(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

beforeEach(() => {
  userModel.findActiveById.mockImplementation(async (id) => {
    const u = [DOCENTE, TECNICO, COORDENACAO].find((x) => x.id === Number(id));
    return u ? { ...u, ativo: 1 } : null;
  });
  service.isValidId.mockImplementation((id) => Number.isSafeInteger(id) && id > 0);
});

describe('API /api/trocas', () => {
  it('exige login (401) e é só do Docente (403 para Técnico e Coordenação)', async () => {
    await request(app).get('/api/trocas').expect(401);
    for (const perfil of [TECNICO, COORDENACAO]) {
      await request(app).get('/api/trocas').set('Authorization', bearer(perfil)).expect(403);
      await request(app)
        .post('/api/trocas')
        .send({ bloco_alvo_id: 1 })
        .set('Authorization', bearer(perfil))
        .expect(403);
    }
  });

  it('POST cria o pedido com o Docente logado e responde 201', async () => {
    service.solicitarTroca.mockResolvedValue({ id: 11, tipo: 'MUTUA', status: 'PENDENTE' });

    const res = await request(app)
      .post('/api/trocas')
      .send({ bloco_alvo_id: 70, bloco_oferecido_id: 81 })
      .set('Authorization', bearer(DOCENTE))
      .expect(201);

    expect(res.body.data).toEqual({ id: 11, tipo: 'MUTUA', status: 'PENDENTE' });
    expect(service.solicitarTroca).toHaveBeenCalledWith(
      { solicitanteId: 2, unidadeId: 1 },
      { bloco_alvo_id: 70, bloco_oferecido_id: 81 },
    );
  });

  it.each([
    ['INVALID_TROCA', 400],
    ['TROCA_FORBIDDEN', 403],
    ['BLOCK_NOT_FOUND', 404],
    ['TROCA_DEADLINE', 409],
    ['TROCA_DUPLICADA', 409],
  ])('POST traduz o erro %s em %i', async (code, status) => {
    service.solicitarTroca.mockRejectedValueOnce(erro(code, 'mensagem da regra'));

    const res = await request(app)
      .post('/api/trocas')
      .send({ bloco_alvo_id: 70 })
      .set('Authorization', bearer(DOCENTE))
      .expect(status);
    expect(res.body).toEqual({ error: 'mensagem da regra' });
  });

  it('GET lista recebidas por padrão e repassa tipo=enviadas', async () => {
    service.listarTrocas.mockResolvedValue([{ id: 1 }]);

    const res = await request(app)
      .get('/api/trocas')
      .set('Authorization', bearer(DOCENTE))
      .expect(200);
    expect(res.body.data).toEqual([{ id: 1 }]);
    expect(service.listarTrocas).toHaveBeenLastCalledWith({
      usuarioId: 2,
      unidadeId: 1,
      tipo: 'recebidas',
    });

    await request(app)
      .get('/api/trocas?tipo=enviadas')
      .set('Authorization', bearer(DOCENTE))
      .expect(200);
    expect(service.listarTrocas).toHaveBeenLastCalledWith(
      expect.objectContaining({ tipo: 'enviadas' }),
    );
  });

  it('PATCH responde o pedido e valida o id', async () => {
    service.responderTroca.mockResolvedValue({ id: 11, status: 'ACEITA' });

    const res = await request(app)
      .patch('/api/trocas/11')
      .send({ acao: 'ACEITAR' })
      .set('Authorization', bearer(DOCENTE))
      .expect(200);
    expect(res.body.data.status).toBe('ACEITA');
    expect(service.responderTroca).toHaveBeenCalledWith(
      11,
      { usuarioId: 2, unidadeId: 1 },
      { acao: 'ACEITAR' },
    );

    await request(app)
      .patch('/api/trocas/abc')
      .send({ acao: 'ACEITAR' })
      .set('Authorization', bearer(DOCENTE))
      .expect(400);

    service.responderTroca.mockRejectedValueOnce(erro('TROCA_NOT_PENDING', 'já respondido'));
    await request(app)
      .patch('/api/trocas/11')
      .send({ acao: 'RECUSAR' })
      .set('Authorization', bearer(DOCENTE))
      .expect(409);
  });

  it('rejeita com 403 quando unidadeId não está presente ou é inválida', async () => {
    const controller = await import('../../src/controllers/trocaController.js');
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    await controller.listar({ user: { id: 2 }, query: {} }, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: 'Unidade do usuário não identificada' });
  });
});
