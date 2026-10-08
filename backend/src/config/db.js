import 'dotenv/config';
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'serlabs_user',
  password: process.env.DB_PASSWORD || 'serlabs_password',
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
