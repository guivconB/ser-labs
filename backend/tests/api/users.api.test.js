import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';
import { buildUser, buildUserRow, mysqlError } from '../helpers/factories.js';

// Testes de API: requisições HTTP reais contra o app Express.
// Rotas, middlewares, controllers, service, bcrypt e JWT rodam de verdade.
// Só a persistência (userModel) é substituída, para controlar o que o "banco" devolve.
jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findByEmail: jest.fn(),
  findById: jest.fn(),
  findActiveById: jest.fn(),
  updateById: jest.fn(),
  findUnitProfile: jest.fn(),
  countOtherActiveCoordenacoes: jest.fn(),
  countDocentePendencias: jest.fn(),
  deactivateById: jest.fn(),
  findStatusById: jest.fn(),
  reactivateById: jest.fn(),
  findPasswordHashById: jest.fn(),
  updatePasswordById: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/passwordResetModel.js', () => ({
  createToken: jest.fn(),
  hasRecentToken: jest.fn(),
  resetPasswordWithToken: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/auditLogModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const passwordResetModel = await import('../../src/models/passwordResetModel.js');
const auditLogModel = await import('../../src/models/auditLogModel.js');
const { default: app } = await import('../../src/app.js');

const COORDENACAO = { id: 1, perfil: 'COORDENACAO' };
const TECNICO = { id: 2, perfil: 'TECNICO' };
const DOCENTE = { id: 3, perfil: 'DOCENTE' };
const resumo = (user) => ({
  id: user.id,
  nome: user.nome,
  email: user.email,
  matricula: user.matricula ?? null,
  perfil: user.perfil,
  curso_vinculado: user.curso_vinculado ?? null,
  setor: user.setor ?? null,
  turno: user.turno ?? null,
  area_id: user.area_id ?? null,
  ativo: Boolean(Number(user.ativo)),
  anonimizado: Boolean(user.anonimizado_em),
});
const perfilCompleto = (user) => ({
  id: user.id,
  nome: user.nome,
  email: user.email,
  matricula: user.matricula,
  perfil: user.perfil,
  curso_vinculado: user.curso_vinculado,
  setor: user.setor,
  turno: user.turno,
  area_id: user.area_id,
  ativo: Boolean(Number(user.ativo)),
  criado_em: user.criado_em,
});

beforeEach(() => {
  userModel.findActiveById.mockImplementation(async (id) => ({
    id,
    perfil: { 1: 'COORDENACAO', 2: 'TECNICO', 3: 'DOCENTE' }[id],
    ativo: 1,
  }));
});

describe('API /api/users', () => {
  describe('POST /login', () => {
    const SENHA = 'senha-correta-123';
    let senhaHash;

    beforeAll(async () => {
      senhaHash = await bcrypt.hash(SENHA, 4);
    });

    it('autentica e devolve um token que abre as rotas protegidas', async () => {
      userModel.findByEmail.mockResolvedValue(
        buildUserRow({ id: 1, perfil: 'COORDENACAO', senha_hash: senhaHash }),
      );
      userModel.findAll.mockResolvedValue([]);

      const login = await request(app)
        .post('/api/users/login')
        .send({ email: 'coord@x.com', senha: SENHA })
        .expect(200);

      expect(login.body).toMatchObject({
        message: 'Login realizado com sucesso',
        token: expect.any(String),
        user: { id: 1, perfil: 'COORDENACAO' },
      });
      expect(login.body.user).not.toHaveProperty('senha_hash');

      await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${login.body.token}`)
        .expect(200);
    });

    it.each([
      ['sem corpo', undefined],
      ['sem senha', { email: 'a@b.com' }],
      ['sem email', { senha: 'x' }],
      ['com campos vazios', { email: '', senha: '' }],
    ])('responde 400 %s', async (_caso, body) => {
      const res = await request(app).post('/api/users/login').send(body).expect(400);

      expect(res.body).toEqual({ error: 'email e senha são obrigatórios' });
    });

    // O desativado usa a senha CORRETA: assim o teste prova que é o `ativo` que barra o acesso.
    it.each([
      ['email inexistente', () => null, SENHA],
      ['senha errada', () => buildUserRow({ senha_hash: senhaHash }), 'senha-errada'],
      ['usuário desativado', () => buildUserRow({ ativo: 0, senha_hash: senhaHash }), SENHA],
    ])('responde 401 com mensagem genérica para %s', async (_caso, row, senha) => {
      userModel.findByEmail.mockResolvedValue(row());

      const res = await request(app)
        .post('/api/users/login')
        .send({ email: 'a@b.com', senha })
        .expect(401);

      expect(res.body).toEqual({ error: 'Email ou senha inválidos' });
    });

    it('responde 500 sem vazar detalhes internos quando o banco falha', async () => {
      userModel.findByEmail.mockRejectedValue(new Error('ECONNREFUSED 10.0.0.5:3306'));

      const res = await request(app)
        .post('/api/users/login')
        .send({ email: 'a@b.com', senha: 'x' })
        .expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('POST / (cadastro)', () => {
    const novoUsuario = { nome: 'Ana Lima', email: 'ana@faculdade.edu.br', perfil: 'DOCENTE' };

    const cadastrar = (body, claims = COORDENACAO) =>
      request(app).post('/api/users').set('Authorization', bearer(claims)).send(body);

    it('cria a conta e devolve a senha temporária (somente Coordenação)', async () => {
      userModel.create.mockResolvedValue(buildUser({ id: 20, ...novoUsuario }));

      const res = await cadastrar({ ...novoUsuario, curso_vinculado: 'Enfermagem' }).expect(201);

      expect(res.body).toEqual({
        message: 'Conta criada',
        data: { id: 20, ...novoUsuario },
        tempPassword: expect.any(String),
      });

      // O que foi para o banco é o hash da senha devolvida, nunca a senha em texto puro.
      const [gravado] = userModel.create.mock.calls[0];
      expect(gravado).toMatchObject({ ...novoUsuario, curso_vinculado: 'Enfermagem' });
      await expect(bcrypt.compare(res.body.tempPassword, gravado.senha_hash)).resolves.toBe(true);

      // Auditoria de CREATE_USER grava apenas dados não pessoais (perfil), sem e-mail (LGPD).
      expect(auditLogModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: 'CREATE_USER',
          entidade: 'usuarios',
          entidade_id: 20,
          detalhes: { perfil: 'DOCENTE' },
        }),
      );
      const [auditPayload] = auditLogModel.create.mock.calls[0];
      expect(auditPayload.detalhes).not.toHaveProperty('email');
      expect(auditPayload.detalhes).not.toHaveProperty('nome');
      expect(auditPayload.detalhes).not.toHaveProperty('matricula');
    });

    it('responde 401 sem token', async () => {
      await request(app).post('/api/users').send(novoUsuario).expect(401);
      expect(userModel.create).not.toHaveBeenCalled();
    });

    it.each([DOCENTE, TECNICO])('responde 403 para o perfil $perfil', async (claims) => {
      await cadastrar(novoUsuario, claims).expect(403);
      expect(userModel.create).not.toHaveBeenCalled();
    });

    it.each([
      ['sem corpo', undefined, /obrigatórios/],
      ['sem nome', { email: 'a@b.com', perfil: 'DOCENTE' }, /obrigatórios/],
      ['sem email', { nome: 'A', perfil: 'DOCENTE' }, /obrigatórios/],
      ['sem perfil', { nome: 'A', email: 'a@b.com' }, /obrigatórios/],
      ['com perfil inexistente', { ...novoUsuario, perfil: 'ADMIN' }, /perfil inválido/],
      ['com turno inexistente', { ...novoUsuario, turno: 'MADRUGADA' }, /turno inválido/],
      [
        'com unidade_id inválido (texto)',
        { ...novoUsuario, unidade_id: 'abc' },
        /unidade_id inválido/,
      ],
      ['com unidade_id inválido (zero)', { ...novoUsuario, unidade_id: 0 }, /unidade_id inválido/],
      [
        'com unidade_id inválido (booleano)',
        { ...novoUsuario, unidade_id: true },
        /unidade_id inválido/,
      ],
    ])('responde 400 %s', async (_caso, body, mensagem) => {
      const res = await cadastrar(body).expect(400);

      expect(res.body.error).toMatch(mensagem);
      expect(userModel.create).not.toHaveBeenCalled();
    });

    it('responde 403 quando Coordenação tenta criar usuário em outra unidade sem vínculo', async () => {
      const res = await cadastrar({ ...novoUsuario, unidade_id: 2 }).expect(403);

      expect(res.body.error).toMatch(/vínculo de Coordenação com a unidade/i);
      expect(userModel.create).not.toHaveBeenCalled();
    });

    it.each([
      ['ER_DUP_ENTRY', 409, /já existe um usuário/i],
      ['ER_NO_REFERENCED_ROW_2', 400, /area_id/],
    ])('traduz o erro %s do MySQL para HTTP %i', async (code, status, mensagem) => {
      userModel.create.mockRejectedValue(mysqlError(code));

      const res = await cadastrar(novoUsuario).expect(status);

      expect(res.body.error).toMatch(mensagem);
    });

    it('responde 500 para erros inesperados', async () => {
      userModel.create.mockRejectedValue(new Error('boom'));

      const res = await cadastrar(novoUsuario).expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('GET / (listagem)', () => {
    it('lista os usuários para Coordenação', async () => {
      const usuarios = [buildUser({ id: 1 }), buildUser({ id: 2 })];
      userModel.findAll.mockResolvedValue(usuarios);

      const res = await request(app).get('/api/users').set('Authorization', bearer(COORDENACAO));

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual(usuarios.map(resumo));
    });

    it.each([DOCENTE, TECNICO])('responde 403 para listagem do perfil $perfil', async (claims) => {
      await request(app).get('/api/users').set('Authorization', bearer(claims)).expect(403);
      expect(userModel.findAll).not.toHaveBeenCalled();
    });

    it('responde 401 sem token', async () => {
      await request(app).get('/api/users').expect(401);
    });

    it('rejeita token de conta que foi desativada depois do login', async () => {
      userModel.findActiveById.mockResolvedValue({
        id: COORDENACAO.id,
        perfil: COORDENACAO.perfil,
        ativo: 0,
      });
      await request(app).get('/api/users').set('Authorization', bearer(COORDENACAO)).expect(401);
      expect(userModel.findAll).not.toHaveBeenCalled();
    });

    it('rejeita token sem usuário correspondente no banco', async () => {
      userModel.findActiveById.mockResolvedValue(null);

      await request(app).get('/api/users').set('Authorization', bearer(COORDENACAO)).expect(401);
      expect(userModel.findAll).not.toHaveBeenCalled();
    });

    it('responde 500 quando o banco falha', async () => {
      userModel.findAll.mockRejectedValue(new Error('boom'));

      await request(app).get('/api/users').set('Authorization', bearer(COORDENACAO)).expect(500);
    });
  });

  describe('GET /:id', () => {
    const buscar = (id, claims = DOCENTE) =>
      request(app).get(`/api/users/${id}`).set('Authorization', bearer(claims));

    it('o usuário consulta o próprio perfil completo', async () => {
      const usuario = buildUser({ id: DOCENTE.id });
      userModel.findById.mockResolvedValue(usuario);

      const res = await buscar(DOCENTE.id).expect(200);

      expect(res.body.data).toEqual(perfilCompleto(usuario));
      expect(res.body.data).not.toHaveProperty('senha_hash');
      expect(userModel.findById).toHaveBeenCalledWith(DOCENTE.id);
    });

    it('o Técnico consulta o próprio perfil', async () => {
      const usuario = buildUser({ id: TECNICO.id, perfil: TECNICO.perfil });
      userModel.findById.mockResolvedValue(usuario);

      const res = await buscar(TECNICO.id, TECNICO).expect(200);

      expect(res.body.data).toEqual(perfilCompleto(usuario));
      expect(res.body.data).not.toHaveProperty('senha_hash');
    });

    it('impede consultar o perfil de outra pessoa sem permissão administrativa', async () => {
      await buscar(9).expect(403);
      expect(userModel.findById).not.toHaveBeenCalled();
    });

    it('permite à Coordenação consultar outro perfil completo', async () => {
      const usuario = buildUser({ id: 9 });
      userModel.findById.mockResolvedValue(usuario);

      const res = await buscar(9, COORDENACAO).expect(200);
      expect(res.body.data).toEqual(perfilCompleto(usuario));
      expect(res.body.data).not.toHaveProperty('senha_hash');
    });

    it.each(['abc', '0', '-1', '1.5', '9007199254740993'])(
      'responde 400 para o id "%s"',
      async (id) => {
        await buscar(id).expect(400);
        expect(userModel.findById).not.toHaveBeenCalled();
      },
    );

    it('responde 404 quando o usuário não existe', async () => {
      userModel.findById.mockResolvedValue(null);

      await buscar(999, COORDENACAO).expect(404);
    });

    it('responde 401 sem token', async () => {
      await request(app).get('/api/users/1').expect(401);
    });

    it('responde 500 quando o banco falha', async () => {
      userModel.findById.mockRejectedValue(new Error('boom'));

      await buscar(1, COORDENACAO).expect(500);
    });
  });

  describe('PUT /:id', () => {
    const dados = { nome: 'Nome Novo', email: 'novo@faculdade.edu.br' };
    const editar = (id, body = dados, claims = COORDENACAO) =>
      request(app).put(`/api/users/${id}`).set('Authorization', bearer(claims)).send(body);

    it('atualiza nome e email (somente Coordenação)', async () => {
      const atualizado = buildUser({ id: 9, ...dados });
      userModel.findById.mockResolvedValue(buildUser({ id: 9 }));
      userModel.updateById.mockResolvedValue(atualizado);

      const res = await editar(9).expect(200);

      expect(res.body.data).toEqual(perfilCompleto(atualizado));
      expect(res.body.data).not.toHaveProperty('senha_hash');
      expect(userModel.updateById).toHaveBeenCalledWith(9, dados, { unidade_id: 1 });
    });

    it('ignora campos que não podem ser editados por esta rota', async () => {
      userModel.findById.mockResolvedValue(buildUser({ id: 9 }));
      userModel.updateById.mockResolvedValue(buildUser({ id: 9 }));

      await editar(9, { ...dados, ativo: true, senha_hash: 'x', criado_em: 'x' }).expect(200);

      expect(userModel.updateById).toHaveBeenCalledWith(9, dados, { unidade_id: 1 });
    });

    describe('edição completa (issue #30)', () => {
      const docente = buildUser({ id: 9, perfil: 'DOCENTE', curso_vinculado: 'Enfermagem' });

      beforeEach(() => {
        userModel.findById.mockResolvedValue(docente);
        userModel.findStatusById.mockResolvedValue({ id: 9, ativo: 1, anonimizado_em: null });
        userModel.findUnitProfile.mockResolvedValue({ id: 9, perfil: 'DOCENTE', area_id: null });
        userModel.countOtherActiveCoordenacoes.mockResolvedValue(1);
        userModel.countDocentePendencias.mockResolvedValue({ turmas: 0, reservas: 0 });
        userModel.updateById.mockImplementation(async (id, campos) =>
          buildUser({ ...docente, ...campos, id }),
        );
        auditLogModel.create.mockResolvedValue({ id: 1 });
      });

      it('Coordenação muda o perfil de um Docente para Técnico', async () => {
        const res = await editar(9, {
          ...dados,
          perfil: 'TECNICO',
          turno: 'NOITE',
          area_id: 2,
          matricula: 'T-001',
        }).expect(200);

        expect(res.body.data).toMatchObject({
          perfil: 'TECNICO',
          turno: 'NOITE',
          area_id: 2,
          curso_vinculado: null,
          matricula: 'T-001',
        });
        expect(userModel.updateById).toHaveBeenCalledWith(
          9,
          expect.objectContaining({ perfil: 'TECNICO', area_id: 2, curso_vinculado: null }),
          { unidade_id: 1 },
        );
      });

      it('registra na auditoria os campos alterados, sem valores pessoais', async () => {
        await editar(9, {
          ...dados,
          perfil: 'TECNICO',
          turno: 'NOITE',
          area_id: 2,
          matricula: 'T-001',
        }).expect(200);

        const registro = auditLogModel.create.mock.calls.at(-1)[0];
        const detalhes = JSON.stringify(registro.detalhes ?? registro);
        expect(detalhes).toContain('perfil');
        expect(detalhes).toContain('matricula');
        expect(detalhes).not.toContain('T-001');
        expect(detalhes).not.toContain(dados.email);
      });

      it.each([
        ['perfil inválido', { perfil: 'ALUNO' }, /perfil inválido/],
        ['turno inválido', { turno: 'MADRUGADA' }, /turno inválido/],
        ['setor longo', { setor: 's'.repeat(81) }, /no máximo 80/],
        ['Técnico sem área', { perfil: 'TECNICO' }, /área de atuação/],
      ])('responde 400 com %s', async (_caso, extra, mensagem) => {
        const res = await editar(9, { ...dados, ...extra }).expect(400);

        expect(res.body.error).toMatch(mensagem);
        expect(userModel.updateById).not.toHaveBeenCalled();
      });

      it('responde 400 quando area_id não existe', async () => {
        userModel.updateById.mockRejectedValue(mysqlError('ER_NO_REFERENCED_ROW_2'));

        const res = await editar(9, { ...dados, perfil: 'TECNICO', area_id: 99 }).expect(400);

        expect(res.body.error).toMatch(/area_id/);
      });

      it('responde 403 ao tentar atribuir ADMIN', async () => {
        await editar(9, { ...dados, perfil: 'ADMIN' }).expect(403);
        expect(userModel.updateById).not.toHaveBeenCalled();
      });

      it('responde 409 quando a Coordenação tenta mudar o próprio perfil', async () => {
        userModel.findById.mockResolvedValue(buildUser({ id: 1, perfil: 'COORDENACAO' }));
        userModel.findUnitProfile.mockResolvedValue({
          id: 1,
          perfil: 'COORDENACAO',
          area_id: null,
        });

        const res = await editar(1, { ...dados, perfil: 'DOCENTE' }).expect(409);

        expect(res.body.code).toBe('PROPRIO_PERFIL');
        expect(userModel.updateById).not.toHaveBeenCalled();
      });

      it('responde 409 ao tirar o perfil da última Coordenação da unidade', async () => {
        userModel.findUnitProfile.mockResolvedValue({
          id: 9,
          perfil: 'COORDENACAO',
          area_id: null,
        });
        userModel.countOtherActiveCoordenacoes.mockResolvedValue(0);

        const res = await editar(9, { ...dados, perfil: 'DOCENTE' }).expect(409);

        expect(res.body.code).toBe('ULTIMA_COORDENACAO');
      });

      it('responde 409 com as quantidades quando o Docente tem turmas ou reservas futuras', async () => {
        userModel.countDocentePendencias.mockResolvedValue({ turmas: 1, reservas: 2 });

        const res = await editar(9, { ...dados, perfil: 'COORDENACAO' }).expect(409);

        expect(res.body).toMatchObject({
          code: 'DOCENTE_COM_PENDENCIAS',
          detalhes: { turmas_ativas: 1, reservas_futuras: 2 },
        });
        expect(userModel.updateById).not.toHaveBeenCalled();
      });

      it('responde 409 quando a matrícula já pertence a outro usuário', async () => {
        userModel.updateById.mockRejectedValue(
          Object.assign(mysqlError('ER_DUP_ENTRY'), {
            message: "Duplicate entry 'T-001' for key 'usuarios.matricula'",
          }),
        );

        const res = await editar(9, { ...dados, matricula: 'T-001' }).expect(409);

        expect(res.body.error).toMatch(/matrícula/);
      });
    });

    it.each([DOCENTE, TECNICO])('responde 403 para o perfil $perfil', async (claims) => {
      await editar(9, dados, claims).expect(403);
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it.each([
      ['id inválido', 'abc', dados],
      ['corpo vazio', 9, {}],
      ['sem nome', 9, { email: 'a@b.com' }],
      ['sem email', 9, { nome: 'A' }],
    ])('responde 400 com %s', async (_caso, id, body) => {
      await editar(id, body).expect(400);
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 400 sem corpo na requisição', async () => {
      await request(app).put('/api/users/9').set('Authorization', bearer(COORDENACAO)).expect(400);
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 404 quando o usuário não existe', async () => {
      userModel.findById.mockResolvedValue(null);

      await editar(999).expect(404);
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 409 quando a conta está anonimizada pela LGPD', async () => {
      userModel.findById.mockResolvedValue(
        buildUser({ id: 9, anonimizado_em: '2026-11-12 10:00:00' }),
      );

      const res = await editar(9).expect(409);

      expect(res.body.error).toMatch(/anonimizada pela LGPD/i);
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 409 quando o email já pertence a outro usuário', async () => {
      userModel.findById.mockResolvedValue(buildUser({ id: 9 }));
      userModel.updateById.mockRejectedValue(mysqlError('ER_DUP_ENTRY'));

      await editar(9).expect(409);
    });

    it('responde 500 para erros inesperados', async () => {
      userModel.findById.mockRejectedValue(new Error('boom'));

      await editar(9).expect(500);
    });
  });

  describe('DELETE /:id (desativação)', () => {
    const desativar = (id, claims = COORDENACAO) =>
      request(app).delete(`/api/users/${id}`).set('Authorization', bearer(claims));

    it('desativa o usuário (somente Coordenação)', async () => {
      userModel.deactivateById.mockResolvedValue(true);

      const res = await desativar(9).expect(200);

      expect(res.body).toEqual({ message: 'Usuário desativado com sucesso' });
      expect(userModel.deactivateById).toHaveBeenCalledWith(9);
    });

    it('impede a Coordenação de desativar a própria conta', async () => {
      const res = await desativar(COORDENACAO.id).expect(403);

      expect(res.body.error).toMatch(/própria conta/);
      expect(userModel.deactivateById).not.toHaveBeenCalled();
    });

    it.each([DOCENTE, TECNICO])('responde 403 para o perfil $perfil', async (claims) => {
      await desativar(9, claims).expect(403);
      expect(userModel.deactivateById).not.toHaveBeenCalled();
    });

    it('responde 400 para id inválido', async () => {
      await desativar('abc').expect(400);
    });

    it('responde 404 quando o usuário não existe ou já está desativado', async () => {
      userModel.deactivateById.mockResolvedValue(false);

      await desativar(9).expect(404);
    });

    it('responde 500 quando o banco falha', async () => {
      userModel.deactivateById.mockRejectedValue(new Error('boom'));

      await desativar(9).expect(500);
    });
  });

  describe('conta com senha temporária (must_change_password)', () => {
    beforeEach(() => {
      userModel.findActiveById.mockImplementation(async (id) => ({
        id,
        perfil: 'COORDENACAO',
        ativo: 1,
        must_change_password: 1,
      }));
    });

    it('bloqueia as rotas comuns com 403 e code PASSWORD_CHANGE_REQUIRED', async () => {
      const res = await request(app)
        .get('/api/users')
        .set('Authorization', bearer(COORDENACAO))
        .expect(403);

      expect(res.body).toEqual({
        error: 'Defina sua senha para continuar',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    });

    it('deixa trocar a própria senha, a única rota liberada', async () => {
      userModel.findPasswordHashById.mockResolvedValue(await bcrypt.hash('temp-123456', 4));
      userModel.updatePasswordById.mockResolvedValue(true);

      await request(app)
        .put('/api/users/me/password')
        .set('Authorization', bearer(COORDENACAO))
        .send({ senha_atual: 'temp-123456', senha_nova: 'nova-senha-456' })
        .expect(200);
    });
  });

  describe('PUT /me/password', () => {
    const SENHA = 'senha-correta-123';
    const trocar = (body, claims = DOCENTE) =>
      request(app).put('/api/users/me/password').set('Authorization', bearer(claims)).send(body);

    it('troca a própria senha usando a senha atual', async () => {
      userModel.findPasswordHashById.mockResolvedValue(await bcrypt.hash(SENHA, 4));
      userModel.updatePasswordById.mockResolvedValue(true);

      const res = await trocar({ senha_atual: SENHA, senha_nova: 'nova-senha-456' }).expect(200);

      expect(res.body).toEqual({ message: 'Senha alterada com sucesso' });
      expect(userModel.updatePasswordById).toHaveBeenCalledWith(DOCENTE.id, expect.any(String));
      expect(userModel.findPasswordHashById).toHaveBeenCalledWith(DOCENTE.id);
    });

    it('responde 400 (nunca 401) para senha atual incorreta', async () => {
      userModel.findPasswordHashById.mockResolvedValue(await bcrypt.hash(SENHA, 4));

      const res = await trocar({ senha_atual: 'errada', senha_nova: 'nova-senha-456' }).expect(400);

      expect(res.body).toEqual({ error: 'Senha atual incorreta' });
      expect(userModel.updatePasswordById).not.toHaveBeenCalled();
    });

    it.each([
      ['sem corpo', undefined],
      ['sem senha nova', { senha_atual: SENHA }],
      ['com senha nova curta', { senha_atual: SENHA, senha_nova: 'curta' }],
      ['com senha nova longa demais', { senha_atual: SENHA, senha_nova: 'x'.repeat(73) }],
      ['com tipos inválidos', { senha_atual: 123, senha_nova: ['abc'] }],
    ])('responde 400 %s', async (_caso, body) => {
      await trocar(body).expect(400);
      expect(userModel.findPasswordHashById).not.toHaveBeenCalled();
    });

    it('responde 401 sem token', async () => {
      await request(app)
        .put('/api/users/me/password')
        .send({ senha_atual: SENHA, senha_nova: 'nova-senha-456' })
        .expect(401);
    });
  });

  describe('POST /esqueci-senha', () => {
    const pedir = (body) => request(app).post('/api/users/esqueci-senha').send(body);
    const MENSAGEM = 'Se o email estiver cadastrado, enviaremos um link para redefinir a senha';

    it('registra o pedido de uma conta ativa, sem exigir login', async () => {
      userModel.findByEmail.mockResolvedValue(buildUserRow({ id: 3 }));
      passwordResetModel.hasRecentToken.mockResolvedValue(false);

      const res = await pedir({ email: '  maria@faculdade.edu.br ' }).expect(200);

      expect(res.body).toEqual({ message: MENSAGEM });
      expect(userModel.findByEmail).toHaveBeenCalledWith('maria@faculdade.edu.br');
      expect(passwordResetModel.createToken).toHaveBeenCalledWith(
        3,
        expect.stringMatching(/^[0-9a-f]{64}$/),
        60,
      );
    });

    it('responde igual quando o email não está cadastrado', async () => {
      userModel.findByEmail.mockResolvedValue(null);

      const res = await pedir({ email: 'ninguem@x.com' }).expect(200);

      expect(res.body).toEqual({ message: MENSAGEM });
      expect(passwordResetModel.createToken).not.toHaveBeenCalled();
    });

    it.each([
      ['sem corpo', undefined],
      ['sem email', {}],
      ['email vazio', { email: '   ' }],
      ['email que não é texto', { email: 123 }],
      ['email longo demais', { email: `${'a'.repeat(160)}@x.com` }],
    ])('400: %s', async (_caso, body) => {
      const res = await pedir(body).expect(400);

      expect(res.body).toEqual({ error: 'email é obrigatório' });
      expect(userModel.findByEmail).not.toHaveBeenCalled();
    });

    it('500 genérico quando o banco falha', async () => {
      userModel.findByEmail.mockRejectedValue(new Error('conexão recusada'));

      const res = await pedir({ email: 'maria@faculdade.edu.br' }).expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('POST /redefinir-senha', () => {
    const redefinir = (body) => request(app).post('/api/users/redefinir-senha').send(body);
    const valido = { token: 'token-recebido-por-email', senha_nova: 'nova-senha-123' };

    it('troca a senha com um token válido, sem exigir login', async () => {
      passwordResetModel.resetPasswordWithToken.mockResolvedValue(buildUser({ id: 3 }));

      const res = await redefinir(valido).expect(200);

      expect(res.body).toEqual({ message: 'Senha redefinida com sucesso' });
      const [tokenHash, senhaHash] = passwordResetModel.resetPasswordWithToken.mock.calls[0];
      expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
      await expect(bcrypt.compare(valido.senha_nova, senhaHash)).resolves.toBe(true);
    });

    it('400 quando o link é inválido, expirou ou já foi usado', async () => {
      passwordResetModel.resetPasswordWithToken.mockResolvedValue(null);

      const res = await redefinir(valido).expect(400);

      expect(res.body).toEqual({ error: 'Link de redefinição inválido ou expirado' });
    });

    it.each([
      ['sem corpo', undefined],
      ['sem token', { senha_nova: valido.senha_nova }],
      ['token vazio', { ...valido, token: '  ' }],
      ['token que não é texto', { ...valido, token: 42 }],
      ['token longo demais', { ...valido, token: 'a'.repeat(201) }],
    ])('400 (token): %s', async (_caso, body) => {
      const res = await redefinir(body).expect(400);

      expect(res.body).toEqual({ error: 'token é obrigatório' });
      expect(passwordResetModel.resetPasswordWithToken).not.toHaveBeenCalled();
    });

    it.each([
      ['sem senha_nova', { token: valido.token }],
      ['senha curta', { ...valido, senha_nova: '1234567' }],
      ['senha que não é texto', { ...valido, senha_nova: 12345678 }],
      ['senha acima do limite do bcrypt', { ...valido, senha_nova: 'a'.repeat(73) }],
      ['senha acima do limite em bytes', { ...valido, senha_nova: 'ç'.repeat(37) }],
    ])('400 (senha): %s', async (_caso, body) => {
      const res = await redefinir(body).expect(400);

      expect(res.body).toEqual({ error: 'A nova senha deve ter entre 8 e 72 caracteres' });
      expect(passwordResetModel.resetPasswordWithToken).not.toHaveBeenCalled();
    });

    it('500 genérico quando o banco falha', async () => {
      passwordResetModel.resetPasswordWithToken.mockRejectedValue(new Error('conexão recusada'));

      const res = await redefinir(valido).expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('PATCH /:id/reativar', () => {
    it('reativa usuário desativado como COORDENACAO e devolve dados sem senha_hash', async () => {
      const user = buildUser({ id: 8, ativo: 1 });
      userModel.findStatusById.mockResolvedValueOnce({ id: 8, ativo: 0, anonimizado_em: null });
      userModel.reactivateById.mockResolvedValueOnce(user);
      userModel.findById.mockResolvedValueOnce(user);

      const res = await request(app)
        .patch('/api/users/8/reativar')
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(userModel.findStatusById).toHaveBeenCalledWith(8, 1);
      expect(res.body.message).toBe('Usuário reativado com sucesso');
      expect(res.body.data).toEqual(perfilCompleto(user));
      expect(res.body.data).not.toHaveProperty('senha_hash');
    });

    it('bloqueia reativação cross-tenant retornando 404 quando usuário pertence a outra unidade', async () => {
      userModel.findActiveById.mockResolvedValueOnce({
        id: 1,
        perfil: 'COORDENACAO',
        unidade_id: 2,
        ativo: 1,
      });
      userModel.findStatusById.mockResolvedValueOnce(null);

      await request(app)
        .patch('/api/users/8/reativar')
        .set('Authorization', bearer({ id: 1, perfil: 'COORDENACAO', unidade_id: 2 }))
        .expect(404);

      expect(userModel.findStatusById).toHaveBeenCalledWith(8, 2);
      expect(userModel.reactivateById).not.toHaveBeenCalled();
    });

    it('é idempotente quando o usuário já está ativo', async () => {
      const user = buildUser({ id: 8, ativo: 1 });
      userModel.findStatusById.mockResolvedValueOnce({ id: 8, ativo: 1, anonimizado_em: null });
      userModel.findById.mockResolvedValueOnce(user);

      const res = await request(app)
        .patch('/api/users/8/reativar')
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(res.body.data.ativo).toBe(true);
      expect(userModel.reactivateById).not.toHaveBeenCalled();
    });

    it('responde 409 quando a conta foi anonimizada pela LGPD', async () => {
      userModel.findStatusById.mockResolvedValueOnce({
        id: 8,
        ativo: 0,
        anonimizado_em: '2026-11-12 10:00:00',
      });

      const res = await request(app)
        .patch('/api/users/8/reativar')
        .set('Authorization', bearer(COORDENACAO))
        .expect(409);

      expect(res.body.error).toMatch(/anonimizada pela LGPD/i);
      expect(userModel.reactivateById).not.toHaveBeenCalled();
    });

    it('responde 404 quando o usuário não existe', async () => {
      userModel.findStatusById.mockResolvedValueOnce(null);

      await request(app)
        .patch('/api/users/999/reativar')
        .set('Authorization', bearer(COORDENACAO))
        .expect(404);
    });

    it('responde 400 com ID inválido', async () => {
      await request(app)
        .patch('/api/users/abc/reativar')
        .set('Authorization', bearer(COORDENACAO))
        .expect(400);

      expect(userModel.findStatusById).not.toHaveBeenCalled();
    });

    it.each([TECNICO, DOCENTE])('responde 403 para perfil %o', async (usuario) => {
      await request(app)
        .patch('/api/users/8/reativar')
        .set('Authorization', bearer(usuario))
        .expect(403);
    });

    it('responde 500 genérico quando o banco falha', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      userModel.findStatusById.mockRejectedValueOnce(new Error('falha no banco'));

      const res = await request(app)
        .patch('/api/users/8/reativar')
        .set('Authorization', bearer(COORDENACAO))
        .expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('POST /import e normalização de e-mail', () => {
    it('normaliza e-mail no login e rejeita domínio não institucional no cadastro', async () => {
      userModel.findByEmail.mockResolvedValueOnce(null);
      await request(app)
        .post('/api/users/login')
        .send({ email: '  COORD@SERLABS.EDU.BR  ', senha: '123' })
        .expect(401);
      expect(userModel.findByEmail).toHaveBeenCalledWith('coord@serlabs.edu.br');

      const res = await request(app)
        .post('/api/users')
        .set('Authorization', bearer(COORDENACAO))
        .send({ nome: 'Teste', email: 'teste@gmail.com', perfil: 'DOCENTE' })
        .expect(400);
      expect(res.body.error).toMatch(/institucional/i);
    });

    it('importa lote misto via CSV e retorna { criados, erros } sem vazar senha_hash', async () => {
      userModel.create.mockResolvedValueOnce(
        buildUser({ id: 20, nome: 'Maria', email: 'maria@serlabs.edu.br' }),
      );

      const csv = [
        'nome,email,perfil,matricula,curso_vinculado',
        'Maria Silva,MARIA@SERLABS.EDU.BR,DOCENTE,DOC-20,Enfermagem',
        ',semnome@serlabs.edu.br,DOCENTE,DOC-21,TI',
      ].join('\n');

      const res = await request(app)
        .post('/api/users/import')
        .set('Authorization', bearer(COORDENACAO))
        .attach('arquivo', Buffer.from(csv, 'utf8'), {
          filename: 'usuarios.csv',
          contentType: 'text/csv',
        })
        .expect(200);

      expect(res.body).toEqual({
        message: 'Importação processada',
        criados: 1,
        erros: [{ linha: 3, motivo: 'nome é obrigatório (até 120 caracteres)' }],
      });
      expect(JSON.stringify(res.body)).not.toContain('senha_hash');

      expect(auditLogModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: 'IMPORT_USERS',
          entidade: 'usuarios',
          detalhes: { criados: 1, erros: 1 },
        }),
      );
      expect(JSON.stringify(auditLogModel.create.mock.calls[0][0].detalhes)).not.toContain(
        'maria@serlabs.edu.br',
      );
    });

    it('retorna 400 quando arquivo CSV está ausente ou vazio e 403 para não-COORDENACAO', async () => {
      await request(app)
        .post('/api/users/import')
        .set('Authorization', bearer(COORDENACAO))
        .expect(400);

      await request(app)
        .post('/api/users/import')
        .set('Authorization', bearer(COORDENACAO))
        .attach('arquivo', Buffer.from('', 'utf8'), {
          filename: 'vazio.csv',
          contentType: 'text/csv',
        })
        .expect(400);

      await request(app)
        .post('/api/users/import')
        .set('Authorization', bearer(DOCENTE))
        .expect(403);

      const invalidType = await request(app)
        .post('/api/users/import')
        .set('Authorization', bearer(COORDENACAO))
        .attach('arquivo', Buffer.from('pdf', 'utf8'), {
          filename: 'usuarios.pdf',
          contentType: 'application/pdf',
        })
        .expect(400);
      expect(invalidType.body.error).toBe('O arquivo deve estar no formato CSV (.csv)');

      const matriculaLonga = 'M'.repeat(31);
      const resMatricula = await request(app)
        .post('/api/users/import')
        .set('Authorization', bearer(COORDENACAO))
        .attach(
          'arquivo',
          Buffer.from(
            `nome,email,perfil,matricula\nAna,ana@serlabs.edu.br,DOCENTE,${matriculaLonga}`,
            'utf8',
          ),
          { filename: 'matricula.csv', contentType: 'text/csv' },
        )
        .expect(200);
      expect(resMatricula.body.criados).toBe(0);
      expect(resMatricula.body.erros).toEqual([
        { linha: 2, motivo: 'matricula deve ter até 30 caracteres' },
      ]);
    });
  });
});
