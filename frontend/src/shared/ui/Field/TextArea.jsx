import { useId, useState } from 'react';
import './Field.css';

/**
 * Campo de texto multilinhas compartilhado do SERLabs no padrão do Field.
 *
 * Props:
 * - label: rótulo textual obrigatório (acessível)
 * - error: mensagem de erro opcional (ativa aria-invalid e role="alert")
 * - id: id customizado (opcional; gera via useId por padrão)
 * - rows: quantidade de linhas visíveis (padrão 4)
 * - maxLength: limite máximo de caracteres
 * - showCount: se true e maxLength informado, exibe contador (ex.: 120/500)
 * - hideLabel: oculta o rótulo visualmente (mantém sr-only para leitores de tela; padrão false)
 * - value / defaultValue: suporta campo controlado e não controlado
 */
export function TextArea({
  label,
  error,
  id,
  rows = 4,
  maxLength,
  showCount = false,
  hideLabel = false,
  value,
  defaultValue,
  className,
  ...props
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;
  const counterId = `${fieldId}-counter`;

  const [internalCount, setInternalCount] = useState(() => {
    if (value !== undefined) return String(value ?? '').length;
    if (defaultValue !== undefined) return String(defaultValue ?? '').length;
    return 0;
  });

  const hasCounter = Boolean(showCount && maxLength !== undefined);
  const currentLength = value !== undefined ? String(value ?? '').length : internalCount;

  const handleChange = (event) => {
    if (value === undefined) {
      setInternalCount(event.target.value.length);
    }
    props.onChange?.(event);
  };

  const customDescribedBy = props['aria-describedby'];
  const describedBy =
    [customDescribedBy, error ? errorId : null, hasCounter ? counterId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  const controlClasses = ['ui-field__control', 'ui-field__control--textarea', className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="ui-field">
      <label htmlFor={fieldId} className={hideLabel ? 'sr-only' : 'ui-field__label'}>
        {label}
      </label>

      <textarea
        id={fieldId}
        className={controlClasses}
        rows={rows}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        onChange={handleChange}
        {...props}
      />

      {(error || hasCounter) && (
        <div className="ui-field__footer">
          {error ? (
            <p id={errorId} className="ui-field__error" role="alert">
              {error}
            </p>
          ) : (
            <span />
          )}

          {hasCounter && (
            <span id={counterId} className="ui-field__counter">
              {currentLength}/{maxLength}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
