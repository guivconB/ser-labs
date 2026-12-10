import { jest } from '@jest/globals';
import { DateTime } from 'luxon';

jest.unstable_mockModule('../../../src/models/relatorioModel.js', () => ({
  getHorasPorArea: jest.fn(),
  getDocentesTop: jest.fn(),
  getHorariosPico: jest.fn(),
  getContagemPorStatus: jest.fn(),
  getTempoMedioAprovacao: jest.fn(),
  getDadosExportacao: jest.fn(),
  getOcupacaoPorLaboratorio: jest.fn(),
  getUsoAulas: jest.fn(),
  getFeedbackResumo: jest.fn(),
  getResumoInfraestrutura: jest.fn(),
  getTopCursos: jest.fn(),
}));

const relatorioModel = await import('../../../src/models/relatorioModel.js');
const relatorioService = await import('../../../src/services/relatorioServices.js');

describe('relatorioServices', () => {
  describe('parseFiltrosRelatorio', () => {
    it('usa o mês atual de America/Maceio e area_codigo nulo por padrão', () => {
      const now = DateTime.fromISO('2026-11-12T10:00:00', { zone: 'America/Maceio' });
      expect(relatorioService.parseFiltrosRelatorio({}, now)).toEqual({
        filtros: { area_codigo: null, mes_ano: '2026-11', meses: 1 },
      });
    });

    it.each([
      [
        { area_codigo: 'saude', mes_ano: '2026-10' },
        { area_codigo: 'SAUDE', mes_ano: '2026-10', meses: 1 },
      ],
      [
        { area_codigo: 'TI', mes_ano: '2026-11' },
        { area_codigo: 'TI', mes_ano: '2026-11', meses: 1 },
      ],
      [
        { area: 'SAUDE', mes_ano: '2026-11' },
        { area_codigo: 'SAUDE', mes_ano: '2026-11', meses: 1 },
      ],
      [
        { area_codigo: 'TODAS', mes_ano: '2026-11' },
        { area_codigo: null, mes_ano: '2026-11', meses: 1 },
      ],
      [
        { area_codigo: '  ', mes_ano: '2026-11' },
        { area_codigo: null, mes_ano: '2026-11', meses: 1 },
      ],
    ])('normaliza filtros válidos: %j', (query, esperado) => {
      expect(relatorioService.parseFiltrosRelatorio(query)).toEqual({ filtros: esperado });
    });

    it.each([
      ['3', 3],
      [6, 6],
      ['1', 1],
      ['', 1],
    ])('aceita periodo_meses %j', (periodo, meses) => {
      expect(
        relatorioService.parseFiltrosRelatorio({ mes_ano: '2026-11', periodo_meses: periodo }),
      ).toEqual({ filtros: { area_codigo: null, mes_ano: '2026-11', meses } });
    });

    it.each([
      [{ area_codigo: 'OUTRA' }, 'area_codigo deve ser SAUDE ou TI'],
      [{ periodo_meses: '2' }, 'periodo_meses deve ser 1, 3 ou 6'],
      [{ periodo_meses: '12' }, 'periodo_meses deve ser 1, 3 ou 6'],
      [{ periodo_meses: 'tres' }, 'periodo_meses deve ser 1, 3 ou 6'],
      [{ mes_ano: '2026-13' }, 'mes_ano deve estar no formato AAAA-MM'],
      [{ mes_ano: '11-2026' }, 'mes_ano deve estar no formato AAAA-MM'],
    ])('rejeita filtros inválidos: %j', (query, error) => {
      expect(relatorioService.parseFiltrosRelatorio(query)).toEqual({ error });
    });
  });

  describe('getRelatorioOcupacao', () => {
    beforeEach(() => {
      relatorioModel.getHorasPorArea.mockResolvedValue([
        { area_codigo: 'SAUDE', total_laboratorios: 2, horas_reservadas: 160 },
        { area_codigo: 'TI', total_laboratorios: 1, horas_reservadas: 120 },
      ]);
      relatorioModel.getDocentesTop.mockResolvedValue([
        { nome: 'Profa. Marina Costa', horas: '84.2' },
        { nome: 'Prof. Diego Santos', horas: 72 },
      ]);
      relatorioModel.getHorariosPico.mockResolvedValue([
        { horario: '18:30 - 20:10', solicitacoes: '38' },
      ]);
    });

    it('calcula ocupação geral, saúde e tecnologia para todas as áreas', async () => {
      const result = await relatorioService.getRelatorioOcupacao({
        area_codigo: null,
        mes_ano: '2026-11',
      });

      expect(result).toEqual({
        periodo: { inicio: '2026-11', fim: '2026-11', meses: 1 },
        ocupacaoGeral: {
          percentual: 58,
          saude: 50,
          tecnologia: 75,
        },
        horasReservadas: 280,
        docentesTop: [
          { nome: 'Profa. Marina Costa', horas: 84 },
          { nome: 'Prof. Diego Santos', horas: 72 },
        ],
        horariosPico: [{ horario: '18:30 - 20:10', solicitacoes: 38 }],
      });
    });

    it('filtra horasReservadas e percentual por SAUDE e TI', async () => {
      const saude = await relatorioService.getRelatorioOcupacao({
        area_codigo: 'SAUDE',
        mes_ano: '2026-11',
      });
      expect(saude.ocupacaoGeral.percentual).toBe(50);
      expect(saude.horasReservadas).toBe(160);

      const ti = await relatorioService.getRelatorioOcupacao({
        area_codigo: 'TI',
        mes_ano: '2026-11',
      });
      expect(ti.ocupacaoGeral.percentual).toBe(75);
      expect(ti.horasReservadas).toBe(120);
    });

    it('multiplica a capacidade pelos meses da janela e repassa os meses ao model', async () => {
      const result = await relatorioService.getRelatorioOcupacao({
        area_codigo: null,
        mes_ano: '2026-11',
        meses: 3,
      });

      // 280 h em 3 labs x 160 h x 3 meses = 1440 h => 19%
      expect(result.ocupacaoGeral).toEqual({ percentual: 19, saude: 17, tecnologia: 25 });
      expect(result.periodo).toEqual({ inicio: '2026-09', fim: '2026-11', meses: 3 });
      expect(relatorioModel.getHorasPorArea).toHaveBeenCalledWith({ mes_ano: '2026-11', meses: 3 });
      expect(relatorioModel.getDocentesTop).toHaveBeenCalledWith({
        mes_ano: '2026-11',
        meses: 3,
        area_codigo: null,
      });
    });

    it('retorna 0% quando não há laboratórios ativos', async () => {
      relatorioModel.getHorasPorArea.mockResolvedValue([]);
      relatorioModel.getDocentesTop.mockResolvedValue([]);
      relatorioModel.getHorariosPico.mockResolvedValue([]);

      const result = await relatorioService.getRelatorioOcupacao({ mes_ano: '2026-11' });

      expect(result).toEqual({
        periodo: { inicio: '2026-11', fim: '2026-11', meses: 1 },
        ocupacaoGeral: { percentual: 0, saude: 0, tecnologia: 0 },
        horasReservadas: 0,
        docentesTop: [],
        horariosPico: [],
      });
    });
  });

  describe('getMetricas', () => {
    it('calcula taxas de aprovação e rejeição e tempo médio', async () => {
      relatorioModel.getContagemPorStatus.mockResolvedValue([
        { status: 'APROVADA', total: 6 },
        { status: 'REJEITADA', total: 2 },
        { status: 'PENDENTE', total: 1 },
        { status: 'CANCELADA', total: 1 },
      ]);
      relatorioModel.getTempoMedioAprovacao.mockResolvedValue('4.56');

      const result = await relatorioService.getMetricas({
        area_codigo: 'SAUDE',
        mes_ano: '2026-11',
      });

      expect(result).toEqual({
        porStatus: {
          APROVADA: 6,
          PENDENTE: 1,
          REJEITADA: 2,
          CANCELADA: 1,
        },
        taxaAprovacao: 60,
        taxaRejeicao: 20,
        tempoMedioAprovacaoHoras: 4.6,
      });
    });

    it('retorna zeros quando não há solicitações no período', async () => {
      relatorioModel.getContagemPorStatus.mockResolvedValue([]);
      relatorioModel.getTempoMedioAprovacao.mockResolvedValue(null);

      const result = await relatorioService.getMetricas({ mes_ano: '2026-11' });

      expect(result).toEqual({
        porStatus: { APROVADA: 0, PENDENTE: 0, REJEITADA: 0, CANCELADA: 0 },
        taxaAprovacao: 0,
        taxaRejeicao: 0,
        tempoMedioAprovacaoHoras: 0,
      });
    });
  });

  describe('descreverPeriodo e nomeArquivoCsv', () => {
    it('calcula o primeiro mês da janela, inclusive virando o ano', () => {
      expect(relatorioService.descreverPeriodo('2026-11', 6)).toEqual({
        inicio: '2026-06',
        fim: '2026-11',
        meses: 6,
      });
      expect(relatorioService.descreverPeriodo('2027-02', 3).inicio).toBe('2026-12');
    });

    it('mantém o nome antigo para 1 mês e usa a faixa para janelas maiores', () => {
      expect(relatorioService.nomeArquivoCsv('2026-11', 1)).toBe('relatorio-reservas-2026-11.csv');
      expect(relatorioService.nomeArquivoCsv('2026-11', 3)).toBe(
        'relatorio-reservas-2026-09-a-2026-11.csv',
      );
    });
  });

  describe('formatCsvField', () => {
    it.each([
      ['=HYPERLINK("http://x")', `"'=HYPERLINK(""http://x"")"`],
      ['+5+cmd', "'+5+cmd"],
      ['-2+3', "'-2+3"],
      ['@SUM(A1)', "'@SUM(A1)"],
      ['\tcomeça com tab', "'\tcomeça com tab"],
    ])('neutraliza texto que viraria fórmula na planilha (%j)', (entrada, saida) => {
      expect(relatorioService.formatCsvField(entrada)).toBe(saida);
    });

    it('não mexe em texto comum, números, vazio e hífen no meio', () => {
      expect(relatorioService.formatCsvField('Anatomia - Prática')).toBe('Anatomia - Prática');
      expect(relatorioService.formatCsvField(30)).toBe('30');
      expect(relatorioService.formatCsvField(null)).toBe('');
      expect(relatorioService.formatCsvField('')).toBe('');
    });
  });

  describe('gerarCsvRelatorio', () => {
    it('gera CSV com BOM UTF-8, cabeçalho e campos escapados com ponto e vírgula', async () => {
      relatorioModel.getDadosExportacao.mockResolvedValue([
        {
          codigo: 'SAU-2026-00001',
          data: '2026-11-20',
          hora_inicio: '18:30',
          hora_fim: '20:10',
          laboratorio: 'Anatomia 1',
          area: 'SAUDE',
          docente: 'Profa. Marina Costa',
          curso: 'Enfermagem',
          disciplina: 'Anatomia; Básica',
          qtd_alunos: 30,
          status: 'APROVADA',
          criado_em: '2026-11-10 14:00:00',
          decisao: 'APROVADA',
          justificativa: 'Aprovado "ok"',
        },
      ]);

      const csv = await relatorioService.gerarCsvRelatorio({ mes_ano: '2026-11' });

      expect(csv.startsWith('\uFEFF')).toBe(true);
      const linhas = csv.slice(1).split('\n');
      expect(linhas[0]).toBe(
        'Codigo;Data;HoraInicio;HoraFim;Laboratorio;Area;Docente;Curso;Disciplina;QtdAlunos;Status;CriadoEm;Decisao;Justificativa',
      );
      expect(linhas[1]).toBe(
        'SAU-2026-00001;2026-11-20;18:30;20:10;Anatomia 1;SAUDE;Profa. Marina Costa;Enfermagem;"Anatomia; Básica";30;APROVADA;2026-11-10 14:00:00;APROVADA;"Aprovado ""ok"""',
      );
    });
  });

  describe('getRelatorioCompleto e gerarPdfRelatorio', () => {
    beforeEach(() => {
      relatorioModel.getHorasPorArea.mockResolvedValue([
        { area_codigo: 'SAUDE', total_laboratorios: 1, horas_reservadas: 80 },
        { area_codigo: 'TI', total_laboratorios: 1, horas_reservadas: 40 },
      ]);
      relatorioModel.getDocentesTop.mockResolvedValue([{ nome: 'Profa. Marina', horas: 40 }]);
      relatorioModel.getHorariosPico.mockResolvedValue([
        { horario: '18:30 - 20:10', solicitacoes: 10 },
      ]);
      relatorioModel.getContagemPorStatus.mockResolvedValue([{ status: 'APROVADA', total: 10 }]);
      relatorioModel.getTempoMedioAprovacao.mockResolvedValue(2.5);
      relatorioModel.getOcupacaoPorLaboratorio.mockResolvedValue([
        {
          id: 1,
          nome: 'Anatomia 1',
          area_codigo: 'SAUDE',
          capacidade: 40,
          horas_reservadas: 80,
          total_reservas: 5,
          total_alunos: 150,
        },
      ]);
      relatorioModel.getUsoAulas.mockResolvedValue({
        blocos_aprovados: 10,
        aulas_iniciadas: 8,
        aulas_finalizadas: 7,
        duracao_media_min: 95.4,
      });
      relatorioModel.getFeedbackResumo.mockResolvedValue({
        total_avaliacoes: 6,
        nota_media: 4.56,
      });
      relatorioModel.getResumoInfraestrutura.mockResolvedValue({
        operacionais: 20,
        em_manutencao: 2,
        abertas: 1,
        resolvidas: 4,
      });
      relatorioModel.getTopCursos.mockResolvedValue([
        { curso: 'Enfermagem', solicitacoes: 5, horas: 40, alunos: 150 },
      ]);
      relatorioModel.getDadosExportacao.mockResolvedValue([]);
    });

    it('consolida todos os indicadores de BI em getRelatorioCompleto', async () => {
      const completo = await relatorioService.getRelatorioCompleto({ mes_ano: '2026-11' });

      expect(completo.ocupacaoPorLaboratorio).toEqual([
        {
          id: 1,
          nome: 'Anatomia 1',
          area_codigo: 'SAUDE',
          capacidade: 40,
          horasReservadas: 80,
          percentualOcupacao: 50,
          totalReservas: 5,
          totalAlunos: 150,
        },
      ]);
      expect(completo.usoAulas).toEqual({
        blocosAprovados: 10,
        aulasIniciadas: 8,
        aulasFinalizadas: 7,
        taxaComparecimento: 80,
        duracaoMediaMin: 95,
      });
      expect(completo.feedbacks).toEqual({ totalAvaliacoes: 6, notaMedia: 4.6 });
      expect(completo.infraestrutura).toEqual({
        equipamentosOperacionais: 20,
        equipamentosManutencao: 2,
        ocorrenciasAbertas: 1,
        ocorrenciasResolvidas: 4,
      });
      expect(completo.cursosTop).toEqual([
        { curso: 'Enfermagem', solicitacoes: 5, horas: 40, alunos: 150 },
      ]);
    });

    it('gera um buffer PDF válido em gerarPdfRelatorio', async () => {
      const pdfBuffer = await relatorioService.gerarPdfRelatorio({ mes_ano: '2026-11' });

      expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
      expect(pdfBuffer.subarray(0, 4).toString()).toBe('%PDF');
    });
  });
});
