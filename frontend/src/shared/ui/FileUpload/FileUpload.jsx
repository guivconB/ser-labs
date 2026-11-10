import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '../Button';
import './FileUpload.css';

const DEFAULT_ACCEPT = ['image/jpeg', 'image/png', 'application/pdf'];
const DEFAULT_MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || isNaN(bytes) || bytes <= 0) return '0 B';
  if (bytes >= 1024 * 1024 * 1024) {
    const gb = bytes / (1024 * 1024 * 1024);
    const formatted = (gb % 1 === 0 ? gb.toString() : gb.toFixed(1)).replace('.', ',');
    return `${formatted} GB`;
  }
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    const formatted = (mb % 1 === 0 ? mb.toString() : mb.toFixed(1)).replace('.', ',');
    return `${formatted} MB`;
  }
  if (bytes >= 1024) {
    const kb = bytes / 1024;
    const formatted = (kb % 1 === 0 ? kb.toString() : kb.toFixed(1)).replace('.', ',');
    return `${formatted} KB`;
  }
  return `${bytes} B`;
}

function formatAcceptTypes(acceptList) {
  if (!acceptList || acceptList.length === 0) return '';
  const mimeToLabel = {
    'image/jpeg': 'JPG',
    'image/jpg': 'JPG',
    'image/png': 'PNG',
    'application/pdf': 'PDF',
    'image/webp': 'WEBP',
    'image/gif': 'GIF',
    'text/plain': 'TXT',
  };

  const labels = acceptList.map((type) => {
    const trimmed = type.trim();
    if (mimeToLabel[trimmed]) return mimeToLabel[trimmed];
    if (trimmed.startsWith('.')) return trimmed.slice(1).toUpperCase();
    return trimmed.replace(/^(application|image|text)\//, '').toUpperCase();
  });

  const unique = [...new Set(labels)];
  if (unique.length === 0) return '';
  if (unique.length === 1) return unique[0];
  return `${unique.slice(0, -1).join(', ')} ou ${unique[unique.length - 1]}`;
}

function isFileTypeAccepted(file, acceptList) {
  if (!acceptList || acceptList.length === 0) return true;
  const fileName = (file.name || '').toLowerCase();
  const fileType = (file.type || '').toLowerCase();

  return acceptList.some((item) => {
    const pattern = item.trim().toLowerCase();
    if (!pattern) return false;
    if (pattern.startsWith('.')) {
      return fileName.endsWith(pattern);
    }
    if (pattern.endsWith('/*')) {
      const baseType = pattern.slice(0, -2);
      return fileType.startsWith(baseType + '/');
    }
    if (pattern === 'image/jpeg' && fileType === 'image/jpg') return true;
    if (pattern === 'image/jpg' && fileType === 'image/jpeg') return true;

    return fileType === pattern;
  });
}

/**
 * Componente reutilizável de upload de arquivo com suporte a arrastar e soltar (drag and drop),
 * validações de tipo e tamanho, pré-visualização de imagem/PDF e acessibilidade completa.
 */
export function FileUpload({
  label,
  accept = DEFAULT_ACCEPT,
  maxSizeBytes = DEFAULT_MAX_SIZE_BYTES,
  value,
  onChange,
  error,
  hint,
  required = false,
  disabled = false,
  id,
  className = '',
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  const inputId = `${fieldId}-input`;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;

  const fileInputRef = useRef(null);
  const chooseButtonRef = useRef(null);
  const dragCounterRef = useRef(0);
  const shouldFocusChooseBtnRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [internalError, setInternalError] = useState(null);
  const [uncontrolledFile, setUncontrolledFile] = useState(null);

  const isControlled = value !== undefined;
  const currentFile = isControlled ? value : uncontrolledFile;

  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    if (internalError) {
      setInternalError(null);
    }
  }

  useEffect(() => {
    if (!currentFile && shouldFocusChooseBtnRef.current) {
      shouldFocusChooseBtnRef.current = false;
      chooseButtonRef.current?.focus();
    }
  }, [currentFile]);

  const previewUrl = useMemo(() => {
    if (currentFile instanceof File) {
      try {
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          return URL.createObjectURL(currentFile);
        }
      } catch {
        return null;
      }
    }
    return null;
  }, [currentFile]);

  useEffect(() => {
    return () => {
      if (previewUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch {
          // ignore
        }
      }
    };
  }, [previewUrl]);

  const displayError = error || internalError;
  const describedBy =
    [displayError ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

  const handleFiles = (files) => {
    if (!files || files.length === 0 || disabled) return;

    const fileArray = Array.from(files);
    const validFile = fileArray.find(
      (file) => isFileTypeAccepted(file, accept) && file.size <= maxSizeBytes,
    );

    const fileToValidate = validFile || fileArray[0];

    if (!isFileTypeAccepted(fileToValidate, accept)) {
      setInternalError(`Tipo de arquivo não aceito. Envie ${formatAcceptTypes(accept)}.`);
      return;
    }

    if (fileToValidate.size > maxSizeBytes) {
      setInternalError(`O arquivo passa de ${formatFileSize(maxSizeBytes)}.`);
      return;
    }

    setInternalError(null);
    setUncontrolledFile(fileToValidate);
    onChange?.(fileToValidate);
  };

  const handleInputChange = (event) => {
    if (disabled) return;
    const files = event.target.files;
    if (files && files.length > 0) {
      handleFiles(files);
    }
    event.target.value = '';
  };

  const handleDragEnter = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    dragCounterRef.current += 1;
    if (event.dataTransfer?.items && event.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    if (disabled) return;

    const droppedFiles = event.dataTransfer?.files;
    if (droppedFiles && droppedFiles.length > 0) {
      handleFiles(droppedFiles);
    }
  };

  const handleDropzoneClick = (event) => {
    if (disabled) return;
    if (event.target.closest('button')) return;
    fileInputRef.current?.click();
  };

  const handleChooseButtonClick = (event) => {
    event.stopPropagation();
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const handleRemove = () => {
    setInternalError(null);
    shouldFocusChooseBtnRef.current = true;
    setUncontrolledFile(null);
    onChange?.(null);
  };

  const handleView = () => {
    if (previewUrl && typeof window !== 'undefined') {
      window.open(previewUrl, '_blank');
    }
  };

  const isImage = Boolean(
    currentFile instanceof File && currentFile.type && currentFile.type.startsWith('image/'),
  );

  const acceptString = Array.isArray(accept) ? accept.join(',') : accept;

  return (
    <div className={['ui-file-upload', className].filter(Boolean).join(' ')}>
      <div className="ui-file-upload__header">
        <label htmlFor={inputId} className="ui-file-upload__label">
          {label}
          {required && (
            <span className="ui-file-upload__required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
        {hint && (
          <p id={hintId} className="ui-file-upload__hint">
            {hint}
          </p>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        id={inputId}
        className="sr-only"
        accept={acceptString}
        disabled={disabled}
        required={required}
        tabIndex={-1}
        aria-invalid={displayError ? 'true' : undefined}
        aria-describedby={describedBy}
        onChange={handleInputChange}
      />

      {currentFile instanceof File ? (
        <div className="ui-file-upload__card">
          <div className="ui-file-upload__preview">
            {isImage && previewUrl ? (
              <img src={previewUrl} alt={currentFile.name} className="ui-file-upload__thumbnail" />
            ) : (
              <div
                className="ui-file-upload__doc-icon"
                data-testid="file-icon-doc"
                aria-hidden="true"
              >
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <line x1="10" y1="9" x2="8" y2="9" />
                </svg>
              </div>
            )}
          </div>

          <div className="ui-file-upload__info">
            <span className="ui-file-upload__filename" title={currentFile.name}>
              {currentFile.name}
            </span>
            <span className="ui-file-upload__filesize">{formatFileSize(currentFile.size)}</span>
          </div>

          <div className="ui-file-upload__actions">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleView}
              disabled={disabled}
            >
              Ver
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={handleRemove}
              disabled={disabled}
            >
              Remover
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={[
            'ui-file-upload__dropzone',
            isDragging && 'ui-file-upload__dropzone--dragging',
            displayError && 'ui-file-upload__dropzone--error',
            disabled && 'ui-file-upload__dropzone--disabled',
          ]
            .filter(Boolean)
            .join(' ')}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={handleDropzoneClick}
        >
          <svg
            className="ui-file-upload__icon"
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>

          <div className="ui-file-upload__prompt">
            <span>Arraste o arquivo aqui ou</span>
            <Button
              ref={chooseButtonRef}
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={handleChooseButtonClick}
              aria-describedby={describedBy}
              aria-invalid={displayError ? 'true' : undefined}
            >
              Escolher arquivo
            </Button>
          </div>
        </div>
      )}

      {displayError && (
        <p id={errorId} className="ui-file-upload__error" role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
}
