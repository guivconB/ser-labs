import { jest } from '@jest/globals';

// O driver do MySQL é substituído: estes testes verificam como o pool é configurado
// e como `query` se comporta, sem abrir conexão nenhuma.
const execute = jest.fn();
const createPool = jest.fn(() => ({ execute }));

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
});
