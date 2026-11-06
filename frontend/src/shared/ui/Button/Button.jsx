import './Button.css';

export function Button({ children, type = 'button', className, ...props }) {
  return (
    <button type={type} className={['ui-button', className].filter(Boolean).join(' ')} {...props}>
      {children}
    </button>
  );
}
