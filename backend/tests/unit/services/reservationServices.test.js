import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

jest.unstable_mockModule('../../../src/models/reservationModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  deleteById: jest.fn(),
}));

const reservationModel = await import('../../../src/models/reservationModel.js');
const reservationService = await import('../../../src/services/reservationServices.js');

function localDateTime(date) {
  return {
    data: date.toFormat('yyyy-MM-dd'),
    time: date.toFormat('HH:mm:ss'),
  };
}

function createBlock(now, offsetMilliseconds) {
  const start = DateTime.fromJSDate(now).plus({ milliseconds: offsetMilliseconds });
  const end = start.plus({ hours: 1 });
  const startDateTime = localDateTime(start);
  const endDateTime = localDateTime(end);

  return {
    data: startDateTime.data,
    hora_inicio: startDateTime.time,
    hora_fim: endDateTime.time,
  };
}

describe('reservationServices', () => {
  describe('validateReservationTimes', () => {
    const now = new Date(2026, 0, 1, 10, 0, 0);

    it('permite horário exatamente 72 horas à frente', () => {
      expect(() =>
        reservationService.validateReservationTimes(
          [createBlock(now, 72 * 60 * 60 * 1000)],
          now,
        ),
      ).not.toThrow();
    });

    it('rejeita horário com menos de 72 horas de antecedência', () => {
      expect(() =>
        reservationService.validateReservationTimes(
          [createBlock(now, 72 * 60 * 60 * 1000 - 1000)],
          now,
        ),
      ).toThrow('pelo menos 72 horas');
    });

    it.each([
      ['lista ausente', undefined],
      ['lista vazia', []],
      [
        'data inválida',
        [{ data: '2026-02-30', hora_inicio: '10:00', hora_fim: '11:00' }],
      ],
      [
        'hora final anterior ao início',
        [{ data: '2026-01-05', hora_inicio: '11:00', hora_fim: '10:00' }],
      ],
    ])('rejeita %s', (_scenario, horarios) => {
      expect(() => reservationService.validateReservationTimes(horarios, now)).toThrow();
    });
  });

  it('valida os horários antes de persistir e envia ao model', async () => {
    const now = new Date();
    const horarios = [createBlock(now, 96 * 60 * 60 * 1000)];
    reservationModel.create.mockResolvedValue({ id: 8, horarios });
    const data = {
      docente_id: 3,
      laboratorio_id: 7,
      curso: 'Enfermagem',
      disciplina: 'Anatomia',
      qtd_alunos: 25,
      horarios,
    };

    await expect(reservationService.createReservation(data)).resolves.toEqual({
      id: 8,
      horarios,
    });
    expect(reservationModel.create).toHaveBeenCalledWith(data);
  });

  it('não persiste reserva quando um dos horários está antes das 72 horas', async () => {
    const now = new Date();

    await expect(
      reservationService.createReservation({
        docente_id: 3,
        laboratorio_id: 7,
        horarios: [
          createBlock(now, 96 * 60 * 60 * 1000),
          createBlock(now, 71 * 60 * 60 * 1000),
        ],
      }),
    ).rejects.toThrow('pelo menos 72 horas');

    expect(reservationModel.create).not.toHaveBeenCalled();
  });
});
