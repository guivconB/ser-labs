import { jest } from '@jest/globals';

const connection = {
  beginTransaction: jest.fn(),
  execute: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn(),
};
const pool = { getConnection: jest.fn() };

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: pool,
}));

const { query } = await import('../../../src/config/db.js');
const reservationModel = await import('../../../src/models/reservationModel.js');

describe('reservationModel', () => {
  it('permite reservas adjacentes no mesmo dia e cria reserva e blocos atomicamente', async () => {
    const reservation = { id: 8, status: 'PENDENTE' };
    const horarios = [
      {
        data: '2026-12-01',
        hora_inicio: '10:00',
        hora_fim: '12:00',
      },
    ];
    pool.getConnection.mockResolvedValue(connection);
    connection.execute
      .mockResolvedValueOnce([[{ id: 7 }], []])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([{ insertId: 8 }])
      .mockResolvedValueOnce([{}, []])
      .mockResolvedValueOnce([[reservation], []]);

    await expect(
      reservationModel.create({
        docente_id: 3,
        laboratorio_id: 7,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 25,
        horarios,
      }),
    ).resolves.toEqual({ ...reservation, horarios });

    expect(connection.execute.mock.calls[0]).toEqual([
      'SELECT id FROM laboratorios WHERE id = ? FOR UPDATE',
      [7],
    ]);
    expect(connection.execute.mock.calls[1][0]).toMatch(/hora_inicio < \?/);
    expect(connection.execute.mock.calls[1][0]).toMatch(/hora_fim > \?/);
    expect(connection.execute.mock.calls[1][1]).toEqual([
      7,
      '2026-12-01',
      '12:00',
      '10:00',
    ]);
    expect(connection.execute.mock.calls[2][0]).toMatch(/COALESCE\(\?, 'PENDENTE'\)/);
    expect(connection.execute.mock.calls[2][0]).toMatch(/COALESCE\(\?, CURRENT_TIMESTAMP\)/);
    expect(connection.execute.mock.calls[2][1]).toEqual([
      3,
      7,
      null,
      'Enfermagem',
      'Anatomia',
      25,
      null,
      null,
    ]);
    expect(connection.execute.mock.calls[3][0]).toMatch(/INSERT INTO reserva_blocos/);
    expect(connection.execute.mock.calls[3][1]).toEqual([
      8,
      7,
      '2026-12-01',
      '10:00',
      '12:00',
      1,
      null,
    ]);
    expect(connection.execute.mock.calls[4]).toEqual([
      'SELECT * FROM reservas WHERE id = ?',
      [8],
    ]);
    expect(connection.commit).toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalled();
  });

  it('recusa sobreposição de horário no mesmo laboratório e reverte a transação', async () => {
    pool.getConnection.mockResolvedValue(connection);
    connection.execute
      .mockResolvedValueOnce([[{ id: 7 }], []])
      .mockResolvedValueOnce([[{ id: 42 }], []]);

    await expect(
      reservationModel.create({
        docente_id: 3,
        laboratorio_id: 7,
        horarios: [
          {
            data: '2026-12-01',
            hora_inicio: '09:00',
            hora_fim: '11:00',
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'RESERVATION_TIME_CONFLICT',
    });

    expect(connection.execute).toHaveBeenCalledTimes(2);
    expect(connection.rollback).toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalled();
  });

  it('reverte a reserva se a gravação dos blocos falhar', async () => {
    pool.getConnection.mockResolvedValue(connection);
    connection.execute
      .mockResolvedValueOnce([[{ id: 7 }], []])
      .mockResolvedValueOnce([[], []])
      .mockResolvedValueOnce([{ insertId: 8 }, []])
      .mockRejectedValueOnce(new Error('boom'));

    await expect(
      reservationModel.create({
        docente_id: 3,
        laboratorio_id: 7,
        horarios: [{ data: '2026-12-01', hora_inicio: '09:00', hora_fim: '10:00' }],
      }),
    ).rejects.toThrow('boom');

    expect(connection.rollback).toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalled();
  });

  it('lista as reservas ordenadas por id', async () => {
    const reservations = [{ id: 1 }, { id: 2 }];
    query.mockResolvedValue(reservations);

    await expect(reservationModel.findAll()).resolves.toBe(reservations);
    expect(query).toHaveBeenCalledWith('SELECT * FROM reservas ORDER BY id');
  });

  it('busca uma reserva pelo id e devolve null quando não existe', async () => {
    query.mockResolvedValueOnce([{ id: 8 }]).mockResolvedValueOnce([]);

    await expect(reservationModel.findById(8)).resolves.toEqual({ id: 8 });
    await expect(reservationModel.findById(99)).resolves.toBeNull();
    expect(query).toHaveBeenNthCalledWith(1, 'SELECT * FROM reservas WHERE id = ?', [8]);
    expect(query).toHaveBeenNthCalledWith(2, 'SELECT * FROM reservas WHERE id = ?', [99]);
  });

  it.each([
    [1, true],
    [0, false],
  ])('devolve %s quando a exclusão afeta %i linha(s)', async (affectedRows, expected) => {
    query.mockResolvedValue({ affectedRows });

    await expect(reservationModel.deleteById(8)).resolves.toBe(expected);
    expect(query).toHaveBeenCalledWith('DELETE FROM reservas WHERE id = ?', [8]);
  });
});
