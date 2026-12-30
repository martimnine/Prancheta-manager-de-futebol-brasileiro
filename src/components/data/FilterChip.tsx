import React from 'react';

export interface FilterChipProps {
  label: string;
  active: boolean;
  count?: number;
  onClick: () => void;
  tone?: 'default' | 'warning' | 'success' | 'info';
}

export function FilterChip({
  label,
  active,
  count,
  onClick,
  tone = 'default',
}: FilterChipProps) {
  const activeStyle =
    tone === 'warning'
      ? 'border-[#F59E0B]/60 bg-[#F59E0B]/20 text-[#FDE68A]'
      : tone === 'success'
        ? 'border-[#10B981]/60 bg-[#10B981]/20 text-[#A7F3D0]'
        : tone === 'info'
          ? 'border-[#6CC4F5]/60 bg-[#6CC4F5]/20 text-[#BAE6FD]'
          : 'border-[#2E7CF6]/70 bg-[#2E7CF6]/22 text-white';

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-[11px] font-semibold leading-none whitespace-nowrap shrink-0 transition-colors sm:min-h-[34px] ${
        active
          ? activeStyle
          : 'border-white/12 bg-[#191C1A]/85 text-[#A6ACA7] hover:border-white/25 hover:text-white'
      }`}
    >
      <span>{label}</span>
      {typeof count === 'number' && (
        <span className="text-[10px] opacity-80 tabular-nums">{count}</span>
      )}
    </button>
  );
}
