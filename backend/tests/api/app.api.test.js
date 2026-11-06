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

  it('monta relatórios e ocorrências somente nos caminhos pretendidos', async () => {
    await request(app).get('/api/relatorios/ocupacao').expect(401);
    await request(app).get('/api/ocorrencias').expect(401);

    await request(app).get('/api/ocupacao').expect(404);
    await request(app).get('/api/relatorios/ocorrencias').expect(404);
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

  it('a documentação Swagger lista as rotas por perfil de reservas e relatórios', () => {
    expect(swaggerSpec.paths['/reservas']).toEqual(
      expect.objectContaining({ post: expect.any(Object) }),
    );
    expect(swaggerSpec.paths['/reservas/mine']).toHaveProperty('get');
    expect(swaggerSpec.paths['/reservas/pendentes']).toHaveProperty('get');
    expect(swaggerSpec.paths['/reservas/{id}/decisao']).toHaveProperty('post');
    expect(swaggerSpec.paths['/laboratorios/status-ao-vivo']).toHaveProperty('get');
    expect(swaggerSpec.paths['/relatorios/ocupacao']).toHaveProperty('get');
    expect(swaggerSpec.paths['/ocorrencias']).toHaveProperty('get');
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
});
