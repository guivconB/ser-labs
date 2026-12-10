import { nowInTimezone } from '../config/timezone.js';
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
// Os horários que ainda não começaram são liberados, para a conta apagada não continuar
// segurando laboratório; reservas que ficam sem nenhum horário passam a CANCELADA.
export async function anonymizeUsuarioById(
  usuario_id,
  senha_hash_inutilizavel,
  agora = null,
  timezone = null,
) {
  const agoraSql = nowInTimezone(timezone, agora).toFormat('yyyy-MM-dd HH:mm:ss');

  return await withTransaction(async (connection) => {
    const [targetRows] = await connection.execute(
      `SELECT id, unidade_id, perfil, ativo, anonimizado_em
       FROM usuarios
       WHERE id = ?
       FOR UPDATE`,
      [usuario_id],
    );
    const targetUser = targetRows[0];

    if (!targetUser || targetUser.anonimizado_em != null) {
      return false;
    }

    if (targetUser.perfil === 'ADMIN' && Number(targetUser.ativo) === 1) {
      const [otherAdmins] = await connection.execute(
        `SELECT id
         FROM usuarios
         WHERE id <> ?
           AND perfil = 'ADMIN'
           AND ativo = TRUE
           AND anonimizado_em IS NULL
         LIMIT 1
         FOR UPDATE`,
        [usuario_id],
      );

      if (otherAdmins.length === 0) {
        const error = new Error(
          'Não é possível anonimizar a única conta ADMIN ativa do sistema. É necessário haver outra conta ADMIN ativa.',
        );
        error.code = 'ULTIMO_ADMIN';
        throw error;
      }
    }

    const [coordUnits] = await connection.execute(
      `SELECT uu.unidade_id
       FROM usuario_unidades uu
       JOIN unidades un ON un.id = uu.unidade_id
       WHERE uu.usuario_id = ?
         AND uu.perfil = 'COORDENACAO'
         AND uu.ativo = TRUE
         AND un.ativo = TRUE
       FOR UPDATE`,
      [usuario_id],
    );

    const unidadeIdsParaValidar = coordUnits.map((row) => Number(row.unidade_id));

    if (
      unidadeIdsParaValidar.length === 0 &&
      targetUser.perfil === 'COORDENACAO' &&
      Number(targetUser.ativo) === 1 &&
      targetUser.unidade_id != null
    ) {
      const [anyLinkRows] = await connection.execute(
        'SELECT id FROM usuario_unidades WHERE usuario_id = ? LIMIT 1',
        [usuario_id],
      );
      if (anyLinkRows.length === 0) {
        const [activeUnitRows] = await connection.execute(
          'SELECT id FROM unidades WHERE id = ? AND ativo = TRUE LIMIT 1',
          [targetUser.unidade_id],
        );
        if (activeUnitRows.length > 0) {
          unidadeIdsParaValidar.push(Number(targetUser.unidade_id));
        }
      }
    }

    for (const unidadeId of unidadeIdsParaValidar) {
      const [otherCoords] = await connection.execute(
        `SELECT u.id
         FROM usuarios u
         LEFT JOIN usuario_unidades uu
           ON uu.usuario_id = u.id AND uu.unidade_id = ?
         WHERE u.id <> ?
           AND u.ativo = TRUE
           AND u.anonimizado_em IS NULL
           AND (
             (uu.unidade_id = ? AND uu.ativo = TRUE AND uu.perfil = 'COORDENACAO')
             OR (
               uu.id IS NULL
               AND u.unidade_id = ?
               AND u.perfil = 'COORDENACAO'
               AND NOT EXISTS (
                 SELECT 1 FROM usuario_unidades uu2 WHERE uu2.usuario_id = u.id
               )
             )
           )
         LIMIT 1
         FOR UPDATE`,
        [unidadeId, usuario_id, unidadeId, unidadeId],
      );

      if (otherCoords.length === 0) {
        const error = new Error(
          'Não é possível anonimizar a única conta de Coordenação ativa da unidade. É necessário haver outra conta de Coordenação ativa.',
        );
        error.code = 'ULTIMA_COORDENACAO';
        throw error;
      }
    }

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

    // Remove eventuais dados pessoais legados de `audit_logs.detalhes` referentes ao titular,
    // preservando `acao`, datas, IDs e metadados não pessoais para manter a trilha de auditoria.
    await connection.execute(
      `UPDATE audit_logs
       SET detalhes = JSON_REMOVE(
         detalhes,
         '$.email',
         '$.nome',
         '$.matricula',
         '$.curso_vinculado',
         '$.setor',
         '$.turno'
       )
       WHERE entidade = 'usuarios'
         AND entidade_id = ?
         AND detalhes IS NOT NULL`,
      [usuario_id],
    );

    await connection.execute(
      `UPDATE reserva_blocos rb
       JOIN reservas r ON r.id = rb.reserva_id
       SET rb.ativo = FALSE
       WHERE r.docente_id = ?
         AND r.status IN ('PENDENTE', 'APROVADA')
         AND rb.ativo = TRUE
         AND TIMESTAMP(rb.data, rb.hora_inicio) > ?`,
      [usuario_id, agoraSql],
    );

    await connection.execute(
      `UPDATE reservas r
       SET r.status = 'CANCELADA'
       WHERE r.docente_id = ?
         AND r.status IN ('PENDENTE', 'APROVADA')
         AND NOT EXISTS (
           SELECT 1 FROM reserva_blocos rb WHERE rb.reserva_id = r.id AND rb.ativo = TRUE
         )`,
      [usuario_id],
    );

    return true;
  });
}
