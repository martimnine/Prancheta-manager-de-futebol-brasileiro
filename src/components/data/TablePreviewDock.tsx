import React from 'react';
import { CloseCrossIcon } from '../game/PranchetaIcons';

export interface TablePreviewDockProps {
  title: string;
  subtitle?: string;
  open: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function TablePreviewDock({
  title,
  subtitle,
  open,
  onClose,
  children,
  footer,
}: TablePreviewDockProps) {
  if (!open) return null;

  return (
    <aside
      aria-label={`Prévia: ${title}`}
      className="stadium-panel flex flex-col overflow-hidden rounded-[4px] border border-white/[0.10] bg-[#191C1A]"
    >
      <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] bg-[#1D201E] px-3.5 py-2.5">
        <div className="min-w-0">
          <h4 className="truncate font-display text-sm font-bold uppercase tracking-wide text-white">
            {title}
          </h4>
          {subtitle && <p className="truncate text-[11px] text-[#A6ACA7]">{subtitle}</p>}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar prévia"
            className="focus-ring rounded-[3px] p-1 text-[#A6ACA7] hover:bg-white/10 hover:text-white"
          >
            <CloseCrossIcon className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">{children}</div>

      {footer && (
        <div className="border-t border-white/[0.08] bg-[#151816] px-3.5 py-2.5">{footer}</div>
      )}
    </aside>
  );
}
