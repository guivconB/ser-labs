import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from '../Button';
import './TimeRangePicker.css';

const TIME_PICKER_OPEN_EVENT = 'serlabs:timepicker-open';
const pad2 = (n) => String(n).padStart(2, '0');

function parseTime(str, fallback = '00:00') {
  const raw = str && typeof str === 'string' && /^\d{1,2}:\d{1,2}$/.test(str) ? str : fallback;
  const [h, m] = raw.split(':').map((v) => parseInt(v, 10));
  return [pad2(h || 0), pad2(m || 0)];
}

function toMinutes(timeStr) {
  const [h, m] = parseTime(timeStr);
  return parseInt(h, 10) * 60 + parseInt(m, 10);
}

function fromMinutes(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

function generateStartSlots(minTime, maxTime, stepMinutes, alignEndToStep = true) {
  const step = Math.max(1, parseInt(stepMinutes, 10) || 5);
  const startMins = minTime ? toMinutes(minTime) : 0;
  const endLimit = maxTime ? toMinutes(maxTime) : 23 * 60 + 59;
  const slots = [];
  for (let m = startMins; m <= endLimit; m += step) {
    const hasPossibleEnd = alignEndToStep ? m + step <= endLimit : m < endLimit;
    if (hasPossibleEnd) {
      slots.push(fromMinutes(m));
    }
  }
  return slots;
}

function getEndSlots(startStr, minTime, maxTime, stepMinutes, alignEndToStep = true) {
  if (!startStr) return [];
  const step = Math.max(1, parseInt(stepMinutes, 10) || 5);
  const startMins = toMinutes(startStr);
  const endLimit = maxTime ? toMinutes(maxTime) : 23 * 60 + 59;

  const slots = [];
  if (alignEndToStep) {
    for (let m = startMins + step; m <= endLimit; m += step) {
      slots.push(fromMinutes(m));
    }
  } else {
    const base = minTime ? toMinutes(minTime) : 0;
    for (let m = base; m <= endLimit; m += step) {
      if (m > startMins) {
        slots.push(fromMinutes(m));
      }
    }
  }
  return slots;
}

function normalizeTimeList(list) {
  if (!Array.isArray(list)) return [];
  const valid = list
    .filter((t) => typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t))
    .map((t) => parseTime(t).join(':'));
  return Array.from(new Set(valid)).sort();
}

function TimeWheel({ label, options = [], value, onChange, id }) {
  const listboxRef = useRef(null);
  const selectedRef = useRef(null);
  const typeaheadBufferRef = useRef('');
  const typeaheadTimerRef = useRef(null);
  const scrollDebounceTimerRef = useRef(null);
  const programmaticTimerRef = useRef(null);
  const lastScrollTopRef = useRef(0);
  const isProgrammaticScrollRef = useRef(false);
  const isUserScrollingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (typeaheadTimerRef.current) {
        clearTimeout(typeaheadTimerRef.current);
      }
      if (scrollDebounceTimerRef.current) {
        clearTimeout(scrollDebounceTimerRef.current);
      }
      if (programmaticTimerRef.current) {
        clearTimeout(programmaticTimerRef.current);
      }
    };
  }, []);

  const selectedOptionId = value && options.includes(value) ? `${id}-opt-${value}` : undefined;

  const selectOption = useCallback(
    (nextOption) => {
      if (!nextOption) return;
      isProgrammaticScrollRef.current = true;
      onChange(nextOption);
      if (programmaticTimerRef.current) {
        clearTimeout(programmaticTimerRef.current);
      }
      programmaticTimerRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 150);
    },
    [onChange],
  );

  const calculateCenteredOption = useCallback(
    (targetScrollTop) => {
      const container = listboxRef.current;
      if (!container || options.length === 0) return null;

      const scrollTop =
        typeof targetScrollTop === 'number'
          ? targetScrollTop
          : container.scrollTop || lastScrollTopRef.current || 0;

      const containerRect = container.getBoundingClientRect?.();
      if (containerRect && containerRect.height > 0) {
        const centerY = containerRect.top + containerRect.height / 2;
        const optionElements = container.querySelectorAll('[role="option"]');
        let closest = null;
        let minDistance = Infinity;

        optionElements.forEach((el) => {
          const rect = el.getBoundingClientRect();
          const elCenter = rect.top + rect.height / 2;
          const dist = Math.abs(centerY - elCenter);
          if (dist < minDistance) {
            minDistance = dist;
            closest = el.getAttribute('data-value') || el.textContent;
          }
        });

        if (closest && options.includes(closest)) {
          return closest;
        }
      }

      // Fallback por scrollTop (36px por opção)
      const index = Math.round(scrollTop / 36);
      const clampedIndex = Math.max(0, Math.min(options.length - 1, index));
      return options[clampedIndex] ?? null;
    },
    [options],
  );

  const syncScrollSelection = useCallback(
    (targetScrollTop) => {
      if (isProgrammaticScrollRef.current) return;
      const centered = calculateCenteredOption(targetScrollTop);
      if (centered && centered !== value) {
        isUserScrollingRef.current = true;
        onChange(centered);
      }
    },
    [calculateCenteredOption, onChange, value],
  );

  const handleScroll = (event) => {
    if (isProgrammaticScrollRef.current) return;
    const currentScrollTop =
      event?.target?.scrollTop ?? listboxRef.current?.scrollTop ?? lastScrollTopRef.current ?? 0;
    lastScrollTopRef.current = currentScrollTop;

    if (scrollDebounceTimerRef.current) {
      clearTimeout(scrollDebounceTimerRef.current);
    }
    scrollDebounceTimerRef.current = setTimeout(() => {
      syncScrollSelection(currentScrollTop);
    }, 90);
  };

  useEffect(() => {
    const container = listboxRef.current;
    if (!container) return undefined;

    const handleScrollEnd = () => {
      if (scrollDebounceTimerRef.current) {
        clearTimeout(scrollDebounceTimerRef.current);
      }
      syncScrollSelection(container.scrollTop || lastScrollTopRef.current);
    };

    container.addEventListener('scrollend', handleScrollEnd);
    return () => {
      container.removeEventListener('scrollend', handleScrollEnd);
    };
  }, [syncScrollSelection]);

  const handleKeyDown = (event) => {
    if (options.length === 0) return;
    const currentIndex = options.indexOf(value);

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (currentIndex > 0) {
        selectOption(options[currentIndex - 1]);
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (currentIndex < options.length - 1) {
        selectOption(options[currentIndex + 1]);
      }
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectOption(options[0]);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectOption(options[options.length - 1]);
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      const target = Math.max(0, currentIndex - 5);
      selectOption(options[target]);
    } else if (event.key === 'PageDown') {
      event.preventDefault();
      const target = Math.min(options.length - 1, currentIndex + 5);
      selectOption(options[target]);
    } else if (/^\d$/.test(event.key)) {
      event.preventDefault();
      if (typeaheadTimerRef.current) {
        clearTimeout(typeaheadTimerRef.current);
      }
      typeaheadBufferRef.current += event.key;
      const buffer = typeaheadBufferRef.current;

      const findMatch = (str) => {
        if (!str) return null;
        if (options.includes(str)) return str;
        if (str.length === 1 && options.includes(`0${str}`)) return `0${str}`;
        const prefixMatch = options.find((opt) => opt.startsWith(str));
        if (prefixMatch) return prefixMatch;
        if (str.length === 1) {
          const zeroPrefixMatch = options.find((opt) => opt.startsWith(`0${str}`));
          if (zeroPrefixMatch) return zeroPrefixMatch;
        }
        return null;
      };

      const match = findMatch(buffer);
      if (match) {
        selectOption(match);
      } else {
        const singleMatch = findMatch(event.key);
        if (singleMatch) {
          typeaheadBufferRef.current = event.key;
          selectOption(singleMatch);
        }
      }

      typeaheadTimerRef.current = setTimeout(() => {
        typeaheadBufferRef.current = '';
      }, 700);
    }
  };

  useEffect(() => {
    if (isUserScrollingRef.current) {
      isUserScrollingRef.current = false;
      return;
    }
    if (selectedRef.current && typeof selectedRef.current.scrollIntoView === 'function') {
      isProgrammaticScrollRef.current = true;
      selectedRef.current.scrollIntoView({ block: 'nearest' });
      if (programmaticTimerRef.current) {
        clearTimeout(programmaticTimerRef.current);
      }
      programmaticTimerRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 150);
    }
  }, [value]);

  return (
    <div
      ref={listboxRef}
      role="listbox"
      aria-label={label}
      aria-activedescendant={selectedOptionId}
      tabIndex={0}
      className="ui-time-wheel"
      onKeyDown={handleKeyDown}
      onScroll={handleScroll}
    >
      <div className="ui-time-wheel__spacer" aria-hidden="true" />
      {options.map((option) => {
        const isSelected = option === value;
        return (
          <div
            key={option}
            ref={isSelected ? selectedRef : null}
            role="option"
            data-value={option}
            id={`${id}-opt-${option}`}
            aria-selected={isSelected}
            className={`ui-time-wheel__option ${isSelected ? 'ui-time-wheel__option--selected' : ''}`}
            onClick={() => selectOption(option)}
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
 * - alignEndToStep: se true, fim é início + n*step (padrão true)
 * - horarios: { inicio: ['HH:MM', ...], fim: ['HH:MM', ...] } (opcional). Quando informado,
 *   as rodas mostram só esses horários e ignoram stepMinutes/min/max. Serve para turnos
 *   com saltos (ex.: 12:40 → 13:00). O fim continua precisando ser maior que o início.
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
  alignEndToStep = true,
  horarios,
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
  const panelRef = useRef(null);
  const chipButtonRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  // Com `horarios`, usa só as listas informadas; sem ela, gera os slots por step/min/max
  const usarListaFixa = horarios != null;
  const listaInicio = usarListaFixa ? normalizeTimeList(horarios.inicio) : [];
  const listaFim = usarListaFixa ? normalizeTimeList(horarios.fim) : [];
  const finsPorInicio = usarListaFixa ? horarios.finsPorInicio : null;
  const getEndFor = (startStr) => {
    if (!startStr) return [];
    if (usarListaFixa) {
      if (finsPorInicio && Array.isArray(finsPorInicio[startStr])) {
        return normalizeTimeList(finsPorInicio[startStr]);
      }
      return listaFim.filter((fim) => fim > startStr);
    }
    return getEndSlots(startStr, min, max, stepMinutes, alignEndToStep);
  };

  // Gera slots iniciais de partida (só inícios com fim possível)
  const allStartSlots = usarListaFixa
    ? listaInicio.filter((inicio) => getEndFor(inicio).length > 0)
    : generateStartSlots(min, max, stepMinutes, alignEndToStep);

  // Valores iniciais para o rascunho
  const [tempInicioHour, setTempInicioHour] = useState('00');
  const [tempInicioMinute, setTempInicioMinute] = useState('00');
  const [tempFimHour, setTempFimHour] = useState('00');
  const [tempFimMinute, setTempFimMinute] = useState('00');

  // Verifica se há slots válidos (se nem o primeiro slot de início gera ao menos 1 fim válido)
  const firstPossibleEndSlots = allStartSlots.length > 0 ? getEndFor(allStartSlots[0]) : [];
  const hasNoAvailableSlots = allStartSlots.length === 0 || firstPossibleEndSlots.length === 0;

  // Se os valores temporários selecionados estiverem fora dos slots (ex.: max/min mudou com painel aberto),
  // deriva dinamicamente durante o render para permanecer dentro dos limites válidos.
  const currentTempInicio = `${tempInicioHour}:${tempInicioMinute}`;
  const effectiveInicio =
    !hasNoAvailableSlots && allStartSlots.includes(currentTempInicio)
      ? currentTempInicio
      : (allStartSlots[0] ?? currentTempInicio);
  const [effectiveInicioHour, effectiveInicioMinute] = parseTime(effectiveInicio);

  // Lista de slots para o início
  const startSlots = hasNoAvailableSlots ? [] : allStartSlots;
  const availableStartHours = Array.from(new Set(startSlots.map((s) => s.split(':')[0])));
  const availableStartMinutes = startSlots
    .filter((s) => s.startsWith(`${effectiveInicioHour}:`))
    .map((s) => s.split(':')[1]);

  // Lista de slots para o término baseados no início efetivo
  const currentTempFim = `${tempFimHour}:${tempFimMinute}`;
  const endSlots = hasNoAvailableSlots ? [] : getEndFor(effectiveInicio);
  const effectiveFim =
    !hasNoAvailableSlots && endSlots.includes(currentTempFim)
      ? currentTempFim
      : (endSlots[endSlots.length - 1] ?? endSlots[0] ?? currentTempFim);
  const [effectiveFimHour, effectiveFimMinute] = parseTime(effectiveFim);

  const availableEndHours = Array.from(new Set(endSlots.map((s) => s.split(':')[0])));
  const availableEndMinutes = endSlots
    .filter((s) => s.startsWith(`${effectiveFimHour}:`))
    .map((s) => s.split(':')[1]);

  const closePanel = useCallback((returnFocus = true) => {
    setIsOpen(false);
    if (returnFocus) {
      chipButtonRef.current?.focus();
    }
  }, []);

  const closePanelRef = useRef(closePanel);
  useEffect(() => {
    closePanelRef.current = closePanel;
  }, [closePanel]);

  const openPanel = () => {
    if (disabled) return;

    // Notifica outras instâncias na página para fecharem
    window.dispatchEvent(new CustomEvent(TIME_PICKER_OPEN_EVENT, { detail: { id: fieldId } }));

    setHasUserInteracted(false);

    if (hasNoAvailableSlots) {
      setTempInicioHour('');
      setTempInicioMinute('');
      setTempFimHour('');
      setTempFimMinute('');
      setIsOpen(true);
      return;
    }

    let initStr, endStr;

    if (value?.inicio && allStartSlots.includes(value.inicio)) {
      initStr = value.inicio;
    } else {
      initStr = allStartSlots[0];
    }

    const possibleEndSlots = getEndFor(initStr);

    if (value?.fim && possibleEndSlots.includes(value.fim)) {
      endStr = value.fim;
    } else {
      endStr = possibleEndSlots[0] ?? initStr;
    }

    const [initH, initM] = parseTime(initStr);
    const [endH, endM] = parseTime(endStr);

    setTempInicioHour(initH);
    setTempInicioMinute(initM);
    setTempFimHour(endH);
    setTempFimMinute(endM);

    setIsOpen(true);
  };

  const togglePanel = () => {
    if (isOpen) {
      closePanel(true);
    } else {
      openPanel();
    }
  };

  // Fecha este picker quando outro for aberto
  useEffect(() => {
    const handleOtherOpen = (event) => {
      if (event.detail?.id !== fieldId && isOpen) {
        closePanel(false);
      }
    };
    window.addEventListener(TIME_PICKER_OPEN_EVENT, handleOtherOpen);
    return () => {
      window.removeEventListener(TIME_PICKER_OPEN_EVENT, handleOtherOpen);
    };
  }, [fieldId, isOpen, closePanel]);

  // Foco inicial e gerenciamento de foco dentro do diálogo
  useEffect(() => {
    if (!isOpen) return undefined;

    // Foca na primeira roda (Hora de início) ou na mensagem quando a faixa for vazia
    const timer = setTimeout(() => {
      if (panelRef.current) {
        const firstListbox = panelRef.current.querySelector('[role="listbox"]');
        if (firstListbox) {
          firstListbox.focus();
        } else {
          const alertMsg = panelRef.current.querySelector('[role="alert"]');
          if (alertMsg) {
            alertMsg.focus();
          } else {
            const confirmBtn = panelRef.current.querySelector('button');
            confirmBtn?.focus();
          }
        }
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [isOpen]);

  // Listeners de documento (Escape e clique fora) com garantia de limpeza
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleDocumentMouseDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        closePanelRef.current?.(true);
      }
    };

    const handleDocumentKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closePanelRef.current?.(true);
      }
    };

    document.addEventListener('mousedown', handleDocumentMouseDown);
    document.addEventListener('keydown', handleDocumentKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleDocumentMouseDown);
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [isOpen]);

  // Focus trap (Tab / Shift+Tab) dentro do painel
  const handlePanelKeyDown = (event) => {
    if (event.key !== 'Tab' || !panelRef.current) return;

    const focusable = panelRef.current.querySelectorAll(
      'button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const firstEl = focusable[0];
    const lastEl = focusable[focusable.length - 1];

    if (event.shiftKey) {
      if (document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      }
    } else {
      if (document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    }
  };

  const handleStartHourChange = (newHour) => {
    setHasUserInteracted(true);
    setTempInicioHour(newHour);
    const newMins = startSlots
      .filter((s) => s.startsWith(`${newHour}:`))
      .map((s) => s.split(':')[1]);
    const nextMinute = newMins.includes(effectiveInicioMinute)
      ? effectiveInicioMinute
      : (newMins[0] ?? '00');
    setTempInicioMinute(nextMinute);

    // Ajusta o fim para manter alinhado e válido
    const newStart = `${newHour}:${nextMinute}`;
    const nextEndSlots = getEndFor(newStart);
    if (nextEndSlots.length > 0 && !nextEndSlots.includes(effectiveFim)) {
      const [newEndH, newEndM] = parseTime(nextEndSlots[0]);
      setTempFimHour(newEndH);
      setTempFimMinute(newEndM);
    }
  };

  const handleStartMinuteChange = (newMinute) => {
    setHasUserInteracted(true);
    setTempInicioMinute(newMinute);

    const newStart = `${effectiveInicioHour}:${newMinute}`;
    const nextEndSlots = getEndFor(newStart);
    if (nextEndSlots.length > 0 && !nextEndSlots.includes(effectiveFim)) {
      const [newEndH, newEndM] = parseTime(nextEndSlots[0]);
      setTempFimHour(newEndH);
      setTempFimMinute(newEndM);
    }
  };

  const handleEndHourChange = (newHour) => {
    setHasUserInteracted(true);
    setTempFimHour(newHour);
    const newMins = endSlots.filter((s) => s.startsWith(`${newHour}:`)).map((s) => s.split(':')[1]);
    if (!newMins.includes(effectiveFimMinute)) {
      setTempFimMinute(newMins[0] ?? '00');
    }
  };

  const handleEndMinuteChange = (newMinute) => {
    setHasUserInteracted(true);
    setTempFimMinute(newMinute);
  };

  // Validação: fim precisa ser estritamente maior que início e pertencer aos slots válidos atuais
  const isStartValid = allStartSlots.includes(effectiveInicio);
  const isEndValid = endSlots.includes(effectiveFim);
  const isValid =
    !hasNoAvailableSlots && isStartValid && isEndValid && effectiveFim > effectiveInicio;

  const handleConfirm = () => {
    if (!isValid) return;
    onChange?.({ inicio: effectiveInicio, fim: effectiveFim });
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
        {hasValue ? (
          <span id={displayId} className="ui-time-range-picker__chip-text">
            <span className="ui-time-range-picker__chip-time">{displayInicio}</span>
            <span className="ui-time-range-picker__chip-arrow" aria-hidden="true">
              →
            </span>
            <span className="ui-time-range-picker__chip-time">{displayFim}</span>
          </span>
        ) : (
          <span id={displayId} className="ui-time-range-picker__chip-text">
            <span className="ui-time-range-picker__chip-placeholder">Escolher horário</span>
            <span className="sr-only"> (não definido)</span>
          </span>
        )}
      </button>

      {error && (
        <p id={errorId} className="ui-time-range-picker__error" role="alert">
          {error}
        </p>
      )}

      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Selecionar ${label}`}
          className="ui-time-range-picker__panel"
          onKeyDown={handlePanelKeyDown}
        >
          {hasNoAvailableSlots ? (
            <p tabIndex={-1} className="ui-time-range-picker__validation-error" role="alert">
              Nenhum horário disponível nessa faixa
            </p>
          ) : (
            <div className="ui-time-range-picker__sections">
              <div className="ui-time-range-picker__section">
                <span className="ui-time-range-picker__section-header">Início</span>
                <div className="ui-time-range-picker__wheels">
                  <TimeWheel
                    label="Hora de início"
                    options={availableStartHours}
                    value={effectiveInicioHour}
                    onChange={handleStartHourChange}
                    id={`${fieldId}-start-hour`}
                  />
                  <span className="ui-time-range-picker__colon" aria-hidden="true">
                    :
                  </span>
                  <TimeWheel
                    label="Minuto de início"
                    options={availableStartMinutes}
                    value={effectiveInicioMinute}
                    onChange={handleStartMinuteChange}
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
                    options={availableEndHours}
                    value={effectiveFimHour}
                    onChange={handleEndHourChange}
                    id={`${fieldId}-end-hour`}
                  />
                  <span className="ui-time-range-picker__colon" aria-hidden="true">
                    :
                  </span>
                  <TimeWheel
                    label="Minuto de fim"
                    options={availableEndMinutes}
                    value={effectiveFimMinute}
                    onChange={handleEndMinuteChange}
                    id={`${fieldId}-end-minute`}
                  />
                </div>
              </div>
            </div>
          )}

          {!isValid && !hasNoAvailableSlots && hasUserInteracted && (
            <p className="ui-time-range-picker__validation-error" role="alert">
              {effectiveFim <= effectiveInicio
                ? 'O horário de término deve ser posterior ao de início.'
                : 'O horário selecionado está fora da faixa permitida.'}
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
