import {
  addDays,
  addMonths,
  clampDayToMonth,
  createLocalDate,
  formatDayAriaLabel,
  formatLocalDate,
  formatMonthYear,
  getCalendarGrid,
  getMonthFromISO,
  parseISODate,
  parseMonthYear,
} from './calendarUtils.js';

describe('calendarUtils', () => {
  describe('formatLocalDate e proteção contra o erro de toISOString()', () => {
    it('formata datas em horário local sem converter para UTC', () => {
      const date = new Date(2026, 10, 10, 9, 30, 0); // 10 de novembro de 2026
      expect(formatLocalDate(date)).toBe('2026-11-10');
    });

    it('mantém o dia correto mesmo em horários noturnos (21h às 23h59) no horário de Brasília', () => {
      // No Brasil (UTC-3), às 22:30 de 10/11/2026, o horário UTC já é 01:30 de 11/11/2026.
      // Se alguém usar toISOString().slice(0, 10), o dia vira 11 em vez de 10!
      const lateNightDate = new Date(2026, 10, 10, 22, 30, 0);

      // Nossa função garante o dia local:
      expect(formatLocalDate(lateNightDate)).toBe('2026-11-10');

      // Prova de que toISOString falharia se estivéssemos em fuso UTC-3:
      const tzOffsetMinutes = lateNightDate.getTimezoneOffset();
      if (tzOffsetMinutes > 0) {
        // Ambiente com fuso negativo em relação a UTC (ex: Brasil UTC-3 -> offset 180 min)
        const buggyUtcIso = lateNightDate.toISOString().slice(0, 10);
        expect(buggyUtcIso).toBe('2026-11-11');
        // E nossa função NÃO comete esse erro:
        expect(formatLocalDate(lateNightDate)).not.toBe(buggyUtcIso);
      }
    });

    it('captura o erro caso uma string ISO com fuso seja convertida via toISOString', () => {
      // Simula uma data com offset de -03:00 às 23:00 de 31 de outubro
      const dt = new Date('2026-10-31T23:00:00-03:00');
      const buggyUtc = dt.toISOString().slice(0, 10);
      // UTC já é 1º de novembro:
      expect(buggyUtc).toBe('2026-11-01');

      const localFormatted = formatLocalDate(dt);
      const tzOffsetMinutes = dt.getTimezoneOffset();
      if (tzOffsetMinutes > 0) {
        // Em fusos com offset positivo em minutos (ex: Brasil UTC-3 -> 180 min),
        // o dia local ainda é 31 de outubro, enquanto UTC já virou o mês:
        expect(localFormatted).toBe('2026-10-31');
        expect(localFormatted).not.toBe(buggyUtc);
      } else {
        // Em ambientes UTC (como runners do GitHub Actions), o dia local é 1º de novembro:
        expect(localFormatted).toBe('2026-11-01');
      }
    });

    it('retorna string vazia para instâncias inválidas de Date', () => {
      expect(formatLocalDate(null)).toBe('');
      expect(formatLocalDate(new Date('data-invalida'))).toBe('');
    });
  });

  describe('parseISODate e createLocalDate', () => {
    it('decompõe a data sem risco de UTC midnight', () => {
      expect(parseISODate('2026-11-10')).toEqual({
        year: 2026,
        month: 11,
        day: 10,
      });
      expect(parseISODate('')).toBeNull();
      expect(parseISODate('invalido')).toBeNull();
    });

    it('cria Date no meio-dia local', () => {
      const dt = createLocalDate('2026-11-10');
      expect(dt).toBeInstanceOf(Date);
      expect(dt.getFullYear()).toBe(2026);
      expect(dt.getMonth()).toBe(10); // 0-indexed -> 10 = novembro
      expect(dt.getDate()).toBe(10);
      expect(dt.getHours()).toBe(12);
    });
  });

  describe('parseMonthYear e getMonthFromISO', () => {
    it('extrai ano e mês numéricos', () => {
      expect(parseMonthYear('2026-10')).toEqual({ year: 2026, month: 10 });
      expect(parseMonthYear('invalido')).toBeNull();
    });

    it('extrai YYYY-MM de string ISO', () => {
      expect(getMonthFromISO('2026-10-15')).toBe('2026-10');
      expect(getMonthFromISO('')).toBe('');
    });
  });

  describe('formatMonthYear e formatDayAriaLabel em pt-BR', () => {
    it('formata mês e ano em pt-BR', () => {
      const label = formatMonthYear(2026, 10);
      expect(label.toLowerCase()).toContain('outubro');
      expect(label).toContain('2026');
    });

    it('formata rótulo completo de leitor de tela para o dia', () => {
      const label = formatDayAriaLabel('2026-11-10');
      // 10 de novembro de 2026 foi uma terça-feira
      expect(label.toLowerCase()).toContain('terça-feira');
      expect(label).toContain('10');
      expect(label.toLowerCase()).toContain('novembro');
      expect(label).toContain('2026');
    });
  });

  describe('addMonths e addDays', () => {
    it('adiciona e subtrai meses cruzando virada de ano', () => {
      expect(addMonths('2026-10', 1)).toBe('2026-11');
      expect(addMonths('2026-12', 1)).toBe('2027-01');
      expect(addMonths('2026-01', -1)).toBe('2025-12');
    });

    it('adiciona e subtrai dias cruzando virada de mês e ano', () => {
      expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
      expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
      expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
      expect(addDays('2026-11-10', 7)).toBe('2026-11-17');
      expect(addDays('2026-11-10', -7)).toBe('2026-11-03');
    });
  });

  describe('clampDayToMonth', () => {
    it('ajusta dias que não existem no mês de destino', () => {
      expect(clampDayToMonth(2026, 2, 31)).toBe('2026-02-28');
      expect(clampDayToMonth(2026, 11, 31)).toBe('2026-11-30');
      expect(clampDayToMonth(2026, 10, 15)).toBe('2026-10-15');
    });
  });

  describe('getCalendarGrid', () => {
    it('começa no domingo e inclui os dias do mês anterior e seguinte', () => {
      // Outubro de 2026 começa numa quinta-feira (1/10/2026).
      // Os dias anteriores devem ser domingo 27/09, segunda 28/09, terça 29/09, quarta 30/09.
      const weeks = getCalendarGrid(2026, 10);

      // Deve ser uma lista de semanas de exatamente 7 dias
      expect(weeks.length).toBeGreaterThanOrEqual(5);
      weeks.forEach((week) => {
        expect(week).toHaveLength(7);
      });

      // Primeiro dia da primeira semana é domingo 27 de setembro de 2026
      const firstDay = weeks[0][0];
      expect(firstDay.dayNumber).toBe(27);
      expect(firstDay.isCurrentMonth).toBe(false);
      expect(firstDay.iso).toBe('2026-09-27');

      // O dia 1 de outubro está na coluna de quinta-feira (índice 4)
      const octFirst = weeks[0][4];
      expect(octFirst.dayNumber).toBe(1);
      expect(octFirst.isCurrentMonth).toBe(true);
      expect(octFirst.iso).toBe('2026-10-01');

      // 31 de outubro de 2026 é sábado (última coluna da semana)
      const lastWeek = weeks[weeks.length - 1];
      const lastDay = lastWeek[6];
      expect(lastDay.iso).toBe('2026-10-31');
      expect(lastDay.isCurrentMonth).toBe(true);
    });
  });
});
