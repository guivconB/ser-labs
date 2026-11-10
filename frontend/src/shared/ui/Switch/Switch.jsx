import { useEffect, useId, useRef, useState } from 'react';
import { env } from '@/shared/config/env';
import './Switch.css';

/**
 * Componente Switch (liga/desliga) compartilhado do SERLabs.
 *
 * Props:
 * - checked: booleano controlado
 * - defaultChecked: booleano inicial não controlado (caso checked seja undefined)
 * - onChange: callback chamado com o novo valor booleano (ex.: (nextChecked) => {})
 * - label: texto ou elemento do rótulo (quando omitido, exige aria-label ou aria-labelledby)
 * - description: texto explicativo opcional exibido abaixo do rótulo
 * - disabled: booleano desabilitando interação
 * - id: id do controle (gera automaticamente via useId se omitido)
 * - name: nome do campo para submissão dentro de formulários
 * - value: valor do campo quando ligado (padrão "true")
 * - className: classes CSS adicionais no container
 */
export function Switch({
  checked,
  defaultChecked = false,
  onChange,
  onClick,
  onKeyDown,
  label,
  description,
  disabled = false,
  id,
  className,
  name,
  value,
  ...props
}) {
  const autoId = useId();
  const switchId = id ?? autoId;
  const labelId = `${switchId}-label`;
  const descriptionId = `${switchId}-description`;

  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const isChecked = checked !== undefined ? Boolean(checked) : internalChecked;

  const hasAccessibleName = Boolean(label || props['aria-label'] || props['aria-labelledby']);

  const jaAvisouRef = useRef(false);

  useEffect(() => {
    if (Boolean(env?.dev) && !hasAccessibleName && !jaAvisouRef.current) {
      jaAvisouRef.current = true;
      console.warn(
        'Switch: é necessário fornecer a prop "label", "aria-label" ou "aria-labelledby" para garantir a acessibilidade do componente.',
      );
    }
  }, [hasAccessibleName]);

  const toggle = (event) => {
    if (disabled) return;
    const next = !isChecked;
    if (checked === undefined) {
      setInternalChecked(next);
    }
    onChange?.(next, event);
  };

  const handleKeyDown = (event) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      toggle(event);
    }
  };

  const handleClick = (event) => {
    onClick?.(event);
    if (event.defaultPrevented || disabled) return;
    toggle(event);
  };

  const describedBy =
    [props['aria-describedby'], description ? descriptionId : null].filter(Boolean).join(' ') ||
    undefined;

  const ariaLabelledBy = label ? labelId : props['aria-labelledby'] || undefined;

  const containerClasses = [
    'ui-switch',
    isChecked ? 'ui-switch--checked' : 'ui-switch--unchecked',
    disabled ? 'ui-switch--disabled' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const hiddenInputValue = isChecked ? (value !== undefined ? String(value) : 'true') : 'false';

  return (
    <div className={containerClasses}>
      {name && <input type="hidden" name={name} value={hiddenInputValue} disabled={disabled} />}

      <button
        {...props}
        type="button"
        role="switch"
        id={switchId}
        aria-checked={isChecked}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className="ui-switch__control"
      >
        <span className="ui-switch__track">
          <span className="ui-switch__thumb" aria-hidden="true" />
        </span>
      </button>

      {(label || description) && (
        <div className="ui-switch__content">
          {label && (
            <label id={labelId} htmlFor={switchId} className="ui-switch__label">
              {label}
            </label>
          )}
          {description && (
            <span id={descriptionId} className="ui-switch__description">
              {description}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
