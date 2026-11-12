import { useEffect, useId, useRef, useState } from 'react';
import './AccessibilityWidget.css';

export const A11Y_STORAGE_KEY = 'serlabs:a11y';
export const DEFAULT_FONT_SCALE = 100;
export const MIN_FONT_SCALE = 80;
export const MAX_FONT_SCALE = 140;
export const STEP_FONT_SCALE = 10;

function clampFontScale(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_FONT_SCALE;
  const rounded = Math.round(num / STEP_FONT_SCALE) * STEP_FONT_SCALE;
  return Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, rounded));
}

function loadPreferences() {
  if (typeof window === 'undefined') {
    return { highContrast: false, fontScale: DEFAULT_FONT_SCALE };
  }
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) {
      return { highContrast: false, fontScale: DEFAULT_FONT_SCALE };
    }
    const parsed = JSON.parse(raw);
    return {
      highContrast: Boolean(parsed?.highContrast),
      fontScale: clampFontScale(parsed?.fontScale ?? DEFAULT_FONT_SCALE),
    };
  } catch {
    return { highContrast: false, fontScale: DEFAULT_FONT_SCALE };
  }
}

function applyPreferencesToDocument({ highContrast, fontScale }) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (highContrast) {
    root.setAttribute('data-high-contrast', 'true');
    root.classList.add('high-contrast');
  } else {
    root.removeAttribute('data-high-contrast');
    root.classList.remove('high-contrast');
  }
  const scaleFactor = (fontScale / 100).toFixed(2).replace(/\.00$/, '');
  root.style.setProperty('--a11y-font-scale', scaleFactor);
  root.style.fontSize = `${fontScale}%`;
}

export function AccessibilityWidget() {
  const panelId = useId();
  const containerRef = useRef(null);
  const triggerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [preferences, setPreferences] = useState(() => loadPreferences());

  const { highContrast, fontScale } = preferences;
  const isDefault = !highContrast && fontScale === DEFAULT_FONT_SCALE;

  useEffect(() => {
    applyPreferencesToDocument({ highContrast, fontScale });
    try {
      window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify({ highContrast, fontScale }));
    } catch {
      // Ignora falhas de armazenamento em modo privado/restrito
    }
  }, [highContrast, fontScale]);

  useEffect(() => {
    if (!open) return undefined;

    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggleContrast = () => {
    setPreferences((prev) => ({
      ...prev,
      highContrast: !prev.highContrast,
    }));
  };

  const handleDecreaseFont = () => {
    setPreferences((prev) => ({
      ...prev,
      fontScale: clampFontScale(prev.fontScale - STEP_FONT_SCALE),
    }));
  };

  const handleIncreaseFont = () => {
    setPreferences((prev) => ({
      ...prev,
      fontScale: clampFontScale(prev.fontScale + STEP_FONT_SCALE),
    }));
  };

  const handleReset = () => {
    setPreferences({
      highContrast: false,
      fontScale: DEFAULT_FONT_SCALE,
    });
  };

  return (
    <aside ref={containerRef} className="a11y-widget" aria-label="Recursos de acessibilidade">
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Menu de acessibilidade"
          className="a11y-widget__panel"
        >
          <div className="a11y-widget__header">
            <h2 className="a11y-widget__title">Acessibilidade</h2>
            <button
              type="button"
              className="a11y-widget__close"
              aria-label="Fechar menu de acessibilidade"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <div className="a11y-widget__section">
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              aria-label="Alto contraste"
              className={[
                'a11y-widget__contrast-btn',
                highContrast && 'a11y-widget__contrast-btn--active',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={handleToggleContrast}
            >
              <span className="a11y-widget__contrast-info">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2a10 10 0 0 0 0 20z" fill="currentColor" />
                </svg>
                <span>Alto contraste</span>
              </span>
              <span className="a11y-widget__badge">{highContrast ? 'Ativado' : 'Desativado'}</span>
            </button>
          </div>

          <div className="a11y-widget__section">
            <div className="a11y-widget__font-header">
              <span className="a11y-widget__label">Tamanho da fonte</span>
              <span className="a11y-widget__font-value" aria-live="polite" aria-atomic="true">
                {fontScale}%
              </span>
            </div>

            <div
              className="a11y-widget__font-controls"
              role="group"
              aria-label="Controle de tamanho da fonte"
            >
              <button
                type="button"
                className="a11y-widget__font-btn"
                aria-label="Diminuir tamanho da fonte"
                onClick={handleDecreaseFont}
                disabled={fontScale <= MIN_FONT_SCALE}
              >
                A-
              </button>
              <button
                type="button"
                className="a11y-widget__font-btn"
                aria-label="Aumentar tamanho da fonte"
                onClick={handleIncreaseFont}
                disabled={fontScale >= MAX_FONT_SCALE}
              >
                A+
              </button>
            </div>
          </div>

          <button
            type="button"
            className="a11y-widget__reset"
            onClick={handleReset}
            disabled={isDefault}
          >
            Restaurar padrões
          </button>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        className={['a11y-widget__trigger', (open || !isDefault) && 'a11y-widget__trigger--active']
          .filter(Boolean)
          .join(' ')}
        aria-label="Opções de acessibilidade"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        title="Opções de acessibilidade"
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="4.5" r="2" />
          <path d="M5 8.5h14" />
          <path d="M12 8.5v5.5" />
          <path d="M9 20l3-6 3 6" />
        </svg>
      </button>
    </aside>
  );
}
