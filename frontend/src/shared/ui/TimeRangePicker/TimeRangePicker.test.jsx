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
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '00' }));

    expect(confirmBtn).toBeDisabled();
    expect(
      screen.getByText('O horário de término deve ser posterior ao de início.'),
    ).toBeInTheDocument();

    // Muda o fim para 07:30 (menor que o início)
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '07' }));
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '30' }));

    expect(confirmBtn).toBeDisabled();

    // Tentar clicar em botão desabilitado não chama onChange
    fireEvent.click(confirmBtn);
    expect(onChange).not.toHaveBeenCalled();

    // Ajusta o fim para ser maior: 08:30
    fireEvent.click(within(endHourWheel).getByRole('option', { name: '08' }));
    fireEvent.click(within(endMinuteWheel).getByRole('option', { name: '30' }));

    expect(confirmBtn).toBeEnabled();
    expect(
      screen.queryByText('O horário de término deve ser posterior ao de início.'),
    ).not.toBeInTheDocument();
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
});
