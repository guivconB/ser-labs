import { formatRelativeDate, isoDateFromToday, timeToMinutes } from './date.js';

describe('date (shared/lib)', () => {
  describe('timeToMinutes', () => {
    it('converte HH:MM para total de minutos desde 00:00', () => {
      expect(timeToMinutes('00:00')).toBe(0);
      expect(timeToMinutes('07:30')).toBe(450);
      expect(timeToMinutes('18:30')).toBe(1110);
      expect(timeToMinutes('22:00')).toBe(1320);
    });

    it('aceita formato com segundos HH:MM:SS ignorando segundos', () => {
      expect(timeToMinutes('18:30:00')).toBe(1110);
      expect(timeToMinutes('07:30:45')).toBe(450);
    });

    it('retorna null para formatos inválidos ou horas fora de intervalo', () => {
      expect(timeToMinutes('24:00')).toBeNull();
      expect(timeToMinutes('12:60')).toBeNull();
      expect(timeToMinutes('abc')).toBeNull();
      expect(timeToMinutes('')).toBeNull();
      expect(timeToMinutes(null)).toBeNull();
      expect(timeToMinutes(undefined)).toBeNull();
    });
  });

  describe('isoDateFromToday e formatRelativeDate', () => {
    const hoje = new Date(2026, 9, 10); // 2026-10-10

    it('calcula data deslocada em dias a partir de hoje', () => {
      expect(isoDateFromToday(0, hoje)).toBe('2026-10-10');
      expect(isoDateFromToday(1, hoje)).toBe('2026-10-11');
      expect(isoDateFromToday(-1, hoje)).toBe('2026-10-09');
    });

    it('formata datas relativas como Hoje, Amanhã, Ontem ou DD/MM/AAAA', () => {
      expect(formatRelativeDate('2026-10-10', hoje)).toBe('Hoje');
      expect(formatRelativeDate('2026-10-11', hoje)).toBe('Amanhã');
      expect(formatRelativeDate('2026-10-09', hoje)).toBe('Ontem');
      expect(formatRelativeDate('2026-10-25', hoje)).toBe('25/10/2026');
      expect(formatRelativeDate('')).toBe('');
    });
  });
});
