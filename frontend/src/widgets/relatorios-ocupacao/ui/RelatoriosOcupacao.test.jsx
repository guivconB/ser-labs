import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as relatorioApi from '@/entities/relatorio';
import { ToastProvider } from '@/shared/ui/Toast';
import { RelatoriosOcupacao } from './RelatoriosOcupacao.jsx';

jest.mock('@/entities/relatorio', () => ({
  getRelatorioOcupacao: jest.fn(() =>
    Promise.resolve({
      ocupacaoGeral: { percentual: 72, saude: 78, tecnologia: 64 },
      horasReservadas: 486,
      docentesTop: [{ nome: 'Profa. Marina Costa', horas: 84 }],
      horariosPico: [{ horario: '18:30 - 20:10', solicitacoes: 38 }],
    }),
  ),
  getMetricas: jest.fn(() =>
    Promise.resolve({
      porStatus: { pendentes: 2, aprovadas: 14, rejeitadas: 3, canceladas: 1 },
      taxaAprovacao: 82.4,
      taxaRejeicao: 17.6,
      tempoMedioAprovacaoHoras: 4.2,
    }),
  ),
  getRelatorioCompleto: jest.fn(() =>
    Promise.resolve({
      ocupacaoPorLaboratorio: [
        {
          id: 1,
          nome: 'Anatomia 1',
          area_codigo: 'SAUDE',
          horasReservadas: 90,
          percentualOcupacao: 56,
          totalReservas: 12,
          totalAlunos: 360,
        },
      ],
      usoAulas: {
        blocosAprovados: 14,
        aulasIniciadas: 11,
        aulasFinalizadas: 10,
        taxaComparecimento: 79,
        duracaoMediaMin: 92,
      },
      feedbacks: { totalAvaliacoes: 8, notaMedia: 4.7 },
      infraestrutura: {
        equipamentosOperacionais: 24,
        equipamentosManutencao: 2,
        ocorrenciasAbertas: 1,
        ocorrenciasResolvidas: 3,
      },
      cursosTop: [{ curso: 'Enfermagem', solicitacoes: 9, horas: 90, alunos: 270 }],
    }),
  ),
  exportarRelatorio: jest.fn(() => Promise.resolve(true)),
  exportarRelatorioPdf: jest.fn(() => Promise.resolve(true)),
  PERIODOS_RELATORIO: [1, 3, 6],
  descreverJanela: jest.requireActual('@/entities/relatorio').descreverJanela,
}));

function renderWidget() {
  return render(
    <ToastProvider>
      <RelatoriosOcupacao />
    </ToastProvider>,
  );
}

describe('RelatoriosOcupacao', () => {
  it('exibe indicadores, ocupação por laboratório, rankings, métricas e filtros', async () => {
    renderWidget();

    expect(screen.getByText('Carregando relatório...')).toBeInTheDocument();
    expect(await screen.findByText('Taxa de ocupação geral')).toBeInTheDocument();
    expect(screen.getByText('486h')).toBeInTheDocument();
    expect(screen.getByText('82.4%')).toBeInTheDocument();
    expect(screen.getByText('4.2h')).toBeInTheDocument();
    expect(screen.getByText('79%')).toBeInTheDocument();
    expect(screen.getByText('4.7/5')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Distribuição de 20 solicitações por status/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Gráfico de barras de ocupação por laboratório/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Gráfico de colunas dos horários de pico/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Anatomia 1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Profa. Marina Costa')).toBeInTheDocument();
    expect(screen.getByText('Horários de pico')).toBeInTheDocument();
    expect(screen.getByText('Enfermagem')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar PDF' })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('TI'));
    await waitFor(() => expect(screen.getByDisplayValue('TI')).toBeChecked());
  });

  it('troca a janela para 3 meses, refaz as buscas e exporta o mesmo período', async () => {
    renderWidget();
    await screen.findByText('Taxa de ocupação geral');
    expect(screen.getByText('Horas reservadas no mês')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('3 meses'));

    await waitFor(() =>
      expect(relatorioApi.getRelatorioOcupacao).toHaveBeenLastCalledWith(
        expect.objectContaining({ periodoMeses: 3 }),
      ),
    );
    expect(relatorioApi.getMetricas).toHaveBeenLastCalledWith(
      expect.objectContaining({ periodoMeses: 3 }),
    );
    expect(await screen.findByText('Horas reservadas no período')).toBeInTheDocument();
    expect(screen.getByText('Até o mês')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Até o mês'), { target: { value: '2026-11' } });
    expect(await screen.findByText('set/2026 a nov/2026')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await waitFor(() =>
      expect(relatorioApi.exportarRelatorio).toHaveBeenLastCalledWith(
        expect.objectContaining({ mesAno: '2026-11', periodoMeses: 3 }),
      ),
    );
  });

  it('permite exportar relatório CSV e PDF pelos botões do cabeçalho', async () => {
    renderWidget();
    await screen.findByText('Taxa de ocupação geral');

    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await waitFor(() => {
      expect(relatorioApi.exportarRelatorio).toHaveBeenCalledWith(
        expect.objectContaining({ area: 'TODAS' }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Exportar PDF' }));
    await waitFor(() => {
      expect(relatorioApi.exportarRelatorioPdf).toHaveBeenCalledWith(
        expect.objectContaining({ area: 'TODAS' }),
      );
    });
  });

  it('prefere relatorio.periodo da API e limpa métricas quando /metricas falha', async () => {
    relatorioApi.getRelatorioOcupacao.mockResolvedValueOnce({
      periodo: { inicio: '2026-08', fim: '2026-10', meses: 3 },
      ocupacaoGeral: { percentual: 60, saude: 70, tecnologia: 50 },
      horasReservadas: 300,
      docentesTop: [{ nome: 'Prof. Teste', horas: 40 }],
      horariosPico: [{ horario: '08:00 - 10:00', solicitacoes: 12 }],
    });
    relatorioApi.getMetricas.mockRejectedValueOnce(new Error('Falha em métricas'));

    renderWidget();
    expect(await screen.findByText('ago/2026 a out/2026')).toBeInTheDocument();
    expect(screen.queryByText('Taxa de aprovação')).not.toBeInTheDocument();
  });
});
