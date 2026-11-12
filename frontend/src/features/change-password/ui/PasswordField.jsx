import { useState } from 'react';
import { TextField } from '@/shared/ui/Field';
import './PasswordField.css';

// Campo de senha com botão "Mostrar/Ocultar". O botão é alcançável pelo teclado (Tab)
// e avisa o estado com aria-pressed.
export function PasswordField({ label, ...fieldProps }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password-field">
      <TextField label={label} type={visible ? 'text' : 'password'} {...fieldProps} />
      <button
        type="button"
        className="password-field__toggle"
        aria-pressed={visible}
        aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
  );
}
