import { jest } from '@jest/globals';

// O driver do MySQL é substituído: estes testes verificam como o pool é configurado
// e como `query` se comporta, sem abrir conexão nenhuma.
const execute = jest.fn();
const connection = {
  beginTransaction: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn(),
};
const pool = { execute, getConnection: jest.fn() };
const createPool = jest.fn(() => pool);

jest.unstable_mockModule('mysql2/promise', () => ({ default: { createPool } }));
// Sem isso, o backend/.env de quem roda o teste recolocaria as variáveis que o teste apaga.
jest.unstable_mockModule('dotenv', () => ({ default: { config: jest.fn() } }));

const ENV_ORIGINAL = { ...process.env };

// db.js valida as variáveis no momento do import, então cada teste importa uma cópia nova.
async function importDb() {
  jest.resetModules();
  return import('../../../src/config/db.js');
}

afterEach(() => {
  process.env = { ...ENV_ORIGINAL };
});

describe('config/db', () => {
  it('cria o pool com as variáveis de ambiente', async () => {
    createPool.mockReturnValue({ execute });

    await importDb();

    expect(createPool).toHaveBeenCalledWith(
      expect.objectContaining({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        dateStrings: ['DATE'],
      }),
    );
  });

  it('usa os padrões de host, porta e banco quando não definidos', async () => {
    createPool.mockReturnValue({ execute });
    delete process.env.DB_HOST;
    delete process.env.DB_PORT;
    delete process.env.DB_NAME;

    await importDb();

    expect(createPool).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'localhost', port: 3306, database: 'serlabs_db' }),
    );
  });

  it.each(['DB_USER', 'DB_PASSWORD'])(
    'impede a aplicação de subir quando %s não está definido',
    async (variavel) => {
      delete process.env[variavel];

      await expect(importDb()).rejects.toThrow(/Defina DB_USER e DB_PASSWORD/);
    },
  );

  it('query devolve apenas as linhas do resultado do driver', async () => {
    createPool.mockReturnValue({ execute });
    execute.mockResolvedValue([[{ id: 1 }], ['metadados-das-colunas']]);
    const { query } = await importDb();

    await expect(query('SELECT 1 WHERE id = ?', [1])).resolves.toEqual([{ id: 1 }]);
    expect(execute).toHaveBeenCalledWith('SELECT 1 WHERE id = ?', [1]);
  });

  it('query repassa o erro do driver sem registrar (o handler central registra uma vez só)', async () => {
    createPool.mockReturnValue({ execute });
    const erro = new Error('conexão recusada');
    execute.mockRejectedValue(erro);
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { query } = await importDb();

    await expect(query('SELECT 1')).rejects.toBe(erro);
    expect(log).not.toHaveBeenCalled();
  });

  it('withTransaction confirma no sucesso e libera a conexão', async () => {
    createPool.mockReturnValue(pool);
    pool.getConnection.mockResolvedValue(connection);
    const { withTransaction } = await importDb();
    const result = { id: 10 };
    const work = jest.fn(async (transactionConnection) => {
      expect(transactionConnection).toBe(connection);
      return result;
    });

    await expect(withTransaction(work)).resolves.toBe(result);

    expect(connection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(work).toHaveBeenCalledTimes(1);
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalledTimes(1);
  });

  it('withTransaction reverte em erro e libera a conexão', async () => {
    createPool.mockReturnValue(pool);
    pool.getConnection.mockResolvedValue(connection);
    const { withTransaction } = await importDb();
    const error = new Error('falha na operação');
    const work = jest.fn().mockRejectedValue(error);
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(withTransaction(work)).rejects.toBe(error);

    expect(connection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(work).toHaveBeenCalledWith(connection);
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.release).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  });

  it('preserva o erro original e registra falha no rollback', async () => {
    createPool.mockReturnValue(pool);
    pool.getConnection.mockResolvedValue(connection);
    const { withTransaction } = await importDb();
    const error = new Error('falha na mutação');
    const rollbackError = new Error('falha no rollback');
    const work = jest.fn().mockRejectedValue(error);
    connection.rollback.mockRejectedValueOnce(rollbackError);
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(withTransaction(work)).rejects.toBe(error);

    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.release).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('Falha ao reverter a transação do banco:', rollbackError);
  });
});
