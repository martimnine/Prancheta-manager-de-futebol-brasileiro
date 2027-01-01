import type React from 'react';

/**
 * Faixa de utilidades do shell — fica FORA do TopBar PS5 e DENTRO do fluxo.
 * Renderizada no rodapé do conteúdo principal (não é fixed nem absolute):
 * ocupa o próprio espaço e nunca flutua sobre cards, botões ou textos
 * quando a tela rola. Ícones no mesmo traço do HudIcons.
 */
export interface ShellUtilityDockProps {
  onOpenSaves: () => void;
  onOpenPause: () => void;
  savesLabel?: string;
  pauseLabel?: string;
}

const SaveSlotsHudIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 3H16L20 7V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
    <path d="M8 3v5h8V3" />
    <rect x="8" y="13" width="8" height="5" rx="1" />
  </svg>
);

const SlidersHudIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="17" cy="17" r="2" />
  </svg>
);

export const ShellUtilityDock: React.FC<ShellUtilityDockProps> = ({
  onOpenSaves,
  onOpenPause,
  savesLabel = 'Gravações da carreira',
  pauseLabel = 'Ajustes e pausa',
}) => (
  <div
    aria-label="Ações da carreira"
    className="mt-5 flex items-center justify-end gap-1.5 border-t border-white/[0.07] pt-3"
  >
    <button
      type="button"
      onClick={onOpenSaves}
      aria-label={savesLabel}
      title={savesLabel}
      className="ps5-utility-dock-btn focus-ring inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold text-white/80 transition-all duration-150 hover:text-white active:scale-[0.97]"
    >
      <SaveSlotsHudIcon className="h-4 w-4 text-[#6CC4F5]" />
      <span>Gravações</span>
    </button>
    <button
      type="button"
      onClick={onOpenPause}
      aria-label={pauseLabel}
      title={`${pauseLabel} (Esc)`}
      className="ps5-utility-dock-btn focus-ring inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold text-white/80 transition-all duration-150 hover:text-white active:scale-[0.97]"
    >
      <SlidersHudIcon className="h-4 w-4" />
      <span>Ajustes</span>
    </button>
  </div>
);
