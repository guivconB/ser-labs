// Aplica o seed de homologação (db/seeds/homologacao.sql) e a conta ADMIN padrão
// (db/seeds/admin-padrao.sql) no banco do backend/.env.
// Uso: `npm run db:seed` dentro de backend/. Pode rodar mais de uma vez sem duplicar dados.
import '../config/env.js';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mysql from 'mysql2/promise';

export const SEED_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../db/seeds/homologacao.sql',
);

export const ADMIN_SEED_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../db/seeds/admin-padrao.sql',
);

export async function aplicarSeedHomologacao(env = process.env) {
  if (env.NODE_ENV === 'production') {
    throw new Error('O seed de homologação não pode rodar com NODE_ENV=production.');
  }
  if (!env.DB_USER || !env.DB_PASSWORD) {
    throw new Error('Defina DB_USER e DB_PASSWORD no backend/.env (veja backend/.env.example).');
  }

  const [seedSql, adminSql] = await Promise.all([
    readFile(SEED_PATH, 'utf8'),
    readFile(ADMIN_SEED_PATH, 'utf8'),
  ]);
  const sql = `${seedSql}
${adminSql}`;
  const connection = await mysql.createConnection({
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME || 'serlabs_db',
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  try {
    await connection.query(sql);
    const [[totais]] = await connection.query(`
      SELECT
        (SELECT COUNT(*) FROM usuarios) AS usuarios,
        (SELECT COUNT(*) FROM laboratorios) AS laboratorios,
        (SELECT COUNT(*) FROM turmas) AS turmas
    `);
    return {
      usuarios: Number(totais.usuarios),
      laboratorios: Number(totais.laboratorios),
      turmas: Number(totais.turmas),
    };
  } finally {
    await connection.end();
  }
}

// Só executa quando chamado direto pelo node (o teste de integração importa a função).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const totais = await aplicarSeedHomologacao();
    console.log(
      `Seed de homologação aplicado em ${process.env.DB_NAME || 'serlabs_db'}: ` +
        `${totais.usuarios} usuários, ${totais.laboratorios} laboratórios, ${totais.turmas} turmas.`,
    );
    console.log(
      'Logins: docente@ / docente123, tecnico@ / tecnico123, administrador@ / admin123 (veja COMO_RODAR.md).',
    );
  } catch (error) {
    console.error(`Não foi possível aplicar o seed: ${error.message}`);
    process.exitCode = 1;
  }
}
