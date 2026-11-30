import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  create: jest.fn(),
  linkUserToUnit: jest.fn(),
  findAll: jest.fn(),
  findActiveById: jest.fn(),
  findByEmail: jest.fn(),
  findById: jest.fn(),
  findUserUnitLink: jest.fn(),
  findUserUnits: jest.fn(),
  updateById: jest.fn(),
  updateOwnProfile: jest.fn(),
  deactivateById: jest.fn(),
  reactivateById: jest.fn(),
  updatePasswordById: jest.fn(),
  findInstitutionDomainByUnidadeId: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

describe('PUT /api/users/me', () => {
  it('atualiza dados não-sensíveis do usuário autenticado', async () => {
    const updatedUser = {
      id: 7,
      nome: 'Prof. Atualizado',
      email: 'docente@serlabs.edu.br',
      perfil: 'DOCENTE',
      turno: 'NOITE',
      ativo: 1,
    };
    userModel.findActiveById.mockResolvedValue({
      id: 7,
      perfil: 'DOCENTE',
      unidade_id: 1,
      ativo: 1,
      must_change_password: 0,
    });
    userModel.findUserUnitLink.mockResolvedValue({
      unidade_id: 1,
      perfil: 'DOCENTE',
      ativo: 1,
    });
    userModel.updateOwnProfile.mockResolvedValue(updatedUser);

    const res = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ nome: 'Prof. Atualizado', turno: 'NOITE' });

    expect(res.status).toBe(200);
    expect(res.body.data.nome).toBe('Prof. Atualizado');
    expect(userModel.updateOwnProfile).toHaveBeenCalledWith(7, {
      nome: 'Prof. Atualizado',
      turno: 'NOITE',
    });
  });

  it('rejeita turno inválido com 400', async () => {
    userModel.findActiveById.mockResolvedValue({
      id: 7,
      perfil: 'DOCENTE',
      unidade_id: 1,
      ativo: 1,
      must_change_password: 0,
    });
    userModel.findUserUnitLink.mockResolvedValue({
      unidade_id: 1,
      perfil: 'DOCENTE',
      ativo: 1,
    });

    const res = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ turno: 'MADRUGADA' });

    expect(res.status).toBe(400);
  });
});
