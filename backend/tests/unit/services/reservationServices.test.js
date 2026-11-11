import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

jest.unstable_mockModule('../../../src/models/reservationModel.js', () => ({
  approveById: jest.fn(),
  cancelById: jest.fn(),
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  findNotificationDataById: jest.fn(),
  getLaboratoryRules: jest.fn(),
  rejectById: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/emailService.js', () => ({
  dispararEmail: jest.fn(),
}));

const { dispararEmail } = await import('../../../src/services/emailService.js');

const reservationModel = await import('../../../src/models/reservationModel.js');
const reservationService = await import('../../../src/services/reservationServices.js');

const HEALTH_RULES = {
  ativo: 1,
  codigo: 'SAUDE',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};
const TI_RULES = {
  ...HEALTH_RULES,
  codigo: 'TI',
  antecedencia_max_dias: null,
  lotacao_padrao: null,
};

function blockAt(date, start = date.toFormat('HH:mm'), end = null) {
  const endTime = end ?? date.plus({ hours: 1 }).toFormat('HH:mm');
  return {
    data: date.toFormat('yyyy-MM-dd'),
    hora_inicio: start,
    hora_fim: endTime,
  };
}

function createData(overrides = {}) {
  const date = DateTime.now().plus({ days: 5 }).startOf('day').set({ hour: 8 });
  return {
    docente_id: 3,
    laboratorio_id: 7,
    curso: 'Enfermagem',
    disciplina: 'Anatomia',
    qtd_alunos: 25,
    pap: { codigo: 'PAP-1', descricao: 'Prática' },
    horarios: [blockAt(date)],
    ...overrides,
  };
}

describe('reservationServices', () => {
  beforeEach(() => {
    reservationModel.getLaboratoryRules.mockResolvedValue(HEALTH_RULES);
    reservationModel.create.mockResolvedValue({ id: 8 });
  });

  describe('validateReservationTimes', () => {
    const now = new Date(2026, 0, 1, 10, 0, 0);
    const today = DateTime.fromJSDate(now);

    it('permite horário exatamente 72 horas à frente', () => {
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(today.plus({ hours: 72 }))],
          HEALTH_RULES,
          now,
        ),
      ).not.toThrow();
    });

    it('rejeita horário com menos de 72 horas de antecedência', () => {
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(today.plus({ hours: 71 }))],
          HEALTH_RULES,
          now,
        ),
      ).toThrow('pelo menos 72 horas');
    });

    it('aceita a data limite de 15 dias para Saúde e rejeita o dia seguinte', () => {
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(today.plus({ days: 15 }))],
          HEALTH_RULES,
          now,
        ),
      ).not.toThrow();
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(today.plus({ days: 16 }))],
          HEALTH_RULES,
          now,
        ),
      ).toThrow('no máximo 15 dias');
    });

    it('permite até 10 datas distintas e rejeita 11', () => {
      const tenDates = Array.from({ length: 10 }, (_, index) =>
        blockAt(today.plus({ days: index + 4 })),
      );
      const elevenDates = [...tenDates, blockAt(today.plus({ days: 14 }))];

      expect(() =>
        reservationService.validateReservationTimes(tenDates, HEALTH_RULES, now),
      ).not.toThrow();
      expect(() =>
        reservationService.validateReservationTimes(elevenDates, HEALTH_RULES, now),
      ).toThrow('no máximo 10 datas');
    });

    it('rejeita sobreposição entre horários do payload, mas aceita horários adjacentes', () => {
      const date = today.plus({ days: 5 });
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(date, '09:00', '10:00'), blockAt(date, '09:30', '10:30')],
          HEALTH_RULES,
          now,
        ),
      ).toThrow('não podem se sobrepor');
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(date, '09:00', '10:00'), blockAt(date, '10:00', '11:00')],
          HEALTH_RULES,
          now,
        ),
      ).not.toThrow();
    });

    it.each([
      ['lista ausente', undefined],
      ['lista vazia', []],
      ['data inválida', [{ data: '2026-02-30', hora_inicio: '10:00', hora_fim: '11:00' }]],
      ['hora final anterior ao início', [blockAt(today.plus({ days: 5 }), '11:00', '10:00')]],
    ])('rejeita %s', (_scenario, horarios) => {
      expect(() =>
        reservationService.validateReservationTimes(horarios, HEALTH_RULES, now),
      ).toThrow();
    });
  });

  it('busca regras do laboratório e divide Saúde em grupos acima de 35 alunos', async () => {
    const data = createData({ qtd_alunos: 36 });

    await reservationService.createReservation(data);

    expect(reservationModel.getLaboratoryRules).toHaveBeenCalledWith(7);
    expect(reservationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        pap: data.pap,
        horarios: [
          expect.objectContaining({ grupo: 1, qtd_alunos: 35 }),
          expect.objectContaining({ grupo: 2, qtd_alunos: 1 }),
        ],
      }),
    );
  });

  it('agenda grupos sequencialmente com o buffer entre eles', async () => {
    const date = DateTime.now().plus({ days: 5 }).startOf('day').set({ hour: 8 });
    await reservationService.createReservation(
      createData({
        qtd_alunos: 80,
        horarios: [blockAt(date, '08:00', '08:50')],
      }),
    );

    expect(reservationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        horarios: [
          expect.objectContaining({
            grupo: 1,
            qtd_alunos: 35,
            hora_inicio: '08:00',
            hora_fim: '08:50',
          }),
          expect.objectContaining({
            grupo: 2,
            qtd_alunos: 35,
            hora_inicio: '08:55',
            hora_fim: '09:45',
          }),
          expect.objectContaining({
            grupo: 3,
            qtd_alunos: 10,
            hora_inicio: '09:50',
            hora_fim: '10:40',
          }),
        ],
      }),
    );
  });

  it('rejeita horários extras que colidem com o fracionamento de grupos', async () => {
    const date = DateTime.now().plus({ days: 5 }).startOf('day').set({ hour: 8 });
    await expect(
      reservationService.createReservation(
        createData({
          qtd_alunos: 80,
          horarios: [blockAt(date, '08:00', '08:50'), blockAt(date, '09:00', '09:50')],
        }),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_RESERVATION' });
    expect(reservationModel.create).not.toHaveBeenCalled();
  });

  it('exige curso, disciplina e PAP para Saúde', async () => {
    for (const data of [
      createData({ curso: undefined }),
      createData({ disciplina: undefined }),
      createData({ pap: undefined }),
      createData({ pap: { descricao: 'sem código' } }),
    ]) {
      await expect(reservationService.createReservation(data)).rejects.toMatchObject({
        code: 'INVALID_RESERVATION',
      });
    }

    expect(reservationModel.create).not.toHaveBeenCalled();
  });

  it('exige curso e quantidade em TI, mas mantém disciplina e PAP opcionais', async () => {
    reservationModel.getLaboratoryRules.mockResolvedValue(TI_RULES);
    const data = createData({
      disciplina: undefined,
      pap: undefined,
    });

    await reservationService.createReservation(data);

    expect(reservationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        curso: 'Enfermagem',
        disciplina: null,
        pap: null,
        qtd_alunos: 25,
      }),
    );
    await expect(
      reservationService.createReservation({ ...data, curso: undefined }),
    ).rejects.toMatchObject({ code: 'INVALID_RESERVATION' });
    await expect(
      reservationService.createReservation({ ...data, qtd_alunos: undefined }),
    ).rejects.toMatchObject({ code: 'INVALID_RESERVATION' });
  });

  it('mantém TI em um grupo quando não há lotação padrão configurada', async () => {
    reservationModel.getLaboratoryRules.mockResolvedValue(TI_RULES);

    await reservationService.createReservation(
      createData({
        qtd_alunos: 40,
        disciplina: undefined,
        pap: undefined,
      }),
    );

    expect(reservationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        horarios: [expect.objectContaining({ grupo: 1, qtd_alunos: 40 })],
      }),
    );
  });

  it('rejeita laboratório inexistente ou inativo sem persistir', async () => {
    reservationModel.getLaboratoryRules.mockResolvedValue(null);
    await expect(reservationService.createReservation(createData())).rejects.toMatchObject({
      code: 'LABORATORY_NOT_FOUND',
    });

    reservationModel.getLaboratoryRules.mockResolvedValue({ ...HEALTH_RULES, ativo: 0 });
    await expect(reservationService.createReservation(createData())).rejects.toMatchObject({
      code: 'LABORATORY_INACTIVE',
    });
    expect(reservationModel.create).not.toHaveBeenCalled();
  });

  describe('emails para o docente', () => {
    const dadosDoEmail = {
      id: 8,
      docente_id: 3,
      docente_nome: 'Maria Souza',
      docente_email: 'maria@faculdade.edu.br',
      laboratorio_nome: 'Laboratório de Anatomia',
      blocos: [],
    };
    const tecnico = { id: 4, perfil: 'TECNICO' };
    const docente = { id: 3, perfil: 'DOCENTE' };

    beforeEach(() => {
      reservationModel.findNotificationDataById.mockResolvedValue(dadosDoEmail);
    });

    it('avisa que a solicitação foi recebida ao criar a reserva', async () => {
      await reservationService.createReservation(createData());

      expect(reservationModel.findNotificationDataById).toHaveBeenCalledWith(8);
      expect(dispararEmail).toHaveBeenCalledWith({
        para: 'maria@faculdade.edu.br',
        tipo: 'reserva-recebida',
        dados: dadosDoEmail,
      });
    });

    it('confirma o agendamento quando a reserva é aprovada', async () => {
      reservationModel.approveById.mockResolvedValue(true);

      await expect(reservationService.approveReservation(8, tecnico, 'ok')).resolves.toBe(true);

      expect(reservationModel.approveById).toHaveBeenCalledWith(8, 4, 'ok');
      expect(dispararEmail).toHaveBeenCalledWith(
        expect.objectContaining({ para: dadosDoEmail.docente_email, tipo: 'reserva-aprovada' }),
      );
    });

    it('avisa da rejeição', async () => {
      reservationModel.rejectById.mockResolvedValue(true);

      await expect(reservationService.rejectReservation(8, tecnico, 'sem vaga')).resolves.toBe(
        true,
      );

      expect(dispararEmail).toHaveBeenCalledWith(
        expect.objectContaining({ tipo: 'reserva-rejeitada' }),
      );
    });

    it('não envia nada quando a reserva não existe', async () => {
      reservationModel.approveById.mockResolvedValue(false);
      reservationModel.rejectById.mockResolvedValue(false);
      reservationModel.cancelById.mockResolvedValue(false);

      await reservationService.approveReservation(99, tecnico);
      await reservationService.rejectReservation(99, tecnico);
      await reservationService.cancelReservation(99, tecnico);

      expect(reservationModel.findNotificationDataById).not.toHaveBeenCalled();
      expect(dispararEmail).not.toHaveBeenCalled();
    });

    it('avisa o docente quando outra pessoa cancela a reserva dele', async () => {
      reservationModel.cancelById.mockResolvedValue(true);

      await expect(reservationService.cancelReservation(8, tecnico)).resolves.toBe(true);

      expect(dispararEmail).toHaveBeenCalledWith(
        expect.objectContaining({ tipo: 'reserva-cancelada' }),
      );
    });

    it('não avisa o docente quando é ele mesmo quem cancela', async () => {
      reservationModel.cancelById.mockResolvedValue(true);

      await expect(reservationService.cancelReservation(8, docente)).resolves.toBe(true);

      expect(dispararEmail).not.toHaveBeenCalled();
    });

    it('não envia quando os dados do docente não são encontrados', async () => {
      reservationModel.findNotificationDataById.mockResolvedValue(null);
      reservationModel.approveById.mockResolvedValue(true);

      await expect(reservationService.approveReservation(8, tecnico)).resolves.toBe(true);

      expect(dispararEmail).not.toHaveBeenCalled();
    });

    it('conclui a operação mesmo se a preparação do email falhar', async () => {
      const log = jest.spyOn(console, 'error').mockImplementation(() => {});
      reservationModel.findNotificationDataById.mockRejectedValue(new Error('banco fora do ar'));
      reservationModel.approveById.mockResolvedValue(true);

      await expect(reservationService.approveReservation(8, tecnico)).resolves.toBe(true);

      expect(dispararEmail).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining('reserva-aprovada'),
        expect.any(Error),
      );
    });
  });
});
