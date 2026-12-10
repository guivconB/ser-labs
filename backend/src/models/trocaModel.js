import { query } from '../config/db.js';

// Dados de um bloco que a troca precisa: dono, laboratório, regras da área e situação da reserva.
const BLOCO_SELECT = `
  SELECT
    rb.id,
    rb.reserva_id,
    rb.laboratorio_id,
    DATE_FORMAT(rb.data, '%Y-%m-%d') AS data,
    TIME_FORMAT(rb.hora_inicio, '%H:%i:%s') AS hora_inicio,
    TIME_FORMAT(rb.hora_fim, '%H:%i:%s') AS hora_fim,
    rb.ativo,
    r.status AS reserva_status,
    r.docente_id,
    r.unidade_id,
    l.ativo AS laboratorio_ativo,
    a.codigo AS area,
    a.antecedencia_min_horas,
    a.buffer_min,
    a.lotacao_padrao
  FROM reserva_blocos rb
  JOIN reservas r ON r.id = rb.reserva_id
  JOIN laboratorios l ON l.id = rb.laboratorio_id
  JOIN areas a ON a.id = l.area_id
`;

const TROCA_SELECT = `
  SELECT
    s.*,
    DATE_FORMAT(s.alvo_data, '%Y-%m-%d') AS alvo_data,
    TIME_FORMAT(s.alvo_hora_inicio, '%H:%i') AS alvo_hora_inicio,
    TIME_FORMAT(s.alvo_hora_fim, '%H:%i') AS alvo_hora_fim,
    DATE_FORMAT(s.oferecido_data, '%Y-%m-%d') AS oferecido_data,
    TIME_FORMAT(s.oferecido_hora_inicio, '%H:%i') AS oferecido_hora_inicio,
    TIME_FORMAT(s.oferecido_hora_fim, '%H:%i') AS oferecido_hora_fim,
    DATE_FORMAT(s.criado_em, '%Y-%m-%d %H:%i:%s') AS criado_em,
    DATE_FORMAT(s.respondido_em, '%Y-%m-%d %H:%i:%s') AS respondido_em,
    sol.nome AS solicitante_nome,
    des.nome AS destinatario_nome,
    l.nome AS laboratorio_nome,
    a.codigo AS area,
    ralvo.codigo AS alvo_reserva_codigo,
    ralvo.disciplina AS alvo_disciplina,
    rofer.codigo AS oferecido_reserva_codigo,
    rofer.disciplina AS oferecido_disciplina
  FROM solicitacoes_troca s
  JOIN usuarios sol ON sol.id = s.solicitante_id
  JOIN usuarios des ON des.id = s.destinatario_id
  JOIN laboratorios l ON l.id = s.laboratorio_id
  JOIN areas a ON a.id = l.area_id
  LEFT JOIN reserva_blocos balvo ON balvo.id = s.bloco_alvo_id
  LEFT JOIN reservas ralvo ON ralvo.id = COALESCE(s.reserva_alvo_id, balvo.reserva_id)
  LEFT JOIN reserva_blocos bofer ON bofer.id = s.bloco_oferecido_id
  LEFT JOIN reservas rofer ON rofer.id = bofer.reserva_id
`;

function bloco(data, horaInicio, horaFim, extra = {}) {
  if (!data) return null;
  return { data, hora_inicio: horaInicio, hora_fim: horaFim, ...extra };
}

// Linha do banco => formato da API
export function toTroca(row) {
  if (!row) return null;
  return {
    id: row.id,
    tipo: row.tipo,
    status: row.status,
    mensagem: row.mensagem ?? null,
    resposta: row.resposta ?? null,
    criado_em: row.criado_em,
    respondido_em: row.respondido_em ?? null,
    solicitante: { id: row.solicitante_id, nome: row.solicitante_nome },
    destinatario: { id: row.destinatario_id, nome: row.destinatario_nome },
    laboratorio: { id: row.laboratorio_id, nome: row.laboratorio_nome, area: row.area },
    bloco_alvo: bloco(row.alvo_data, row.alvo_hora_inicio, row.alvo_hora_fim, {
      id: row.bloco_alvo_id,
      reserva_codigo: row.alvo_reserva_codigo ?? null,
      disciplina: row.alvo_disciplina ?? null,
    }),
    bloco_oferecido: bloco(row.oferecido_data, row.oferecido_hora_inicio, row.oferecido_hora_fim, {
      id: row.bloco_oferecido_id,
      reserva_codigo: row.oferecido_reserva_codigo ?? null,
      disciplina: row.oferecido_disciplina ?? null,
    }),
    dados_cessao:
      row.tipo === 'CESSAO'
        ? {
            curso: row.curso,
            disciplina: row.disciplina ?? null,
            qtd_alunos: row.qtd_alunos,
            pap_codigo: row.pap_codigo ?? null,
          }
        : null,
    reserva_criada_id: row.reserva_criada_id ?? null,
  };
}

export async function lockBloco(connection, blocoId) {
  const [rows] = await connection.execute(`${BLOCO_SELECT} WHERE rb.id = ? FOR UPDATE OF rb, r`, [
    blocoId,
  ]);
  return rows[0] ?? null;
}

export async function existePendenteDoSolicitante(connection, solicitanteId, blocoAlvoId) {
  const [rows] = await connection.execute(
    `SELECT id FROM solicitacoes_troca
     WHERE solicitante_id = ? AND bloco_alvo_id = ? AND status = 'PENDENTE' LIMIT 1`,
    [solicitanteId, blocoAlvoId],
  );
  return rows.length > 0;
}

export async function insert(connection, dados) {
  const colunas = [
    'unidade_id',
    'tipo',
    'solicitante_id',
    'destinatario_id',
    'laboratorio_id',
    'reserva_alvo_id',
    'bloco_alvo_id',
    'alvo_data',
    'alvo_hora_inicio',
    'alvo_hora_fim',
    'bloco_oferecido_id',
    'oferecido_data',
    'oferecido_hora_inicio',
    'oferecido_hora_fim',
    'curso',
    'disciplina',
    'qtd_alunos',
    'pap_codigo',
    'mensagem',
  ];
  const [result] = await connection.execute(
    `INSERT INTO solicitacoes_troca (${colunas.join(', ')})
     VALUES (${colunas.map(() => '?').join(', ')})`,
    colunas.map((coluna) => dados[coluna] ?? null),
  );
  return result.insertId;
}

export async function lockById(connection, id) {
  const [rows] = await connection.execute(
    `SELECT s.*,
       DATE_FORMAT(s.alvo_data, '%Y-%m-%d') AS alvo_data,
       TIME_FORMAT(s.alvo_hora_inicio, '%H:%i:%s') AS alvo_hora_inicio,
       TIME_FORMAT(s.alvo_hora_fim, '%H:%i:%s') AS alvo_hora_fim,
       DATE_FORMAT(s.oferecido_data, '%Y-%m-%d') AS oferecido_data,
       TIME_FORMAT(s.oferecido_hora_inicio, '%H:%i:%s') AS oferecido_hora_inicio,
       TIME_FORMAT(s.oferecido_hora_fim, '%H:%i:%s') AS oferecido_hora_fim
     FROM solicitacoes_troca s WHERE s.id = ? FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

// Algum outro bloco ativo (pendente ou aprovado) no laboratório encosta no horário, com o buffer?
// Os blocos que estão sendo trocados ficam de fora.
export async function existeConflito(
  connection,
  { laboratorio_id, data, hora_inicio, hora_fim, buffer_min, ignorar = [] },
) {
  const ignorados = ignorar.length ? `AND rb.id NOT IN (${ignorar.map(() => '?').join(', ')})` : '';
  const [rows] = await connection.execute(
    `SELECT rb.id
     FROM reserva_blocos rb
     JOIN reservas r ON r.id = rb.reserva_id
     WHERE rb.laboratorio_id = ?
       AND rb.ativo = TRUE
       AND r.status IN ('PENDENTE', 'APROVADA')
       AND rb.data = ?
       AND TIMESTAMP(rb.data, rb.hora_inicio) < DATE_ADD(TIMESTAMP(?, ?), INTERVAL ? MINUTE)
       AND TIMESTAMP(rb.data, rb.hora_fim) > DATE_SUB(TIMESTAMP(?, ?), INTERVAL ? MINUTE)
       ${ignorados}
     LIMIT 1`,
    [laboratorio_id, data, data, hora_fim, buffer_min, data, hora_inicio, buffer_min, ...ignorar],
  );
  return rows.length > 0;
}

export async function moverHorario(connection, blocoId, { data, hora_inicio, hora_fim }) {
  await connection.execute(
    'UPDATE reserva_blocos SET data = ?, hora_inicio = ?, hora_fim = ? WHERE id = ?',
    [data, hora_inicio, hora_fim, blocoId],
  );
}

// CESSAO aceita: cria a reserva aprovada de quem pediu e passa o bloco para ela.
export async function criarReservaDaCessao(
  connection,
  { unidade_id, docente_id, laboratorio_id, area, curso, disciplina, qtd_alunos, pap_codigo },
  { blocoId, trocaId, ano },
) {
  const [result] = await connection.execute(
    `INSERT INTO reservas
       (unidade_id, docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos, observacao)
     VALUES (?, ?, ?, 'APROVADA', ?, ?, ?, ?)`,
    [
      unidade_id,
      docente_id,
      laboratorio_id,
      curso,
      disciplina ?? null,
      qtd_alunos,
      `Horário recebido pela troca nº ${trocaId}`,
    ],
  );
  const reservaId = result.insertId;
  const codigo = `${area === 'SAUDE' ? 'SAU' : 'TI'}-${ano}-${String(reservaId).padStart(5, '0')}`;
  await connection.execute('UPDATE reservas SET codigo = ? WHERE id = ?', [codigo, reservaId]);

  if (pap_codigo) {
    await connection.execute('INSERT INTO paps (reserva_id, codigo) VALUES (?, ?)', [
      reservaId,
      pap_codigo,
    ]);
  }

  await connection.execute(
    'UPDATE reserva_blocos SET reserva_id = ?, grupo = 1, qtd_alunos = ? WHERE id = ?',
    [reservaId, qtd_alunos, blocoId],
  );

  return { id: reservaId, codigo };
}

// Reserva que ficou sem nenhum bloco ativo depois de ceder o horário deixa de existir na agenda.
export async function cancelarSeFicouSemBlocos(connection, reservaId) {
  const [rows] = await connection.execute(
    'SELECT COUNT(*) AS total FROM reserva_blocos WHERE reserva_id = ? AND ativo = TRUE',
    [reservaId],
  );
  if (Number(rows[0]?.total) === 0) {
    await connection.execute("UPDATE reservas SET status = 'CANCELADA' WHERE id = ?", [reservaId]);
    return true;
  }
  return false;
}

export async function responder(
  connection,
  id,
  status,
  resposta = null,
  reservaCriadaId = null,
  respondidoEm = null,
) {
  await connection.execute(
    `UPDATE solicitacoes_troca
     SET status = ?, resposta = ?, respondido_em = ?,
       reserva_criada_id = COALESCE(?, reserva_criada_id)
     WHERE id = ?`,
    [status, resposta, respondidoEm, reservaCriadaId, id],
  );
}

// Depois de uma troca aceita, os outros pedidos pendentes que usam os mesmos blocos perdem o sentido.
export async function cancelarPendentesDosBlocos(
  connection,
  blocoIds,
  exceto,
  respondidoEm = null,
) {
  if (blocoIds.length === 0) return;
  const marcadores = blocoIds.map(() => '?').join(', ');
  await connection.execute(
    `UPDATE solicitacoes_troca
     SET status = 'CANCELADA', resposta = 'O horário já foi trocado em outro pedido', respondido_em = ?
     WHERE status = 'PENDENTE' AND id <> ?
       AND (bloco_alvo_id IN (${marcadores}) OR bloco_oferecido_id IN (${marcadores}))`,
    [respondidoEm, exceto, ...blocoIds, ...blocoIds],
  );
}

// Pedido pendente cujo horário (o pedido ou o oferecido) já entrou na antecedência mínima da área
// expira. Roda antes de listar e de responder, então não precisa de tarefa agendada.
export async function expirarVencidas(agoraSql, unidadeId) {
  await query(
    `UPDATE solicitacoes_troca s
     JOIN laboratorios l ON l.id = s.laboratorio_id
     JOIN areas a ON a.id = l.area_id
     SET s.status = 'EXPIRADA', s.respondido_em = ?
     WHERE s.status = 'PENDENTE'
       AND s.unidade_id = ?
       AND (
         DATE_SUB(TIMESTAMP(s.alvo_data, s.alvo_hora_inicio), INTERVAL a.antecedencia_min_horas HOUR) <= ?
         OR (
           s.oferecido_data IS NOT NULL
           AND DATE_SUB(TIMESTAMP(s.oferecido_data, s.oferecido_hora_inicio), INTERVAL a.antecedencia_min_horas HOUR) <= ?
         )
       )`,
    [agoraSql, unidadeId, agoraSql, agoraSql],
  );
}

export async function listar({ usuarioId, tipo, unidadeId }) {
  const coluna = tipo === 'enviadas' ? 's.solicitante_id' : 's.destinatario_id';
  const rows = await query(
    `${TROCA_SELECT}
     WHERE ${coluna} = ? AND s.unidade_id = ?
     ORDER BY s.status = 'PENDENTE' DESC, s.criado_em DESC, s.id DESC
     LIMIT 100`,
    [usuarioId, unidadeId],
  );
  return rows.map(toTroca);
}

export async function findById(id) {
  const rows = await query(`${TROCA_SELECT} WHERE s.id = ?`, [id]);
  return toTroca(rows[0]);
}
