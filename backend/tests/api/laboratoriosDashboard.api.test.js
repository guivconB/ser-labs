import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';
import { buildLaboratorio } from '../helpers/factories.js';

jest.unstable_mockModule('../../src/models/laboratorioModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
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
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

const laboratorioModel = await import('../../src/models/laboratorioModel.js');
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

describe('API /api/laboratorios - Status ao vivo e Dashboard', () => {
  describe('GET /status-ao-vivo', () => {
    it('exige autenticação e permite apenas TECNICO e COORDENACAO', async () => {
      await request(app).get('/api/laboratorios/status-ao-vivo').expect(401);

      await request(app)
        .get('/api/laboratorios/status-ao-vivo')
        .set('Authorization', bearer(DOCENTE))
        .expect(403);
    });

    it.each([
      ['Técnico', TECNICO],
      ['Coordenação', COORDENACAO],
    ])('%s consulta o status ao vivo dos laboratórios', async (_perfil, usuario) => {
      laboratorioModel.findLiveStatus.mockResolvedValue([
        {
          laboratorio_id: 1,
          docente: 'Prof. Diego',
          disciplina: 'Banco de Dados',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          proxima_reserva: '20:15',
        },
        {
          laboratorio_id: 2,
          docente: null,
          disciplina: null,
          hora_inicio: null,
          hora_fim: null,
          proxima_reserva: '19:30',
        },
      ]);

      const res = await request(app)
        .get('/api/laboratorios/status-ao-vivo')
        .set('Authorization', bearer(usuario))
        .expect(200);

      expect(res.body.data).toEqual([
        {
          laboratorio_id: 1,
          situacao: 'EM_AULA',
          docente: 'Prof. Diego',
          disciplina: 'Banco de Dados',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          proxima_reserva: '20:15',
        },
        {
          laboratorio_id: 2,
          situacao: 'LIVRE',
          docente: null,
          disciplina: null,
          hora_inicio: null,
          hora_fim: null,
          proxima_reserva: '19:30',
        },
      ]);
    });
  });

  describe('GET /:id/dashboard', () => {
    it('exige autenticação e bloqueia Docente com 403', async () => {
      await request(app).get('/api/laboratorios/5/dashboard').expect(401);

      await request(app)
        .get('/api/laboratorios/5/dashboard')
        .set('Authorization', bearer(DOCENTE))
        .expect(403);
    });

    it('responde 400 para ID ou período inválido e 404 para laboratório inexistente', async () => {
      await request(app)
        .get('/api/laboratorios/abc/dashboard')
        .set('Authorization', bearer(TECNICO))
        .expect(400);

      await request(app)
        .get('/api/laboratorios/5/dashboard')
        .query({ periodo: 'ANO' })
        .set('Authorization', bearer(TECNICO))
        .expect(400);

      laboratorioModel.findById.mockResolvedValue(null);
      await request(app)
        .get('/api/laboratorios/999/dashboard')
        .set('Authorization', bearer(TECNICO))
        .expect(404);
    });

    it('retorna as métricas do laboratório no período selecionado e os agendamentos da semana', async () => {
      laboratorioModel.findById.mockResolvedValue(
        buildLaboratorio({ id: 5, nome: 'Laboratório de Anatomia', area_codigo: 'SAUDE' }),
      );
      laboratorioModel.countAgendamentosPeriodo.mockResolvedValue(12);
      laboratorioModel.findProfessoresFrequentes.mockResolvedValue([
        { docente_id: 3, docente_nome: 'Profa. Marina', total: 7 },
      ]);
      laboratorioModel.findHorariosMaisSolicitados.mockResolvedValue([
        { hora_inicio: '18:30', total: 5 },
      ]);
      laboratorioModel.findAgendamentosSemana.mockResolvedValue([
        {
          reserva_id: 21,
          data: '2026-11-12',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          docente_nome: 'Profa. Marina',
          disciplina: 'Anatomia',
          status: 'APROVADA',
        },
      ]);

      const res = await request(app)
        .get('/api/laboratorios/5/dashboard')
        .query({ periodo: 'MES' })
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(res.body).toEqual({
        laboratorio: {
          id: 5,
          nome: 'Laboratório de Anatomia',
          localizacao: 'Bloco B, sala 204',
          area_codigo: 'SAUDE',
        },
        periodo: 'MES',
        total_agendamentos: 12,
        professores_frequentes: [{ docente_id: 3, docente_nome: 'Profa. Marina', total: 7 }],
        horarios_mais_solicitados: [{ hora_inicio: '18:30', total: 5 }],
        agendamentos_semana: [
          {
            reserva_id: 21,
            data: '2026-11-12',
            hora_inicio: '18:30',
            hora_fim: '20:10',
            docente_nome: 'Profa. Marina',
            disciplina: 'Anatomia',
            status: 'APROVADA',
          },
        ],
      });
    });
  });
});
