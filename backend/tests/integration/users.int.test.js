import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';
import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

// Teste de integração ponta a ponta: HTTP -> Express -> controller -> service -> model -> MySQL real.
// Nada é mockado. Valida o que os testes com mock não conseguem garantir:
//   - o SQL roda de verdade no schema.sql atual;
//   - os códigos de erro do MySQL (duplicidade, chave estrangeira) são os que o controller espera;
//   - o seed da Coordenação documentado no COMO_RODAR.md funciona.

// Todo usuário criado aqui usa este domínio, para a limpeza nunca tocar no seed.
const DOMINIO = '@teste-integracao.serlabs';
const email = (nome) => `${nome}${DOMINIO}`;

const SEED = { email: 'coordenacao@serlabs.edu.br', senha: 'coordenacao123' };

async function limparUsuariosDeTeste() {
  await query('DELETE FROM usuarios WHERE email LIKE ?', [`%${DOMINIO}`]);
}

async function login(credenciais) {
  return request(app).post('/api/users/login').send(credenciais);
}

async function tokenDe(credenciais) {
  const res = await login(credenciais);
  expect(res.status).toBe(200);
  return res.body.token;
}

let tokenCoordenacao;

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);
  await limparUsuariosDeTeste();
  tokenCoordenacao = await tokenDe(SEED);
});

afterAll(async () => {
  await limparUsuariosDeTeste();
  await pool.end();
});

const comoCoordenacao = (req) => req.set('Authorization', `Bearer ${tokenCoordenacao}`);

async function cadastrar(dados) {
  return comoCoordenacao(request(app).post('/api/users')).send(dados);
}

describe('Integração: usuários com MySQL real', () => {
  it('o seed da Coordenação (documentado no COMO_RODAR.md) consegue fazer login', async () => {
    const res = await login(SEED);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: SEED.email, perfil: 'COORDENACAO' });
  });

  it('ciclo de vida completo: cadastro, primeiro login, edição e desativação', async () => {
    // 1. Coordenação cadastra uma docente
    const cadastro = await cadastrar({
      nome: 'Docente Integração',
      email: email('docente'),
      perfil: 'DOCENTE',
      matricula: 'INT-0001',
      curso_vinculado: 'Enfermagem',
      area_id: 1,
    });
    expect(cadastro.status).toBe(201);
    const { id } = cadastro.body.data;
    const { tempPassword } = cadastro.body;

    // 2. No banco fica só o hash bcrypt, nunca a senha temporária
    const [linha] = await query('SELECT senha_hash, ativo, area_id FROM usuarios WHERE id = ?', [
      id,
    ]);
    expect(linha.senha_hash).not.toBe(tempPassword);
    await expect(bcrypt.compare(tempPassword, linha.senha_hash)).resolves.toBe(true);
    expect(linha).toMatchObject({ ativo: 1, area_id: 1 });

    // 3. A docente entra com a senha temporária e respeita as permissões do perfil
    const tokenDocenteTemporario = await tokenDe({
      email: email('docente'),
      senha: tempPassword,
    });
    const authTemporario = { Authorization: `Bearer ${tokenDocenteTemporario}` };
    await request(app).get('/api/users').set(authTemporario).expect(403);
    await request(app)
      .put('/api/users/me/password')
      .set(authTemporario)
      .send({ senha_atual: tempPassword, senha_nova: 'NovaSenha123!' })
      .expect(200);
    const tokenDocente = await tokenDe({
      email: email('docente'),
      senha: 'NovaSenha123!',
    });
    const auth = { Authorization: `Bearer ${tokenDocente}` };
    const propria = await request(app).get(`/api/users/${id}`).set(auth).expect(200);
    expect(propria.body.data).toMatchObject({
      id,
      nome: 'Docente Integração',
      email: email('docente'),
      matricula: 'INT-0001',
      perfil: 'DOCENTE',
      curso_vinculado: 'Enfermagem',
      setor: null,
      turno: null,
      area_id: 1,
      ativo: true,
    });
    expect(propria.body.data).toHaveProperty('criado_em');
    expect(propria.body.data).not.toHaveProperty('senha_hash');

    // 4. A listagem traz a docente e não expõe senha de ninguém
    const lista = await comoCoordenacao(request(app).get('/api/users')).expect(200);
    expect(lista.body.data.map((u) => u.email)).toContain(email('docente'));
    expect(lista.body.data.find((u) => u.email === email('docente'))).toEqual({
      id,
      nome: 'Docente Integração',
      email: email('docente'),
      matricula: 'INT-0001',
      perfil: 'DOCENTE',
      area_id: 1,
      ativo: true,
    });
    lista.body.data.forEach((u) => expect(u).not.toHaveProperty('senha_hash'));

    // 5. Coordenação edita nome e email
    const edicao = await comoCoordenacao(request(app).put(`/api/users/${id}`))
      .send({ nome: 'Docente Renomeada', email: email('docente.nova') })
      .expect(200);
    expect(edicao.body.data).toMatchObject({
      id,
      nome: 'Docente Renomeada',
      email: email('docente.nova'),
      matricula: 'INT-0001',
      perfil: 'DOCENTE',
      curso_vinculado: 'Enfermagem',
      ativo: true,
    });
    expect(edicao.body.data).not.toHaveProperty('senha_hash');

    // 6. Desativação: some o acesso, mas o registro continua no banco
    await comoCoordenacao(request(app).delete(`/api/users/${id}`)).expect(200);
    await comoCoordenacao(request(app).delete(`/api/users/${id}`)).expect(404);
    await login({ email: email('docente.nova'), senha: 'NovaSenha123!' }).then((res) =>
      expect(res.status).toBe(401),
    );
    const [desativado] = await query('SELECT ativo FROM usuarios WHERE id = ?', [id]);
    expect(desativado.ativo).toBe(0);
  });

  it('retorna turno e área no perfil completo de técnico', async () => {
    const dados = {
      nome: 'Técnico Integração',
      email: email('tecnico'),
      perfil: 'TECNICO',
      turno: 'NOITE',
      area_id: 1,
    };
    const cadastro = await cadastrar(dados);
    expect(cadastro.status).toBe(201);

    const { id } = cadastro.body.data;
    const tokenTemporario = await tokenDe({
      email: dados.email,
      senha: cadastro.body.tempPassword,
    });
    await request(app)
      .put('/api/users/me/password')
      .set('Authorization', 'Bearer ' + tokenTemporario)
      .send({ senha_atual: cadastro.body.tempPassword, senha_nova: 'NovaSenha123!' })
      .expect(200);
    const token = await tokenDe({ email: dados.email, senha: 'NovaSenha123!' });
    const perfil = await request(app)
      .get('/api/users/' + id)
      .set('Authorization', 'Bearer ' + token)
      .expect(200);

    expect(perfil.body.data).toMatchObject({
      id,
      nome: dados.nome,
      email: dados.email,
      matricula: null,
      perfil: 'TECNICO',
      curso_vinculado: null,
      setor: null,
      turno: 'NOITE',
      area_id: 1,
      ativo: true,
    });
    expect(perfil.body.data).toHaveProperty('criado_em');
    expect(perfil.body.data).not.toHaveProperty('senha_hash');
  });

  describe('erros do MySQL viram respostas HTTP corretas', () => {
    // Estes testes provocam erros de propósito; o db.js loga cada um no console.
    beforeEach(() => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('email duplicado -> 409 (UNIQUE em usuarios.email)', async () => {
      await cadastrar({ nome: 'A', email: email('dup'), perfil: 'TECNICO' }).then((res) =>
        expect(res.status).toBe(201),
      );

      const res = await cadastrar({ nome: 'B', email: email('dup'), perfil: 'TECNICO' });

      expect(res.status).toBe(409);
    });

    it('matrícula duplicada -> 409 (UNIQUE em usuarios.matricula)', async () => {
      const base = { nome: 'A', perfil: 'DOCENTE', matricula: 'INT-DUP' };
      await cadastrar({ ...base, email: email('mat1') }).then((res) =>
        expect(res.status).toBe(201),
      );

      const res = await cadastrar({ ...base, email: email('mat2') });

      expect(res.status).toBe(409);
    });

    it('area_id inexistente -> 400 (FOREIGN KEY para areas)', async () => {
      const res = await cadastrar({
        nome: 'A',
        email: email('area'),
        perfil: 'TECNICO',
        area_id: 99,
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/area_id/);
    });

    it('editar para um email que já existe -> 409', async () => {
      await cadastrar({ nome: 'A', email: email('ocupado'), perfil: 'TECNICO' });
      const outro = await cadastrar({ nome: 'B', email: email('livre'), perfil: 'TECNICO' });

      const res = await comoCoordenacao(request(app).put(`/api/users/${outro.body.data.id}`)).send({
        nome: 'B',
        email: email('ocupado'),
      });

      expect(res.status).toBe(409);
    });
  });

  it('a Coordenação não consegue desativar a própria conta', async () => {
    const [seed] = await query('SELECT id FROM usuarios WHERE email = ?', [SEED.email]);

    await comoCoordenacao(request(app).delete(`/api/users/${seed.id}`)).expect(403);
  });
});
