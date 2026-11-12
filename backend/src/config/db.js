import './env.js';
import mysql from 'mysql2/promise';

const { DB_USER, DB_PASSWORD } = process.env;

if (!DB_USER || !DB_PASSWORD) {
  throw new Error('Defina DB_USER e DB_PASSWORD no backend/.env (veja backend/.env.example).');
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: DB_USER,
  password: DB_PASSWORD,
  database: process.env.DB_NAME || 'serlabs_db',
  dateStrings: ['DATE'],
  waitForConnections: true,
  connectionLimit: 10,
});

// Os erros do driver sobem sem log aqui: quem registra é o handler central (com a rota),
// assim cada falha aparece uma vez só no terminal.
export async function query(sql, values) {
  // pool.execute pega e libera a conexão automaticamente
  const [results] =
    values !== undefined ? await pool.execute(sql, values) : await pool.execute(sql);
  return results;
}

export async function withTransaction(work) {
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const result = await work(connection);
    await connection.commit();
    transactionStarted = false;
    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Falha ao reverter a transação do banco:', rollbackError);
      }
    }
    throw error;
  } finally {
    connection.release();
  }
}

export default pool;
