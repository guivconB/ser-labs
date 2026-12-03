import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { IconButton } from '@/shared/ui/IconButton';
import './Menu.css';

const FOCUSABLE_SELECTOR =
  '[role="menuitem"]:not([disabled]):not([aria-disabled="true"]), button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

const MENUITEM_SELECTOR = '[role="menuitem"]:not([disabled]):not([aria-disabled="true"])';

/**
 * Menu suspenso acessível (WAI-ARIA menu button).
 * Suporta navegação por setas (↑/↓/Home/End), foco preso com Tab/Shift+Tab,
 * fechamento por Escape ou clique fora e retorno automático do foco ao gatilho.
 */
export function Menu({
  trigger,
  triggerLabel = 'Abrir menu',
  triggerIcon = 'more-vertical',
  items = [],
  header,
  children,
  ariaLabel,
  align = 'right',
  open,
  defaultOpen = false,
  onOpenChange,
  closeOnSelect = true,
  returnFocusOnSelect = true,
  className,
  panelClassName,
}) {
  const menuId = useId();
  const containerRef = useRef(null);
  const panelRef = useRef(null);
  const wasOpenRef = useRef(false);

  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [focusIntent, setFocusIntent] = useState({ target: 'first', returnFocus: false });

  const isControlled = open !== undefined;
  const isOpen = isControlled ? Boolean(open) : internalOpen;

  const setOpen = useCallback(
    (nextOpen, { focusTarget = 'first', returnFocus = false } = {}) => {
      setFocusIntent({ target: focusTarget, returnFocus });
      if (!isControlled) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange],
  );

  // Move foco ao abrir e devolve ao gatilho ao fechar
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;

      if (panelRef.current) {
        const menuItems = Array.from(panelRef.current.querySelectorAll(MENUITEM_SELECTOR));
        if (menuItems.length > 0) {
          const element =
            focusIntent.target === 'last' ? menuItems[menuItems.length - 1] : menuItems[0];
          element.focus();
        } else {
          panelRef.current.focus();
        }
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;

      if (focusIntent.returnFocus && containerRef.current) {
        const triggerNode = containerRef.current.querySelector('[aria-haspopup="menu"]');
        if (triggerNode && document.contains(triggerNode)) {
          triggerNode.focus();
        }
      }
    }
  }, [isOpen, focusIntent]);

  // Clique fora e Escape global enquanto aberto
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

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true, { focusTarget: 'first' });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true, { focusTarget: 'last' });
    }
  };

  const handleMenuKeyDown = (event) => {
    if (!panelRef.current) return;

    const menuItems = Array.from(panelRef.current.querySelectorAll(MENUITEM_SELECTOR));
    const focusables = Array.from(panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR));

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (menuItems.length === 0) return;
      const currentIndex = menuItems.indexOf(document.activeElement);
      const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % menuItems.length;
      menuItems[nextIndex].focus();
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (menuItems.length === 0) return;
      const currentIndex = menuItems.indexOf(document.activeElement);
      const prevIndex =
        currentIndex <= 0 ? menuItems.length - 1 : (currentIndex - 1) % menuItems.length;
      menuItems[prevIndex].focus();
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      menuItems[0]?.focus();
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      menuItems[menuItems.length - 1]?.focus();
      return;
    }

    // Foco preso (Tab / Shift+Tab) dentro do menu aberto
    if (event.key === 'Tab') {
      event.preventDefault();
      if (focusables.length === 0) {
        panelRef.current.focus();
        return;
      }

      const currentIndex = focusables.indexOf(document.activeElement);
      if (event.shiftKey) {
        const prevIndex = currentIndex <= 0 ? focusables.length - 1 : currentIndex - 1;
        focusables[prevIndex].focus();
      } else {
        const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % focusables.length;
        focusables[nextIndex].focus();
      }
    }
  };

  const handleSelectItem = (item, event) => {
    if (item.disabled) return;
    if (closeOnSelect) {
      setOpen(false, { returnFocus: returnFocusOnSelect });
    }
    item.onSelect?.(event);
  };

  const triggerProps = {
    'aria-expanded': isOpen,
    'aria-haspopup': 'menu',
    'aria-controls': isOpen ? menuId : undefined,
    onClick: () => setOpen(!isOpen, { focusTarget: 'first', returnFocus: true }),
    onKeyDown: handleTriggerKeyDown,
  };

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
          id={menuId}
          role="menu"
          aria-label={ariaLabel || triggerLabel}
          tabIndex={-1}
          onKeyDown={handleMenuKeyDown}
          className={['ui-menu__panel', `ui-menu__panel--align-${align}`, panelClassName]
            .filter(Boolean)
            .join(' ')}
        >
          {header && <div className="ui-menu__header">{header}</div>}

          {items.map((item) => (
            <button
              key={item.id ?? item.label}
              type="button"
              role="menuitem"
              disabled={Boolean(item.disabled)}
              className={[
                'ui-menu__item',
                item.danger ? 'ui-menu__item--danger' : '',
                item.className,
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={(event) => handleSelectItem(item, event)}
            >
              {item.icon && (
                <span className="ui-menu__item-icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span>{item.label}</span>
            </button>
          ))}

          {children}
        </div>
      )}
    </div>
  );
}
