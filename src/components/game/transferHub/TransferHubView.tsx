import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import type { Club, GameState, Player } from '../../../game/types';
import { NegotiationModal } from '../NegotiationModal';
import { sanitizeDisplayAmpersand } from '../squadHub/squadHubAdapter';
import {
  TransferHubActionsModal,
  TransferHubSearchModal,
  TransferHubWorldModal,
} from './TransferHubModals';
import { TransferHubOverviewCard } from './TransferHubOverviewCard';
import { TransferHubTable } from './TransferHubTable';
import { TransferHubTopTabs } from './TransferHubTopTabs';
import {
  SORT_SEQUENCE,
  buildRecentWorldMoves,
  buildStatusLine,
  buildTransferHubEntries,
  buildTransferWindowMeta,
  getSortLabel,
  sortHubEntries,
  toggleSortColumn,
  type HubPositionFilter,
  type HubTabId,
  type SortColumnId,
  type SortKey,
  type TableViewMode,
  type TransferHubEntry,
} from './transferHubAdapter';

// PRESERVAÇÃO INEGOCIÁVEL DO MODELO 3D LOW-POLY REAL (Player3DPreview fullBodyBorderless)
const Player3DPreview = lazy(() =>
  import('../Player3DPreview').then((m) => ({ default: m.Player3DPreview }))
);

export interface TransferHubViewProps {
  state: GameState;
  userClub: Club;
  actionFeedback: string | null;
  economyMode?: boolean;
  onSignFreeAgent: (playerId: string) => void;
  onBuyPlayer: (fromClubId: string, playerId: string, offerOverride?: number) => void;
  onNegotiateTransfer?: (params: {
    clubId: string;
    playerId: string;
    offerAmount: number;
    sellOnRateBps: number;
    releaseClauseAmount: number;
    installmentCount?: 0 | 2 | 3;
    installmentTotal?: number;
    appearanceBonusAmount?: number;
    appearanceBonusMatches?: number;
    swapPlayerId?: string | null;
  }) => void;
  onToggleShortlist?: (playerId: string) => void;
  onAcceptIncomingOffer?: (offerId: string) => void;
  onRejectIncomingOffer?: (offerId: string) => void;
  onCounterIncomingOffer?: (offerId: string, requestedFee: number) => void;
  onSignLoanWithOption?: (
    fromClubId: string,
    playerId: string,
    opts: { loanFee: number; buyOptionFee: number }
  ) => string;
  onRenewOwnPlayer?: (playerId: string) => void;
  onOpenLegacyMarket: () => void;
}

export function TransferHubView({
  state,
  userClub,
  actionFeedback,
  economyMode = false,
  onSignFreeAgent,
  onBuyPlayer,
  onNegotiateTransfer,
  onToggleShortlist,
  onAcceptIncomingOffer,
  onRejectIncomingOffer,
  onCounterIncomingOffer,
  onSignLoanWithOption,
  onRenewOwnPlayer,
  onOpenLegacyMarket,
}: TransferHubViewProps) {
  const [activeTab, setActiveTab] = useState<HubTabId>('adicionados');
  const [selectedEntryId, setSelectedEntryId] = useState<string>('');
  const [overviewPage, setOverviewPage] = useState<number>(0);
  const [viewMode, setViewMode] = useState<TableViewMode>('transferencia');
  const [sortKey, setSortKey] = useState<SortKey>('ger_desc');
  const [sessionOutgoingIds, setSessionOutgoingIds] = useState<string[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  const [showActionsModal, setShowActionsModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showWorldModal, setShowWorldModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<HubPositionFilter>('ALL');
  const [freeOnly, setFreeOnly] = useState(false);
  const [negTarget, setNegTarget] = useState<{ clubId: string; player: Player } | null>(null);

  // Fecha automaticamente a Mesa de Negociação assim que o atleta for contratado (entrou no elenco)
  // ou quando a cerimônia de apresentação abrir, evitando modal preso sobre a apresentação
  useEffect(() => {
    if (!negTarget) return;
    const alreadySigned = userClub.players.some((p) => p.id === negTarget.player.id);
    const hasPresentation = Boolean(
      state.pendingPresentationEvents && state.pendingPresentationEvents.length > 0
    );
    if (alreadySigned || hasPresentation) {
      setNegTarget(null);
    }
  }, [negTarget, userClub.players, state.pendingPresentationEvents]);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const dataset = useMemo(
    () => buildTransferHubEntries(state, userClub, sessionOutgoingIds),
    [state, userClub, sessionOutgoingIds]
  );

  const windowMeta = useMemo(
    () => buildTransferWindowMeta(state, userClub),
    [state, userClub]
  );

  const recentMoves = useMemo(() => buildRecentWorldMoves(state), [state]);

  const transferNews = useMemo(
    () =>
      state.news
        .filter((n) => n.category === 'transferencias')
        .slice(0, 8)
        .map((n) => ({
          id: n.id,
          title: sanitizeDisplayAmpersand(n.title),
          body: sanitizeDisplayAmpersand(n.body),
        })),
    [state.news]
  );

  const observedIds = useMemo(
    () => new Set<string>(state.shortlistPlayerIds ?? []),
    [state.shortlistPlayerIds]
  );

  const tabCounts: Record<HubTabId, number> = {
    adicionados: dataset.tabs.adicionados.length,
    propostas_enviadas: dataset.tabs.propostas_enviadas.length,
    propostas_recebidas: dataset.tabs.propostas_recebidas.length,
    lista_transferencias: dataset.tabs.lista_transferencias.length,
  };

  const displayedEntries = useMemo(
    () => sortHubEntries(dataset.tabs[activeTab], sortKey),
    [dataset.tabs, activeTab, sortKey]
  );

  const selectedEntry = useMemo(() => {
    const found = displayedEntries.find((e) => e.id === selectedEntryId);
    return found ?? displayedEntries[0] ?? null;
  }, [displayedEntries, selectedEntryId]);

  useEffect(() => {
    if (selectedEntry && selectedEntry.id !== selectedEntryId) {
      setSelectedEntryId(selectedEntry.id);
    }
  }, [selectedEntry, selectedEntryId]);

  const handleToggleObserved = useCallback(
    (playerId: string) => {
      if (!onToggleShortlist) return;
      const existed = observedIds.has(playerId);
      onToggleShortlist(playerId);
      notify(
        existed
          ? 'Atleta removido da lista de observação.'
          : 'Atleta adicionado à lista de observação.'
      );
    },
    [onToggleShortlist, observedIds, notify]
  );

  const handleToggleFavorite = useCallback(
    (playerId: string) => {
      setFavoriteIds((prev) => {
        const exists = prev.includes(playerId);
        notify(exists ? 'Removido dos favoritos.' : 'Marcado como favorito.');
        return exists ? prev.filter((id) => id !== playerId) : [...prev, playerId];
      });
    },
    [notify]
  );

  const handleOpenNegotiation = useCallback(
    (entry: TransferHubEntry) => {
      if (!windowMeta.isOpen) {
        notify('A janela de transferências está fechada.');
        return;
      }
      if (entry.isFreeAgent) {
        onSignFreeAgent(entry.player.id);
        return;
      }
      if (!entry.club) return;
      setSessionOutgoingIds((prev) =>
        prev.includes(entry.player.id) ? prev : [...prev, entry.player.id]
      );
      if (onNegotiateTransfer) {
        setNegTarget({ clubId: entry.club.id, player: entry.player });
      } else {
        onBuyPlayer(entry.club.id, entry.player.id);
      }
    },
    [windowMeta.isOpen, onSignFreeAgent, onNegotiateTransfer, onBuyPlayer, notify]
  );

  const handleCycleSort = useCallback(() => {
    setSortKey((prev) => {
      const next = SORT_SEQUENCE[(SORT_SEQUENCE.indexOf(prev) + 1) % SORT_SEQUENCE.length];
      notify(`Ordenação: ${getSortLabel(next)}`);
      return next;
    });
  }, [notify]);

  const canRemoveCurrent =
    activeTab === 'adicionados' &&
    Boolean(selectedEntry) &&
    Boolean(onToggleShortlist) &&
    !dataset.showingSuggestions &&
    observedIds.has(selectedEntry?.player.id ?? '');

  // Atalhos 100% PC (Mouse + Teclado)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        if (negTarget) setNegTarget(null);
        else if (showActionsModal) setShowActionsModal(false);
        else if (showSearchModal) setShowSearchModal(false);
        else if (showWorldModal) setShowWorldModal(false);
        else if (activeTab !== 'adicionados') setActiveTab('adicionados');
        return;
      }

      if (negTarget || showActionsModal || showSearchModal || showWorldModal) return;

      const lower = e.key.toLowerCase();
      if (e.key === 'ArrowDown' && displayedEntries.length > 0) {
        e.preventDefault();
        const idx = displayedEntries.findIndex((item) => item.id === selectedEntry?.id);
        setSelectedEntryId(displayedEntries[(idx + 1) % displayedEntries.length].id);
      } else if (e.key === 'ArrowUp' && displayedEntries.length > 0) {
        e.preventDefault();
        const idx = displayedEntries.findIndex((item) => item.id === selectedEntry?.id);
        setSelectedEntryId(
          displayedEntries[(idx - 1 + displayedEntries.length) % displayedEntries.length].id
        );
      } else if (lower === 'q') {
        setViewMode('transferencia');
      } else if (lower === 'e') {
        setViewMode('qualidades');
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        setOverviewPage(Number(e.key) - 1);
      } else if (lower === 's') {
        handleCycleSort();
      } else if (e.key === 'Delete' && canRemoveCurrent && selectedEntry) {
        handleToggleObserved(selectedEntry.player.id);
      } else if (lower === 'g') {
        setShowWorldModal(true);
      } else if (lower === 'f') {
        setShowSearchModal(true);
      } else if (e.key === 'Enter' && selectedEntry) {
        setShowActionsModal(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    displayedEntries,
    selectedEntry,
    negTarget,
    showActionsModal,
    showSearchModal,
    showWorldModal,
    canRemoveCurrent,
    handleCycleSort,
    handleToggleObserved,
  ]);

  return (
    <div className="relative flex flex-col text-white">
      {/* Feedback do motor ou toast local */}
      {(toast || actionFeedback) && (
        <div
          role="status"
          aria-live="polite"
          className="mb-3 rounded-[8px] border border-[#DC2626]/40 bg-[#1B1515]/95 px-4 py-2 text-xs font-semibold text-[#FECACA]"
        >
          {sanitizeDisplayAmpersand(toast ?? actionFeedback ?? '')}
        </div>
      )}

      {/* Grid Principal 3 Colunas (FIFA 19 Career Mode: 9 cols esquerda + 3 cols modelo 3D) */}
      <div className="grid grid-cols-1 gap-x-4 gap-y-4 lg:grid-cols-12">
        {/* Esquerda 9 Colunas: TopTabs + Tabela (7/12) + Cartão VISÃO GERAL (5/12) */}
        <div className="flex flex-col lg:col-span-9">
          <TransferHubTopTabs
            activeTab={activeTab}
            counts={tabCounts}
            windowMeta={windowMeta}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              setOverviewPage(0);
            }}
          />

          <div className="mt-2.5 grid flex-1 grid-cols-1 gap-3 md:grid-cols-12">
            <div className="md:col-span-7">
              <TransferHubTable
                entries={displayedEntries}
                activeTab={activeTab}
                selectedEntryId={selectedEntry?.id ?? ''}
                viewMode={viewMode}
                sortKey={sortKey}
                windowMeta={windowMeta}
                showingSuggestions={dataset.showingSuggestions}
                onSelectEntry={setSelectedEntryId}
                onOpenActions={(id) => {
                  setSelectedEntryId(id);
                  setShowActionsModal(true);
                }}
                onChangeViewMode={setViewMode}
                onSortColumn={(col: SortColumnId) => {
                  setSortKey((prev) => {
                    const next = toggleSortColumn(prev, col);
                    notify(`Ordenação: ${getSortLabel(next)}`);
                    return next;
                  });
                }}
                onOpenSearch={() => setShowSearchModal(true)}
              />
            </div>

            <div className="md:col-span-5">
              {selectedEntry ? (
                <TransferHubOverviewCard
                  entry={selectedEntry}
                  pageIndex={overviewPage}
                  onChangePage={setOverviewPage}
                />
              ) : (
                <div className="fifa-chamfer-panel flex min-h-[510px] items-center justify-center border border-white/[0.12] bg-[#141715]/90 p-6 text-center text-xs text-[#8E9691]">
                  Selecione um jogador na lista para visualizar a ficha completa.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Direita 3 Colunas: Modelo 3D Low-Poly Real (Player3DPreview fullBodyBorderless) */}
        <div className="relative flex min-h-[380px] flex-col items-center justify-end lg:col-span-3 lg:min-h-[600px]">
          {selectedEntry ? (
            <div className="relative h-full min-h-[380px] w-full lg:min-h-[590px]">
              <Suspense
                fallback={
                  <div className="flex h-full min-h-[380px] w-full items-center justify-center text-xs text-[#9EA6A1]">
                    Carregando modelo 3D...
                  </div>
                }
              >
                <Player3DPreview
                  player={selectedEntry.player}
                  clubPrimary={selectedEntry.clubPrimary}
                  clubSecondary={selectedEntry.clubSecondary}
                  clubId={selectedEntry.club?.id}
                  clubName={selectedEntry.clubName}
                  clubShortName={selectedEntry.clubShortName}
                  clubBadgePattern={selectedEntry.club?.badgePattern}
                  shirtNumber={selectedEntry.player.shirtNumber}
                  isCaptain={
                    selectedEntry.isOwnSquad && userClub.captainId === selectedEntry.player.id
                  }
                  fullBodyBorderless
                  className="h-full min-h-[380px] lg:min-h-[590px]"
                />
              </Suspense>
            </div>
          ) : (
            <div className="flex h-full min-h-[380px] w-full items-center justify-center text-xs text-[#8E9691]">
              Nenhum atleta selecionado
            </div>
          )}
        </div>
      </div>

      {/* Rodapé 100% PC com Linha de Status Financeiro + Botões com Keycaps */}
      <footer
        aria-label="Ações e controles de PC da Central de Transferências"
        className="mt-3 space-y-2.5 border-t border-white/[0.12] pt-2.5"
      >
        {selectedEntry && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="font-medium text-[#E5E9E7]">
              <span
                className="mr-2 inline-block h-2 w-2 rounded-full bg-[#DC2626]"
                aria-hidden="true"
              />
              <span className="tabular-nums">{buildStatusLine(selectedEntry)}</span>
            </p>
            <span className="hidden text-[11px] tabular-nums text-[#8E9691] sm:inline">
              Clube: {selectedEntry.clubName} · {selectedEntry.preferredFootPt} ·{' '}
              {selectedEntry.heightCm} cm/{selectedEntry.weightKg} kg
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/95">
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'adicionados') setActiveTab('adicionados');
                else notify('Você já está na aba principal da Central de Transferências.');
              }}
              className="flex items-center gap-1.5 rounded-[3px] border border-white/12 bg-white/[0.04] px-2.5 py-1.5 transition-colors hover:bg-white/10"
            >
              <span>Voltar</span>
              <kbd className="ml-0.5 rounded-[2px] border border-white/20 bg-[#101311] px-1 py-0.5 text-[9px] font-bold tabular-nums text-[#9EA6A1]">
                Esc
              </kbd>
            </button>

            <button
              type="button"
              disabled={!selectedEntry}
              onClick={() => setShowActionsModal(true)}
              className="flex items-center gap-1.5 rounded-[3px] border border-[#FCA5A5]/45 bg-gradient-to-r from-[#C0392B] to-[#991B1B] px-3 py-1.5 font-bold text-white transition-all hover:brightness-110 disabled:opacity-40"
            >
              <span>Exibir ações</span>
              <kbd className="ml-0.5 rounded-[2px] border border-white/30 bg-black/30 px-1 py-0.5 text-[9px] font-bold tabular-nums text-[#FECACA]">
                Enter
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleCycleSort}
              className="flex items-center gap-1.5 rounded-[3px] border border-white/12 bg-white/[0.04] px-2.5 py-1.5 transition-colors hover:bg-white/10"
            >
              <span>Ordenar ({getSortLabel(sortKey)})</span>
              <kbd className="ml-0.5 rounded-[2px] border border-white/20 bg-[#101311] px-1 py-0.5 text-[9px] font-bold tabular-nums text-[#9EA6A1]">
                S
              </kbd>
            </button>

            <button
              type="button"
              disabled={!canRemoveCurrent}
              onClick={() => {
                if (selectedEntry) handleToggleObserved(selectedEntry.player.id);
              }}
              className="flex items-center gap-1.5 rounded-[3px] border border-white/12 bg-white/[0.04] px-2.5 py-1.5 transition-colors hover:bg-white/10 disabled:opacity-35"
            >
              <span>Remover</span>
              <kbd className="ml-0.5 rounded-[2px] border border-white/20 bg-[#101311] px-1 py-0.5 text-[9px] font-bold tabular-nums text-[#9EA6A1]">
                Del
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setShowWorldModal(true)}
              className="flex items-center gap-1.5 rounded-[3px] border border-white/12 bg-white/[0.04] px-2.5 py-1.5 transition-colors hover:bg-white/10"
            >
              <span>Rede Mundial</span>
              <kbd className="ml-0.5 rounded-[2px] border border-white/20 bg-[#101311] px-1 py-0.5 text-[9px] font-bold tabular-nums text-[#9EA6A1]">
                G
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setShowSearchModal(true)}
              className="flex items-center gap-1.5 rounded-[3px] border border-white/12 bg-white/[0.04] px-2.5 py-1.5 transition-colors hover:bg-white/10"
            >
              <span>Procurar jogadores</span>
              <kbd className="ml-0.5 rounded-[2px] border border-white/20 bg-[#101311] px-1 py-0.5 text-[9px] font-bold tabular-nums text-[#9EA6A1]">
                F
              </kbd>
            </button>
          </div>

          {/* Botão discreto para abrir a aba clássica de Olheiros e Relatórios */}
          <button
            type="button"
            onClick={onOpenLegacyMarket}
            className="rounded-[3px] border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-[#9EA6A1] transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
          >
            Olheiros e Relatórios
          </button>
        </div>
      </footer>

      {/* Modais Contextuais */}
      {showActionsModal && selectedEntry && (
        <TransferHubActionsModal
          entry={selectedEntry}
          marketOpen={windowMeta.isOpen}
          isObserved={observedIds.has(selectedEntry.player.id)}
          isFavorite={favoriteIds.includes(selectedEntry.player.id)}
          onClose={() => setShowActionsModal(false)}
          onNegotiate={handleOpenNegotiation}
          onSignFreeAgent={onSignFreeAgent}
          onToggleObserved={handleToggleObserved}
          onToggleFavorite={handleToggleFavorite}
          onAcceptIncoming={onAcceptIncomingOffer}
          onCounterIncoming={onCounterIncomingOffer}
          onRejectIncoming={onRejectIncomingOffer}
          onRenewOwnPlayer={onRenewOwnPlayer}
        />
      )}

      {showSearchModal && (
        <TransferHubSearchModal
          allMarketEntries={dataset.allMarketEntries}
          observedIds={observedIds}
          marketOpen={windowMeta.isOpen}
          query={searchQuery}
          sectorFilter={sectorFilter}
          freeOnly={freeOnly}
          onChangeQuery={setSearchQuery}
          onChangeSector={setSectorFilter}
          onChangeFreeOnly={setFreeOnly}
          onSelectEntry={(entry) => {
            if (onToggleShortlist && !observedIds.has(entry.player.id)) {
              onToggleShortlist(entry.player.id);
            }
            setActiveTab('adicionados');
            setSelectedEntryId(entry.id);
          }}
          onToggleObserved={handleToggleObserved}
          onNegotiate={handleOpenNegotiation}
          onSignFreeAgent={onSignFreeAgent}
          onClose={() => setShowSearchModal(false)}
        />
      )}

      {showWorldModal && (
        <TransferHubWorldModal
          windowMeta={windowMeta}
          moves={recentMoves}
          transferNews={transferNews}
          onClose={() => setShowWorldModal(false)}
        />
      )}

      {/* Modal Real de Negociação do Prancheta */}
      {onNegotiateTransfer && (
        <NegotiationModal
          isOpen={Boolean(negTarget)}
          allState={state}
          userClub={userClub}
          sellerClub={
            negTarget ? state.clubs.find((c) => c.id === negTarget.clubId) ?? null : null
          }
          player={negTarget?.player ?? null}
          activeSession={state.transferSession ?? null}
          coachAppearance={state.coach.appearance}
          clubPrimary={userClub.colors.primary}
          economyMode={economyMode}
          onSubmitOffer={(params) => onNegotiateTransfer(params)}
          onSignLoanWithOption={onSignLoanWithOption}
          onClose={() => setNegTarget(null)}
        />
      )}
    </div>
  );
}
