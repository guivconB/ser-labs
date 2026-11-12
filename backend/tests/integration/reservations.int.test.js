import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { findNotificationDataById } from '../../src/models/reservationModel.js';
import { processarNotificacoes } from '../../src/services/notificationService.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

const identificador = `${Date.now()}_${process.pid}`;
const emailDocente = `reserva_${identificador}@teste-integracao.serlabs`;
const nomeLaboratorio = `Lab Reserva ${identificador}`;

let docenteId;
let coordenadorId;
let laboratorioId;
const reservationIds = [];

const asDocente = (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id: docenteId, perfil: 'DOCENTE' })}`);
const asCoordenador = (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id: coordenadorId, perfil: 'COORDENACAO' })}`);

function futureDate(daysAhead = 6) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function payload(start, end, qtdAlunos = 36) {
  return {
    laboratorio_id: laboratorioId,
    curso: 'Enfermagem',
    disciplina: 'Anatomia',
    qtd_alunos: qtdAlunos,
    pap: { codigo: `PAP-${identificador}` },
    horarios: [{ data: futureDate(), hora_inicio: start, hora_fim: end }],
  };
}

async function createReservation(start, end, qtdAlunos) {
  const response = await asDocente(request(app).post('/api/reservations'))
    .send(payload(start, end, qtdAlunos))
    .expect(201);
  reservationIds.push(response.body.data.id);
  return response.body.data.id;
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);
  const [coordenador] = await query(
    "SELECT id FROM usuarios WHERE email = 'coordenacao@serlabs.edu.br'",
  );
  const [area] = await query("SELECT id FROM areas WHERE codigo = 'SAUDE'");
  if (!coordenador || !area) throw new Error('Seed de Coordenação ou área de Saúde ausente');
  coordenadorId = coordenador.id;

  const docente = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES (?, ?, 'hash-de-teste', 'DOCENTE')`,
    ['Docente reserva integração', emailDocente],
  );
  docenteId = docente.insertId;

  const laboratorio = await query(
    'INSERT INTO laboratorios (area_id, nome, capacidade) VALUES (?, ?, 40)',
    [area.id, nomeLaboratorio],
  );
  laboratorioId = laboratorio.insertId;
});

afterAll(async () => {
  if (reservationIds.length > 0) {
    const placeholders = reservationIds.map(() => '?').join(', ');
    await query(
      `DELETE FROM notification_outbox WHERE reservation_id IN (${placeholders})`,
      reservationIds,
    );
    await query(`DELETE FROM aprovacoes WHERE reserva_id IN (${placeholders})`, reservationIds);
    await query(`DELETE FROM reservas WHERE id IN (${placeholders})`, reservationIds);
  }
  if (laboratorioId) await query('DELETE FROM laboratorios WHERE id = ?', [laboratorioId]);
  if (docenteId) await query('DELETE FROM usuarios WHERE id = ?', [docenteId]);
  await pool.end();
});

describe('Integração: ciclo de aprovação de reservas no MySQL', () => {
  it('bloqueia o horário enquanto pendente e registra rejeições sem manter blocos ativos', async () => {
    const firstId = await createReservation('08:00', '08:50', 80);
    let rows = await query('SELECT status FROM reservas WHERE id = ?', [firstId]);
    let blocks = await query(
      'SELECT grupo, qtd_alunos, hora_inicio, hora_fim, ativo FROM reserva_blocos WHERE reserva_id = ? ORDER BY grupo',
      [firstId],
    );

    expect(rows[0].status).toBe('PENDENTE');
    const requestedEvents = await query(
      "SELECT event_type, actor_id FROM notification_outbox WHERE reservation_id = ? AND event_type = 'RESERVATION_REQUESTED'",
      [firstId],
    );
    expect(requestedEvents).toEqual([
      expect.objectContaining({ event_type: 'RESERVATION_REQUESTED', actor_id: docenteId }),
    ]);
    expect(blocks).toEqual([
      expect.objectContaining({
        grupo: 1,
        qtd_alunos: 35,
        hora_inicio: '08:00:00',
        hora_fim: '08:50:00',
        ativo: 1,
      }),
      expect.objectContaining({
        grupo: 2,
        qtd_alunos: 35,
        hora_inicio: '08:55:00',
        hora_fim: '09:45:00',
        ativo: 1,
      }),
      expect.objectContaining({
        grupo: 3,
        qtd_alunos: 10,
        hora_inicio: '09:50:00',
        hora_fim: '10:40:00',
        ativo: 1,
      }),
    ]);

    await asCoordenador(request(app).patch(`/api/reservations/${firstId}/approve`)).expect(200);
    rows = await query('SELECT status FROM reservas WHERE id = ?', [firstId]);
    blocks = await query('SELECT ativo FROM reserva_blocos WHERE reserva_id = ?', [firstId]);
    expect(rows[0].status).toBe('APROVADA');
    expect(blocks.map((block) => block.ativo)).toEqual([1, 1, 1]);
    const approvedEvents = await query(
      "SELECT event_type, actor_id FROM notification_outbox WHERE reservation_id = ? AND event_type = 'RESERVATION_APPROVED'",
      [firstId],
    );
    expect(approvedEvents).toEqual([
      expect.objectContaining({ event_type: 'RESERVATION_APPROVED', actor_id: coordenadorId }),
    ]);

    await asDocente(request(app).post('/api/reservations'))
      .send(payload('08:50', '09:40'))
      .expect(409);

    const rejectedId = await createReservation('13:00', '13:50');
    const semJustificativa = await asCoordenador(
      request(app).patch(`/api/reservations/${rejectedId}/reject`),
    ).expect(400);
    expect(semJustificativa.body).toEqual({
      error: 'justificativa é obrigatória para rejeitar uma reserva',
    });

    const pendingRows = await query('SELECT status FROM reservas WHERE id = ?', [rejectedId]);
    const pendingBlocks = await query('SELECT ativo FROM reserva_blocos WHERE reserva_id = ?', [
      rejectedId,
    ]);
    const pendingDecisions = await query('SELECT id FROM aprovacoes WHERE reserva_id = ?', [
      rejectedId,
    ]);
    expect(pendingRows[0].status).toBe('PENDENTE');
    expect(pendingBlocks.every((block) => block.ativo === 1)).toBe(true);
    expect(pendingDecisions).toHaveLength(0);

    await asCoordenador(request(app).patch(`/api/reservations/${rejectedId}/reject`))
      .send({ justificativa: 'Solicitação rejeitada no teste' })
      .expect(200);

    rows = await query('SELECT status FROM reservas WHERE id = ?', [rejectedId]);
    blocks = await query('SELECT ativo FROM reserva_blocos WHERE reserva_id = ?', [rejectedId]);
    const decisions = await query(
      'SELECT avaliador_id, decisao, justificativa FROM aprovacoes WHERE reserva_id = ?',
      [rejectedId],
    );
    expect(rows[0].status).toBe('REJEITADA');
    expect(blocks.map((block) => block.ativo)).toEqual([0, 0]);
    expect(decisions[0]).toMatchObject({
      avaliador_id: coordenadorId,
      decisao: 'REJEITADA',
      justificativa: 'Solicitação rejeitada no teste',
    });
    const rejectedEvents = await query(
      "SELECT event_type, actor_id FROM notification_outbox WHERE reservation_id = ? AND event_type = 'RESERVATION_REJECTED'",
      [rejectedId],
    );
    expect(rejectedEvents).toEqual([
      expect.objectContaining({ event_type: 'RESERVATION_REJECTED', actor_id: coordenadorId }),
    ]);
  });

  it('registra o cancelamento na mesma transação da reserva', async () => {
    const reservationId = await createReservation('15:00', '15:50');
    await asDocente(request(app).patch(`/api/reservations/${reservationId}/cancel`)).expect(200);

    const rows = await query(
      "SELECT event_type, actor_id FROM notification_outbox WHERE reservation_id = ? AND event_type = 'RESERVATION_CANCELLED'",
      [reservationId],
    );
    expect(rows).toEqual([
      expect.objectContaining({ event_type: 'RESERVATION_CANCELLED', actor_id: docenteId }),
    ]);
  });

  it('reúne os dados do email da reserva: docente, laboratório, blocos e justificativa', async () => {
    const id = await createReservation('15:00', '15:50', 36);
    await asCoordenador(request(app).patch(`/api/reservations/${id}/reject`))
      .send({ justificativa: 'Laboratório em manutenção' })
      .expect(200);

    await expect(findNotificationDataById(id)).resolves.toEqual({
      id,
      status: 'REJEITADA',
      docente_id: docenteId,
      curso: 'Enfermagem',
      disciplina: 'Anatomia',
      docente_nome: 'Docente reserva integração',
      docente_email: emailDocente,
      laboratorio_nome: nomeLaboratorio,
      laboratorio_localizacao: null,
      justificativa: 'Laboratório em manutenção',
      blocos: [
        { data: futureDate(), hora_inicio: '15:00', hora_fim: '15:50', grupo: 1 },
        { data: futureDate(), hora_inicio: '15:55', hora_fim: '16:45', grupo: 2 },
      ],
    });
    await expect(findNotificationDataById(4_000_000_000)).resolves.toBeNull();
  });

  it('aceita Saúde com blocos de 50 min colados, recusa fora do bloco e mostra o status na disponibilidade', async () => {
    const id = await createReservation('18:30', '20:10', 20);

    const foraDoBloco = await asDocente(request(app).post('/api/reservations'))
      .send(payload('20:30', '21:30', 20))
      .expect(400);
    expect(foraDoBloco.body.error).toMatch(/múltipla de 50 minutos/);

    const disponibilidade = await asDocente(
      request(app)
        .get(`/api/laboratorios/${laboratorioId}/disponibilidade`)
        .query({ data: futureDate() }),
    ).expect(200);

    expect(disponibilidade.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          reserva_id: id,
          hora_inicio: '18:30',
          hora_fim: '20:10',
          status: 'PENDENTE',
          codigo: expect.stringMatching(/^SAU-\d{4}-\d{5}$/),
        }),
      ]),
    );
  });

  it('aplica o buffer técnico no conflito e lista o bloco em /mine', async () => {
    const firstId = await createReservation('11:00', '11:50', 25);

    await asDocente(request(app).post('/api/reservations'))
      .send(payload('11:54', '12:44'))
      .expect(409);

    const secondId = await createReservation('11:55', '12:45', 25);
    const response = await asDocente(
      request(app).get('/api/reservations/mine').query({ periodo: 'proximas' }),
    ).expect(200);

    expect(response.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: firstId,
          laboratorio_id: laboratorioId,
          status: 'PENDENTE',
        }),
        expect.objectContaining({
          id: secondId,
          laboratorio_id: laboratorioId,
          status: 'PENDENTE',
        }),
      ]),
    );
  });

  it('os avisos da reserva saem da fila ao serem processados, uma única vez', async () => {
    const id = await createReservation('16:50', '17:40', 20);
    await asCoordenador(request(app).patch(`/api/reservations/${id}/approve`)).expect(200);
    const fila = () =>
      query(
        'SELECT event_type, status, attempts, sent_at FROM notification_outbox WHERE reservation_id = ? ORDER BY id',
        [id],
      );

    expect(await fila()).toEqual([
      expect.objectContaining({ event_type: 'RESERVATION_REQUESTED', status: 'PENDING' }),
      expect.objectContaining({ event_type: 'RESERVATION_APPROVED', status: 'PENDING' }),
    ]);

    // Nos testes o SMTP fica desligado: o email é montado, mas não sai da máquina.
    await expect(processarNotificacoes({ reservaId: id })).resolves.toEqual({
      enviados: 2,
      falhas: 0,
    });

    const processados = await fila();
    expect(processados.map((evento) => evento.status)).toEqual(['SENT', 'SENT']);
    expect(processados.map((evento) => evento.attempts)).toEqual([1, 1]);
    expect(processados.every((evento) => evento.sent_at !== null)).toBe(true);

    await expect(processarNotificacoes({ reservaId: id })).resolves.toEqual({
      enviados: 0,
      falhas: 0,
    });
  });
});
