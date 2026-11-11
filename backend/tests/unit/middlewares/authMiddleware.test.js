import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { tokenFor } from '../../helpers/auth.js';
import { createRes } from '../../helpers/factories.js';

jest.unstable_mockModule('../../../src/services/userServices.js', () => ({
  validateActiveUser: jest.fn(),
}));
const userServices = await import('../../../src/services/userServices.js');
const { authMiddleware, authMiddlewareAllowPendingPassword } =
  await import('../../../src/middlewares/authMiddleware.js');

async function run(
  authorization,
  activeUser = {
    id: 7,
    perfil: 'TECNICO',
    area_id: 2,
    ativo: 1,
    must_change_password: 0,
  },
  middleware = authMiddleware,
) {
  if (activeUser instanceof Error) {
    userServices.validateActiveUser.mockRejectedValue(activeUser);
  } else {
    userServices.validateActiveUser.mockResolvedValue(activeUser);
  }
  const req = { headers: authorization === undefined ? {} : { authorization } };
  const res = createRes();
  const next = jest.fn();

  await middleware(req, res, next);

  return { req, res, next };
}

function expectRejected({ res, next }, status, error) {
  expect(next).not.toHaveBeenCalled();
  expect(res.status).toHaveBeenCalledWith(status);
  expect(res.json).toHaveBeenCalledWith({ error });
}

function expectSentToErrorHandler({ res, next }, message) {
  expect(res.status).not.toHaveBeenCalled();
  expect(next).toHaveBeenCalledTimes(1);
  expect(next).toHaveBeenCalledWith(expect.objectContaining({ message }));
}

describe('authMiddleware', () => {
  it('aceita token de usuário ativo e usa o perfil atual do banco', async () => {
    const result = await run(`Bearer ${tokenFor({ id: 7, perfil: 'DOCENTE' })}`);

    expect(result.next).toHaveBeenCalledTimes(1);
    expect(result.res.status).not.toHaveBeenCalled();
    expect(result.req.user).toMatchObject({
      id: 7,
      perfil: 'TECNICO',
      area_id: 2,
      must_change_password: false,
    });
  });

  describe('senha temporária (must_change_password)', () => {
    const PENDENTE = { id: 7, perfil: 'TECNICO', ativo: 1, must_change_password: 1 };
    const auth = `Bearer ${tokenFor({ id: 7, perfil: 'TECNICO' })}`;

    it('responde 403 com code PASSWORD_CHANGE_REQUIRED nas rotas comuns', async () => {
      const { res, next } = await run(auth, PENDENTE);

      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Defina sua senha para continuar',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    });

    it('libera a rota que aceita senha pendente e informa o flag em req.user', async () => {
      const { req, res, next } = await run(auth, PENDENTE, authMiddlewareAllowPendingPassword);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
      expect(req.user).toMatchObject({ id: 7, must_change_password: true });
    });

    it('conta sem senha pendente passa normalmente', async () => {
      const { req, next } = await run(auth, { ...PENDENTE, must_change_password: 0 });

      expect(next).toHaveBeenCalledTimes(1);
      expect(req.user.must_change_password).toBe(false);
    });

    it('ainda rejeita conta inativa mesmo na rota que aceita senha pendente', async () => {
      const result = await run(auth, null, authMiddlewareAllowPendingPassword);

      expectRejected(result, 401, 'Token inválido ou usuário inativo');
    });
  });

  it('rejeita token válido de conta desativada', async () => {
    const result = await run('Bearer ' + tokenFor({ id: 7, perfil: 'TECNICO' }), null);
    expectRejected(result, 401, 'Token inválido ou usuário inativo');
    expect(userServices.validateActiveUser).toHaveBeenCalledWith(7);
  });

  it('rejeita token sem usuário correspondente no banco', async () => {
    const result = await run(`Bearer ${tokenFor({ id: 7, perfil: 'TECNICO' })}`, null);

    expectRejected(result, 401, 'Token inválido ou usuário inativo');
    expect(userServices.validateActiveUser).toHaveBeenCalledWith(7);
  });

  it.each([
    ['sem header Authorization', undefined],
    ['com esquema diferente de Bearer', 'Basic dXNlcjpzZW5oYQ=='],
    ['com "bearer" minúsculo', `bearer ${tokenFor()}`],
    ['com Bearer sem token', 'Bearer    '],
  ])('responde 401 %s', async (_caso, authorization) => {
    expectRejected(await run(authorization), 401, 'Usuário não autenticado');
  });

  it.each([
    ['assinado com outro segredo', () => jwt.sign({ id: 1, perfil: 'COORDENACAO' }, 'outro')],
    ['expirado', () => tokenFor({}, { expiresIn: -10 })],
    ['malformado', () => 'isso-nao-e-um-jwt'],
    [
      'sem assinatura (alg "none")',
      () => jwt.sign({ id: 1, perfil: 'COORDENACAO' }, null, { algorithm: 'none' }),
    ],
  ])('responde 401 para token %s', async (_caso, makeToken) => {
    expectRejected(await run(`Bearer ${makeToken()}`), 401, 'Token inválido ou expirado');
  });

  it.each([
    ['sem id', { perfil: 'COORDENACAO' }],
    ['sem perfil', { id: 1 }],
    ['id zero', { id: 0, perfil: 'COORDENACAO' }],
    ['id fracionário', { id: 1.5, perfil: 'COORDENACAO' }],
    ['id textual', { id: '1', perfil: 'COORDENACAO' }],
  ])('responde 401 para token válido porém %s', async (_caso, payload) => {
    const token = jwt.sign(payload, process.env.JWT_SECRET);

    expectRejected(await run(`Bearer ${token}`), 401, 'Token inválido');
    expect(userServices.validateActiveUser).not.toHaveBeenCalled();
  });

  it('encaminha ao handler central quando JWT_SECRET não está configurado', async () => {
    const secret = process.env.JWT_SECRET;
    const token = tokenFor();
    delete process.env.JWT_SECRET;

    try {
      expectSentToErrorHandler(await run(`Bearer ${token}`), 'JWT_SECRET não configurado');
    } finally {
      process.env.JWT_SECRET = secret;
    }
  });

  it('encaminha falhas inesperadas na validação ao handler central', async () => {
    jest.spyOn(jwt, 'verify').mockImplementation(() => {
      throw new Error('falha inesperada');
    });

    expectSentToErrorHandler(await run(`Bearer ${tokenFor()}`), 'falha inesperada');
  });

  it('encaminha falhas na consulta do usuário ao handler central', async () => {
    expectSentToErrorHandler(
      await run(`Bearer ${tokenFor()}`, new Error('falha no banco')),
      'falha no banco',
    );
  });
});
