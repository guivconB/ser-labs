export const COOKIE_CONSENT_KEY = 'serlabs.cookie_consent';
export const COOKIE_CONSENT_VERSION = '1.0';

export function getCookieConsent() {
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.atualizadoEm) {
      return null;
    }
    return {
      essencial: true,
      preferencias: Boolean(parsed.preferencias),
      versao: parsed.versao || COOKIE_CONSENT_VERSION,
      atualizadoEm: parsed.atualizadoEm,
    };
  } catch {
    return null;
  }
}

export function saveCookieConsent({ preferencias = false } = {}) {
  const payload = {
    essencial: true,
    preferencias: Boolean(preferencias),
    versao: COOKIE_CONSENT_VERSION,
    atualizadoEm: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(payload));
  } catch {
    // armazenamento indisponível
  }

  return payload;
}

export function clearCookieConsent() {
  try {
    window.localStorage.removeItem(COOKIE_CONSENT_KEY);
  } catch {
    // armazenamento indisponível
  }
}
