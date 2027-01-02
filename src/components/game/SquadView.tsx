import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeDressingRoomSnapshot } from '../../game/clubLifeEngine';
import { computeDressingRoomHierarchy } from '../../game/deepSystems';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import { getTransferWindowStatus } from '../../game/marketDealsEngine';
import { getUserClub } from '../../game/simulationLoop';
import type {
  GameState,
  IndividualTrainingFocus,
  PlayerPosition,
  PlayerPromise,
  TeamMeetingTone,
} from '../../game/types';
import { POSITION_LABEL_PT, getPositionGroup } from '../../game/worldGenerator';
import { DeepAnalysisSection, SubTabStrip } from '../ui/PranchetaUI';
import { ClubCrest } from './ClubCrest';
import { ClubLifePanel } from './ClubLifePanel';
import { CloseCrossIcon } from './PranchetaIcons';
import { SquadDataCenter } from './SquadDataCenter';
import { SquadHubInspector } from './squadHub/SquadHubInspector';
import { SquadHubTable } from './squadHub/SquadHubTable';
import { OvrRingBadge } from './squadHub/StatusIcons';
import {
  buildClubSummary,
  buildUniqueShirtNumberMap,
  getAdjacentRowId,
  getNextSortState,
  mapPlayerToHubRow,
  normalizeSearchText,
  sanitizeDisplayAmpersand,
  sortSquadHubRows,
  type SortDirection,
  type SquadHubFilterMode,
  type SquadHubSortKey,
  type SquadHubTab,
} from './squadHub/squadHubAdapter';

export interface SquadViewProps {
  state: GameState;
  initialIntent?: (ScreenNavigationIntent & { nonce: number; playerId?: string }) | null;
  actionFeedback?: string | null;
  onRenewContract: (playerId: string, extraYears?: number, weeklyWage?: number) => void;
  onSellPlayer: (playerId: string) => void;
  onLoanPlayer?: (playerId: string, targetClubId: string) => void;
  onToggleLoanList?: (playerId: string) => void;
  onAcceptLoanOffer?: (offerId: string) => void;
  onRejectLoanOffer?: (offerId: string) => void;
  onStartPlayerConversation?: (playerId: string) => void;
  onAnswerConversation?: (conversationId: string, decision: 'accept' | 'decline') => void;
  onSetIndividualTraining?: (playerId: string, focus: IndividualTrainingFocus) => void;
  onSetPositionRetraining?: (playerId: string, targetPosition: PlayerPosition | null) => string;
  onCreateMentoringPair?: (mentorId: string, menteeId: string) => string;
  onRemoveMentoringPair?: (pairId: string) => void;
  onMedicalRiskDecision?: (playerId: string, mode: 'poupar' | 'intensivo' | 'sacrificio') => string;
  onRegisterPromise?: (playerId: string, kind: PlayerPromise['kind']) => string;
  onHoldTeamMeeting?: (tone: TeamMeetingTone) => string;
  onPraisePlayer?: (playerId: string) => void;
  onCriticizePlayer?: (playerId: string) => void;
  onReassignShirtNumber?: (playerId: string, chosenNumber: number) => void;
}

type DeepSquadTab = 'data_center' | 'dressing_room';

const HEADER_TABS: Array<{ id: SquadHubTab; label: string }> = [
  { id: 'status', label: 'Situação' },
  { id: 'stats', label: 'Estatísticas' },
];

export function SquadView({
  state,
  initialIntent,
  actionFeedback,
  onRenewContract,
  onSellPlayer,
  onLoanPlayer,
  onToggleLoanList,
  onAcceptLoanOffer,
  onRejectLoanOffer,
  onStartPlayerConversation,
  onAnswerConversation,
  onSetIndividualTraining,
  onSetPositionRetraining,
  onCreateMentoringPair,
  onRemoveMentoringPair,
  onMedicalRiskDecision,
  onRegisterPromise,
  onHoldTeamMeeting,
  onPraisePlayer,
  onCriticizePlayer,
  onReassignShirtNumber,
}: SquadViewProps) {
  const userClub = getUserClub(state);
  const marketOpen = getTransferWindowStatus(state.currentDay).isOpen;

  const [activeTab, setActiveTab] = useState<SquadHubTab>('status');
  const [filter, setFilter] = useState<SquadHubFilterMode>('ALL');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SquadHubSortKey>('position');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [selectedId, setSelectedId] = useState<string>(userClub.players[0]?.id ?? '');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [meetingDrawerOpen, setMeetingDrawerOpen] = useState(false);
  const [deepOpen, setDeepOpen] = useState(false);
  const [deepTab, setDeepTab] = useState<DeepSquadTab>('data_center');
  const deepSectionRef = useRef<HTMLDivElement | null>(null);

  // Toast discreto e dispensável (não empurra o layout)
  const [localToast, setLocalToast] = useState<string | null>(null);
  const [dismissedActionFeedback, setDismissedActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (actionFeedback !== dismissedActionFeedback) {
      setDismissedActionFeedback(null);
    }
  }, [actionFeedback, dismissedActionFeedback]);

  useEffect(() => {
    if (!localToast) return;
    const timer = window.setTimeout(() => setLocalToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [localToast]);

  const activeToastMessage =
    localToast || (actionFeedback && actionFeedback !== dismissedActionFeedback ? actionFeedback : null);

  const dismissToast = () => {
    setLocalToast(null);
    if (actionFeedback) setDismissedActionFeedback(actionFeedback);
  };

  const clubSummary = useMemo(() => buildClubSummary(userClub), [userClub]);
  const starterSet = useMemo(() => new Set(userClub.startingIds), [userClub.startingIds]);
  const hierarchy = useMemo(() => computeDressingRoomHierarchy(userClub), [userClub]);
  const dressingRoom = useMemo(
    () => computeDressingRoomSnapshot(userClub, state.currentDay, state.lastTeamMeetingDay),
    [userClub, state.currentDay, state.lastTeamMeetingDay]
  );

  const openConvByPlayerId = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of state.conversations ?? []) {
      if (!c.resolved) {
        map.set(c.playerId, (map.get(c.playerId) ?? 0) + 1);
      }
    }
    return map;
  }, [state.conversations]);

  const activePromisesByPlayerId = useMemo(() => {
    const map = new Map<string, number>();
    for (const pr of state.activePromises ?? []) {
      if (pr.status === 'ativa') {
        map.set(pr.playerId, (map.get(pr.playerId) ?? 0) + 1);
      }
    }
    return map;
  }, [state.activePromises]);

  const expiringPlayers = useMemo(
    () =>
      userClub.players
        .filter((p) => p.contractYears <= 1)
        .sort((a, b) => b.overall - a.overall),
    [userClub.players]
  );

  const shirtNumberMap = useMemo(
    () => buildUniqueShirtNumberMap(userClub.players, starterSet),
    [userClub.players, starterSet]
  );

  const allRows = useMemo(
    () =>
      userClub.players.map((player, index) =>
        mapPlayerToHubRow({
          player,
          index,
          shirtNumberOverride: shirtNumberMap.get(player.id),
          club: userClub,
          state,
          starterSet,
          clubAvgOverall: clubSummary.averageOvr,
          openConvCount: openConvByPlayerId.get(player.id) ?? 0,
          activePromisesCount: activePromisesByPlayerId.get(player.id) ?? 0,
        })
      ),
    [
      userClub,
      state,
      starterSet,
      shirtNumberMap,
      clubSummary.averageOvr,
      openConvByPlayerId,
      activePromisesByPlayerId,
    ]
  );

  const counts = useMemo(() => {
    let injuredOrSuspended = 0;
    let youth = 0;
    let negotiable = 0;
    for (const p of userClub.players) {
      if (p.injuredDays > 0 || p.suspensionMatches > 0) injuredOrSuspended += 1;
      if (p.age <= 21) youth += 1;
      if (p.loanListed || p.transferListed || !starterSet.has(p.id)) negotiable += 1;
    }
    return {
      all: userClub.players.length,
      starters: starterSet.size,
      expiring: expiringPlayers.length,
      injuredOrSuspended,
      negotiable,
      youth,
      gk: clubSummary.gkCount,
      def: clubSummary.defCount,
      mid: clubSummary.midCount,
      fwd: clubSummary.fwdCount,
    };
  }, [userClub.players, starterSet, expiringPlayers.length, clubSummary]);

  const filteredAndSortedRows = useMemo(() => {
    const q = normalizeSearchText(search.trim());
    const filtered = allRows.filter((row) => {
      const p = row.player;
      if (filter === 'STARTERS' && !row.isStarter) return false;
      if (
        (filter === 'GK' || filter === 'DEF' || filter === 'MID' || filter === 'FWD') &&
        getPositionGroup(p.position) !== filter
      ) {
        return false;
      }
      if (filter === 'AVAILABLE' && (p.injuredDays > 0 || p.suspensionMatches > 0)) return false;
      if (filter === 'INJURED' && p.injuredDays === 0 && p.suspensionMatches === 0) return false;
      if (filter === 'EXPIRING' && p.contractYears > 1) return false;
      if (filter === 'YOUTH' && p.age > 21) return false;
      if (filter === 'NEGOTIABLE' && !p.loanListed && !p.transferListed && row.isStarter) {
        return false;
      }
      if (q) {
        const matchName = normalizeSearchText(p.name).includes(q);
        const matchShort = normalizeSearchText(p.shortName).includes(q);
        const matchPos = normalizeSearchText(POSITION_LABEL_PT[p.position]).includes(q);
        const matchNat = normalizeSearchText(p.nationality).includes(q);
        if (!matchName && !matchShort && !matchPos && !matchNat) return false;
      }
      return true;
    });

    return sortSquadHubRows(filtered, sortKey, sortDirection);
  }, [allRows, filter, search, sortKey, sortDirection]);

  const selectedRow = useMemo(
    () =>
      allRows.find((r) => r.player.id === selectedId) ??
      filteredAndSortedRows[0] ??
      allRows[0] ??
      null,
    [allRows, filteredAndSortedRows, selectedId]
  );

  // Atalhos vindos do Gabinete / Caixa de Entrada
  useEffect(() => {
    if (!initialIntent) return;
    if (initialIntent.squadFilter) {
      setFilter(initialIntent.squadFilter);
      if (initialIntent.squadFilter === 'EXPIRING' && expiringPlayers.length > 0) {
        setSelectedId((prev) =>
          expiringPlayers.some((p) => p.id === prev) ? prev : expiringPlayers[0].id
        );
      }
    }
    if (initialIntent.playerId && userClub.players.some((p) => p.id === initialIntent.playerId)) {
      setSelectedId(initialIntent.playerId);
    }
    if (initialIntent.squadTab) {
      if (initialIntent.squadTab === 'atributos') setActiveTab('attributes');
      else if (initialIntent.squadTab === 'desempenho' || initialIntent.squadTab === 'historico') {
        setActiveTab('stats');
      } else if (initialIntent.squadTab === 'conversas') {
        setActiveTab('status');
        const firstOpenConv = (state.conversations ?? []).find((c) => !c.resolved);
        if (firstOpenConv) setSelectedId(firstOpenConv.playerId);
      } else if (initialIntent.squadTab === 'situacao') {
        setActiveTab(initialIntent.squadFilter === 'EXPIRING' ? 'financial' : 'status');
      }
    } else if (initialIntent.squadFilter === 'EXPIRING') {
      setActiveTab('financial');
    }
    if (initialIntent.squadSortBy) {
      const mappedSort: Record<string, SquadHubSortKey> = {
        position: 'position',
        overall: 'overall',
        age: 'age',
        stamina: 'stamina',
        goals: 'contributions',
      };
      const targetKey = mappedSort[initialIntent.squadSortBy] ?? 'position';
      setSortKey(targetKey);
      setSortDirection(
        targetKey === 'overall' || targetKey === 'stamina' || targetKey === 'contributions'
          ? 'desc'
          : 'asc'
      );
    }
    setMobileSheetOpen(false);
  }, [initialIntent?.nonce]);

  // Navegação por teclado (↑ / ↓) idêntica ao SquadHub.tsx
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedId((prev) => getAdjacentRowId(filteredAndSortedRows, prev, 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedId((prev) => getAdjacentRowId(filteredAndSortedRows, prev, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredAndSortedRows]);

  const handleSort = useCallback(
    (clickedKey: SquadHubSortKey) => {
      const next = getNextSortState(sortKey, sortDirection, clickedKey);
      setSortKey(next.key);
      setSortDirection(next.direction);
    },
    [sortKey, sortDirection]
  );

  const handleSelectPlayer = useCallback((playerId: string) => {
    setSelectedId(playerId);
    setMobileSheetOpen(true);
  }, []);

  const toggleDeepAnalysis = useCallback(() => {
    setDeepOpen((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => {
          deepSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
      return next;
    });
  }, []);

  return (
    <div className="space-y-4">
      {/* PALCO SQUAD HUB — 100% fiel ao layout de 3 zonas de SquadHub.tsx */}
      <div
        className="relative flex min-h-[620px] w-full flex-col overflow-hidden rounded-[12px] text-[#f4f5f7] select-none lg:h-[calc(100dvh-96px)]"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 62% 10%, rgba(44, 54, 46, 0.42) 0%, rgba(21, 24, 22, 0.94) 55%, #111412 100%)',
        }}
      >
        {/* Faixas sutis diagonais de iluminação de estúdio (do protótipo) */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(125deg, transparent 0%, rgba(255,255,255,0.03) 26%, transparent 45%, rgba(255,255,255,0.025) 68%, transparent 86%)',
          }}
          aria-hidden="true"
        />

        {/* Toast discreto e dispensável (não empurra o layout) */}
        {activeToastMessage && (
          <div
            role="status"
            className="fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-3 rounded-[10px] border border-[#28d157]/40 bg-[#121614]/95 px-4 py-2.5 text-xs font-semibold text-[#d1fae5] shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#28d157]" aria-hidden="true" />
            <span className="leading-snug">{sanitizeDisplayAmpersand(activeToastMessage)}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dispensar aviso"
              className="focus-ring ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-white/60 hover:bg-white/10 hover:text-white"
            >
              <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        )}

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          {/* TOPO: SquadHeader idêntico ao protótipo */}
          <header className="flex w-full shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 pt-4 pb-3 xl:flex-nowrap sm:px-5 lg:px-6">
            {/* Esquerda: Elenco + Central de Elenco + divisor + 4 abas com sublinhado branco */}
            <div className="flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-2 xl:w-auto xl:flex-nowrap lg:gap-6">
              <div className="flex shrink-0 items-baseline gap-2.5">
                <span className="text-[16px] font-medium leading-none text-[#9598a0] lg:text-[18px]">
                  Elenco
                </span>
                <h1 className="text-[18px] font-bold leading-none tracking-tight text-white lg:text-[21px]">
                  Central de Elenco
                </h1>
              </div>

              <div className="hidden h-7 w-[1px] shrink-0 bg-white/15 sm:block" aria-hidden="true" />

              <nav
                aria-label="Seções do elenco"
                className="no-scrollbar flex w-full items-center gap-4 overflow-x-auto sm:w-auto lg:gap-6"
              >
                <div className="flex items-center gap-4 lg:gap-6" role="tablist">
                  {HEADER_TABS.map((tab) => {
                    const isActive =
                      tab.id === 'stats'
                        ? activeTab === 'stats'
                        : activeTab !== 'stats';
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative cursor-pointer whitespace-nowrap pb-1.5 text-[13.5px] transition-colors sm:text-[14px] lg:text-[15px] ${
                          isActive
                            ? 'font-semibold text-white'
                            : 'font-medium text-[#92959d] hover:text-white/85'
                        }`}
                      >
                        {tab.label}
                        {isActive && (
                          <span className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-white" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </nav>
            </div>

            {/* Direita: Botões discretos (Reunião / Análise) + Cápsula Escura Clube + Setores + OVR Ring */}
            <div className="ml-auto flex shrink-0 items-center gap-2.5 sm:ml-0">
              {onHoldTeamMeeting && (
                <button
                  type="button"
                  onClick={() => setMeetingDrawerOpen((prev) => !prev)}
                  className={`focus-ring rounded-[8px] border px-2.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                    meetingDrawerOpen
                      ? 'border-white/30 bg-white text-[#121316] font-semibold'
                      : 'border-white/[0.08] bg-[#101113]/80 text-[#c5c8d0] hover:border-white/20 hover:text-white'
                  }`}
                >
                  Reunião
                </button>
              )}

              <button
                type="button"
                onClick={toggleDeepAnalysis}
                className={`focus-ring rounded-[8px] border px-2.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                  deepOpen
                    ? 'border-white/30 bg-white text-[#121316] font-semibold'
                    : 'border-white/[0.08] bg-[#101113]/80 text-[#c5c8d0] hover:border-white/20 hover:text-white'
                }`}
              >
                Análise Avançada
              </button>

              {/* Cápsula escura idêntica ao SquadHeader.tsx com NOSSO ClubCrest */}
              <div className="hidden shrink-0 items-center gap-3.5 rounded-[10px] border border-white/[0.08] bg-[#101113]/90 px-3.5 py-2 sm:flex">
                <ClubCrest
                  shortName={userClub.shortName}
                  colors={userClub.colors}
                  pattern={userClub.badgePattern}
                  shape={userClub.badgeShape}
                  tier={userClub.tier}
                  size="sm"
                  clubName={userClub.name}
                />

                <div className="grid grid-cols-2 gap-x-3.5 gap-y-0.5 text-[11.5px] tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38bdf8]" />
                    <span className="font-medium text-[#8d9199]">ATA</span>
                    <span className="font-semibold text-white">{clubSummary.fwdCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6366f1]" />
                    <span className="font-medium text-[#8d9199]">DEF</span>
                    <span className="font-semibold text-white">{clubSummary.defCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22c55e]" />
                    <span className="font-medium text-[#8d9199]">MEI</span>
                    <span className="font-semibold text-white">{clubSummary.midCount}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#eab308]" />
                    <span className="font-medium text-[#8d9199]">GOL</span>
                    <span className="font-semibold text-white">{clubSummary.gkCount}</span>
                  </div>
                </div>

                <OvrRingBadge averageOvr={clubSummary.averageOvr} />
              </div>
            </div>
          </header>

          {/* Popover discreto de Reunião de Elenco (quando acionado no header) */}
          {meetingDrawerOpen && onHoldTeamMeeting && (
            <div className="mx-4 mb-2 shrink-0 rounded-[12px] border border-white/[0.1] bg-[#101113]/95 px-4 py-3 text-xs sm:mx-5 lg:mx-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[#c5c8d0]">
                  <strong className="text-white">Reunião de Elenco</strong> · Clima:{' '}
                  <span className="text-white">{dressingRoom.moodLabel}</span> ·{' '}
                  {dressingRoom.canHoldMeeting
                    ? 'Disponível agora'
                    : `Próxima em ${dressingRoom.daysUntilNextMeeting} dia(s)`}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['apoiar', 'Apoiar Grupo'],
                      ['cobrar', 'Cobrar Foco'],
                      ['unir_decisao', 'Pacto Decisivo'],
                    ] as const
                  ).map(([tone, label]) => (
                    <button
                      key={tone}
                      type="button"
                      disabled={!dressingRoom.canHoldMeeting}
                      onClick={() => {
                        setLocalToast(onHoldTeamMeeting(tone));
                        setMeetingDrawerOpen(false);
                      }}
                      className="focus-ring rounded-[8px] border border-white/[0.12] bg-white/[0.06] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-white hover:text-[#121316] disabled:opacity-40"
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setMeetingDrawerOpen(false)}
                    aria-label="Fechar reunião"
                    className="focus-ring inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[#9b9fa7] hover:bg-white/10 hover:text-white"
                  >
                    <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* CORPO PRINCIPAL 3 COLUNAS IDÊNTICO AO SquadHub.tsx */}
          <main className="flex min-h-0 flex-1 flex-col gap-4 px-4 pt-1 pb-5 sm:px-5 lg:flex-row lg:gap-5 lg:px-6">
            {/* Coluna 1: Tabela FIFA */}
            <SquadHubTable
              rows={filteredAndSortedRows}
              selectedId={selectedRow?.player.id ?? ''}
              onSelectPlayer={handleSelectPlayer}
              sortKey={sortKey}
              sortDirection={sortDirection}
              onSort={handleSort}
              filter={filter}
              onFilterChange={setFilter}
              search={search}
              onSearchChange={setSearch}
              clubPrimary={userClub.colors.primary}
              clubSecondary={userClub.colors.secondary}
              counts={counts}
            />

            {/* Coluna 2 (Card Central) + Coluna 3 (NOSSO Player3DPreview Low-Poly) */}
            {selectedRow && (
              <div
                className={
                  mobileSheetOpen
                    ? 'fixed inset-0 z-40 flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#121315] p-3 lg:static lg:inset-auto lg:z-auto lg:overflow-visible lg:bg-transparent lg:p-0'
                    : 'flex min-h-0 flex-1'
                }
              >
                <SquadHubInspector
                  row={selectedRow}
                  club={userClub}
                  state={state}
                  marketOpen={marketOpen}
                  activeTab={activeTab}
                  onSelectTab={setActiveTab}
                  onRenewContract={onRenewContract}
                  onSellPlayer={onSellPlayer}
                  onLoanPlayer={onLoanPlayer}
                  onToggleLoanList={onToggleLoanList}
                  onAcceptLoanOffer={onAcceptLoanOffer}
                  onRejectLoanOffer={onRejectLoanOffer}
                  onStartPlayerConversation={onStartPlayerConversation}
                  onAnswerConversation={onAnswerConversation}
                  onSetIndividualTraining={onSetIndividualTraining}
                  onSetPositionRetraining={onSetPositionRetraining}
                  onCreateMentoringPair={onCreateMentoringPair}
                  onRemoveMentoringPair={onRemoveMentoringPair}
                  onMedicalRiskDecision={onMedicalRiskDecision}
                  onRegisterPromise={onRegisterPromise}
                  onPraisePlayer={onPraisePlayer}
                  onCriticizePlayer={onCriticizePlayer}
                  onReassignShirtNumber={onReassignShirtNumber}
                  onInlineFeedback={setLocalToast}
                  onCloseMobileSheet={
                    mobileSheetOpen ? () => setMobileSheetOpen(false) : undefined
                  }
                />
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Camada 3 sob demanda (Análise Avançada: Central de Dados / Comparador e Painel CT/Vestiário) */}
      {deepOpen && (
        <div ref={deepSectionRef}>
          <DeepAnalysisSection
            title="Análise Avançada do Elenco, Comparador e CT"
            summary={`Harmonia ${hierarchy.harmonyScore}% · Central de Dados, Comparador, Mentoria, Retreino e DM`}
            count={
              expiringPlayers.length > 0
                ? `${expiringPlayers.length} vencendo`
                : `${userClub.players.length} atletas`
            }
            open={deepOpen}
            onOpenChange={setDeepOpen}
          >
            <div className="space-y-3.5">
              <SubTabStrip<DeepSquadTab>
                ariaLabel="Abas da análise avançada do elenco"
                activeId={deepTab}
                onChange={setDeepTab}
                items={[
                  {
                    id: 'data_center',
                    label: 'Central de Dados e Comparador',
                    count: expiringPlayers.length > 0 ? expiringPlayers.length : undefined,
                  },
                  {
                    id: 'dressing_room',
                    label: 'Vestiário, Mentoria e DM',
                    count: hierarchy.warnings.length > 0 ? hierarchy.warnings.length : undefined,
                  },
                ]}
              />

              {deepTab === 'data_center' ? (
                <SquadDataCenter
                  state={state}
                  club={userClub}
                  selectedPlayerId={selectedRow?.player.id ?? selectedId}
                  onSelectPlayer={(p) => setSelectedId(p.id)}
                  onRenewContract={(pid) => onRenewContract(pid)}
                  onSellPlayer={onSellPlayer}
                  onToggleLoanList={onToggleLoanList}
                  onStartPlayerConversation={onStartPlayerConversation}
                  onSetIndividualTraining={onSetIndividualTraining}
                  initialExpiringOnly={initialIntent?.squadFilter === 'EXPIRING'}
                />
              ) : onSetPositionRetraining &&
                onCreateMentoringPair &&
                onRemoveMentoringPair &&
                onMedicalRiskDecision &&
                onRegisterPromise &&
                onHoldTeamMeeting ? (
                <ClubLifePanel
                  state={state}
                  club={userClub}
                  onSetPositionRetraining={onSetPositionRetraining}
                  onCreateMentoringPair={onCreateMentoringPair}
                  onRemoveMentoringPair={onRemoveMentoringPair}
                  onMedicalRiskDecision={onMedicalRiskDecision}
                  onRegisterPromise={onRegisterPromise}
                  onHoldTeamMeeting={onHoldTeamMeeting}
                />
              ) : (
                <p className="py-4 text-center text-xs text-white/55">
                  Dinâmica completa de vestiário disponível durante a carreira ativa.
                </p>
              )}
            </div>
          </DeepAnalysisSection>
        </div>
      )}
    </div>
  );
}
