import pool, { query } from '../config/db.js';

// Tokens do "esqueci a senha". O banco guarda só o hash do token: o valor real existe
// apenas no link enviado por email. Todas as comparações de data usam o relógio do MySQL.

export async function hasRecentToken(usuarioId, segundos) {
  const rows = await query(
    `
      SELECT id
      FROM tokens_redefinicao_senha
      WHERE usuario_id = ?
        AND criado_em > DATE_SUB(NOW(), INTERVAL ? SECOND)
      LIMIT 1
    `,
    [usuarioId, segundos],
  );

  return rows.length > 0;
}

// Um pedido novo invalida os links anteriores do mesmo usuário.
export async function createToken(usuarioId, tokenHash, validadeMin) {
  await query(
    'UPDATE tokens_redefinicao_senha SET usado_em = NOW() WHERE usuario_id = ? AND usado_em IS NULL',
    [usuarioId],
  );
  await query(
    `
      INSERT INTO tokens_redefinicao_senha (usuario_id, token_hash, expira_em)
      VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))
    `,
    [usuarioId, tokenHash, validadeMin],
  );
}

// Troca a senha e consome o token na mesma transação, para o link valer uma única vez.
// Também encerra a obrigação de troca do primeiro acesso: quem redefine pelo link já
// escolheu a própria senha.
// Devolve o usuário (id, nome, email) ou null se o token não existe, expirou, já foi usado
// ou pertence a um usuário desativado.
export async function resetPasswordWithToken(tokenHash, senhaHash) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `
        SELECT u.id, u.nome, u.email
        FROM tokens_redefinicao_senha t
        JOIN usuarios u ON u.id = t.usuario_id
        WHERE t.token_hash = ?
          AND t.usado_em IS NULL
          AND t.expira_em > NOW()
          AND u.ativo = TRUE
        FOR UPDATE
      `,
      [tokenHash],
    );
    const user = rows[0];

    if (!user) {
      await connection.commit();
      return null;
    }

    await connection.execute(
      'UPDATE usuarios SET senha_hash = ?, must_change_password = FALSE WHERE id = ?',
      [senhaHash, user.id],
    );
    await connection.execute(
      'UPDATE tokens_redefinicao_senha SET usado_em = NOW() WHERE usuario_id = ? AND usado_em IS NULL',
      [user.id],
    );

    await connection.commit();
    return user;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Falha ao reverter a redefinição de senha:', rollbackError);
    }

    throw error;
  } finally {
    connection.release();
  }
}
