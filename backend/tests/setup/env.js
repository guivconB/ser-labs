// Roda antes de cada arquivo de teste, antes de qualquer import do código da aplicação.
//
// Os valores são forçados (e não lidos do backend/.env) para que os testes
// tenham o mesmo resultado em qualquer máquina. O dotenv usado em src/config/db.js
// não sobrescreve variáveis que já existem, então o .env local não interfere.
import { testDb } from './testDb.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-usado-somente-nos-testes';

// Envio de email desligado: mesmo que o backend/.env local tenha um SMTP de verdade,
// nenhum teste manda email para fora.
process.env.SMTP_HOST = '';

// Mesmo nos testes unitários (em que o banco é mockado) o db.js exige credenciais
// para ser importado. Apontar para o banco de testes garante que, se algum teste
// esquecer um mock, ele nunca toque no banco de desenvolvimento.
process.env.DB_HOST = testDb.host;
process.env.DB_PORT = String(testDb.port);
process.env.DB_USER = testDb.user;
process.env.DB_PASSWORD = testDb.password;
process.env.DB_NAME = testDb.database;
