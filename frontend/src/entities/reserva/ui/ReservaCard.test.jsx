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
  // Os testes de cópia trocam navigator.clipboard e document.execCommand.
  // Restaurar no afterEach garante que um teste que falhe não afete os outros.
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalExecCommand = document.execCommand;

  function setClipboard(value) {
    Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
  }

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      delete navigator.clipboard;
    }
    if (originalExecCommand === undefined) {
      delete document.execCommand;
    } else {
      document.execCommand = originalExecCommand;
    }
  });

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

  it('reserva sem status NÃO mostra "Aprovada" e mostra "—", e sem área NÃO mostra "Tecnologia" e mostra "—"', () => {
    const reservaSemStatusEArea = {
      ...RESERVA_EXEMPLO,
      status: null,
      laboratorio: {
        id: 6,
        nome: 'Lab Sem Área',
      },
    };

    const { container } = render(<ReservaCard reserva={reservaSemStatusEArea} />);

    expect(screen.queryByText('Aprovada')).not.toBeInTheDocument();
    expect(screen.queryByText('Tecnologia')).not.toBeInTheDocument();
    expect(screen.getByText('—', { selector: '.reserva-card__status' })).toBeInTheDocument();
    expect(screen.getByText('—', { selector: '.reserva-card__area-chip' })).toBeInTheDocument();
    expect(container.querySelector('.reserva-card__status--desconhecido')).toBeInTheDocument();
    expect(container.querySelector('.reserva-card--area-saude')).not.toBeInTheDocument();
    expect(container.querySelector('.reserva-card--area-ti')).not.toBeInTheDocument();
  });

  it('status fora da lista ou só com espaços fica neutro', () => {
    const { container, rerender } = render(
      <ReservaCard reserva={{ ...RESERVA_EXEMPLO, status: '   ' }} />,
    );
    expect(container.querySelector('.reserva-card__status')).toHaveClass(
      'reserva-card__status--desconhecido',
    );
    expect(screen.getByText('—', { selector: '.reserva-card__status' })).toBeInTheDocument();

    rerender(<ReservaCard reserva={{ ...RESERVA_EXEMPLO, status: 'EM_ANALISE' }} />);
    expect(container.querySelector('.reserva-card__status')).toHaveClass(
      'reserva-card__status--desconhecido',
    );
  });

  it('copia o código do agendamento ao clicar em Copiar', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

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

  it('sem navigator.clipboard e com execCommand retornando false, não aparece "Copiado!"', async () => {
    setClipboard(undefined);
    document.execCommand = jest.fn().mockReturnValue(false);

    render(<ReservaCard reserva={RESERVA_EXEMPLO} />);

    const copyBtn = screen.getByRole('button', { name: /Copiar código FFB172730402/i });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(screen.queryByText('Copiado!')).not.toBeInTheDocument();
      expect(screen.getByText('Copie manualmente')).toBeInTheDocument();
    });
  });

  it('se o execCommand lançar erro, não deixa o textarea temporário na página', async () => {
    setClipboard(undefined);
    document.execCommand = jest.fn(() => {
      throw new Error('não suportado');
    });

    render(<ReservaCard reserva={RESERVA_EXEMPLO} />);
    fireEvent.click(screen.getByRole('button', { name: /Copiar código FFB172730402/i }));

    expect(await screen.findByText('Copie manualmente')).toBeInTheDocument();
    expect(document.querySelector('textarea')).toBeNull();
  });
});
