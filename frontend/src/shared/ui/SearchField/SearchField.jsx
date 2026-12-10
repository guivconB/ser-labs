import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { Icon } from '@/shared/ui/Icon';
import { IconButton } from '@/shared/ui/IconButton';
import './SearchField.css';

/**
 * Campo de busca acessível com opção expansível (lupa → campo de texto) e botão limpar.
 */
export function SearchField({
  value,
  defaultValue = '',
  onChange,
  onClear,
  onSubmit,
  id,
  label = 'Buscar',
  placeholder = 'Buscar…',
  expandable = false,
  defaultExpanded = false,
  clearable = true,
  disabled = false,
  inputRef,
  className,
  ...props
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const localInputRef = useRef(null);
  const triggerRef = useRef(null);
  const shouldFocusInputRef = useRef(false);
  const shouldFocusTriggerRef = useRef(false);

  const [internalValue, setInternalValue] = useState(defaultValue);
  const [expanded, setExpanded] = useState(
    () => !expandable || defaultExpanded || Boolean(value || defaultValue),
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;
  const isExpanded = !expandable || expanded;

  useImperativeHandle(inputRef, () => localInputRef.current, [isExpanded]);

  useEffect(() => {
    if (isExpanded && shouldFocusInputRef.current) {
      shouldFocusInputRef.current = false;
      localInputRef.current?.focus();
    } else if (!isExpanded && shouldFocusTriggerRef.current) {
      shouldFocusTriggerRef.current = false;
      triggerRef.current?.focus();
    }
  }, [isExpanded]);

  const updateValue = (nextValue, event) => {
    if (!isControlled) {
      setInternalValue(nextValue);
    }
    onChange?.(nextValue, event);
  };

  const handleExpand = () => {
    shouldFocusInputRef.current = true;
    setExpanded(true);
  };

  const handleCollapse = () => {
    if (!expandable) return;
    shouldFocusTriggerRef.current = true;
    setExpanded(false);
  };

  const handleClear = (event) => {
    updateValue('', event);
    onClear?.();
    localInputRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      if (currentValue) {
        event.preventDefault();
        handleClear(event);
      } else if (expandable) {
        event.preventDefault();
        handleCollapse();
      }
      return;
    }

    if (event.key === 'Enter' && onSubmit) {
      event.preventDefault();
      onSubmit(currentValue);
    }
  };

  const classes = [
    'ui-search-field',
    expandable ? 'ui-search-field--expandable' : '',
    isExpanded ? 'ui-search-field--expanded' : 'ui-search-field--collapsed',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (!isExpanded) {
    return (
      <div className={classes}>
        <IconButton
          ref={triggerRef}
          icon="search"
          aria-label={label}
          aria-expanded="false"
          disabled={disabled}
          onClick={handleExpand}
          title={label}
        />
      </div>
    );
  }

  return (
    <div className={classes}>
      <label htmlFor={fieldId} className="sr-only">
        {label}
      </label>
      <span className="ui-search-field__icon" aria-hidden="true">
        <Icon name="search" size={16} />
      </span>
      <input
        {...props}
        ref={localInputRef}
        id={fieldId}
        type="search"
        className="ui-search-field__input"
        value={currentValue}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => updateValue(event.target.value, event)}
        onKeyDown={handleKeyDown}
      />
      {clearable && currentValue && !disabled && (
        <IconButton
          icon="close"
          size="sm"
          variant="ghost"
          className="ui-search-field__clear"
          aria-label="Limpar busca"
          onClick={handleClear}
        />
      )}
      {expandable && !currentValue && !disabled && (
        <IconButton
          icon="close"
          size="sm"
          variant="ghost"
          className="ui-search-field__clear"
          aria-label="Fechar busca"
          onClick={handleCollapse}
        />
      )}
    </div>
  );
}
