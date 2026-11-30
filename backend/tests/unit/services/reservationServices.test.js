import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

const connection = {};

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/notificationOutboxModel.js', () => ({
  insert: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/reservationModel.js', () => ({
  approveById: jest.fn(),
  cancelById: jest.fn(),
  create: jest.fn(),
  findAll: jest.fn(),
  findByCodigo: jest.fn(),
  findById: jest.fn(),
  findMine: jest.fn(),
  findNotificationDataById: jest.fn(),
  getLaboratoryRules: jest.fn(),
  rejectById: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/turmaModel.js', () => ({
  findById: jest.fn(),
}));

const db = await import('../../../src/config/db.js');
const notificationOutboxModel = await import('../../../src/models/notificationOutboxModel.js');
const reservationModel = await import('../../../src/models/reservationModel.js');
const turmaModel = await import('../../../src/models/turmaModel.js');
const reservationService = await import('../../../src/services/reservationServices.js');

const HEALTH_RULES = {
  ativo: 1,
  codigo: 'SAUDE',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  duracao_bloco_min: 50,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};
const TI_RULES = {
  ...HEALTH_RULES,
  codigo: 'TI',
  antecedencia_max_dias: null,
  lotacao_padrao: null,
  duracao_bloco_min: null,
};

function blockAt(date, start = date.toFormat('HH:mm'), end = null) {
  const endTime = end ?? date.plus({ minutes: 50 }).toFormat('HH:mm');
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
    jest.useFakeTimers({
      now: new Date('2026-11-10T10:00:00-03:00'),
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout'],
    });
    db.withTransaction.mockImplementation((callback) => callback(connection));
    reservationModel.getLaboratoryRules.mockResolvedValue(HEALTH_RULES);
    reservationModel.create.mockResolvedValue({ id: 8 });
    reservationModel.approveById.mockResolvedValue(true);
    reservationModel.rejectById.mockResolvedValue(true);
    reservationModel.cancelById.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('validateReservationTimes', () => {
    const now = DateTime.fromISO('2026-01-01T10:00:00', { zone: 'America/Maceio' }).toJSDate();
    const today = DateTime.fromJSDate(now, { zone: 'America/Maceio' });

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
          [blockAt(date, '09:00', '09:50'), blockAt(date, '09:30', '10:20')],
          HEALTH_RULES,
          now,
        ),
      ).toThrow('não podem se sobrepor');
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(date, '09:00', '09:50'), blockAt(date, '09:50', '10:40')],
          HEALTH_RULES,
          now,
        ),
      ).not.toThrow();
    });

    it('aceita em Saúde horários com blocos de 50 min colados (50, 100 e 150 min)', () => {
      const date = today.plus({ days: 5 });
      for (const fim of ['19:20', '20:10', '21:00']) {
        expect(() =>
          reservationService.validateReservationTimes(
            [blockAt(date, '18:30', fim)],
            HEALTH_RULES,
            now,
          ),
        ).not.toThrow();
      }
    });

    it.each([
      ['menor que um bloco', '19:00'],
      ['entre dois blocos', '19:40'],
    ])('rejeita em Saúde horário %s', (_cenario, fim) => {
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(today.plus({ days: 5 }), '18:30', fim)],
          HEALTH_RULES,
          now,
        ),
      ).toThrow('duração múltipla de 50 minutos');
    });

    it('não exige blocos em TI (duração livre)', () => {
      expect(() =>
        reservationService.validateReservationTimes(
          [blockAt(today.plus({ days: 5 }), '18:30', '19:40')],
          TI_RULES,
          now,
        ),
      ).not.toThrow();
    });

    it.each([
      ['lista ausente', undefined],
      ['lista vazia', []],
      ['data inválida', [{ data: '2026-02-30', hora_inicio: '10:00', hora_fim: '10:50' }]],
      ['hora final anterior ao início', [blockAt(today.plus({ days: 5 }), '11:00', '10:50')]],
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
      connection,
      expect.objectContaining({
        pap: data.pap,
        horarios: [
          expect.objectContaining({ grupo: 1, qtd_alunos: 35 }),
          expect.objectContaining({ grupo: 2, qtd_alunos: 1 }),
        ],
      }),
    );
    expect(notificationOutboxModel.insert).toHaveBeenCalledWith(
      connection,
      expect.objectContaining({
        event_type: 'RESERVATION_REQUESTED',
        reservation_id: 8,
        actor_id: 3,
        idempotency_key: 'reservation:8:reservation_requested',
      }),
    );
  });

  it('grava eventos de aprovação, rejeição e cancelamento na mesma conexão', async () => {
    await reservationService.approveReservation(8, { id: 4 }, null);
    await reservationService.rejectReservation(9, { id: 5 }, 'Conflito de horário');
    await reservationService.cancelReservation(10, { id: 3, perfil: 'DOCENTE' });

    expect(reservationModel.approveById).toHaveBeenCalledWith(connection, 8, 4, null);
    expect(reservationModel.rejectById).toHaveBeenCalledWith(
      connection,
      9,
      5,
      'Conflito de horário',
    );
    expect(reservationModel.cancelById).toHaveBeenCalledWith(connection, 10, {
      usuarioId: 3,
      perfil: 'DOCENTE',
    });
    expect(notificationOutboxModel.insert.mock.calls.map(([, event]) => event.event_type)).toEqual([
      'RESERVATION_APPROVED',
      'RESERVATION_REJECTED',
      'RESERVATION_CANCELLED',
    ]);
    expect(notificationOutboxModel.insert.mock.calls[1][1].payload).toEqual({
      justification: 'Conflito de horário',
    });
    expect(
      notificationOutboxModel.insert.mock.calls.every(
        ([usedConnection]) => usedConnection === connection,
      ),
    ).toBe(true);
  });

  it('não grava evento se a mutação não encontrou uma transição aplicável', async () => {
    reservationModel.approveById.mockResolvedValue(false);

    await expect(reservationService.approveReservation(99, { id: 4 })).resolves.toBe(false);
    expect(notificationOutboxModel.insert).not.toHaveBeenCalled();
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
      connection,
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

  it('replica em sequência um horário de Saúde com 2 blocos colados', async () => {
    const date = DateTime.now().plus({ days: 5 }).startOf('day');
    await reservationService.createReservation(
      createData({ qtd_alunos: 60, horarios: [blockAt(date, '13:00', '14:40')] }),
    );

    expect(reservationModel.create).toHaveBeenCalledWith(
      connection,
      expect.objectContaining({
        horarios: [
          expect.objectContaining({ grupo: 1, hora_inicio: '13:00', hora_fim: '14:40' }),
          expect.objectContaining({ grupo: 2, hora_inicio: '14:45', hora_fim: '16:25' }),
        ],
      }),
    );
  });

  it('aceita grupos explícitos de Saúde com 2 blocos colados cada', async () => {
    const date = DateTime.now().plus({ days: 5 }).startOf('day');
    const horarios = [
      { ...blockAt(date, '13:00', '14:40'), grupo: 1, qtd_alunos: 30 },
      { ...blockAt(date, '15:00', '16:40'), grupo: 2, qtd_alunos: 30 },
    ];

    await reservationService.createReservation(createData({ qtd_alunos: 60, horarios }));

    expect(reservationModel.create).toHaveBeenCalledWith(
      connection,
      expect.objectContaining({ horarios }),
    );
  });

  it('rejeita horário de Saúde fora dos blocos de 50 min sem gravar', async () => {
    const date = DateTime.now().plus({ days: 5 }).startOf('day');
    await expect(
      reservationService.createReservation(
        createData({ horarios: [blockAt(date, '13:00', '14:00')] }),
      ),
    ).rejects.toThrow('duração múltipla de 50 minutos');
    expect(reservationModel.create).not.toHaveBeenCalled();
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

  it('exige curso e disciplina para Saúde, mas mantém PAP opcional', async () => {
    for (const data of [createData({ curso: undefined }), createData({ disciplina: undefined })]) {
      await expect(reservationService.createReservation(data)).rejects.toMatchObject({
        code: 'INVALID_RESERVATION',
      });
    }

    expect(reservationModel.create).not.toHaveBeenCalled();

    await expect(
      reservationService.createReservation(createData({ pap: undefined })),
    ).resolves.toMatchObject({ id: expect.any(Number) });
    expect(reservationModel.create).toHaveBeenLastCalledWith(
      connection,
      expect.objectContaining({ pap: null }),
    );

    await expect(
      reservationService.createReservation(createData({ pap: {} })),
    ).resolves.toMatchObject({ id: expect.any(Number) });
    expect(reservationModel.create).toHaveBeenLastCalledWith(
      connection,
      expect.objectContaining({ pap: null }),
    );
  });

  it('repassa o agora injetado para cancelamento e minhas reservas', async () => {
    const now = DateTime.fromISO('2026-11-11T12:00:00', { zone: 'America/Maceio' });
    reservationModel.cancelById.mockResolvedValue(true);
    reservationModel.findMine.mockResolvedValue([]);

    await expect(
      reservationService.cancelReservation(8, { id: 3, perfil: 'DOCENTE' }, now),
    ).resolves.toBe(true);
    await reservationService.getMine(3, 'proximas', now);

    expect(reservationModel.cancelById).toHaveBeenCalledWith(
      connection,
      8,
      expect.objectContaining({ usuarioId: 3, now }),
    );
    expect(reservationModel.findMine).toHaveBeenCalledWith(3, 'proximas', now);
  });

  it('exige curso e quantidade em TI, mas mantém disciplina e PAP opcionais', async () => {
    reservationModel.getLaboratoryRules.mockResolvedValue(TI_RULES);
    const data = createData({
      disciplina: undefined,
      pap: undefined,
    });

    await reservationService.createReservation(data);

    expect(reservationModel.create).toHaveBeenCalledWith(
      connection,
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
      connection,
      expect.objectContaining({
        horarios: [expect.objectContaining({ grupo: 1, qtd_alunos: 40 })],
      }),
    );
  });

  it('rejeita grupos explícitos com lacunas na sequência', async () => {
    await expect(
      reservationService.createReservation(
        createData({
          horarios: [
            {
              ...blockAt(DateTime.now().plus({ days: 5 }).set({ hour: 8 })),
              grupo: 1,
              qtd_alunos: 10,
            },
            {
              ...blockAt(DateTime.now().plus({ days: 5 }).set({ hour: 9 })),
              grupo: 5,
              qtd_alunos: 15,
            },
          ],
        }),
      ),
    ).rejects.toThrow('sequenciais');
  });

  it('rejeita PAP cujo conteúdo não corresponde ao MIME declarado', async () => {
    await expect(
      reservationService.createReservation(
        createData({
          pap: {
            codigo: 'PAP-1',
            conteudo: Buffer.from('texto'),
            mime_type: 'image/png',
            tamanho_bytes: 5,
          },
        }),
      ),
    ).rejects.toThrow('arquivo PAP');
  });

  it('cobre validações de PAP, horários e período', async () => {
    await expect(
      reservationService.createReservation(createData({ pap: 'invalido' })),
    ).rejects.toThrow('dados do PAP');

    await expect(
      reservationService.createReservation(createData({ pap: { codigo: 'PAP', descricao: 3 } })),
    ).rejects.toThrow('descricao');

    await expect(
      reservationService.createReservation(
        createData({
          pap: {
            codigo: 'PAP',
            conteudo: Buffer.from([0xff, 0xd8, 0xff]),
            mime_type: 'image/jpeg',
            tamanho_bytes: 3,
          },
        }),
      ),
    ).resolves.toMatchObject({ id: expect.any(Number) });

    await expect(
      reservationService.createReservation(
        createData({
          horarios: [createData().horarios[0], null],
        }),
      ),
    ).rejects.toThrow('Horário 2 inválido');

    await expect(reservationService.getMine(3, 'invalido')).rejects.toMatchObject({
      code: 'INVALID_RESERVATION',
    });
  });

  it('bloqueia operações de Técnico sem área atribuída', async () => {
    await expect(
      reservationService.cancelReservation(8, { id: 4, perfil: 'TECNICO' }),
    ).rejects.toMatchObject({ code: 'RESERVATION_FORBIDDEN' });
    await expect(
      reservationService.approveReservation(8, { id: 4, perfil: 'TECNICO' }),
    ).rejects.toMatchObject({ code: 'RESERVATION_FORBIDDEN' });
    await expect(
      reservationService.rejectReservation(8, { id: 4, perfil: 'TECNICO' }),
    ).rejects.toMatchObject({ code: 'RESERVATION_FORBIDDEN' });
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

  describe('rejectReservation', () => {
    const user = { id: 4, perfil: 'COORDENACAO' };

    beforeEach(() => {
      reservationModel.rejectById.mockReset();
    });

    it.each([
      ['ausente', undefined],
      ['null', null],
      ['string vazia', ''],
      ['só espaços', '   '],
    ])(
      'lança erro INVALID_RESERVATION quando justificativa é %s e não chama o model',
      async (_cenario, justification) => {
        await expect(
          reservationService.rejectReservation(8, user, justification),
        ).rejects.toMatchObject({
          code: 'INVALID_RESERVATION',
          message: 'justificativa é obrigatória para rejeitar uma reserva',
        });
        expect(reservationModel.rejectById).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['número', 123],
      ['mais de 2000 caracteres', 'a'.repeat(2001)],
    ])(
      'lança erro INVALID_RESERVATION quando justificativa é %s e não chama o model',
      async (_cenario, justification) => {
        await expect(
          reservationService.rejectReservation(8, user, justification),
        ).rejects.toMatchObject({
          code: 'INVALID_RESERVATION',
          message: 'justificativa deve ser um texto de até 2000 caracteres',
        });
        expect(reservationModel.rejectById).not.toHaveBeenCalled();
      },
    );

    it('faz trim de justificativa válida com espaços nas pontas e chama o model', async () => {
      reservationModel.rejectById.mockResolvedValue(true);

      const result = await reservationService.rejectReservation(8, user, '  motivo com espaços  ');

      expect(result).toBe(true);
      expect(reservationModel.rejectById).toHaveBeenCalledWith(
        connection,
        8,
        user.id,
        'motivo com espaços',
      );
    });
  });

  describe('getReservationByCodigo', () => {
    it('normaliza espaços e maiúsculas antes de consultar o model', async () => {
      const reserva = { id: 21, codigo: 'SAU-2026-00021' };
      reservationModel.findByCodigo.mockResolvedValueOnce(reserva);

      const resultado = await reservationService.getReservationByCodigo('  sau-2026-00021  ');

      expect(reservationModel.findByCodigo).toHaveBeenCalledWith('SAU-2026-00021');
      expect(resultado).toBe(reserva);
    });

    it('repassa unidadeId ao model quando informado', async () => {
      const reserva = { id: 21, codigo: 'SAU-2026-00021', unidade_id: 2 };
      reservationModel.findByCodigo.mockResolvedValueOnce(reserva);

      const resultado = await reservationService.getReservationByCodigo('  sau-2026-00021  ', 2);

      expect(reservationModel.findByCodigo).toHaveBeenCalledWith('SAU-2026-00021', 2);
      expect(resultado).toBe(reserva);
    });

    it('retorna null sem chamar o model quando código é vazio ou inválido', async () => {
      await expect(reservationService.getReservationByCodigo('   ')).resolves.toBeNull();
      await expect(reservationService.getReservationByCodigo(null)).resolves.toBeNull();
      expect(reservationModel.findByCodigo).not.toHaveBeenCalled();
    });
  });

  describe('createReservation com turma_id', () => {
    const turmaValida = {
      id: 12,
      unidade_id: 1,
      docente_id: 3,
      curso: 'Enfermagem',
      disciplina: 'Semiologia',
      qtd_alunos: 28,
      ativo: 1,
    };

    it('deriva curso, disciplina e qtd_alunos da turma quando omitidos', async () => {
      turmaModel.findById.mockResolvedValue(turmaValida);

      await reservationService.createReservation(
        createData({
          turma_id: 12,
          unidade_id: 1,
          curso: undefined,
          disciplina: undefined,
          qtd_alunos: NaN,
        }),
      );

      expect(turmaModel.findById).toHaveBeenCalledWith(12, 1);
      expect(reservationModel.create).toHaveBeenCalledWith(
        connection,
        expect.objectContaining({
          turma_id: 12,
          curso: 'Enfermagem',
          disciplina: 'Semiologia',
          qtd_alunos: 28,
        }),
      );
    });

    it('rejeita turma inexistente com TURMA_NOT_FOUND', async () => {
      turmaModel.findById.mockResolvedValue(null);

      await expect(
        reservationService.createReservation(createData({ turma_id: 999 })),
      ).rejects.toMatchObject({ code: 'TURMA_NOT_FOUND' });
    });

    it('rejeita turma inativa com TURMA_INACTIVE', async () => {
      turmaModel.findById.mockResolvedValue({ ...turmaValida, ativo: 0 });

      await expect(
        reservationService.createReservation(createData({ turma_id: 12 })),
      ).rejects.toMatchObject({ code: 'TURMA_INACTIVE' });
    });

    it('rejeita turma de outro docente com RESERVATION_FORBIDDEN', async () => {
      turmaModel.findById.mockResolvedValue({ ...turmaValida, docente_id: 99 });

      await expect(
        reservationService.createReservation(createData({ turma_id: 12 })),
      ).rejects.toMatchObject({ code: 'RESERVATION_FORBIDDEN' });
    });
  });
});
