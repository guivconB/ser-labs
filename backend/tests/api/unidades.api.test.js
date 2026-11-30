import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';
import { buildLaboratorio, mysqlError } from '../helpers/factories.js';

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

jest.unstable_mockModule('../../src/models/turmaModel.js', () => ({
  findMine: jest.fn(),
  findAll: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  findById: jest.fn(),
  remove: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
  findUserUnitLink: jest.fn(),
  findUserUnits: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
}));

const unidadeModel = await import('../../src/models/unidadeModel.js');
const laboratorioModel = await import('../../src/models/laboratorioModel.js');
const turmaModel = await import('../../src/models/turmaModel.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');
const { default: swaggerSpec } = await import('../../src/docs/swaggerConfig.js');

const COORDENACAO = { id: 1, perfil: 'COORDENACAO' };
const DOCENTE = { id: 3, perfil: 'DOCENTE' };
const ADMIN = { id: 99, perfil: 'ADMIN' };

const UNIDADE_AJU = {
  id: 1,
  instituicao_id: 1,
  codigo: 'AJU',
  nome: 'Unidade Aracaju',
  cidade: 'Aracaju',
  uf: 'SE',
  timezone: 'America/Maceio',
  ativo: true,
};

const UNIDADE_MAO = {
  id: 2,
  instituicao_id: 1,
  codigo: 'MAO',
  nome: 'Unidade Manaus',
  cidade: 'Manaus',
  uf: 'AM',
  timezone: 'America/Manaus',
  ativo: true,
};

beforeEach(() => {
  userModel.findActiveById.mockImplementation(async (id) => ({
    id,
    unidade_id: 1,
    perfil: id === 99 ? 'ADMIN' : id === 1 ? 'COORDENACAO' : 'DOCENTE',
    area_id: null,
    ativo: 1,
    must_change_password: 0,
  }));

  userModel.findUserUnitLink.mockImplementation(async (usuarioId, unidadeId) => {
    if (usuarioId === 3 && unidadeId === 1) {
      return {
        usuario_id: 3,
        unidade_id: 1,
        perfil: 'DOCENTE',
        area_id: null,
        timezone: 'America/Maceio',
      };
    }
    if (usuarioId === 3 && unidadeId === 2) {
      return {
        usuario_id: 3,
        unidade_id: 2,
        perfil: 'DOCENTE',
        area_id: null,
        timezone: 'America/Manaus',
      };
    }
    if (usuarioId === 1 && (unidadeId === 1 || unidadeId === 2)) {
      return {
        usuario_id: 1,
        unidade_id: unidadeId,
        perfil: 'COORDENACAO',
        area_id: null,
        timezone: unidadeId === 2 ? 'America/Manaus' : 'America/Maceio',
      };
    }
    return null;
  });
});

describe('API /api/unidades e Isolamento Multi-Unidade (Tenant)', () => {
  it('documenta as rotas de /unidades e /health no Swagger', () => {
    expect(swaggerSpec.paths['/health']).toHaveProperty('get');
    expect(swaggerSpec.paths['/unidades/minhas']).toHaveProperty('get');
    expect(swaggerSpec.paths['/unidades']).toEqual(
      expect.objectContaining({
        get: expect.any(Object),
        post: expect.any(Object),
      }),
    );
    expect(swaggerSpec.paths['/unidades/{id}']).toEqual(
      expect.objectContaining({
        get: expect.any(Object),
        put: expect.any(Object),
      }),
    );
  });

  describe('GET /api/unidades/minhas', () => {
    it('retorna as unidades vinculadas ao usuário autenticado', async () => {
      unidadeModel.findByUsuario.mockResolvedValue([UNIDADE_AJU, UNIDADE_MAO]);

      const res = await request(app)
        .get('/api/unidades/minhas')
        .set('Authorization', bearer(DOCENTE))
        .expect(200);

      expect(res.body.data).toEqual([UNIDADE_AJU, UNIDADE_MAO]);
      expect(unidadeModel.findByUsuario).toHaveBeenCalledWith(DOCENTE.id);
    });
  });

  describe('Rotas administrativas de unidades (ADMIN x COORDENACAO)', () => {
    it('ADMIN lista, busca, cria e atualiza unidades', async () => {
      unidadeModel.findAll.mockResolvedValue([UNIDADE_AJU, UNIDADE_MAO]);
      const listRes = await request(app)
        .get('/api/unidades?ativo=true')
        .set('Authorization', bearer(ADMIN))
        .expect(200);
      expect(listRes.body.data).toHaveLength(2);
      expect(unidadeModel.findAll).toHaveBeenCalledWith({ ativo: true });

      await request(app)
        .get('/api/unidades?ativo=invalido')
        .set('Authorization', bearer(ADMIN))
        .expect(400);

      unidadeModel.findById.mockResolvedValueOnce(UNIDADE_MAO).mockResolvedValueOnce(null);
      const getRes = await request(app)
        .get('/api/unidades/2')
        .set('Authorization', bearer(ADMIN))
        .expect(200);
      expect(getRes.body.data).toEqual(UNIDADE_MAO);

      await request(app).get('/api/unidades/99').set('Authorization', bearer(ADMIN)).expect(404);

      await request(app).get('/api/unidades/abc').set('Authorization', bearer(ADMIN)).expect(400);

      unidadeModel.create.mockResolvedValueOnce(UNIDADE_MAO);
      const createRes = await request(app)
        .post('/api/unidades')
        .set('Authorization', bearer(ADMIN))
        .send({
          codigo: 'MAO',
          nome: 'Unidade Manaus',
          cidade: 'Manaus',
          uf: 'AM',
          timezone: 'America/Manaus',
        })
        .expect(201);
      expect(createRes.body.data).toEqual(UNIDADE_MAO);

      unidadeModel.create.mockRejectedValueOnce(mysqlError('ER_DUP_ENTRY'));
      await request(app)
        .post('/api/unidades')
        .set('Authorization', bearer(ADMIN))
        .send({
          codigo: 'MAO',
          nome: 'Unidade Manaus',
          cidade: 'Manaus',
          uf: 'AM',
        })
        .expect(409);

      unidadeModel.findById.mockResolvedValueOnce(UNIDADE_MAO);
      unidadeModel.updateById.mockResolvedValueOnce({ ...UNIDADE_MAO, nome: 'Manaus Nova' });
      const updateRes = await request(app)
        .put('/api/unidades/2')
        .set('Authorization', bearer(ADMIN))
        .send({
          codigo: 'MAO',
          nome: 'Manaus Nova',
          cidade: 'Manaus',
          uf: 'AM',
          ativo: true,
        })
        .expect(200);
      expect(updateRes.body.data.nome).toBe('Manaus Nova');
      expect(unidadeModel.updateById).toHaveBeenCalledWith(
        2,
        expect.objectContaining({
          timezone: 'America/Manaus',
        }),
      );
    });

    it('ADMIN bloqueia desativação de unidade com reservas futuras ou vínculos ativos (409)', async () => {
      unidadeModel.findById.mockResolvedValue(UNIDADE_MAO);
      unidadeModel.countFutureActiveReservations.mockResolvedValueOnce(3);

      const resRes = await request(app)
        .put('/api/unidades/2')
        .set('Authorization', bearer(ADMIN))
        .send({ codigo: 'MAO', nome: 'Unidade Manaus', cidade: 'Manaus', uf: 'AM', ativo: false })
        .expect(409);
      expect(resRes.body.error).toMatch(/reserva\(s\) futura\(s\)/i);

      unidadeModel.countFutureActiveReservations.mockResolvedValueOnce(0);
      unidadeModel.countActiveUserLinks.mockResolvedValueOnce(2);
      const linkRes = await request(app)
        .put('/api/unidades/2')
        .set('Authorization', bearer(ADMIN))
        .send({ codigo: 'MAO', nome: 'Unidade Manaus', cidade: 'Manaus', uf: 'AM', ativo: false })
        .expect(409);
      expect(linkRes.body.error).toMatch(/vínculo\(s\) de usuário ativo\(s\)/i);
    });

    it('COORDENACAO vê apenas próprias unidades, é isolada de outras e não cria/edita unidades', async () => {
      unidadeModel.findByCoordenacao.mockResolvedValue([UNIDADE_AJU]);
      const listCoord = await request(app)
        .get('/api/unidades')
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);
      expect(listCoord.body.data).toEqual([UNIDADE_AJU]);
      expect(unidadeModel.findByCoordenacao).toHaveBeenCalledWith(COORDENACAO.id, {});

      // Unidade 3 não tem vínculo de COORDENACAO -> 403
      await request(app)
        .get('/api/unidades/3')
        .set('Authorization', bearer(COORDENACAO))
        .expect(403);

      // COORDENACAO não cria nem edita/desativa unidade -> 403
      await request(app)
        .post('/api/unidades')
        .set('Authorization', bearer(COORDENACAO))
        .send({ codigo: 'SP1', nome: 'Unidade SP', cidade: 'São Paulo', uf: 'SP' })
        .expect(403);

      await request(app)
        .put('/api/unidades/1')
        .set('Authorization', bearer(COORDENACAO))
        .send({ codigo: 'AJU', nome: 'Unidade Aracaju', cidade: 'Aracaju', uf: 'SE', ativo: false })
        .expect(403);
    });

    it('gerencia vínculos de unidade respeitando isolamento e ocultando ADMIN', async () => {
      unidadeModel.findById.mockResolvedValue(UNIDADE_AJU);
      unidadeModel.findVinculos.mockResolvedValue([]);
      await request(app)
        .get('/api/unidades/1/vinculos')
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      await request(app)
        .get('/api/unidades/3/vinculos')
        .set('Authorization', bearer(COORDENACAO))
        .expect(403);

      // Rejeita perfil ADMIN no vínculo
      await request(app)
        .post('/api/unidades/1/vinculos')
        .set('Authorization', bearer(ADMIN))
        .send({ usuario_id: 3, perfil: 'ADMIN' })
        .expect(400);

      // Rejeita vincular um usuário que é ADMIN
      userModel.findById.mockResolvedValueOnce({ id: 99, perfil: 'ADMIN' });
      await request(app)
        .post('/api/unidades/1/vinculos')
        .set('Authorization', bearer(COORDENACAO))
        .send({ usuario_id: 99, perfil: 'DOCENTE' })
        .expect(404);

      userModel.findById.mockResolvedValueOnce({ id: 3, perfil: 'DOCENTE' });
      userModel.findById.mockResolvedValue({ id: 3, perfil: 'DOCENTE' });
      unidadeModel.upsertVinculo.mockResolvedValueOnce({
        id: 10,
        usuario_id: 3,
        unidade_id: 1,
        perfil: 'DOCENTE',
        ativo: true,
      });
      await request(app)
        .post('/api/unidades/1/vinculos')
        .set('Authorization', bearer(COORDENACAO))
        .send({ usuario_id: 3, perfil: 'DOCENTE' })
        .expect(201);

      userModel.findById.mockResolvedValue({ id: 3, perfil: 'DOCENTE' });
      unidadeModel.upsertVinculo.mockResolvedValueOnce({
        id: 10,
        usuario_id: 3,
        unidade_id: 1,
        perfil: 'COORDENACAO',
        ativo: true,
      });
      await request(app)
        .put('/api/unidades/1/vinculos/3')
        .set('Authorization', bearer(ADMIN))
        .send({ perfil: 'COORDENACAO' })
        .expect(200);

      await request(app)
        .delete('/api/unidades/1/vinculos/1')
        .set('Authorization', bearer(COORDENACAO))
        .expect(403);

      unidadeModel.deactivateVinculo.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      await request(app)
        .delete('/api/unidades/1/vinculos/3')
        .set('Authorization', bearer(ADMIN))
        .expect(200);
      await request(app)
        .delete('/api/unidades/1/vinculos/3')
        .set('Authorization', bearer(ADMIN))
        .expect(404);
    });
  });

  describe('Troca de unidade via X-Unidade-Id e bloqueio cross-tenant', () => {
    it('aplica fuso e valida vínculo em usuario_unidades mesmo sem o header X-Unidade-Id', async () => {
      userModel.findUserUnitLink.mockResolvedValueOnce(null);

      const semVinculo = await request(app)
        .get('/api/laboratorios')
        .set('Authorization', bearer(DOCENTE))
        .expect(403);

      expect(semVinculo.body.error).toMatch(/vínculo ativo com a unidade/i);
      expect(laboratorioModel.findAll).not.toHaveBeenCalled();
    });
    it('bloqueia com 403 quando usuário tenta acessar unidade sem vínculo e 400 para header inválido', async () => {
      const forbidden = await request(app)
        .get('/api/laboratorios')
        .set('Authorization', bearer(DOCENTE))
        .set('X-Unidade-Id', '99')
        .expect(403);

      expect(forbidden.body.error).toMatch(/vínculo ativo com a unidade/i);
      expect(laboratorioModel.findAll).not.toHaveBeenCalled();

      const badHeader = await request(app)
        .get('/api/laboratorios')
        .set('Authorization', bearer(DOCENTE))
        .set('X-Unidade-Id', 'abc')
        .expect(400);

      expect(badHeader.body.error).toMatch(/X-Unidade-Id inválido/);
    });

    it('isola listagem e criação de laboratórios e turmas na unidade selecionada em X-Unidade-Id', async () => {
      laboratorioModel.findAll.mockResolvedValue([
        buildLaboratorio({ id: 20, unidade_id: 2, nome: 'Lab Manaus' }),
      ]);

      const labsRes = await request(app)
        .get('/api/laboratorios')
        .set('Authorization', bearer(DOCENTE))
        .set('X-Unidade-Id', '2')
        .expect(200);

      expect(labsRes.body.data).toHaveLength(1);
      expect(laboratorioModel.findAll).toHaveBeenCalledWith({
        ativo: true,
        unidade_id: 2,
      });

      // Usuário na Unidade 2 não vê laboratório que pertence à Unidade 1
      laboratorioModel.findById.mockResolvedValueOnce(null);
      await request(app)
        .get('/api/laboratorios/5')
        .set('Authorization', bearer(DOCENTE))
        .set('X-Unidade-Id', '2')
        .expect(404);
      expect(laboratorioModel.findById).toHaveBeenCalledWith(5, 2);

      // Docente na Unidade 2 lista apenas suas turmas da Unidade 2
      turmaModel.findMine.mockResolvedValueOnce([{ id: 50, unidade_id: 2, curso: 'Enfermagem' }]);
      await request(app)
        .get('/api/turmas/minhas')
        .set('Authorization', bearer(DOCENTE))
        .set('X-Unidade-Id', '2')
        .expect(200);
      expect(turmaModel.findMine).toHaveBeenCalledWith(DOCENTE.id, 2);

      // Coordenação na Unidade 2 cria laboratório escopado na Unidade 2
      laboratorioModel.create.mockResolvedValueOnce(
        buildLaboratorio({ id: 21, unidade_id: 2, nome: 'Lab Redes Manaus' }),
      );
      await request(app)
        .post('/api/laboratorios')
        .set('Authorization', bearer(COORDENACAO))
        .set('X-Unidade-Id', '2')
        .send({ area_id: 2, nome: 'Lab Redes Manaus', capacidade: 40 })
        .expect(201);
      expect(laboratorioModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          unidade_id: 2,
          area_id: 2,
          nome: 'Lab Redes Manaus',
        }),
      );
    });
  });
});
