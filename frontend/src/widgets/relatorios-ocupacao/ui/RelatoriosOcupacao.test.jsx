import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
}));

describe('RelatoriosOcupacao', () => {
  it('exibe indicadores, rankings e filtros', async () => {
    render(<RelatoriosOcupacao />);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(await screen.findByText('Taxa de ocupação geral')).toBeInTheDocument();
    expect(screen.getByText('486h')).toBeInTheDocument();
    expect(screen.getByText('Profa. Marina Costa')).toBeInTheDocument();
    expect(screen.getByText('Horários de pico')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('TI'));
    await waitFor(() => expect(screen.getByDisplayValue('TI')).toBeChecked());
  });
});
