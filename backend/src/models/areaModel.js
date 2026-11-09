import { query } from '../config/db.js';

// Áreas são fixas (SAUDE e TI, carregadas pelo schema.sql) e guardam as regras de reserva de cada uma.
export async function findAll() {
  const sql = 'SELECT * FROM areas ORDER BY id';

  return await query(sql);
}
