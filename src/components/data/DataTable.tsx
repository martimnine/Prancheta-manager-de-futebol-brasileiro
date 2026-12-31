import React, { useMemo } from 'react';
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from '../game/PranchetaIcons';
import type { SortDirection, SortValue, TableSortState } from '../../hooks/useTableSorting';
import type { TableDensityMode } from '../../hooks/useTablePreferences';
import { EmptyDataState } from './EmptyDataState';

export interface DataTableColumn<T> {
  id: string;
  label: string;
  shortLabel?: string;
  align?: 'left' | 'center' | 'right';
  essential?: boolean;
  sticky?: boolean;
  sortable?: boolean;
  defaultSortDir?: SortDirection;
  minWidthClass?: string;
  headerTitle?: string;
  sortValue?: (row: T) => SortValue;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  rows: readonly T[];
  columns: readonly DataTableColumn<T>[];
  getRowId: (row: T) => string;
  visibleColumnIds?: readonly string[];
  densityMode?: TableDensityMode;
  sort?: TableSortState;
  onToggleSort?: (columnId: string, defaultDirection?: SortDirection) => void;
  selectedRowId?: string | null;
  onSelectRow?: (row: T) => void;
  multiSelectIds?: ReadonlySet<string>;
  onToggleMultiSelect?: (rowId: string) => void;
  maxHeightClass?: string;
  ariaLabel: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  compact?: boolean;
}

export function formatND(value: string | number | null | undefined, suffix = ''): string {
  if (value === null || value === undefined || value === '') return 'N/D';
  if (typeof value === 'number' && Number.isNaN(value)) return 'N/D';
  return `${value}${suffix}`;
}

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  visibleColumnIds,
  densityMode = 'completo',
  sort,
  onToggleSort,
  selectedRowId,
  onSelectRow,
  multiSelectIds,
  onToggleMultiSelect,
  maxHeightClass = 'max-h-[45dvh] sm:max-h-[560px]',
  ariaLabel,
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription = 'Ajuste os filtros ou a busca para visualizar os dados.',
  emptyActionLabel,
  onEmptyAction,
  compact = false,
}: DataTableProps<T>) {
  const effectiveColumns = useMemo(() => {
    const visibleSet = visibleColumnIds ? new Set(visibleColumnIds) : null;
    return columns.filter((col) => {
      if (densityMode === 'essencial') {
        return col.essential !== false;
      }
      if (!visibleSet) return true;
      return visibleSet.has(col.id) || col.sticky;
    });
  }, [columns, visibleColumnIds, densityMode]);

  if (rows.length === 0) {
    return (
      <EmptyDataState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
        compact={compact}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-[4px] border border-white/[0.08] bg-[#151816]">
      <div className={`overflow-x-auto overflow-y-auto ${maxHeightClass} max-[640px]:max-h-[45dvh]`}>
        <table
          aria-label={ariaLabel}
          className="w-full border-collapse text-left text-xs text-[#E9EBE7]"
        >
          <thead className="sticky top-0 z-20 bg-[#1D201E] text-[10px] font-bold uppercase tracking-[0.08em] text-[#A6ACA7] shadow-[inset_0_-1px_0_rgba(255,255,255,0.10)]">
            <tr>
              {onToggleMultiSelect && (
                <th className="sticky left-0 z-30 w-8 bg-[#1D201E] px-2 py-2.5 text-center">
                  <span className="sr-only">Selecionar</span>
                </th>
              )}
              {effectiveColumns.map((col, idx) => {
                const isSticky = col.sticky || idx === 0;
                const stickyLeft = onToggleMultiSelect ? 'left-8' : 'left-0';
                const isSorted = sort?.columnId === col.id;
                const alignClass =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';

                return (
                  <th
                    key={col.id}
                    scope="col"
                    title={col.headerTitle ?? col.label}
                    className={`whitespace-nowrap px-2.5 py-2.5 ${alignClass} ${col.minWidthClass ?? ''} ${
                      isSticky
                        ? `sticky ${stickyLeft} z-30 bg-[#1D201E] shadow-[inset_-1px_0_0_rgba(255,255,255,0.08)]`
                        : ''
                    }`}
                  >
                    {col.sortable !== false && onToggleSort ? (
                      <button
                        type="button"
                        onClick={() => onToggleSort(col.id, col.defaultSortDir ?? 'desc')}
                        className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1 whitespace-nowrap leading-none hover:text-white transition-colors sm:min-h-0 sm:min-w-0 ${
                          col.align === 'right'
                            ? 'flex-row-reverse'
                            : col.align === 'center'
                              ? 'justify-center'
                              : ''
                        } ${isSorted ? 'text-[#6CC4F5]' : ''}`}
                      >
                        <span>{compact && col.shortLabel ? col.shortLabel : col.label}</span>
                        {isSorted ? (
                          sort?.direction === 'asc' ? (
                            <ArrowUpIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowDownIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDownIcon className="h-3 w-3 shrink-0 opacity-40" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      <span>{compact && col.shortLabel ? col.shortLabel : col.label}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] tabular-nums">
            {rows.map((row) => {
              const id = getRowId(row);
              const isSelected = selectedRowId === id;
              const isChecked = multiSelectIds?.has(id) ?? false;
              const rowBg = isSelected
                ? 'bg-[color-mix(in_srgb,var(--club-primary,#2E6F40)_20%,#1D201E)]'
                : isChecked
                  ? 'bg-[color-mix(in_srgb,var(--club-primary,#2E6F40)_12%,#191C1A)]'
                  : 'bg-[#151816] hover:bg-[#1E221F]';
              const stickyCellBg = isSelected
                ? 'bg-[color-mix(in_srgb,var(--club-primary,#2E6F40)_20%,#1D201E)]'
                : isChecked
                  ? 'bg-[color-mix(in_srgb,var(--club-primary,#2E6F40)_12%,#191C1A)]'
                  : 'bg-[#151816] group-hover:bg-[#1E221F]';

              return (
                <tr
                  key={id}
                  onClick={onSelectRow ? () => onSelectRow(row) : undefined}
                  className={`group transition-colors ${rowBg} ${
                    onSelectRow ? 'cursor-pointer' : ''
                  }`}
                >
                  {onToggleMultiSelect && (
                    <td
                      onClick={(e) => e.stopPropagation()}
                      className={`sticky left-0 z-10 px-2 py-2 text-center ${stickyCellBg}`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => onToggleMultiSelect(id)}
                        aria-label={`Selecionar linha ${id}`}
                        className="h-3.5 w-3.5 rounded border-white/25 bg-[#151816] accent-[#2E6F40]"
                      />
                    </td>
                  )}
                  {effectiveColumns.map((col, idx) => {
                    const isSticky = col.sticky || idx === 0;
                    const stickyLeft = onToggleMultiSelect ? 'left-8' : 'left-0';
                    const alignClass =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';

                    return (
                      <td
                        key={col.id}
                        className={`whitespace-nowrap px-2.5 ${
                          compact ? 'py-1.5' : 'py-2'
                        } ${alignClass} ${
                          isSticky
                            ? `sticky ${stickyLeft} z-10 ${stickyCellBg} shadow-[inset_-1px_0_0_rgba(255,255,255,0.08)]`
                            : ''
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
