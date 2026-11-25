import { DateTime } from 'luxon';

const DEFAULT_FALLBACK_TIMEZONE = 'America/Maceio';

export function getDefaultTimezone() {
  return process.env.TZ || DEFAULT_FALLBACK_TIMEZONE;
}

export function resolveTimezone(tzOrContext = null) {
  let candidate = null;

  if (typeof tzOrContext === 'string' && tzOrContext.trim()) {
    candidate = tzOrContext.trim();
  } else if (tzOrContext && typeof tzOrContext === 'object') {
    candidate =
      tzOrContext.timezone ||
      tzOrContext.unidade_timezone ||
      tzOrContext.unidade?.timezone ||
      tzOrContext.user?.timezone ||
      tzOrContext.user?.unidade?.timezone ||
      null;
  }

  if (candidate && DateTime.local().setZone(candidate).isValid) {
    return candidate;
  }

  const envTz = getDefaultTimezone();
  return DateTime.local().setZone(envTz).isValid ? envTz : DEFAULT_FALLBACK_TIMEZONE;
}

export function nowInTimezone(tzOrContext = null, referenceNow = null) {
  const zone = resolveTimezone(tzOrContext);

  if (referenceNow == null) {
    return DateTime.now().setZone(zone);
  }
  if (DateTime.isDateTime(referenceNow)) {
    return referenceNow.setZone(zone);
  }
  if (referenceNow instanceof Date) {
    return DateTime.fromJSDate(referenceNow, { zone });
  }
  return DateTime.fromISO(String(referenceNow), { zone });
}

export function fromFormatInTimezone(text, format, tzOrContext = null) {
  return DateTime.fromFormat(String(text), format, { zone: resolveTimezone(tzOrContext) });
}

export function fromISOInTimezone(text, tzOrContext = null) {
  return DateTime.fromISO(String(text), { zone: resolveTimezone(tzOrContext) });
}

export function fromSQLInTimezone(text, tzOrContext = null) {
  return DateTime.fromSQL(String(text), { zone: resolveTimezone(tzOrContext) });
}

/**
 * Calcula a janela de meses [inicio, fim] e os limites SQL [inicioSql, fimExclusivoSql)
 * em UTC a partir do mês final (`yyyy-MM`) e da quantidade de meses.
 */
export function calcularJanelaPeriodo(mesAno, meses = 1) {
  const base = DateTime.fromFormat(String(mesAno), 'yyyy-MM', { zone: 'utc' });
  if (!base.isValid) {
    throw new Error(`mes_ano inválido: ${mesAno}`);
  }
  const total = Number.isInteger(Number(meses)) && Number(meses) > 0 ? Number(meses) : 1;
  const inicioDt = base.minus({ months: total - 1 });
  const fimExclusivoDt = base.plus({ months: 1 });

  return {
    inicio: inicioDt.toFormat('yyyy-MM'),
    fim: base.toFormat('yyyy-MM'),
    meses: total,
    inicioSql: inicioDt.startOf('month').toISODate(),
    fimExclusivoSql: fimExclusivoDt.startOf('month').toISODate(),
  };
}
