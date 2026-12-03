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
      .send({
        nome: 'Prof. Atualizado',
        turno: 'NOITE',
        matricula: 'MAT-001',
        curso_vinculado: 'Enfermagem',
        setor: 'Saúde',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.nome).toBe('Prof. Atualizado');
    expect(userModel.updateOwnProfile).toHaveBeenCalledWith(7, {
      nome: 'Prof. Atualizado',
      turno: 'NOITE',
      matricula: 'MAT-001',
      curso_vinculado: 'Enfermagem',
      setor: 'Saúde',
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

    const emptyName = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ nome: '   ' });
    expect(emptyName.status).toBe(400);

    const noFields = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({});
    expect(noFields.status).toBe(400);

    const invalidTypes = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ matricula: 12345 });
    expect(invalidTypes.status).toBe(400);

    const longName = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ nome: 'A'.repeat(121) });
    expect(longName.status).toBe(400);

    userModel.updateOwnProfile.mockResolvedValueOnce({
      id: 7,
      nome: 'Prof',
      turno: null,
      ativo: 1,
    });
    const clearTurno = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ turno: '', matricula: '   ' });
    expect(clearTurno.status).toBe(200);

    userModel.updateOwnProfile.mockResolvedValueOnce(null);
    const notFound = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ nome: 'Prof' });
    expect(notFound.status).toBe(404);

    const dupErr = new Error('dup');
    dupErr.code = 'ER_DUP_ENTRY';
    userModel.updateOwnProfile.mockRejectedValueOnce(dupErr);
    const conflict = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ matricula: 'DUP-1' });
    expect(conflict.status).toBe(409);

    const longMat = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'DOCENTE' }))
      .send({ matricula: 'M'.repeat(31) });
    expect(longMat.status).toBe(400);
  });

  it('respeita os limites das colunas: matricula VARCHAR(30) e setor VARCHAR(80)', async () => {
    userModel.findActiveById.mockResolvedValue({
      id: 7,
      perfil: 'COORDENACAO',
      unidade_id: 1,
      ativo: 1,
      must_change_password: 0,
    });
    userModel.findUserUnitLink.mockResolvedValue({
      unidade_id: 1,
      perfil: 'COORDENACAO',
      ativo: 1,
    });
    userModel.updateOwnProfile.mockResolvedValue({ id: 7, nome: 'Coord', ativo: 1 });

    const longSetor = await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'COORDENACAO' }))
      .send({ setor: 'S'.repeat(81) });
    expect(longSetor.status).toBe(400);
    expect(userModel.updateOwnProfile).not.toHaveBeenCalled();

    await request(app)
      .put('/api/users/me')
      .set('Authorization', bearer({ id: 7, perfil: 'COORDENACAO' }))
      .send({ matricula: 'M'.repeat(30), setor: 'S'.repeat(80) });
    expect(userModel.updateOwnProfile).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ matricula: 'M'.repeat(30), setor: 'S'.repeat(80) }),
    );
  });
});
