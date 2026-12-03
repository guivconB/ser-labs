import { query, withTransaction } from '../config/db.js';

// Colunas públicas (nunca retorna senha_hash)
const PUBLIC_COLUMNS = `
  id,
  unidade_id,
  nome,
  email,
  matricula,
  perfil,
  curso_vinculado,
  setor,
  turno,
  area_id,
  ativo,
  criado_em
`;

const DIRECTORY_COLUMNS =
  'id, unidade_id, nome, email, matricula, perfil, curso_vinculado, setor, turno, area_id, ativo, anonimizado_em';

// Toda conta criada aqui nasce com senha temporária, então exige troca no primeiro acesso.
export async function create({
  nome,
  email,
  senha_hash,
  matricula = null,
  perfil,
  curso_vinculado = null,
  setor = null,
  turno = null,
  area_id = null,
  unidade_id = undefined,
}) {
  let result;
  if (unidade_id !== undefined && unidade_id !== null) {
    const sql = `
      INSERT INTO usuarios
        (unidade_id, nome, email, senha_hash, matricula, perfil, curso_vinculado, setor, turno, area_id, must_change_password)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)
    `;
    result = await query(sql, [
      unidade_id,
      nome,
      email,
      senha_hash,
      matricula,
      perfil,
      curso_vinculado,
      setor,
      turno,
      area_id,
    ]);
  } else {
    const sql = `
      INSERT INTO usuarios
        (nome, email, senha_hash, matricula, perfil, curso_vinculado, setor, turno, area_id, must_change_password)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)
    `;
    result = await query(sql, [
      nome,
      email,
      senha_hash,
      matricula,
      perfil,
      curso_vinculado,
      setor,
      turno,
      area_id,
    ]);
  }

  return await findById(result.insertId);
}

export async function linkUserToUnit({
  usuario_id,
  unidade_id = 1,
  perfil,
  area_id = null,
  padrao = true,
  ativo = true,
}) {
  await query(
    `INSERT INTO usuario_unidades (usuario_id, unidade_id, perfil, area_id, padrao, ativo)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       perfil = VALUES(perfil),
       area_id = VALUES(area_id),
       padrao = VALUES(padrao),
       ativo = VALUES(ativo)`,
    [usuario_id, unidade_id, perfil, area_id, Boolean(padrao), Boolean(ativo)],
  );
}

export async function findAll(unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const sql = `
      SELECT u.id, u.unidade_id, u.nome, u.email, u.matricula,
             u.curso_vinculado, u.setor, u.turno,
             COALESCE(uu.perfil, u.perfil) AS perfil,
             COALESCE(uu.area_id, u.area_id) AS area_id,
             u.ativo, u.anonimizado_em
      FROM usuarios u
      LEFT JOIN usuario_unidades uu
        ON uu.usuario_id = u.id AND uu.unidade_id = ?
      WHERE u.perfil <> 'ADMIN'
        AND (
          (uu.unidade_id = ? AND uu.ativo = TRUE AND uu.perfil <> 'ADMIN')
          OR (uu.id IS NULL AND u.unidade_id = ? AND NOT EXISTS (
            SELECT 1 FROM usuario_unidades uu2 WHERE uu2.usuario_id = u.id
          ))
        )
      ORDER BY u.id
    `;
    return await query(sql, [unidadeId, unidadeId, unidadeId]);
  }

  const sql = `SELECT ${DIRECTORY_COLUMNS} FROM usuarios WHERE perfil <> 'ADMIN' ORDER BY id`;

  return await query(sql);
}

export async function findActiveById(id) {
  const results = await query(
    `SELECT
       id,
       unidade_id,
       CASE
         WHEN perfil = 'ADMIN' THEN 'ADMIN'
         ELSE COALESCE(
           (SELECT uu.perfil FROM usuario_unidades uu WHERE uu.usuario_id = usuarios.id AND uu.unidade_id = usuarios.unidade_id AND uu.ativo = TRUE LIMIT 1),
           perfil
         )
       END AS perfil,
       COALESCE(
         (SELECT uu.area_id FROM usuario_unidades uu WHERE uu.usuario_id = usuarios.id AND uu.unidade_id = usuarios.unidade_id AND uu.ativo = TRUE LIMIT 1),
         area_id
       ) AS area_id,
       (SELECT un.timezone FROM unidades un WHERE un.id = usuarios.unidade_id AND un.ativo = TRUE LIMIT 1) AS timezone,
       CASE
         WHEN perfil = 'ADMIN' THEN 1
         WHEN NOT EXISTS (SELECT 1 FROM unidades un WHERE un.id = usuarios.unidade_id AND un.ativo = TRUE) THEN 0
         WHEN EXISTS (SELECT 1 FROM usuario_unidades uu WHERE uu.usuario_id = usuarios.id AND uu.unidade_id = usuarios.unidade_id AND uu.ativo = FALSE) THEN 0
         WHEN EXISTS (SELECT 1 FROM usuario_unidades uu WHERE uu.usuario_id = usuarios.id)
              AND NOT EXISTS (SELECT 1 FROM usuario_unidades uu WHERE uu.usuario_id = usuarios.id AND uu.unidade_id = usuarios.unidade_id AND uu.ativo = TRUE) THEN 0
         ELSE 1
       END AS vinculo_ativo,
       ativo,
       must_change_password
     FROM usuarios WHERE id = ? LIMIT 1`,
    [id],
  );
  return results.length > 0 ? results[0] : null;
}

export async function findActiveUnitById(unidadeId) {
  const rows = await query(
    `SELECT
       un.id,
       un.instituicao_id,
       un.codigo,
       un.nome,
       un.cidade,
       un.uf,
       un.timezone
     FROM unidades un
     WHERE un.id = ? AND un.ativo = TRUE
     LIMIT 1`,
    [unidadeId],
  );
  return rows[0] ?? null;
}

export async function findAllActiveUnits() {
  const rows = await query(
    `SELECT
       un.id,
       un.instituicao_id,
       un.codigo,
       un.nome,
       un.cidade,
       un.uf,
       un.timezone
     FROM unidades un
     WHERE un.ativo = TRUE
     ORDER BY un.id ASC`,
  );
  return rows;
}

export async function findUserUnitLink(usuarioId, unidadeId) {
  const rows = await query(
    `SELECT
       uu.usuario_id,
       uu.unidade_id,
       uu.perfil,
       uu.area_id,
       uu.padrao,
       uu.ativo,
       un.instituicao_id,
       un.codigo AS unidade_codigo,
       un.nome AS unidade_nome,
       un.cidade AS unidade_cidade,
       un.uf AS unidade_uf,
       un.timezone AS timezone
     FROM usuario_unidades uu
     JOIN unidades un ON un.id = uu.unidade_id
     WHERE uu.usuario_id = ? AND uu.unidade_id = ? AND uu.ativo = TRUE AND un.ativo = TRUE
     LIMIT 1`,
    [usuarioId, unidadeId],
  );

  if (rows.length > 0) return rows[0];

  // Fallback para usuário legado sem registros em usuario_unidades
  const direct = await query(
    `SELECT
       u.id AS usuario_id,
       u.unidade_id,
       u.perfil,
       u.area_id,
       TRUE AS padrao,
       u.ativo,
       un.instituicao_id,
       un.codigo AS unidade_codigo,
       un.nome AS unidade_nome,
       un.cidade AS unidade_cidade,
       un.uf AS unidade_uf,
       un.timezone AS timezone
     FROM usuarios u
     JOIN unidades un ON un.id = u.unidade_id
     WHERE u.id = ? AND u.unidade_id = ? AND u.ativo = TRUE AND un.ativo = TRUE
       AND NOT EXISTS (SELECT 1 FROM usuario_unidades uu_check WHERE uu_check.usuario_id = u.id)
     LIMIT 1`,
    [usuarioId, unidadeId],
  );

  return direct[0] ?? null;
}

export async function findUserUnits(usuarioId) {
  const rows = await query(
    `SELECT
       un.id,
       un.instituicao_id,
       un.codigo,
       un.nome,
       un.cidade,
       un.uf,
       un.timezone,
       uu.perfil,
       uu.area_id,
       uu.padrao
     FROM usuario_unidades uu
     JOIN unidades un ON un.id = uu.unidade_id
     WHERE uu.usuario_id = ? AND uu.ativo = TRUE AND un.ativo = TRUE
     ORDER BY uu.padrao DESC, un.id ASC`,
    [usuarioId],
  );

  if (rows.length > 0) {
    return rows.map((row) => ({
      ...row,
      padrao: Boolean(Number(row.padrao)),
    }));
  }

  const fallback = await query(
    `SELECT
       un.id,
       un.instituicao_id,
       un.codigo,
       un.nome,
       un.cidade,
       un.uf,
       un.timezone,
       u.perfil,
       u.area_id,
       TRUE AS padrao
     FROM usuarios u
     JOIN unidades un ON un.id = u.unidade_id
     WHERE u.id = ? AND un.ativo = TRUE
       AND NOT EXISTS (SELECT 1 FROM usuario_unidades uu_check WHERE uu_check.usuario_id = u.id)
     LIMIT 1`,
    [usuarioId],
  );

  return fallback.map((row) => ({
    ...row,
    padrao: Boolean(Number(row.padrao)),
  }));
}

// Usado só no login: é a única consulta que traz senha_hash
export async function findByEmail(email) {
  const sql = 'SELECT * FROM usuarios WHERE email = ?';
  const results = await query(sql, [email]);

  return results.length > 0 ? results[0] : null;
}

export async function findById(id) {
  const sql = `SELECT ${PUBLIC_COLUMNS} FROM usuarios WHERE id = ?`;
  const results = await query(sql, [id]);

  return results.length > 0 ? results[0] : null;
}

export async function findByPerfil(perfil) {
  const sql = `SELECT ${PUBLIC_COLUMNS} FROM usuarios WHERE perfil = ? ORDER BY id`;

  return await query(sql, [perfil]);
}

export async function findPasswordHashById(id) {
  const results = await query('SELECT senha_hash FROM usuarios WHERE id = ? LIMIT 1', [id]);

  return results.length > 0 ? results[0].senha_hash : null;
}

// Grava a nova senha e encerra a obrigação de troca do primeiro acesso
export async function updatePasswordById(id, senha_hash) {
  const result = await query(
    'UPDATE usuarios SET senha_hash = ?, must_change_password = FALSE WHERE id = ? AND ativo = TRUE',
    [senha_hash, id],
  );

  return result.affectedRows > 0;
}

const EDITABLE_COLUMNS = [
  'nome',
  'email',
  'matricula',
  'perfil',
  'curso_vinculado',
  'setor',
  'turno',
  'area_id',
];

/**
 * Edita os dados de um usuário (só as colunas enviadas). Perfil e área valem por unidade:
 * atualiza o vínculo em usuario_unidades da unidade informada e, se ela for a unidade
 * padrão do usuário, também usuarios.perfil/area_id. Tudo numa transação.
 */
export async function updateById(id, fields, { unidade_id } = {}) {
  await withTransaction(async (connection) => {
    const [rows] = await connection.execute(
      'SELECT unidade_id FROM usuarios WHERE id = ? AND anonimizado_em IS NULL FOR UPDATE',
      [id],
    );
    if (rows.length === 0) return;

    const unidadePadrao = Number(rows[0].unidade_id);
    const atualizaPerfilGlobal = unidade_id == null || Number(unidade_id) === unidadePadrao;

    const sets = [];
    const params = [];
    for (const coluna of EDITABLE_COLUMNS) {
      if (!Object.hasOwn(fields, coluna) || fields[coluna] === undefined) continue;
      if ((coluna === 'perfil' || coluna === 'area_id') && !atualizaPerfilGlobal) continue;
      sets.push(`${coluna} = ?`);
      params.push(fields[coluna]);
    }

    if (sets.length > 0) {
      await connection.execute(
        `UPDATE usuarios SET ${sets.join(', ')} WHERE id = ? AND anonimizado_em IS NULL`,
        [...params, id],
      );
    }

    if (unidade_id == null) return;

    const vinculoSets = [];
    const vinculoParams = [];
    for (const coluna of ['perfil', 'area_id']) {
      if (Object.hasOwn(fields, coluna) && fields[coluna] !== undefined) {
        vinculoSets.push(`${coluna} = ?`);
        vinculoParams.push(fields[coluna]);
      }
    }
    if (vinculoSets.length > 0) {
      await connection.execute(
        `UPDATE usuario_unidades SET ${vinculoSets.join(', ')} WHERE usuario_id = ? AND unidade_id = ?`,
        [...vinculoParams, id, unidade_id],
      );
    }
  });

  return await findById(id);
}

// Perfil e área que valem para o usuário na unidade (vínculo; sem vínculo, o da tabela usuarios).
export async function findUnitProfile(id, unidadeId) {
  const results = await query(
    `SELECT u.id,
            COALESCE(uu.perfil, u.perfil) AS perfil,
            COALESCE(uu.area_id, u.area_id) AS area_id
     FROM usuarios u
     LEFT JOIN usuario_unidades uu
       ON uu.usuario_id = u.id AND uu.unidade_id = ?
     WHERE u.id = ?
     LIMIT 1`,
    [unidadeId ?? null, id],
  );

  return results.length > 0 ? results[0] : null;
}

// Outras contas de Coordenação ativas na unidade (mesma regra da trava da LGPD).
export async function countOtherActiveCoordenacoes(unidadeId, excludeUserId) {
  const results = await query(
    `SELECT COUNT(*) AS total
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
           AND NOT EXISTS (SELECT 1 FROM usuario_unidades uu2 WHERE uu2.usuario_id = u.id)
         )
       )`,
    [unidadeId, excludeUserId, unidadeId, unidadeId],
  );

  return Number(results[0]?.total ?? 0);
}

// Turmas ativas e reservas futuras (pendentes ou aprovadas) de um docente na unidade.
export async function countDocentePendencias(docenteId, unidadeId, hojeSql) {
  const [turmas] = await query(
    'SELECT COUNT(*) AS total FROM turmas WHERE docente_id = ? AND unidade_id = ? AND ativo = TRUE',
    [docenteId, unidadeId],
  );
  const [reservas] = await query(
    `SELECT COUNT(DISTINCT r.id) AS total
     FROM reservas r
     JOIN reserva_blocos rb ON rb.reserva_id = r.id
     WHERE r.docente_id = ?
       AND r.unidade_id = ?
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND rb.ativo = TRUE
       AND rb.data >= ?`,
    [docenteId, unidadeId, hojeSql],
  );

  return {
    turmas: Number(turmas?.total ?? 0),
    reservas: Number(reservas?.total ?? 0),
  };
}

// Desativa em vez de apagar: reservas, aprovações e ocorrências referenciam usuarios(id)
export async function deactivateById(id) {
  const sql = `
    UPDATE usuarios
    SET ativo = FALSE
    WHERE id = ? AND ativo = TRUE
  `;

  const result = await query(sql, [id]);

  return result.affectedRows > 0;
}

export async function countActiveByPerfil(perfil) {
  const results = await query(
    'SELECT COUNT(*) AS total FROM usuarios WHERE perfil = ? AND ativo = TRUE AND anonimizado_em IS NULL',
    [perfil],
  );

  return Number(results[0]?.total ?? 0);
}

export async function findStatusById(id, unidadeId = undefined) {
  if (unidadeId !== undefined && unidadeId !== null) {
    const results = await query(
      `SELECT u.id, u.perfil, u.ativo, u.anonimizado_em
       FROM usuarios u
       LEFT JOIN usuario_unidades uu
         ON uu.usuario_id = u.id AND uu.unidade_id = ?
       WHERE u.id = ?
         AND (
           (uu.unidade_id = ? AND uu.ativo = TRUE)
           OR (uu.id IS NULL AND u.unidade_id = ? AND NOT EXISTS (
             SELECT 1 FROM usuario_unidades uu2 WHERE uu2.usuario_id = u.id
           ))
         )
       LIMIT 1`,
      [unidadeId, id, unidadeId, unidadeId],
    );

    return results.length > 0 ? results[0] : null;
  }

  const results = await query(
    'SELECT id, perfil, ativo, anonimizado_em FROM usuarios WHERE id = ? LIMIT 1',
    [id],
  );

  return results.length > 0 ? results[0] : null;
}

export async function reactivateById(id) {
  const sql = `
    UPDATE usuarios
    SET ativo = TRUE
    WHERE id = ? AND anonimizado_em IS NULL
  `;

  const result = await query(sql, [id]);

  if (result.affectedRows === 0) {
    return null;
  }

  return await findById(id);
}

export async function findInstitutionDomainByUnidadeId(unidadeId) {
  const rows = await query(
    `SELECT i.dominio_email
     FROM unidades u
     JOIN instituicoes i ON i.id = u.instituicao_id
     WHERE u.id = ?
     LIMIT 1`,
    [unidadeId],
  );
  return rows[0]?.dominio_email ?? null;
}

export async function updateOwnProfile(id, fields) {
  const allowedKeys = ['nome', 'matricula', 'curso_vinculado', 'setor', 'turno'];
  const updates = [];
  const params = [];

  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      updates.push(`${key} = ?`);
      params.push(fields[key]);
    }
  }

  if (updates.length === 0) {
    return await findById(id);
  }

  params.push(id);
  await query(
    `UPDATE usuarios SET ${updates.join(', ')} WHERE id = ? AND anonimizado_em IS NULL`,
    params,
  );
  return await findById(id);
}
