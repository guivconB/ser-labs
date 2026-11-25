import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/config/db.js', () => ({
  query: jest.fn(),
  default: {},
}));

const { query } = await import('../../../src/config/db.js');
const model = await import('../../../src/models/notificacaoModel.js');

describe('notificacaoModel', () => {
  beforeEach(() => {
    query.mockReset();
  });

  it('insert e insertMany funcionam com connection.execute e com query()', async () => {
    const conn = { execute: jest.fn().mockResolvedValue([{ insertId: 42, affectedRows: 2 }]) };

    await expect(
      model.insert(conn, {
        usuario_id: 3,
        unidade_id: 1,
        tipo: 'RESERVA_APROVADA',
        titulo: 'Aprovada',
        mensagem: 'Sua reserva foi aprovada',
        link: '/painel/docente',
      }),
    ).resolves.toBe(42);

    query.mockResolvedValueOnce({ insertId: 43 });
    await expect(
      model.insert(null, {
        usuario_id: 3,
        tipo: 'RESERVA_APROVADA',
        titulo: 'Aprovada',
        mensagem: 'Ok',
      }),
    ).resolves.toBe(43);

    await expect(model.insertMany(conn, [])).resolves.toBe(0);
    await expect(
      model.insertMany(conn, [
        { usuario_id: 1, unidade_id: 1, tipo: 'A', titulo: 'T1', mensagem: 'M1' },
        { usuario_id: 2, tipo: 'A', titulo: 'T2', mensagem: 'M2', link: '/x' },
      ]),
    ).resolves.toBe(2);
  });

  it('findByUsuario e countUnread filtram por usuario_id e unidade_id', async () => {
    query
      .mockResolvedValueOnce([{ id: 1, lida: 0 }])
      .mockResolvedValueOnce([{ id: 2, lida: 1 }])
      .mockResolvedValueOnce([{ total: 3 }])
      .mockResolvedValueOnce([{ total: 1 }]);

    const listUnit = await model.findByUsuario({ usuario_id: 5, unidade_id: 2, limit: 10 });
    expect(listUnit).toEqual([{ id: 1, lida: false }]);

    const listAll = await model.findByUsuario({ usuario_id: 5 });
    expect(listAll).toEqual([{ id: 2, lida: true }]);

    await expect(model.countUnread({ usuario_id: 5, unidade_id: 2 })).resolves.toBe(3);
    await expect(model.countUnread({ usuario_id: 5 })).resolves.toBe(1);
  });

  it('markAsRead e markAllAsRead atualizam notificações do usuário', async () => {
    query
      .mockResolvedValueOnce({ affectedRows: 0 })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce([{ id: 9, lida: 1 }])
      .mockResolvedValueOnce({ affectedRows: 4 });

    await expect(model.markAsRead(99, { usuario_id: 5, unidade_id: 1 })).resolves.toBeNull();
    await expect(model.markAsRead(9, { usuario_id: 5 })).resolves.toEqual({ id: 9, lida: true });
    await expect(model.markAllAsRead({ usuario_id: 5, unidade_id: 1 })).resolves.toBe(4);
  });

  it('findDestinatariosReserva e findReservaResumo consultam destinatários e resumo', async () => {
    const conn = {
      execute: jest
        .fn()
        .mockResolvedValueOnce([[{ id: 2, perfil: 'TECNICO' }]])
        .mockResolvedValueOnce([[{ id: 10, codigo: 'SAU-1', docente_id: 3 }]]),
    };

    await expect(
      model.findDestinatariosReserva(conn, { unidade_id: 1, area_id: 1 }),
    ).resolves.toEqual([{ id: 2, perfil: 'TECNICO' }]);

    await expect(model.findReservaResumo(conn, 10)).resolves.toEqual({
      id: 10,
      codigo: 'SAU-1',
      docente_id: 3,
    });
  });
});
