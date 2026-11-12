import { query } from '../config/db.js';

export async function findByBlocoAndUsuario(reservaBlocoId, usuarioId) {
  const rows = await query(
    'SELECT id, reserva_bloco_id, usuario_id, nota, comentario, criado_em FROM feedbacks WHERE reserva_bloco_id = ? AND usuario_id = ?',
    [reservaBlocoId, usuarioId],
  );
  return rows[0] ?? null;
}

export async function createFeedback({ reserva_bloco_id, usuario_id, nota, comentario = null }) {
  const result = await query(
    'INSERT INTO feedbacks (reserva_bloco_id, usuario_id, nota, comentario) VALUES (?, ?, ?, ?)',
    [reserva_bloco_id, usuario_id, nota, comentario],
  );

  const [created] = await query(
    'SELECT id, reserva_bloco_id, usuario_id, nota, comentario, criado_em FROM feedbacks WHERE id = ?',
    [result.insertId],
  );

  return created;
}
