import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/notificacaoModel.js', () => ({
  insert: jest.fn(),
  insertMany: jest.fn(),
  findByUsuario: jest.fn(),
  countUnread: jest.fn(),
  markAsRead: jest.fn(),
  markAllAsRead: jest.fn(),
  findDestinatariosReserva: jest.fn(),
  findReservaResumo: jest.fn(),
}));

const notificacaoModel = await import('../../../src/models/notificacaoModel.js');
const service = await import('../../../src/services/notificacaoService.js');

describe('notificacaoService', () => {
  const conn = {};

  it('lista notificações e contagem de não lidas do usuário na unidade', async () => {
    const lista = [{ id: 1, titulo: 'Reserva aprovada', lida: false }];
    notificacaoModel.findByUsuario.mockResolvedValueOnce(lista);
    notificacaoModel.countUnread.mockResolvedValueOnce(1);

    const res = await service.listMinhasNotificacoes({ usuario_id: 5, unidade_id: 2, limit: 20 });

    expect(res).toEqual({ notificacoes: lista, nao_lidas: 1 });
    expect(notificacaoModel.findByUsuario).toHaveBeenCalledWith({
      usuario_id: 5,
      unidade_id: 2,
      limit: 20,
    });
  });

  it('marca notificação como lida e retorna 404 se não pertencer ao usuário/unidade', async () => {
    await expect(service.marcarComoLida('abc', { usuario_id: 5 })).rejects.toMatchObject({
      status: 400,
    });

    notificacaoModel.markAsRead.mockResolvedValueOnce(null);
    await expect(
      service.marcarComoLida(99, { usuario_id: 5, unidade_id: 1 }),
    ).rejects.toMatchObject({
      status: 404,
    });

    const lida = { id: 10, lida: true };
    notificacaoModel.markAsRead.mockResolvedValueOnce(lida);
    await expect(service.marcarComoLida(10, { usuario_id: 5, unidade_id: 1 })).resolves.toBe(lida);
  });

  it('marca todas as notificações como lidas', async () => {
    notificacaoModel.markAllAsRead.mockResolvedValueOnce(4);
    await expect(service.marcarTodasComoLidas({ usuario_id: 5, unidade_id: 1 })).resolves.toEqual({
      atualizadas: 4,
    });
  });

  it('gera notificações para técnicos e coordenação ao solicitar reserva', async () => {
    notificacaoModel.findDestinatariosReserva.mockResolvedValueOnce([
      { id: 2, perfil: 'TECNICO' },
      { id: 1, perfil: 'COORDENACAO' },
    ]);
    notificacaoModel.insertMany.mockResolvedValueOnce(2);

    await service.notificarReservaSolicitada(conn, {
      reservation: { id: 10, codigo: 'SAU-2026-00010' },
      area_id: 1,
      unidade_id: 1,
    });

    expect(notificacaoModel.insertMany).toHaveBeenCalledWith(conn, [
      expect.objectContaining({
        usuario_id: 2,
        tipo: 'RESERVA_SOLICITADA',
        link: '/painel/tecnico/aprovacoes',
      }),
      expect.objectContaining({
        usuario_id: 1,
        tipo: 'RESERVA_SOLICITADA',
        link: '/painel/coordenacao/aprovacoes',
      }),
    ]);
  });

  it('notifica docente sobre aprovação, rejeição e cancelamento', async () => {
    notificacaoModel.findReservaResumo.mockResolvedValue({
      id: 10,
      codigo: 'SAU-2026-00010',
      docente_id: 3,
      unidade_id: 1,
      laboratorio_nome: 'Anatomia 1',
    });
    notificacaoModel.insert.mockResolvedValue(1);

    await service.notificarStatusReserva(conn, { reservationId: 10, status: 'APROVADA' });
    expect(notificacaoModel.insert).toHaveBeenCalledWith(
      conn,
      expect.objectContaining({ usuario_id: 3, tipo: 'RESERVA_APROVADA' }),
    );

    await service.notificarStatusReserva(conn, {
      reservationId: 10,
      status: 'REJEITADA',
      justificativa: 'Manutenção',
    });
    expect(notificacaoModel.insert).toHaveBeenCalledWith(
      conn,
      expect.objectContaining({
        usuario_id: 3,
        tipo: 'RESERVA_REJEITADA',
        mensagem: expect.stringContaining('Manutenção'),
      }),
    );

    await service.notificarStatusReserva(conn, { reservationId: 10, status: 'CANCELADA' });
    expect(notificacaoModel.insert).toHaveBeenCalledWith(
      conn,
      expect.objectContaining({ usuario_id: 3, tipo: 'RESERVA_CANCELADA' }),
    );
  });

  it('notifica docentes sobre solicitação e resposta de troca', async () => {
    notificacaoModel.insert.mockResolvedValue(1);

    await service.notificarTrocaSolicitada(conn, {
      destinatario_id: 8,
      unidade_id: 1,
      tipo: 'MUTUA',
      data: '2026-12-01',
      hora_inicio: '18:30:00',
    });
    expect(notificacaoModel.insert).toHaveBeenCalledWith(
      conn,
      expect.objectContaining({ usuario_id: 8, tipo: 'TROCA_SOLICITADA' }),
    );

    await service.notificarTrocaRespondida(conn, {
      solicitante_id: 7,
      destinatario_id: 8,
      unidade_id: 1,
      status: 'ACEITA',
    });
    expect(notificacaoModel.insert).toHaveBeenCalledWith(
      conn,
      expect.objectContaining({ usuario_id: 7, tipo: 'TROCA_ACEITA' }),
    );

    await service.notificarTrocaRespondida(conn, {
      solicitante_id: 7,
      destinatario_id: 8,
      unidade_id: 1,
      status: 'CANCELADA',
    });
    expect(notificacaoModel.insert).toHaveBeenCalledWith(
      conn,
      expect.objectContaining({ usuario_id: 8, tipo: 'TROCA_CANCELADA' }),
    );

    await service.notificarTrocaRespondida(conn, {
      solicitante_id: 7,
      destinatario_id: 8,
      unidade_id: 1,
      status: 'RECUSADA',
    });
    expect(notificacaoModel.insert).toHaveBeenCalledWith(
      conn,
      expect.objectContaining({ usuario_id: 7, tipo: 'TROCA_RECUSADA' }),
    );

    // Ignora silenciosamente quando não há destinatários ou resumo, ou quando ocorre erro no banco
    notificacaoModel.findDestinatariosReserva.mockResolvedValueOnce([]);
    await service.notificarReservaSolicitada(conn, { reservation: { id: 1 }, area_id: 1 });
    notificacaoModel.findDestinatariosReserva.mockRejectedValueOnce(new Error('err'));
    await service.notificarReservaSolicitada(conn, { reservation: {}, area_id: 1 });

    notificacaoModel.findReservaResumo.mockResolvedValueOnce(null);
    await service.notificarStatusReserva(conn, { reservationId: 99, status: 'APROVADA' });
    notificacaoModel.findReservaResumo.mockResolvedValueOnce({
      id: 11,
      docente_id: 3,
      codigo: null,
      laboratorio_nome: null,
    });
    await service.notificarStatusReserva(conn, { reservationId: 11, status: 'REJEITADA' });
    await service.notificarStatusReserva(conn, { reservationId: 11, status: 'OUTRO' });

    await service.notificarTrocaSolicitada(conn, {
      destinatario_id: 8,
      tipo: 'CESSAO',
    });
    await service.notificarTrocaSolicitada(conn, { destinatario_id: null });
    await service.notificarTrocaRespondida(conn, { solicitante_id: null, status: 'ACEITA' });
    await service.notificarTrocaRespondida(conn, { solicitante_id: 1, status: 'OUTRO' });
  });
});
