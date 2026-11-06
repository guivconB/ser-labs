import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { isoDateFromToday } from '@/shared/lib';
import { ReservaCard } from './ReservaCard.jsx';

const RESERVA_EXEMPLO = {
  id: 101,
  codigo: 'FFB172730402',
  status: 'APROVADA',
  laboratorio: {
    id: 6,
    nome: 'Farmacotécnica, Farmacognosia e Bromatologia',
    area_codigo: 'SAUDE',
  },
  data: isoDateFromToday(0),
  hora_inicio: '14:30',
  hora_fim: '15:20',
  disciplina: 'Banco de Dados',
  periodo_turma: '6º A',
  pap_codigo: '00012',
  curso: 'Ciências da Computação',
};

describe('ReservaCard (Bloco C1)', () => {
  it('renderiza todos os campos do ticket da reserva e a data relativa', () => {
    render(<ReservaCard reserva={RESERVA_EXEMPLO} variant="proxima" />);

    expect(screen.getByText('Saúde')).toBeInTheDocument();
    expect(screen.getByText('Aprovada')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Farmacotécnica, Farmacognosia e Bromatologia/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Hoje')).toBeInTheDocument();
    expect(screen.getByText('14:30')).toBeInTheDocument();
    expect(screen.getByText('(14:30 – 15:20)')).toBeInTheDocument();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('6º A')).toBeInTheDocument();
    expect(screen.getByText('00012')).toBeInTheDocument();
    expect(screen.getByText('Ciências da Computação')).toBeInTheDocument();
    expect(screen.getByText('FFB172730402')).toBeInTheDocument();
  });

  it('copia o código do agendamento ao clicar em Copiar', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText },
    });

    render(<ReservaCard reserva={RESERVA_EXEMPLO} />);

    const copyBtn = screen.getByRole('button', { name: /Copiar código FFB172730402/i });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('FFB172730402');
      expect(screen.getByRole('button', { name: /Copiar código FFB172730402/i })).toHaveTextContent(
        'Copiado!',
      );
    });
  });
});
