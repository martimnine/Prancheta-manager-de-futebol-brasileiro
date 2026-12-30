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
      className={`flex flex-col items-center justify-center rounded-[4px] border border-dashed border-white/[0.12] bg-[#151816]/85 text-center ${
        compact ? 'px-4 py-6' : 'px-5 py-9'
      }`}
    >
      <FilterClearIcon className="mb-2 h-5 w-5 text-[#A9C7FF]/75" aria-hidden="true" />
      <p className="text-xs font-bold uppercase tracking-wide text-white">{title}</p>
      <p className="mt-1 max-w-md text-xs text-[#A6ACA7]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="focus-ring mt-3 inline-flex min-h-[38px] items-center rounded-[3px] border border-[#A9C7FF]/35 bg-[#A9C7FF]/12 px-3 py-1.5 text-xs font-semibold text-[#C8DCFF] transition-colors hover:bg-[#A9C7FF]/22"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
