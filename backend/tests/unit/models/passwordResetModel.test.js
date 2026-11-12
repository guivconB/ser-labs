import { jest } from '@jest/globals';

const connection = { execute: jest.fn() };

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
}));

const { query, withTransaction } = await import('../../../src/config/db.js');
const passwordResetModel = await import('../../../src/models/passwordResetModel.js');

const HASH = 'a'.repeat(64);

describe('passwordResetModel', () => {
  beforeEach(() => {
    // O commit, o rollback e a liberação da conexão são do withTransaction (testado em db.test.js).
    withTransaction.mockImplementation((work) => work(connection));
  });

  describe('hasRecentToken', () => {
    it('procura um pedido do usuário dentro do intervalo', async () => {
      query.mockResolvedValue([{ id: 1 }]);

      await expect(passwordResetModel.hasRecentToken(7, 60)).resolves.toBe(true);
      expect(query).toHaveBeenCalledWith(expect.stringContaining('INTERVAL ? SECOND'), [7, 60]);
    });

    it('devolve false quando não há pedido recente', async () => {
      query.mockResolvedValue([]);

      await expect(passwordResetModel.hasRecentToken(7, 60)).resolves.toBe(false);
    });
  });

  describe('createToken', () => {
    it('invalida os links anteriores do usuário antes de gravar o novo', async () => {
      query.mockResolvedValue({ affectedRows: 1 });

      await passwordResetModel.createToken(7, HASH, 60);

      expect(query).toHaveBeenCalledTimes(2);
      expect(query.mock.calls[0][0]).toMatch(/UPDATE tokens_redefinicao_senha SET usado_em = NOW/);
      expect(query.mock.calls[0][1]).toEqual([7]);
      expect(query.mock.calls[1][0]).toMatch(/INSERT INTO tokens_redefinicao_senha/);
      expect(query.mock.calls[1][1]).toEqual([7, HASH, 60]);
    });
  });

  describe('resetPasswordWithToken', () => {
    const user = { id: 7, nome: 'Maria Souza', email: 'maria@faculdade.edu.br' };

    it('troca a senha e consome o token na mesma transação', async () => {
      connection.execute
        .mockResolvedValueOnce([[user], []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []])
        .mockResolvedValueOnce([{ affectedRows: 1 }, []]);

      await expect(passwordResetModel.resetPasswordWithToken(HASH, 'hash-novo')).resolves.toEqual(
        user,
      );

      expect(withTransaction).toHaveBeenCalledTimes(1);
      const [busca, trocaSenha, consomeToken] = connection.execute.mock.calls;
      expect(busca[0]).toMatch(/t\.usado_em IS NULL/);
      expect(busca[0]).toMatch(/t\.expira_em > NOW\(\)/);
      expect(busca[0]).toMatch(/u\.ativo = TRUE/);
      expect(busca[0]).toMatch(/FOR UPDATE/);
      expect(busca[1]).toEqual([HASH]);
      expect(trocaSenha).toEqual([
        'UPDATE usuarios SET senha_hash = ?, must_change_password = FALSE WHERE id = ?',
        ['hash-novo', 7],
      ]);
      expect(consomeToken[0]).toMatch(/SET usado_em = NOW\(\)/);
      expect(consomeToken[1]).toEqual([7]);
    });

    it('devolve null sem alterar nada quando o token não vale mais', async () => {
      connection.execute.mockResolvedValueOnce([[], []]);

      await expect(
        passwordResetModel.resetPasswordWithToken(HASH, 'hash-novo'),
      ).resolves.toBeNull();

      expect(connection.execute).toHaveBeenCalledTimes(1);
    });

    it('repassa o erro para a transação ser desfeita', async () => {
      const erro = new Error('deadlock');
      connection.execute.mockResolvedValueOnce([[user], []]).mockRejectedValueOnce(erro);

      await expect(passwordResetModel.resetPasswordWithToken(HASH, 'hash-novo')).rejects.toBe(erro);
    });
  });
});
