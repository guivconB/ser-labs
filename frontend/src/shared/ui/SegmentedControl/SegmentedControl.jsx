import { useId } from 'react';
import './SegmentedControl.css';

// Opções exclusivas em formato de pílula. Usa <input type="radio"> de verdade, então o teclado
// (setas e Tab) e os leitores de tela funcionam sem código extra.
export function SegmentedControl({ options, value, onChange, ariaLabel }) {
  const groupName = useId();

  return (
    <div className="ui-segmented" role="radiogroup" aria-label={ariaLabel}>
      {options.map((option) => (
        <label key={option.value} className="ui-segmented__option">
          <input
            type="radio"
            className="ui-segmented__input"
            name={groupName}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span className="ui-segmented__label">{option.label}</span>
        </label>
      ))}
    </div>
  );
}
