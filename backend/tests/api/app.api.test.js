import { jest } from '@jest/globals';
import request from 'supertest';

jest.unstable_mockModule('../../src/config/db.js', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
  default: {},
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

const db = await import('../../src/config/db.js');
const { default: app } = await import('../../src/app.js');
const { default: swaggerSpec } = await import('../../src/docs/swaggerConfig.js');

describe('API: rotas gerais', () => {
  afterEach(() => {
    delete process.env.CORS_ORIGIN;
  });

  it('GET /api/hello não existe mais (retorna 404 e não aparece no Swagger)', async () => {
    const res = await request(app).get('/api/hello').expect(404);

    expect(res.body).toEqual({ error: 'Rota não encontrada.' });
    expect(swaggerSpec.paths).not.toHaveProperty('/hello');
  });

  it('GET /api/health responde 200 quando MySQL responde a SELECT 1 e 503 em falha', async () => {
    db.query.mockResolvedValueOnce([{ 1: 1 }]);
    const ok = await request(app).get('/api/health').expect(200);
    expect(ok.body).toEqual({ status: 'ok', database: 'ok' });
    expect(db.query).toHaveBeenCalledWith('SELECT 1');

    db.query.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const fail = await request(app).get('/api/health').expect(503);
    expect(fail.body).toEqual({ status: 'error', database: 'error' });
  });

  it('libera CORS para o frontend e respeita CORS_ORIGIN quando configurado', async () => {
    db.query.mockResolvedValue([{ 1: 1 }]);
    const res = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('*');

    process.env.CORS_ORIGIN = 'https://app.serlabs.edu.br';
    const restrito = await request(app)
      .get('/api/health')
      .set('Origin', 'https://app.serlabs.edu.br');
    expect(restrito.headers['access-control-allow-origin']).toBe('https://app.serlabs.edu.br');
  });

  it('serve a interface do Swagger em /api-docs', async () => {
    const res = await request(app).get('/api-docs/').expect(200);

    expect(res.headers['content-type']).toMatch(/text\/html/);
  });

  // Se alguém quebrar a indentação de um bloco @openapi, a rota some do Swagger em silêncio.
  it('corpo grande demais responde 413 com mensagem de cliente, e não "erro interno"', async () => {
    const res = await request(app)
      .post('/api/users/login')
      .set('Content-Type', 'application/json')
      .send(`{"email":"${'a'.repeat(200_000)}"}`)
      .expect(413);

    expect(res.body).toEqual({ error: 'Corpo da requisição muito grande.' });
  });

  it('a documentação Swagger lista todas as rotas de usuários', () => {
    expect(swaggerSpec.paths['/users/login']).toHaveProperty('post');
    expect(swaggerSpec.paths['/users']).toHaveProperty('post');
    expect(swaggerSpec.paths['/users']).toHaveProperty('get');
    expect(swaggerSpec.paths['/users/{id}']).toEqual(
      expect.objectContaining({
        get: expect.any(Object),
        put: expect.any(Object),
        delete: expect.any(Object),
      }),
    );
  });

  it('a documentação Swagger lista as rotas de áreas e laboratórios', () => {
    expect(swaggerSpec.paths['/areas']).toHaveProperty('get');
    expect(swaggerSpec.paths['/laboratorios']).toHaveProperty('post');
    expect(swaggerSpec.paths['/laboratorios']).toHaveProperty('get');
    expect(swaggerSpec.paths['/laboratorios/{id}']).toEqual(
      expect.objectContaining({
        get: expect.any(Object),
        put: expect.any(Object),
        delete: expect.any(Object),
      }),
    );
  });

  it('rota inexistente responde 404 em JSON', async () => {
    const res = await request(app).get('/api/nao-existe').expect(404);

    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: 'Rota não encontrada.' });
  });

  it('JSON malformado responde 400 em JSON, sem stack trace', async () => {
    const res = await request(app)
      .post('/api/users/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "a@a.com",')
      .expect(400);

    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: 'JSON malformado no corpo da requisição.' });
    expect(res.text).not.toMatch(/SyntaxError|at .*\.js/);
  });

  it('a documentação Swagger lista as rotas de reservas', () => {
    expect(swaggerSpec.paths['/reservations']).toHaveProperty('post');
    expect(swaggerSpec.paths['/reservations']).toHaveProperty('get');
    expect(swaggerSpec.paths['/reservations/{id}']).toHaveProperty('get');
    expect(swaggerSpec.paths['/reservations/{id}/pap']).toHaveProperty('get');
    expect(swaggerSpec.paths['/reservations/{id}/approve']).toHaveProperty('patch');
    expect(swaggerSpec.paths['/reservations/{id}/reject']).toHaveProperty('patch');
    expect(swaggerSpec.paths['/reservations/{id}/cancel']).toHaveProperty('patch');
    expect(swaggerSpec.paths['/reservations/{id}']).not.toHaveProperty('delete');
    expect(swaggerSpec.paths).not.toHaveProperty('/reservation');
    expect(swaggerSpec.paths).not.toHaveProperty('/reservation/{id}');
  });

  it('não registra mais as rotas antigas de reserva', async () => {
    await request(app).post('/api/reservation').expect(404);
    await request(app).post('/api/reservations/reservation').expect(404);
    await request(app).get('/reservation').expect(404);
  });

  it('registra reservas antes do handler de 404 e responde 404 para rotas desconhecidas', async () => {
    await request(app).get('/api/reservations').expect(401);
    await request(app)
      .get('/rota-inexistente')
      .expect(404)
      .expect({ error: 'Rota não encontrada.' });
  });
});
