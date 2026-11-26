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
      desativado: Boolean(parsed.desativado),
      versao: parsed.versao,
      atualizadoEm: parsed.atualizadoEm ?? null,
    };
  } catch {
    return null;
  }
}

export function isTourDisabled(userId) {
  return Boolean(getTourState(userId)?.desativado);
}

export function hasSeenTour(userId) {
  const state = getTourState(userId);
  return Boolean(state && (state.concluido || state.pulado || state.desativado));
}

export function saveTourState(userId, { concluido = false, pulado = false, desativado } = {}) {
  if (!userId) return null;
  const atual = getTourState(userId);
  const payload = {
    concluido: Boolean(concluido),
    pulado: Boolean(pulado),
    desativado: desativado !== undefined ? Boolean(desativado) : Boolean(atual?.desativado),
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

export function setTourDisabled(userId, desativado) {
  const atual = getTourState(userId);
  return saveTourState(userId, {
    concluido: Boolean(atual?.concluido),
    pulado: Boolean(atual?.pulado),
    desativado: Boolean(desativado),
  });
}

export function resetTourState(userId) {
  if (!userId) return;
  try {
    window.localStorage.removeItem(getTourStorageKey(userId));
  } catch {
    // armazenamento indisponível
  }
}
