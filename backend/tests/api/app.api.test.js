import request from 'supertest';
import app from '../../src/app.js';
import swaggerSpec from '../../src/docs/swaggerConfig.js';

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
});
