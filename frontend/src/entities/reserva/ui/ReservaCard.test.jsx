import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  describe('feedback de cópia (timer)', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      setClipboard({ writeText: jest.fn().mockResolvedValue(undefined) });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    async function clicarCopiar() {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Copiar código FFB172730402/i }));
      });
    }

    it('um segundo clique reinicia os 2 segundos do "Copiado!"', async () => {
      render(<ReservaCard reserva={RESERVA_EXEMPLO} />);

      await clicarCopiar();
      act(() => jest.advanceTimersByTime(1500));
      await clicarCopiar();

      // 2,1 s depois do 1º clique: o timer antigo foi cancelado, então ainda mostra
      act(() => jest.advanceTimersByTime(600));
      expect(screen.getByText('Copiado!')).toBeInTheDocument();

      // 2 s depois do 2º clique: volta para "Copiar"
      act(() => jest.advanceTimersByTime(1400));
      expect(screen.queryByText('Copiado!')).not.toBeInTheDocument();
    });

    it('ao desmontar o card, o timer do feedback é cancelado', async () => {
      const setTimeoutSpy = jest.spyOn(window, 'setTimeout');
      const clearTimeoutSpy = jest.spyOn(window, 'clearTimeout');
      const { unmount } = render(<ReservaCard reserva={RESERVA_EXEMPLO} />);

      await clicarCopiar();
      await clicarCopiar();

      // Só os timers de 2 s são do feedback (o React agenda outros por conta própria)
      const idsDoFeedback = setTimeoutSpy.mock.calls
        .map((call, i) => (call[1] === 2000 ? setTimeoutSpy.mock.results[i].value : null))
        .filter((id) => id !== null);
      expect(idsDoFeedback).toHaveLength(2);
      // O 2º clique cancelou o timer do 1º
      expect(clearTimeoutSpy).toHaveBeenCalledWith(idsDoFeedback[0]);

      unmount();
      expect(clearTimeoutSpy).toHaveBeenLastCalledWith(idsDoFeedback[1]);

      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
    });
  });

  describe('Fluxo Começar / Finalizar aula (K1)', () => {
    it('exibe botão "Começar aula" quando aprovada, data de hoje e handler informado', () => {
      const onComecar = jest.fn();
      render(
        <ReservaCard
          reserva={RESERVA_EXEMPLO}
          variant="proxima"
          onComecarAula={onComecar}
          onFinalizarAula={jest.fn()}
        />,
      );

      const btnComecar = screen.getByRole('button', { name: 'Começar aula' });
      expect(btnComecar).toBeInTheDocument();

      fireEvent.click(btnComecar);
      expect(onComecar).toHaveBeenCalledWith(RESERVA_EXEMPLO);
    });

    it('exibe botão "Finalizar aula" e badge "Em andamento" quando situacao_aula for EM_ANDAMENTO', () => {
      const onFinalizar = jest.fn();
      const reservaEmAndamento = {
        ...RESERVA_EXEMPLO,
        situacao_aula: 'EM_ANDAMENTO',
      };

      render(
        <ReservaCard
          reserva={reservaEmAndamento}
          variant="proxima"
          onComecarAula={jest.fn()}
          onFinalizarAula={onFinalizar}
        />,
      );

      expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
      expect(screen.getByText('Em andamento')).toBeInTheDocument();

      const btnFinalizar = screen.getByRole('button', { name: 'Finalizar aula' });
      expect(btnFinalizar).toBeInTheDocument();

      fireEvent.click(btnFinalizar);
      expect(onFinalizar).toHaveBeenCalledWith(reservaEmAndamento);
    });

    it('exibe badge "Aula concluída" quando situacao_aula for FINALIZADA', () => {
      const reservaFinalizada = {
        ...RESERVA_EXEMPLO,
        situacao_aula: 'FINALIZADA',
      };

      render(
        <ReservaCard
          reserva={reservaFinalizada}
          variant="proxima"
          onComecarAula={jest.fn()}
          onFinalizarAula={jest.fn()}
        />,
      );

      expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Finalizar aula' })).not.toBeInTheDocument();
      expect(screen.getByText('Aula concluída')).toBeInTheDocument();
    });

    it('não exibe ações de aula se a reserva for de outro dia (ex.: amanhã)', () => {
      const reservaAmanha = {
        ...RESERVA_EXEMPLO,
        data: isoDateFromToday(1),
      };

      render(
        <ReservaCard
          reserva={reservaAmanha}
          variant="proxima"
          onComecarAula={jest.fn()}
          onFinalizarAula={jest.fn()}
        />,
      );

      expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Finalizar aula' })).not.toBeInTheDocument();
    });

    it('não exibe ações de aula se a reserva não estiver aprovada (ex.: pendente)', () => {
      const reservaPendente = {
        ...RESERVA_EXEMPLO,
        status: 'PENDENTE',
      };

      render(
        <ReservaCard
          reserva={reservaPendente}
          variant="proxima"
          onComecarAula={jest.fn()}
          onFinalizarAula={jest.fn()}
        />,
      );

      expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
    });

    it('não exibe ações de aula se variant for historico', () => {
      render(
        <ReservaCard
          reserva={RESERVA_EXEMPLO}
          variant="historico"
          onComecarAula={jest.fn()}
          onFinalizarAula={jest.fn()}
        />,
      );

      expect(screen.queryByRole('button', { name: 'Começar aula' })).not.toBeInTheDocument();
    });
  });
});
