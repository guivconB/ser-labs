// Única fonte da configuração do banco de testes.
// Usada pelo setup de ambiente (process.env) e pelo globalSetup da integração.
//
// Os padrões batem com o serviço `db-test` do docker-compose.yml.
// Em outro ambiente (CI, máquina com outra porta) basta sobrescrever com TEST_DB_*.
export const testDb = {
  host: process.env.TEST_DB_HOST || '127.0.0.1',
  port: Number(process.env.TEST_DB_PORT) || 3307,
  user: process.env.TEST_DB_USER || 'serlabs_test',
  password: process.env.TEST_DB_PASSWORD || 'serlabs_test',
  database: process.env.TEST_DB_NAME || 'serlabs_test',
};

// Os testes de integração apagam dados. Esta trava impede que alguém aponte
// a suíte para o banco de desenvolvimento (serlabs_db) por engano.
export function assertIsTestDatabase(name) {
  if (!name.endsWith('_test')) {
    throw new Error(
      `Banco "${name}" recusado: os testes só rodam em bancos cujo nome termina com "_test".`,
    );
  }
}
