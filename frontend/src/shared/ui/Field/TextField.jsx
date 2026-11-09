import { useId } from 'react';
import './Field.css';

// O rótulo fica oculto visualmente (o design usa só o placeholder), mas continua acessível.
export function TextField({ label, error, id, ...inputProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;

  return (
    <div className="ui-field">
      <label htmlFor={fieldId} className="sr-only">
        {label}
      </label>
      <input
        id={fieldId}
        className="ui-field__control"
        placeholder={label}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="ui-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
