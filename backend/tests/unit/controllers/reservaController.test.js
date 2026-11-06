import { jest } from '@jest/globals';
import { createRes } from '../../helpers/factories.js';

jest.unstable_mockModule('../../../src/services/reservaServices.js', () => ({
  validateReservation: jest.fn(),
  createReservation: jest.fn(),
  getTeacherReservations: jest.fn(),
  getPendingReservations: jest.fn(),
  isValidId: jest.fn(),
  decideReservation: jest.fn(),
  getLiveStatus: jest.fn(),
  getOccupancyReport: jest.fn(),
  getOccurrences: jest.fn(),
}));

const service = await import('../../../src/services/reservaServices.js');
const controller = await import('../../../src/controllers/reservaController.js');

function request(overrides = {}) {
  return {
    body: {},
    query: {},
    params: { id: '9' },
    user: { id: 7 },
    ...overrides,
  };
}

function expectResponse(res, status, body) {
  expect(res.status).toHaveBeenCalledWith(status);
  expect(res.json).toHaveBeenCalledWith(body);
}

describe('reservaController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.isValidId.mockImplementation((id) => Number.isSafeInteger(id) && id > 0);
  });

  describe('createReservation', () => {
    it('cria solicitação validada pelo service', async () => {
      service.validateReservation.mockResolvedValue({ data: { docente_id: 7 } });
      service.createReservation.mockResolvedValue(45);
      const res = createRes();

      await controller.createReservation(request({ body: { laboratorio_id: 2 } }), res);

      expect(service.validateReservation).toHaveBeenCalledWith({ laboratorio_id: 2 }, 7);
      expect(service.createReservation).toHaveBeenCalledWith({ docente_id: 7 });
      expectResponse(res, 201, {
        message: 'Solicitação enviada para análise',
        data: { id: 45, status: 'PENDENTE' },
      });
    });

    it.each([
      ['validação comum', { error: 'Dados inválidos' }, 400],
      ['erro com status definido', { error: 'Laboratório inativo', status: 404 }, 404],
    ])('devolve o erro de %s sem criar reserva', async (_case, validation, status) => {
      service.validateReservation.mockResolvedValue(validation);
      const res = createRes();

      await controller.createReservation(request(), res);

      expectResponse(res, status, { error: validation.error });
      expect(service.createReservation).not.toHaveBeenCalled();
    });

    it.each([
      ['HORARIO_INDISPONIVEL', 409],
      ['LABORATORIO_INDISPONIVEL', 404],
      ['LABORATORIO_CAPACIDADE_ALTERADA', 409],
    ])('mapeia o erro %s para HTTP %i', async (code, status) => {
      service.validateReservation.mockResolvedValue({ data: {} });
      const error = Object.assign(new Error('falha do model'), { code });
      service.createReservation.mockRejectedValue(error);
      const res = createRes();

      await controller.createReservation(request(), res);

      expectResponse(res, status, { error: 'falha do model' });
    });

    it('converte falha inesperada em resposta interna genérica', async () => {
      service.validateReservation.mockRejectedValue(new Error('detalhe interno'));
      const res = createRes();
      const log = jest.spyOn(console, 'error').mockImplementation(() => {});

      await controller.createReservation(request(), res);

      expectResponse(res, 500, { error: 'Não foi possível criar a solicitação' });
      expect(res.json.mock.calls[0][0].error).not.toContain('detalhe interno');
      expect(log).toHaveBeenCalledWith('Não foi possível criar a solicitação', expect.any(Error));
    });
  });

  describe('listMine', () => {
    it('usa próximas reservas quando periodo não foi informado', async () => {
      service.getTeacherReservations.mockResolvedValue([]);
      const res = createRes();

      await controller.listMine(request(), res);

      expect(service.getTeacherReservations).toHaveBeenCalledWith(7, 'proximas');
      expectResponse(res, 200, { data: [] });
    });

    it('rejeita um período desconhecido antes de consultar o service', async () => {
      const res = createRes();

      await controller.listMine(request({ query: { periodo: 'todos' } }), res);

      expectResponse(res, 400, { error: 'periodo deve ser proximas ou historico' });
      expect(service.getTeacherReservations).not.toHaveBeenCalled();
    });

    it('converte falha ao listar as próprias reservas em 500', async () => {
      service.getTeacherReservations.mockRejectedValue(new Error('falha de leitura'));
      const res = createRes();
      jest.spyOn(console, 'error').mockImplementation(() => {});

      await controller.listMine(request(), res);

      expectResponse(res, 500, { error: 'Não foi possível listar as solicitações' });
    });
  });

  it('converte falha ao listar solicitações pendentes em 500', async () => {
    service.getPendingReservations.mockRejectedValue(new Error('falha de leitura'));
    const res = createRes();
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await controller.listPending(request(), res);

    expectResponse(res, 500, { error: 'Não foi possível listar as solicitações pendentes' });
  });

  describe('decide', () => {
    it('rejeita ID de reserva inválido', async () => {
      const res = createRes();

      await controller.decide(request({ params: { id: 'abc' } }), res);

      expectResponse(res, 400, { error: 'ID da solicitação inválido' });
      expect(service.decideReservation).not.toHaveBeenCalled();
    });

    it('rejeita decisão fora dos estados permitidos', async () => {
      const res = createRes();

      await controller.decide(
        request({ body: { decisao: 'PENDENTE', justificativa: 'Aguardar' } }),
        res,
      );

      expectResponse(res, 400, { error: 'decisao deve ser APROVADA ou REJEITADA' });
      expect(service.decideReservation).not.toHaveBeenCalled();
    });

    it.each([undefined, '', '   ', 12])(
      'exige justificativa textual não vazia (%p)',
      async (justificativa) => {
        const res = createRes();

        await controller.decide(request({ body: { decisao: 'REJEITADA', justificativa } }), res);

        expectResponse(res, 400, { error: 'justificativa é obrigatória' });
        expect(service.decideReservation).not.toHaveBeenCalled();
      },
    );

    it('rejeita justificativa acima do limite documentado', async () => {
      const res = createRes();

      await controller.decide(
        request({ body: { decisao: 'APROVADA', justificativa: 'x'.repeat(2001) } }),
        res,
      );

      expectResponse(res, 400, {
        error: 'justificativa deve ter no máximo 2000 caracteres',
      });
      expect(service.decideReservation).not.toHaveBeenCalled();
    });

    it('responde 404 se a solicitação não existe ou já foi analisada', async () => {
      service.decideReservation.mockResolvedValue(false);
      const res = createRes();

      await controller.decide(
        request({ body: { decisao: 'APROVADA', justificativa: 'Conforme regras' } }),
        res,
      );

      expectResponse(res, 404, { error: 'Solicitação não encontrada ou já analisada' });
    });

    it('normaliza a justificativa e devolve a decisão gravada', async () => {
      service.decideReservation.mockResolvedValue(true);
      const res = createRes();

      await controller.decide(
        request({ body: { decisao: 'REJEITADA', justificativa: '  Fora das regras  ' } }),
        res,
      );

      expect(service.decideReservation).toHaveBeenCalledWith(9, 7, 'REJEITADA', 'Fora das regras');
      expectResponse(res, 200, {
        message: 'Solicitação rejeitada',
        data: { id: 9, status: 'REJEITADA' },
      });
    });

    it('converte falha inesperada ao decidir em 500', async () => {
      service.decideReservation.mockRejectedValue(new Error('falha ao gravar'));
      const res = createRes();
      jest.spyOn(console, 'error').mockImplementation(() => {});

      await controller.decide(
        request({ body: { decisao: 'APROVADA', justificativa: 'Conforme regras' } }),
        res,
      );

      expectResponse(res, 500, { error: 'Não foi possível analisar a solicitação' });
    });
  });

  describe.each([
    ['liveStatus', controller.liveStatus, service.getLiveStatus, 'consultar o painel ao vivo'],
    [
      'occupancyReport',
      controller.occupancyReport,
      service.getOccupancyReport,
      'consultar o relatório de ocupação',
    ],
    [
      'listOccurrences',
      controller.listOccurrences,
      service.getOccurrences,
      'consultar as ocorrências',
    ],
  ])('%s', (_name, handler, serviceMethod, errorMessage) => {
    it('devolve os dados consultados', async () => {
      serviceMethod.mockResolvedValue([{ id: 3 }]);
      const res = createRes();

      await handler(request(), res);

      expectResponse(res, 200, { data: [{ id: 3 }] });
    });

    it('converte falha de consulta em 500 sem vazar detalhes', async () => {
      serviceMethod.mockRejectedValue(new Error('erro SQL sensível'));
      const res = createRes();
      jest.spyOn(console, 'error').mockImplementation(() => {});

      await handler(request(), res);

      expectResponse(res, 500, { error: `Não foi possível ${errorMessage}` });
      expect(res.json.mock.calls[0][0].error).not.toContain('erro SQL sensível');
    });
  });
});
