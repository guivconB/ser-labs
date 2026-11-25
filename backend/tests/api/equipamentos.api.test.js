import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
  findAuthContextById: jest.fn(),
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
  countAgendamentosPeriodo: jest.fn(),
  findProfessoresFrequentes: jest.fn(),
  findHorariosMaisSolicitados: jest.fn(),
  findAgendamentosSemana: jest.fn(),
  saveFoto: jest.fn(),
  findFoto: jest.fn(),
  removeFoto: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/equipamentoModel.js', () => ({
  findAll: jest.fn(),
  findByLaboratorio: jest.fn(),
  findById: jest.fn(),
  findBancadaById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  hasOcorrencias: jest.fn(),
  deleteById: jest.fn(),
  inactivateById: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const laboratorioModel = await import('../../src/models/laboratorioModel.js');
const equipamentoModel = await import('../../src/models/equipamentoModel.js');
const { default: app } = await import('../../src/app.js');

function authAs(perfil, overrides = {}) {
  const user = {
    id: overrides.id ?? 1,
    unidade_id: 1,
    perfil,
    area_id: overrides.area_id ?? 1,
    timezone: 'America/Maceio',
    vinculo_ativo: 1,
    ativo: 1,
    must_change_password: 0,
    anonimizado_em: null,
  };
  userModel.findActiveById.mockResolvedValue(user);
  userModel.findAuthContextById.mockResolvedValue(user);
  return bearer({ id: overrides.id ?? 1, perfil, area_id: overrides.area_id ?? 1 });
}

describe('Equipamentos API', () => {
  it('GET /api/equipamentos lista equipamentos da unidade para Coordenação', async () => {
    const token = authAs('COORDENACAO');
    equipamentoModel.findAll.mockResolvedValueOnce([{ id: 1, nome: 'Microscópio' }]);

    const res = await request(app).get('/api/equipamentos').set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([{ id: 1, nome: 'Microscópio' }]);
  });

  it('GET /api/laboratorios/:id/equipamentos lista para Docente logado', async () => {
    const token = authAs('DOCENTE', { id: 3 });
    laboratorioModel.findById.mockResolvedValueOnce({ id: 5, unidade_id: 1, area_id: 1 });
    equipamentoModel.findByLaboratorio.mockResolvedValueOnce([{ id: 1, nome: 'Maca' }]);

    const res = await request(app)
      .get('/api/laboratorios/5/equipamentos')
      .set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([{ id: 1, nome: 'Maca' }]);
  });

  it('POST /api/laboratorios/:id/equipamentos cria equipamento e bloqueia Docente (403)', async () => {
    const docToken = authAs('DOCENTE', { id: 3 });
    const forbidden = await request(app)
      .post('/api/laboratorios/5/equipamentos')
      .set('Authorization', docToken)
      .send({ nome: 'Maca' });
    expect(forbidden.status).toBe(403);

    const tecToken = authAs('TECNICO', { id: 2, area_id: 1 });
    laboratorioModel.findById.mockResolvedValueOnce({ id: 5, unidade_id: 1, area_id: 1 });
    equipamentoModel.create.mockResolvedValueOnce({
      id: 12,
      laboratorio_id: 5,
      nome: 'Maca',
      quantidade: 2,
      estado: 'OPERACIONAL',
    });

    const created = await request(app)
      .post('/api/laboratorios/5/equipamentos')
      .set('Authorization', tecToken)
      .send({ nome: 'Maca', quantidade: 2 });

    expect(created.status).toBe(201);
    expect(created.body.data.id).toBe(12);
  });

  it('PUT /api/equipamentos/:id valida dados e atualiza estado', async () => {
    const token = authAs('COORDENACAO');
    equipamentoModel.findById.mockResolvedValueOnce({ id: 12, area_id: 1, unidade_id: 1 });
    equipamentoModel.updateById.mockResolvedValueOnce({
      id: 12,
      nome: 'Maca Clínica',
      quantidade: 2,
      estado: 'EM_MANUTENCAO',
    });

    const res = await request(app)
      .put('/api/equipamentos/12')
      .set('Authorization', token)
      .send({ nome: 'Maca Clínica', quantidade: 2, estado: 'EM_MANUTENCAO' });

    expect(res.status).toBe(200);
    expect(res.body.data.estado).toBe('EM_MANUTENCAO');
  });

  it('DELETE /api/equipamentos/:id remove ou inativa conforme histórico', async () => {
    const token = authAs('COORDENACAO');
    equipamentoModel.findById.mockResolvedValueOnce({ id: 12, area_id: 1, unidade_id: 1 });
    equipamentoModel.hasOcorrencias.mockResolvedValueOnce(true);
    equipamentoModel.inactivateById.mockResolvedValueOnce({ id: 12, estado: 'INATIVO' });

    const res = await request(app).delete('/api/equipamentos/12').set('Authorization', token);

    expect(res.status).toBe(200);
    expect(res.body.inactivated).toBe(true);
    expect(res.body.equipamento.estado).toBe('INATIVO');
  });

  it('retorna 400 para IDs inválidos e 500 em erro inesperado', async () => {
    const token = authAs('COORDENACAO');

    const badQuery = await request(app)
      .get('/api/equipamentos?laboratorio_id=abc')
      .set('Authorization', token);
    expect(badQuery.status).toBe(400);

    const badLab = await request(app)
      .get('/api/laboratorios/abc/equipamentos')
      .set('Authorization', token);
    expect(badLab.status).toBe(400);

    const badPost = await request(app)
      .post('/api/laboratorios/abc/equipamentos')
      .set('Authorization', token)
      .send({ nome: 'X' });
    expect(badPost.status).toBe(400);

    const badPut = await request(app)
      .put('/api/equipamentos/abc')
      .set('Authorization', token)
      .send({ nome: 'X', quantidade: 1, estado: 'OPERACIONAL' });
    expect(badPut.status).toBe(400);

    const badDel = await request(app).delete('/api/equipamentos/abc').set('Authorization', token);
    expect(badDel.status).toBe(400);

    jest.spyOn(console, 'error').mockImplementation(() => {});
    equipamentoModel.findAll.mockRejectedValueOnce(new Error('DB crash'));
    const errRes = await request(app).get('/api/equipamentos').set('Authorization', token);
    expect(errRes.status).toBe(500);

    laboratorioModel.findById.mockResolvedValueOnce(null);
    const labNotFound = await request(app)
      .get('/api/laboratorios/999/equipamentos')
      .set('Authorization', token);
    expect(labNotFound.status).toBe(404);

    equipamentoModel.findById.mockResolvedValueOnce(null);
    const eqNotFound = await request(app)
      .put('/api/equipamentos/999')
      .set('Authorization', token)
      .send({ nome: 'X', quantidade: 1, estado: 'OPERACIONAL' });
    expect(eqNotFound.status).toBe(404);

    equipamentoModel.findById.mockRejectedValueOnce(new Error('DB crash'));
    const delErr = await request(app).delete('/api/equipamentos/12').set('Authorization', token);
    expect(delErr.status).toBe(500);
  });
});
