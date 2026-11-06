import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/reservaModel.js', () => ({
  create: jest.fn(),
  findForTeacher: jest.fn(),
  findPending: jest.fn(),
  findLive: jest.fn(),
  decide: jest.fn(),
  findOccupancyReport: jest.fn(),
  findOccurrences: jest.fn(),
}));
jest.unstable_mockModule('../../src/models/laboratorioModel.js', () => ({ findById: jest.fn() }));
jest.unstable_mockModule('../../src/models/areaModel.js', () => ({ findAll: jest.fn() }));
jest.unstable_mockModule('../../src/models/userModel.js', () => ({ findActiveById: jest.fn() }));

const reservaModel = await import('../../src/models/reservaModel.js');
const laboratorioModel = await import('../../src/models/laboratorioModel.js');
const areaModel = await import('../../src/models/areaModel.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

const DOCENTE = { id: 11, perfil: 'DOCENTE' };
const TECNICO = { id: 12, perfil: 'TECNICO' };
const COORDENACAO = { id: 13, perfil: 'COORDENACAO' };
const dataFutura = (days = 5) => {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
};
const HEALTH = { id: 1, area_id: 1, ativo: true, capacidade: 35 };
const RULES = [
  {
    id: 1,
    codigo: 'SAUDE',
    antecedencia_min_horas: 72,
    antecedencia_max_dias: 15,
    lotacao_padrao: 35,
    duracao_bloco_min: 50,
    buffer_min: 5,
    max_datas_por_reserva: 10,
  },
  {
    id: 2,
    codigo: 'TI',
    antecedencia_min_horas: 72,
    antecedencia_max_dias: null,
    lotacao_padrao: null,
    duracao_bloco_min: null,
    buffer_min: 5,
    max_datas_por_reserva: 10,
  },
];

describe('API /api/reservas e funcionalidades por perfil', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    userModel.findActiveById.mockImplementation(async (id) => ({
      id,
      perfil: { 11: 'DOCENTE', 12: 'TECNICO', 13: 'COORDENACAO' }[id],
      ativo: 1,
    }));
    laboratorioModel.findById.mockResolvedValue(HEALTH);
    areaModel.findAll.mockResolvedValue(RULES);
  });

  it('o Docente cria solicitação de Saúde com grupos, PAP e dados próprios do token', async () => {
    reservaModel.create.mockResolvedValue(90);
    const response = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(DOCENTE))
      .send({
        laboratorio_id: 1,
        datas: [dataFutura()],
        hora_inicio: '09:00',
        hora_fim: '10:45',
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 60,
        pap_codigo: 'PAP-1',
      })
      .expect(201);
    expect(response.body.data).toEqual({ id: 90, status: 'PENDENTE' });
    expect(reservaModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ docente_id: DOCENTE.id }),
    );
    const [{ blocos }] = reservaModel.create.mock.calls[0];
    expect(blocos).toEqual([
      expect.objectContaining({
        grupo: 1,
        qtd_alunos: 35,
        hora_inicio: '09:00:00',
        hora_fim: '09:50:00',
      }),
      expect.objectContaining({
        grupo: 2,
        qtd_alunos: 25,
        hora_inicio: '09:55:00',
        hora_fim: '10:45:00',
      }),
    ]);
  });

  it.each([TECNICO, COORDENACAO])('impede %s de criar reservas como Docente', async (claims) => {
    await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(claims))
      .send({})
      .expect(403);
    expect(reservaModel.create).not.toHaveBeenCalled();
  });

  it('aplica antecedência mínima e máxima sem acessar o model de criação', async () => {
    await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(DOCENTE))
      .send({
        laboratorio_id: 1,
        datas: [dataFutura(2)],
        hora_inicio: '09:00',
        hora_fim: '09:50',
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 20,
        pap_codigo: 'PAP-1',
      })
      .expect(400);
    await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(DOCENTE))
      .send({
        laboratorio_id: 1,
        datas: [dataFutura(17)],
        hora_inicio: '09:00',
        hora_fim: '09:50',
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 20,
        pap_codigo: 'PAP-1',
      })
      .expect(400);
    expect(reservaModel.create).not.toHaveBeenCalled();
  });

  it('responde conflito quando a capacidade do laboratório mudou antes da gravação', async () => {
    reservaModel.create.mockRejectedValue(
      Object.assign(new Error('capacidade alterada'), {
        code: 'LABORATORIO_CAPACIDADE_ALTERADA',
      }),
    );
    const response = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(DOCENTE))
      .send({
        laboratorio_id: 1,
        datas: [dataFutura()],
        hora_inicio: '09:00',
        hora_fim: '09:50',
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 20,
        pap_codigo: 'PAP-1',
      })
      .expect(409);
    expect(response.body.error).toBe('capacidade alterada');
  });

  it('TI permite datas sem limite máximo e não exige os campos condicionais de Saúde', async () => {
    laboratorioModel.findById.mockResolvedValue({ id: 2, area_id: 2, ativo: true });
    reservaModel.create.mockResolvedValue(91);
    const response = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(DOCENTE))
      .send({
        laboratorio_id: 2,
        datas: [dataFutura(30)],
        hora_inicio: '09:00',
        hora_fim: '10:30',
      })
      .expect(201);
    expect(response.body.data.id).toBe(91);
    expect(reservaModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        qtd_alunos: null,
        pap_codigo: null,
        blocos: [expect.objectContaining({ hora_inicio: '09:00:00', hora_fim: '10:30:00' })],
      }),
    );
  });

  it('rejeita mais datas do que o limite cadastrado na área', async () => {
    const response = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(DOCENTE))
      .send({
        laboratorio_id: 1,
        datas: Array.from({ length: 11 }, (_, index) => dataFutura(5 + index)),
        hora_inicio: '09:00',
        hora_fim: '09:50',
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 20,
        pap_codigo: 'PAP-1',
      })
      .expect(400);
    expect(response.body.error).toMatch(/no máximo 10 datas/);
    expect(reservaModel.create).not.toHaveBeenCalled();
  });

  it('lista apenas as solicitações do Docente autenticado', async () => {
    reservaModel.findForTeacher.mockResolvedValue([]);
    await request(app)
      .get('/api/reservas/mine?periodo=historico')
      .set('Authorization', bearer(DOCENTE))
      .expect(200);
    expect(reservaModel.findForTeacher).toHaveBeenCalledWith(DOCENTE.id, 'historico');
  });

  it('restringe a fila e a decisão a Técnico e Coordenação', async () => {
    reservaModel.findPending.mockResolvedValue([]);
    await request(app)
      .get('/api/reservas/pendentes')
      .set('Authorization', bearer(TECNICO))
      .expect(200);
    await request(app)
      .get('/api/reservas/pendentes')
      .set('Authorization', bearer(DOCENTE))
      .expect(403);
    reservaModel.decide.mockResolvedValue(true);
    await request(app)
      .post('/api/reservas/90/decisao')
      .set('Authorization', bearer(COORDENACAO))
      .send({ decisao: 'APROVADA', justificativa: 'Reserva conforme as regras' })
      .expect(200);
    expect(reservaModel.decide).toHaveBeenCalledWith(
      90,
      COORDENACAO.id,
      'APROVADA',
      'Reserva conforme as regras',
    );
  });

  it('exige justificativa para registrar decisão', async () => {
    const response = await request(app)
      .post('/api/reservas/90/decisao')
      .set('Authorization', bearer(TECNICO))
      .send({ decisao: 'REJEITADA' })
      .expect(400);
    expect(response.body.error).toMatch(/justificativa é obrigatória/);
    expect(reservaModel.decide).not.toHaveBeenCalled();
  });

  it('permite relatório apenas à Coordenação', async () => {
    reservaModel.findOccupancyReport.mockResolvedValue([]);
    await request(app)
      .get('/api/relatorios/ocupacao')
      .set('Authorization', bearer(COORDENACAO))
      .expect(200);
    await request(app)
      .get('/api/relatorios/ocupacao')
      .set('Authorization', bearer(TECNICO))
      .expect(403);
  });
});
