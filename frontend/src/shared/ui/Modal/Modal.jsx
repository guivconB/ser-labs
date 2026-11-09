import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import './Modal.css';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Modal acessível com portal, gerenciamento de foco, trava de scroll e slot opcional de aside
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  aside,
  closeOnBackdrop = true,
  initialFocusRef,
  children,
  className,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef(null);
  const previouslyFocusedElementRef = useRef(null);
  const mouseDownOnBackdropRef = useRef(null);

  // Trava o scroll do body enquanto aberto e restaura ao fechar
  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Se o mouseup for disparado dentro do painel (ex: mousedown fora e arrastou para dentro),
  // invalida o fechamento pelo fundo
  useEffect(() => {
    if (!open) return undefined;

    const handleWindowMouseUp = (event) => {
      if (panelRef.current && panelRef.current.contains(event.target)) {
        mouseDownOnBackdropRef.current = false;
      }
    };

    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [open]);

  // Foco inicial ao abrir e retorno ao gatilho ao fechar
  useEffect(() => {
    if (!open) return undefined;

    previouslyFocusedElementRef.current = document.activeElement;

    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    } else if (panelRef.current) {
      const focusable = panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR);
      if (focusable.length > 0) {
        focusable[0].focus();
      } else {
        panelRef.current.focus();
      }
    }

    return () => {
      if (
        previouslyFocusedElementRef.current &&
        typeof previouslyFocusedElementRef.current.focus === 'function'
      ) {
        previouslyFocusedElementRef.current.focus();
      }
    };
  }, [open, initialFocusRef]);

  // Trata tecla Escape e trap de foco (Tab / Shift+Tab)
  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose?.();
        return;
      }

      if (event.key === 'Tab') {
        if (!panelRef.current) return;
        const focusable = Array.from(panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR));
        if (focusable.length === 0) {
          event.preventDefault();
          panelRef.current.focus();
          return;
        }

        const firstElement = focusable[0];
        const lastElement = focusable[focusable.length - 1];

        if (event.shiftKey) {
          if (
            document.activeElement === firstElement ||
            !panelRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            lastElement.focus();
          }
        } else {
          if (
            document.activeElement === lastElement ||
            !panelRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  // Garante que só fecha se mousedown e mouseup/click acontecerem no fundo
  const handleMouseDown = (event) => {
    const isOutside = Boolean(panelRef.current && !panelRef.current.contains(event.target));
    mouseDownOnBackdropRef.current = isOutside;
  };

  const handleClick = (event) => {
    const wasMouseDownOnBackdrop = mouseDownOnBackdropRef.current;
    mouseDownOnBackdropRef.current = null;

    if (!closeOnBackdrop) return;
    const isTargetOutside = Boolean(panelRef.current && !panelRef.current.contains(event.target));
    if (!isTargetOutside) {
      return;
    }

    // Se houve mousedown e não foi no fundo, ou se o mouseup foi no painel, não fecha
    if (wasMouseDownOnBackdrop === false) {
      return;
    }

    onClose?.();
  };

  const modalContent = (
    <div
      className={['ui-modal', `ui-modal--${size}`, className].filter(Boolean).join(' ')}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
    >
      <div className="ui-modal__backdrop" aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className="ui-modal__panel"
      >
        <div className="ui-modal__header">
          <div className="ui-modal__header-content">
            <h2 id={titleId} className="ui-modal__title">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="ui-modal__description">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            className="ui-modal__close"
            aria-label="Fechar janela"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className={`ui-modal__content${footer ? '' : ' ui-modal__content--no-footer'}`}>
          <div className="ui-modal__body">{children}</div>
          {aside && <aside className="ui-modal__aside">{aside}</aside>}
        </div>

        {footer && <footer className="ui-modal__footer">{footer}</footer>}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
