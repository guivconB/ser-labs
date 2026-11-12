import { randomUUID } from 'node:crypto';
import pool, { query, withTransaction } from '../../src/config/db.js';
import * as outboxModel from '../../src/models/notificationOutboxModel.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

const runId = `${Date.now()}-${process.pid}-${randomUUID().slice(0, 8)}`;
const idempotencyPrefix = `int-outbox:${runId}`;
const docenteEmail = `outbox_${runId}@teste-integracao.serlabs`;
const laboratorioNome = `Lab Outbox ${runId}`;

let docenteId;
let laboratorioId;
let reservaId;

function event({
  eventType = 'RESERVATION_REQUESTED',
  idempotencySuffix = eventType.toLowerCase(),
  reservationId = reservaId,
  actorId = docenteId,
  payload = { source: 'integration-test' },
} = {}) {
  return {
    event_type: eventType,
    reservation_id: reservationId,
    actor_id: actorId,
    idempotency_key: `${idempotencyPrefix}:${idempotencySuffix}`,
    payload,
  };
}

async function insertEvent(eventData) {
  return withTransaction((connection) => outboxModel.insert(connection, eventData));
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);

  const [area] = await query("SELECT id FROM areas WHERE codigo = 'SAUDE'");
  if (!area) throw new Error('Seed da área de Saúde ausente');

  const docente = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES (?, ?, 'hash-de-teste', 'DOCENTE')`,
    ['Docente Outbox integração', docenteEmail],
  );
  docenteId = docente.insertId;

  const laboratorio = await query(
    'INSERT INTO laboratorios (area_id, nome, capacidade) VALUES (?, ?, 40)',
    [area.id, laboratorioNome],
  );
  laboratorioId = laboratorio.insertId;

  const reserva = await query(
    `INSERT INTO reservas (docente_id, laboratorio_id, curso, qtd_alunos)
     VALUES (?, ?, 'Enfermagem', 1)`,
    [docenteId, laboratorioId],
  );
  reservaId = reserva.insertId;
});

afterEach(async () => {
  await query('DELETE FROM notification_outbox WHERE idempotency_key LIKE ?', [
    `${idempotencyPrefix}:%`,
  ]);
});

afterAll(async () => {
  if (reservaId) await query('DELETE FROM reservas WHERE id = ?', [reservaId]);
  if (laboratorioId) await query('DELETE FROM laboratorios WHERE id = ?', [laboratorioId]);
  if (docenteId) await query('DELETE FROM usuarios WHERE id = ?', [docenteId]);
  await pool.end();
});

describe('Integração: notification outbox no MySQL', () => {
  it('insere eventos e rejeita chave de idempotência duplicada', async () => {
    const record = event({ idempotencySuffix: 'duplicate' });
    const id = await insertEvent(record);

    await expect(insertEvent(record)).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' });

    const rows = await query(
      'SELECT id, event_type, reservation_id, actor_id, payload FROM notification_outbox WHERE id = ?',
      [id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id,
      event_type: record.event_type,
      reservation_id: reservaId,
      actor_id: docenteId,
    });
  });

  it('reverte a reserva e o evento juntos quando a transação falha', async () => {
    const key = `${idempotencyPrefix}:rollback`;
    let rolledBackReservationId;

    await expect(
      withTransaction(async (connection) => {
        const [result] = await connection.execute(
          `INSERT INTO reservas (docente_id, laboratorio_id, curso, qtd_alunos)
           VALUES (?, ?, 'Curso rollback', 1)`,
          [docenteId, laboratorioId],
        );
        rolledBackReservationId = result.insertId;

        await outboxModel.insert(
          connection,
          event({
            idempotencySuffix: key.slice(idempotencyPrefix.length + 1),
            reservationId: rolledBackReservationId,
          }),
        );
        throw new Error('rollback de teste');
      }),
    ).rejects.toThrow('rollback de teste');

    const reservations = await query('SELECT id FROM reservas WHERE id = ?', [
      rolledBackReservationId,
    ]);
    const events = await query('SELECT id FROM notification_outbox WHERE idempotency_key = ?', [
      key,
    ]);
    expect(reservations).toHaveLength(0);
    expect(events).toHaveLength(0);
  });

  it('busca eventos disponíveis, reivindica-os e marca o envio', async () => {
    const id = await insertEvent(event({ idempotencySuffix: 'sent' }));

    const available = await withTransaction((connection) =>
      outboxModel.findAvailable(connection, { limit: 5, reservationId: reservaId }),
    );
    expect(available.map(({ id: availableId }) => availableId)).toContain(id);

    const claimed = await withTransaction((connection) =>
      outboxModel.reserveAvailable(connection, { limit: 1, reservationId: reservaId }),
    );
    expect(claimed.map(({ id: claimedId }) => claimedId)).toContain(id);
    expect(claimed.find(({ id: claimedId }) => claimedId === id).attempts).toBe(1);

    const claimedEvent = claimed.find(({ id: claimedId }) => claimedId === id);
    const marked = await withTransaction((connection) =>
      outboxModel.markSent(connection, id, claimedEvent.processing_started_at),
    );
    expect(marked).toBe(true);

    const rows = await query(
      'SELECT status, attempts, sent_at, processing_started_at FROM notification_outbox WHERE id = ?',
      [id],
    );
    expect(rows[0].status).toBe('SENT');
    expect(rows[0].attempts).toBe(1);
    expect(rows[0].sent_at).not.toBeNull();
    expect(rows[0].processing_started_at).toBeNull();
  });

  it('registra falhas, agenda retentativa e reivindica novamente o evento', async () => {
    const id = await insertEvent(event({ idempotencySuffix: 'retry' }));
    const claimed = await withTransaction((connection) =>
      outboxModel.reserveAvailable(connection, { limit: 1, reservationId: reservaId }),
    );
    const claimedEvent = claimed.find(({ id: claimedId }) => claimedId === id);

    const recorded = await withTransaction((connection) =>
      outboxModel.recordFailure(
        connection,
        id,
        new Error('falha transitória'),
        60,
        claimedEvent.processing_started_at,
      ),
    );
    expect(recorded).toBe(true);

    const failedRows = await query(
      `SELECT status, attempts, last_error,
              available_at > CURRENT_TIMESTAMP(3) AS retry_is_scheduled
       FROM notification_outbox WHERE id = ?`,
      [id],
    );
    expect(failedRows[0]).toMatchObject({
      status: 'PENDING',
      attempts: 1,
      last_error: 'falha transitória',
      retry_is_scheduled: 1,
    });

    await query('UPDATE notification_outbox SET available_at = CURRENT_TIMESTAMP(3) WHERE id = ?', [
      id,
    ]);
    const retried = await withTransaction((connection) =>
      outboxModel.reserveAvailable(connection, { limit: 1, reservationId: reservaId }),
    );
    expect(retried.find(({ id: retriedId }) => retriedId === id).attempts).toBe(2);
  });

  it('dois workers nunca reservam o mesmo evento nem esperam um pelo outro (SKIP LOCKED)', async () => {
    const firstId = await insertEvent(event({ idempotencySuffix: 'worker-a' }));
    const secondId = await insertEvent(event({ idempotencySuffix: 'worker-b' }));
    const firstConnection = await pool.getConnection();
    const secondConnection = await pool.getConnection();
    let firstTransaction = false;
    let secondTransaction = false;

    try {
      await firstConnection.beginTransaction();
      firstTransaction = true;
      const firstBatch = await outboxModel.reserveAvailable(firstConnection, {
        limit: 1,
        reservationId: reservaId,
      });

      await secondConnection.beginTransaction();
      secondTransaction = true;
      const secondBatch = await outboxModel.reserveAvailable(secondConnection, {
        limit: 1,
        reservationId: reservaId,
      });

      // O segundo worker responde na hora, sem esperar o primeiro, e nunca recebe o evento
      // que o primeiro reivindicou. Enquanto o primeiro não confirma, o MySQL pode manter
      // bloqueadas mais linhas do que o LIMIT devolve, então o segundo pode sair sem nenhuma.
      expect(firstBatch).toHaveLength(1);
      expect([firstId, secondId]).toContain(firstBatch[0].id);
      const secondIds = secondBatch.map(({ id }) => id);
      expect(secondIds).not.toContain(firstBatch[0].id);
      expect(secondIds.every((id) => [firstId, secondId].includes(id))).toBe(true);

      await secondConnection.commit();
      secondTransaction = false;
      await firstConnection.commit();
      firstTransaction = false;

      // Depois da confirmação, o evento que sobrou é reivindicado normalmente.
      const remainingId = firstBatch[0].id === firstId ? secondId : firstId;
      const laterBatch = await withTransaction((connection) =>
        outboxModel.reserveAvailable(connection, { limit: 5, reservationId: reservaId }),
      );
      const claimedIds = [...secondIds, ...laterBatch.map(({ id }) => id)];
      expect(claimedIds.filter((id) => id === remainingId)).toHaveLength(1);
      expect(claimedIds).not.toContain(firstBatch[0].id);
    } finally {
      if (secondTransaction) await secondConnection.rollback();
      if (firstTransaction) await firstConnection.rollback();
      secondConnection.release();
      firstConnection.release();
    }
  });
});
