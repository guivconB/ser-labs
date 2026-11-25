import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';
import { buildLaboratorio, mysqlError } from '../helpers/factories.js';

// Requisições HTTP reais contra o app Express; só a persistência é substituída.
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
}));

jest.unstable_mockModule('../../src/models/areaModel.js', () => ({
  findAll: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({ findActiveById: jest.fn() }));

const laboratorioModel = await import('../../src/models/laboratorioModel.js');
const areaModel = await import('../../src/models/areaModel.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

const COORDENACAO = { id: 1, perfil: 'COORDENACAO' };
const TECNICO = { id: 2, perfil: 'TECNICO' };
const DOCENTE = { id: 3, perfil: 'DOCENTE' };

beforeEach(() => {
  userModel.findActiveById.mockImplementation(async (id) => ({
    id,
    perfil: { 1: 'COORDENACAO', 2: 'TECNICO', 3: 'DOCENTE' }[id],
    ativo: 1,
  }));
});

const NOVO = { area_id: 1, nome: 'Laboratório de Anatomia', capacidade: 35 };

function silenciarLogDeErro() {
  return jest.spyOn(console, 'error').mockImplementation(() => {});
}

describe('API /api/areas', () => {
  it('lista as áreas para qualquer usuário logado', async () => {
    const areas = [
      { id: 1, codigo: 'SAUDE' },
      { id: 2, codigo: 'TI' },
    ];
    areaModel.findAll.mockResolvedValue(areas);

    const res = await request(app)
      .get('/api/areas')
      .set('Authorization', bearer(DOCENTE))
      .expect(200);

    expect(res.body.data).toEqual(areas);
  });

  it('exige autenticação', async () => {
    await request(app).get('/api/areas').expect(401);
    expect(areaModel.findAll).not.toHaveBeenCalled();
  });

  it('responde 500 sem vazar detalhes quando o banco falha', async () => {
    silenciarLogDeErro();
    areaModel.findAll.mockRejectedValue(new Error('ECONNREFUSED'));

    const res = await request(app)
      .get('/api/areas')
      .set('Authorization', bearer(DOCENTE))
      .expect(500);

    expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
  });
});

describe('API /api/laboratorios', () => {
  describe('GET /:id/disponibilidade', () => {
    it('retorna datas ISO e horários HH:MM no modo diário', async () => {
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio({ id: 7 }));
      laboratorioModel.availability.mockResolvedValue([
        {
          id: 10,
          reserva_id: 3,
          data: '2026-11-20',
          hora_inicio: '09:00',
          hora_fim: '09:50',
          grupo: 1,
          qtd_alunos: 20,
          docente_id: 4,
          docente_nome: 'Docente',
          disciplina: 'Anatomia',
        },
      ]);
      laboratorioModel.availabilityRules.mockResolvedValue({
        duracao_bloco_min: 50,
        buffer_min: 5,
      });

      const res = await request(app)
        .get('/api/laboratorios/7/disponibilidade')
        .query({ data: '2026-11-20' })
        .set('Authorization', bearer(DOCENTE))
        .expect(200);

      expect(res.body.data[0]).toMatchObject({
        data: '2026-11-20',
        hora_inicio: '09:00',
        hora_fim: '09:50',
      });
    });

    it('rejeita mês inexistente e laboratório inexistente', async () => {
      await request(app)
        .get('/api/laboratorios/7/disponibilidade')
        .query({ mes: '2026-13' })
        .set('Authorization', bearer(DOCENTE))
        .expect(400);

      laboratorioModel.findById.mockResolvedValue(null);
      await request(app)
        .get('/api/laboratorios/999/disponibilidade')
        .query({ data: '2026-11-20' })
        .set('Authorization', bearer(DOCENTE))
        .expect(404);
    });

    it('classifica o mês em LIVRE, QUASE_OCUPADO e OCUPADO', async () => {
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio({ id: 7 }));
      laboratorioModel.availabilityRules.mockResolvedValue({
        duracao_bloco_min: 50,
        buffer_min: 5,
      });
      laboratorioModel.availability.mockResolvedValue([
        {
          data: '2026-11-01',
          hora_inicio: '07:30',
          hora_fim: '09:00',
        },
        {
          data: '2026-11-02',
          hora_inicio: '07:30',
          hora_fim: '11:00',
        },
        {
          data: '2026-11-03',
          hora_inicio: '07:30',
          hora_fim: '12:40',
        },
      ]);

      const res = await request(app)
        .get('/api/laboratorios/7/disponibilidade')
        .query({ mes: '2026-11' })
        .set('Authorization', bearer(DOCENTE))
        .expect(200);

      expect(res.body.data[0].turnos.MANHA).toBe('LIVRE');
      expect(res.body.data[1].turnos.MANHA).toBe('QUASE_OCUPADO');
      expect(res.body.data[2].turnos.MANHA).toBe('OCUPADO');
    });
  });

  describe('POST /', () => {
    const criar = (body, claims = TECNICO) =>
      request(app).post('/api/laboratorios').set('Authorization', bearer(claims)).send(body);

    it.each([
      ['Técnico', TECNICO],
      ['Coordenação', COORDENACAO],
    ])('%s cadastra o laboratório', async (_perfil, claims) => {
      const criado = buildLaboratorio({ id: 9, ...NOVO });
      laboratorioModel.create.mockResolvedValue(criado);

      const res = await criar({ ...NOVO, nome: '  Laboratório de Anatomia ' }, claims).expect(201);

      expect(res.body).toEqual({ message: 'Laboratório criado com sucesso', data: criado });
      expect(laboratorioModel.create).toHaveBeenCalledWith({
        ...NOVO,
        localizacao: null,
        descricao: null,
        unidade_id: 1,
      });
    });

    it('Docente não pode cadastrar', async () => {
      await criar(NOVO, DOCENTE).expect(403);
      expect(laboratorioModel.create).not.toHaveBeenCalled();
    });

    it('sem token responde 401', async () => {
      await request(app).post('/api/laboratorios').send(NOVO).expect(401);
    });

    it('responde 400 com dados inválidos, sem chegar no banco', async () => {
      const res = await criar({ ...NOVO, capacidade: 0 }).expect(400);

      expect(res.body.error).toMatch(/capacidade/);
      expect(laboratorioModel.create).not.toHaveBeenCalled();
    });

    it('responde 409 com nome repetido na mesma área', async () => {
      laboratorioModel.create.mockRejectedValue(mysqlError('ER_DUP_ENTRY'));

      const res = await criar(NOVO).expect(409);

      expect(res.body).toEqual({ error: 'Já existe um laboratório com este nome nesta área' });
    });

    it('responde 400 quando a área não existe', async () => {
      laboratorioModel.create.mockRejectedValue(mysqlError('ER_NO_REFERENCED_ROW_2'));

      const res = await criar({ ...NOVO, area_id: 99 }).expect(400);

      expect(res.body).toEqual({ error: 'Área não encontrada' });
    });

    it('responde 500 sem vazar detalhes em erro inesperado', async () => {
      silenciarLogDeErro();
      laboratorioModel.create.mockRejectedValue(new Error('falha interna'));

      const res = await criar(NOVO).expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('GET /', () => {
    const listar = (query = {}, claims = DOCENTE) =>
      request(app).get('/api/laboratorios').query(query).set('Authorization', bearer(claims));

    it('Docente lista os laboratórios ativos por padrão', async () => {
      const labs = [buildLaboratorio()];
      laboratorioModel.findAll.mockResolvedValue(labs);

      const res = await listar().expect(200);

      expect(res.body.data).toEqual(labs);
      expect(laboratorioModel.findAll).toHaveBeenCalledWith({ ativo: true, unidade_id: 1 });
    });

    it('repassa os filtros de área e situação', async () => {
      laboratorioModel.findAll.mockResolvedValue([]);

      await listar({ area_id: '2', ativo: 'todos' }, TECNICO).expect(200);

      expect(laboratorioModel.findAll).toHaveBeenCalledWith({ area_id: 2, unidade_id: 1 });
    });

    it('Coordenação lista os inativos', async () => {
      laboratorioModel.findAll.mockResolvedValue([]);

      await listar({ ativo: 'false' }, COORDENACAO).expect(200);

      expect(laboratorioModel.findAll).toHaveBeenCalledWith({ ativo: false, unidade_id: 1 });
    });

    it.each(['false', 'todos'])('Docente não pode listar com ativo=%s', async (ativo) => {
      const res = await listar({ ativo }).expect(403);

      expect(res.body).toEqual({
        error: 'Somente Técnico e Coordenação podem listar laboratórios inativos',
      });
      expect(laboratorioModel.findAll).not.toHaveBeenCalled();
    });

    it('Docente pode pedir ativo=true explicitamente', async () => {
      laboratorioModel.findAll.mockResolvedValue([]);

      await listar({ ativo: 'true' }).expect(200);
    });

    it('responde 400 com filtro inválido', async () => {
      const res = await listar({ area_id: 'abc' }).expect(400);

      expect(res.body).toEqual({ error: 'area_id inválido' });
      expect(laboratorioModel.findAll).not.toHaveBeenCalled();
    });

    it('responde 500 quando o banco falha', async () => {
      silenciarLogDeErro();
      laboratorioModel.findAll.mockRejectedValue(new Error('falha'));

      const res = await listar().expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('GET /:id', () => {
    const buscar = (id) =>
      request(app).get(`/api/laboratorios/${id}`).set('Authorization', bearer(DOCENTE));

    it('devolve o laboratório com a lista de equipamentos', async () => {
      const lab = buildLaboratorio();
      const equipamentos = [
        { id: 1, nome: 'Projetor', descricao: null, quantidade: 1, estado: 'OPERACIONAL' },
      ];
      laboratorioModel.findById.mockResolvedValue(lab);
      laboratorioModel.findEquipamentos.mockResolvedValue(equipamentos);

      const res = await buscar(5).expect(200);

      expect(res.body.data).toEqual({ ...lab, equipamentos });
      expect(laboratorioModel.findById).toHaveBeenCalledWith(5, 1);
      expect(laboratorioModel.findEquipamentos).toHaveBeenCalledWith(5);
    });

    it('laboratório sem equipamentos devolve lista vazia', async () => {
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
      laboratorioModel.findEquipamentos.mockResolvedValue([]);

      const res = await buscar(5).expect(200);

      expect(res.body.data.equipamentos).toEqual([]);
    });

    it('não busca equipamentos quando o laboratório não existe', async () => {
      laboratorioModel.findById.mockResolvedValue(null);

      await buscar(999).expect(404);

      expect(laboratorioModel.findEquipamentos).not.toHaveBeenCalled();
    });

    it.each(['abc', '0', '-1', '1.5'])('responde 400 com id "%s"', async (id) => {
      const res = await buscar(id).expect(400);

      expect(res.body).toEqual({ error: 'ID do laboratório inválido' });
    });

    it('responde 404 quando não existe', async () => {
      laboratorioModel.findById.mockResolvedValue(null);

      await buscar(999).expect(404);
    });

    it('Docente recebe 404 para laboratório inativo', async () => {
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio({ ativo: false }));

      const res = await buscar(5).expect(404);

      expect(res.body).toEqual({ error: 'Laboratório não encontrado' });
    });

    it.each([
      ['Técnico', TECNICO],
      ['Coordenação', COORDENACAO],
    ])('%s vê o laboratório inativo', async (_perfil, usuario) => {
      const lab = buildLaboratorio({ ativo: false });
      laboratorioModel.findById.mockResolvedValue(lab);
      laboratorioModel.findEquipamentos.mockResolvedValue([]);

      const res = await request(app)
        .get('/api/laboratorios/5')
        .set('Authorization', bearer(usuario))
        .expect(200);

      expect(res.body.data).toEqual({ ...lab, equipamentos: [] });
    });

    it('responde 500 quando o banco falha', async () => {
      silenciarLogDeErro();
      laboratorioModel.findById.mockRejectedValue(new Error('falha'));

      await buscar(5).expect(500);
    });
  });

  describe('PUT /:id', () => {
    const atualizar = (id, body, claims = TECNICO) =>
      request(app).put(`/api/laboratorios/${id}`).set('Authorization', bearer(claims)).send(body);

    it('Técnico atualiza o laboratório', async () => {
      const atualizado = buildLaboratorio({ capacidade: 40 });
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
      laboratorioModel.updateById.mockResolvedValue(atualizado);

      const res = await atualizar(5, { ...NOVO, capacidade: 40 }).expect(200);

      expect(res.body.data).toEqual(atualizado);
      expect(laboratorioModel.updateById).toHaveBeenCalledWith(5, {
        ...NOVO,
        capacidade: 40,
        localizacao: null,
        descricao: null,
      });
    });

    it('Docente não pode atualizar', async () => {
      await atualizar(5, NOVO, DOCENTE).expect(403);
    });

    it('responde 400 com id inválido', async () => {
      await atualizar('abc', NOVO).expect(400);
    });

    it('aceita o corpo sem area_id, mantendo a área atual', async () => {
      const semArea = { nome: NOVO.nome, capacidade: NOVO.capacidade };
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio({ area_id: 1 }));
      laboratorioModel.updateById.mockResolvedValue(buildLaboratorio());

      await atualizar(5, semArea).expect(200);

      expect(laboratorioModel.updateById).toHaveBeenCalledWith(
        5,
        expect.objectContaining({ nome: NOVO.nome, capacidade: NOVO.capacidade }),
      );
    });

    // O PUT é substituição completa (documentado no Swagger): o que não vem é apagado.
    it('com o corpo mínimo, grava localizacao e descricao como null', async () => {
      laboratorioModel.findById.mockResolvedValue(
        buildLaboratorio({ localizacao: 'Bloco B, sala 204', descricao: 'Bancadas novas' }),
      );
      laboratorioModel.updateById.mockResolvedValue(buildLaboratorio());

      await atualizar(5, { nome: NOVO.nome, capacidade: 25 }).expect(200);

      expect(laboratorioModel.updateById).toHaveBeenCalledWith(5, {
        nome: NOVO.nome,
        capacidade: 25,
        localizacao: null,
        descricao: null,
      });
    });

    it('responde 400 com area_id null, sem chegar no banco', async () => {
      const res = await atualizar(5, { ...NOVO, area_id: null }).expect(400);

      expect(res.body.error).toMatch(/area_id não pode ser nulo/);
      expect(laboratorioModel.findById).not.toHaveBeenCalled();
      expect(laboratorioModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 400 com dados inválidos', async () => {
      await atualizar(5, { nome: 'Sem capacidade' }).expect(400);
      expect(laboratorioModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 404 quando não existe', async () => {
      laboratorioModel.findById.mockResolvedValue(null);

      await atualizar(999, NOVO).expect(404);
      expect(laboratorioModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 400 ao tentar trocar a área, sem chegar no update', async () => {
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio({ area_id: 1 }));

      const res = await atualizar(5, { ...NOVO, area_id: 2 }).expect(400);

      expect(res.body).toEqual({ error: 'A área de um laboratório não pode ser alterada' });
      expect(laboratorioModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 400 com descricao longa demais, sem chegar no banco', async () => {
      const res = await atualizar(5, { ...NOVO, descricao: 'x'.repeat(70000) }).expect(400);

      expect(res.body).toEqual({ error: 'descricao deve ter no máximo 2000 caracteres' });
      expect(laboratorioModel.findById).not.toHaveBeenCalled();
      expect(laboratorioModel.updateById).not.toHaveBeenCalled();
    });

    it('responde 409 ao renomear para um nome que já existe na área', async () => {
      laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
      laboratorioModel.updateById.mockRejectedValue(mysqlError('ER_DUP_ENTRY'));

      await atualizar(5, NOVO).expect(409);
    });

    it('responde 500 em erro inesperado', async () => {
      silenciarLogDeErro();
      laboratorioModel.findById.mockRejectedValue(new Error('falha'));

      const res = await atualizar(5, NOVO).expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('DELETE /:id', () => {
    const desativar = (id, claims = COORDENACAO) =>
      request(app).delete(`/api/laboratorios/${id}`).set('Authorization', bearer(claims));

    it('Coordenação desativa o laboratório', async () => {
      laboratorioModel.deactivateById.mockResolvedValue(true);

      const res = await desativar(5).expect(200);

      expect(res.body).toEqual({ message: 'Laboratório desativado com sucesso' });
      expect(laboratorioModel.deactivateById).toHaveBeenCalledWith(5, 1);
    });

    it.each([
      ['Técnico', TECNICO],
      ['Docente', DOCENTE],
    ])('%s não pode desativar', async (_perfil, claims) => {
      await desativar(5, claims).expect(403);
      expect(laboratorioModel.deactivateById).not.toHaveBeenCalled();
    });

    it('responde 400 com id inválido', async () => {
      await desativar('abc').expect(400);
    });

    it('responde 404 quando não existe ou já está desativado', async () => {
      laboratorioModel.deactivateById.mockResolvedValue(false);

      await desativar(5).expect(404);
    });

    it('responde 500 quando o banco falha', async () => {
      silenciarLogDeErro();
      laboratorioModel.deactivateById.mockRejectedValue(new Error('falha'));

      await desativar(5).expect(500);
    });
  });

  describe('PATCH /:id/reativar', () => {
    const reativar = (id, claims = COORDENACAO) =>
      request(app).patch(`/api/laboratorios/${id}/reativar`).set('Authorization', bearer(claims));

    it('Coordenação reativa e recebe o laboratório atualizado', async () => {
      const reativado = buildLaboratorio({ ativo: true });
      laboratorioModel.reactivateById.mockResolvedValue(true);
      laboratorioModel.findById.mockResolvedValue(reativado);

      const res = await reativar(5).expect(200);

      expect(res.body).toEqual({ message: 'Laboratório reativado com sucesso', data: reativado });
      expect(laboratorioModel.reactivateById).toHaveBeenCalledWith(5, 1);
    });

    it('exige autenticação', async () => {
      await request(app).patch('/api/laboratorios/5/reativar').expect(401);
      expect(laboratorioModel.reactivateById).not.toHaveBeenCalled();
    });

    it.each([
      ['Técnico', TECNICO],
      ['Docente', DOCENTE],
    ])('%s não pode reativar', async (_perfil, claims) => {
      await reativar(5, claims).expect(403);
      expect(laboratorioModel.reactivateById).not.toHaveBeenCalled();
    });

    it('responde 400 com id inválido', async () => {
      await reativar('abc').expect(400);
      expect(laboratorioModel.reactivateById).not.toHaveBeenCalled();
    });

    it('responde 404 quando não existe ou já está ativo', async () => {
      laboratorioModel.reactivateById.mockResolvedValue(false);

      const res = await reativar(5).expect(404);

      expect(res.body).toEqual({ error: 'Laboratório não encontrado ou já ativo' });
      expect(laboratorioModel.findById).not.toHaveBeenCalled();
    });

    it('responde 500 sem vazar detalhes quando o banco falha', async () => {
      silenciarLogDeErro();
      laboratorioModel.reactivateById.mockRejectedValue(new Error('ECONNREFUSED'));

      const res = await reativar(5).expect(500);

      expect(res.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });
});
