import { jest } from '@jest/globals';
import { createRes } from '../../helpers/factories.js';

jest.unstable_mockModule('../../../src/services/reservationServices.js', () => ({
  createReservation: jest.fn(),
  getReservations: jest.fn(),
  getMine: jest.fn(),
  getPapFile: jest.fn(),
  getReservationById: jest.fn(),
  approveReservation: jest.fn(),
  rejectReservation: jest.fn(),
  cancelReservation: jest.fn(),
}));

const reservationService = await import('../../../src/services/reservationServices.js');
const controller = await import('../../../src/controllers/reservationController.js');

const user = { id: 3, perfil: 'DOCENTE' };
const body = {
  laboratorio_id: 7,
  curso: 'TI',
  qtd_alunos: 10,
  horarios: [{ data: '2026-12-01', hora_inicio: '10:00', hora_fim: '10:50' }],
};

describe('reservationController', () => {
  it('valida JSON multipart e IDs antes de chamar o service', async () => {
    const invalidPap = createRes();
    await controller.createReservation(
      { body: { ...body, pap: '{' }, user },
      invalidPap,
      jest.fn(),
    );
    expect(invalidPap.status).toHaveBeenCalledWith(400);

    const invalidHorarios = createRes();
    await controller.createReservation(
      { body: { ...body, horarios: '[' }, user },
      invalidHorarios,
      jest.fn(),
    );
    expect(invalidHorarios.status).toHaveBeenCalledWith(400);

    const invalidLab = createRes();
    await controller.createReservation(
      { body: { ...body, laboratorio_id: 0 }, user },
      invalidLab,
      jest.fn(),
    );
    expect(invalidLab.status).toHaveBeenCalledWith(400);
  });

  it('cria reserva, trata filtro de listagem e lista mine', async () => {
    reservationService.createReservation.mockResolvedValue({ id: 8 });
    const created = createRes();
    await controller.createReservation({ body, user }, created, jest.fn());
    expect(created.status).toHaveBeenCalledWith(201);

    reservationService.getReservations.mockResolvedValue([]);
    const listed = createRes();
    await controller.listReservations(
      { user: { perfil: 'TECNICO', area_id: 2 }, query: { status: 'PENDENTE' } },
      listed,
    );
    expect(listed.status).toHaveBeenCalledWith(200);
    expect(reservationService.getReservations).toHaveBeenCalledWith(
      expect.objectContaining({ area_id: 2 }),
    );

    reservationService.getMine.mockResolvedValue([]);
    const mine = createRes();
    await controller.listMine({ user, query: { periodo: 'historico' } }, mine, jest.fn());
    expect(mine.status).toHaveBeenCalledWith(200);
  });

  it('baixa PAP e aplica validações de autorização', async () => {
    const next = jest.fn();
    const invalid = createRes();
    await controller.downloadPap({ params: { id: '0' }, user }, invalid);
    expect(invalid.status).toHaveBeenCalledWith(400);

    const noArea = createRes();
    await controller.downloadPap(
      { params: { id: '8' }, user: { id: 4, perfil: 'TECNICO' } },
      noArea,
    );
    expect(noArea.status).toHaveBeenCalledWith(403);

    reservationService.getPapFile.mockResolvedValue({
      conteudo: Buffer.from('file'),
      mime_type: 'application/pdf',
      nome_arquivo: null,
      docente_id: 3,
      area_id: 1,
    });
    const response = createRes();
    response.type = jest.fn();
    response.send = jest.fn();
    response.attachment = jest.fn();
    await controller.downloadPap({ params: { id: '8' }, user }, response);
    expect(response.send).toHaveBeenCalled();
    expect(response.attachment).not.toHaveBeenCalled();

    reservationService.getPapFile.mockResolvedValue(null);
    const missing = createRes();
    await controller.downloadPap({ params: { id: '8' }, user }, missing);
    expect(missing.status).toHaveBeenCalledWith(404);
    expect(next).not.toHaveBeenCalled();
  });

  it('mapeia erros de regra e encaminha falhas inesperadas', async () => {
    const next = jest.fn();
    const forbidden = Object.assign(new Error('sem acesso'), {
      code: 'RESERVATION_FORBIDDEN',
    });
    reservationService.getMine.mockRejectedValueOnce(forbidden);
    const forbiddenRes = createRes();
    await controller.listMine({ user, query: {} }, forbiddenRes, next);
    expect(forbiddenRes.status).toHaveBeenCalledWith(403);

    reservationService.getMine.mockRejectedValueOnce(new Error('boom'));
    const errorRes = createRes();
    await controller.listMine({ user, query: {} }, errorRes, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: 'boom' }));
  });

  describe('rejectReservation', () => {
    beforeEach(() => {
      reservationService.rejectReservation.mockReset();
    });

    it.each([
      ['ausente', {}],
      ['null', { justificativa: null }],
      ['string vazia', { justificativa: '' }],
      ['só espaços', { justificativa: '   ' }],
    ])(
      'responde 400 quando justificativa é %s e não chama o service',
      async (_cenario, requestBody) => {
        const res = createRes();
        await controller.rejectReservation(
          { params: { id: '8' }, body: requestBody, user },
          res,
          jest.fn(),
        );

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
          error: 'justificativa é obrigatória para rejeitar uma reserva',
        });
        expect(reservationService.rejectReservation).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['número', { justificativa: 123 }],
      ['mais de 2000 caracteres', { justificativa: 'a'.repeat(2001) }],
    ])(
      'responde 400 quando justificativa é %s e não chama o service',
      async (_cenario, requestBody) => {
        const res = createRes();
        await controller.rejectReservation(
          { params: { id: '8' }, body: requestBody, user },
          res,
          jest.fn(),
        );

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
          error: 'justificativa deve ser um texto de até 2000 caracteres',
        });
        expect(reservationService.rejectReservation).not.toHaveBeenCalled();
      },
    );

    it('faz trim de justificativa válida com espaços nas pontas e envia ao service', async () => {
      reservationService.rejectReservation.mockResolvedValue(true);
      const res = createRes();
      await controller.rejectReservation(
        { params: { id: '8' }, body: { justificativa: '  motivo com espaços  ' }, user },
        res,
        jest.fn(),
      );

      expect(reservationService.rejectReservation).toHaveBeenCalledWith(
        8,
        user,
        'motivo com espaços',
        1,
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ message: 'Reserva rejeitada com sucesso' });
    });
  });
});
