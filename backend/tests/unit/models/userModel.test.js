import { jest } from '@jest/globals';
import { buildUser, buildUserRow } from '../../helpers/factories.js';

// Aqui só a função `query` é falsa. O objetivo é checar o que o model envia ao banco
// (parâmetros, colunas expostas) e como ele trata o retorno. Se o SQL funciona de verdade
// no MySQL é responsabilidade dos testes de integração.
jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const userModel = await import('../../../src/models/userModel.js');

const sqlDaChamada = (n = 0) => query.mock.calls[n][0];
const paramsDaChamada = (n = 0) => query.mock.calls[n][1];

describe('userModel', () => {
  describe('create', () => {
    it('insere com os campos opcionais como NULL e devolve o usuário recém-criado', async () => {
      const created = buildUser({ id: 42 });
      query.mockResolvedValueOnce({ insertId: 42 }).mockResolvedValueOnce([created]);

      const result = await userModel.create({
        nome: 'Maria',
        email: 'maria@x.com',
        senha_hash: 'hash',
        perfil: 'DOCENTE',
      });

      expect(sqlDaChamada(0)).toMatch(/INSERT INTO usuarios/);
      expect(paramsDaChamada(0)).toEqual([
        'Maria',
        'maria@x.com',
        'hash',
        null,
        'DOCENTE',
        null,
        null,
        null,
        null,
      ]);
      expect(paramsDaChamada(1)).toEqual([42]);
      expect(result).toBe(created);
    });

    it('envia os campos opcionais na ordem das colunas do INSERT', async () => {
      query.mockResolvedValueOnce({ insertId: 1 }).mockResolvedValueOnce([buildUser()]);

      await userModel.create({
        nome: 'N',
        email: 'e',
        senha_hash: 'h',
        matricula: 'MAT-1',
        perfil: 'TECNICO',
        curso_vinculado: 'C',
        setor: 'S',
        turno: 'NOITE',
        area_id: 2,
      });

      expect(paramsDaChamada(0)).toEqual(['N', 'e', 'h', 'MAT-1', 'TECNICO', 'C', 'S', 'NOITE', 2]);
    });
  });

  describe('consultas públicas nunca expõem senha_hash', () => {
    it.each([
      ['findAll', []],
      ['findById', [1]],
      ['findByPerfil', ['DOCENTE']],
    ])('%s', async (fn, args) => {
      query.mockResolvedValue([]);

      await userModel[fn](...args);

      expect(sqlDaChamada()).not.toMatch(/senha_hash|\*/);
    });

    it('findAll expõe somente os campos necessários à tela de gerenciamento', async () => {
      query.mockResolvedValue([]);
      await userModel.findAll();
      expect(sqlDaChamada()).toMatch(
        /SELECT id, nome, email, matricula, perfil, area_id, ativo, anonimizado_em FROM usuarios/,
      );
      expect(sqlDaChamada()).not.toMatch(/senha_hash|curso_vinculado|setor|turno|criado_em/i);
    });
  });

  it('create marca a conta para trocar a senha temporária no primeiro acesso', async () => {
    query.mockResolvedValueOnce({ insertId: 1 }).mockResolvedValueOnce([buildUser()]);

    await userModel.create({ nome: 'N', email: 'e', senha_hash: 'h', perfil: 'DOCENTE' });

    expect(sqlDaChamada(0)).toMatch(/must_change_password\)\s+VALUES \(.*TRUE\)/s);
  });

  it('updatePasswordById troca o hash e zera must_change_password', async () => {
    query.mockResolvedValue({ affectedRows: 1 });

    await expect(userModel.updatePasswordById(7, 'novo-hash')).resolves.toBe(true);

    expect(sqlDaChamada()).toMatch(/SET senha_hash = \?, must_change_password = FALSE/);
    expect(paramsDaChamada()).toEqual(['novo-hash', 7]);
  });

  it('updatePasswordById devolve false quando nenhuma conta ativa é atualizada', async () => {
    query.mockResolvedValue({ affectedRows: 0 });

    await expect(userModel.updatePasswordById(7, 'h')).resolves.toBe(false);
  });

  it('findPasswordHashById devolve o hash ou null', async () => {
    query.mockResolvedValueOnce([{ senha_hash: 'abc' }]).mockResolvedValueOnce([]);

    await expect(userModel.findPasswordHashById(1)).resolves.toBe('abc');
    await expect(userModel.findPasswordHashById(2)).resolves.toBeNull();
  });

  it('findAll devolve todas as linhas', async () => {
    const rows = [buildUser({ id: 1 }), buildUser({ id: 2 })];
    query.mockResolvedValue(rows);

    await expect(userModel.findAll()).resolves.toBe(rows);
  });

  it('findByPerfil filtra pelo perfil informado', async () => {
    query.mockResolvedValue([]);

    await userModel.findByPerfil('TECNICO');

    expect(paramsDaChamada()).toEqual(['TECNICO']);
  });

  describe.each(['findById', 'findByEmail'])('%s', (fn) => {
    it('devolve a primeira linha encontrada', async () => {
      const row = buildUserRow();
      query.mockResolvedValue([row]);

      await expect(userModel[fn]('valor')).resolves.toBe(row);
      expect(paramsDaChamada()).toEqual(['valor']);
    });

    it('devolve null quando não encontra', async () => {
      query.mockResolvedValue([]);

      await expect(userModel[fn]('valor')).resolves.toBeNull();
    });
  });

  it('findActiveById consulta área e troca de senha pendente sem expor senha', async () => {
    const row = { id: 3, perfil: 'TECNICO', area_id: 2, ativo: 1, must_change_password: 0 };
    query.mockResolvedValue([row]);
    await expect(userModel.findActiveById(3)).resolves.toBe(row);
    expect(sqlDaChamada()).toMatch(
      /SELECT id, perfil, area_id, ativo, must_change_password FROM usuarios WHERE id = \? LIMIT 1/,
    );
    expect(sqlDaChamada()).not.toMatch(/senha_hash/);
    expect(paramsDaChamada()).toEqual([3]);
  });

  it('updateById atualiza nome e email e devolve o usuário atualizado', async () => {
    const updated = buildUser({ id: 3, nome: 'Novo' });
    query.mockResolvedValueOnce({ affectedRows: 1 }).mockResolvedValueOnce([updated]);

    const result = await userModel.updateById(3, { nome: 'Novo', email: 'novo@x.com' });

    expect(paramsDaChamada(0)).toEqual(['Novo', 'novo@x.com', 3]);
    expect(result).toBe(updated);
  });

  describe('deactivateById', () => {
    it('só desativa quem ainda está ativo (não apaga o registro)', async () => {
      query.mockResolvedValue({ affectedRows: 1 });

      await userModel.deactivateById(3);

      expect(sqlDaChamada()).toMatch(/UPDATE usuarios/);
      expect(sqlDaChamada()).not.toMatch(/DELETE/i);
      expect(sqlDaChamada()).toMatch(/ativo = TRUE/);
      expect(paramsDaChamada()).toEqual([3]);
    });

    it.each([
      [1, true],
      [0, false],
    ])('com affectedRows = %i devolve %s', async (affectedRows, esperado) => {
      query.mockResolvedValue({ affectedRows });

      await expect(userModel.deactivateById(3)).resolves.toBe(esperado);
    });
  });

  describe('countActiveByPerfil', () => {
    it('conta apenas usuários ativos e não anonimizados do perfil informado', async () => {
      query.mockResolvedValueOnce([{ total: 2 }]);

      await expect(userModel.countActiveByPerfil('COORDENACAO')).resolves.toBe(2);

      expect(sqlDaChamada()).toMatch(/ativo = TRUE AND anonimizado_em IS NULL/);
      expect(paramsDaChamada()).toEqual(['COORDENACAO']);
    });

    it('retorna 0 quando a consulta não devolve linhas', async () => {
      query.mockResolvedValueOnce([]);

      await expect(userModel.countActiveByPerfil('COORDENACAO')).resolves.toBe(0);
    });
  });

  describe('findStatusById', () => {
    it('retorna id, ativo e anonimizado_em ou null quando não encontrado', async () => {
      const status = { id: 5, ativo: 0, anonimizado_em: null };
      query.mockResolvedValueOnce([status]).mockResolvedValueOnce([]);

      await expect(userModel.findStatusById(5)).resolves.toEqual(status);
      expect(sqlDaChamada()).toMatch(
        /SELECT id, ativo, anonimizado_em FROM usuarios WHERE id = \?/,
      );
      await expect(userModel.findStatusById(999)).resolves.toBeNull();
    });
  });

  describe('reactivateById', () => {
    it('reativa usuário não anonimizado e devolve o usuário atualizado sem senha_hash', async () => {
      const reactivated = buildUser({ id: 5, ativo: 1 });
      query.mockResolvedValueOnce({ affectedRows: 1 }).mockResolvedValueOnce([reactivated]);

      const result = await userModel.reactivateById(5);

      expect(sqlDaChamada(0)).toMatch(/UPDATE usuarios/);
      expect(sqlDaChamada(0)).toMatch(/SET ativo = TRUE/);
      expect(sqlDaChamada(0)).toMatch(/anonimizado_em IS NULL/);
      expect(paramsDaChamada(0)).toEqual([5]);
      expect(result).toBe(reactivated);
    });

    it('retorna null quando nenhuma linha foi atualizada', async () => {
      query.mockResolvedValueOnce({ affectedRows: 0 });

      await expect(userModel.reactivateById(999)).resolves.toBeNull();
    });
  });
});
