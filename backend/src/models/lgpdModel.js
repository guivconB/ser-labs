import { query, withTransaction } from '../config/db.js';

export async function createConsentimento({
  usuario_id,
  tipo,
  versao,
  aceito = true,
  ip_origem = null,
  user_agent = null,
}) {
  const sql = `
    INSERT INTO consentimentos_lgpd (usuario_id, tipo, versao, aceito, ip_origem, user_agent)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const result = await query(sql, [
    usuario_id,
    tipo,
    versao,
    Boolean(aceito),
    ip_origem,
    user_agent ? String(user_agent).slice(0, 255) : null,
  ]);

  const rows = await query(
    `SELECT id, usuario_id, tipo, versao, aceito, aceito_em
     FROM consentimentos_lgpd
     WHERE id = ? LIMIT 1`,
    [result.insertId],
  );
  return rows[0] ?? null;
}

export async function findConsentimentosByUsuario(usuario_id) {
  const sql = `
    SELECT id, tipo, versao, aceito, aceito_em
    FROM consentimentos_lgpd
    WHERE usuario_id = ?
    ORDER BY aceito_em DESC, id DESC
  `;
  return await query(sql, [usuario_id]);
}

export async function findResumoTratamentoByUsuario(usuario_id) {
  const [reservasRows, turmasRows, feedbacksRows, ocorrenciasRows] = await Promise.all([
    query('SELECT COUNT(*) AS total FROM reservas WHERE docente_id = ?', [usuario_id]),
    query('SELECT COUNT(*) AS total FROM turmas WHERE docente_id = ?', [usuario_id]),
    query('SELECT COUNT(*) AS total FROM feedbacks WHERE usuario_id = ?', [usuario_id]),
    query('SELECT COUNT(*) AS total FROM ocorrencias WHERE registrado_por = ?', [usuario_id]),
  ]);

  return {
    reservas: Number(reservasRows[0]?.total ?? 0),
    turmas: Number(turmasRows[0]?.total ?? 0),
    feedbacks: Number(feedbacksRows[0]?.total ?? 0),
    ocorrencias: Number(ocorrenciasRows[0]?.total ?? 0),
  };
}

// Anonimiza os dados pessoais do titular mantendo a integridade referencial de reservas,
// aprovações e ocorrências vinculadas ao ID histórico, conforme Art. 18, VI da LGPD.
export async function anonymizeUsuarioById(usuario_id, senha_hash_inutilizavel) {
  return await withTransaction(async (connection) => {
    const [updateResult] = await connection.execute(
      `UPDATE usuarios
       SET
         nome = CONCAT('Usuário Anonimizado #', id),
         email = CONCAT('anonimizado-', id, '@anon.serlabs.local'),
         senha_hash = ?,
         matricula = NULL,
         curso_vinculado = NULL,
         setor = NULL,
         turno = NULL,
         ativo = FALSE,
         must_change_password = FALSE,
         anonimizado_em = NOW()
       WHERE id = ? AND anonimizado_em IS NULL`,
      [senha_hash_inutilizavel, usuario_id],
    );

    if (updateResult.affectedRows === 0) {
      return false;
    }

    await connection.execute('DELETE FROM tokens_redefinicao_senha WHERE usuario_id = ?', [
      usuario_id,
    ]);

    return true;
  });
}
