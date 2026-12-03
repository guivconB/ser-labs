import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { IconButton } from '@/shared/ui/IconButton';
import { focusNextTabbableAfter } from './focusOutside.js';
import './Menu.css';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Popover ancorado acessível (`role="dialog"`).
 * Fecha com Escape (devolvendo foco ao gatilho) e ao clicar fora. É não modal: por padrão
 * o Tab não fica preso; ao sair do último elemento o popover fecha e o foco segue a página,
 * e Shift+Tab no primeiro volta ao gatilho. `trapFocus` prende o foco, se for preciso.
 */
export function Popover({
  trigger,
  triggerLabel = 'Abrir detalhes',
  triggerIcon = 'info',
  ariaLabel,
  align = 'right',
  open,
  defaultOpen = false,
  onOpenChange,
  trapFocus = false,
  className,
  panelClassName,
  children,
}) {
  const popoverId = useId();
  const containerRef = useRef(null);
  const panelRef = useRef(null);
  const wasOpenRef = useRef(false);

  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [returnFocusOnClose, setReturnFocusOnClose] = useState(false);

  const isControlled = open !== undefined;
  const isOpen = isControlled ? Boolean(open) : internalOpen;

  const setOpen = useCallback(
    (nextOpen, { returnFocus = false } = {}) => {
      setReturnFocusOnClose(returnFocus);
      if (!isControlled) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange],
  );

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      if (panelRef.current) {
        const focusables = panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR);
        if (focusables.length > 0) {
          focusables[0].focus();
        } else {
          panelRef.current.focus();
        }
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;

      if (returnFocusOnClose && containerRef.current) {
        const triggerNode = containerRef.current.querySelector('[aria-haspopup="dialog"]');
        if (triggerNode && document.contains(triggerNode)) {
          triggerNode.focus();
        }
      }
    }
  }, [isOpen, returnFocusOnClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleMouseDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false, { returnFocus: false });
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false, { returnFocus: true });
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, setOpen]);

  const handlePanelKeyDown = (event) => {
    if (event.key !== 'Tab' || !panelRef.current) return;

    const focusables = Array.from(panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR));

    if (!trapFocus) {
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const saindoParaTras =
        event.shiftKey &&
        (focusables.length === 0 || active === first || active === panelRef.current);
      const saindoParaFrente = !event.shiftKey && (focusables.length === 0 || active === last);

      if (saindoParaTras) {
        event.preventDefault();
        setOpen(false, { returnFocus: true });
      } else if (saindoParaFrente) {
        event.preventDefault();
        const moved = focusNextTabbableAfter(containerRef.current);
        setOpen(false, { returnFocus: !moved });
      }
      return;
    }

    if (focusables.length === 0) {
      event.preventDefault();
      panelRef.current.focus();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey) {
      if (document.activeElement === first || !panelRef.current.contains(document.activeElement)) {
        event.preventDefault();
        last.focus();
      }
    } else if (
      document.activeElement === last ||
      !panelRef.current.contains(document.activeElement)
    ) {
      event.preventDefault();
      first.focus();
    }
  };

  const triggerProps = {
    'aria-expanded': isOpen,
    'aria-haspopup': 'dialog',
    'aria-controls': isOpen ? popoverId : undefined,
    onClick: () => setOpen(!isOpen, { returnFocus: true }),
  };

  const close = useCallback(() => setOpen(false, { returnFocus: true }), [setOpen]);

  return (
    <div ref={containerRef} className={['ui-menu', className].filter(Boolean).join(' ')}>
      {typeof trigger === 'function' ? (
        trigger({ isOpen, triggerProps })
      ) : (
        <IconButton {...triggerProps} icon={triggerIcon} aria-label={triggerLabel} />
      )}

      {isOpen && (
        <div
          ref={panelRef}
          id={popoverId}
          role="dialog"
          aria-label={ariaLabel || triggerLabel}
          tabIndex={-1}
          onKeyDown={handlePanelKeyDown}
          className={[
            'ui-menu__panel',
            'ui-menu__panel--popover',
            `ui-menu__panel--align-${align}`,
            panelClassName,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {typeof children === 'function' ? children({ close }) : children}
        </div>
      )}
    </div>
  );
}
