import { jest } from '@jest/globals';
import request from 'supertest';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

const { default: app } = await import('../../src/app.js');
const { default: swaggerSpec } = await import('../../src/docs/swaggerConfig.js');

describe('API: rotas gerais', () => {
  it('GET /api/hello responde que a API está no ar', async () => {
    const res = await request(app).get('/api/hello').expect(200);

    expect(res.body).toEqual({ message: 'Hello SERLabs!' });
  });

  it('libera CORS para o frontend', async () => {
    const res = await request(app).get('/api/hello').set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBe('*');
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
