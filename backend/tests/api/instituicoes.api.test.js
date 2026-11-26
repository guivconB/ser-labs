import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/instituicaoModel.js', () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  countActiveUnidades: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
  findUserUnitLink: jest.fn(),
}));

const instituicaoModel = await import('../../src/models/instituicaoModel.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

const ADMIN = { id: 99, perfil: 'ADMIN' };
const COORD = { id: 1, perfil: 'COORDENACAO' };

describe('API /api/instituicoes (#26)', () => {
  beforeEach(() => {
    userModel.findActiveById.mockImplementation(async (id) => ({
      id,
      unidade_id: 1,
      perfil: Number(id) === 99 ? 'ADMIN' : 'COORDENACAO',
      area_id: null,
      timezone: 'America/Maceio',
      vinculo_ativo: 1,
      ativo: 1,
      must_change_password: 0,
    }));
  });

  it('nega acesso a COORDENACAO (403)', async () => {
    await request(app).get('/api/instituicoes').set('Authorization', bearer(COORD)).expect(403);
  });

  it('permite ADMIN listar, criar e editar instituições', async () => {
    instituicaoModel.findAll.mockResolvedValue([
      { id: 1, codigo: 'SER', nome: 'Ser Educacional', ativo: true },
    ]);
    const listRes = await request(app)
      .get('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .expect(200);
    expect(listRes.body.data).toHaveLength(1);

    instituicaoModel.create.mockResolvedValue({
      id: 2,
      codigo: 'UNINASSAU',
      nome: 'UNINASSAU',
      dominio_email: 'uninassau.edu.br',
      ativo: true,
    });
    const createRes = await request(app)
      .post('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'uninassau', nome: 'UNINASSAU', dominio_email: 'uninassau.edu.br' })
      .expect(201);
    expect(createRes.body.data.codigo).toBe('UNINASSAU');
  });

  it('bloqueia desativação de instituição com unidades ativas (409)', async () => {
    instituicaoModel.findById.mockResolvedValue({
      id: 1,
      codigo: 'SER',
      nome: 'Ser Educacional',
      ativo: true,
    });
    instituicaoModel.countActiveUnidades.mockResolvedValue(2);

    const res = await request(app)
      .put('/api/instituicoes/1')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser Educacional', ativo: false })
      .expect(409);

    expect(res.body.error).toMatch(/unidade\(s\) ativa\(s\)/i);
    expect(instituicaoModel.updateById).not.toHaveBeenCalled();
  });
});
