import { fireEvent, render, screen } from '@testing-library/react';
import { Calendar } from './Calendar.jsx';
import { formatLocalDate } from './calendarUtils.js';

describe('Calendar', () => {
  describe('Renderização e estrutura acessível', () => {
    it('renderiza o mês solicitado com o cabeçalho e grade WAI-ARIA', () => {
      render(<Calendar month="2026-10" ariaLabel="Seletor de data" />);

      // Título do mês em pt-BR
      expect(
        screen.getByRole('heading', { level: 2, name: /outubro de 2026/i }),
      ).toBeInTheDocument();

      // Grade com o role e label contendo o mês exibido
      const grid = screen.getByRole('grid', { name: /Seletor de data, Outubro de 2026/i });
      expect(grid).toBeInTheDocument();

      // Botões de navegação
      expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeInTheDocument();

      // Iniciais dos dias da semana (D S T Q Q S S)
      expect(screen.getByRole('columnheader', { name: 'Domingo' })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: 'Segunda-feira' })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: 'Terça-feira' })).toBeInTheDocument();
      expect(screen.getAllByRole('columnheader', { name: /Quarta|Quinta/ })).toHaveLength(2);
      expect(screen.getByRole('columnheader', { name: 'Sexta-feira' })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: 'Sábado' })).toBeInTheDocument();

      // Todos os dias da grade existem (incluindo dias preenchidos de outros meses)
      const cells = screen.getAllByRole('gridcell');
      expect(cells.length).toBeGreaterThanOrEqual(35);
    });

    it('nome acessível da grade contém o mês exibido e atualiza ao navegar', () => {
      render(<Calendar defaultMonth="2026-10" ariaLabel="Escolha a data" />);

      expect(
        screen.getByRole('grid', { name: 'Escolha a data, Outubro de 2026' }),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
      expect(
        screen.getByRole('grid', { name: 'Escolha a data, Novembro de 2026' }),
      ).toBeInTheDocument();
    });

    it('renderiza o nível semântico de título conforme headingLevel (padrão h2, customizado h3)', () => {
      const { rerender } = render(<Calendar month="2026-11" />);
      expect(
        screen.getByRole('heading', { level: 2, name: 'Novembro de 2026' }),
      ).toBeInTheDocument();

      rerender(<Calendar month="2026-11" headingLevel={3} />);
      expect(
        screen.getByRole('heading', { level: 3, name: 'Novembro de 2026' }),
      ).toBeInTheDocument();
    });

    it('formata o título com apenas a primeira letra maiúscula ("Novembro de 2026" e não "Novembro De 2026")', () => {
      render(<Calendar month="2026-11" />);
      const heading = screen.getByRole('heading', { level: 2 });
      expect(heading.textContent).toBe('Novembro de 2026');
    });

    it('apenas um dia possui tabIndex=0 (roving tabindex)', () => {
      render(<Calendar month="2026-10" value="2026-10-15" />);

      const cells = screen.getAllByRole('gridcell');
      const focusableCells = cells.filter((c) => c.getAttribute('tabindex') === '0');
      expect(focusableCells).toHaveLength(1);
      expect(focusableCells[0]).toHaveAttribute('data-iso', '2026-10-15');
    });

    it('marca aria-current="date" na data indicada pela prop today e define o foco inicial', () => {
      render(<Calendar month="2026-11" today="2026-11-18" />);

      const todayCell = screen.getByRole('gridcell', { name: /18 de novembro de 2026/i });
      expect(todayCell).toHaveAttribute('aria-current', 'date');
      expect(todayCell).toHaveClass('ui-calendar__day--today');
      expect(todayCell).toHaveAttribute('tabindex', '0');

      const otherCell = screen.getByRole('gridcell', { name: /19 de novembro de 2026/i });
      expect(otherCell).not.toHaveAttribute('aria-current');
      expect(otherCell).toHaveAttribute('tabindex', '-1');
    });
  });

  describe('Seleção simples (mode="single")', () => {
    it('seleciona um dia ao clicar e dispara onChange com a string ISO local', () => {
      const onChange = jest.fn();
      render(<Calendar month="2026-10" mode="single" value={null} onChange={onChange} />);

      const cell15 = screen.getByRole('gridcell', { name: /15 de outubro de 2026/i });
      fireEvent.click(cell15);

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith('2026-10-15');
    });

    it('marca aria-selected="true" no dia correspondente ao value', () => {
      render(<Calendar month="2026-10" mode="single" value="2026-10-15" onChange={() => {}} />);

      const cell15 = screen.getByRole('gridcell', { name: /15 de outubro de 2026/i });
      expect(cell15).toHaveAttribute('aria-selected', 'true');

      const cell16 = screen.getByRole('gridcell', { name: /16 de outubro de 2026/i });
      expect(cell16).toHaveAttribute('aria-selected', 'false');
    });

    it('seleciona ao pressionar Enter ou Espaço', () => {
      const onChange = jest.fn();
      render(<Calendar month="2026-10" mode="single" value={null} onChange={onChange} />);

      const cell10 = screen.getByRole('gridcell', { name: /10 de outubro de 2026/i });
      cell10.focus();

      fireEvent.keyDown(cell10, { key: 'Enter' });
      expect(onChange).toHaveBeenCalledWith('2026-10-10');

      fireEvent.keyDown(cell10, { key: ' ' });
      expect(onChange).toHaveBeenCalledWith('2026-10-10');
    });
  });

  describe('Seleção múltipla (mode="multiple")', () => {
    it('adiciona datas até atingir o maxSelected', () => {
      const onChange = jest.fn();
      const { rerender } = render(
        <Calendar
          month="2026-10"
          mode="multiple"
          value={['2026-10-10']}
          maxSelected={2}
          onChange={onChange}
        />,
      );

      // Adiciona segundo dia
      const cell12 = screen.getByRole('gridcell', { name: /12 de outubro de 2026/i });
      fireEvent.click(cell12);
      expect(onChange).toHaveBeenCalledWith(['2026-10-10', '2026-10-12']);

      // Quando já atingiu maxSelected (2 datas)
      rerender(
        <Calendar
          month="2026-10"
          mode="multiple"
          value={['2026-10-10', '2026-10-12']}
          maxSelected={2}
          onChange={onChange}
        />,
      );

      onChange.mockClear();
      const cell14 = screen.getByRole('gridcell', { name: /14 de outubro de 2026/i });
      fireEvent.click(cell14);
      // Não deve adicionar uma 3ª data
      expect(onChange).not.toHaveBeenCalled();
    });

    it('desmarca uma data já selecionada ao clicar novamente', () => {
      const onChange = jest.fn();
      render(
        <Calendar
          month="2026-10"
          mode="multiple"
          value={['2026-10-10', '2026-10-12']}
          onChange={onChange}
        />,
      );

      const cell10 = screen.getByRole('gridcell', { name: /10 de outubro de 2026/i });
      fireEvent.click(cell10);

      expect(onChange).toHaveBeenCalledWith(['2026-10-12']);
    });
  });

  describe('Dias desabilitados e de outros meses', () => {
    it('não seleciona dia quando isDayDisabled retorna true', () => {
      const onChange = jest.fn();
      render(
        <Calendar
          month="2026-10"
          isDayDisabled={(iso) => iso === '2026-10-20'}
          onChange={onChange}
        />,
      );

      const cell20 = screen.getByRole('gridcell', { name: /20 de outubro de 2026/i });
      expect(cell20).toHaveAttribute('aria-disabled', 'true');
      expect(cell20).toHaveClass('ui-calendar__day--disabled');

      fireEvent.click(cell20);
      expect(onChange).not.toHaveBeenCalled();

      fireEvent.keyDown(cell20, { key: 'Enter' });
      expect(onChange).not.toHaveBeenCalled();
    });

    it('dias de outros meses não possuem nome de data acessível, têm aria-disabled e não respondem ao clique', () => {
      const onChange = jest.fn();
      const { container } = render(<Calendar month="2026-10" onChange={onChange} />);

      // Outubro de 2026 começa na quinta (dia 1). Dias 27 a 30 são de setembro.
      // Nenhum dia de outro mês deve ser retornado por busca com seu nome de data:
      expect(screen.queryByRole('gridcell', { name: /28 de setembro/i })).toBeNull();
      expect(screen.queryByRole('gridcell', { name: /1 de novembro/i })).toBeNull();

      // Célula física existe na grade com aria-disabled e sem interatividade
      const cellSep28 = container.querySelector('[data-iso="2026-09-28"]');
      expect(cellSep28).toBeInTheDocument();
      expect(cellSep28).toHaveAttribute('role', 'gridcell');
      expect(cellSep28).toHaveAttribute('aria-disabled', 'true');
      expect(cellSep28).toHaveClass('ui-calendar__day--other-month');

      fireEvent.click(cellSep28);
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('Navegação de mês', () => {
    it('avança e volta mês pelos botões do cabeçalho', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-10" onMonthChange={onMonthChange} />);

      const nextBtn = screen.getByRole('button', { name: 'Próximo mês' });
      fireEvent.click(nextBtn);

      expect(
        screen.getByRole('heading', { level: 2, name: /novembro de 2026/i }),
      ).toBeInTheDocument();
      expect(onMonthChange).toHaveBeenCalledWith('2026-11');

      const prevBtn = screen.getByRole('button', { name: 'Mês anterior' });
      fireEvent.click(prevBtn);

      expect(
        screen.getByRole('heading', { level: 2, name: /outubro de 2026/i }),
      ).toBeInTheDocument();
      expect(onMonthChange).toHaveBeenCalledWith('2026-10');
    });

    it('troca de mês via PageDown e PageUp pelo teclado', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-10" onMonthChange={onMonthChange} />);

      const cell15 = screen.getByRole('gridcell', { name: /15 de outubro de 2026/i });
      cell15.focus();

      // PageDown -> próximo mês
      fireEvent.keyDown(cell15, { key: 'PageDown' });
      expect(
        screen.getByRole('heading', { level: 2, name: /novembro de 2026/i }),
      ).toBeInTheDocument();
      expect(onMonthChange).toHaveBeenCalledWith('2026-11');

      // PageUp -> mês anterior
      const cell15Nov = screen.getByRole('gridcell', { name: /15 de novembro de 2026/i });
      fireEvent.keyDown(cell15Nov, { key: 'PageUp' });
      expect(
        screen.getByRole('heading', { level: 2, name: /outubro de 2026/i }),
      ).toBeInTheDocument();
      expect(onMonthChange).toHaveBeenCalledWith('2026-10');
    });
  });

  describe('Limites minMonth e maxMonth', () => {
    it('desabilita os botões de navegação com aria-disabled nos limites minMonth e maxMonth', () => {
      render(<Calendar defaultMonth="2026-10" minMonth="2026-10" maxMonth="2026-11" />);

      const prevBtn = screen.getByRole('button', { name: 'Mês anterior' });
      const nextBtn = screen.getByRole('button', { name: 'Próximo mês' });

      expect(prevBtn).toHaveAttribute('aria-disabled', 'true');
      expect(prevBtn).not.toHaveAttribute('disabled');
      expect(nextBtn).not.toHaveAttribute('aria-disabled');
      expect(nextBtn).not.toHaveAttribute('disabled');

      // Avança para novembro (maxMonth)
      fireEvent.click(nextBtn);

      expect(
        screen.getByRole('heading', { level: 2, name: 'Novembro de 2026' }),
      ).toBeInTheDocument();
      expect(nextBtn).toHaveAttribute('aria-disabled', 'true');
      expect(nextBtn).not.toHaveAttribute('disabled');
      expect(prevBtn).not.toHaveAttribute('aria-disabled');
      expect(prevBtn).not.toHaveAttribute('disabled');
    });

    it('mantém o foco no botão "Próximo mês" ao atingir maxMonth e ignora novos cliques', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-11" maxMonth="2026-12" onMonthChange={onMonthChange} />);

      const nextBtn = screen.getByRole('button', { name: 'Próximo mês' });
      nextBtn.focus();
      expect(document.activeElement).toBe(nextBtn);

      // Clica para avançar até o limite maxMonth (dezembro)
      fireEvent.click(nextBtn);

      expect(
        screen.getByRole('heading', { level: 2, name: 'Dezembro de 2026' }),
      ).toBeInTheDocument();
      expect(nextBtn).toHaveAttribute('aria-disabled', 'true');
      expect(nextBtn).not.toHaveAttribute('disabled');
      expect(document.activeElement).toBe(nextBtn);
      expect(onMonthChange).toHaveBeenCalledWith('2026-12');

      // Novo clique não muda o mês e o foco permanece no botão
      onMonthChange.mockClear();
      fireEvent.click(nextBtn);
      expect(onMonthChange).not.toHaveBeenCalled();
      expect(
        screen.getByRole('heading', { level: 2, name: 'Dezembro de 2026' }),
      ).toBeInTheDocument();
      expect(document.activeElement).toBe(nextBtn);
    });

    it('mantém o foco no botão "Mês anterior" ao atingir minMonth e ignora novos cliques', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-11" minMonth="2026-10" onMonthChange={onMonthChange} />);

      const prevBtn = screen.getByRole('button', { name: 'Mês anterior' });
      prevBtn.focus();
      expect(document.activeElement).toBe(prevBtn);

      // Clica para voltar até o limite minMonth (outubro)
      fireEvent.click(prevBtn);

      expect(
        screen.getByRole('heading', { level: 2, name: 'Outubro de 2026' }),
      ).toBeInTheDocument();
      expect(prevBtn).toHaveAttribute('aria-disabled', 'true');
      expect(prevBtn).not.toHaveAttribute('disabled');
      expect(document.activeElement).toBe(prevBtn);
      expect(onMonthChange).toHaveBeenCalledWith('2026-10');

      // Novo clique não muda o mês e o foco permanece no botão
      onMonthChange.mockClear();
      fireEvent.click(prevBtn);
      expect(onMonthChange).not.toHaveBeenCalled();
      expect(
        screen.getByRole('heading', { level: 2, name: 'Outubro de 2026' }),
      ).toBeInTheDocument();
      expect(document.activeElement).toBe(prevBtn);
    });

    it('impede ArrowRight no último dia de maxMonth de avançar o mês e mantém o foco', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-10" maxMonth="2026-10" onMonthChange={onMonthChange} />);

      const cell31 = screen.getByRole('gridcell', { name: /31 de outubro de 2026/i });
      cell31.focus();

      fireEvent.keyDown(cell31, { key: 'ArrowRight' });

      expect(onMonthChange).not.toHaveBeenCalled();
      expect(
        screen.getByRole('heading', { level: 2, name: 'Outubro de 2026' }),
      ).toBeInTheDocument();
      expect(cell31).toHaveAttribute('tabindex', '0');
    });

    it('atravessa a virada de ano respeitando maxMonth="2027-01" partindo de dezembro/2026', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-12" maxMonth="2027-01" onMonthChange={onMonthChange} />);

      const nextBtn = screen.getByRole('button', { name: 'Próximo mês' });
      expect(nextBtn).not.toHaveAttribute('aria-disabled');
      expect(nextBtn).not.toHaveAttribute('disabled');

      // Avança para janeiro de 2027
      fireEvent.click(nextBtn);
      expect(onMonthChange).toHaveBeenCalledWith('2027-01');
      expect(
        screen.getByRole('heading', { level: 2, name: 'Janeiro de 2027' }),
      ).toBeInTheDocument();
      expect(nextBtn).toHaveAttribute('aria-disabled', 'true');
      expect(nextBtn).not.toHaveAttribute('disabled');

      // ArrowRight no último dia de janeiro (31/01/2027) não pode avançar para fevereiro
      const cell31Jan = screen.getByRole('gridcell', { name: /31 de janeiro de 2027/i });
      cell31Jan.focus();
      onMonthChange.mockClear();

      fireEvent.keyDown(cell31Jan, { key: 'ArrowRight' });
      expect(onMonthChange).not.toHaveBeenCalled();
      expect(
        screen.getByRole('heading', { level: 2, name: 'Janeiro de 2027' }),
      ).toBeInTheDocument();
    });
  });

  describe('Navegação por setas e casos de borda do calendário', () => {
    it('move o foco de 1 em 1 dia com ArrowRight/ArrowLeft e atravessa a virada de mês', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-10" onMonthChange={onMonthChange} />);

      // Último dia de outubro
      const cell31 = screen.getByRole('gridcell', { name: /31 de outubro de 2026/i });
      cell31.focus();

      // ArrowRight em 31/10 deve virar para 01/11 e mover foco
      fireEvent.keyDown(cell31, { key: 'ArrowRight' });

      expect(onMonthChange).toHaveBeenCalledWith('2026-11');
      expect(
        screen.getByRole('heading', { level: 2, name: /novembro de 2026/i }),
      ).toBeInTheDocument();

      const cell1Nov = screen.getByRole('gridcell', { name: /\b1 de novembro de 2026/i });
      expect(cell1Nov).toHaveAttribute('tabindex', '0');
      expect(document.activeElement).toBe(cell1Nov);

      // ArrowLeft em 01/11 deve voltar para 31/10
      fireEvent.keyDown(cell1Nov, { key: 'ArrowLeft' });
      expect(onMonthChange).toHaveBeenCalledWith('2026-10');
      const cell31Oct = screen.getByRole('gridcell', { name: /\b31 de outubro de 2026/i });
      expect(cell31Oct).toHaveAttribute('tabindex', '0');
      expect(document.activeElement).toBe(cell31Oct);
    });

    it('renderiza e navega corretamente em agosto de 2026 (mês que se inicia em um sábado)', () => {
      render(<Calendar month="2026-08" />);

      // 01/08/2026 é um sábado
      const cell1Aug = screen.getByRole('gridcell', { name: /\b1 de agosto de 2026/i });
      expect(cell1Aug).toBeInTheDocument();
      cell1Aug.focus();

      // ArrowRight deve ir para domingo 2 de agosto na próxima linha
      fireEvent.keyDown(cell1Aug, { key: 'ArrowRight' });
      const cell2Aug = screen.getByRole('gridcell', { name: /\b2 de agosto de 2026/i });
      expect(cell2Aug).toHaveAttribute('tabindex', '0');
      expect(document.activeElement).toBe(cell2Aug);
    });

    it('atravessa a virada de ano pelas setas de 31/12/2026 para 01/01/2027 e vice-versa', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-12" onMonthChange={onMonthChange} />);

      const cell31Dec = screen.getByRole('gridcell', { name: /31 de dezembro de 2026/i });
      cell31Dec.focus();

      // ArrowRight em 31/12 -> 01/01/2027
      fireEvent.keyDown(cell31Dec, { key: 'ArrowRight' });
      expect(onMonthChange).toHaveBeenCalledWith('2027-01');
      expect(
        screen.getByRole('heading', { level: 2, name: 'Janeiro de 2027' }),
      ).toBeInTheDocument();

      const cell1Jan = screen.getByRole('gridcell', { name: /\b1 de janeiro de 2027/i });
      expect(cell1Jan).toHaveAttribute('tabindex', '0');
      expect(document.activeElement).toBe(cell1Jan);

      // ArrowLeft em 01/01/2027 -> 31/12/2026
      fireEvent.keyDown(cell1Jan, { key: 'ArrowLeft' });
      expect(onMonthChange).toHaveBeenCalledWith('2026-12');
      expect(
        screen.getByRole('heading', { level: 2, name: 'Dezembro de 2026' }),
      ).toBeInTheDocument();
    });

    it('move o foco de semana em semana com ArrowDown/ArrowUp e atravessa a virada de mês', () => {
      const onMonthChange = jest.fn();
      render(<Calendar defaultMonth="2026-10" onMonthChange={onMonthChange} />);

      // 28/10 + 7 dias = 04/11
      const cell28 = screen.getByRole('gridcell', { name: /\b28 de outubro de 2026/i });
      cell28.focus();

      fireEvent.keyDown(cell28, { key: 'ArrowDown' });
      expect(onMonthChange).toHaveBeenCalledWith('2026-11');
      const cell4Nov = screen.getByRole('gridcell', { name: /\b4 de novembro de 2026/i });
      expect(cell4Nov).toHaveAttribute('tabindex', '0');
      expect(document.activeElement).toBe(cell4Nov);

      // 04/11 - 7 dias = 28/10
      fireEvent.keyDown(cell4Nov, { key: 'ArrowUp' });
      expect(onMonthChange).toHaveBeenCalledWith('2026-10');
      const cell28Oct = screen.getByRole('gridcell', { name: /\b28 de outubro de 2026/i });
      expect(cell28Oct).toHaveAttribute('tabindex', '0');
      expect(document.activeElement).toBe(cell28Oct);
    });

    it('move para o início e fim da semana com Home e End', () => {
      render(<Calendar month="2026-10" />);

      // 14 de outubro de 2026 é quarta-feira (semana: domingo 11 a sábado 17)
      const cell14 = screen.getByRole('gridcell', { name: /14 de outubro de 2026/i });
      cell14.focus();

      fireEvent.keyDown(cell14, { key: 'Home' });
      const cell11 = screen.getByRole('gridcell', { name: /11 de outubro de 2026/i });
      expect(document.activeElement).toBe(cell11);

      fireEvent.keyDown(cell11, { key: 'End' });
      const cell17 = screen.getByRole('gridcell', { name: /17 de outubro de 2026/i });
      expect(document.activeElement).toBe(cell17);
    });
  });

  describe('renderDay customizado', () => {
    it('renderiza conteúdo extra embaixo do número do dia', () => {
      render(
        <Calendar
          month="2026-10"
          renderDay={(iso) => (
            <span data-testid={`dot-${iso}`} className="turno-dot">
              M
            </span>
          )}
        />,
      );

      expect(screen.getByTestId('dot-2026-10-15')).toBeInTheDocument();
      expect(screen.getByTestId('dot-2026-10-15')).toHaveTextContent('M');
    });
  });

  describe('Imunidade a deslocamento de fuso horário', () => {
    it('assegura que a data selecionada nunca sofre conversão para UTC (toISOString bug)', () => {
      const onChange = jest.fn();
      render(<Calendar month="2026-11" onChange={onChange} />);

      const cell10 = screen.getByRole('gridcell', { name: /10 de novembro de 2026/i });
      fireEvent.click(cell10);

      // Deve entregar '2026-11-10' e jamais '2026-11-11'
      expect(onChange).toHaveBeenCalledWith('2026-11-10');

      // Testa que formatLocalDate em horários no limite noturno não desvia
      const lateDate = new Date(2026, 10, 10, 23, 59, 59);
      expect(formatLocalDate(lateDate)).toBe('2026-11-10');
    });
  });
});
