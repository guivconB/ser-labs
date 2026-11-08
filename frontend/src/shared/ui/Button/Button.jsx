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
        to={to}
        className={classes}
        aria-busy={loading ? 'true' : undefined}
        aria-disabled={isLinkDisabled ? 'true' : undefined}
        tabIndex={isLinkDisabled ? -1 : undefined}
        onClick={
          isLinkDisabled
            ? (event) => {
                event.preventDefault();
              }
            : props.onClick
        }
        {...props}
      >
        {iconOrSpinner}
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading ? 'true' : undefined}
      className={classes}
      {...props}
    >
      {iconOrSpinner}
      {children}
    </button>
  );
}
