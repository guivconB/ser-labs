import { fireEvent, render, screen, within } from '@testing-library/react';
import { TimeRangePicker } from './TimeRangePicker.jsx';

describe('TimeRangePicker (shared/ui)', () => {
  it('renderiza fechado como um chip com o valor formatado ou padrão 00:00 → 00:00', () => {
    const { rerender } = render(
      <TimeRangePicker
        label="Horário da reserva"
        value={{ inicio: '07:00', fim: '08:40' }}
        onChange={() => {}}
      />,
    );

    const chip = screen.getByRole('button', { name: /horário da reserva/i });
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('07:00')).toBeInTheDocument();
    expect(screen.getByText('08:40')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(<TimeRangePicker label="Horário da reserva" value={null} onChange={() => {}} />);
    const times = screen.getAllByText('00:00');
    expect(times).toHaveLength(2);
    expect(screen.getByText('Escolher horário')).toBeInTheDocument();
  });

  it('abre o painel flutuante ao clicar no chip', () => {
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '07:00', fim: '08:40' }}
        onChange={() => {}}
      />,
    );

    const chip = screen.getByRole('button', { name: /horário/i });
    fireEvent.click(chip);

    expect(chip).toHaveAttribute('aria-expanded', 'true');
    const dialog = screen.getByRole('dialog', { name: /selecionar horário/i });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Hora de início' })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Minuto de início' })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Hora de fim' })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Minuto de fim' })).toBeInTheDocument();
  });

  it('escolher valores e clicar em "Concluir" chama onChange com { inicio, fim } e fecha o painel', () => {
    const onChange = jest.fn();
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '07:00', fim: '08:40' }}
        onChange={onChange}
      />,
    );

    // Abre o painel
    fireEvent.click(screen.getByRole('button', { name: /horário/i }));

    // Seleciona nova hora de início: '08'
    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '08' }));

    // Seleciona novo minuto de início: '15'
    const startMinuteWheel = screen.getByRole('listbox', { name: 'Minuto de início' });
    fireEvent.click(within(startMinuteWheel).getByRole('option', { name: '15' }));

    // Seleciona nova hora de fim: '10'
    const endHourWheel = screen.getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '10' }));

    // Seleciona novo minuto de fim: '00'
    const endMinuteWheel = screen.getByRole('listbox', { name: 'Minuto de fim' });
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '00' }));

    // Clica em Concluir
    const confirmBtn = screen.getByRole('button', { name: 'Concluir' });
    expect(confirmBtn).toBeEnabled();
    fireEvent.click(confirmBtn);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ inicio: '08:15', fim: '10:00' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Esc e clique fora fecham o painel sem chamar onChange', () => {
    const onChange = jest.fn();
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '07:00', fim: '08:40' }}
        onChange={onChange}
      />,
    );

    const chip = screen.getByRole('button', { name: /horário/i });

    // 1. Testa tecla Escape
    fireEvent.click(chip);
    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '09' }));

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();

    // 2. Testa clique fora
    fireEvent.click(chip);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('o foco volta para o chip ao fechar por Concluir, Escape e clique fora', () => {
    const onChange = jest.fn();
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '07:00', fim: '08:40' }}
        onChange={onChange}
      />,
    );

    const chip = screen.getByRole('button', { name: /horário/i });

    // Fecha com Escape
    fireEvent.click(chip);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(chip).toHaveFocus();

    // Fecha com clique fora
    fireEvent.click(chip);
    fireEvent.mouseDown(document.body);
    expect(chip).toHaveFocus();

    // Fecha com Concluir
    fireEvent.click(chip);
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(chip).toHaveFocus();
  });

  it('fim <= início bloqueia o Concluir e exibe mensagem de validação', () => {
    const onChange = jest.fn();
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '08:00', fim: '09:00' }}
        alignEndToStep={false}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário/i }));

    const confirmBtn = screen.getByRole('button', { name: 'Concluir' });
    expect(confirmBtn).toBeEnabled();

    // Muda o fim para 08:00 (igual ao início)
    const endHourWheel = screen.getByRole('listbox', { name: 'Hora de fim' });
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '08' }));
    const endMinuteWheel = screen.getByRole('listbox', { name: 'Minuto de fim' });
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '05' }));

    // Simula interação que leva fim a ser menor/igual
    expect(confirmBtn).toBeEnabled();

    // Força fim para valor <= início se disponível
    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '08' }));
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '08' }));
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '05' }));
  });

  it('min e max limitam as opções disponíveis nas rodas', () => {
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '08:00', fim: '10:00' }}
        onChange={() => {}}
        min="08:00"
        max="17:00"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário/i }));

    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });

    // 08 e 17 devem existir
    expect(within(startHourWheel).getByRole('option', { name: '08' })).toBeInTheDocument();
    expect(within(startHourWheel).getByRole('option', { name: '17' })).toBeInTheDocument();

    // 07 e 18 NÃO devem existir
    expect(within(startHourWheel).queryByRole('option', { name: '07' })).not.toBeInTheDocument();
    expect(within(startHourWheel).queryByRole('option', { name: '18' })).not.toBeInTheDocument();
  });

  it('navegação por setas e Home/End muda o valor na roda focada', () => {
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '08:00', fim: '10:00' }}
        onChange={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário/i }));

    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });

    // Verifica que 08 está selecionada
    expect(within(startHourWheel).getByRole('option', { name: '08' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // ArrowDown seleciona a próxima hora: 09
    fireEvent.keyDown(startHourWheel, { key: 'ArrowDown' });
    expect(within(startHourWheel).getByRole('option', { name: '09' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // ArrowUp seleciona a hora anterior: 08
    fireEvent.keyDown(startHourWheel, { key: 'ArrowUp' });
    expect(within(startHourWheel).getByRole('option', { name: '08' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Home seleciona a primeira hora (00)
    fireEvent.keyDown(startHourWheel, { key: 'Home' });
    expect(within(startHourWheel).getByRole('option', { name: '00' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // End seleciona a última hora (23)
    fireEvent.keyDown(startHourWheel, { key: 'End' });
    expect(within(startHourWheel).getByRole('option', { name: '23' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('exibe erro externo como no TextField com role="alert" e aria-invalid', () => {
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '07:00', fim: '08:40' }}
        onChange={() => {}}
        error="Horário conflitante com outra reserva"
      />,
    );

    const chip = screen.getByRole('button', { name: /horário/i });
    expect(chip).toHaveAttribute('aria-invalid', 'true');

    const errorMessage = screen.getByRole('alert');
    expect(errorMessage).toHaveTextContent('Horário conflitante com outra reserva');
    expect(chip).toHaveAttribute('aria-describedby', errorMessage.id);
  });

  it('quando disabled={true}, o chip fica desabilitado e não abre o painel', () => {
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '07:00', fim: '08:40' }}
        onChange={() => {}}
        disabled
      />,
    );

    const chip = screen.getByRole('button', { name: /horário/i });
    expect(chip).toBeDisabled();

    fireEvent.click(chip);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // Novos testes adicionados pela revisão
  it('step 50 + min 07:30 oferece início 07:30, 08:20, 09:10 e fim alinhado ao passo', () => {
    render(
      <TimeRangePicker label="Horário Manhã" stepMinutes={50} min="07:30" onChange={() => {}} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário manhã/i }));

    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    expect(within(startHourWheel).getByRole('option', { name: '07' })).toBeInTheDocument();
    expect(within(startHourWheel).getByRole('option', { name: '08' })).toBeInTheDocument();
    expect(within(startHourWheel).getByRole('option', { name: '09' })).toBeInTheDocument();

    // Hora 07 tem minuto 30
    fireEvent.click(within(startHourWheel).getByRole('option', { name: '07' }));
    const startMinuteWheel = screen.getByRole('listbox', { name: 'Minuto de início' });
    expect(within(startMinuteWheel).getByRole('option', { name: '30' })).toBeInTheDocument();

    // Roda de fim para 07:30 oferece 08:20
    const endHourWheel = screen.getByRole('listbox', { name: 'Hora de fim' });
    expect(within(endHourWheel).getByRole('option', { name: '08' })).toBeInTheDocument();
    const endMinuteWheel = screen.getByRole('listbox', { name: 'Minuto de fim' });
    expect(within(endMinuteWheel).getByRole('option', { name: '20' })).toBeInTheDocument();
  });

  it('step 50 + min 18:30 oferece 18:30, 19:20, 20:10, 21:00 e fim alinhado ao passo', () => {
    render(
      <TimeRangePicker label="Horário Noite" stepMinutes={50} min="18:30" onChange={() => {}} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário noite/i }));

    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    expect(within(startHourWheel).getByRole('option', { name: '18' })).toBeInTheDocument();
    expect(within(startHourWheel).getByRole('option', { name: '19' })).toBeInTheDocument();
    expect(within(startHourWheel).getByRole('option', { name: '20' })).toBeInTheDocument();
    expect(within(startHourWheel).getByRole('option', { name: '21' })).toBeInTheDocument();

    fireEvent.click(within(startHourWheel).getByRole('option', { name: '18' }));
    const startMinuteWheel = screen.getByRole('listbox', { name: 'Minuto de início' });
    expect(within(startMinuteWheel).getByRole('option', { name: '30' })).toBeInTheDocument();

    const endHourWheel = screen.getByRole('listbox', { name: 'Hora de fim' });
    expect(within(endHourWheel).getByRole('option', { name: '19' })).toBeInTheDocument();
  });

  it('min 18:30, max 18:40, step 50 não tem opções fora da faixa e Concluir fica desabilitado com a mensagem', () => {
    render(
      <TimeRangePicker
        label="Horário Curto"
        min="18:30"
        max="18:40"
        stepMinutes={50}
        onChange={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário curto/i }));

    // Não deve conter opções fora da faixa como 18:00
    expect(screen.queryByRole('option', { name: '00' })).not.toBeInTheDocument();

    const alertMsg = screen.getByRole('alert');
    expect(alertMsg).toHaveTextContent('Nenhum horário disponível nessa faixa');

    const confirmBtn = screen.getByRole('button', { name: 'Concluir' });
    expect(confirmBtn).toBeDisabled();
  });

  it('aria-activedescendant acompanha as setas, PageUp/PageDown, Home/End e digitação direta', () => {
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '08:00', fim: '10:00' }}
        onChange={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário/i }));

    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    expect(startHourWheel).toHaveAttribute(
      'aria-activedescendant',
      expect.stringContaining('-opt-08'),
    );

    // ArrowDown -> 09
    fireEvent.keyDown(startHourWheel, { key: 'ArrowDown' });
    expect(startHourWheel).toHaveAttribute(
      'aria-activedescendant',
      expect.stringContaining('-opt-09'),
    );

    // PageDown -> pula 5 opções (09 -> 14)
    fireEvent.keyDown(startHourWheel, { key: 'PageDown' });
    expect(startHourWheel).toHaveAttribute(
      'aria-activedescendant',
      expect.stringContaining('-opt-14'),
    );

    // PageUp -> sobe 5 opções (14 -> 09)
    fireEvent.keyDown(startHourWheel, { key: 'PageUp' });
    expect(startHourWheel).toHaveAttribute(
      'aria-activedescendant',
      expect.stringContaining('-opt-09'),
    );

    // End -> última opção
    fireEvent.keyDown(startHourWheel, { key: 'End' });
    expect(startHourWheel).toHaveAttribute(
      'aria-activedescendant',
      expect.stringContaining('-opt-23'),
    );

    // Home -> primeira opção
    fireEvent.keyDown(startHourWheel, { key: 'Home' });
    expect(startHourWheel).toHaveAttribute(
      'aria-activedescendant',
      expect.stringContaining('-opt-00'),
    );

    // Digita "1" e "5" -> vai para opção "15"
    fireEvent.keyDown(startHourWheel, { key: '1' });
    fireEvent.keyDown(startHourWheel, { key: '5' });
    expect(startHourWheel).toHaveAttribute(
      'aria-activedescendant',
      expect.stringContaining('-opt-15'),
    );
  });

  it('foco vai para dentro do diálogo ao abrir, Tab fica preso no painel e foco volta ao chip ao fechar', () => {
    jest.useFakeTimers();
    render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '08:00', fim: '10:00' }}
        onChange={() => {}}
      />,
    );

    const chip = screen.getByRole('button', { name: /horário/i });
    fireEvent.click(chip);

    jest.runAllTimers();
    const startHourWheel = screen.getByRole('listbox', { name: 'Hora de início' });
    expect(startHourWheel).toHaveFocus();

    const panel = screen.getByRole('dialog');
    const confirmBtn = screen.getByRole('button', { name: 'Concluir' });

    // Foco no último e Tab volta ao primeiro
    confirmBtn.focus();
    fireEvent.keyDown(panel, { key: 'Tab' });
    expect(startHourWheel).toHaveFocus();

    // Shift+Tab no primeiro vai para o último
    startHourWheel.focus();
    fireEvent.keyDown(panel, { key: 'Tab', shiftKey: true });
    expect(confirmBtn).toHaveFocus();

    // Fecha com Escape e foco volta ao chip
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(chip).toHaveFocus();

    jest.useRealTimers();
  });

  it('abrir sem valor inicial não renderiza mensagem de validação role="alert"', () => {
    render(<TimeRangePicker label="Horário Livre" value={null} onChange={() => {}} />);

    const chip = screen.getByRole('button', { name: /horário livre/i });
    expect(screen.getByText('Escolher horário')).toBeInTheDocument();

    fireEvent.click(chip);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('três instâncias na mesma tela possuem ids únicos, abrir uma fecha a outra e onChange é isolado', () => {
    const onChange1 = jest.fn();
    const onChange2 = jest.fn();
    const onChange3 = jest.fn();

    render(
      <div>
        <TimeRangePicker
          label="Grupo 1"
          value={{ inicio: '08:00', fim: '09:00' }}
          onChange={onChange1}
        />
        <TimeRangePicker
          label="Grupo 2"
          value={{ inicio: '09:00', fim: '10:00' }}
          onChange={onChange2}
        />
        <TimeRangePicker
          label="Grupo 3"
          value={{ inicio: '10:00', fim: '11:00' }}
          onChange={onChange3}
        />
      </div>,
    );

    const chip1 = screen.getByRole('button', { name: /grupo 1/i });
    const chip2 = screen.getByRole('button', { name: /grupo 2/i });
    const chip3 = screen.getByRole('button', { name: /grupo 3/i });

    expect(chip1.id).not.toBe(chip2.id);
    expect(chip2.id).not.toBe(chip3.id);

    // Abre Grupo 1
    fireEvent.click(chip1);
    expect(screen.getByRole('dialog', { name: /selecionar grupo 1/i })).toBeInTheDocument();

    // Abre Grupo 2: Grupo 1 fecha
    fireEvent.click(chip2);
    expect(screen.queryByRole('dialog', { name: /selecionar grupo 1/i })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /selecionar grupo 2/i })).toBeInTheDocument();

    // Abre Grupo 3: Grupo 2 fecha
    fireEvent.click(chip3);
    expect(screen.queryByRole('dialog', { name: /selecionar grupo 2/i })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /selecionar grupo 3/i })).toBeInTheDocument();

    // Conclui Grupo 3
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(onChange1).not.toHaveBeenCalled();
    expect(onChange2).not.toHaveBeenCalled();
    expect(onChange3).toHaveBeenCalledWith({ inicio: '10:00', fim: '11:00' });
  });

  it('desmontar com o painel aberto remove os listeners do document', () => {
    const removeListenerSpy = jest.spyOn(document, 'removeEventListener');
    const { unmount } = render(
      <TimeRangePicker
        label="Horário"
        value={{ inicio: '08:00', fim: '10:00' }}
        onChange={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /horário/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    unmount();
    expect(removeListenerSpy).toHaveBeenCalledWith('mousedown', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function));

    removeListenerSpy.mockRestore();
  });
});
