import { useId } from 'react';
import './Field.css';

export function SelectField({ label, options, error, value, id, ...selectProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;
  const isEmpty = value === '';

  return (
    <div className="ui-field">
      <label htmlFor={fieldId} className="sr-only">
        {label}
      </label>
      <select
        id={fieldId}
        value={value}
        className={`ui-field__control ui-field__control--select${isEmpty ? ' ui-field__control--empty' : ''}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        {...selectProps}
      >
        <option value="" disabled hidden>
          {label}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className="ui-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
