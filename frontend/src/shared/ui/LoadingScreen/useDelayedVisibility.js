import { useEffect, useState } from 'react';

// Atraso mínimo padrão (~300 ms) para evitar piscar o Loading em transições rápidas (Q-L1).
export const DEFAULT_LOADING_DELAY_MS = 300;

/**
 * Controla a visibilidade atrasada de indicadores de carregamento.
 * Só retorna `true` se `active` permanecer verdadeiro por pelo menos `delayMs`.
 */
export function useDelayedVisibility(active = true, delayMs = DEFAULT_LOADING_DELAY_MS) {
  const [prevConfig, setPrevConfig] = useState({ active, delayMs });
  const [elapsed, setElapsed] = useState(false);

  if (prevConfig.active !== active || prevConfig.delayMs !== delayMs) {
    setPrevConfig({ active, delayMs });
    setElapsed(false);
  }

  useEffect(() => {
    if (!active || delayMs <= 0) {
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      setElapsed(true);
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [active, delayMs]);

  if (!active) return false;
  if (delayMs <= 0) return true;
  return elapsed;
}
