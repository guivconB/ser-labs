const MAX_BATCH_SIZE = 500;
const MAX_LEASE_SECONDS = 86_400;

function normalizePositiveInteger(value, name, max) {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new TypeError(`${name} deve ser um inteiro entre 1 e ${max}`);
  }

  return value;
}

function normalizeError(error) {
  const message = error instanceof Error ? error.message : String(error ?? 'Falha desconhecida');
  return message.replace(/[\r\n\t]+/g, ' ').slice(0, 2_000);
}

function availablePredicate() {
  return `
    (
      status = 'PENDING'
      AND available_at <= CURRENT_TIMESTAMP(3)
    )
    OR (
      status = 'PROCESSING'
      AND processing_started_at <= DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL ? SECOND)
    )
  `;
}

function availableWhere(reservationId) {
  if (reservationId === undefined) {
    return { sql: `(${availablePredicate()})`, params: [] };
  }

  normalizePositiveInteger(reservationId, 'reservationId', 4_294_967_295);
  return { sql: `(${availablePredicate()}) AND reservation_id = ?`, params: [reservationId] };
}

export async function insert(connection, event) {
  const { event_type, reservation_id, actor_id = null, idempotency_key, payload = {} } = event;

  const [result] = await connection.execute(
    `
      INSERT INTO notification_outbox
        (event_type, reservation_id, actor_id, idempotency_key, payload)
      VALUES (?, ?, ?, ?, ?)
    `,
    [event_type, reservation_id, actor_id, idempotency_key, JSON.stringify(payload)],
  );

  return result.insertId;
}

export async function findAvailable(
  connection,
  { limit = 100, leaseSeconds = 300, reservationId } = {},
) {
  normalizePositiveInteger(limit, 'limit', MAX_BATCH_SIZE);
  normalizePositiveInteger(leaseSeconds, 'leaseSeconds', MAX_LEASE_SECONDS);
  const where = availableWhere(reservationId);

  const [rows] = await connection.execute(
    `
      SELECT *
      FROM notification_outbox
      WHERE ${where.sql}
      ORDER BY available_at, id
      LIMIT ?
    `,
    [leaseSeconds, ...where.params, limit],
  );

  return rows;
}

/**
 * Must run inside a transaction. MySQL 8's SKIP LOCKED lets concurrent workers
 * claim different rows without waiting for rows locked by another worker.
 */
export async function reserveAvailable(
  connection,
  { limit = 10, leaseSeconds = 300, reservationId } = {},
) {
  normalizePositiveInteger(limit, 'limit', MAX_BATCH_SIZE);
  normalizePositiveInteger(leaseSeconds, 'leaseSeconds', MAX_LEASE_SECONDS);
  const where = availableWhere(reservationId);

  const [candidates] = await connection.execute(
    `
      SELECT id
      FROM notification_outbox
      WHERE ${where.sql}
      ORDER BY available_at, id
      LIMIT ?
      FOR UPDATE SKIP LOCKED
    `,
    [leaseSeconds, ...where.params, limit],
  );

  if (candidates.length === 0) return [];

  const ids = candidates.map(({ id }) => id);
  const placeholders = ids.map(() => '?').join(', ');

  await connection.execute(
    `
      UPDATE notification_outbox
      SET status = 'PROCESSING',
          attempts = attempts + 1,
          processing_started_at = CURRENT_TIMESTAMP(3)
      WHERE id IN (${placeholders})
    `,
    ids,
  );

  const [rows] = await connection.execute(
    `
      SELECT *
      FROM notification_outbox
      WHERE id IN (${placeholders})
      ORDER BY available_at, id
    `,
    ids,
  );

  return rows;
}

export async function markSent(connection, id, processingStartedAt) {
  const [result] = await connection.execute(
    `
      UPDATE notification_outbox
      SET status = 'SENT',
          processing_started_at = NULL,
          sent_at = CURRENT_TIMESTAMP(3),
          last_error = NULL
      WHERE id = ? AND status = 'PROCESSING' AND processing_started_at = ?
    `,
    [id, processingStartedAt],
  );

  return result.affectedRows === 1;
}

export async function recordFailure(connection, id, error, delaySeconds, processingStartedAt) {
  if (!Number.isSafeInteger(delaySeconds) || delaySeconds < 0 || delaySeconds > MAX_LEASE_SECONDS) {
    throw new TypeError(`delaySeconds deve ser um inteiro entre 0 e ${MAX_LEASE_SECONDS}`);
  }

  const [result] = await connection.execute(
    `
      UPDATE notification_outbox
      SET status = 'PENDING',
          processing_started_at = NULL,
          available_at = DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL ? SECOND),
          last_error = ?
      WHERE id = ? AND status = 'PROCESSING' AND processing_started_at = ?
    `,
    [delaySeconds, normalizeError(error), id, processingStartedAt],
  );

  return result.affectedRows === 1;
}
