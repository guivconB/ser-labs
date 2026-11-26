import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  create: jest.fn(),
  linkUserToUnit: jest.fn(),
  findAll: jest.fn(),
  findActiveById: jest.fn(),
  findUserUnitLink: jest.fn(),
  findUserUnits: jest.fn(),
  findActiveUnitById: jest.fn(),
  findAllActiveUnits: jest.fn(),
  findByEmail: jest.fn(),
  findById: jest.fn(),
  findByPerfil: jest.fn(),
  findPasswordHashById: jest.fn(),
  updatePasswordById: jest.fn(),
  updateById: jest.fn(),
  deactivateById: jest.fn(),
  countActiveByPerfil: jest.fn(),
  findStatusById: jest.fn(),
  reactivateById: jest.fn(),
  findInstitutionDomainByUnidadeId: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/lgpdModel.js', () => ({
  createConsentimento: jest.fn(),
  findConsentimentosByUsuario: jest.fn(),
  findResumoTratamentoByUsuario: jest.fn(),
  anonymizeUsuarioById: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/passwordResetModel.js', () => ({
  hasRecentToken: jest.fn(),
  createToken: jest.fn(),
  resetPasswordWithToken: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const lgpdModel = await import('../../src/models/lgpdModel.js');
const passwordResetModel = await import('../../src/models/passwordResetModel.js');
const { default: app } = await import('../../src/app.js');

const COORD_USER = {
  id: 1,
  unidade_id: 1,
  perfil: 'COORDENACAO',
  area_id: null,
  timezone: 'America/Maceio',
  vinculo_ativo: 1,
  ativo: 1,
  must_change_password: 0,
};

const ADMIN_USER = {
  id: 99,
  unidade_id: 1,
  perfil: 'ADMIN',
  area_id: null,
  timezone: 'America/Maceio',
  vinculo_ativo: 1,
  ativo: 1,
  must_change_password: 0,
};

describe('Perfil ADMIN oculto e anti-escalada (#25)', () => {
  beforeEach(() => {
    userModel.findActiveById.mockImplementation(async (id) => {
      if (Number(id) === ADMIN_USER.id) return ADMIN_USER;
      if (Number(id) === COORD_USER.id) return COORD_USER;
      return null;
    });
  });

  it('POST /api/users rejeita criação de perfil ADMIN mesmo por COORDENACAO ou ADMIN', async () => {
    const body = {
      nome: 'Tentativa Admin',
      email: 'tentativa@serlabs.edu.br',
      perfil: 'ADMIN',
    };

    const resCoord = await request(app)
      .post('/api/users')
      .set('Authorization', bearer({ id: COORD_USER.id, perfil: 'COORDENACAO' }))
      .send(body);
    expect(resCoord.status).toBe(400);
    expect(userModel.create).not.toHaveBeenCalled();

    const resAdmin = await request(app)
      .post('/api/users')
      .set('Authorization', bearer({ id: ADMIN_USER.id, perfil: 'ADMIN' }))
      .send(body);
    expect(resAdmin.status).toBe(400);
    expect(userModel.create).not.toHaveBeenCalled();
  });

  it('POST /api/users/import rejeita linha com perfil ADMIN no CSV', async () => {
    const csv = Buffer.from(
      'nome,email,perfil\nFulano Admin,fulano@serlabs.edu.br,ADMIN\n',
      'utf8',
    );

    const res = await request(app)
      .post('/api/users/import')
      .set('Authorization', bearer({ id: COORD_USER.id, perfil: 'COORDENACAO' }))
      .attach('arquivo', csv, 'usuarios.csv');

    expect(res.status).toBe(200);
    expect(res.body.criados).toBe(0);
    expect(res.body.erros).toHaveLength(1);
    expect(res.body.erros[0].motivo).toMatch(/perfil inválido/i);
    expect(userModel.create).not.toHaveBeenCalled();
  });

  it('COORDENACAO não consegue ver, editar, desativar nem reativar um ADMIN pelo ID', async () => {
    userModel.findById.mockResolvedValue({
      id: ADMIN_USER.id,
      unidade_id: 1,
      nome: 'Admin Oculto',
      email: 'admin@serlabs.edu.br',
      perfil: 'ADMIN',
      ativo: 1,
      anonimizado_em: null,
    });
    userModel.findUserUnits.mockResolvedValue([]);

    const authCoord = bearer({ id: COORD_USER.id, perfil: 'COORDENACAO' });

    const getRes = await request(app)
      .get(`/api/users/${ADMIN_USER.id}`)
      .set('Authorization', authCoord);
    expect(getRes.status).toBe(404);

    const putRes = await request(app)
      .put(`/api/users/${ADMIN_USER.id}`)
      .set('Authorization', authCoord)
      .send({ nome: 'Novo Nome', email: 'novo@serlabs.edu.br' });
    expect(putRes.status).toBe(404);
    expect(userModel.updateById).not.toHaveBeenCalled();

    const delRes = await request(app)
      .delete(`/api/users/${ADMIN_USER.id}`)
      .set('Authorization', authCoord);
    expect(delRes.status).toBe(404);
    expect(userModel.deactivateById).not.toHaveBeenCalled();

    userModel.findStatusById.mockResolvedValue({
      id: ADMIN_USER.id,
      perfil: 'ADMIN',
      ativo: 0,
      anonimizado_em: null,
    });
    const reactRes = await request(app)
      .patch(`/api/users/${ADMIN_USER.id}/reativar`)
      .set('Authorization', authCoord);
    expect(reactRes.status).toBe(404);
    expect(userModel.reactivateById).not.toHaveBeenCalled();
  });

  it('PUT /api/users/:id bloqueia tentativa de promover usuário a ADMIN via body', async () => {
    const res = await request(app)
      .put('/api/users/10')
      .set('Authorization', bearer({ id: COORD_USER.id, perfil: 'COORDENACAO' }))
      .send({ nome: 'Docente', email: 'docente@serlabs.edu.br', perfil: 'ADMIN' });

    expect(res.status).toBe(403);
    expect(userModel.updateById).not.toHaveBeenCalled();
  });

  it('POST /api/users/esqueci-senha responde igual para ADMIN e para e-mail inexistente', async () => {
    userModel.findByEmail.mockResolvedValueOnce({
      id: ADMIN_USER.id,
      email: 'admin@serlabs.edu.br',
      nome: 'Admin',
      perfil: 'ADMIN',
      ativo: 1,
    });
    passwordResetModel.hasRecentToken.mockResolvedValue(true);

    const resAdmin = await request(app)
      .post('/api/users/esqueci-senha')
      .send({ email: 'admin@serlabs.edu.br' });

    userModel.findByEmail.mockResolvedValueOnce(null);
    const resMissing = await request(app)
      .post('/api/users/esqueci-senha')
      .send({ email: 'naoexiste@serlabs.edu.br' });

    expect(resAdmin.status).toBe(200);
    expect(resMissing.status).toBe(200);
    expect(resAdmin.body).toEqual(resMissing.body);
  });

  it('ADMIN atravessa unidades via X-Unidade-Id sem precisar de vínculo em usuario_unidades', async () => {
    userModel.findActiveUnitById.mockResolvedValue({
      id: 2,
      instituicao_id: 2,
      codigo: 'SSA',
      nome: 'Unidade Salvador',
      timezone: 'America/Bahia',
    });
    userModel.findAll.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', bearer({ id: ADMIN_USER.id, perfil: 'ADMIN' }))
      .set('X-Unidade-Id', '2');

    expect(res.status).toBe(200);
    expect(userModel.findActiveUnitById).toHaveBeenCalledWith(2);
    expect(userModel.findUserUnitLink).not.toHaveBeenCalled();
  });

  it('ADMIN não pode solicitar ou aprovar reservas nem fazer trocas (403)', async () => {
    const authAdmin = bearer({ id: ADMIN_USER.id, perfil: 'ADMIN' });

    await request(app)
      .post('/api/reservations')
      .set('Authorization', authAdmin)
      .send({})
      .expect(403);
    await request(app)
      .patch('/api/reservations/1/approve')
      .set('Authorization', authAdmin)
      .expect(403);
    await request(app).post('/api/trocas').set('Authorization', authAdmin).send({}).expect(403);
  });

  it('ADMIN não pode anonimizar nem desativar o último ADMIN ativo (409)', async () => {
    const bcrypt = (await import('bcrypt')).default;
    const hash = await bcrypt.hash('SenhaForte123', 10);
    userModel.findPasswordHashById.mockResolvedValue(hash);
    const err = new Error('Não é possível anonimizar a única conta ADMIN ativa do sistema.');
    err.code = 'ULTIMO_ADMIN';
    lgpdModel.anonymizeUsuarioById.mockRejectedValue(err);

    const resLgpd = await request(app)
      .delete('/api/lgpd/meus-dados')
      .set('Authorization', bearer({ id: ADMIN_USER.id, perfil: 'ADMIN' }))
      .send({ senha_atual: 'SenhaForte123', confirmacao: true });

    expect(resLgpd.status).toBe(409);

    userModel.findById.mockResolvedValue({
      id: 100,
      perfil: 'ADMIN',
      ativo: 1,
    });
    userModel.countActiveByPerfil.mockResolvedValue(1);

    const resDelete = await request(app)
      .delete('/api/users/100')
      .set('Authorization', bearer({ id: ADMIN_USER.id, perfil: 'ADMIN' }));

    expect(resDelete.status).toBe(409);
    expect(userModel.deactivateById).not.toHaveBeenCalled();
  });

  it('ADMIN faz login com todas as unidades ativas e recebe 403 se X-Unidade-Id for inativa', async () => {
    const bcrypt = (await import('bcrypt')).default;
    const hash = await bcrypt.hash('SenhaForte123', 10);
    userModel.findByEmail.mockResolvedValue({
      id: ADMIN_USER.id,
      nome: 'Admin',
      email: 'admin@serlabs.edu.br',
      senha_hash: hash,
      perfil: 'ADMIN',
      unidade_id: 1,
      ativo: 1,
      must_change_password: 0,
    });
    userModel.findAllActiveUnits.mockResolvedValue([
      { id: 1, instituicao_id: 1, codigo: 'AJU', nome: 'Aracaju', timezone: 'America/Maceio' },
      { id: 2, instituicao_id: 2, codigo: 'SSA', nome: 'Salvador', timezone: 'America/Bahia' },
    ]);

    const loginRes = await request(app)
      .post('/api/users/login')
      .send({ email: 'admin@serlabs.edu.br', senha: 'SenhaForte123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.perfil).toBe('ADMIN');
    expect(loginRes.body.user.unidades).toHaveLength(2);

    userModel.findActiveUnitById.mockResolvedValueOnce(null);
    const forbidden = await request(app)
      .get('/api/users')
      .set('Authorization', bearer({ id: ADMIN_USER.id, perfil: 'ADMIN' }))
      .set('X-Unidade-Id', '999');
    expect(forbidden.status).toBe(403);
  });

  it('ADMIN consegue visualizar, editar e reativar usuário de outra unidade', async () => {
    const authAdmin = bearer({ id: ADMIN_USER.id, perfil: 'ADMIN' });
    userModel.findById.mockResolvedValue({
      id: 20,
      unidade_id: 2,
      nome: 'Docente Unidade 2',
      email: 'doc2@serlabs.edu.br',
      perfil: 'DOCENTE',
      ativo: 1,
      anonimizado_em: null,
    });
    userModel.findUserUnits.mockResolvedValue([]);

    await request(app).get('/api/users/20').set('Authorization', authAdmin).expect(200);

    userModel.findStatusById.mockResolvedValue({
      id: 20,
      perfil: 'DOCENTE',
      ativo: 1,
      anonimizado_em: null,
    });
    userModel.updateById.mockResolvedValue({
      id: 20,
      unidade_id: 2,
      nome: 'Docente Atualizado',
      email: 'doc2@serlabs.edu.br',
      perfil: 'DOCENTE',
      ativo: 1,
    });
    await request(app)
      .put('/api/users/20')
      .set('Authorization', authAdmin)
      .send({ nome: 'Docente Atualizado', email: 'doc2@serlabs.edu.br' })
      .expect(200);

    userModel.findStatusById.mockResolvedValue({
      id: 20,
      perfil: 'DOCENTE',
      ativo: 0,
      anonimizado_em: null,
    });
    userModel.reactivateById.mockResolvedValue({
      id: 20,
      unidade_id: 2,
      nome: 'Docente Atualizado',
      email: 'doc2@serlabs.edu.br',
      perfil: 'DOCENTE',
      ativo: 1,
    });
    await request(app).patch('/api/users/20/reativar').set('Authorization', authAdmin).expect(200);
  });
});
