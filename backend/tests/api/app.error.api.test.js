import express from 'express';
import { jest } from '@jest/globals';
import request from 'supertest';

const helloRoute = express.Router();
helloRoute.get('/', (_req, _res, next) => next(new Error('detalhe que não deve vazar')));

jest.unstable_mockModule('../../src/routes/hello.routes.js', () => ({ default: helloRoute }));
const { default: app } = await import('../../src/app.js');

describe('API: erros inesperados', () => {
  it('responde 500 em JSON e registra o erro sem expor detalhes', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const response = await request(app).get('/api/hello').expect(500);

      expect(response.body).toEqual({ error: 'Erro interno no servidor.' });
      expect(response.text).not.toContain('detalhe que não deve vazar');
      expect(log).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'detalhe que não deve vazar' }),
      );
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
    }
  });
});
