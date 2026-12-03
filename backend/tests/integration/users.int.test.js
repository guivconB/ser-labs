import { createHash } from 'node:crypto';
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
      curso_vinculado: 'Enfermagem',
      setor: null,
      turno: null,
      area_id: 1,
      ativo: true,
      anonimizado: false,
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

  describe('edição completa pela Coordenação (issue #30)', () => {
    async function perfilEfetivo(id) {
      const [vinculo] = await query(
        'SELECT perfil, area_id FROM usuario_unidades WHERE usuario_id = ? AND unidade_id = 1',
        [id],
      );
      const [usuario] = await query(
        'SELECT perfil, area_id, curso_vinculado FROM usuarios WHERE id = ?',
        [id],
      );
      return { vinculo, usuario };
    }

    it('Docente vira Técnico: grava em usuarios e no vínculo da unidade, e o login já vê o perfil novo', async () => {
      const cadastro = await cadastrar({
        nome: 'Docente Promovida',
        email: email('promovida'),
        perfil: 'DOCENTE',
        curso_vinculado: 'Enfermagem',
      });
      expect(cadastro.status).toBe(201);
      const { id } = cadastro.body.data;

      const res = await comoCoordenacao(request(app).put(`/api/users/${id}`))
        .send({
          nome: 'Docente Promovida',
          email: email('promovida'),
          perfil: 'TECNICO',
          turno: 'MANHA',
          area_id: 1,
          matricula: 'INT-PROMO',
        })
        .expect(200);

      expect(res.body.data).toMatchObject({
        perfil: 'TECNICO',
        turno: 'MANHA',
        area_id: 1,
        curso_vinculado: null,
        matricula: 'INT-PROMO',
      });
      const { vinculo, usuario } = await perfilEfetivo(id);
      expect(vinculo).toMatchObject({ perfil: 'TECNICO', area_id: 1 });
      expect(usuario).toMatchObject({ perfil: 'TECNICO', area_id: 1, curso_vinculado: null });

      const login1 = await login({ email: email('promovida'), senha: cadastro.body.tempPassword });
      expect(login1.body.user).toMatchObject({ perfil: 'TECNICO' });

      const [auditoria] = await query(
        "SELECT detalhes FROM audit_logs WHERE acao = 'UPDATE_USER' AND entidade_id = ? ORDER BY id DESC LIMIT 1",
        [id],
      );
      const detalhes = JSON.stringify(auditoria.detalhes);
      expect(detalhes).toContain('perfil');
      expect(detalhes).not.toContain('INT-PROMO');
    });

    it('Docente com turma ativa não muda de perfil (409 com as quantidades)', async () => {
      const cadastro = await cadastrar({
        nome: 'Docente Com Turma',
        email: email('comturma'),
        perfil: 'DOCENTE',
      });
      const { id } = cadastro.body.data;
      await query(
        "INSERT INTO turmas (unidade_id, docente_id, curso, turma, qtd_alunos) VALUES (1, ?, 'Enfermagem', 'INT-T1', 20)",
        [id],
      );

      try {
        const res = await comoCoordenacao(request(app).put(`/api/users/${id}`)).send({
          nome: 'Docente Com Turma',
          email: email('comturma'),
          perfil: 'COORDENACAO',
        });

        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({
          code: 'DOCENTE_COM_PENDENCIAS',
          detalhes: { turmas_ativas: 1, reservas_futuras: 0 },
        });
        const { vinculo } = await perfilEfetivo(id);
        expect(vinculo.perfil).toBe('DOCENTE');
      } finally {
        await query('DELETE FROM turmas WHERE docente_id = ?', [id]);
      }
    });

    it('a Coordenação não muda o próprio perfil', async () => {
      const [seed] = await query('SELECT id, nome FROM usuarios WHERE email = ?', [SEED.email]);

      const res = await comoCoordenacao(request(app).put(`/api/users/${seed.id}`)).send({
        nome: seed.nome,
        email: SEED.email,
        perfil: 'DOCENTE',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('PROPRIO_PERFIL');
    });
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

  describe('esqueci a senha', () => {
    const sha256 = (valor) => createHash('sha256').update(valor).digest('hex');
    const tokensDe = (usuarioId) =>
      query(
        `SELECT token_hash, usado_em, TIMESTAMPDIFF(MINUTE, NOW(), expira_em) AS minutos_restantes
         FROM tokens_redefinicao_senha WHERE usuario_id = ? ORDER BY id`,
        [usuarioId],
      );

    async function cadastrarDocente(nome) {
      const res = await cadastrar({ nome, email: email(nome), perfil: 'DOCENTE' });
      expect(res.status).toBe(201);
      return { id: res.body.data.id, email: email(nome), senha: res.body.tempPassword };
    }

    // O token real só existe no email; aqui o teste grava um com valor conhecido.
    async function gravarToken(usuarioId, token, validade = 'DATE_ADD(NOW(), INTERVAL 60 MINUTE)') {
      await query(
        `INSERT INTO tokens_redefinicao_senha (usuario_id, token_hash, expira_em)
         VALUES (?, ?, ${validade})`,
        [usuarioId, sha256(token)],
      );
    }

    it('o pedido grava um token de 60 minutos e não repete em sequência', async () => {
      const docente = await cadastrarDocente('esqueci.pedido');

      await request(app)
        .post('/api/users/esqueci-senha')
        .send({ email: docente.email })
        .expect(200);
      await request(app)
        .post('/api/users/esqueci-senha')
        .send({ email: docente.email })
        .expect(200);

      const tokens = await tokensDe(docente.id);
      expect(tokens).toHaveLength(1);
      expect(tokens[0].token_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(tokens[0].usado_em).toBeNull();
      expect(Number(tokens[0].minutos_restantes)).toBeGreaterThanOrEqual(58);
      expect(Number(tokens[0].minutos_restantes)).toBeLessThanOrEqual(60);
    });

    it('email desconhecido recebe a mesma resposta e não grava nada', async () => {
      const antes = await query('SELECT COUNT(*) AS total FROM tokens_redefinicao_senha');

      const res = await request(app)
        .post('/api/users/esqueci-senha')
        .send({ email: email('nao.existe') });

      const depois = await query('SELECT COUNT(*) AS total FROM tokens_redefinicao_senha');
      expect(res.status).toBe(200);
      expect(depois[0].total).toBe(antes[0].total);
    });

    it('o token troca a senha uma única vez', async () => {
      const docente = await cadastrarDocente('esqueci.troca');
      await gravarToken(docente.id, 'token-valido-da-integracao');
      const corpo = { token: 'token-valido-da-integracao', senha_nova: 'senha-nova-123' };

      await request(app).post('/api/users/redefinir-senha').send(corpo).expect(200);

      // Quem redefine pelo link já escolheu a senha: a conta deixa de exigir a troca.
      const novoLogin = await login({ email: docente.email, senha: 'senha-nova-123' });
      expect(novoLogin.status).toBe(200);
      expect(novoLogin.body.user.must_change_password).toBe(false);
      expect((await login({ email: docente.email, senha: docente.senha })).status).toBe(401);
      const [token] = await tokensDe(docente.id);
      expect(token.usado_em).not.toBeNull();

      const repetido = await request(app)
        .post('/api/users/redefinir-senha')
        .send({ ...corpo, senha_nova: 'outra-senha-456' });
      expect(repetido.status).toBe(400);
      expect((await login({ email: docente.email, senha: 'senha-nova-123' })).status).toBe(200);
    });

    it('token expirado não troca a senha', async () => {
      const docente = await cadastrarDocente('esqueci.expirado');
      await gravarToken(docente.id, 'token-expirado', 'DATE_SUB(NOW(), INTERVAL 1 MINUTE)');

      const res = await request(app)
        .post('/api/users/redefinir-senha')
        .send({ token: 'token-expirado', senha_nova: 'senha-nova-123' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Link de redefinição inválido ou expirado');
      expect((await login({ email: docente.email, senha: docente.senha })).status).toBe(200);
    });

    it('usuário desativado não consegue usar o link', async () => {
      const docente = await cadastrarDocente('esqueci.desativado');
      await gravarToken(docente.id, 'token-de-desativado');
      await comoCoordenacao(request(app).delete(`/api/users/${docente.id}`)).expect(200);

      await request(app)
        .post('/api/users/redefinir-senha')
        .send({ token: 'token-de-desativado', senha_nova: 'senha-nova-123' })
        .expect(400);
    });
  });
});
