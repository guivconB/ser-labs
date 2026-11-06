import { assertIsTestDatabase } from '../../setup/testDb.js';

const LOCAL_TEST_DATABASE = {
  host: '127.0.0.1',
  port: 3307,
  database: 'serlabs_test',
};

describe('assertIsTestDatabase', () => {
  it.each([
    ['loopback IPv4', LOCAL_TEST_DATABASE],
    [
      'localhost com porta local customizada',
      { ...LOCAL_TEST_DATABASE, host: 'localhost', port: 3309 },
    ],
    ['localhost sem diferenciar maiúsculas', { ...LOCAL_TEST_DATABASE, host: 'LOCALHOST' }],
    ['loopback IPv6', { ...LOCAL_TEST_DATABASE, host: '::1' }],
    ['servico Docker db-test', { ...LOCAL_TEST_DATABASE, host: 'db-test', port: 3306 }],
  ])('aceita %s', (_description, config) => {
    expect(() => assertIsTestDatabase(config)).not.toThrow();
  });

  it.each([
    ['host remoto', { ...LOCAL_TEST_DATABASE, host: 'mysql.example.com' }],
    ['IP remoto', { ...LOCAL_TEST_DATABASE, host: '10.0.0.8' }],
    ['host com espaço', { ...LOCAL_TEST_DATABASE, host: ' localhost ' }],
    ['container de desenvolvimento', { ...LOCAL_TEST_DATABASE, host: 'serlabs-mysql' }],
    ['banco de desenvolvimento', { ...LOCAL_TEST_DATABASE, database: 'serlabs_db' }],
    [
      'banco com sufixo _test nao autorizado',
      { ...LOCAL_TEST_DATABASE, database: 'serlabs_db_test' },
    ],
    [
      'porta Docker publicada usada como porta interna',
      { ...LOCAL_TEST_DATABASE, host: 'db-test' },
    ],
    ['porta fora da faixa', { ...LOCAL_TEST_DATABASE, port: 65536 }],
  ])('recusa %s', (_description, config) => {
    expect(() => assertIsTestDatabase(config)).toThrow(/Integração recusada/);
  });
});
