import React from 'react';
import { ResumeCycleIcon, ScoutGlassIcon } from '../game/PranchetaIcons';
import type { TableDensityMode } from '../../hooks/useTablePreferences';
import { TableColumnPicker, type ColumnOption } from './TableColumnPicker';

export interface TableToolbarProps {
  searchValue?: string;
  onSearchChange?: (next: string) => void;
  searchPlaceholder?: string;
  totalCount: number;
  filteredCount: number;
  densityMode?: TableDensityMode;
  onDensityChange?: (mode: TableDensityMode) => void;
  columnOptions?: readonly ColumnOption[];
  visibleColumnIds?: readonly string[];
  onToggleColumn?: (columnId: string) => void;
  onResetColumns?: () => void;
  activeFilterCount?: number;
  onResetFilters?: () => void;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
}

export function TableToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Buscar...',
  totalCount,
  filteredCount,
  densityMode,
  onDensityChange,
  columnOptions,
  visibleColumnIds,
  onToggleColumn,
  onResetColumns,
  activeFilterCount = 0,
  onResetFilters,
  rightSlot,
  children,
}: TableToolbarProps) {
  return (
    <div className="space-y-2 rounded-[4px] border border-white/[0.08] bg-[#191C1A]/95 p-2.5 sm:p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1">
          {onSearchChange !== undefined && (
            <label className="relative w-full basis-full sm:max-w-xs sm:basis-auto sm:min-w-[180px] sm:flex-1">
              <ScoutGlassIcon
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A6ACA7]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchValue ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="focus-ring min-h-[44px] w-full rounded-[3px] border border-white/[0.12] bg-[#151816] pl-8 pr-2.5 text-xs text-white placeholder:text-[#878D88] sm:min-h-[36px]"
              />
            </label>
          )}

          <span className="text-[11px] text-[#A6ACA7] tabular-nums whitespace-nowrap">
            {filteredCount === totalCount
              ? `${totalCount} registro(s)`
              : `${filteredCount} de ${totalCount}`}
          </span>

          {activeFilterCount > 0 && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-1 text-[11px] font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/20 whitespace-nowrap"
            >
              <ResumeCycleIcon className="h-3 w-3" aria-hidden="true" />
              <span>Limpar ({activeFilterCount})</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {densityMode && onDensityChange && (
            <div
              role="group"
              aria-label="Modo de visualização da tabela"
              className="inline-flex rounded-[3px] border border-white/[0.10] bg-[#151816] p-0.5"
            >
              {(['essencial', 'completo'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onDensityChange(mode)}
                  className={`min-h-[44px] rounded-[2px] px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-[30px] ${
                    densityMode === mode
                      ? 'bg-[var(--club-primary,#2E6F40)] text-white'
                      : 'text-[#A6ACA7] hover:text-white'
                  }`}
                >
                  {mode === 'essencial' ? 'Essencial' : 'Completo'}
                </button>
              ))}
            </div>
          )}

          {columnOptions && visibleColumnIds && onToggleColumn && densityMode !== 'essencial' && (
            <TableColumnPicker
              columns={columnOptions}
              visibleColumnIds={visibleColumnIds}
              onToggleColumn={onToggleColumn}
              onReset={onResetColumns}
            />
          )}

          {rightSlot}
        </div>
      </div>

      {children && <div className="flex flex-wrap items-center gap-1.5 pt-1">{children}</div>}
    </div>
  );
}
