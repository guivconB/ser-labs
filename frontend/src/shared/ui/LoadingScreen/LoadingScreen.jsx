import bolhasDireita from '@/shared/assets/brand/bolhas-direita.svg';
import bolhasEsquerda from '@/shared/assets/brand/bolhas-esquerda.svg';
import { DEFAULT_LOADING_DELAY_MS, useDelayedVisibility } from './useDelayedVisibility.js';
import { usePrefersReducedMotion } from './usePrefersReducedMotion.js';
import './LoadingScreen.css';

// Coordenadas das 7 esferas do símbolo oficial (logo-simbolo.svg, viewBox 224x233).
// Separadas em <circle> individuais para permitir animação nível 2 só em CSS (transform + opacity).
const SPHERES = [
  { id: 1, cx: 120.615, cy: 103.769, r: 34.462 },
  { id: 2, cx: 172.308, cy: 34.59, r: 17.231 },
  { id: 3, cx: 34.462, cy: 103.769, r: 17.231 },
  { id: 4, cx: 172.308, cy: 172.948, r: 17.231 },
  { id: 5, cx: 8.615, cy: 60.532, r: 8.615 },
  { id: 6, cx: 160.557, cy: 224.353, r: 8.615 },
  { id: 7, cx: 215.385, cy: 8.647, r: 8.615 },
];

/**
 * Tela de carregamento do SERLabs (Figma: Pag_Loading 98:358).
 *
 * - Animação nível 2 (somente CSS, transform + opacity) por esfera.
 * - Com `prefers-reduced-motion`, exibe o símbolo parado e o texto visível.
 * - Aceita `delayMs` para atraso mínimo (ex.: 300 ms via `DelayedLoadingScreen`).
 */
export function LoadingScreen({
  label = 'Carregando…',
  delayMs = 0,
  fullscreen = true,
  className,
}) {
  const isVisible = useDelayedVisibility(true, delayMs);
  const reducedMotion = usePrefersReducedMotion();

  if (!isVisible) {
    return null;
  }

  const classes = [
    'ui-loading-screen',
    fullscreen ? 'ui-loading-screen--fullscreen' : 'ui-loading-screen--inline',
    reducedMotion ? 'ui-loading-screen--reduced-motion' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={classes}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      <img
        className="ui-loading-screen__bubbles ui-loading-screen__bubbles--left"
        src={bolhasEsquerda}
        alt=""
        aria-hidden="true"
      />
      <img
        className="ui-loading-screen__bubbles ui-loading-screen__bubbles--right"
        src={bolhasDireita}
        alt=""
        aria-hidden="true"
      />

      <div className="ui-loading-screen__content">
        <div className="ui-loading-screen__symbol" aria-hidden="true">
          <svg
            className="ui-loading-screen__svg"
            viewBox="-18 -18 260 269"
            fill="none"
            focusable="false"
            aria-hidden="true"
          >
            <g className="ui-loading-screen__group">
              {SPHERES.map((sphere) => (
                <circle
                  key={sphere.id}
                  className={`ui-loading-screen__sphere ui-loading-screen__sphere--${sphere.id}`}
                  cx={sphere.cx}
                  cy={sphere.cy}
                  r={sphere.r}
                  fill="currentColor"
                />
              ))}
            </g>
          </svg>
        </div>

        <p
          className={
            reducedMotion ? 'ui-loading-screen__label' : 'ui-loading-screen__label sr-only'
          }
        >
          {label}
        </p>
      </div>
    </div>
  );
}

/**
 * Variante pronta para `Suspense` e restauração de sessão: só aparece após ~300 ms.
 */
export function DelayedLoadingScreen({ delayMs = DEFAULT_LOADING_DELAY_MS, ...props }) {
  return <LoadingScreen delayMs={delayMs} {...props} />;
}
