import { useId, useState } from 'react';
import './Switch.css';

/**
 * Componente Switch (liga/desliga) compartilhado do SERLabs.
 *
 * Props:
 * - checked: booleano controlado
 * - defaultChecked: booleano inicial não controlado (caso checked seja undefined)
 * - onChange: callback chamado com o novo valor booleano (ex.: (nextChecked) => {})
 * - label: texto ou elemento do rótulo (obrigatório para acessibilidade)
 * - description: texto explicativo opcional exibido abaixo do rótulo
 * - disabled: booleano desabilitando interação
 * - id: id do controle (gera automaticamente via useId se omitido)
 * - className: classes CSS adicionais no container
 */
export function Switch({
  checked,
  defaultChecked = false,
  onChange,
  label,
  description,
  disabled = false,
  id,
  className,
  ...props
}) {
  const autoId = useId();
  const switchId = id ?? autoId;
  const labelId = `${switchId}-label`;
  const descriptionId = `${switchId}-description`;

  const [internalChecked, setInternalChecked] = useState(defaultChecked);
  const isChecked = checked !== undefined ? Boolean(checked) : internalChecked;

  const toggle = (event) => {
    if (disabled) return;
    const next = !isChecked;
    if (checked === undefined) {
      setInternalChecked(next);
    }
    onChange?.(next, event);
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      toggle(event);
    }
  };

  const handleClick = (event) => {
    toggle(event);
  };

  const containerClasses = [
    'ui-switch',
    isChecked ? 'ui-switch--checked' : 'ui-switch--unchecked',
    disabled ? 'ui-switch--disabled' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={containerClasses}>
      <button
        {...props}
        type="button"
        role="switch"
        id={switchId}
        aria-checked={isChecked}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className="ui-switch__control"
      >
        <span className="ui-switch__track">
          <span className="ui-switch__thumb" aria-hidden="true" />
        </span>
      </button>

      <div className="ui-switch__content">
        <label id={labelId} htmlFor={switchId} className="ui-switch__label">
          {label}
        </label>
        {description && (
          <span id={descriptionId} className="ui-switch__description">
            {description}
          </span>
        )}
      </div>
    </div>
  );
}
