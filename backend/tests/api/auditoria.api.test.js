import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/config/db.js', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(async (work) => await work({ execute: jest.fn(), query: jest.fn() })),
  default: {},
}));

jest.unstable_mockModule('../../src/models/auditLogModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findPaginated: jest.fn(),
  findForExport: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
  findUserUnitLink: jest.fn(),
  findUserUnits: jest.fn(),
  findById: jest.fn(),
  updateById: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/unidadeModel.js', () => ({
  findByUsuario: jest.fn(),
  findByCoordenacao: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  countFutureActiveReservations: jest.fn(),
  countActiveUserLinks: jest.fn(),
  findVinculos: jest.fn(),
  upsertVinculo: jest.fn(),
  deactivateVinculo: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/instituicaoModel.js', () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  countActiveUnidades: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/laboratorioModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  findEquipamentos: jest.fn(),
  updateById: jest.fn(),
  deactivateById: jest.fn(),
  reactivateById: jest.fn(),
  availability: jest.fn(),
  availabilityRules: jest.fn(),
  findLiveStatus: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/reservationModel.js', () => ({
  cancelById: jest.fn(),
  findById: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/notificationOutboxModel.js', () => ({
  insert: jest.fn(),
}));

jest.unstable_mockModule('../../src/services/notificacaoService.js', () => ({
  notificarStatusReserva: jest.fn(),
}));

const { withTransaction } = await import('../../src/config/db.js');
const auditLogModel = await import('../../src/models/auditLogModel.js');
const userModel = await import('../../src/models/userModel.js');
const unidadeModel = await import('../../src/models/unidadeModel.js');
const instituicaoModel = await import('../../src/models/instituicaoModel.js');
const laboratorioModel = await import('../../src/models/laboratorioModel.js');
const reservationModel = await import('../../src/models/reservationModel.js');
const { default: app } = await import('../../src/app.js');
const { default: swaggerSpec } = await import('../../src/docs/swaggerConfig.js');

const ADMIN = { id: 99, perfil: 'ADMIN' };
const COORD = { id: 1, perfil: 'COORDENACAO' };
const TECNICO = { id: 2, perfil: 'TECNICO' };
const DOCENTE = { id: 3, perfil: 'DOCENTE' };

function setupAuthMocks() {
  userModel.findActiveById.mockImplementation(async (id) => {
    const num = Number(id);
    const perfil =
      num === 99 ? 'ADMIN' : num === 1 ? 'COORDENACAO' : num === 2 ? 'TECNICO' : 'DOCENTE';
    return {
      id: num,
      unidade_id: 1,
      perfil,
      area_id: num === 2 ? 1 : null,
      ativo: 1,
      must_change_password: 0,
    };
  });

  userModel.findUserUnitLink.mockImplementation(async (uid, unidadeId) => {
    const u = Number(uid);
    const un = Number(unidadeId);
    if (u === 1 && un === 1) {
      return { usuario_id: 1, unidade_id: 1, perfil: 'COORDENACAO', timezone: 'America/Maceio' };
    }
    if (u === 2 && un === 1) {
      return {
        usuario_id: 2,
        unidade_id: 1,
        perfil: 'TECNICO',
        area_id: 1,
        timezone: 'America/Maceio',
      };
    }
    if (u === 3 && un === 1) {
      return { usuario_id: 3, unidade_id: 1, perfil: 'DOCENTE', timezone: 'America/Maceio' };
    }
    return null;
  });

  unidadeModel.findById.mockImplementation(async (id) => {
    if (Number(id) === 1 || Number(id) === 2) {
      return {
        id: Number(id),
        instituicao_id: 1,
        codigo: Number(id) === 1 ? 'AJU' : 'MAO',
        nome: Number(id) === 1 ? 'Unidade Aracaju' : 'Unidade Manaus',
        cidade: Number(id) === 1 ? 'Aracaju' : 'Manaus',
        uf: Number(id) === 1 ? 'SE' : 'AM',
        timezone: Number(id) === 1 ? 'America/Maceio' : 'America/Manaus',
        ativo: true,
      };
    }
    return null;
  });

  unidadeModel.findByCoordenacao.mockResolvedValue([
    { id: 1, codigo: 'AJU', nome: 'Unidade Aracaju', ativo: true },
  ]);
}

describe('API GET /api/auditoria (#37)', () => {
  beforeEach(() => {
    setupAuthMocks();
  });

  it('retorna 401 sem token e 403 para DOCENTE e TECNICO', async () => {
    await request(app).get('/api/auditoria').expect(401);
    await request(app).get('/api/auditoria').set('Authorization', bearer(DOCENTE)).expect(403);
    await request(app).get('/api/auditoria').set('Authorization', bearer(TECNICO)).expect(403);
  });

  it('ADMIN sem X-Unidade-Id consulta todas as unidades e vê registros de ADMIN', async () => {
    auditLogModel.findPaginated.mockResolvedValue({
      items: [
        {
          id: 10,
          unidade_id: 2,
          unidade_codigo: 'MAO',
          unidade_nome: 'Unidade Manaus',
          usuario_id: 99,
          usuario_nome: 'Admin Global',
          acao: 'CREATE_UNIDADE',
          entidade: 'unidades',
          entidade_id: 2,
          detalhes: { codigo: 'MAO', timezone: 'America/Manaus', ativo: true },
          criado_em: '2026-12-03T12:00:00.000Z',
        },
      ],
      total: 1,
    });

    const res = await request(app)
      .get('/api/auditoria')
      .set('Authorization', bearer(ADMIN))
      .expect(200);

    expect(res.body.data).toHaveLength(1);
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 1, total_pages: 1 });
    expect(auditLogModel.findPaginated).toHaveBeenCalledWith(
      expect.objectContaining({
        unidadeIds: null,
        ocultarAdmin: false,
        page: 1,
        limit: 20,
      }),
    );
  });

  it('ADMIN respeita X-Unidade-Id ou query unidade_id quando enviados', async () => {
    auditLogModel.findPaginated.mockResolvedValue({ items: [], total: 0 });

    await request(app)
      .get('/api/auditoria')
      .set('Authorization', bearer(ADMIN))
      .set('X-Unidade-Id', '2')
      .expect(200);

    expect(auditLogModel.findPaginated).toHaveBeenCalledWith(
      expect.objectContaining({
        unidadeIds: [2],
        ocultarAdmin: false,
      }),
    );

    await request(app)
      .get('/api/auditoria?unidade_id=3')
      .set('Authorization', bearer(ADMIN))
      .expect(200);

    expect(auditLogModel.findPaginated).toHaveBeenLastCalledWith(
      expect.objectContaining({
        unidadeIds: [3],
        ocultarAdmin: false,
      }),
    );
  });

  it('COORDENACAO sem X-Unidade-Id usa as unidades vinculadas (e fallback quando lista vazia)', async () => {
    auditLogModel.findPaginated.mockResolvedValue({ items: [], total: 0 });

    await request(app)
      .get('/api/auditoria?unidade_id=1')
      .set('Authorization', bearer(COORD))
      .expect(200);
    expect(auditLogModel.findPaginated).toHaveBeenLastCalledWith(
      expect.objectContaining({ unidadeIds: [1], ocultarAdmin: true }),
    );

    unidadeModel.findByCoordenacao.mockResolvedValueOnce([]);
    await request(app).get('/api/auditoria').set('Authorization', bearer(COORD)).expect(200);
    expect(auditLogModel.findPaginated).toHaveBeenLastCalledWith(
      expect.objectContaining({ unidadeIds: [1], ocultarAdmin: true }),
    );
  });

  it('COORDENACAO vê somente a própria unidade e oculta registros de ADMIN', async () => {
    auditLogModel.findPaginated.mockResolvedValue({
      items: [
        {
          id: 5,
          unidade_id: 1,
          unidade_codigo: 'AJU',
          unidade_nome: 'Unidade Aracaju',
          usuario_id: 1,
          usuario_nome: 'Usuário anonimizado',
          acao: 'UPDATE_USER',
          entidade: 'usuarios',
          entidade_id: 8,
          detalhes: { campos_alterados: ['nome'] },
          criado_em: '2026-12-03T11:00:00.000Z',
        },
      ],
      total: 1,
    });

    const res = await request(app)
      .get(
        '/api/auditoria?de=2026-12-01&ate=2026-12-03&acao=update_user&entidade=usuarios&usuario_id=1&page=1&limit=200',
      )
      .set('Authorization', bearer(COORD))
      .set('X-Unidade-Id', '1')
      .expect(200);

    expect(res.body.data[0].usuario_nome).toBe('Usuário anonimizado');
    expect(res.body.pagination.limit).toBe(100);
    expect(auditLogModel.findPaginated).toHaveBeenCalledWith({
      unidadeIds: [1],
      deSql: '2026-12-01 00:00:00',
      ateExclusiveSql: '2026-12-04 00:00:00',
      acao: 'UPDATE_USER',
      entidade: 'usuarios',
      resultado: null,
      usuarioId: 1,
      ocultarAdmin: true,
      page: 1,
      limit: 100,
    });
  });

  it('filtra por resultado (SUCESSO/FALHA) e retorna 400 para resultado inválido', async () => {
    auditLogModel.findPaginated.mockResolvedValue({ items: [], total: 0 });

    await request(app)
      .get('/api/auditoria?resultado=falha')
      .set('Authorization', bearer(ADMIN))
      .expect(200);

    expect(auditLogModel.findPaginated).toHaveBeenLastCalledWith(
      expect.objectContaining({ resultado: 'FALHA' }),
    );

    await request(app)
      .get('/api/auditoria?resultado=INVALIDO')
      .set('Authorization', bearer(ADMIN))
      .expect(400);
  });

  it('COORDENACAO recebe 403 ao tentar consultar outra unidade por header ou query', async () => {
    await request(app)
      .get('/api/auditoria')
      .set('Authorization', bearer(COORD))
      .set('X-Unidade-Id', '2')
      .expect(403);

    await request(app)
      .get('/api/auditoria?unidade_id=2')
      .set('Authorization', bearer(COORD))
      .expect(403);
  });

  it('retorna 400 para filtros ou paginação inválidos e 500 em erro inesperado', async () => {
    await request(app)
      .get('/api/auditoria?de=2026-12-10&ate=2026-12-01')
      .set('Authorization', bearer(ADMIN))
      .expect(400);

    await request(app)
      .get('/api/auditoria?page=abc')
      .set('Authorization', bearer(ADMIN))
      .expect(400);

    auditLogModel.findPaginated.mockRejectedValueOnce(new Error('Falha SQL'));
    await request(app).get('/api/auditoria').set('Authorization', bearer(ADMIN)).expect(500);
  });

  it('documenta GET /auditoria e GET /auditoria/export no Swagger com parâmetros e respostas esperados', () => {
    const op = swaggerSpec.paths['/auditoria']?.get;
    expect(op).toBeDefined();
    expect(op.responses).toHaveProperty('200');
    expect(op.responses).toHaveProperty('400');
    expect(op.responses).toHaveProperty('401');
    expect(op.responses).toHaveProperty('403');

    const opExport = swaggerSpec.paths['/auditoria/export']?.get;
    expect(opExport).toBeDefined();
    expect(opExport.responses).toHaveProperty('200');
    expect(opExport.responses).toHaveProperty('400');
    expect(opExport.responses).toHaveProperty('401');
    expect(opExport.responses).toHaveProperty('403');
  });

  describe('GET /api/auditoria/export (#40)', () => {
    it('retorna 401 sem token e 403 para DOCENTE, TECNICO e COORDENACAO em outra unidade', async () => {
      await request(app).get('/api/auditoria/export').expect(401);
      await request(app)
        .get('/api/auditoria/export')
        .set('Authorization', bearer(DOCENTE))
        .expect(403);
      await request(app)
        .get('/api/auditoria/export')
        .set('Authorization', bearer(TECNICO))
        .expect(403);
      await request(app)
        .get('/api/auditoria/export')
        .set('Authorization', bearer(COORD))
        .set('X-Unidade-Id', '2')
        .expect(403);
    });

    it('retorna 400 para filtros inválidos na exportação', async () => {
      await request(app)
        .get('/api/auditoria/export?resultado=INVALIDO')
        .set('Authorization', bearer(ADMIN))
        .expect(400);
    });

    it('exporta CSV com filtros, oculta ADMIN para COORDENACAO e registra EXPORT_AUDITORIA_CSV', async () => {
      auditLogModel.create.mockResolvedValue({ id: 99 });
      auditLogModel.findForExport.mockResolvedValue({
        items: [
          {
            id: 1,
            unidade_codigo: 'AJU',
            unidade_nome: 'Unidade Aracaju',
            unidade_timezone: 'America/Maceio',
            usuario_id: 3,
            usuario_nome: 'Fulano Docente',
            usuario_perfil: 'DOCENTE',
            acao: 'CANCEL_RESERVATION',
            resultado: 'SUCESSO',
            entidade: 'reservas',
            entidade_id: 42,
            entidade_codigo: 'SAU-2026-00042',
            detalhes: { perfil_autor: 'DOCENTE' },
            criado_em: '2026-12-03T05:00:00.000Z',
          },
        ],
        truncated: true,
      });

      const res = await request(app)
        .get('/api/auditoria/export?acao=cancel_reservation&resultado=sucesso')
        .set('Authorization', bearer(COORD))
        .set('X-Unidade-Id', '1')
        .expect(200);

      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.headers['content-disposition']).toMatch(/historico-atividades-.*\.csv/);
      expect(res.headers['x-audit-export-truncated']).toBe('true');
      expect(res.text).toContain('SAU-2026-00042');
      expect(res.text).toContain('03/12/2026 02:00');
      expect(auditLogModel.findForExport).toHaveBeenCalledWith(
        expect.objectContaining({
          unidadeIds: [1],
          acao: 'CANCEL_RESERVATION',
          resultado: 'SUCESSO',
          ocultarAdmin: true,
        }),
      );
      expect(auditLogModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: 'EXPORT_AUDITORIA_CSV',
          perfil: 'COORDENACAO',
          resultado: 'SUCESSO',
          entidade: 'auditoria',
        }),
      );
    });

    it('ADMIN exporta CSV de todas as unidades sem ocultar ADMIN', async () => {
      auditLogModel.create.mockResolvedValue({ id: 100 });
      auditLogModel.findForExport.mockResolvedValue({ items: [], truncated: false });

      const res = await request(app)
        .get('/api/auditoria/export')
        .set('Authorization', bearer(ADMIN))
        .expect(200);

      expect(res.headers['x-audit-export-truncated']).toBe('false');
      expect(auditLogModel.findForExport).toHaveBeenCalledWith(
        expect.objectContaining({ unidadeIds: null, ocultarAdmin: false }),
      );
    });
  });
});

describe('Gravação da trilha de auditoria nas novas ações (#37)', () => {
  beforeEach(() => {
    setupAuthMocks();
    auditLogModel.create.mockResolvedValue({ id: 1 });
  });

  it('PUT /api/users/:id grava UPDATE_USER sem dados pessoais e não falha se auditoria falhar', async () => {
    userModel.findById.mockResolvedValue({
      id: 10,
      nome: 'Maria Antiga',
      email: 'maria@serlabs.edu.br',
      perfil: 'DOCENTE',
      unidade_id: 1,
      ativo: 1,
      anonimizado_em: null,
    });
    userModel.updateById.mockResolvedValue({
      id: 10,
      nome: 'Maria Nova',
      email: 'maria.nova@serlabs.edu.br',
      perfil: 'DOCENTE',
      unidade_id: 1,
      ativo: 1,
    });
    auditLogModel.create.mockRejectedValueOnce(new Error('Auditoria offline'));

    await request(app)
      .put('/api/users/10')
      .set('Authorization', bearer(COORD))
      .send({ nome: 'Maria Nova', email: 'maria.nova@serlabs.edu.br' })
      .expect(200);

    expect(auditLogModel.create).toHaveBeenCalledWith({
      unidade_id: 1,
      usuario_id: 1,
      perfil: 'COORDENACAO',
      acao: 'UPDATE_USER',
      resultado: 'SUCESSO',
      entidade: 'usuarios',
      entidade_id: 10,
      detalhes: { campos_alterados: ['nome', 'email'] },
    });
    expect(JSON.stringify(auditLogModel.create.mock.calls[0])).not.toContain('Maria');
    expect(JSON.stringify(auditLogModel.create.mock.calls[0])).not.toContain('maria.nova');
  });

  it('unidades (criar, editar, desativar) e vínculos (criar, editar, remover) gravam auditoria', async () => {
    unidadeModel.create.mockResolvedValue({
      id: 5,
      instituicao_id: 1,
      codigo: 'REC',
      nome: 'Recife',
      cidade: 'Recife',
      uf: 'PE',
      timezone: 'America/Recife',
      ativo: true,
    });
    await request(app)
      .post('/api/unidades')
      .set('Authorization', bearer(ADMIN))
      .send({
        codigo: 'REC',
        nome: 'Recife',
        cidade: 'Recife',
        uf: 'PE',
        timezone: 'America/Recife',
      })
      .expect(201);

    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CREATE_UNIDADE',
        entidade: 'unidades',
        entidade_id: 5,
        unidade_id: 5,
        usuario_id: 99,
      }),
    );

    unidadeModel.updateById.mockResolvedValueOnce({
      id: 2,
      instituicao_id: 1,
      codigo: 'MAO',
      nome: 'Unidade Manaus',
      cidade: 'Manaus',
      uf: 'AM',
      timezone: 'America/Sao_Paulo',
      ativo: true,
    });
    await request(app)
      .put('/api/unidades/2')
      .set('Authorization', bearer(ADMIN))
      .send({
        codigo: 'MAO',
        nome: 'Unidade Manaus',
        cidade: 'Manaus',
        uf: 'AM',
        timezone: 'America/Sao_Paulo',
      })
      .expect(200);

    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'UPDATE_UNIDADE',
        entidade: 'unidades',
        entidade_id: 2,
        detalhes: {
          campos_alterados: ['timezone'],
          alteracoes: { timezone: { antes: 'America/Manaus', depois: 'America/Sao_Paulo' } },
        },
      }),
    );

    unidadeModel.countFutureActiveReservations.mockResolvedValueOnce(0);
    unidadeModel.countActiveUserLinks.mockResolvedValueOnce(0);
    unidadeModel.updateById.mockResolvedValueOnce({
      id: 2,
      instituicao_id: 1,
      codigo: 'MAO',
      nome: 'Unidade Manaus',
      cidade: 'Manaus',
      uf: 'AM',
      timezone: 'America/Manaus',
      ativo: false,
    });
    await request(app)
      .put('/api/unidades/2')
      .set('Authorization', bearer(ADMIN))
      .send({
        codigo: 'MAO',
        nome: 'Unidade Manaus',
        cidade: 'Manaus',
        uf: 'AM',
        ativo: false,
      })
      .expect(200);

    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'DEACTIVATE_UNIDADE',
        entidade: 'unidades',
        entidade_id: 2,
        detalhes: {
          campos_alterados: ['ativo'],
          alteracoes: { ativo: { antes: true, depois: false } },
        },
      }),
    );

    userModel.findById.mockResolvedValue({ id: 10, perfil: 'DOCENTE' });
    unidadeModel.upsertVinculo.mockResolvedValue({
      id: 1,
      unidade_id: 1,
      usuario_id: 10,
      perfil: 'DOCENTE',
      area_id: null,
      padrao: false,
      ativo: true,
    });
    await request(app)
      .post('/api/unidades/1/vinculos')
      .set('Authorization', bearer(COORD))
      .send({ usuario_id: 10, perfil: 'DOCENTE' })
      .expect(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CREATE_VINCULO',
        entidade: 'usuario_unidades',
        entidade_id: 10,
        unidade_id: 1,
      }),
    );

    await request(app)
      .put('/api/unidades/1/vinculos/10')
      .set('Authorization', bearer(COORD))
      .send({ perfil: 'TECNICO', area_id: 1 })
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'UPDATE_VINCULO',
        entidade: 'usuario_unidades',
        entidade_id: 10,
        unidade_id: 1,
        detalhes: expect.objectContaining({ perfil: 'TECNICO', area_id: 1 }),
      }),
    );

    unidadeModel.deactivateVinculo.mockResolvedValue(true);
    await request(app)
      .delete('/api/unidades/1/vinculos/10')
      .set('Authorization', bearer(COORD))
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'DELETE_VINCULO',
        entidade: 'usuario_unidades',
        entidade_id: 10,
        unidade_id: 1,
      }),
    );
  });

  it('instituições (criar, editar, desativar) gravam auditoria e não gravam quando operação falha', async () => {
    instituicaoModel.create.mockResolvedValue({
      id: 3,
      codigo: 'UNI',
      nome: 'Uni',
      ativo: true,
    });
    await request(app)
      .post('/api/instituicoes')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'UNI', nome: 'Uni' })
      .expect(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CREATE_INSTITUICAO',
        entidade: 'instituicoes',
        entidade_id: 3,
      }),
    );

    instituicaoModel.findById.mockResolvedValueOnce({
      id: 3,
      codigo: 'UNI',
      nome: 'Uni',
      ativo: true,
    });
    instituicaoModel.countActiveUnidades.mockResolvedValueOnce(1);
    const countBeforeFail = auditLogModel.create.mock.calls.length;
    await request(app)
      .put('/api/instituicoes/3')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'UNI', nome: 'Uni', ativo: false })
      .expect(409);
    expect(auditLogModel.create.mock.calls.length).toBe(countBeforeFail);

    instituicaoModel.findById.mockResolvedValueOnce({
      id: 3,
      codigo: 'UNI',
      nome: 'Uni',
      ativo: true,
    });
    instituicaoModel.updateById.mockResolvedValueOnce({
      id: 3,
      codigo: 'UNI',
      nome: 'Uni Atualizada',
      ativo: true,
    });
    await request(app)
      .put('/api/instituicoes/3')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'UNI', nome: 'Uni Atualizada' })
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'UPDATE_INSTITUICAO',
        entidade: 'instituicoes',
        entidade_id: 3,
        detalhes: { campos_alterados: ['nome'] },
      }),
    );

    instituicaoModel.findById.mockResolvedValueOnce({
      id: 3,
      codigo: 'UNI',
      nome: 'Uni',
      ativo: true,
    });
    instituicaoModel.countActiveUnidades.mockResolvedValueOnce(0);
    instituicaoModel.updateById.mockResolvedValueOnce({
      id: 3,
      codigo: 'UNI',
      nome: 'Uni',
      ativo: false,
    });
    await request(app)
      .put('/api/instituicoes/3')
      .set('Authorization', bearer(ADMIN))
      .send({ codigo: 'UNI', nome: 'Uni', ativo: false })
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'DEACTIVATE_INSTITUICAO',
        entidade: 'instituicoes',
        entidade_id: 3,
      }),
    );
  });

  it('laboratórios (criar, editar, desativar, reativar) e cancelamento de reserva gravam auditoria', async () => {
    laboratorioModel.create.mockResolvedValue({
      id: 7,
      unidade_id: 1,
      area_id: 1,
      nome: 'Lab Anatomia',
      capacidade: 25,
      ativo: true,
    });
    await request(app)
      .post('/api/laboratorios')
      .set('Authorization', bearer(COORD))
      .send({ area_id: 1, nome: 'Lab Anatomia', capacidade: 25 })
      .expect(201);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CREATE_LABORATORIO',
        entidade: 'laboratorios',
        entidade_id: 7,
        unidade_id: 1,
      }),
    );

    laboratorioModel.findById.mockResolvedValueOnce({
      id: 7,
      unidade_id: 1,
      area_id: 1,
      nome: 'Lab Anatomia',
      capacidade: 25,
      ativo: true,
    });
    laboratorioModel.updateById.mockResolvedValueOnce({
      id: 7,
      unidade_id: 1,
      area_id: 1,
      nome: 'Lab Anatomia',
      capacidade: 30,
      ativo: true,
    });
    await request(app)
      .put('/api/laboratorios/7')
      .set('Authorization', bearer(COORD))
      .send({ nome: 'Lab Anatomia', capacidade: 30 })
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'UPDATE_LABORATORIO',
        entidade: 'laboratorios',
        entidade_id: 7,
        detalhes: {
          campos_alterados: ['capacidade'],
          alteracoes: { capacidade: { antes: 25, depois: 30 } },
        },
      }),
    );

    laboratorioModel.deactivateById.mockResolvedValueOnce(true);
    await request(app)
      .delete('/api/laboratorios/7')
      .set('Authorization', bearer(COORD))
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'DEACTIVATE_LABORATORIO',
        entidade: 'laboratorios',
        entidade_id: 7,
      }),
    );

    laboratorioModel.reactivateById.mockResolvedValueOnce(true);
    laboratorioModel.findById.mockResolvedValueOnce({
      id: 7,
      unidade_id: 1,
      area_id: 1,
      nome: 'Lab Anatomia',
      capacidade: 30,
      ativo: true,
    });
    await request(app)
      .patch('/api/laboratorios/7/reativar')
      .set('Authorization', bearer(COORD))
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'REACTIVATE_LABORATORIO',
        entidade: 'laboratorios',
        entidade_id: 7,
      }),
    );

    withTransaction.mockImplementationOnce(async (work) => await work({ execute: jest.fn() }));
    reservationModel.cancelById.mockResolvedValueOnce(true);
    await request(app)
      .patch('/api/reservations/55/cancel')
      .set('Authorization', bearer(COORD))
      .expect(200);
    expect(auditLogModel.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acao: 'CANCEL_RESERVATION',
        entidade: 'reservas',
        entidade_id: 55,
        unidade_id: 1,
        usuario_id: 1,
      }),
    );
  });
});
