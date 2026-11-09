import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './Calendar.css';
import {
  addDays,
  addMonths,
  clampDayToMonth,
  formatDayAriaLabel,
  formatLocalDate,
  formatMonthYear,
  getCalendarGrid,
  getMonthFromISO,
  parseISODate,
  parseMonthYear,
} from './calendarUtils.js';

const WEEKDAYS = [
  { initial: 'D', full: 'Domingo' },
  { initial: 'S', full: 'Segunda-feira' },
  { initial: 'T', full: 'Terça-feira' },
  { initial: 'Q', full: 'Quarta-feira' },
  { initial: 'Q', full: 'Quinta-feira' },
  { initial: 'S', full: 'Sexta-feira' },
  { initial: 'S', full: 'Sábado' },
];

/**
 * Componente de Calendário Mensal genérico e acessível (WAI-ARIA grid).
 *
 * @param {Object} props
 * @param {'single' | 'multiple'} [props.mode='single'] - Modo de seleção
 * @param {string | string[] | null} [props.value] - Data(s) selecionada(s) no formato 'YYYY-MM-DD'
 * @param {(novoValor: string | string[] | null) => void} [props.onChange] - Callback de seleção
 * @param {number} [props.maxSelected=10] - Limite de datas no modo multiple
 * @param {string} [props.month] - Mês controlado ('YYYY-MM')
 * @param {string} [props.defaultMonth] - Mês inicial não-controlado ('YYYY-MM')
 * @param {(novoMes: string) => void} [props.onMonthChange] - Notifica troca de mês ('YYYY-MM')
 * @param {(iso: string) => boolean} [props.isDayDisabled] - Avalia se o dia deve ficar desabilitado
 * @param {(iso: string) => import('react').ReactNode} [props.renderDay] - Conteúdo customizado no dia
 * @param {string} [props.ariaLabel='Escolha a data'] - Rótulo acessível da grade
 * @param {string} [props.className=''] - Classes adicionais
 */
export function Calendar({
  mode = 'single',
  value,
  onChange,
  maxSelected = 10,
  month,
  defaultMonth,
  onMonthChange,
  isDayDisabled,
  renderDay,
  ariaLabel = 'Escolha a data',
  className = '',
}) {
  const titleId = useId();
  const dayRefs = useRef({});
  const shouldFocusRef = useRef(false);

  // Calcula o mês inicial padrão de forma segura (sem toISOString)
  const initialMonth = useMemo(() => {
    if (defaultMonth) return defaultMonth;
    if (mode === 'single' && typeof value === 'string' && value.length >= 7) {
      return getMonthFromISO(value);
    }
    if (mode === 'multiple' && Array.isArray(value) && value.length > 0) {
      return getMonthFromISO(value[0]);
    }
    return formatLocalDate(new Date()).slice(0, 7);
  }, [defaultMonth, mode, value]);

  const [internalMonth, setInternalMonth] = useState(initialMonth);
  const activeMonth = month || internalMonth;

  // Decompõe ano e mês ativos
  const parsedActive = useMemo(() => {
    return parseMonthYear(activeMonth) || parseMonthYear(initialMonth) || { year: 2026, month: 11 };
  }, [activeMonth, initialMonth]);

  // Grade de semanas do mês atual com preenchimento nas bordas
  const weeks = useMemo(() => {
    return getCalendarGrid(parsedActive.year, parsedActive.month);
  }, [parsedActive.year, parsedActive.month]);

  // Lista plana de dias do mês atual
  const currentMonthDays = useMemo(() => {
    return weeks.flat().filter((d) => d.isCurrentMonth);
  }, [weeks]);

  // Estado do dia com roving tabindex
  const [focusedIso, setFocusedIso] = useState(() => {
    if (mode === 'single' && typeof value === 'string' && value.startsWith(activeMonth)) {
      return value;
    }
    if (mode === 'multiple' && Array.isArray(value)) {
      const match = value.find((v) => v.startsWith(activeMonth));
      if (match) return match;
    }
    const today = formatLocalDate(new Date());
    if (today.startsWith(activeMonth)) return today;
    return `${activeMonth}-01`;
  });

  // Garante que o roving tabindex aponte sempre para um dia válido no mês atual
  const effectiveFocusedIso = useMemo(() => {
    if (currentMonthDays.some((d) => d.iso === focusedIso)) {
      return focusedIso;
    }
    if (
      mode === 'single' &&
      typeof value === 'string' &&
      currentMonthDays.some((d) => d.iso === value)
    ) {
      return value;
    }
    if (mode === 'multiple' && Array.isArray(value)) {
      const match = value.find((v) => currentMonthDays.some((d) => d.iso === v));
      if (match) return match;
    }
    const today = formatLocalDate(new Date());
    if (currentMonthDays.some((d) => d.iso === today)) {
      return today;
    }
    return currentMonthDays[0]?.iso || `${activeMonth}-01`;
  }, [currentMonthDays, focusedIso, mode, value, activeMonth]);

  // Gerencia o foco do DOM quando navegado pelo teclado
  useEffect(() => {
    if (shouldFocusRef.current && dayRefs.current[effectiveFocusedIso]) {
      dayRefs.current[effectiveFocusedIso].focus();
      shouldFocusRef.current = false;
    }
  }, [effectiveFocusedIso, activeMonth]);

  const changeMonth = (newMonth) => {
    if (!month) {
      setInternalMonth(newMonth);
    }
    onMonthChange?.(newMonth);
  };

  const handlePrevMonth = () => {
    const prev = addMonths(activeMonth, -1);
    const parsedPrev = parseMonthYear(prev);
    const curDay = parseISODate(effectiveFocusedIso)?.day || 1;
    const clamped = clampDayToMonth(parsedPrev.year, parsedPrev.month, curDay);
    changeMonth(prev);
    setFocusedIso(clamped);
  };

  const handleNextMonth = () => {
    const next = addMonths(activeMonth, 1);
    const parsedNext = parseMonthYear(next);
    const curDay = parseISODate(effectiveFocusedIso)?.day || 1;
    const clamped = clampDayToMonth(parsedNext.year, parsedNext.month, curDay);
    changeMonth(next);
    setFocusedIso(clamped);
  };

  const handleSelectDay = (iso) => {
    if (!iso) return;
    const isoMonth = getMonthFromISO(iso);
    if (isoMonth !== activeMonth) return;
    if (isDayDisabled?.(iso)) return;

    if (mode === 'single') {
      onChange?.(iso);
    } else if (mode === 'multiple') {
      const list = Array.isArray(value) ? value : [];
      if (list.includes(iso)) {
        onChange?.(list.filter((d) => d !== iso));
      } else if (list.length < maxSelected) {
        onChange?.([...list, iso]);
      }
    }
  };

  const handleKeyDown = (event, day) => {
    const key = event.key;

    if (key === 'ArrowRight') {
      event.preventDefault();
      const next = addDays(day.iso, 1);
      const nextMonth = getMonthFromISO(next);
      if (nextMonth !== activeMonth) {
        changeMonth(nextMonth);
      }
      setFocusedIso(next);
      shouldFocusRef.current = true;
    } else if (key === 'ArrowLeft') {
      event.preventDefault();
      const prev = addDays(day.iso, -1);
      const prevMonth = getMonthFromISO(prev);
      if (prevMonth !== activeMonth) {
        changeMonth(prevMonth);
      }
      setFocusedIso(prev);
      shouldFocusRef.current = true;
    } else if (key === 'ArrowDown') {
      event.preventDefault();
      const next = addDays(day.iso, 7);
      const nextMonth = getMonthFromISO(next);
      if (nextMonth !== activeMonth) {
        changeMonth(nextMonth);
      }
      setFocusedIso(next);
      shouldFocusRef.current = true;
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      const prev = addDays(day.iso, -7);
      const prevMonth = getMonthFromISO(prev);
      if (prevMonth !== activeMonth) {
        changeMonth(prevMonth);
      }
      setFocusedIso(prev);
      shouldFocusRef.current = true;
    } else if (key === 'PageDown') {
      event.preventDefault();
      const nextMonth = addMonths(activeMonth, 1);
      const parsedNext = parseMonthYear(nextMonth);
      const curDay = parseISODate(day.iso)?.day || 1;
      const clamped = clampDayToMonth(parsedNext.year, parsedNext.month, curDay);
      changeMonth(nextMonth);
      setFocusedIso(clamped);
      shouldFocusRef.current = true;
    } else if (key === 'PageUp') {
      event.preventDefault();
      const prevMonth = addMonths(activeMonth, -1);
      const parsedPrev = parseMonthYear(prevMonth);
      const curDay = parseISODate(day.iso)?.day || 1;
      const clamped = clampDayToMonth(parsedPrev.year, parsedPrev.month, curDay);
      changeMonth(prevMonth);
      setFocusedIso(clamped);
      shouldFocusRef.current = true;
    } else if (key === 'Home') {
      event.preventDefault();
      // Move para o início da semana atual
      const currentWeek = weeks.find((w) => w.some((d) => d.iso === day.iso));
      if (currentWeek) {
        const curMonthInWeek = currentWeek.filter((d) => d.isCurrentMonth);
        const target = curMonthInWeek[0] || currentWeek[0];
        setFocusedIso(target.iso);
        shouldFocusRef.current = true;
      }
    } else if (key === 'End') {
      event.preventDefault();
      // Move para o fim da semana atual
      const currentWeek = weeks.find((w) => w.some((d) => d.iso === day.iso));
      if (currentWeek) {
        const curMonthInWeek = currentWeek.filter((d) => d.isCurrentMonth);
        const target = curMonthInWeek[curMonthInWeek.length - 1] || currentWeek[6];
        setFocusedIso(target.iso);
        shouldFocusRef.current = true;
      }
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      handleSelectDay(day.iso);
    }
  };

  const monthTitle = formatMonthYear(parsedActive.year, parsedActive.month);
  const todayIso = formatLocalDate(new Date());

  return (
    <div className={`ui-calendar ${className}`.trim()}>
      <div className="ui-calendar__header">
        <h2 className="ui-calendar__month-title" id={titleId}>
          {monthTitle}
        </h2>
        <div className="ui-calendar__nav">
          <button
            type="button"
            className="ui-calendar__nav-btn"
            aria-label="Mês anterior"
            onClick={handlePrevMonth}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <button
            type="button"
            className="ui-calendar__nav-btn"
            aria-label="Próximo mês"
            onClick={handleNextMonth}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </div>

      <div role="grid" aria-label={ariaLabel} className="ui-calendar__grid">
        <div role="row" className="ui-calendar__weekdays">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd.full}
              role="columnheader"
              aria-label={wd.full}
              className="ui-calendar__weekday"
            >
              <abbr title={wd.full} aria-hidden="true">
                {wd.initial}
              </abbr>
            </div>
          ))}
        </div>

        <div className="ui-calendar__body">
          {weeks.map((week, weekIndex) => (
            <div key={weekIndex} role="row" className="ui-calendar__row">
              {week.map((day) => {
                const isCurrent = day.isCurrentMonth;
                const isSelected =
                  isCurrent &&
                  (mode === 'single'
                    ? value === day.iso
                    : Array.isArray(value) && value.includes(day.iso));
                const isDisabled = isCurrent && Boolean(isDayDisabled?.(day.iso));
                const isRovingTarget = isCurrent && day.iso === effectiveFocusedIso;
                const isToday = isCurrent && day.iso === todayIso;
                const fullAriaLabel = formatDayAriaLabel(day.iso);

                const modifierClasses = [
                  !isCurrent ? 'ui-calendar__day--other-month' : '',
                  isSelected ? 'ui-calendar__day--selected' : '',
                  isDisabled ? 'ui-calendar__day--disabled' : '',
                  isToday ? 'ui-calendar__day--today' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={day.iso}
                    type="button"
                    ref={(el) => {
                      if (el) dayRefs.current[day.iso] = el;
                      else delete dayRefs.current[day.iso];
                    }}
                    role="gridcell"
                    className={`ui-calendar__day ${modifierClasses}`.trim()}
                    aria-label={fullAriaLabel}
                    aria-selected={isCurrent ? Boolean(isSelected) : false}
                    aria-disabled={isDisabled || !isCurrent ? true : undefined}
                    aria-current={isToday ? 'date' : undefined}
                    tabIndex={isRovingTarget ? 0 : -1}
                    data-iso={day.iso}
                    onClick={() => {
                      if (isCurrent && !isDisabled) {
                        setFocusedIso(day.iso);
                        handleSelectDay(day.iso);
                      }
                    }}
                    onKeyDown={(e) => isCurrent && handleKeyDown(e, day)}
                  >
                    <span className="ui-calendar__day-number">{day.dayNumber}</span>
                    {renderDay && isCurrent && (
                      <div className="ui-calendar__day-custom">{renderDay(day.iso)}</div>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
