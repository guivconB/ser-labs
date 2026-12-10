import { createHash } from 'node:crypto';
import { jest } from '@jest/globals';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { buildUser, buildUserRow } from '../../helpers/factories.js';

// Em ESM, o mock precisa ser registrado ANTES do import do módulo testado,
// por isso o service é carregado com `await import` depois do unstable_mockModule.
jest.unstable_mockModule('../../../src/models/userModel.js', () => ({
  create: jest.fn(),
  linkUserToUnit: jest.fn(),
  findUserUnitLink: jest.fn(),
  findUserUnits: jest.fn(),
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

jest.unstable_mockModule('../../../src/models/passwordResetModel.js', () => ({
  createToken: jest.fn(),
  hasRecentToken: jest.fn(),
  resetPasswordWithToken: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/emailService.js', () => ({
  dispararEmail: jest.fn(),
}));

const userModel = await import('../../../src/models/userModel.js');
const passwordResetModel = await import('../../../src/models/passwordResetModel.js');
const { dispararEmail } = await import('../../../src/services/emailService.js');
const userService = await import('../../../src/services/userServices.js');

const SENHA = 'senha-correta-123';
let senhaHash;

beforeAll(async () => {
  // Custo baixo só para o teste ficar rápido; bcrypt.compare funciona com qualquer custo.
  senhaHash = await bcrypt.hash(SENHA, 4);
});

describe('userServices', () => {
  describe('createUser', () => {
    const input = { nome: 'Ana', email: 'ana@faculdade.edu.br', perfil: 'TECNICO', turno: 'NOITE' };

    it('gera uma senha temporária e grava apenas o hash bcrypt dela', async () => {
      const created = buildUser({ id: 3, perfil: 'TECNICO' });
      userModel.create.mockResolvedValue(created);

      const result = await userService.createUser(input);

      expect(result.user).toBe(created);
      expect(result.tempPassword).toEqual(expect.any(String));
      expect(result.tempPassword.length).toBeGreaterThanOrEqual(12);

      const [dadosGravados] = userModel.create.mock.calls[0];
      expect(dadosGravados).toMatchObject(input);
      expect(dadosGravados.senha_hash).not.toBe(result.tempPassword);
      await expect(bcrypt.compare(result.tempPassword, dadosGravados.senha_hash)).resolves.toBe(
        true,
      );
    });

    it('gera uma senha diferente a cada cadastro', async () => {
      userModel.create.mockResolvedValue(buildUser());

      const a = await userService.createUser(input);
      const b = await userService.createUser(input);

      expect(a.tempPassword).not.toBe(b.tempPassword);
    });
  });

  describe('loginUser', () => {
    it('devolve um token JWT de 8h com id e perfil, e os dados públicos do usuário', async () => {
      userModel.findByEmail.mockResolvedValue(
        buildUserRow({ id: 5, perfil: 'COORDENACAO', senha_hash: senhaHash }),
      );

      const result = await userService.loginUser({ email: 'x@y.com', senha: SENHA });

      const payload = jwt.verify(result.token, process.env.JWT_SECRET);
      expect(payload).toMatchObject({ id: 5, perfil: 'COORDENACAO' });
      expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
      expect(result.user).toEqual({
        id: 5,
        nome: 'Maria Souza',
        email: 'maria@faculdade.edu.br',
        perfil: 'COORDENACAO',
        must_change_password: false,
      });
    });

    it('inclui unidade ativa e lista de unidades no login e no getUserById quando presentes', async () => {
      const unidades = [
        {
          id: 2,
          instituicao_id: 1,
          codigo: 'MAO',
          nome: 'Unidade Manaus',
          timezone: 'America/Manaus',
          perfil: 'DOCENTE',
          padrao: true,
        },
      ];
      userModel.findByEmail.mockResolvedValue(
        buildUserRow({ id: 5, unidade_id: 2, perfil: 'DOCENTE', senha_hash: senhaHash }),
      );
      userModel.findUserUnits.mockResolvedValue(unidades);

      const loginRes = await userService.loginUser({ email: 'x@y.com', senha: SENHA });
      expect(loginRes.user.unidade_id).toBe(2);
      expect(loginRes.user.unidade).toEqual(unidades[0]);
      expect(loginRes.user.unidades).toEqual(unidades);

      userModel.findById.mockResolvedValue(buildUser({ id: 5, unidade_id: 2 }));
      userModel.findUserUnits.mockResolvedValue(unidades);
      const userById = await userService.getUserById(5);
      expect(userById.unidade_id).toBe(2);
      expect(userById.unidades).toEqual(unidades);

      userModel.findUserUnitLink.mockResolvedValue(unidades[0]);
      await expect(userService.validateUserUnitAccess(5, 2)).resolves.toEqual(unidades[0]);

      userModel.findAll.mockResolvedValue([buildUser({ id: 5 })]);
      await expect(userService.getUsers(2)).resolves.toHaveLength(1);
      expect(userModel.findAll).toHaveBeenCalledWith(2);
    });

    it('sinaliza must_change_password quando a conta ainda usa a senha temporária', async () => {
      userModel.findByEmail.mockResolvedValue(
        buildUserRow({ senha_hash: senhaHash, must_change_password: 1 }),
      );

      const result = await userService.loginUser({ email: 'x@y.com', senha: SENHA });

      expect(result.user.must_change_password).toBe(true);
    });

    it('não coloca senha_hash nem no token nem na resposta', async () => {
      userModel.findByEmail.mockResolvedValue(buildUserRow({ senha_hash: senhaHash }));

      const result = await userService.loginUser({ email: 'x@y.com', senha: SENHA });

      expect(JSON.stringify(result)).not.toContain(senhaHash);
      expect(jwt.decode(result.token)).not.toHaveProperty('senha_hash');
    });

    // A mesma mensagem nos três casos evita que alguém descubra quais emails existem.
    // O desativado usa a senha CORRETA: assim o teste prova que é o `ativo` que barra o acesso.
    it.each([
      ['o email não existe', () => null, SENHA],
      ['o usuário está desativado', () => buildUserRow({ ativo: 0, senha_hash: senhaHash }), SENHA],
      ['a senha está errada', () => buildUserRow({ senha_hash: senhaHash }), 'senha-errada'],
    ])('falha com mensagem genérica quando %s', async (_caso, row, senha) => {
      userModel.findByEmail.mockResolvedValue(row());

      await expect(userService.loginUser({ email: 'x@y.com', senha })).rejects.toThrow(
        'Email ou senha inválidos',
      );
    });

    it('falha quando JWT_SECRET não está configurado', async () => {
      userModel.findByEmail.mockResolvedValue(buildUserRow({ senha_hash: senhaHash }));
      const secret = process.env.JWT_SECRET;
      delete process.env.JWT_SECRET;

      try {
        await expect(userService.loginUser({ email: 'x@y.com', senha: SENHA })).rejects.toThrow(
          'JWT_SECRET não configurado',
        );
      } finally {
        process.env.JWT_SECRET = secret;
      }
    });
  });

  describe('validateActiveUser', () => {
    it('retorna o usuário ativo e consulta o model pelo id', async () => {
      const usuario = buildUser({ id: 7, ativo: true });
      userModel.findActiveById.mockResolvedValue(usuario);

      await expect(userService.validateActiveUser(7)).resolves.toBe(usuario);
      expect(userModel.findActiveById).toHaveBeenCalledWith(7);
    });

    it.each([
      ['inexistente', null],
      ['inativo com ativo numérico', buildUser({ id: 7, ativo: 0 })],
      ['inativo com ativo booleano', buildUser({ id: 7, ativo: false })],
    ])('retorna null para usuário %s', async (_caso, usuario) => {
      userModel.findActiveById.mockResolvedValue(usuario);

      await expect(userService.validateActiveUser(7)).resolves.toBeNull();
      expect(userModel.findActiveById).toHaveBeenCalledWith(7);
    });
  });

  describe('funções que delegam ao model', () => {
    it.each([
      ['getUsers', 'findAll', []],
      ['getUserById', 'findById', [4]],
      ['deactivateUser', 'deactivateById', [4]],
    ])('%s repassa para userModel.%s', async (serviceFn, modelFn, args) => {
      userModel[modelFn].mockResolvedValue('resultado');

      await expect(userService[serviceFn](...args)).resolves.toBe('resultado');
      expect(userModel[modelFn]).toHaveBeenCalledWith(...args);
    });
  });

  it('expõe os mesmos valores dos ENUMs do schema.sql', () => {
    expect(userService.PERFIS).toEqual(['DOCENTE', 'TECNICO', 'COORDENACAO']);
    expect(userService.TURNOS).toEqual(['MANHA', 'TARDE', 'NOITE']);
  });

  describe('validateUser', () => {
    it('normaliza textos, converte area_id e devolve só os campos enviados', () => {
      expect(
        userService.validateUser({
          nome: '  Ana  ',
          perfil: 'TECNICO',
          matricula: ' 123 ',
          setor: '',
          turno: 'NOITE',
          area_id: '2',
        }),
      ).toEqual({
        nome: 'Ana',
        perfil: 'TECNICO',
        matricula: '123',
        setor: null,
        turno: 'NOITE',
        area_id: 2,
      });
      expect(userService.validateUser({})).toEqual({});
    });

    it.each([
      ['perfil fora do enum', { perfil: 'ALUNO' }, /perfil inválido/],
      ['perfil ADMIN', { perfil: 'ADMIN' }, /perfil inválido/],
      ['turno fora do enum', { turno: 'MADRUGADA' }, /turno inválido/],
      ['nome vazio', { nome: '   ' }, /nome não pode ser vazio/],
      ['nome longo', { nome: 'a'.repeat(121) }, /no máximo 120/],
      ['matrícula longa', { matricula: '1'.repeat(31) }, /matricula deve ter no máximo 30/],
      ['setor longo', { setor: 's'.repeat(81) }, /setor deve ter no máximo 80/],
      ['curso que não é texto', { curso_vinculado: 5 }, /curso_vinculado deve ser um texto/],
      ['area_id negativo', { area_id: -1 }, /area_id deve ser um inteiro positivo/],
      ['area_id texto', { area_id: 'abc' }, /area_id deve ser um inteiro positivo/],
    ])('rejeita %s com INVALID_USER_DATA', (_caso, payload, mensagem) => {
      expect(() => userService.validateUser(payload)).toThrow(mensagem);
      try {
        userService.validateUser(payload);
      } catch (error) {
        expect(error.code).toBe('INVALID_USER_DATA');
      }
    });

    it('exige o perfil quando pedido (cadastro)', () => {
      expect(() => userService.validateUser({ nome: 'A' }, { exigirPerfil: true })).toThrow(
        /perfil inválido/,
      );
    });
  });

  describe('updateUser (edição pela Coordenação)', () => {
    const base = { nome: 'Ana', email: 'ana@serlabs.edu.br' };
    const opcoes = { unidade_id: 1, editorId: 1, timezone: 'America/Maceio' };

    beforeEach(() => {
      userModel.findStatusById.mockResolvedValue({ id: 7, ativo: 1, anonimizado_em: null });
      userModel.updateById.mockImplementation(async (id, campos) => buildUser({ id, ...campos }));
      userModel.countOtherActiveCoordenacoes.mockResolvedValue(1);
      userModel.countDocentePendencias.mockResolvedValue({ turmas: 0, reservas: 0 });
    });

    it('só nome e e-mail: não consulta o perfil da unidade', async () => {
      await userService.updateUser(7, base, opcoes);

      expect(userModel.findUnitProfile).not.toHaveBeenCalled();
      expect(userModel.updateById).toHaveBeenCalledWith(7, base, { unidade_id: 1 });
    });

    it('Docente vira Técnico: limpa o curso e grava turno e área', async () => {
      userModel.findUnitProfile.mockResolvedValue({ id: 7, perfil: 'DOCENTE', area_id: null });

      const user = await userService.updateUser(
        7,
        { ...base, perfil: 'TECNICO', turno: 'MANHA', area_id: 2, curso_vinculado: 'Medicina' },
        opcoes,
      );

      expect(userModel.updateById).toHaveBeenCalledWith(
        7,
        {
          ...base,
          perfil: 'TECNICO',
          turno: 'MANHA',
          area_id: 2,
          curso_vinculado: null,
          setor: null,
        },
        { unidade_id: 1 },
      );
      expect(user.perfil).toBe('TECNICO');
      expect(user.area_id).toBe(2);
      expect(userModel.countDocentePendencias).toHaveBeenCalledWith(7, 1, expect.any(String));
    });

    it('mantém o perfil igual sem disparar as travas de troca', async () => {
      userModel.findUnitProfile.mockResolvedValue({ id: 1, perfil: 'COORDENACAO', area_id: null });

      await userService.updateUser(1, { ...base, perfil: 'COORDENACAO', setor: 'Saúde' }, opcoes);

      expect(userModel.countOtherActiveCoordenacoes).not.toHaveBeenCalled();
      expect(userModel.updateById).toHaveBeenCalled();
    });

    it.each([
      [
        'o próprio perfil',
        1,
        { id: 1, perfil: 'COORDENACAO', area_id: null },
        'DOCENTE',
        'PROPRIO_PERFIL',
      ],
      ['uma conta ADMIN', 7, { id: 7, perfil: 'ADMIN', area_id: null }, 'DOCENTE', 'PERFIL_ADMIN'],
    ])('bloqueia mudar %s', async (_caso, id, atual, novoPerfil, code) => {
      userModel.findUnitProfile.mockResolvedValue(atual);

      await expect(
        userService.updateUser(id, { ...base, perfil: novoPerfil }, opcoes),
      ).rejects.toMatchObject({ code });
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('bloqueia tirar o perfil da última Coordenação da unidade', async () => {
      userModel.findUnitProfile.mockResolvedValue({ id: 7, perfil: 'COORDENACAO', area_id: null });
      userModel.countOtherActiveCoordenacoes.mockResolvedValue(0);

      await expect(
        userService.updateUser(7, { ...base, perfil: 'DOCENTE' }, opcoes),
      ).rejects.toBeInstanceOf(userService.EdicaoUsuarioConflitoError);
      expect(userModel.countOtherActiveCoordenacoes).toHaveBeenCalledWith(1, 7);
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('bloqueia Docente com turmas ou reservas futuras e informa as quantidades', async () => {
      userModel.findUnitProfile.mockResolvedValue({ id: 7, perfil: 'DOCENTE', area_id: null });
      userModel.countDocentePendencias.mockResolvedValue({ turmas: 2, reservas: 1 });

      await expect(
        userService.updateUser(7, { ...base, perfil: 'COORDENACAO' }, opcoes),
      ).rejects.toMatchObject({
        code: 'DOCENTE_COM_PENDENCIAS',
        detalhes: { turmas_ativas: 2, reservas_futuras: 1 },
      });
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('exige área quando o perfil final é Técnico', async () => {
      userModel.findUnitProfile.mockResolvedValue({ id: 7, perfil: 'DOCENTE', area_id: null });

      await expect(
        userService.updateUser(7, { ...base, perfil: 'TECNICO' }, opcoes),
      ).rejects.toMatchObject({ code: 'INVALID_USER_DATA' });
      expect(userModel.updateById).not.toHaveBeenCalled();
    });

    it('rejeita perfil inválido antes de tocar no banco', async () => {
      await expect(
        userService.updateUser(7, { ...base, perfil: 'ALUNO' }, opcoes),
      ).rejects.toMatchObject({ code: 'INVALID_USER_DATA' });
      expect(userModel.findStatusById).not.toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    beforeEach(() => {
      userModel.findPasswordHashById.mockReset();
      userModel.updatePasswordById.mockReset();
    });

    it('grava o hash bcrypt da nova senha quando a atual confere', async () => {
      userModel.findPasswordHashById.mockResolvedValue(senhaHash);
      userModel.updatePasswordById.mockResolvedValue(true);

      await userService.changePassword(5, { senha_atual: SENHA, senha_nova: 'nova-senha-456' });

      const [id, novoHash] = userModel.updatePasswordById.mock.calls[0];
      expect(id).toBe(5);
      expect(novoHash).not.toBe('nova-senha-456');
      await expect(bcrypt.compare('nova-senha-456', novoHash)).resolves.toBe(true);
    });

    it('rejeita senha atual incorreta sem gravar nada', async () => {
      userModel.findPasswordHashById.mockResolvedValue(senhaHash);

      await expect(
        userService.changePassword(5, { senha_atual: 'errada', senha_nova: 'nova-senha-456' }),
      ).rejects.toThrow('Senha atual incorreta');
      expect(userModel.updatePasswordById).not.toHaveBeenCalled();
    });

    it('rejeita usuário inexistente como senha atual incorreta', async () => {
      userModel.findPasswordHashById.mockResolvedValue(null);

      await expect(
        userService.changePassword(99, { senha_atual: SENHA, senha_nova: 'nova-senha-456' }),
      ).rejects.toBeInstanceOf(userService.SenhaInvalidaError);
    });

    it('rejeita nova senha igual à atual', async () => {
      userModel.findPasswordHashById.mockResolvedValue(senhaHash);

      await expect(
        userService.changePassword(5, { senha_atual: SENHA, senha_nova: SENHA }),
      ).rejects.toThrow('diferente da senha atual');
      expect(userModel.updatePasswordById).not.toHaveBeenCalled();
    });
  });

  describe('requestPasswordReset', () => {
    const sha256 = (valor) => createHash('sha256').update(valor).digest('hex');

    afterEach(() => {
      delete process.env.FRONTEND_URL;
    });

    it('gera o token, grava só o hash e envia o link por email', async () => {
      userModel.findByEmail.mockResolvedValue(buildUserRow({ id: 7 }));
      passwordResetModel.hasRecentToken.mockResolvedValue(false);

      await expect(
        userService.requestPasswordReset('maria@faculdade.edu.br'),
      ).resolves.toBeUndefined();

      const [mensagem] = dispararEmail.mock.calls[0];
      expect(mensagem).toMatchObject({
        para: 'maria@faculdade.edu.br',
        tipo: 'redefinir-senha',
        dados: { nome: 'Maria Souza', validadeMin: 60 },
      });

      const link = new URL(mensagem.dados.link);
      const token = link.searchParams.get('token');
      expect(`${link.origin}${link.pathname}`).toBe('http://localhost:5173/redefinir-senha');
      expect(token.length).toBeGreaterThanOrEqual(43);

      // O banco recebe o hash, nunca o token que foi para o email.
      expect(passwordResetModel.createToken).toHaveBeenCalledWith(7, sha256(token), 60);
    });

    it('monta o link com o FRONTEND_URL configurado, sem barra duplicada', async () => {
      process.env.FRONTEND_URL = 'https://serlabs.exemplo.br/';
      userModel.findByEmail.mockResolvedValue(buildUserRow());
      passwordResetModel.hasRecentToken.mockResolvedValue(false);

      await userService.requestPasswordReset('maria@faculdade.edu.br');

      expect(dispararEmail.mock.calls[0][0].dados.link).toMatch(
        /^https:\/\/serlabs\.exemplo\.br\/redefinir-senha\?token=/,
      );
    });

    it('gera um token diferente a cada pedido', async () => {
      userModel.findByEmail.mockResolvedValue(buildUserRow());
      passwordResetModel.hasRecentToken.mockResolvedValue(false);

      await userService.requestPasswordReset('maria@faculdade.edu.br');
      await userService.requestPasswordReset('maria@faculdade.edu.br');

      const [a, b] = passwordResetModel.createToken.mock.calls.map(([, hash]) => hash);
      expect(a).not.toBe(b);
    });

    it.each([
      ['email não cadastrado', null],
      ['usuário desativado', buildUserRow({ ativo: 0 })],
    ])('não gera token nem envia email: %s', async (_caso, user) => {
      userModel.findByEmail.mockResolvedValue(user);

      await expect(userService.requestPasswordReset('x@x.com')).resolves.toBeUndefined();

      expect(passwordResetModel.createToken).not.toHaveBeenCalled();
      expect(dispararEmail).not.toHaveBeenCalled();
    });

    it('ignora pedidos repetidos em sequência do mesmo usuário', async () => {
      userModel.findByEmail.mockResolvedValue(buildUserRow({ id: 7 }));
      passwordResetModel.hasRecentToken.mockResolvedValue(true);

      await userService.requestPasswordReset('maria@faculdade.edu.br');

      expect(passwordResetModel.hasRecentToken).toHaveBeenCalledWith(7, 60);
      expect(passwordResetModel.createToken).not.toHaveBeenCalled();
      expect(dispararEmail).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const sha256 = (valor) => createHash('sha256').update(valor).digest('hex');

    it('troca a senha pelo hash bcrypt da nova e avisa o usuário por email', async () => {
      passwordResetModel.resetPasswordWithToken.mockResolvedValue({
        id: 7,
        nome: 'Maria Souza',
        email: 'maria@faculdade.edu.br',
      });

      await userService.resetPassword({ token: 'token-do-link', novaSenha: 'nova-senha-123' });

      const [tokenHash, senhaHash] = passwordResetModel.resetPasswordWithToken.mock.calls[0];
      expect(tokenHash).toBe(sha256('token-do-link'));
      await expect(bcrypt.compare('nova-senha-123', senhaHash)).resolves.toBe(true);
      expect(dispararEmail).toHaveBeenCalledWith({
        para: 'maria@faculdade.edu.br',
        tipo: 'senha-alterada',
        dados: { nome: 'Maria Souza' },
      });
    });

    it('recusa token inválido, expirado ou já usado, sem enviar email', async () => {
      passwordResetModel.resetPasswordWithToken.mockResolvedValue(null);

      await expect(
        userService.resetPassword({ token: 'token-velho', novaSenha: 'nova-senha-123' }),
      ).rejects.toMatchObject({
        code: 'INVALID_RESET_TOKEN',
        message: 'Link de redefinição inválido ou expirado',
      });
      expect(dispararEmail).not.toHaveBeenCalled();
    });
  });

  describe('reactivateUser', () => {
    it('retorna null quando o usuário não existe', async () => {
      userModel.findStatusById.mockResolvedValueOnce(null);

      await expect(userService.reactivateUser(999)).resolves.toBeNull();
      expect(userModel.reactivateById).not.toHaveBeenCalled();
    });

    it('lança UsuarioAnonimizadoError quando a conta foi anonimizada pela LGPD', async () => {
      userModel.findStatusById.mockResolvedValueOnce({
        id: 7,
        ativo: 0,
        anonimizado_em: '2026-11-12 10:00:00',
      });

      await expect(userService.reactivateUser(7)).rejects.toThrow(
        userService.UsuarioAnonimizadoError,
      );
      expect(userModel.reactivateById).not.toHaveBeenCalled();
    });

    it('é idempotente quando o usuário já está ativo', async () => {
      const ativo = buildUser({ id: 7, ativo: 1 });
      userModel.findStatusById.mockResolvedValueOnce({ id: 7, ativo: 1, anonimizado_em: null });
      userModel.findById.mockResolvedValueOnce(ativo);

      await expect(userService.reactivateUser(7)).resolves.toBe(ativo);
      expect(userModel.reactivateById).not.toHaveBeenCalled();
    });

    it('reativa usuário inativo não anonimizado e retorna usuário enriquecido', async () => {
      const reativado = buildUser({ id: 7, ativo: 1 });
      userModel.findStatusById.mockResolvedValueOnce({ id: 7, ativo: 0, anonimizado_em: null });
      userModel.reactivateById.mockResolvedValueOnce(reativado);
      userModel.findById.mockResolvedValueOnce(reativado);

      await expect(userService.reactivateUser(7, 2)).resolves.toEqual(reativado);
      expect(userModel.findStatusById).toHaveBeenCalledWith(7, 2);
      expect(userModel.reactivateById).toHaveBeenCalledWith(7);
      expect(userModel.findById).toHaveBeenCalledWith(7);
    });

    it('lança UsuarioAnonimizadoError em corrida de anonimização durante reativação', async () => {
      userModel.findStatusById
        .mockResolvedValueOnce({ id: 7, ativo: 0, anonimizado_em: null })
        .mockResolvedValueOnce({ id: 7, ativo: 0, anonimizado_em: '2026-11-12 10:00:00' });
      userModel.reactivateById.mockResolvedValueOnce(null);

      await expect(userService.reactivateUser(7, 1)).rejects.toThrow(
        userService.UsuarioAnonimizadoError,
      );
    });

    it('bloqueia edição de conta anonimizada em updateUser', async () => {
      userModel.findStatusById.mockResolvedValueOnce({
        id: 7,
        ativo: 0,
        anonimizado_em: '2026-11-12 10:00:00',
      });

      await expect(
        userService.updateUser(7, { nome: 'Novo', email: 'n@serlabs.edu.br' }),
      ).rejects.toThrow(userService.UsuarioAnonimizadoError);
      expect(userModel.updateById).not.toHaveBeenCalled();
    });
  });

  describe('validação de e-mail institucional e importação CSV', () => {
    afterEach(() => {
      delete process.env.ALLOWED_EMAIL_DOMAINS;
    });

    it('normaliza e-mail para minúsculas e rejeita domínio não institucional', async () => {
      process.env.ALLOWED_EMAIL_DOMAINS = 'serlabs.edu.br';
      await expect(
        userService.validateInstitutionalEmail('  DOCENTE@SERLABS.EDU.BR '),
      ).resolves.toBe('docente@serlabs.edu.br');

      await expect(
        userService.validateInstitutionalEmail('alguem@gmail.com'),
      ).rejects.toMatchObject({ code: 'INVALID_EMAIL' });
    });

    it('importUsersFromCsv cria usuários válidos e reporta erros linha a linha sem abortar', async () => {
      userModel.create
        .mockResolvedValueOnce(buildUser({ id: 10, email: 'ana@serlabs.edu.br' }))
        .mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));

      const csv = [
        'nome,email,perfil,matricula,area_id,turno,curso_vinculado',
        'Ana Souza,ANA@SERLABS.EDU.BR,DOCENTE,MAT-1,,,Enfermagem',
        'Linha Invalida,email-ruim,DOCENTE,MAT-2,,,',
        'Carlos Tech,carlos@serlabs.edu.br,TECNICO,MAT-3,,MANHA,',
        'Duplicado,dup@serlabs.edu.br,DOCENTE,MAT-4,,,TI',
      ].join('\n');

      const result = await userService.importUsersFromCsv(Buffer.from(csv, 'utf8'), {
        unidade_id: 1,
      });

      expect(result.criados).toBe(1);
      expect(result.erros).toHaveLength(3);
      expect(result.erros[0].linha).toBe(3);
      expect(result.erros[1]).toEqual({
        linha: 4,
        motivo: 'area_id é obrigatório para perfil TECNICO',
      });
      expect(result.erros[2]).toEqual({
        linha: 5,
        motivo: 'E-mail ou matrícula já cadastrado',
      });
    });

    it('importUsersFromCsv rejeita arquivo vazio', async () => {
      await expect(
        userService.importUsersFromCsv(Buffer.from('   ', 'utf8')),
      ).rejects.toMatchObject({ code: 'INVALID_CSV' });
    });
  });
});
