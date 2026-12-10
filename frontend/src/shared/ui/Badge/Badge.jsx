import './Badge.css';

/**
 * Selo reutilizável para status, áreas e contadores.
 *
 * Tons: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'saude' | 'ti'
 */
export function Badge({
  children,
  tone = 'neutral',
  size = 'md',
  icon,
  dot = false,
  expandOnHover = false,
  className,
  ...props
}) {
  const classes = [
    'ui-badge',
    `ui-badge--${tone}`,
    `ui-badge--${size}`,
    expandOnHover ? 'ui-badge--expandable' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes} {...props}>
      {dot && <span className="ui-badge__dot" aria-hidden="true" />}
      {icon && (
        <span className="ui-badge__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {expandOnHover ? <span className="ui-badge__label">{children}</span> : children}
    </span>
  );
}
