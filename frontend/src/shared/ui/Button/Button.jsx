import './Button.css';

export function Button({ children, type = 'button', ...props }) {
  return (
    <button type={type} className="ui-button" {...props}>
      {children}
    </button>
  );
}
