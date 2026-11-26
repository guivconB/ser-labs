import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { createAdminAccount } from '../../src/scripts/criarAdmin.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

const DOMINIO = '@teste-integracao.serlabs';
const SEED = { email: 'coordenacao@serlabs.edu.br', senha: 'coordenacao123' };

const emailAdmin1 = `admin_int_1_${Date.now()}@teste-integracao.serlabs`;
const emailAdmin2 = `admin_int_2_${Date.now()}@teste-integracao.serlabs`;
const SENHA_ADMIN = 'AdminForte@123';

let tokenCoord;

async function limpar() {
  await query('DELETE FROM usuarios WHERE email LIKE ?', [`%${DOMINIO}`]);
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);
  await limpar();
  const resLogin = await request(app).post('/api/users/login').send(SEED);
  expect(resLogin.status).toBe(200);
  tokenCoord = resLogin.body.token;
});

afterAll(async () => {
  await limpar();
  await pool.end();
});

describe('Integração: perfil ADMIN oculto (#25)', () => {
  it('cria ADMIN via script com must_change_password = TRUE, oculta da Coordenação e trava último ADMIN na LGPD', async () => {
    const admin1 = await createAdminAccount({
      nome: 'Admin Integracao 1',
      email: emailAdmin1,
      senha: SENHA_ADMIN,
      confirmacao: SENHA_ADMIN,
    });
    expect(admin1.perfil).toBe('ADMIN');

    // Login exige troca de senha e troca via /me/password
    const loginRes = await request(app)
      .post('/api/users/login')
      .send({ email: emailAdmin1, senha: SENHA_ADMIN });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.perfil).toBe('ADMIN');
    expect(loginRes.body.user.must_change_password).toBe(true);

    const novaSenha = 'AdminNova@456';
    const changeRes = await request(app)
      .put('/api/users/me/password')
      .set('Authorization', `Bearer ${loginRes.body.token}`)
      .send({ senha_atual: SENHA_ADMIN, senha_nova: novaSenha });
    expect(changeRes.status).toBe(200);

    // Coordenação não enxerga o ADMIN na listagem nem pelo ID
    const listRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${tokenCoord}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.some((u) => u.id === admin1.id || u.perfil === 'ADMIN')).toBe(false);

    const getRes = await request(app)
      .get(`/api/users/${admin1.id}`)
      .set('Authorization', `Bearer ${tokenCoord}`);
    expect(getRes.status).toBe(404);

    // Único ADMIN ativo não pode se anonimizar (409)
    const lgpdFail = await request(app)
      .delete('/api/lgpd/meus-dados')
      .set('Authorization', `Bearer ${loginRes.body.token}`)
      .send({ senha_atual: novaSenha, confirmacao: true });
    expect(lgpdFail.status).toBe(409);

    // Com um segundo ADMIN ativo, o primeiro consegue se anonimizar
    const hash2 = await bcrypt.hash(SENHA_ADMIN, 10);
    await query(
      `INSERT INTO usuarios (unidade_id, nome, email, senha_hash, perfil, must_change_password)
       VALUES (1, 'Admin Integracao 2', ?, ?, 'ADMIN', FALSE)`,
      [emailAdmin2, hash2],
    );

    const lgpdOk = await request(app)
      .delete('/api/lgpd/meus-dados')
      .set('Authorization', `Bearer ${loginRes.body.token}`)
      .send({ senha_atual: novaSenha, confirmacao: true });
    expect(lgpdOk.status).toBe(200);
  });
});
