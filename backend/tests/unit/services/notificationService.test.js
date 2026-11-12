import { jest } from '@jest/globals';

const connection = {};

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  withTransaction: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/notificationOutboxModel.js', () => ({
  markSent: jest.fn(),
  recordFailure: jest.fn(),
  reserveAvailable: jest.fn(),
}));

jest.unstable_mockModule('../../../src/models/reservationModel.js', () => ({
  findNotificationDataById: jest.fn(),
}));

jest.unstable_mockModule('../../../src/services/emailService.js', () => ({
  enviarEmail: jest.fn(),
}));

const { withTransaction } = await import('../../../src/config/db.js');
const outbox = await import('../../../src/models/notificationOutboxModel.js');
const reservationModel = await import('../../../src/models/reservationModel.js');
const { enviarEmail } = await import('../../../src/services/emailService.js');
const notificationService = await import('../../../src/services/notificationService.js');

const INICIO = new Date('2026-11-12T12:00:00.000Z');
const dados = {
  id: 8,
  docente_id: 3,
  docente_nome: 'Maria Souza',
  docente_email: 'maria@faculdade.edu.br',
  laboratorio_nome: 'Laboratório de Anatomia',
  blocos: [],
};

function evento(overrides = {}) {
  return {
    id: 50,
    event_type: 'RESERVATION_APPROVED',
    reservation_id: 8,
    actor_id: 4,
    attempts: 1,
    processing_started_at: INICIO,
    ...overrides,
  };
}

function silenciarLogDeErro() {
  return jest.spyOn(console, 'error').mockImplementation(() => {});
}

describe('notificationService', () => {
  beforeEach(() => {
    withTransaction.mockImplementation((work) => work(connection));
    outbox.reserveAvailable.mockResolvedValue([evento()]);
    outbox.markSent.mockResolvedValue(true);
    outbox.recordFailure.mockResolvedValue(true);
    reservationModel.findNotificationDataById.mockResolvedValue(dados);
    enviarEmail.mockResolvedValue({ enviado: true });
  });

  describe('processarNotificacoes', () => {
    it.each([
      ['RESERVATION_REQUESTED', 'reserva-recebida'],
      ['RESERVATION_APPROVED', 'reserva-aprovada'],
      ['RESERVATION_REJECTED', 'reserva-rejeitada'],
      ['RESERVATION_CANCELLED', 'reserva-cancelada'],
    ])('envia o email do evento %s e marca como enviado', async (eventType, tipo) => {
      outbox.reserveAvailable.mockResolvedValue([evento({ event_type: eventType })]);

      await expect(notificationService.processarNotificacoes()).resolves.toEqual({
        enviados: 1,
        falhas: 0,
      });

      expect(outbox.reserveAvailable).toHaveBeenCalledWith(connection, {
        limit: 20,
        reservationId: undefined,
      });
      expect(reservationModel.findNotificationDataById).toHaveBeenCalledWith(8);
      expect(enviarEmail).toHaveBeenCalledWith({ para: dados.docente_email, tipo, dados });
      expect(outbox.markSent).toHaveBeenCalledWith(connection, 50, INICIO);
      expect(outbox.recordFailure).not.toHaveBeenCalled();
    });

    it('não faz nada quando a fila está vazia', async () => {
      outbox.reserveAvailable.mockResolvedValue([]);

      await expect(
        notificationService.processarNotificacoes({ limite: 5, reservaId: 8 }),
      ).resolves.toEqual({ enviados: 0, falhas: 0 });

      expect(outbox.reserveAvailable).toHaveBeenCalledWith(connection, {
        limit: 5,
        reservationId: 8,
      });
      expect(enviarEmail).not.toHaveBeenCalled();
    });

    it('não avisa o docente quando é ele mesmo quem cancela, mas tira o evento da fila', async () => {
      outbox.reserveAvailable.mockResolvedValue([
        evento({ event_type: 'RESERVATION_CANCELLED', actor_id: 3 }),
      ]);

      await notificationService.processarNotificacoes();

      expect(enviarEmail).not.toHaveBeenCalled();
      expect(outbox.markSent).toHaveBeenCalledWith(connection, 50, INICIO);
    });

    it('avisa o docente no cancelamento quando o autor não é mais conhecido', async () => {
      outbox.reserveAvailable.mockResolvedValue([
        evento({ event_type: 'RESERVATION_CANCELLED', actor_id: null }),
      ]);

      await notificationService.processarNotificacoes();

      expect(enviarEmail).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['tipo de evento desconhecido', evento({ event_type: 'OUTRO_EVENTO' }), dados],
      ['reserva que não existe mais', evento(), null],
      ['docente sem email', evento(), { ...dados, docente_email: null }],
    ])('tira da fila sem enviar: %s', async (_caso, item, dadosDaReserva) => {
      outbox.reserveAvailable.mockResolvedValue([item]);
      reservationModel.findNotificationDataById.mockResolvedValue(dadosDaReserva);

      await expect(notificationService.processarNotificacoes()).resolves.toEqual({
        enviados: 1,
        falhas: 0,
      });

      expect(enviarEmail).not.toHaveBeenCalled();
      expect(outbox.markSent).toHaveBeenCalledTimes(1);
    });

    it('reagenda o evento quando o envio falha e segue para os próximos', async () => {
      const log = silenciarLogDeErro();
      const erro = new Error('ECONNREFUSED');
      outbox.reserveAvailable.mockResolvedValue([
        evento({ id: 50, attempts: 3 }),
        evento({ id: 51 }),
      ]);
      enviarEmail.mockRejectedValueOnce(erro).mockResolvedValueOnce({ enviado: true });

      await expect(notificationService.processarNotificacoes()).resolves.toEqual({
        enviados: 1,
        falhas: 1,
      });

      // 3ª tentativa: espera 4 minutos antes da próxima.
      expect(outbox.recordFailure).toHaveBeenCalledWith(connection, 50, erro, 240, INICIO);
      expect(outbox.markSent).toHaveBeenCalledTimes(1);
      expect(outbox.markSent).toHaveBeenCalledWith(connection, 51, INICIO);
      expect(log).toHaveBeenCalledWith(expect.stringContaining('notificação 50'), erro);
    });

    it('não interrompe o lote se nem o reagendamento funcionar', async () => {
      const log = silenciarLogDeErro();
      outbox.reserveAvailable.mockResolvedValue([evento({ id: 50 }), evento({ id: 51 })]);
      enviarEmail.mockRejectedValueOnce(new Error('ECONNREFUSED'));
      outbox.recordFailure.mockRejectedValueOnce(new Error('banco fora do ar'));

      await expect(notificationService.processarNotificacoes()).resolves.toEqual({
        enviados: 1,
        falhas: 1,
      });

      expect(log).toHaveBeenCalledWith(
        'Falha ao reagendar a notificação 50:',
        expect.objectContaining({ message: 'banco fora do ar' }),
      );
    });
  });

  describe('atrasoDaTentativa', () => {
    it('dobra a espera a cada tentativa, até 1 hora', () => {
      expect([1, 2, 3, 4, 7, 8, 50].map(notificationService.atrasoDaTentativa)).toEqual([
        60, 120, 240, 480, 3600, 3600, 3600,
      ]);
    });

    it('trata valores inválidos como primeira tentativa', () => {
      expect(notificationService.atrasoDaTentativa(0)).toBe(60);
      expect(notificationService.atrasoDaTentativa(undefined)).toBe(60);
    });
  });

  describe('iniciarNotificacoes', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      outbox.reserveAvailable.mockResolvedValue([]);
    });

    afterEach(() => {
      jest.useRealTimers();
      delete process.env.NOTIFICACOES_INTERVALO_SEG;
    });

    it('processa a fila a cada 15 segundos por padrão e para quando pedido', async () => {
      const parar = notificationService.iniciarNotificacoes();

      expect(outbox.reserveAvailable).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(15_000);
      expect(outbox.reserveAvailable).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(15_000);
      expect(outbox.reserveAvailable).toHaveBeenCalledTimes(2);

      parar();
      await jest.advanceTimersByTimeAsync(60_000);
      expect(outbox.reserveAvailable).toHaveBeenCalledTimes(2);
    });

    it('usa o intervalo do NOTIFICACOES_INTERVALO_SEG', async () => {
      process.env.NOTIFICACOES_INTERVALO_SEG = '2';
      const parar = notificationService.iniciarNotificacoes();

      await jest.advanceTimersByTimeAsync(2_000);
      expect(outbox.reserveAvailable).toHaveBeenCalledTimes(1);
      parar();
    });

    it.each(['0', '-5', 'abc'])('não liga o processamento com intervalo "%s"', async (valor) => {
      process.env.NOTIFICACOES_INTERVALO_SEG = valor;
      const parar = notificationService.iniciarNotificacoes();

      await jest.advanceTimersByTimeAsync(120_000);
      expect(outbox.reserveAvailable).not.toHaveBeenCalled();
      expect(() => parar()).not.toThrow();
    });

    it('não começa um ciclo novo enquanto o anterior não terminou', async () => {
      let liberar;
      outbox.reserveAvailable.mockReturnValueOnce(
        new Promise((resolve) => {
          liberar = () => resolve([]);
        }),
      );
      const parar = notificationService.iniciarNotificacoes();

      await jest.advanceTimersByTimeAsync(45_000);
      expect(outbox.reserveAvailable).toHaveBeenCalledTimes(1);

      liberar();
      await jest.advanceTimersByTimeAsync(15_000);
      expect(outbox.reserveAvailable).toHaveBeenCalledTimes(2);
      parar();
    });

    it('um erro num ciclo vai para o log e não derruba os próximos', async () => {
      const log = silenciarLogDeErro();
      outbox.reserveAvailable.mockRejectedValueOnce(new Error('banco fora do ar'));
      const parar = notificationService.iniciarNotificacoes();

      await jest.advanceTimersByTimeAsync(15_000);
      expect(log).toHaveBeenCalledWith(
        'Falha ao processar as notificações pendentes:',
        expect.objectContaining({ message: 'banco fora do ar' }),
      );

      await jest.advanceTimersByTimeAsync(15_000);
      expect(outbox.reserveAvailable).toHaveBeenCalledTimes(2);
      parar();
    });
  });
});
