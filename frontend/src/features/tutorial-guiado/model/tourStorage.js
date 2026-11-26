export const TOUR_VERSION = '1.0';

export function getTourStorageKey(userId) {
  return `serlabs:tour:v${TOUR_VERSION}:${userId}`;
}

export function getTourState(userId) {
  if (!userId) return null;
  try {
    const raw = window.localStorage.getItem(getTourStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.versao !== TOUR_VERSION) {
      return null;
    }
    return {
      concluido: Boolean(parsed.concluido),
      pulado: Boolean(parsed.pulado),
      versao: parsed.versao,
      atualizadoEm: parsed.atualizadoEm ?? null,
    };
  } catch {
    return null;
  }
}

export function hasSeenTour(userId) {
  const state = getTourState(userId);
  return Boolean(state && (state.concluido || state.pulado));
}

export function saveTourState(userId, { concluido = false, pulado = false } = {}) {
  if (!userId) return null;
  const payload = {
    concluido: Boolean(concluido),
    pulado: Boolean(pulado),
    versao: TOUR_VERSION,
    atualizadoEm: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(getTourStorageKey(userId), JSON.stringify(payload));
  } catch {
    // armazenamento indisponível
  }

  return payload;
}

export function resetTourState(userId) {
  if (!userId) return;
  try {
    window.localStorage.removeItem(getTourStorageKey(userId));
  } catch {
    // armazenamento indisponível
  }
}
