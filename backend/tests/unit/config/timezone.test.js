import { DateTime } from 'luxon';
import {
  fromFormatInTimezone,
  fromISOInTimezone,
  fromSQLInTimezone,
  getDefaultTimezone,
  nowInTimezone,
  resolveTimezone,
} from '../../../src/config/timezone.js';

describe('config/timezone', () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    process.env.TZ = originalTz;
  });

  it('resolveTimezone usa string direta, contexto de unidade ou fallback seguro', () => {
    expect(resolveTimezone('America/Manaus')).toBe('America/Manaus');
    expect(resolveTimezone({ timezone: 'America/Sao_Paulo' })).toBe('America/Sao_Paulo');
    expect(resolveTimezone({ unidade: { timezone: 'America/Rio_Branco' } })).toBe(
      'America/Rio_Branco',
    );
    expect(resolveTimezone({ user: { timezone: 'America/Manaus' } })).toBe('America/Manaus');
    expect(resolveTimezone({ user: { unidade: { timezone: 'America/Fortaleza' } } })).toBe(
      'America/Fortaleza',
    );
    expect(resolveTimezone('Fuso/Inexistente')).toBe(getDefaultTimezone());
    expect(resolveTimezone(null)).toBe(getDefaultTimezone());

    delete process.env.TZ;
    expect(getDefaultTimezone()).toBe('America/Maceio');
    process.env.TZ = 'Fuso/Invalido';
    expect(resolveTimezone()).toBe('America/Maceio');
  });

  it('nowInTimezone converte instantes entre America/Maceio (-03:00) e America/Manaus (-04:00)', () => {
    // 2026-11-23T01:30:00Z é 22:30 do dia 22 em Maceió (-03) e 21:30 do dia 22 em Manaus (-04)
    // 2026-11-23T03:30:00Z é 00:30 do dia 23 em Maceió (-03), mas ainda 23:30 do dia 22 em Manaus (-04)!
    const instant = new Date('2026-11-23T03:30:00.000Z');

    const emMaceio = nowInTimezone('America/Maceio', instant);
    const emManaus = nowInTimezone('America/Manaus', instant);

    expect(emMaceio.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-11-23 00:30');
    expect(emManaus.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-11-22 23:30');

    const fromLuxon = nowInTimezone('America/Manaus', emMaceio);
    expect(fromLuxon.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-11-22 23:30');

    const fromIso = nowInTimezone('America/Manaus', '2026-11-23T03:30:00.000Z');
    expect(fromIso.toFormat('yyyy-MM-dd HH:mm')).toBe('2026-11-22 23:30');

    expect(nowInTimezone('America/Maceio').isValid).toBe(true);
  });

  it('fromFormatInTimezone, fromISOInTimezone e fromSQLInTimezone respeitam o fuso da unidade', () => {
    const dtFormat = fromFormatInTimezone(
      '2026-11-23 08:00:00',
      'yyyy-MM-dd HH:mm:ss',
      'America/Manaus',
    );
    expect(dtFormat.zoneName).toBe('America/Manaus');
    expect(dtFormat.offset).toBe(-240); // -04:00

    const dtIso = fromISOInTimezone('2026-11-23T08:00:00', 'America/Maceio');
    expect(dtIso.zoneName).toBe('America/Maceio');
    expect(dtIso.offset).toBe(-180); // -03:00

    const dtSql = fromSQLInTimezone('2026-11-23 08:00:00', 'America/Manaus');
    expect(dtSql.zoneName).toBe('America/Manaus');
    expect(dtSql.toFormat('HH:mm')).toBe('08:00');
    expect(DateTime.isDateTime(dtSql)).toBe(true);
  });
});
