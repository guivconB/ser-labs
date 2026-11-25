import { jest } from '@jest/globals';
import { createRes } from '../../helpers/factories.js';

jest.unstable_mockModule('../../../src/services/relatorioServices.js', () => ({
  parseFiltrosRelatorio: jest.fn(),
  nomeArquivoCsv: jest.fn(),
  getRelatorioOcupacao: jest.fn(),
  getMetricas: jest.fn(),
  gerarCsvRelatorio: jest.fn(),
  getRelatorioCompleto: jest.fn(),
  gerarPdfRelatorio: jest.fn(),
}));

const relatorioService = await import('../../../src/services/relatorioServices.js');
const relatorioController = await import('../../../src/controllers/relatorioController.js');

describe('relatorioController', () => {
  beforeEach(() => {
    relatorioService.nomeArquivoCsv.mockImplementation(
      (mes, meses) => `arquivo-${mes}-${meses}.csv`,
    );
    relatorioService.parseFiltrosRelatorio.mockReturnValue({
      filtros: { area_codigo: null, mes_ano: '2026-11', meses: 1 },
    });
  });

  describe('getOcupacao', () => {
    it('responde 200 com o relatório de ocupação', async () => {
      const payload = {
        ocupacaoGeral: { percentual: 72, saude: 78, tecnologia: 64 },
        horasReservadas: 486,
        docentesTop: [],
        horariosPico: [],
      };
      relatorioService.getRelatorioOcupacao.mockResolvedValue(payload);
      const res = createRes();

      await relatorioController.getOcupacao({ query: {} }, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(payload);
    });

    it('responde 400 quando o filtro é inválido', async () => {
      relatorioService.parseFiltrosRelatorio.mockReturnValueOnce({
        error: 'area_codigo deve ser SAUDE ou TI',
      });
      const res = createRes();

      await relatorioController.getOcupacao({ query: { area_codigo: 'X' } }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'area_codigo deve ser SAUDE ou TI' });
      expect(relatorioService.getRelatorioOcupacao).not.toHaveBeenCalled();
    });
  });

  describe('getMetricas', () => {
    it('responde 200 com as métricas de BI', async () => {
      const payload = {
        porStatus: { APROVADA: 5, PENDENTE: 1, REJEITADA: 1, CANCELADA: 0 },
        taxaAprovacao: 71,
        taxaRejeicao: 14,
        tempoMedioAprovacaoHoras: 3.2,
      };
      relatorioService.getMetricas.mockResolvedValue(payload);
      const res = createRes();

      await relatorioController.getMetricas({ query: {} }, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(payload);
    });

    it('responde 400 quando o filtro é inválido', async () => {
      relatorioService.parseFiltrosRelatorio.mockReturnValueOnce({
        error: 'mes_ano deve estar no formato AAAA-MM',
      });
      const res = createRes();

      await relatorioController.getMetricas({ query: { mes_ano: 'invalido' } }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(relatorioService.getMetricas).not.toHaveBeenCalled();
    });
  });

  describe('exportarRelatorio', () => {
    it('define os headers CSV e responde 200 com o conteúdo', async () => {
      relatorioService.gerarCsvRelatorio.mockResolvedValue('\uFEFFCodigo;Data\n');
      const res = createRes();
      res.setHeader = jest.fn();
      res.send = jest.fn(() => res);

      await relatorioController.exportarRelatorio({ query: { mes_ano: '2026-11' } }, res);

      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv; charset=utf-8');
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="arquivo-2026-11-1.csv"',
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.send).toHaveBeenCalledWith('\uFEFFCodigo;Data\n');
    });

    it('responde 400 quando o filtro é inválido', async () => {
      relatorioService.parseFiltrosRelatorio.mockReturnValueOnce({
        error: 'mes_ano deve estar no formato AAAA-MM',
      });
      const res = createRes();

      await relatorioController.exportarRelatorio({ query: { mes_ano: '9999-99' } }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(relatorioService.gerarCsvRelatorio).not.toHaveBeenCalled();
    });
  });

  describe('getCompleto e exportarRelatorioPdf', () => {
    it('responde 200 com o relatório completo de BI', async () => {
      const payload = { ocupacaoPorLaboratorio: [], cursosTop: [] };
      relatorioService.getRelatorioCompleto.mockResolvedValue(payload);
      const res = createRes();

      await relatorioController.getCompleto({ query: { mes_ano: '2026-11' } }, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(payload);
    });

    it('define headers application/pdf e responde 200 com o buffer PDF', async () => {
      const pdf = Buffer.from('%PDF-1.3');
      relatorioService.gerarPdfRelatorio.mockResolvedValue(pdf);
      const res = createRes();
      res.setHeader = jest.fn();
      res.send = jest.fn(() => res);

      await relatorioController.exportarRelatorioPdf({ query: { mes_ano: '2026-11' } }, res);

      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="relatorio-bi-2026-11.pdf"',
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.send).toHaveBeenCalledWith(pdf);
    });
  });
});
