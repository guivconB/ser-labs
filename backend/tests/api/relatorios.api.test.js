import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/relatorioModel.js', () => ({
  getHorasPorArea: jest.fn(),
  getDocentesTop: jest.fn(),
  getHorariosPico: jest.fn(),
  getContagemPorStatus: jest.fn(),
  getTempoMedioAprovacao: jest.fn(),
  getDadosExportacao: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

const relatorioModel = await import('../../src/models/relatorioModel.js');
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

describe('API /api/relatorios', () => {
  describe('GET /ocupacao', () => {
    it('exige autenticação (401) e restringe à Coordenação (403 para Docente e Técnico)', async () => {
      await request(app).get('/api/relatorios/ocupacao').expect(401);

      await request(app)
        .get('/api/relatorios/ocupacao')
        .set('Authorization', bearer(DOCENTE))
        .expect(403);

      await request(app)
        .get('/api/relatorios/ocupacao')
        .set('Authorization', bearer(TECNICO))
        .expect(403);
    });

    it('retorna o relatório de ocupação com filtros de area_codigo e mes_ano', async () => {
      relatorioModel.getHorasPorArea.mockResolvedValue([
        { area_codigo: 'SAUDE', total_laboratorios: 2, horas_reservadas: 160 },
        { area_codigo: 'TI', total_laboratorios: 1, horas_reservadas: 80 },
      ]);
      relatorioModel.getDocentesTop.mockResolvedValue([
        { nome: 'Profa. Marina Costa', horas: 84 },
        { nome: 'Prof. Diego Santos', horas: 72 },
      ]);
      relatorioModel.getHorariosPico.mockResolvedValue([
        { horario: '18:30 - 20:10', solicitacoes: 38 },
        { horario: '14:30 - 15:20', solicitacoes: 25 },
      ]);

      const res = await request(app)
        .get('/api/relatorios/ocupacao')
        .query({ area_codigo: 'SAUDE', mes_ano: '2026-11' })
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(res.body).toEqual({
        periodo: { inicio: '2026-11', fim: '2026-11', meses: 1 },
        ocupacaoGeral: { percentual: 50, saude: 50, tecnologia: 50 },
        horasReservadas: 160,
        docentesTop: [
          { nome: 'Profa. Marina Costa', horas: 84 },
          { nome: 'Prof. Diego Santos', horas: 72 },
        ],
        horariosPico: [
          { horario: '18:30 - 20:10', solicitacoes: 38 },
          { horario: '14:30 - 15:20', solicitacoes: 25 },
        ],
      });
      expect(relatorioModel.getDocentesTop).toHaveBeenCalledWith({
        area_codigo: 'SAUDE',
        mes_ano: '2026-11',
        meses: 1,
        unidade_id: 1,
      });
    });

    it('aceita periodo_meses e recusa valores fora de 1, 3 e 6', async () => {
      relatorioModel.getHorasPorArea.mockResolvedValue([]);
      relatorioModel.getDocentesTop.mockResolvedValue([]);
      relatorioModel.getHorariosPico.mockResolvedValue([]);

      const res = await request(app)
        .get('/api/relatorios/ocupacao')
        .query({ mes_ano: '2026-11', periodo_meses: 6 })
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(res.body.periodo).toEqual({ inicio: '2026-06', fim: '2026-11', meses: 6 });
      expect(relatorioModel.getHorariosPico).toHaveBeenCalledWith(
        expect.objectContaining({ mes_ano: '2026-11', meses: 6 }),
      );

      await request(app)
        .get('/api/relatorios/ocupacao')
        .query({ periodo_meses: 2 })
        .set('Authorization', bearer(COORDENACAO))
        .expect(400);
    });

    it('responde 400 para area_codigo ou mes_ano inválidos', async () => {
      await request(app)
        .get('/api/relatorios/ocupacao')
        .query({ area_codigo: 'INVALIDA' })
        .set('Authorization', bearer(COORDENACAO))
        .expect(400);

      await request(app)
        .get('/api/relatorios/ocupacao')
        .query({ mes_ano: '2026-99' })
        .set('Authorization', bearer(COORDENACAO))
        .expect(400);
    });
  });

  describe('GET /metricas', () => {
    it('bloqueia Docente com 403 e retorna indicadores de BI para Coordenação', async () => {
      await request(app)
        .get('/api/relatorios/metricas')
        .set('Authorization', bearer(DOCENTE))
        .expect(403);

      relatorioModel.getContagemPorStatus.mockResolvedValue([
        { status: 'APROVADA', total: 8 },
        { status: 'REJEITADA', total: 2 },
      ]);
      relatorioModel.getTempoMedioAprovacao.mockResolvedValue(3.5);

      const res = await request(app)
        .get('/api/relatorios/metricas')
        .query({ mes_ano: '2026-11' })
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(res.body).toEqual({
        porStatus: {
          APROVADA: 8,
          PENDENTE: 0,
          REJEITADA: 2,
          CANCELADA: 0,
        },
        taxaAprovacao: 80,
        taxaRejeicao: 20,
        tempoMedioAprovacaoHoras: 3.5,
      });
    });
  });

  describe('GET /exportar', () => {
    it('gera arquivo CSV com BOM UTF-8, headers corretos e colunas esperadas', async () => {
      relatorioModel.getDadosExportacao.mockResolvedValue([
        {
          codigo: 'SAU-2026-00010',
          data: '2026-11-15',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          laboratorio: 'Anatomia 1',
          area: 'SAUDE',
          docente: 'Profa. Marina Costa',
          curso: 'Enfermagem',
          disciplina: 'Anatomia Humana',
          qtd_alunos: 30,
          status: 'APROVADA',
          criado_em: '2026-11-01 10:00:00',
          decisao: 'APROVADA',
          justificativa: 'Horário disponível',
        },
      ]);

      const res = await request(app)
        .get('/api/relatorios/exportar')
        .query({ area_codigo: 'SAUDE', mes_ano: '2026-11' })
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(res.headers['content-type']).toMatch(/text\/csv.*charset=utf-8/i);
      expect(res.headers['content-disposition']).toBe(
        'attachment; filename="relatorio-reservas-2026-11.csv"',
      );
      expect(res.text).toContain(
        'Codigo;Data;HoraInicio;HoraFim;Laboratorio;Area;Docente;Curso;Disciplina;QtdAlunos;Status;CriadoEm;Decisao;Justificativa',
      );
      expect(res.text).toContain(
        'SAU-2026-00010;2026-11-15;18:30;20:10;Anatomia 1;SAUDE;Profa. Marina Costa;Enfermagem;Anatomia Humana;30;APROVADA;2026-11-01 10:00:00;APROVADA;Horário disponível',
      );
    });

    it('nomeia o CSV com a faixa de meses quando o período é maior que 1', async () => {
      relatorioModel.getDadosExportacao.mockResolvedValue([]);

      const res = await request(app)
        .get('/api/relatorios/exportar')
        .query({ mes_ano: '2026-11', periodo_meses: 3 })
        .set('Authorization', bearer(COORDENACAO))
        .expect(200);

      expect(res.headers['content-disposition']).toBe(
        'attachment; filename="relatorio-reservas-2026-09-a-2026-11.csv"',
      );
    });
  });
});
