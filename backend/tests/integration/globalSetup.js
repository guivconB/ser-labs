// Roda uma vez antes da suíte de integração.
// Espera o MySQL de testes ficar pronto e falha cedo, com instrução clara, se ele não estiver no ar.
// (O globalSetup roda num contexto separado: não enxerga o tests/setup/env.js.)
import mysql from 'mysql2/promise';
import { assertIsTestDatabase, testDb } from '../setup/testDb.js';

const TIMEOUT_MS = 60_000;
const INTERVALO_MS = 1_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default async function globalSetup() {
  assertIsTestDatabase(testDb.database);

  const limite = Date.now() + TIMEOUT_MS;
  let ultimoErro;

  while (Date.now() < limite) {
    let conn;
    try {
      conn = await mysql.createConnection(testDb);
      // Confirma que o schema.sql (com o seed da Coordenação) já foi carregado.
      await conn.query('SELECT 1 FROM usuarios LIMIT 1');
      return;
    } catch (error) {
      ultimoErro = error;
      await sleep(INTERVALO_MS);
    } finally {
      await conn?.end().catch(() => {});
    }
  }

  throw new Error(
    [
      `Banco de testes indisponível em ${testDb.host}:${testDb.port}/${testDb.database}.`,
      'Suba o MySQL de testes com:  npm run db:test:up   (dentro de backend/)',
      `Último erro: ${ultimoErro?.code ?? ''} ${ultimoErro?.message ?? ''}`,
    ].join('\n'),
  );
}
