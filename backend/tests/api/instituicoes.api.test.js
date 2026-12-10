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

  it('valida filtros, IDs inválidos, 404 e 409 de duplicidade', async () => {
    instituicaoModel.findAll.mockResolvedValue([]);
    await request(app)
      .get('/api/instituicoes?ativo=true')
      .set('Authorization', bearer(ADMIN))
      .expect(200);
    await request(app)
      .get('/api/instituicoes?ativo=false')
      .set('Authorization', bearer(ADMIN))
      .expect(200);
    await request(app)
      .get('/api/instituicoes?ativo=todos')
      .set('Authorization', bearer(ADMIN))
      .expect(200);
    await request(app)
      .get('/api/instituicoes?ativo=invalido')
      .set('Authorization', bearer(ADMIN))
      .expect(400);

    instituicaoModel.findById.mockResolvedValueOnce({
      id: 1,
      codigo: 'SER',
      nome: 'Ser',
      ativo: true,
    });
    await request(app).get('/api/instituicoes/1').set('Authorization', bearer(ADMIN)).expect(200);

    instituicaoModel.findById.mockResolvedValueOnce(null);
    await request(app).get('/api/instituicoes/99').set('Authorization', bearer(ADMIN)).expect(404);
    await request(app).get('/api/instituicoes/abc').set('Authorization', bearer(ADMIN)).expect(400);

    await request(app)
      .post('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: '', nome: '' })
      .expect(400);

    const dupErr = new Error('dup');
    dupErr.code = 'ER_DUP_ENTRY';
    instituicaoModel.create.mockRejectedValueOnce(dupErr);
    await request(app)
      .post('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser' })
      .expect(409);

    await request(app)
      .put('/api/instituicoes/abc')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser' })
      .expect(400);

    await request(app)
      .put('/api/instituicoes/1')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser', dominio_email: 'invalido' })
      .expect(400);

    await request(app)
      .post('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'INVALIDO @', nome: 'Ser' })
      .expect(400);

    await request(app)
      .post('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'x'.repeat(121) })
      .expect(400);

    await request(app)
      .post('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser', cnpj: '1'.repeat(19) })
      .expect(400);

    await request(app)
      .put('/api/instituicoes/1')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser', ativo: 'sim' })
      .expect(400);

    instituicaoModel.findById.mockResolvedValueOnce(null);
    await request(app)
      .put('/api/instituicoes/99')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser' })
      .expect(404);

    instituicaoModel.findById.mockResolvedValueOnce({
      id: 1,
      codigo: 'SER',
      nome: 'Ser',
      ativo: true,
    });
    instituicaoModel.updateById.mockResolvedValueOnce({
      id: 1,
      codigo: 'SER',
      nome: 'Ser 2',
      ativo: true,
    });
    await request(app)
      .put('/api/instituicoes/1')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'SER', nome: 'Ser 2', ativo: true })
      .expect(200);
  });
});
