import pool, { query } from '../config/db.js';

const RESERVA_FIELDS = `
  r.id, r.docente_id, u.nome AS docente_nome, r.laboratorio_id,
  l.nome AS laboratorio_nome, a.codigo AS area_codigo, r.status,
  r.curso, r.disciplina, r.qtd_alunos, r.observacao, p.codigo AS pap_codigo,
  b.id AS bloco_id, b.data, b.hora_inicio, b.hora_fim, b.grupo
`;

const BASE_SELECT = `
  SELECT ${RESERVA_FIELDS}
  FROM reservas r
  JOIN usuarios u ON u.id = r.docente_id
  JOIN laboratorios l ON l.id = r.laboratorio_id
  JOIN areas a ON a.id = l.area_id
  JOIN reserva_blocos b ON b.reserva_id = r.id
  LEFT JOIN paps p ON p.reserva_id = r.id
`;

export async function findForTeacher(docenteId, periodo) {
  const dateCondition =
    periodo === 'historico'
      ? 'TIMESTAMP(b.data, b.hora_fim) < NOW()'
      : 'TIMESTAMP(b.data, b.hora_fim) >= NOW()';
  return query(
    `${BASE_SELECT} WHERE r.docente_id = ? AND ${dateCondition} ORDER BY b.data, b.hora_inicio`,
    [docenteId],
  );
}

export async function findPending() {
  return query(`${BASE_SELECT} WHERE r.status = 'PENDENTE' ORDER BY b.data, b.hora_inicio`);
}

export async function findLive() {
  return query(
    `
      SELECT l.id AS laboratorio_id, l.nome AS laboratorio_nome, l.localizacao,
        a.codigo AS area_codigo, l.ativo,
        CASE
          WHEN l.ativo = 0 THEN 'DESATIVADO'
          WHEN atual.id IS NOT NULL THEN 'EM_AULA'
          ELSE 'LIVRE'
        END AS situacao,
        atual.docente_nome, atual.disciplina, atual.hora_inicio, atual.hora_fim,
        proxima.hora_inicio AS proxima_reserva
      FROM laboratorios l
      JOIN areas a ON a.id = l.area_id
      LEFT JOIN (
        SELECT b.laboratorio_id, b.data, b.hora_inicio, b.hora_fim,
          r.id, u.nome AS docente_nome, r.disciplina
        FROM reserva_blocos b
        JOIN reservas r ON r.id = b.reserva_id AND r.status = 'APROVADA'
        JOIN usuarios u ON u.id = r.docente_id
        WHERE b.ativo = 1 AND b.data = CURDATE()
          AND CURTIME() >= b.hora_inicio AND CURTIME() < b.hora_fim
      ) atual ON atual.laboratorio_id = l.id
      LEFT JOIN (
        SELECT b.laboratorio_id, MIN(CONCAT(b.data, ' ', b.hora_inicio)) AS proxima_inicio
        FROM reserva_blocos b
        JOIN reservas r ON r.id = b.reserva_id AND r.status = 'APROVADA'
        WHERE b.ativo = 1 AND CONCAT(b.data, ' ', b.hora_inicio) > NOW()
        GROUP BY b.laboratorio_id
      ) p ON p.laboratorio_id = l.id
      LEFT JOIN reserva_blocos proxima
        ON proxima.laboratorio_id = p.laboratorio_id
        AND CONCAT(proxima.data, ' ', proxima.hora_inicio) = p.proxima_inicio
        AND proxima.ativo = 1
      ORDER BY a.codigo, l.nome
    `,
  );
}

export async function create({
  docente_id,
  laboratorio_id,
  curso,
  disciplina,
  qtd_alunos,
  observacao,
  pap_codigo,
  blocos,
}) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // Serializa novas reservas por laboratório para reduzir corridas de disponibilidade.
    const [laboratorios] = await connection.execute(
      'SELECT id, capacidade FROM laboratorios WHERE id = ? AND ativo = 1 FOR UPDATE',
      [laboratorio_id],
    );
    if (!laboratorios.length) {
      const error = new Error('Laboratório não encontrado ou inativo');
      error.code = 'LABORATORIO_INDISPONIVEL';
      throw error;
    }

    const capacidadeAtual = Number(laboratorios[0].capacidade);
    const maiorGrupo = Math.max(0, ...blocos.map((bloco) => Number(bloco.qtd_alunos) || 0));
    if (maiorGrupo > capacidadeAtual) {
      const error = new Error(
        'A capacidade do laboratorio foi alterada; revise a divisao dos grupos',
      );
      error.code = 'LABORATORIO_CAPACIDADE_ALTERADA';
      throw error;
    }

    for (const bloco of blocos) {
      const [conflitos] = await connection.execute(
        `SELECT b.id FROM reserva_blocos b
          JOIN reservas r ON r.id = b.reserva_id
         WHERE b.laboratorio_id = ?
           AND b.data BETWEEN DATE_SUB(?, INTERVAL 1 DAY) AND DATE_ADD(?, INTERVAL 1 DAY)
           AND b.ativo = 1
           AND r.status IN ('PENDENTE', 'APROVADA')
           AND DATE_SUB(TIMESTAMP(?, ?), INTERVAL ? MINUTE) < TIMESTAMP(b.data, b.hora_fim)
           AND DATE_ADD(TIMESTAMP(?, ?), INTERVAL ? MINUTE) > TIMESTAMP(b.data, b.hora_inicio)
         LIMIT 1`,
        [
          laboratorio_id,
          bloco.data,
          bloco.data,
          bloco.data,
          bloco.hora_inicio,
          bloco.buffer_min,
          bloco.data,
          bloco.hora_fim,
          bloco.buffer_min,
        ],
      );
      if (conflitos.length) {
        const error = new Error('Um dos horários solicitados não está disponível');
        error.code = 'HORARIO_INDISPONIVEL';
        throw error;
      }
    }

    const [result] = await connection.execute(
      `INSERT INTO reservas (docente_id, laboratorio_id, curso, disciplina, qtd_alunos, observacao)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [docente_id, laboratorio_id, curso, disciplina, qtd_alunos, observacao],
    );
    const reservaId = result.insertId;

    for (const bloco of blocos) {
      await connection.execute(
        `INSERT INTO reserva_blocos
          (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, qtd_alunos, ativo)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          reservaId,
          laboratorio_id,
          bloco.data,
          bloco.hora_inicio,
          bloco.hora_fim,
          bloco.grupo,
          bloco.qtd_alunos,
        ],
      );
    }

    if (pap_codigo) {
      await connection.execute('INSERT INTO paps (reserva_id, codigo) VALUES (?, ?)', [
        reservaId,
        pap_codigo,
      ]);
    }

    await connection.commit();
    return reservaId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function decide(id, avaliador_id, decisao, justificativa) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      'SELECT id, status FROM reservas WHERE id = ? FOR UPDATE',
      [id],
    );
    if (!rows.length || rows[0].status !== 'PENDENTE') {
      await connection.rollback();
      return false;
    }

    await connection.execute('UPDATE reservas SET status = ? WHERE id = ?', [decisao, id]);
    if (decisao === 'REJEITADA') {
      await connection.execute('UPDATE reserva_blocos SET ativo = 0 WHERE reserva_id = ?', [id]);
    }
    await connection.execute(
      'INSERT INTO aprovacoes (reserva_id, avaliador_id, decisao, justificativa) VALUES (?, ?, ?, ?)',
      [id, avaliador_id, decisao, justificativa || null],
    );
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function findOccupancyReport() {
  return query(
    `SELECT a.codigo AS area_codigo, l.id AS laboratorio_id, l.nome AS laboratorio_nome,
       COUNT(DISTINCT CASE WHEN r.status = 'APROVADA' THEN r.id END) AS reservas_aprovadas,
       COUNT(DISTINCT CASE WHEN r.status = 'PENDENTE' THEN r.id END) AS reservas_pendentes,
       COUNT(DISTINCT CASE WHEN r.status = 'REJEITADA' THEN r.id END) AS reservas_rejeitadas,
       COUNT(DISTINCT CASE WHEN r.status = 'CANCELADA' THEN r.id END) AS reservas_canceladas
     FROM laboratorios l JOIN areas a ON a.id = l.area_id
     LEFT JOIN reservas r ON r.laboratorio_id = l.id
     GROUP BY a.codigo, l.id, l.nome ORDER BY a.codigo, l.nome`,
  );
}

export async function findOccurrences() {
  return query(
    `SELECT o.id, o.descricao, o.status, o.criado_em, o.resolvido_em,
       l.id AS laboratorio_id, l.nome AS laboratorio_nome, b.codigo AS bancada_codigo,
       e.nome AS equipamento_nome, autor.nome AS registrado_por_nome,
       tratador.nome AS tratado_por_nome
     FROM ocorrencias o JOIN bancadas b ON b.id = o.bancada_id
     JOIN laboratorios l ON l.id = b.laboratorio_id
     LEFT JOIN equipamentos e ON e.id = o.equipamento_id
     JOIN usuarios autor ON autor.id = o.registrado_por
     LEFT JOIN usuarios tratador ON tratador.id = o.tratado_por
     ORDER BY FIELD(o.status, 'ABERTA', 'EM_ANALISE', 'RESOLVIDA'), o.criado_em DESC`,
  );
}

// Exposed for service/API tests and consistent with the rest of the data layer.
export { query };
