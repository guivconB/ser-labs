import { Link } from 'react-router-dom';
import './Button.css';

/**
 * Botão compartilhado do SERLabs com variantes visuais, tamanhos, ícone e estado de carregamento.
 * Pode ser renderizado como <button> nativo ou como <Link> do React Router (quando `to` for informado).
 */
export function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  to,
  className,
  disabled = false,
  onClick,
  tabIndex,
  ...props
}) {
  const classes = ['ui-button', `ui-button--${variant}`, `ui-button--${size}`, className]
    .filter(Boolean)
    .join(' ');

  const iconOrSpinner = loading ? (
    <span className="ui-button__spinner" aria-hidden="true" />
  ) : icon ? (
    <span className="ui-button__icon" aria-hidden="true">
      {icon}
    </span>
  ) : null;

  if (to) {
    const isLinkDisabled = disabled || loading;

    return (
      <Link
        {...props}
        to={to}
        className={classes}
        aria-busy={loading ? 'true' : undefined}
        aria-disabled={isLinkDisabled ? 'true' : undefined}
        tabIndex={isLinkDisabled ? -1 : tabIndex}
        onClick={
          isLinkDisabled
            ? (event) => {
                event.preventDefault();
              }
            : onClick
        }
      >
        {iconOrSpinner}
        {children}
      </Link>
    );
  }

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading ? 'true' : undefined}
      className={classes}
      tabIndex={tabIndex}
      onClick={onClick}
    >
      {iconOrSpinner}
      {children}
    </button>
  );
}
