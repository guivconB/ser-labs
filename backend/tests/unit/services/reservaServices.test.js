import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/areaModel.js', () => ({ findAll: jest.fn() }));
jest.unstable_mockModule('../../../src/models/laboratorioModel.js', () => ({
  findById: jest.fn(),
}));
jest.unstable_mockModule('../../../src/models/reservaModel.js', () => ({
  create: jest.fn(),
  findForTeacher: jest.fn(),
  findPending: jest.fn(),
  findLive: jest.fn(),
  decide: jest.fn(),
  findOccupancyReport: jest.fn(),
  findOccurrences: jest.fn(),
}));

const areaModel = await import('../../../src/models/areaModel.js');
const laboratorioModel = await import('../../../src/models/laboratorioModel.js');
const reservaModel = await import('../../../src/models/reservaModel.js');
const service = await import('../../../src/services/reservaServices.js');

const TI = {
  id: 2,
  codigo: 'TI',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: null,
  lotacao_padrao: null,
  duracao_bloco_min: null,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};
const SAUDE = {
  id: 1,
  codigo: 'SAUDE',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  duracao_bloco_min: 50,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};
const futureDate = (days = 10) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const HEALTH_LAB = { id: 4, area_id: 1, ativo: true, capacidade: 35 };
const IT_LAB = { id: 5, area_id: 2, ativo: true, capacidade: 40 };
const HEALTH_REQUEST = {
  laboratorio_id: 4,
  datas: [futureDate()],
  hora_inicio: '09:00',
  hora_fim: '09:50',
  curso: 'Enfermagem',
  disciplina: 'Anatomia',
  qtd_alunos: 30,
  pap_codigo: 'PAP-1',
};

describe('reservaServices', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    areaModel.findAll.mockResolvedValue([SAUDE, TI]);
    laboratorioModel.findById.mockImplementation(async (id) =>
      id === HEALTH_LAB.id ? HEALTH_LAB : IT_LAB,
    );
  });

  describe('isValidId', () => {
    it.each([
      [1, true],
      [0, false],
      [-1, false],
      [1.5, false],
      [Number.MAX_SAFE_INTEGER + 1, false],
    ])('valida o identificador %p', (id, expected) => {
      expect(service.isValidId(id)).toBe(expected);
    });
  });

  describe('validateReservation', () => {
    it('rejeita ID inválido sem consultar dependências', async () => {
      await expect(service.validateReservation({ laboratorio_id: '4' }, 9)).resolves.toEqual({
        error: 'laboratorio_id inválido',
      });
      expect(laboratorioModel.findById).not.toHaveBeenCalled();
    });

    it.each([
      ['inexistente', null],
      ['inativo', { ...IT_LAB, ativo: false }],
    ])('rejeita laboratório %s', async (_case, laboratory) => {
      laboratorioModel.findById.mockResolvedValue(laboratory);
      await expect(service.validateReservation({ laboratorio_id: 5 }, 9)).resolves.toMatchObject({
        error: 'Laboratório não encontrado ou inativo',
        status: 404,
      });
    });

    it('rejeita laboratório associado a uma área ausente', async () => {
      laboratorioModel.findById.mockResolvedValue({ ...IT_LAB, area_id: 99 });
      areaModel.findAll.mockResolvedValue([SAUDE, TI]);

      await expect(service.validateReservation({ laboratorio_id: 5 }, 9)).resolves.toEqual({
        error: 'Área do laboratório não encontrada',
        status: 400,
      });
    });

    it.each([
      ['hora_inicio ausente', { hora_inicio: undefined }, /hora_inicio/],
      ['hora_inicio fora do formato', { hora_inicio: '9:00' }, /hora_inicio/],
      ['hora_fim ausente', { hora_fim: undefined }, /hora_fim/],
      ['hora_fim fora do formato', { hora_fim: '24:00' }, /hora_fim/],
      ['fim antes do início', { hora_inicio: '10:00', hora_fim: '09:00' }, /posterior/],
      ['fim igual ao início', { hora_inicio: '09:00', hora_fim: '09:00' }, /posterior/],
    ])('rejeita %s', async (_case, override, errorPattern) => {
      const body = { ...HEALTH_REQUEST, ...override };
      await expect(service.validateReservation(body, 9)).resolves.toMatchObject({
        error: expect.stringMatching(errorPattern),
      });
    });

    it.each([
      ['datas ausentes', { datas: undefined }, /ao menos uma data/],
      ['data inválida', { datas: ['2030-02-30'] }, /datas informadas é inválida/],
      ['formato de data inválido', { datas: ['2030/02/28'] }, /datas informadas é inválida/],
      ['datas repetidas', { datas: [futureDate(), futureDate()] }, /não podem se repetir/],
      ['data sem antecedência mínima', { datas: ['2020-01-01'] }, /antecedência mínima/],
      ['data além do limite de Saúde', { datas: [futureDate(30)] }, /até 15 dias/],
    ])('rejeita %s', async (_case, override, errorPattern) => {
      await expect(
        service.validateReservation({ ...HEALTH_REQUEST, ...override }, 9),
      ).resolves.toMatchObject({ error: expect.stringMatching(errorPattern) });
    });

    it('aceita data singular legada na área de TI sem limite máximo', async () => {
      const result = await service.validateReservation(
        {
          laboratorio_id: 5,
          data: futureDate(60),
          hora_inicio: '09:00',
          hora_fim: '10:30',
        },
        9,
      );

      expect(result.data).toMatchObject({
        docente_id: 9,
        laboratorio_id: 5,
        qtd_alunos: null,
        pap_codigo: null,
        blocos: [
          expect.objectContaining({
            data: futureDate(60),
            hora_inicio: '09:00:00',
            hora_fim: '10:30:00',
            grupo: 1,
            qtd_alunos: null,
            buffer_min: 5,
          }),
        ],
      });
    });

    it.each([
      ['quantidade zero', { qtd_alunos: 0 }, /inteiro positivo/],
      ['quantidade fracionária', { qtd_alunos: 1.5 }, /inteiro positivo/],
      ['quantidade acima do limite suportado', { qtd_alunos: 65536 }, /limite suportado/],
      ['curso obrigatório ausente', { curso: ' ' }, /curso é obrigatório/],
      ['disciplina obrigatória ausente', { disciplina: '' }, /disciplina é obrigatório/],
      ['PAP obrigatório ausente', { pap_codigo: null }, /pap_codigo é obrigatório/],
      ['curso acima do limite', { curso: 'x'.repeat(121) }, /curso deve ter no máximo 120/],
      [
        'observação acima do limite',
        { observacao: 'x'.repeat(2001) },
        /observacao deve ter no máximo 2000/,
      ],
    ])('rejeita solicitação de Saúde com %s', async (_case, override, errorPattern) => {
      await expect(
        service.validateReservation({ ...HEALTH_REQUEST, ...override }, 9),
      ).resolves.toMatchObject({ error: expect.stringMatching(errorPattern) });
    });

    it('exige duração compatível com quantidade de grupos e intervalo técnico', async () => {
      await expect(
        service.validateReservation({ ...HEALTH_REQUEST, qtd_alunos: 60, hora_fim: '10:40' }, 9),
      ).resolves.toMatchObject({ error: expect.stringMatching(/informe 105 minutos/) });
    });
  });

  describe('groupBlocks por meio das consultas', () => {
    it('agrupa blocos da mesma solicitação ao consultar o histórico', async () => {
      reservaModel.findForTeacher.mockResolvedValue([
        {
          id: 20,
          docente_id: 9,
          bloco_id: 1,
          data: '2030-04-01',
          hora_inicio: '09:00',
          hora_fim: '09:50',
          grupo: 1,
        },
        {
          id: 20,
          docente_id: 9,
          bloco_id: 2,
          data: '2030-04-01',
          hora_inicio: '09:55',
          hora_fim: '10:45',
          grupo: 2,
        },
        {
          id: 21,
          docente_id: 9,
          bloco_id: 3,
          data: '2030-04-02',
          hora_inicio: '09:00',
          hora_fim: '09:50',
          grupo: 1,
        },
      ]);

      const result = await service.getTeacherReservations(9, 'historico');

      expect(result).toHaveLength(2);
      expect(result[0].blocos).toEqual([
        { id: 1, data: '2030-04-01', hora_inicio: '09:00', hora_fim: '09:50', grupo: 1 },
        { id: 2, data: '2030-04-01', hora_inicio: '09:55', hora_fim: '10:45', grupo: 2 },
      ]);
      expect(result[0]).not.toHaveProperty('bloco_id');
      expect(result[0]).not.toHaveProperty('hora_inicio');
      expect(reservaModel.findForTeacher).toHaveBeenCalledWith(9, 'historico');
    });

    it('agrupa os blocos devolvidos pela fila de solicitações pendentes', async () => {
      reservaModel.findPending.mockResolvedValue([
        {
          id: 30,
          bloco_id: 4,
          data: '2030-04-03',
          hora_inicio: '09:00',
          hora_fim: '09:50',
          grupo: 1,
        },
      ]);

      await expect(service.getPendingReservations()).resolves.toEqual([
        {
          id: 30,
          blocos: [
            { id: 4, data: '2030-04-03', hora_inicio: '09:00', hora_fim: '09:50', grupo: 1 },
          ],
        },
      ]);
      expect(reservaModel.findPending).toHaveBeenCalledTimes(1);
    });
  });

  describe('delegação ao model', () => {
    it('encaminha os dados da reserva para criação', async () => {
      const data = { docente_id: 9, laboratorio_id: 5 };
      reservaModel.create.mockResolvedValue(80);
      await expect(service.createReservation(data)).resolves.toBe(80);
      expect(reservaModel.create).toHaveBeenCalledWith(data);
    });

    it.each([
      ['painel ao vivo', 'findLive', 'getLiveStatus'],
      ['relatório de ocupação', 'findOccupancyReport', 'getOccupancyReport'],
      ['ocorrências', 'findOccurrences', 'getOccurrences'],
    ])('encaminha a consulta de %s', async (_name, modelMethod, serviceMethod) => {
      reservaModel[modelMethod].mockResolvedValue([{ id: 3 }]);
      await expect(service[serviceMethod]()).resolves.toEqual([{ id: 3 }]);
      expect(reservaModel[modelMethod]).toHaveBeenCalledTimes(1);
    });

    it('encaminha a decisão de uma reserva ao model', async () => {
      reservaModel.decide.mockResolvedValue(true);
      await expect(service.decideReservation(8, 7, 'APROVADA', 'ok')).resolves.toBe(true);
      expect(reservaModel.decide).toHaveBeenCalledWith(8, 7, 'APROVADA', 'ok');
    });
  });
});
