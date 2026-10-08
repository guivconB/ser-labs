import 'dotenv/config';
import mysql from 'mysql2/promise';

const { DB_USER, DB_PASSWORD } = process.env;

if (!DB_USER || !DB_PASSWORD) {
  throw new Error(
    'Defina DB_USER e DB_PASSWORD no backend/.env (veja backend/.env.example).',
  );
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: DB_USER,
  password: DB_PASSWORD,
  database: process.env.DB_NAME || 'serlabs_db',
  waitForConnections: true,
  connectionLimit: 10,
});

export async function query(sql, values) {
  let connection;
  try {
    connection = await pool.getConnection();
    const [results] = await connection.execute(sql, values);
    return results;
  } catch (error) {
    console.error('Erro na query:', error);
    throw error;
  } finally {
    connection?.release();
  }
}

export default pool;
