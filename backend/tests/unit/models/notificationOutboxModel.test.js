import { jest } from '@jest/globals';
import * as outboxModel from '../../../src/models/notificationOutboxModel.js';

const connection = { execute: jest.fn() };

describe('notificationOutboxModel', () => {
  it('insere um evento e serializa o payload JSON', async () => {
    connection.execute.mockResolvedValueOnce([{ insertId: 42 }, []]);

    await expect(
      outboxModel.insert(connection, {
        event_type: 'RESERVATION_REQUESTED',
        reservation_id: 17,
        actor_id: 8,
        idempotency_key: 'reservation:17:requested',
        payload: { source: 'reservation-service' },
      }),
    ).resolves.toBe(42);

    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO notification_outbox'),
      [
        'RESERVATION_REQUESTED',
        17,
        8,
        'reservation:17:requested',
        '{"source":"reservation-service"}',
      ],
    );
  });

  it('busca eventos pendentes e processamentos cujo lease venceu', async () => {
    const events = [{ id: 1, status: 'PENDING' }];
    connection.execute.mockResolvedValueOnce([events, []]);

    await expect(
      outboxModel.findAvailable(connection, { limit: 5, leaseSeconds: 60 }),
    ).resolves.toBe(events);

    expect(connection.execute.mock.calls[0][0]).toContain("status = 'PENDING'");
    expect(connection.execute.mock.calls[0][0]).toContain("status = 'PROCESSING'");
    expect(connection.execute.mock.calls[0][1]).toEqual([60, 5]);
  });

  it('limita a busca e a reivindicação à reserva solicitada quando informada', async () => {
    connection.execute.mockResolvedValueOnce([[], []]);

    await outboxModel.findAvailable(connection, {
      limit: 3,
      leaseSeconds: 45,
      reservationId: 29,
    });

    expect(connection.execute.mock.calls[0][0]).toContain('AND reservation_id = ?');
    expect(connection.execute.mock.calls[0][1]).toEqual([45, 29, 3]);

    connection.execute
      .mockResolvedValueOnce([[{ id: 31 }], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([[{ id: 31, reservation_id: 29 }], []]);

    await outboxModel.reserveAvailable(connection, {
      limit: 2,
      leaseSeconds: 45,
      reservationId: 29,
    });

    expect(connection.execute.mock.calls[1][0]).toContain('AND reservation_id = ?');
    expect(connection.execute.mock.calls[1][1]).toEqual([45, 29, 2]);
  });

  it('reivindica linhas com SKIP LOCKED e incrementa tentativas', async () => {
    const events = [{ id: 7, status: 'PROCESSING', attempts: 2 }];
    connection.execute
      .mockResolvedValueOnce([[{ id: 7 }], []])
      .mockResolvedValueOnce([{ affectedRows: 1 }, []])
      .mockResolvedValueOnce([events, []]);

    await expect(
      outboxModel.reserveAvailable(connection, { limit: 1, leaseSeconds: 120 }),
    ).resolves.toBe(events);

    expect(connection.execute.mock.calls[0][0]).toContain('FOR UPDATE SKIP LOCKED');
    expect(connection.execute.mock.calls[0][1]).toEqual([120, 1]);
    expect(connection.execute.mock.calls[1][0]).toContain("status = 'PROCESSING'");
    expect(connection.execute.mock.calls[1][0]).toContain('attempts = attempts + 1');
    expect(connection.execute.mock.calls[1][1]).toEqual([7]);
    expect(connection.execute.mock.calls[2][1]).toEqual([7]);
  });

  it('não faz atualização quando não há eventos disponíveis', async () => {
    connection.execute.mockResolvedValueOnce([[], []]);

    await expect(outboxModel.reserveAvailable(connection)).resolves.toEqual([]);
    expect(connection.execute).toHaveBeenCalledTimes(1);
  });

  it('marca como enviado somente um evento reservado', async () => {
    connection.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);
    const processingStartedAt = new Date('2026-11-11T10:00:00.000Z');

    await expect(outboxModel.markSent(connection, 7, processingStartedAt)).resolves.toBe(true);
    expect(connection.execute.mock.calls[0][0]).toContain("status = 'SENT'");
    expect(connection.execute.mock.calls[0][0]).toContain("status = 'PROCESSING'");
    expect(connection.execute.mock.calls[0][1]).toEqual([7, processingStartedAt]);
  });

  it('registra falha sanitizada e agenda a retentativa', async () => {
    connection.execute.mockResolvedValueOnce([{ affectedRows: 1 }, []]);
    const processingStartedAt = new Date('2026-11-11T10:00:00.000Z');

    await expect(
      outboxModel.recordFailure(
        connection,
        7,
        new Error('Falha SMTP\n temporária'),
        90,
        processingStartedAt,
      ),
    ).resolves.toBe(true);

    expect(connection.execute.mock.calls[0][0]).toContain("status = 'PENDING'");
    expect(connection.execute.mock.calls[0][0]).toContain('DATE_ADD');
    expect(connection.execute.mock.calls[0][1]).toEqual([
      90,
      'Falha SMTP  temporária',
      7,
      processingStartedAt,
    ]);
  });

  it('valida limites de lote, lease e atraso de retentativa', async () => {
    await expect(outboxModel.findAvailable(connection, { limit: 0 })).rejects.toThrow(
      'limit deve ser um inteiro entre 1 e 500',
    );
    await expect(outboxModel.reserveAvailable(connection, { leaseSeconds: 0 })).rejects.toThrow(
      'leaseSeconds deve ser um inteiro entre 1 e 86400',
    );
    await expect(outboxModel.recordFailure(connection, 7, 'erro', -1)).rejects.toThrow(
      'delaySeconds deve ser um inteiro entre 0 e 86400',
    );
    await expect(outboxModel.findAvailable(connection, { reservationId: 0 })).rejects.toThrow(
      'reservationId deve ser um inteiro entre 1 e 4294967295',
    );
  });
});
