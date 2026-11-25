import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
  findAuthContextById: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/notificacaoModel.js', () => ({
  insert: jest.fn(),
  insertMany: jest.fn(),
  findByUsuario: jest.fn(),
  countUnread: jest.fn(),
  markAsRead: jest.fn(),
  markAllAsRead: jest.fn(),
  findDestinatariosReserva: jest.fn(),
  findReservaResumo: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const notificacaoModel = await import('../../src/models/notificacaoModel.js');
const { default: app } = await import('../../src/app.js');

function authAs(id = 3, perfil = 'DOCENTE', unidade_id = 1) {
  const user = {
    id,
    unidade_id,
    perfil,
    area_id: 1,
    timezone: 'America/Maceio',
    vinculo_ativo: 1,
    ativo: 1,
    must_change_password: 0,
    anonimizado_em: null,
  };
  userModel.findActiveById.mockResolvedValue(user);
  userModel.findAuthContextById.mockResolvedValue(user);
  return bearer({ id, perfil });
}

describe('Notificações API', () => {
  it('GET /api/notificacoes exige autenticação (401) e isola por usuário e unidade', async () => {
    const unauth = await request(app).get('/api/notificacoes');
    expect(unauth.status).toBe(401);

    const token = authAs(3, 'DOCENTE', 2);
    notificacaoModel.findByUsuario.mockResolvedValueOnce([
      { id: 1, usuario_id: 3, unidade_id: 2, titulo: 'Reserva aprovada', lida: false },
    ]);
    notificacaoModel.countUnread.mockResolvedValueOnce(1);

    const res = await request(app).get('/api/notificacoes').set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      notificacoes: [
        { id: 1, usuario_id: 3, unidade_id: 2, titulo: 'Reserva aprovada', lida: false },
      ],
      nao_lidas: 1,
    });
    expect(notificacaoModel.findByUsuario).toHaveBeenCalledWith({
      usuario_id: 3,
      unidade_id: 2,
      limit: 30,
    });
  });

  it('PATCH /api/notificacoes/:id marca como lida e retorna 404 para outro usuário', async () => {
    const token = authAs(3, 'DOCENTE', 1);
    notificacaoModel.markAsRead.mockResolvedValueOnce(null);

    const notFound = await request(app).patch('/api/notificacoes/999').set('Authorization', token);
    expect(notFound.status).toBe(404);

    notificacaoModel.markAsRead.mockResolvedValueOnce({ id: 5, lida: true });
    const ok = await request(app).patch('/api/notificacoes/5').set('Authorization', token);
    expect(ok.status).toBe(200);
    expect(ok.body.data.lida).toBe(true);
  });

  it('PATCH /api/notificacoes/marcar-todas-lidas marca todas do usuário na unidade', async () => {
    const token = authAs(2, 'TECNICO', 1);
    notificacaoModel.markAllAsRead.mockResolvedValueOnce(3);

    const res = await request(app)
      .patch('/api/notificacoes/marcar-todas-lidas')
      .set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ atualizadas: 3 });
    expect(notificacaoModel.markAllAsRead).toHaveBeenCalledWith({
      usuario_id: 2,
      unidade_id: 1,
    });
  });

  it('retorna 400 para ID inválido e 500 em erro inesperado', async () => {
    const token = authAs(3, 'DOCENTE', 1);

    const badId = await request(app).patch('/api/notificacoes/abc').set('Authorization', token);
    expect(badId.status).toBe(400);

    jest.spyOn(console, 'error').mockImplementation(() => {});
    notificacaoModel.findByUsuario.mockRejectedValueOnce(new Error('DB error'));
    const errList = await request(app).get('/api/notificacoes').set('Authorization', token);
    expect(errList.status).toBe(500);
  });
});
