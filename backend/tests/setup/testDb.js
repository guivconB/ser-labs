// Única fonte da configuração do banco de testes.
// Usada pelo setup de ambiente (process.env) e pelo globalSetup da integração.
//
// Os padrões batem com o serviço `db-test` do docker-compose.yml.
// Para MySQL local dedicado a testes, porta e credenciais podem ser sobrescritas.
export const testDb = {
  host: process.env.TEST_DB_HOST || '127.0.0.1',
  port: Number(process.env.TEST_DB_PORT) || 3307,
  user: process.env.TEST_DB_USER || 'serlabs_test',
  password: process.env.TEST_DB_PASSWORD || 'serlabs_test',
  database: process.env.TEST_DB_NAME || 'serlabs_test',
};

const ALLOWED_LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const DOCKER_TEST_HOST = 'db-test';
const TEST_DATABASE_NAME = 'serlabs_test';

// A suíte remove linhas ao preparar os cenários. Exige o banco de teste pelo
// nome exato e limita a conexão a loopback ou ao serviço Docker db-test.
export function assertIsTestDatabase(config) {
  if (!config || typeof config !== 'object') {
    throw new Error('Integração recusada: configuração do banco de testes inválida.');
  }

  const { host, database } = config;
  const port = Number(config.port);
  const normalizedHost = typeof host === 'string' ? host.toLowerCase() : '';

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Integração recusada: TEST_DB_PORT inválida.');
  }

  if (
    typeof host !== 'string' ||
    host.trim() !== host ||
    (!ALLOWED_LOCAL_HOSTS.has(normalizedHost) && normalizedHost !== DOCKER_TEST_HOST)
  ) {
    throw new Error(
      'Integração recusada: TEST_DB_HOST deve ser loopback local ou o serviço Docker db-test.',
    );
  }

  if (database !== TEST_DATABASE_NAME) {
    throw new Error(
      `Integração recusada: TEST_DB_NAME deve ser exatamente "${TEST_DATABASE_NAME}".`,
    );
  }

  if (normalizedHost === DOCKER_TEST_HOST && port !== 3306) {
    throw new Error('Integração recusada: o serviço Docker db-test usa a porta interna 3306.');
  }
}
