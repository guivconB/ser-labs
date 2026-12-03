import { query } from '../config/db.js';

function parseDetalhes(raw) {
  if (raw == null) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function mapAuditRow(row) {
  const isAnonimizado = row.usuario_anonimizado_em != null;
  return {
    id: row.id,
    unidade_id: row.unidade_id ?? null,
    unidade_codigo: row.unidade_codigo ?? null,
    unidade_nome: row.unidade_nome ?? null,
    usuario_id: row.usuario_id ?? null,
    usuario_nome: isAnonimizado ? 'Usuário anonimizado' : (row.usuario_nome ?? null),
    acao: row.acao,
    entidade: row.entidade,
    entidade_id: row.entidade_id ?? null,
    detalhes: parseDetalhes(row.detalhes),
    criado_em: row.criado_em,
  };
}

export async function create({
  unidade_id = null,
  usuario_id = null,
  acao,
  entidade,
  entidade_id = null,
  detalhes = null,
}) {
  const detailsJson = detalhes == null ? null : JSON.stringify(detalhes);
  const result = await query(
    `INSERT INTO audit_logs (unidade_id, usuario_id, acao, entidade, entidade_id, detalhes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [unidade_id, usuario_id, acao, entidade, entidade_id, detailsJson],
  );
  return { id: result.insertId };
}

export async function findAll({ unidadeId = undefined, limit = 50 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  if (unidadeId !== undefined && unidadeId !== null) {
    return await query(
      `SELECT al.id, al.unidade_id, al.usuario_id, u.nome AS usuario_nome,
              al.acao, al.entidade, al.entidade_id, al.detalhes, al.criado_em
       FROM audit_logs al
       LEFT JOIN usuarios u ON u.id = al.usuario_id
       WHERE al.unidade_id = ? OR al.unidade_id IS NULL
       ORDER BY al.criado_em DESC, al.id DESC
       LIMIT ?`,
      [unidadeId, safeLimit],
    );
  }
  return await query(
    `SELECT al.id, al.unidade_id, al.usuario_id, u.nome AS usuario_nome,
            al.acao, al.entidade, al.entidade_id, al.detalhes, al.criado_em
     FROM audit_logs al
     LEFT JOIN usuarios u ON u.id = al.usuario_id
     ORDER BY al.criado_em DESC, al.id DESC
     LIMIT ?`,
    [safeLimit],
  );
}

export async function findPaginated({
  unidadeIds = null,
  deSql = null,
  ateExclusiveSql = null,
  acao = null,
  entidade = null,
  usuarioId = null,
  ocultarAdmin = false,
  page = 1,
  limit = 20,
} = {}) {
  if (Array.isArray(unidadeIds) && unidadeIds.length === 0) {
    return { items: [], total: 0 };
  }

  const safePage = Math.max(Math.trunc(Number(page) || 1), 1);
  const safeLimit = Math.min(Math.max(Math.trunc(Number(limit) || 20), 1), 100);
  const offset = (safePage - 1) * safeLimit;

  const where = [];
  const params = [];

  if (Array.isArray(unidadeIds)) {
    if (unidadeIds.length === 1) {
      where.push('al.unidade_id = ?');
      params.push(unidadeIds[0]);
    } else {
      const placeholders = unidadeIds.map(() => '?').join(', ');
      where.push(`al.unidade_id IN (${placeholders})`);
      params.push(...unidadeIds);
    }
  }

  if (deSql) {
    where.push('al.criado_em >= ?');
    params.push(deSql);
  }

  if (ateExclusiveSql) {
    where.push('al.criado_em < ?');
    params.push(ateExclusiveSql);
  }

  if (acao) {
    where.push('al.acao = ?');
    params.push(acao);
  }

  if (entidade) {
    where.push('al.entidade = ?');
    params.push(entidade);
  }

  if (usuarioId !== null && usuarioId !== undefined) {
    where.push('al.usuario_id = ?');
    params.push(usuarioId);
  }

  if (ocultarAdmin) {
    where.push("(u.perfil IS NULL OR u.perfil <> 'ADMIN')");
    where.push("(alvo.perfil IS NULL OR alvo.perfil <> 'ADMIN')");
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const joins = `
    LEFT JOIN usuarios u ON u.id = al.usuario_id
    LEFT JOIN usuarios alvo ON al.entidade = 'usuarios' AND alvo.id = al.entidade_id
    LEFT JOIN unidades un ON un.id = al.unidade_id
  `;

  const countRows = await query(
    `SELECT COUNT(*) AS total
     FROM audit_logs al
     ${joins}
     ${whereClause}`,
    params,
  );
  const total = Number(countRows?.[0]?.total ?? 0);

  if (total === 0) {
    return { items: [], total: 0 };
  }

  const rows = await query(
    `SELECT al.id, al.unidade_id, un.codigo AS unidade_codigo, un.nome AS unidade_nome,
            al.usuario_id, u.nome AS usuario_nome, u.anonimizado_em AS usuario_anonimizado_em,
            al.acao, al.entidade, al.entidade_id, al.detalhes, al.criado_em
     FROM audit_logs al
     ${joins}
     ${whereClause}
     ORDER BY al.criado_em DESC, al.id DESC
     LIMIT ${safeLimit} OFFSET ${offset}`,
    params,
  );

  return {
    items: rows.map(mapAuditRow),
    total,
  };
}
