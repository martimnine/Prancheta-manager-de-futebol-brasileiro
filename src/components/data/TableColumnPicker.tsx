import React, { useState } from 'react';
import { CloseCrossIcon, ColumnsGridIcon, ResumeCycleIcon } from '../game/PranchetaIcons';

export interface ColumnOption {
  id: string;
  label: string;
  locked?: boolean;
}

export interface TableColumnPickerProps {
  columns: readonly ColumnOption[];
  visibleColumnIds: readonly string[];
  onToggleColumn: (columnId: string) => void;
  onReset?: () => void;
}

export function TableColumnPicker({
  columns,
  visibleColumnIds,
  onToggleColumn,
  onReset,
}: TableColumnPickerProps) {
  const [open, setOpen] = useState(false);
  const visibleSet = new Set(visibleColumnIds);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-[3px] border border-white/[0.12] bg-[#151816] px-2.5 py-1.5 text-[11px] font-semibold text-[#D8DDD9] hover:border-white/25 hover:text-white whitespace-nowrap"
      >
        <ColumnsGridIcon className="h-3.5 w-3.5 shrink-0 text-[#A9C7FF]" aria-hidden="true" />
        <span>Colunas ({visibleColumnIds.length})</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Selecionar colunas visíveis"
          className="absolute right-0 z-40 mt-1.5 w-64 rounded-[4px] border border-white/[0.12] bg-[#191C1A] p-3 shadow-2xl"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-white">
              Colunas da Tabela
            </span>
            <div className="flex items-center gap-1">
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  title="Restaurar padrão"
                  className="rounded-[3px] p-1 text-[#A6ACA7] hover:bg-white/10 hover:text-white"
                >
                  <ResumeCycleIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar seletor de colunas"
                className="rounded-[3px] p-1 text-[#A6ACA7] hover:bg-white/10 hover:text-white"
              >
                <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
            {columns.map((col) => {
              const checked = visibleSet.has(col.id) || Boolean(col.locked);
              return (
                <label
                  key={col.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-[3px] px-1.5 py-1 text-xs text-[#E1E3DF] hover:bg-white/5"
                >
                  <span className="truncate">{col.label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={col.locked}
                    onChange={() => onToggleColumn(col.id)}
                    className="h-3.5 w-3.5 rounded accent-[#2E6F40]"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
