import { exportarRelatorio, getMetricas, getRelatorioOcupacao } from './relatorioApi.js';

describe('relatorioApi', () => {
  describe('Modo Mock (useMocks: true)', () => {
    it('retorna ocupação mockada com dados completos', async () => {
      const relatorio = await getRelatorioOcupacao({ area: 'TODAS' }, { useMocks: true });
      expect(relatorio.ocupacaoGeral.percentual).toBe(72);
      expect(relatorio.horasReservadas).toBe(486);
      expect(relatorio.docentesTop.length).toBeGreaterThan(0);
      expect(relatorio.horariosPico.length).toBeGreaterThan(0);
    });

    it('retorna métricas gerenciais mockadas', async () => {
      const metricas = await getMetricas({ area: 'TODAS' }, { useMocks: true });
      expect(metricas.taxaAprovacao).toBe(82.4);
      expect(metricas.taxaRejeicao).toBe(17.6);
      expect(metricas.tempoMedioAprovacaoHoras).toBe(4.2);
    });

    it('exportarRelatorio dispara download no modo mock', async () => {
      const appendSpy = jest.spyOn(document.body, 'appendChild');
      const originalCreateObjectURL = window.URL.createObjectURL;
      const originalRevokeObjectURL = window.URL.revokeObjectURL;
      window.URL.createObjectURL = jest.fn(() => 'blob:mock-csv-url');
      window.URL.revokeObjectURL = jest.fn();

      try {
        const ok = await exportarRelatorio(
          { area: 'TODAS', mesAno: '2026-11' },
          { useMocks: true },
        );
        expect(ok).toBe(true);
        expect(appendSpy).toHaveBeenCalled();
      } finally {
        window.URL.createObjectURL = originalCreateObjectURL;
        window.URL.revokeObjectURL = originalRevokeObjectURL;
      }
    });
  });

  describe('Modo Real (useMocks: false)', () => {
    beforeEach(() => {
      jest.restoreAllMocks();
    });

    it('getRelatorioOcupacao busca em /api/relatorios/ocupacao sem envelopar em data', async () => {
      const dadosDiretos = {
        ocupacaoGeral: { percentual: 50, saude: 60, tecnologia: 40 },
        horasReservadas: 120,
        docentesTop: [{ nome: 'Prof. Teste', horas: 30 }],
        horariosPico: [{ horario: '18:30 - 20:10', solicitacoes: 10 }],
      };

      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => dadosDiretos,
      });

      const res = await getRelatorioOcupacao(
        { area: 'SAUDE', mesAno: '2026-11' },
        { useMocks: false },
      );
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/relatorios/ocupacao?area=SAUDE&mes_ano=2026-11'),
        expect.any(Object),
      );
      expect(res.ocupacaoGeral.percentual).toBe(50);
      expect(res.horasReservadas).toBe(120);
    });

    it('getMetricas busca em /api/relatorios/metricas', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          porStatus: { pendentes: 1, aprovadas: 5, rejeitadas: 0, canceladas: 0 },
          taxaAprovacao: 100,
          taxaRejeicao: 0,
          tempoMedioAprovacaoHoras: 1.5,
        }),
      });

      const res = await getMetricas({ area: 'TI', mesAno: '2026-11' }, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/relatorios/metricas?area=TI&mes_ano=2026-11'),
        expect.any(Object),
      );
      expect(res.taxaAprovacao).toBe(100);
    });

    it('getMetricas normaliza porStatus com chaves em maiúsculo vindas do backend', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          porStatus: { APROVADA: 12, PENDENTE: 3, REJEITADA: 2, CANCELADA: 1 },
          taxaAprovacao: 85.7,
          taxaRejeicao: 14.3,
          tempoMedioAprovacaoHoras: 2.1,
        }),
      });

      const res = await getMetricas(
        { area_codigo: 'SAUDE', mes_ano: '2026-11' },
        { useMocks: false },
      );
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/relatorios/metricas?area_codigo=SAUDE&mes_ano=2026-11'),
        expect.any(Object),
      );
      expect(res.porStatus.APROVADA).toBe(12);
      expect(res.porStatus.aprovadas).toBe(12);
      expect(res.porStatus.REJEITADA).toBe(2);
      expect(res.porStatus.rejeitadas).toBe(2);
    });

    it('exportarRelatorio busca em /api/relatorios/exportar com getBlob e dispara download', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        blob: async () => new Blob(['col1;col2\nval1;val2']),
      });
      const appendSpy = jest.spyOn(document.body, 'appendChild');
      const originalCreateObjectURL = window.URL.createObjectURL;
      const originalRevokeObjectURL = window.URL.revokeObjectURL;
      window.URL.createObjectURL = jest.fn(() => 'blob:mock-csv-url');
      window.URL.revokeObjectURL = jest.fn();

      try {
        const ok = await exportarRelatorio(
          { area: 'SAUDE', mesAno: '2026-11' },
          { useMocks: false },
        );
        expect(ok).toBe(true);
        expect(globalThis.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/relatorios/exportar?area=SAUDE&mes_ano=2026-11'),
          expect.any(Object),
        );
        expect(appendSpy).toHaveBeenCalled();
      } finally {
        window.URL.createObjectURL = originalCreateObjectURL;
        window.URL.revokeObjectURL = originalRevokeObjectURL;
      }
    });
  });
});
