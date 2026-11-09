import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../Button';
import './TimeRangePicker.css';

const pad2 = (n) => String(n).padStart(2, '0');

function parseTime(str, fallback = '00:00') {
  if (!str || typeof str !== 'string' || !/^\d{1,2}:\d{1,2}$/.test(str)) {
    return fallback.split(':').map((v) => parseInt(v, 10));
  }
  const [h, m] = str.split(':').map((v) => parseInt(v, 10));
  return [pad2(h), pad2(m)];
}

function getAvailableHours(minTime, maxTime) {
  const minH = minTime ? parseInt(minTime.split(':')[0], 10) : 0;
  const maxH = maxTime ? parseInt(maxTime.split(':')[0], 10) : 23;
  const hours = [];
  for (let h = minH; h <= maxH; h++) {
    const hStr = pad2(h);
    const latestInHour = `${hStr}:59`;
    const earliestInHour = `${hStr}:00`;
    if ((!minTime || latestInHour >= minTime) && (!maxTime || earliestInHour <= maxTime)) {
      hours.push(hStr);
    }
  }
  return hours.length > 0 ? hours : ['00'];
}

function getAvailableMinutes(hourStr, minTime, maxTime, stepMinutes = 5) {
  const step = Math.max(1, parseInt(stepMinutes, 10) || 5);
  const minutes = [];
  for (let m = 0; m < 60; m += step) {
    const mStr = pad2(m);
    const time = `${hourStr}:${mStr}`;
    if ((!minTime || time >= minTime) && (!maxTime || time <= maxTime)) {
      minutes.push(mStr);
    }
  }
  return minutes.length > 0 ? minutes : ['00'];
}

function TimeWheel({ label, options, value, onChange, id }) {
  const selectedRef = useRef(null);

  const handleKeyDown = (event) => {
    const currentIndex = options.indexOf(value);
    if (currentIndex === -1) return;

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (currentIndex > 0) {
        onChange(options[currentIndex - 1]);
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (currentIndex < options.length - 1) {
        onChange(options[currentIndex + 1]);
      }
    } else if (event.key === 'Home') {
      event.preventDefault();
      if (options.length > 0) {
        onChange(options[0]);
      }
    } else if (event.key === 'End') {
      event.preventDefault();
      if (options.length > 0) {
        onChange(options[options.length - 1]);
      }
    }
  };

  useEffect(() => {
    if (selectedRef.current && typeof selectedRef.current.scrollIntoView === 'function') {
      selectedRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [value]);

  return (
    <div
      role="listbox"
      aria-label={label}
      tabIndex={0}
      className="ui-time-wheel"
      onKeyDown={handleKeyDown}
    >
      <div className="ui-time-wheel__spacer" aria-hidden="true" />
      {options.map((option) => {
        const isSelected = option === value;
        return (
          <div
            key={option}
            ref={isSelected ? selectedRef : null}
            role="option"
            id={`${id}-opt-${option}`}
            aria-selected={isSelected}
            className={`ui-time-wheel__option ${isSelected ? 'ui-time-wheel__option--selected' : ''}`}
            onClick={() => onChange(option)}
          >
            {option}
          </div>
        );
      })}
      <div className="ui-time-wheel__spacer" aria-hidden="true" />
    </div>
  );
}

/**
 * Seletor de intervalo de horário (início e término) com chip e painel de rodas.
 *
 * Props:
 * - value: objeto { inicio, fim } com strings 'HH:MM', ou null
 * - onChange: callback chamado com ({ inicio, fim }) ao confirmar ("Concluir")
 * - stepMinutes: intervalo de minutos (padrão 5)
 * - min: horário mínimo 'HH:MM' (opcional)
 * - max: horário máximo 'HH:MM' (opcional)
 * - label: rótulo obrigatório acessível
 * - error: mensagem de erro externa
 * - disabled: booleano desabilitando interação
 * - id: id customizado (opcional)
 * - className: classes adicionais
 */
export function TimeRangePicker({
  value,
  onChange,
  stepMinutes = 5,
  min,
  max,
  label,
  error,
  disabled = false,
  id,
  className,
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const labelId = `${fieldId}-label`;
  const displayId = `${fieldId}-display`;
  const errorId = `${fieldId}-error`;

  const containerRef = useRef(null);
  const chipButtonRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);

  // Determina horas permitidas
  const availableHours = getAvailableHours(min, max);

  // Valores iniciais para o rascunho
  const [tempInicioHour, setTempInicioHour] = useState('00');
  const [tempInicioMinute, setTempInicioMinute] = useState('00');
  const [tempFimHour, setTempFimHour] = useState('00');
  const [tempFimMinute, setTempFimMinute] = useState('00');

  const openPanel = () => {
    if (disabled) return;

    let initH, initM, endH, endM;

    if (value?.inicio) {
      [initH, initM] = parseTime(value.inicio);
    } else {
      initH = availableHours[0] ?? '00';
      const mins = getAvailableMinutes(initH, min, max, stepMinutes);
      initM = mins[0] ?? '00';
    }

    if (value?.fim) {
      [endH, endM] = parseTime(value.fim);
    } else {
      endH = availableHours[0] ?? '00';
      const mins = getAvailableMinutes(endH, min, max, stepMinutes);
      endM = mins[0] ?? '00';
    }

    // Se o valor inicial da hora não estiver em availableHours, ajusta para a primeira válida
    if (!availableHours.includes(initH)) {
      initH = availableHours[0] ?? '00';
    }
    const validInitMinutes = getAvailableMinutes(initH, min, max, stepMinutes);
    if (!validInitMinutes.includes(initM)) {
      initM = validInitMinutes[0] ?? '00';
    }

    if (!availableHours.includes(endH)) {
      endH = availableHours[0] ?? '00';
    }
    const validEndMinutes = getAvailableMinutes(endH, min, max, stepMinutes);
    if (!validEndMinutes.includes(endM)) {
      endM = validEndMinutes[0] ?? '00';
    }

    setTempInicioHour(initH);
    setTempInicioMinute(initM);
    setTempFimHour(endH);
    setTempFimMinute(endM);

    setIsOpen(true);
  };

  const closePanel = (returnFocus = true) => {
    setIsOpen(false);
    if (returnFocus) {
      chipButtonRef.current?.focus();
    }
  };

  const togglePanel = () => {
    if (isOpen) {
      closePanel(true);
    } else {
      openPanel();
    }
  };

  // Gerenciamento de cliques fora e tecla Escape
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleDocumentMouseDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        closePanel(true);
      }
    };

    const handleDocumentKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closePanel(true);
      }
    };

    document.addEventListener('mousedown', handleDocumentMouseDown);
    document.addEventListener('keydown', handleDocumentKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleDocumentMouseDown);
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [isOpen]);

  // Atualização das opções de minutos de início conforme a hora temporária
  const availableStartMinutes = getAvailableMinutes(tempInicioHour, min, max, stepMinutes);
  const handleStartHourChange = (newHour) => {
    setTempInicioHour(newHour);
    const newMins = getAvailableMinutes(newHour, min, max, stepMinutes);
    if (!newMins.includes(tempInicioMinute)) {
      setTempInicioMinute(newMins[0] ?? '00');
    }
  };

  // Atualização das opções de minutos de fim conforme a hora temporária
  const availableEndMinutes = getAvailableMinutes(tempFimHour, min, max, stepMinutes);
  const handleEndHourChange = (newHour) => {
    setTempFimHour(newHour);
    const newMins = getAvailableMinutes(newHour, min, max, stepMinutes);
    if (!newMins.includes(tempFimMinute)) {
      setTempFimMinute(newMins[0] ?? '00');
    }
  };

  const currentTempInicio = `${tempInicioHour}:${tempInicioMinute}`;
  const currentTempFim = `${tempFimHour}:${tempFimMinute}`;

  // Validação: fim precisa ser estritamente maior que início
  const isValid = currentTempFim > currentTempInicio;

  const handleConfirm = () => {
    if (!isValid) return;
    onChange?.({ inicio: currentTempInicio, fim: currentTempFim });
    closePanel(true);
  };

  const hasValue = Boolean(value?.inicio && value?.fim);
  const displayInicio = hasValue ? value.inicio : '00:00';
  const displayFim = hasValue ? value.fim : '00:00';

  const containerClasses = [
    'ui-time-range-picker',
    disabled ? 'ui-time-range-picker--disabled' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={containerRef} className={containerClasses}>
      <span id={labelId} className="ui-time-range-picker__label">
        {label}
      </span>

      <button
        ref={chipButtonRef}
        type="button"
        id={fieldId}
        className="ui-time-range-picker__chip"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-labelledby={`${labelId} ${displayId}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        disabled={disabled}
        onClick={togglePanel}
      >
        <span id={displayId} className="ui-time-range-picker__chip-text">
          <span className="ui-time-range-picker__chip-time">{displayInicio}</span>
          <span className="ui-time-range-picker__chip-arrow" aria-hidden="true">
            →
          </span>
          <span className="ui-time-range-picker__chip-time">{displayFim}</span>
        </span>
      </button>

      {error && (
        <p id={errorId} className="ui-time-range-picker__error" role="alert">
          {error}
        </p>
      )}

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Selecionar ${label}`}
          className="ui-time-range-picker__panel"
        >
          <div className="ui-time-range-picker__sections">
            <div className="ui-time-range-picker__section">
              <span className="ui-time-range-picker__section-header">Início</span>
              <div className="ui-time-range-picker__wheels">
                <TimeWheel
                  label="Hora de início"
                  options={availableHours}
                  value={tempInicioHour}
                  onChange={handleStartHourChange}
                  id={`${fieldId}-start-hour`}
                />
                <span className="ui-time-range-picker__colon" aria-hidden="true">
                  :
                </span>
                <TimeWheel
                  label="Minuto de início"
                  options={availableStartMinutes}
                  value={tempInicioMinute}
                  onChange={setTempInicioMinute}
                  id={`${fieldId}-start-minute`}
                />
              </div>
            </div>

            <div className="ui-time-range-picker__divider" aria-hidden="true">
              →
            </div>

            <div className="ui-time-range-picker__section">
              <span className="ui-time-range-picker__section-header">Fim</span>
              <div className="ui-time-range-picker__wheels">
                <TimeWheel
                  label="Hora de fim"
                  options={availableHours}
                  value={tempFimHour}
                  onChange={handleEndHourChange}
                  id={`${fieldId}-end-hour`}
                />
                <span className="ui-time-range-picker__colon" aria-hidden="true">
                  :
                </span>
                <TimeWheel
                  label="Minuto de fim"
                  options={availableEndMinutes}
                  value={tempFimMinute}
                  onChange={setTempFimMinute}
                  id={`${fieldId}-end-minute`}
                />
              </div>
            </div>
          </div>

          {!isValid && (
            <p className="ui-time-range-picker__validation-error" role="alert">
              O horário de término deve ser posterior ao de início.
            </p>
          )}

          <div className="ui-time-range-picker__footer">
            <Button
              variant="primary"
              disabled={!isValid}
              onClick={handleConfirm}
              className="ui-time-range-picker__confirm"
            >
              Concluir
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
