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
