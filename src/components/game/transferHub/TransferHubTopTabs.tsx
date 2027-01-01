import { ClubCrest } from '../ClubCrest';
import {
  formatCurrencyM,
  type HubTabId,
  type TransferWindowMeta,
} from './transferHubAdapter';

interface TransferHubTopTabsProps {
  activeTab: HubTabId;
  counts: Record<HubTabId, number>;
  windowMeta: TransferWindowMeta;
  onSelectTab: (tab: HubTabId) => void;
}

const TAB_ITEMS: ReadonlyArray<{ id: HubTabId; label: string }> = [
  { id: 'adicionados', label: 'ADICIONADOS' },
  { id: 'propostas_enviadas', label: 'PROPOSTAS ENVIADAS' },
  { id: 'propostas_recebidas', label: 'PROPOSTAS RECEBIDAS' },
  { id: 'lista_transferencias', label: 'NA LISTA DE TRANSFERÊNCIAS' },
];

export function TransferHubTopTabs({
  activeTab,
  counts,
  windowMeta,
  onSelectTab,
}: TransferHubTopTabsProps) {
  return (
    <header className="space-y-1.5">
      {/* Linha 1: Breadcrumb chanfrado FIFA 19 + Identidade Real do Clube */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="fifa-chamfer-header inline-flex items-center gap-2 border border-white/25 bg-[#F1F5F9] px-4 py-1.5 pr-10 shadow-[0_6px_22px_rgba(0,0,0,0.45)]">
          <span className="font-display text-sm font-bold tracking-[0.08em] text-[#475569] sm:text-base">
            CARREIRA
          </span>
          <span className="text-xs font-extrabold text-[#64748B]" aria-hidden="true">
            &gt;
          </span>
          <h1 className="font-display text-sm font-extrabold tracking-[0.06em] text-[#0F172A] sm:text-base">
            CENTRAL DE TRANSFERÊNCIAS
          </h1>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold text-white/90">
          <div className="flex items-center gap-2">
            <ClubCrest
              shortName={windowMeta.clubShortName}
              colors={windowMeta.clubColors}
              pattern={windowMeta.clubBadgePattern}
              shape={windowMeta.clubBadgeShape}
              tier={windowMeta.clubTier}
              reputation={windowMeta.clubReputation}
              size="xs"
              clubName={windowMeta.clubName}
            />
            <span className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
              {windowMeta.clubName}
            </span>
          </div>
          <span className="hidden text-white/25 sm:inline">|</span>
          <span className="text-xs font-bold tabular-nums text-[#22C55E]">
            {formatCurrencyM(windowMeta.budgetM)}
          </span>
          <span className="hidden text-white/25 md:inline">|</span>
          <span className="hidden text-[11px] text-[#B5BCB8] md:inline">
            {windowMeta.standingLabel}
          </span>
        </div>
      </div>

      {/* Linha 2: 4 Abas Horizontais em Carmesim Editorial do Prancheta */}
      <nav
        role="tablist"
        aria-label="Abas da Central de Transferências"
        className="grid grid-cols-2 overflow-hidden border border-white/15 bg-[#E2E6E4]/95 shadow-[0_8px_28px_rgba(0,0,0,0.5)] sm:grid-cols-4"
      >
        {TAB_ITEMS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`focus-ring relative flex items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2.5 font-display text-xs font-extrabold tracking-[0.06em] transition-all sm:text-sm ${
                isActive
                  ? 'bg-gradient-to-r from-[#C0392B] via-[#DC2626] to-[#991B1B] text-white shadow-[inset_0_-2px_0_#FCA5A5]'
                  : 'border-r border-[#94A3B8]/30 text-[#1E293B] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              <span
                className={`text-[11px] font-bold tabular-nums ${
                  isActive ? 'text-[#FECACA]' : 'text-[#475569]'
                }`}
              >
                ({counts[tab.id]})
              </span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
