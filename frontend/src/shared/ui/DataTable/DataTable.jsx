import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';
import { EmptyState, LoadingState } from '@/shared/ui/State';
import './DataTable.css';

const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, [role="button"], [role="link"], [contenteditable="true"]';

function compareValues(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;

  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }

  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }

  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
}

function getRowId(row, rowKey, index) {
  if (typeof rowKey === 'function') return rowKey(row, index);
  if (rowKey && row && row[rowKey] !== undefined && row[rowKey] !== null) {
    return row[rowKey];
  }
  return index;
}

/**
 * Tabela de dados acessível e reutilizável.
 * Suporta ordenação (local ou controlada), linhas clicáveis por teclado, estado vazio,
 * carregamento e paginação opcional (local ou controlada para uso com API).
 */
export function DataTable({
  columns = [],
  data = [],
  rowKey = 'id',
  caption,
  showCaption = false,
  ariaLabel,
  sort,
  defaultSort = null,
  onSortChange,
  onRowClick,
  loading = false,
  loadingLabel = 'Carregando registros…',
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription,
  emptyAction,
  pagination = false,
  className,
}) {
  const [internalSort, setInternalSort] = useState(defaultSort);
  const [internalPage, setInternalPage] = useState(1);
  const wrapperRef = useRef(null);
  const prevButtonRef = useRef(null);
  const nextButtonRef = useRef(null);
  const pendingFocusRef = useRef(null); // 'prev' | 'next' | 'wrapper' | null

  const isSortControlled = sort !== undefined;
  const activeSort = isSortControlled ? sort : internalSort;

  const paginationConfig = useMemo(() => {
    if (pagination && typeof pagination === 'object') {
      return {
        pageSize: pagination.pageSize ?? 10,
        page: pagination.page,
        totalItems: pagination.totalItems,
        onPageChange: pagination.onPageChange,
      };
    }
    if (pagination === true) {
      return { pageSize: 10 };
    }
    return null;
  }, [pagination]);

  const isPaginationControlled = Boolean(
    paginationConfig &&
    paginationConfig.page !== undefined &&
    typeof paginationConfig.onPageChange === 'function',
  );

  const sortedData = useMemo(() => {
    if (!Array.isArray(data)) return [];
    if (!activeSort?.key || isSortControlled) return data;

    const column = columns.find((col) => col.key === activeSort.key);
    if (!column) return data;

    const factor = activeSort.direction === 'desc' ? -1 : 1;
    return [...data].sort((rowA, rowB) => {
      const valueA = column.sortValue ? column.sortValue(rowA) : rowA?.[column.key];
      const valueB = column.sortValue ? column.sortValue(rowB) : rowB?.[column.key];
      return compareValues(valueA, valueB) * factor;
    });
  }, [data, activeSort, columns, isSortControlled]);

  const totalItems =
    paginationConfig?.totalItems !== undefined ? paginationConfig.totalItems : sortedData.length;
  const pageSize = paginationConfig?.pageSize ?? Math.max(sortedData.length, 1);
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const rawPage = isPaginationControlled ? paginationConfig.page : internalPage;
  const currentPage = Math.min(Math.max(1, rawPage), totalPages);

  const visibleRows = useMemo(() => {
    if (!paginationConfig || isPaginationControlled) {
      return sortedData;
    }
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [paginationConfig, isPaginationControlled, sortedData, currentPage, pageSize]);

  // Move o foco após o commit do React quando o botão clicado passa a ficar disabled
  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;

    if (target === 'prev' && prevButtonRef.current && !prevButtonRef.current.disabled) {
      prevButtonRef.current.focus();
    } else if (target === 'next' && nextButtonRef.current && !nextButtonRef.current.disabled) {
      nextButtonRef.current.focus();
    } else {
      wrapperRef.current?.focus();
    }
  }, [currentPage, totalPages]);

  const handleSort = (columnKey) => {
    const nextDirection =
      activeSort?.key === columnKey && activeSort.direction === 'asc' ? 'desc' : 'asc';
    const nextSort = { key: columnKey, direction: nextDirection };

    if (!isSortControlled) {
      setInternalSort(nextSort);
    }
    if (!isPaginationControlled) {
      setInternalPage(1);
    }
    onSortChange?.(nextSort);
  };

  const handlePageChange = (nextPage) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    if (clamped === currentPage) return;

    const willDisablePrev = clamped <= 1;
    const willDisableNext = clamped >= totalPages;

    if (willDisablePrev && document.activeElement === prevButtonRef.current) {
      pendingFocusRef.current = willDisableNext ? 'wrapper' : 'next';
    } else if (willDisableNext && document.activeElement === nextButtonRef.current) {
      pendingFocusRef.current = willDisablePrev ? 'wrapper' : 'prev';
    }

    if (isPaginationControlled) {
      paginationConfig.onPageChange(clamped);
    } else {
      setInternalPage(clamped);
    }
  };

  const handleRowKeyDown = (event, row) => {
    if (!onRowClick) return;
    if (event.target !== event.currentTarget && event.target.closest?.(INTERACTIVE_SELECTOR)) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick(row, event);
    }
  };

  const handleRowClick = (event, row) => {
    if (!onRowClick) return;
    if (event.target !== event.currentTarget && event.target.closest?.(INTERACTIVE_SELECTOR)) {
      return;
    }
    onRowClick(row, event);
  };

  if (loading) {
    return <LoadingState label={loadingLabel} count={4} />;
  }

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <EmptyState title={emptyTitle} action={emptyAction}>
        {emptyDescription}
      </EmptyState>
    );
  }

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);
  const regionLabel = ariaLabel || caption || 'Tabela de dados';

  return (
    <div className={['ui-data-table', className].filter(Boolean).join(' ')}>
      <div
        ref={wrapperRef}
        className="ui-data-table__wrapper"
        role="region"
        aria-label={regionLabel}
        tabIndex={0}
      >
        <table className="ui-data-table__table">
          {caption && (
            <caption className={showCaption ? 'ui-data-table__caption' : 'sr-only'}>
              {caption}
            </caption>
          )}
          <thead>
            <tr>
              {columns.map((column) => {
                const isSorted = activeSort?.key === column.key;
                const ariaSort = column.sortable
                  ? isSorted
                    ? activeSort.direction === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                  : undefined;

                const thClasses = [
                  'ui-data-table__th',
                  column.align ? `ui-data-table__cell--${column.align}` : '',
                  column.headerClassName,
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={ariaSort}
                    style={column.width ? { width: column.width } : undefined}
                    className={thClasses}
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        className={[
                          'ui-data-table__sort-btn',
                          isSorted ? 'ui-data-table__sort-btn--active' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => handleSort(column.key)}
                      >
                        <span>{column.header}</span>
                        <span className="ui-data-table__sort-icon" aria-hidden="true">
                          <Icon
                            name={
                              isSorted && activeSort.direction === 'desc'
                                ? 'arrow-down'
                                : 'arrow-up'
                            }
                            size={14}
                          />
                        </span>
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, index) => {
              const key = getRowId(row, rowKey, index);
              const clickable = Boolean(onRowClick);

              return (
                <tr
                  key={key}
                  className={
                    clickable
                      ? 'ui-data-table__row ui-data-table__row--clickable'
                      : 'ui-data-table__row'
                  }
                  tabIndex={clickable ? 0 : undefined}
                  onClick={clickable ? (event) => handleRowClick(event, row) : undefined}
                  onKeyDown={clickable ? (event) => handleRowKeyDown(event, row) : undefined}
                >
                  {columns.map((column) => {
                    const tdClasses = [
                      'ui-data-table__td',
                      column.align ? `ui-data-table__cell--${column.align}` : '',
                      column.className,
                    ]
                      .filter(Boolean)
                      .join(' ');

                    const cellValue = column.render
                      ? column.render(row, index)
                      : (row?.[column.key] ?? '—');

                    return (
                      <td key={column.key} className={tdClasses}>
                        {cellValue}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {paginationConfig && totalPages > 1 && (
        <nav className="ui-data-table__pagination" aria-label="Paginação da tabela">
          <span className="ui-data-table__pagination-info" aria-live="polite">
            Mostrando {startItem}–{endItem} de {totalItems}
          </span>
          <div className="ui-data-table__pagination-controls">
            <Button
              ref={prevButtonRef}
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => handlePageChange(currentPage - 1)}
            >
              Anterior
            </Button>
            <span className="ui-data-table__page-status">
              Página {currentPage} de {totalPages}
            </span>
            <Button
              ref={nextButtonRef}
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => handlePageChange(currentPage + 1)}
            >
              Próxima
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
