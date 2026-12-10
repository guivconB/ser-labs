import { useEffect, useState } from 'react';
import { LoadingScreen } from '@/shared/ui/LoadingScreen';
import './BootSplash.css';

// Tempo que a logo animada fica na tela ao abrir o sistema: pouco mais de meio ciclo
// da animação (--loading-duration: 2.6s), o bastante para ver as esferas se mexendo.
export const DEFAULT_BOOT_SPLASH_MS = 1500;
// Duração do fade-out (igual à transição do BootSplash.css).
export const BOOT_SPLASH_FADE_MS = 400;

/**
 * Tela de entrada do SERLabs: a logo animada cobre a tela por `durationMs` ao abrir o app
 * (carregamento completo da página) e depois some com fade. As rotas carregam por baixo
 * ao mesmo tempo, então o splash não atrasa nada além do próprio tempo dele.
 *
 * Com `prefers-reduced-motion`, o fade é cortado (o próprio LoadingScreen já para as esferas).
 */
export function BootSplash({ durationMs = DEFAULT_BOOT_SPLASH_MS }) {
  const [phase, setPhase] = useState(durationMs > 0 ? 'visible' : 'done');

  useEffect(() => {
    if (durationMs <= 0) return undefined;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)')?.matches;
    const fadeMs = reducedMotion ? 0 : BOOT_SPLASH_FADE_MS;

    const fadeTimer = window.setTimeout(() => setPhase('leaving'), durationMs);
    const doneTimer = window.setTimeout(() => setPhase('done'), durationMs + fadeMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs]);

  if (phase === 'done') return null;

  return (
    <div
      className={`boot-splash${phase === 'leaving' ? ' boot-splash--leaving' : ''}`}
      data-testid="boot-splash"
    >
      <LoadingScreen label="Carregando o SERLabs…" />
    </div>
  );
}
