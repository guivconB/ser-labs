import { useId } from 'react';
import './Field.css';

// Por padrão o rótulo fica oculto visualmente (o design usa só o placeholder), mas continua acessível.
// Passe `showLabel` para exibir o rótulo acima do campo (útil em formulários de edição pré-preenchidos).
export function TextField({ label, error, id, showLabel = false, ...inputProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;

  return (
    <div className="ui-field">
      <label htmlFor={fieldId} className={showLabel ? 'ui-field__label' : 'sr-only'}>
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
