import React from 'react';
import { FilterClearIcon } from '../game/PranchetaIcons';

export interface EmptyDataStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyDataState({
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}: EmptyDataStateProps) {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#081222]/75 text-center ${
        compact ? 'px-4 py-6' : 'px-5 py-9'
      }`}
    >
      <FilterClearIcon className="mb-2 h-5 w-5 text-[#6CC4F5]/75" aria-hidden="true" />
      <p className="text-xs font-bold uppercase tracking-wide text-white">{title}</p>
      <p className="mt-1 max-w-md text-xs text-[#9EB2C9]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="focus-ring mt-3 inline-flex min-h-[38px] items-center rounded-md border border-[#2E7CF6]/45 bg-[#2E7CF6]/15 px-3 py-1.5 text-xs font-semibold text-[#93C5FD] transition-colors hover:bg-[#2E7CF6]/25"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
