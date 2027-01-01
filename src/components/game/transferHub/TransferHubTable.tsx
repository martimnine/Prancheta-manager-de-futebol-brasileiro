import { ClubCrest } from '../ClubCrest';
import {
  formatCurrencyM,
  getOverallBandTextClass,
  getSortLabel,
  getSummaryBoxClass,
  type HubNegotiationStatus,
  type HubTabId,
  type SortColumnId,
  type SortKey,
  type TableViewMode,
  type TransferHubEntry,
  type TransferWindowMeta,
} from './transferHubAdapter';

interface TransferHubTableProps {
  entries: readonly TransferHubEntry[];
  activeTab: HubTabId;
  selectedEntryId: string;
  viewMode: TableViewMode;
  sortKey: SortKey;
  windowMeta: TransferWindowMeta;
  showingSuggestions?: boolean;
  onSelectEntry: (entryId: string) => void;
  onOpenActions: (entryId: string) => void;
  onChangeViewMode: (mode: TableViewMode) => void;
  onSortColumn: (column: SortColumnId) => void;
  onOpenSearch: () => void;
}

function StatusGlyph({
  status,
  selected,
}: {
  status: HubNegotiationStatus;
  selected: boolean;
}) {
  switch (status) {
    case 'Recusado':
      return (
        <span
          title="Recusado"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EF4444] text-white"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </span>
      );
    case 'Em Negociação':
      return (
        <span
          title="Em Negociação"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EAB308] text-[#111412]"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.5 8.5l3-3 2.5 2 3-3 2.5 2.5" />
            <path d="M4.5 11.5l3 1.5 4-3" />
          </svg>
        </span>
      );
    case 'Interessado':
    case 'Disponível':
      return (
        <span
          title={status}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#22C55E] text-[#052010]"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3.5 8.5l3 3 6-6.5" />
          </svg>
        </span>
      );
    case 'Agente Livre':
      return (
        <span
          title="Agente Livre"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#38BDF8] text-[#041826]"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 2.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L8 10.7 4.8 12.4l.6-3.6-2.6-2.5 3.6-.5L8 2.5z" />
          </svg>
        </span>
      );
    case 'Proposta Recebida':
      return (
        <span
          title="Proposta Recebida"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#A855F7] text-white"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="3.5" width="12" height="9" rx="1.2" />
            <path d="M2.5 4.5L8 8.5l5.5-4" />
          </svg>
        </span>
      );
    case 'Fim de Contrato':
      return (
        <span
          title="Fim de Contrato"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F97316] text-white"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="8" cy="8" r="5.5" />
            <path d="M8 5v3.2l2.2 1.3" />
          </svg>
        </span>
      );
    case 'Na Lista':
    case 'Elenco':
      return (
        <span
          title={status}
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${
            selected ? 'bg-white/25 text-white' : 'bg-white/12 text-[#CBD5E1]'
          }`}
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 3h5l5 5-5 5-5-5V3z" />
            <circle cx="6.2" cy="6.2" r="0.9" fill="currentColor" />
          </svg>
        </span>
      );
    case 'Observado':
    default:
      return (
        <span
          title="Observado"
          className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${
            selected ? 'bg-white/25 text-white' : 'bg-[#DC2626]/20 text-[#FCA5A5]'
          }`}
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="6.8" cy="6.8" r="4" />
            <path d="M13 13l-2.8-2.8" />
          </svg>
        </span>
      );
  }
}

export function TransferHubTable({
  entries,
  activeTab,
  selectedEntryId,
  viewMode,
  sortKey,
  windowMeta,
  showingSuggestions = false,
  onSelectEntry,
  onOpenActions,
  onChangeViewMode,
  onSortColumn,
  onOpenSearch,
}: TransferHubTableProps) {
  const renderSortArrow = (col: SortColumnId) => {
    const isAsc = sortKey === `${col}_asc`;
    const isDesc = sortKey === `${col}_desc`;
    if (!isAsc && !isDesc) return null;
    return (
      <span className="ml-0.5 text-[9px] text-[#DC2626]" aria-hidden="true">
        {isAsc ? '▲' : '▼'}
      </span>
    );
  };
  const headerBtnClass = (col: SortColumnId, extra = '') => {
    const active = sortKey.startsWith(`${col}_`);
    return `inline-flex items-center transition-colors cursor-pointer select-none ${
      active ? 'text-white' : 'text-[#8E9691] hover:text-white'
    } ${extra}`;
  };
  return (
    <section
      aria-label="Lista de jogadores"
      className="flex min-h-[510px] max-h-[600px] flex-col overflow-hidden border border-white/[0.12] bg-[#141715]/95 shadow-[0_14px_45px_rgba(0,0,0,0.62)]"
    >
      {/* Sub-barra: Q/E + TRANSFERÊNCIA | QUALIDADES + Badge Janela e Elenco */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.1] bg-[#1B1F1D] px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1" aria-hidden="true" title="Atalhos de teclado: Q / E">
            <kbd className="rounded-[2px] border border-white/20 bg-[#0F1210] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#CBD5E1]">
              Q
            </kbd>
            <kbd className="rounded-[2px] border border-white/20 bg-[#0F1210] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#CBD5E1]">
              E
            </kbd>
          </div>

          <div className="flex items-center gap-2 font-display text-xs font-extrabold tracking-[0.07em] sm:text-sm">
            <button
              type="button"
              onClick={() => onChangeViewMode('transferencia')}
              className={`transition-colors ${
                viewMode === 'transferencia'
                  ? 'text-white underline decoration-[#DC2626] decoration-2 underline-offset-4'
                  : 'text-[#8E9691] hover:text-white'
              }`}
            >
              TRANSFERÊNCIA
            </button>
            <span className="text-white/20">|</span>
            <button
              type="button"
              onClick={() => onChangeViewMode('qualidades')}
              className={`transition-colors ${
                viewMode === 'qualidades'
                  ? 'text-white underline decoration-[#DC2626] decoration-2 underline-offset-4'
                  : 'text-[#8E9691] hover:text-white'
              }`}
            >
              QUALIDADES
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-bold">
          <span
            className={`whitespace-nowrap rounded-[2px] border px-2 py-0.5 tabular-nums ${
              windowMeta.isOpen
                ? 'border-[#22C55E]/35 bg-[#22C55E]/12 text-[#86EFAC]'
                : 'border-white/15 bg-white/[0.05] text-[#CBD5E1]'
            }`}
          >
            JANELA: {windowMeta.statusLabel}
            {windowMeta.isOpen ? ` · ${windowMeta.daysRemaining}d` : ''}
          </span>
          <span className="whitespace-nowrap tabular-nums text-[#C4CBC7]">
            Elenco {windowMeta.squadCount}/{windowMeta.squadMax}
          </span>
        </div>
      </div>

      {/* Aviso sutil de sugestões quando a lista de observação está vazia */}
      {activeTab === 'adicionados' && showingSuggestions && (
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#1D1716] px-3 py-1.5 text-[11px] text-[#E6CBC8]">
          <span>
            Sugestões do departamento de observação. Use <strong className="text-white">Procurar jogadores [F]</strong> para montar sua lista.
          </span>
        </div>
      )}

      {/* Cabeçalho das Colunas (100% clicável para ordenação) */}
      {viewMode === 'transferencia' ? (
        <div className="grid grid-cols-12 items-center border-b border-white/[0.09] bg-[#111412] px-3 py-2 text-[11px] font-bold tracking-wide">
          <button type="button" onClick={() => onSortColumn('status')} className={headerBtnClass('status', 'col-span-2 justify-start')}>
            <span>Status</span>
            {renderSortArrow('status')}
          </button>
          <button type="button" onClick={() => onSortColumn('pos')} className={headerBtnClass('pos', 'col-span-1 justify-start')}>
            <span>POS</span>
            {renderSortArrow('pos')}
          </button>
          <button type="button" onClick={() => onSortColumn('nome')} className={headerBtnClass('nome', 'col-span-4 justify-start')}>
            <span>Nome</span>
            {renderSortArrow('nome')}
          </button>
          <button type="button" onClick={() => onSortColumn('idade')} className={headerBtnClass('idade', 'col-span-1 justify-center')}>
            <span>Idade</span>
            {renderSortArrow('idade')}
          </button>
          <button type="button" onClick={() => onSortColumn('ger')} className={headerBtnClass('ger', 'col-span-2 justify-center')}>
            <span>GER</span>
            {renderSortArrow('ger')}
          </button>
          <button type="button" onClick={() => onSortColumn('time')} className={headerBtnClass('time', 'col-span-2 justify-center')}>
            <span>Time</span>
            {renderSortArrow('time')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-12 items-center border-b border-white/[0.09] bg-[#111412] px-3 py-2 text-[11px] font-bold tracking-wide">
          <button type="button" onClick={() => onSortColumn('pos')} className={headerBtnClass('pos', 'col-span-1 justify-start')}>
            <span>POS</span>
            {renderSortArrow('pos')}
          </button>
          <button type="button" onClick={() => onSortColumn('nome')} className={headerBtnClass('nome', 'col-span-3 justify-start')}>
            <span>Nome</span>
            {renderSortArrow('nome')}
          </button>
          <button type="button" onClick={() => onSortColumn('atl')} title="Capacidade Atlética" className={headerBtnClass('atl', 'col-span-1 justify-center')}>
            <span>ATL</span>
            {renderSortArrow('atl')}
          </button>
          <button type="button" onClick={() => onSortColumn('tec')} title="Habilidade Técnica" className={headerBtnClass('tec', 'col-span-1 justify-center')}>
            <span>TEC</span>
            {renderSortArrow('tec')}
          </button>
          <button type="button" onClick={() => onSortColumn('fin')} title="Finalizações" className={headerBtnClass('fin', 'col-span-1 justify-center')}>
            <span>FIN</span>
            {renderSortArrow('fin')}
          </button>
          <button type="button" onClick={() => onSortColumn('pas')} title="Passes" className={headerBtnClass('pas', 'col-span-1 justify-center')}>
            <span>PAS</span>
            {renderSortArrow('pas')}
          </button>
          <button type="button" onClick={() => onSortColumn('def')} title="Defesa" className={headerBtnClass('def', 'col-span-1 justify-center')}>
            <span>DEF</span>
            {renderSortArrow('def')}
          </button>
          <button type="button" onClick={() => onSortColumn('men')} title="Mentalidade" className={headerBtnClass('men', 'col-span-1 justify-center')}>
            <span>MEN</span>
            {renderSortArrow('men')}
          </button>
          <button type="button" onClick={() => onSortColumn('valor')} className={headerBtnClass('valor', 'col-span-2 justify-end')}>
            <span>Valor</span>
            {renderSortArrow('valor')}
          </button>
        </div>
      )}

      {/* Linhas de Jogadores (SEM avatar/foto circular — apenas Status, POS, Nome, Idade, GER, ClubCrest) */}
      <div className="flex-1 divide-y divide-white/[0.06] overflow-y-auto">
        {entries.length === 0 ? (
          <div className="flex h-full min-h-[340px] flex-col items-center justify-center px-6 text-center">
            <p className="font-display text-xl font-extrabold tracking-wide text-white">
              NENHUM ATLETA NESTA ABA
            </p>
            <p className="mt-1 max-w-xs text-xs text-[#8E9691]">
              Use &ldquo;Procurar jogadores&rdquo; para adicionar novos alvos ou abrir negociações.
            </p>
            <button
              type="button"
              onClick={onOpenSearch}
              className="mt-4 inline-flex items-center gap-2 rounded bg-gradient-to-r from-[#C0392B] to-[#991B1B] px-4 py-2 text-xs font-extrabold text-white shadow-md hover:brightness-110"
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="7" cy="7" r="4.5" />
                <path d="M13.5 13.5l-3.2-3.2" />
              </svg>
              <span>Procurar jogadores</span>
            </button>
          </div>
        ) : (
          entries.map((entry) => {
            const isSelected = entry.id === selectedEntryId;
            const crestClub =
              activeTab === 'propostas_recebidas' && entry.buyerClub
                ? entry.buyerClub
                : entry.club;

            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectEntry(entry.id)}
                onDoubleClick={() => {
                  onSelectEntry(entry.id);
                  onOpenActions(entry.id);
                }}
                className={`grid w-full grid-cols-12 items-center px-3 py-2.5 text-left transition-all ${
                  isSelected
                    ? 'border-y border-[#FCA5A5]/45 bg-gradient-to-r from-[#C0392B] via-[#B91C1C] to-[#7F1D1D] text-white shadow-[0_0_20px_rgba(192,57,43,0.35)]'
                    : 'bg-transparent text-[#E5E9E7] hover:bg-white/[0.05]'
                }`}
              >
                {viewMode === 'transferencia' ? (
                  <>
                    <div className="col-span-2 flex items-center pl-1">
                      <StatusGlyph status={entry.status} selected={isSelected} />
                    </div>
                    <div
                      className={`col-span-1 text-xs font-extrabold tabular-nums ${
                        isSelected ? 'text-white' : 'text-[#38BDF8]'
                      }`}
                    >
                      {entry.positionLabel}
                    </div>
                    <div className="col-span-4 flex min-w-0 items-center pr-2">
                      <span className="truncate text-sm font-bold">{entry.shortName}</span>
                    </div>
                    <div
                      className={`col-span-1 text-center text-sm font-semibold tabular-nums ${
                        isSelected ? 'text-white' : 'text-[#C4CBC7]'
                      }`}
                    >
                      {entry.age}
                    </div>
                    <div
                      className={`col-span-2 text-center text-base font-extrabold tabular-nums ${getOverallBandTextClass(
                        entry.overall,
                        isSelected
                      )}`}
                    >
                      {entry.overall}
                    </div>
                    <div className="col-span-2 flex justify-center">
                      {crestClub ? (
                        <ClubCrest
                          shortName={crestClub.shortName}
                          colors={crestClub.colors}
                          pattern={crestClub.badgePattern}
                          shape={crestClub.badgeShape}
                          tier={crestClub.tier}
                          size="xs"
                          clubName={crestClub.name}
                        />
                      ) : activeTab === 'propostas_recebidas' && entry.incomingOffer ? (
                        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {entry.incomingOffer.buyerClubShortName}
                        </span>
                      ) : (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#38BDF8]/15 text-[#7DD3FC]'
                          }`}
                        >
                          LIVRE
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      className={`col-span-1 text-[11px] font-extrabold tabular-nums ${
                        isSelected ? 'text-white' : 'text-[#38BDF8]'
                      }`}
                    >
                      {entry.positionLabel}
                    </div>
                    <div className="col-span-3 flex min-w-0 items-center pr-1">
                      <span className="truncate text-xs font-bold">{entry.shortName}</span>
                    </div>
                    {[
                      entry.summary.capAtletica,
                      entry.summary.habTecnica,
                      entry.summary.finalizacoes,
                      entry.summary.passes,
                      entry.summary.defesa,
                      entry.summary.mentalidade,
                    ].map((attr, idx) => (
                      <div key={idx} className="col-span-1 flex justify-center">
                        <span
                          className={`inline-flex w-6 justify-center rounded-[2px] py-0.5 text-[10px] font-extrabold tabular-nums ${getSummaryBoxClass(
                            attr
                          )}`}
                        >
                          {attr}
                        </span>
                      </div>
                    ))}
                    <div
                      className={`col-span-2 text-right text-[11px] font-bold tabular-nums ${
                        isSelected ? 'text-[#6EE7B7]' : 'text-[#CBD5E1]'
                      }`}
                    >
                      {formatCurrencyM(
                        activeTab === 'propostas_recebidas' && entry.incomingOffer
                          ? entry.incomingOffer.feeOffer / 1_000_000
                          : entry.marketValueM
                      )}
                    </div>
                  </>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Rodapé discreto da tabela */}
      <div className="flex items-center justify-between border-t border-white/[0.08] bg-[#101311] px-3 py-1.5 text-[10px] font-semibold text-[#8E9691]">
        <span>{entries.length} atleta(s) exibidos · Duplo clique para ações</span>
        <span className="tabular-nums text-[#FCA5A5]">Ordem: {getSortLabel(sortKey)}</span>
      </div>
    </section>
  );
}
