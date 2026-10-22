import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { authMiddleware } from '../../../src/middlewares/authMiddleware.js';
import { tokenFor } from '../../helpers/auth.js';
import { createRes } from '../../helpers/factories.js';

function run(authorization) {
  const req = { headers: authorization === undefined ? {} : { authorization } };
  const res = createRes();
  const next = jest.fn();

  authMiddleware(req, res, next);

  return { req, res, next };
}

function expectRejected({ res, next }, status, error) {
  expect(next).not.toHaveBeenCalled();
  expect(res.status).toHaveBeenCalledWith(status);
  expect(res.json).toHaveBeenCalledWith({ error });
}

describe('authMiddleware', () => {
  it('aceita um token válido e anexa o usuário à requisição', () => {
    const result = run(`Bearer ${tokenFor({ id: 7, perfil: 'TECNICO' })}`);

    expect(result.next).toHaveBeenCalledTimes(1);
    expect(result.res.status).not.toHaveBeenCalled();
    expect(result.req.user).toMatchObject({ id: 7, perfil: 'TECNICO' });
  });

  it.each([
    ['sem header Authorization', undefined],
    ['com esquema diferente de Bearer', 'Basic dXNlcjpzZW5oYQ=='],
    ['com "bearer" minúsculo', `bearer ${tokenFor()}`],
    ['com Bearer sem token', 'Bearer    '],
  ])('responde 401 %s', (_caso, authorization) => {
    expectRejected(run(authorization), 401, 'Usuário não autenticado');
  });

  it.each([
    ['assinado com outro segredo', () => jwt.sign({ id: 1, perfil: 'COORDENACAO' }, 'outro')],
    ['expirado', () => tokenFor({}, { expiresIn: -10 })],
    ['malformado', () => 'isso-nao-e-um-jwt'],
    [
      'sem assinatura (alg "none")',
      () => jwt.sign({ id: 1, perfil: 'COORDENACAO' }, null, { algorithm: 'none' }),
    ],
  ])('responde 401 para token %s', (_caso, makeToken) => {
    expectRejected(run(`Bearer ${makeToken()}`), 401, 'Token inválido ou expirado');
  });

  it.each([
    ['sem id', { perfil: 'COORDENACAO' }],
    ['sem perfil', { id: 1 }],
  ])('responde 401 para token válido porém %s', (_caso, payload) => {
    const token = jwt.sign(payload, process.env.JWT_SECRET);

    expectRejected(run(`Bearer ${token}`), 401, 'Token inválido');
  });

  it('responde 500 quando JWT_SECRET não está configurado', () => {
    const secret = process.env.JWT_SECRET;
    const token = tokenFor();
    delete process.env.JWT_SECRET;
    jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expectRejected(run(`Bearer ${token}`), 500, 'Erro interno de autenticação');
    } finally {
      process.env.JWT_SECRET = secret;
    }
  });

  it('responde 500 (sem expor detalhes) para falhas inesperadas na validação', () => {
    jest.spyOn(jwt, 'verify').mockImplementation(() => {
      throw new Error('falha inesperada');
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expectRejected(run(`Bearer ${tokenFor()}`), 500, 'Erro interno de autenticação');
  });
});
