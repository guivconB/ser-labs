import { useEffect, useRef } from 'react';
import { env } from '@/shared/config/env';
import { Icon } from '@/shared/ui/Icon';
import './IconButton.css';

const ICON_SIZES = {
  sm: 16,
  md: 20,
  lg: 22,
};

/**
 * Botão apenas de ícone (redondo ou quadrado) com `aria-label` obrigatório.
 * Aceita `icon` como nome de `Icon` (string) ou elemento React, além de `children`.
 */
export function IconButton({
  icon,
  children,
  'aria-label': ariaLabel,
  variant = 'default',
  shape = 'round',
  size = 'md',
  badge,
  type = 'button',
  disabled = false,
  className,
  ref,
  ...props
}) {
  const warnedRef = useRef(false);
  const hasLabel = Boolean(typeof ariaLabel === 'string' && ariaLabel.trim());

  useEffect(() => {
    if (Boolean(env?.dev) && !hasLabel && !warnedRef.current) {
      warnedRef.current = true;
      console.warn(
        'IconButton: a prop "aria-label" é obrigatória para garantir acessibilidade a leitores de tela.',
      );
    }
  }, [hasLabel]);

  const classes = [
    'ui-icon-button',
    `ui-icon-button--${variant}`,
    `ui-icon-button--${shape}`,
    `ui-icon-button--${size}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const iconContent =
    typeof icon === 'string' ? (
      <Icon name={icon} size={ICON_SIZES[size] ?? 20} />
    ) : (
      (icon ?? children)
    );

  return (
    <button
      ref={ref}
      type={type}
      aria-label={ariaLabel}
      disabled={disabled}
      className={classes}
      {...props}
    >
      <span className="ui-icon-button__icon" aria-hidden="true">
        {iconContent}
      </span>
      {badge !== undefined && badge !== null && badge !== false && (
        <span className="ui-icon-button__badge" aria-hidden="true">
          {badge}
        </span>
      )}
    </button>
  );
}
