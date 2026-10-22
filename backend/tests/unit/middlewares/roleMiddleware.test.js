import { jest } from '@jest/globals';
import { roleMiddleware } from '../../../src/middlewares/roleMiddleware.js';
import { createRes } from '../../helpers/factories.js';

function run(perfisPermitidos, user) {
  const res = createRes();
  const next = jest.fn();

  roleMiddleware(...perfisPermitidos)({ user }, res, next);

  return { res, next };
}

describe('roleMiddleware', () => {
  it.each([
    [['COORDENACAO'], 'COORDENACAO'],
    [['TECNICO', 'COORDENACAO'], 'TECNICO'],
    [['TECNICO', 'COORDENACAO'], 'COORDENACAO'],
  ])('libera quando a lista %j inclui o perfil %s', (permitidos, perfil) => {
    const { res, next } = run(permitidos, { id: 1, perfil });

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it.each([
    [['COORDENACAO'], 'DOCENTE'],
    [['COORDENACAO'], 'TECNICO'],
    [['TECNICO', 'COORDENACAO'], 'DOCENTE'],
    [['COORDENACAO'], 'coordenacao'],
  ])('bloqueia com 403 quando a lista %j não inclui o perfil %s', (permitidos, perfil) => {
    const { res, next } = run(permitidos, { id: 1, perfil });

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: 'Acesso não autorizado' });
  });

  it('responde 401 quando a rota foi montada sem o authMiddleware antes', () => {
    const { res, next } = run(['COORDENACAO'], undefined);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
