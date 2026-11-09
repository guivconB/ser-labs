import { Link } from 'react-router-dom';
import './Button.css';

// variant: 'primary' (padrão) | 'light' | 'outline'
// to: se informado, o botão vira um link do React Router (use para navegação)
export function Button({
  children,
  type = 'button',
  variant = 'primary',
  to,
  className,
  ...props
}) {
  const classes = ['ui-button', `ui-button--${variant}`, className].filter(Boolean).join(' ');

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
