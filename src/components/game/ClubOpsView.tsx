import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCheck,
  Clock,
  GraduationCap,
  Pencil,
  RefreshCw,
  Star,
  UserPlus,
  Users,
} from 'lucide-react';
import { computeMatchdayGateRevenue, evaluateSquadNeeds, type SimClub } from '../../sim';
import { evaluateCareerClubFinances } from '../../game/clubFinanceCycle';
import {
  SCOUTING_ASSIGNMENTS,
  runScoutingAssignment,
  searchGlobalTransferMarket,
} from '../../game/cm16Systems';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import {
  TRAINING_INTENSITY_EFFECTS,
  TRAINING_MICROCYCLE_CATALOG,
  generateScoutReport,
} from '../../game/deepSystems';
import {
  buildDeadlineDayOpportunities,
  formatTransferWindowHeadline,
  getTransferWindowStatus,
} from '../../game/marketDealsEngine';
import {
  YOUTH_SCOUTING_REGIONS,
  formatAcademyPotentialObservation,
  formatCurrencyShortBRL,
  getFacilityUpgradeCost,
  getUserClub,
  observeAcademyPotentialRange,
} from '../../game/simulationLoop';
import type {
  BoardFavorKind,
  GameState,
  NewsCategory,
  OnboardingProgressState,
  Player,
  PlayerPosition,
  ScoutingAssignmentId,
  ScoutingRegionId,
  TrainingFocus,
} from '../../game/types';
import {
  POSITION_LABEL_PT,
  STAFF_ROLE_LABELS,
  formatCareerDate,
} from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import { ClubEditorModal } from './ClubEditorModal';
import {
  FinanceDataPanel,
  ManagerMarketDataTable,
  ScoutingDataTable,
  TrainingDataTable,
} from './ClubOpsDataTables';
import { MarketComparisonCenter } from './MarketComparisonCenter';
import { MercadoRaizSection } from './MercadoRaizSection';
import { NegotiationModal } from './NegotiationModal';
import {
  BoardTableIcon,
  ClubOfficeIcon,
  ContractPenIcon,
  FinanceVaultIcon,
  InboxEnvelopeIcon,
  PressMicIcon,
  ScoutGlassIcon,
  SocialFeedIcon,
  TrainingConeIcon,
  TransferArrowsIcon,
} from './PranchetaIcons';

interface ClubOpsViewProps {
  state: GameState;
  initialIntent?: (ScreenNavigationIntent & { nonce: number }) | null;
  onSetTrainingFocus: (focus: TrainingFocus) => void;
  onSetTrainingIntensity?: (intensity: 'leve' | 'media' | 'alta') => void;
  onSetTicketPrice?: (price: number) => void;
  onRepayDebt?: (amount: number) => void;
  onTakeCredit?: (amount: number) => void;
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
  onSetScoutingAssignment?: (assignmentId: ScoutingAssignmentId) => void;
  onHireStaff?: (staffId: string) => void;
  onUpgradeFacility?: (facilityKey: 'stadiumLevel' | 'ctLevel' | 'medicalLevel' | 'youthLevel') => void;
  onRequestBoardFavor?:
    | ((kind: BoardFavorKind) => void)
    | ((kind: 'budget' | 'medical' | 'scout') => void);
  onScoutYouth?: () => void;
  onStartYouthScoutMission?: (regionId: ScoutingRegionId) => void;
  onCancelYouthScoutMission?: (assignmentId: string) => void;
  onPromoteYouth: (youthId: string) => void;
  onAnswerPress: (optionId: string) => void;
  onMarkNewsRead: () => void;
  onAcceptManagerJob?: (openingId: string) => void;
  onApplyManagerJob?: (openingId: string) => void;
  onCompleteManagerInterview?: (openingId: string, selectedOptionIds: string[]) => void;
  onRefreshManagerMarket?: () => void;
  onApplyEditorState?: (nextState: GameState, feedback: string) => void;
  onSignBosman?: (fromClubId: string, playerId: string, weeklyWage?: number) => string;
  onSignLoanWithOption?: (
    fromClubId: string,
    playerId: string,
    opts: { loanFee: number; buyOptionFee: number }
  ) => string;
  onExerciseLoanOption?: (loanId: string) => string;
  onRenewOwnPlayer?: (playerId: string) => void;
  onOnboardingEvent?: (patch: Partial<OnboardingProgressState>) => void;
  actionFeedback: string | null;
  economyMode?: boolean;
}

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

export function ClubOpsView({
  state,
  initialIntent,
  onSetTrainingFocus,
  onSetTrainingIntensity,
  onSetTicketPrice,
  onRepayDebt,
  onTakeCredit,
  onSignFreeAgent,
  onBuyPlayer,
  onNegotiateTransfer,
  onToggleShortlist,
  onSetScoutingAssignment,
  onHireStaff,
  onUpgradeFacility,
  onRequestBoardFavor,
  onScoutYouth,
  onStartYouthScoutMission,
  onCancelYouthScoutMission,
  onPromoteYouth,
  onAnswerPress,
  onMarkNewsRead,
  onAcceptManagerJob,
  onApplyManagerJob,
  onCompleteManagerInterview,
  onRefreshManagerMarket,
  onApplyEditorState,
  onSignBosman,
  onSignLoanWithOption,
  onExerciseLoanOption,
  onRenewOwnPlayer,
  onOnboardingEvent,
  actionFeedback,
  economyMode = false,
}: ClubOpsViewProps) {
  const userClub = getUserClub(state);
  const [sectionTab, setSectionTab] = useState<
    'news' | 'transfers' | 'training_youth' | 'staff' | 'finance' | 'board_press'
  >('news');
  const [newsFilter, setNewsFilter] = useState<'ALL' | NewsCategory>('ALL');
  const [marketTab, setMarketTab] = useState<'global' | 'shortlist' | 'scouting' | 'free' | 'clubs'>('global');
  const [rivalClubId, setRivalClubId] = useState<string>(
    state.clubs.find((c) => c.id !== userClub.id)?.id ?? ''
  );
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<PlayerPosition | 'ALL'>('ALL');
  const [minOvrFilter, setMinOvrFilter] = useState<number>(0);
  const [maxAgeFilter, setMaxAgeFilter] = useState<number>(0);
  const [maxPriceFilter, setMaxPriceFilter] = useState<number>(0);
  const [expiringOnly, setExpiringOnly] = useState<boolean>(false);
  const [globalSort, setGlobalSort] = useState<'overall' | 'potential' | 'price_asc' | 'age_asc'>('overall');
  const [negTarget, setNegTarget] = useState<{ clubId: string; player: Player } | null>(null);
  const [scoutTarget, setScoutTarget] = useState<Player | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const transferWindow = useMemo(
    () => getTransferWindowStatus(state.currentDay),
    [state.currentDay]
  );
  const marketOpen = transferWindow.isOpen;
  const closedMarketTitle = 'Janela de transferências fechada';
  const openNegotiation = (clubId: string, player: Player) => {
    if (!marketOpen) return;
    setNegTarget({ clubId, player });
  };
  const deadlineDeals = useMemo(() => buildDeadlineDayOpportunities(state), [state]);
  const clubScoutRating = userClub.staff?.find((s) => s.role === 'olheiro')?.rating ?? 68;
  const activeAssignmentId: ScoutingAssignmentId =
    state.activeScoutingAssignment ?? 'promessas_sub21';
  const shortlistCount = (state.shortlistPlayerIds ?? []).length;

  useEffect(() => {
    if (!initialIntent) return;
    if (initialIntent.clubOpsTab) {
      setSectionTab(initialIntent.clubOpsTab);
    }
    if (initialIntent.clubOpsMarketTab) {
      setMarketTab(initialIntent.clubOpsMarketTab);
    }
  }, [initialIntent?.nonce]);

  useEffect(() => {
    if (!negTarget) return;
    const stillAtRival = state.clubs
      .find((c) => c.id === negTarget.clubId)
      ?.players.some((p) => p.id === negTarget.player.id);
    if (!stillAtRival) {
      setNegTarget(null);
    }
  }, [state.clubs, negTarget]);

  useEffect(() => {
    if (marketTab === 'scouting' || search.trim().length > 0) {
      onOnboardingEvent?.({ marketNeedIdentified: true, marketSearched: true });
    }
  }, [marketTab, search, onOnboardingEvent]);

  useEffect(() => {
    if (scoutTarget || negTarget) {
      onOnboardingEvent?.({ costAnalyzed: true });
    }
  }, [scoutTarget, negTarget, onOnboardingEvent]);

  const rivalClubs = useMemo(
    () => state.clubs.filter((c) => c.id !== userClub.id),
    [state.clubs, userClub.id]
  );

  const selectedRival = useMemo(
    () => rivalClubs.find((c) => c.id === rivalClubId) ?? rivalClubs[0],
    [rivalClubs, rivalClubId]
  );

  const freeAgentList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.freeAgents
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          POSITION_LABEL_PT[p.position].toLowerCase().includes(q)
      )
      .sort((a, b) => b.overall - a.overall);
  }, [state.freeAgents, search]);

  const rivalPlayers = useMemo(() => {
    if (!selectedRival) return [];
    const q = search.trim().toLowerCase();
    return selectedRival.players
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          POSITION_LABEL_PT[p.position].toLowerCase().includes(q)
      )
      .sort((a, b) => b.overall - a.overall);
  }, [selectedRival, search]);

  const globalMarketRows = useMemo(
    () =>
      searchGlobalTransferMarket(state, {
        query: search,
        position: posFilter,
        minOverall: minOvrFilter > 0 ? minOvrFilter : undefined,
        maxAge: maxAgeFilter > 0 ? maxAgeFilter : undefined,
        maxPrice: maxPriceFilter > 0 ? maxPriceFilter : undefined,
        contractExpiringOnly: expiringOnly,
        shortlistOnly: marketTab === 'shortlist',
        sortBy: globalSort,
      }),
    [state, search, posFilter, minOvrFilter, maxAgeFilter, maxPriceFilter, expiringOnly, marketTab, globalSort]
  );

  const scoutAssignmentHits = useMemo(
    () => runScoutingAssignment(state, activeAssignmentId),
    [state, activeAssignmentId]
  );

  const filteredNews = useMemo(
    () => state.news.filter((n) => newsFilter === 'ALL' || n.category === newsFilter),
    [state.news, newsFilter]
  );

  const weeklyWages = userClub.players.reduce((s, p) => s + p.weeklyWage, 0);
  const financeBooks = useMemo(() => evaluateCareerClubFinances(userClub), [userClub]);
  const squadNeeds = useMemo(
    () => evaluateSquadNeeds(userClub as unknown as SimClub),
    [userClub]
  );
  const activeNeg = state.transferNegotiation ?? null;
  const activeNegClub = activeNeg
    ? state.clubs.find((c) => c.id === activeNeg.clubId)
    : null;
  const activeNegPlayer = activeNegClub?.players.find(
    (p) => p.id === activeNeg?.playerId
  );

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Sub-navigation tabs — EA FC / Console Clean */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] px-1 pb-1 sm:gap-4 sm:pb-0">
        <nav
          role="tablist"
          aria-label="Áreas de gestão do clube"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:flex-nowrap sm:gap-6 sm:overflow-x-auto"
        >
          {([
            { id: 'news', label: `Notícias (${state.news.filter((n) => !n.read).length})` },
            { id: 'transfers', label: 'Transferências' },
            { id: 'training_youth', label: 'Treino e Base' },
            { id: 'staff', label: 'Comissão Técnica' },
            { id: 'finance', label: 'Finanças e Obras' },
            { id: 'board_press', label: 'Diretoria e Imprensa' },
          ] as const).map((t) => {
            const active = sectionTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSectionTab(t.id)}
                className={`focus-ring relative -mb-px inline-flex min-h-[40px] shrink-0 items-center border-b-2 whitespace-nowrap pb-1.5 text-xs transition-colors sm:min-h-[36px] sm:pb-2 sm:text-sm ${
                  active
                    ? 'border-white font-bold text-white'
                    : 'border-transparent font-medium text-white/45 hover:text-white/80'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-3 pb-1.5 sm:pb-2">
          {onApplyEditorState && (
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-[9px] border border-[#FFC53D]/35 bg-[#FFC53D]/10 px-2.5 py-1 text-xs font-bold text-[#FFC53D] hover:bg-[#FFC53D]/20 sm:min-h-[32px]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Editor Prancheta</span>
            </button>
          )}
          <div className="hidden text-xs tabular-nums text-white/55 sm:block">
            Saldo:{' '}
            <strong className="font-display text-base font-bold text-white">
              {formatCurrencyShortBRL(userClub.budget)}
            </strong>
          </div>
        </div>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className="rounded-[10px] border border-[#6CC4F5]/30 bg-[#6CC4F5]/10 px-3.5 py-2 text-xs font-semibold text-[#6CC4F5] sm:px-4 sm:py-2.5"
        >
          {sanitizeUiText(actionFeedback)}
        </div>
      )}

      {/* 1. News Inbox */}
      {sectionTab === 'news' && (
        <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <InboxEnvelopeIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
              <h1 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Central de Notícias
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar notícias por categoria"
                value={newsFilter}
                onChange={(e) => setNewsFilter(e.target.value as 'ALL' | NewsCategory)}
                className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-3 py-1.5 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value="ALL">Todas as categorias</option>
                <option value="clube">Clube</option>
                <option value="transferencias">Transferências</option>
                <option value="competicoes">Competições</option>
                <option value="imprensa">Imprensa</option>
                <option value="diretoria">Diretoria</option>
                <option value="lesoes">Lesões</option>
                <option value="torcida">Torcida</option>
                <option value="selecao">Seleção</option>
              </select>

              <button
                type="button"
                onClick={onMarkNewsRead}
                className="focus-ring inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Marcar lidas</span>
              </button>
            </div>
          </div>

          <div className="mt-2 divide-y divide-white/[0.06]">
            {filteredNews.length === 0 ? (
              <p className="py-8 text-center text-xs text-white/50">
                Nenhuma notícia nesta categoria.
              </p>
            ) : (
              filteredNews.map((item) => (
                <article
                  key={item.id}
                  className={`py-3.5 text-xs ${
                    item.read ? '' : 'border-l-2 border-[#6CC4F5] pl-3'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-white/50">
                    <span className="font-semibold uppercase tracking-[0.1em] text-[#6CC4F5]">
                      {item.category}
                    </span>
                    <span className="tabular-nums">
                      {formatCareerDate(item.day, state.seasonYear)}
                      {!item.read ? ' · Não lida' : ''}
                    </span>
                  </div>
                  <h2 className="mt-1 text-sm font-semibold text-white">
                    {sanitizeUiText(item.title)}
                  </h2>
                  <p className="mt-1 leading-relaxed text-white/65">
                    {sanitizeUiText(item.body)}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>
      )}

      {/* 2. Global Transfer Market, Shortlist and Scouting Network */}
      {sectionTab === 'transfers' && (
        <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 sm:gap-3 sm:pb-3">
            <div className="flex items-center gap-2">
              <TransferArrowsIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
              <h2 className="font-display text-base font-bold uppercase tracking-wide text-white sm:text-lg">
                Mercado Global e Olheiros
              </h2>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {marketTab === 'clubs' && (
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  {selectedRival && (
                    <ClubCrest
                      shortName={selectedRival.shortName}
                      colors={selectedRival.colors}
                      pattern={selectedRival.badgePattern}
                      tier={selectedRival.tier}
                      size="xs"
                    />
                  )}
                  <select
                    aria-label="Selecionar clube vendedor"
                    value={selectedRival?.id ?? ''}
                    onChange={(e) => setRivalClubId(e.target.value)}
                    className="focus-ring min-h-[44px] flex-1 rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1.5 text-xs font-semibold text-white sm:min-h-0 sm:flex-initial"
                  >
                    {rivalClubs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.players.length} atletas)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {marketTab !== 'scouting' && (
                <div className="relative w-full sm:w-auto">
                  <ScoutGlassIcon
                    className="pointer-events-none absolute top-3.5 left-3 h-3.5 w-3.5 text-white/45 sm:top-2"
                    aria-hidden
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar atleta, clube ou pos..."
                    aria-label="Filtrar atleta no mercado"
                    className="focus-ring min-h-[44px] w-full rounded-[9px] border border-white/[0.1] bg-[#0B1526] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-white/40 sm:min-h-0 sm:w-52"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Sub-abas do Mercado — EA FC / Console Clean */}
          <div
            role="tablist"
            aria-label="Modo do mercado"
            className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/[0.08] pb-1 sm:flex-nowrap sm:gap-5 sm:overflow-x-auto sm:pb-0"
          >
            {([
              { id: 'global', label: 'Busca Global' },
              { id: 'shortlist', label: `Lista (${shortlistCount})` },
              { id: 'scouting', label: 'Rede de Olheiros' },
              { id: 'free', label: `Livres (${state.freeAgents.length})` },
              { id: 'clubs', label: 'Por Clube' },
            ] as const).map((tab) => {
              const active = marketTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMarketTab(tab.id)}
                  className={`focus-ring relative -mb-px inline-flex min-h-[40px] shrink-0 items-center border-b-2 whitespace-nowrap pb-1.5 text-xs transition-colors sm:min-h-[32px] sm:pb-2 ${
                    active
                      ? 'border-white font-bold text-white'
                      : 'border-transparent font-medium text-white/45 hover:text-white/80'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:mt-3">
            <div className="text-white/55">
              Carências:{' '}
              <strong className="text-white">
                {sanitizeUiText(squadNeeds.reasons[0] ?? 'Elenco equilibrado em todos os setores.')}
              </strong>
            </div>
            <div className="tabular-nums text-white/55">
              Elenco: {userClub.players.length}/35 · Obs: {shortlistCount}
            </div>
          </div>

          {/* Transfer Window & Deadline Day Strip */}
          <div
            className={`mt-2.5 rounded-[10px] border p-3 text-xs ${
              transferWindow.isDeadlineDay
                ? 'border-[#FFC53D]/45 bg-[#FFC53D]/10'
                : transferWindow.isOpen
                  ? 'border-[#10B981]/30 bg-[#10B981]/8'
                  : 'border-white/[0.08] bg-white/[0.025]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-white">
                <Clock
                  className="h-3.5 w-3.5 shrink-0"
                  style={{
                    color: transferWindow.isDeadlineDay
                      ? '#FFC53D'
                      : transferWindow.isOpen
                        ? '#10B981'
                        : 'rgba(255,255,255,0.55)',
                  }}
                  aria-hidden="true"
                />
                <span>
                  {formatTransferWindowHeadline(transferWindow)}
                </span>
              </div>
              <span className="tabular-nums text-[11px] font-semibold text-white/70">
                {transferWindow.isOpen
                  ? transferWindow.daysRemaining === 0
                    ? 'Fecha hoje às 23:59'
                    : `${transferWindow.daysRemaining} dia(s) restante(s)`
                  : transferWindow.nextOpenDay
                    ? `Reabre no Dia ${transferWindow.nextOpenDay}`
                    : 'Próxima janela na temporada seguinte'}
                {!marketOpen ? ' · Compra e venda bloqueadas' : ''}
              </span>
            </div>

            {deadlineDeals.length > 0 && (
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {deadlineDeals.map((deal) => {
                  const seller = state.clubs.find((c) => c.id === deal.clubId);
                  const player = seller?.players.find((p) => p.id === deal.playerId);
                  if (!seller || !player) return null;
                  return (
                    <div
                      key={deal.id}
                      className="flex flex-col justify-between gap-2 rounded-[9px] border border-white/[0.08] bg-[#071120] p-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[#FFC53D]">
                          <span>{POSITION_LABEL_PT[deal.position]} · {deal.clubShortName}</span>
                          <span className="tabular-nums">-{deal.discountPct}%</span>
                        </div>
                        <div className="mt-0.5 truncate font-bold text-white">
                          {deal.playerName}{' '}
                          <span className="font-normal tabular-nums text-white/60">
                            ({deal.overall}/{deal.potential} · {deal.age}a)
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-white/55">{deal.headline}</div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold tabular-nums text-[#10B981]">
                          {formatCurrencyShortBRL(deal.askingPrice)}
                        </span>
                        {onNegotiateTransfer && (
                          <button
                            type="button"
                            disabled={!marketOpen}
                            title={!marketOpen ? closedMarketTitle : undefined}
                            onClick={() => openNegotiation(seller.id, player)}
                            className="btn-action focus-ring min-h-[36px] rounded-[8px] px-2.5 py-1 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
                          >
                            Negociar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Central de Comparação do Mercado com Compatibilidade com o Projeto (Prioridade 2) */}
          <div className="mt-3">
            <MarketComparisonCenter
              state={state}
              userClub={userClub}
              onNegotiate={(clubId, player) => openNegotiation(clubId, player)}
              onSignFreeAgent={onSignFreeAgent}
              onSignBosman={onSignBosman}
              onToggleShortlist={onToggleShortlist}
              onBuyDirect={onBuyPlayer}
            />
          </div>

          {/* Mercado Raiz: Lei Bosman & Opções de Compra */}
          {onSignBosman && onExerciseLoanOption && (
            <div className="mt-3">
              <MercadoRaizSection
                state={state}
                onSignBosman={onSignBosman}
                onExerciseLoanOption={onExerciseLoanOption}
                onRenewOwnPlayer={onRenewOwnPlayer}
              />
            </div>
          )}

          {/* Multi-Criteria Global Filter Bar */}
          {(marketTab === 'global' || marketTab === 'shortlist') && (
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-2.5 text-xs sm:mt-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              <select
                aria-label="Filtrar por posição"
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value as PlayerPosition | 'ALL')}
                className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value="ALL">Todas Posições</option>
                {(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'] as PlayerPosition[]).map((pos) => (
                  <option key={pos} value={pos}>
                    {POSITION_LABEL_PT[pos]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Overall mínimo"
                value={minOvrFilter}
                onChange={(e) => setMinOvrFilter(Number(e.target.value))}
                className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value={0}>OVR: Qualquer</option>
                <option value={70}>OVR 70+</option>
                <option value={75}>OVR 75+</option>
                <option value={80}>OVR 80+</option>
              </select>

              <select
                aria-label="Idade máxima"
                value={maxAgeFilter}
                onChange={(e) => setMaxAgeFilter(Number(e.target.value))}
                className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value={0}>Idade: Todas</option>
                <option value={21}>Sub-21</option>
                <option value={25}>Até 25 anos</option>
                <option value={30}>Até 30 anos</option>
              </select>

              <select
                aria-label="Preço máximo"
                value={maxPriceFilter}
                onChange={(e) => setMaxPriceFilter(Number(e.target.value))}
                className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value={0}>Valor: Qualquer</option>
                <option value={userClub.budget}>Cabe no Caixa ({formatCurrencyShortBRL(userClub.budget)})</option>
                <option value={5_000_000}>Até R$ 5M</option>
                <option value={15_000_000}>Até R$ 15M</option>
              </select>

              <select
                aria-label="Ordenar busca global"
                value={globalSort}
                onChange={(e) => setGlobalSort(e.target.value as 'overall' | 'potential' | 'price_asc' | 'age_asc')}
                className="focus-ring col-span-2 min-h-[40px] rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white sm:col-span-1 sm:min-h-0"
              >
                <option value="overall">Ordenar: Maior OVR</option>
                <option value="potential">Ordenar: Maior Potencial</option>
                <option value="price_asc">Ordenar: Menor Pedida</option>
                <option value="age_asc">Ordenar: Mais Jovem</option>
              </select>

              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 font-semibold whitespace-nowrap text-white/80 sm:min-h-0">
                <input
                  type="checkbox"
                  checked={expiringOnly}
                  onChange={(e) => setExpiringOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#FFC53D] sm:h-3.5 sm:w-3.5"
                />
                <span>Contrato ≤ 1a / Livre</span>
              </label>

              <span className="flex items-center justify-end text-[11px] tabular-nums text-white/50 sm:ml-auto">
                {globalMarketRows.length} encontrado(s)
              </span>
            </div>
          )}

          {activeNeg && activeNegClub && activeNegPlayer && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#FFC53D]/35 bg-[#FFC53D]/10 p-3 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-white">
                  Negociação aberta · {activeNegPlayer.name} ({activeNegClub.shortName}) · Rodada {activeNeg.round}/3
                </div>
                <ul className="text-white/70">
                  {activeNeg.lastReasons.slice(0, 2).map((r, i) => (
                    <li key={i}>• {sanitizeUiText(r)}</li>
                  ))}
                </ul>
              </div>
              {activeNeg.counterOffer !== null && (
                <button
                  type="button"
                  disabled={!marketOpen}
                  title={!marketOpen ? closedMarketTitle : undefined}
                  onClick={() => onBuyPlayer(activeNeg.clubId, activeNeg.playerId, activeNeg.counterOffer!)}
                  className="btn-confirm focus-ring min-h-[40px] rounded-[9px] px-3 py-1.5 font-bold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
                >
                  Aceitar contraproposta ({formatCurrencyShortBRL(activeNeg.counterOffer)})
                </button>
              )}
            </div>
          )}

          {scoutTarget && (() => {
            const report = generateScoutReport(
              scoutTarget,
              clubScoutRating,
              userClub.reputation,
              state.currentDay
            );
            return (
              <div className="mt-3 rounded-[10px] border border-[#6CC4F5]/35 bg-[#081322] p-3.5 text-xs sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6CC4F5]">
                      Relatório Progressivo de Olheiro (Qualidade {clubScoutRating} · Confiança {report.confidencePct}%)
                    </span>
                    <div className="font-display text-base font-bold uppercase text-white">
                      {scoutTarget.name} · {POSITION_LABEL_PT[scoutTarget.position]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScoutTarget(null)}
                    className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.12] bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/[0.12] sm:min-h-0"
                  >
                    Fechar dossiê
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/60 p-2.5">
                    <div className="text-white/50">OVR / POT Estimado</div>
                    <div className="mt-0.5 font-bold tabular-nums text-white">
                      {report.estimatedOverallRange[0]}-{report.estimatedOverallRange[1]} /{' '}
                      {report.estimatedPotentialRange[0]}-{report.estimatedPotentialRange[1]}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/60 p-2.5">
                    <div className="text-white/50">Faixa de Valor</div>
                    <div className="mt-0.5 font-bold tabular-nums text-white">
                      {formatCurrencyShortBRL(report.estimatedValueRange[0])} –{' '}
                      {formatCurrencyShortBRL(report.estimatedValueRange[1])}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/60 p-2.5">
                    <div className="text-white/50">Encaixe e Perfil</div>
                    <div className="mt-0.5 font-semibold text-white">
                      {report.tacticalFit}% · {sanitizeUiText(report.personalityHint)}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/60 p-2.5">
                    <div className="text-white/50">Interesse / Risco Lesão</div>
                    <div className="mt-0.5 font-bold uppercase text-white">
                      {report.interestLevel} · {report.injuryRisk}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Scouting Network Assignments View */}
          {marketTab === 'scouting' ? (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                {SCOUTING_ASSIGNMENTS.map((assign) => {
                  const active = activeAssignmentId === assign.id;
                  return (
                    <button
                      key={assign.id}
                      type="button"
                      onClick={() => onSetScoutingAssignment?.(assign.id)}
                      className={`focus-ring rounded-[10px] border p-3 text-left transition-colors ${
                        active
                          ? 'border-[#6CC4F5]/60 bg-[#6CC4F5]/12'
                          : 'border-white/[0.07] bg-white/[0.025] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold text-white">
                        <span className="inline-flex items-center gap-1.5">
                          <ScoutGlassIcon
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: active ? '#6CC4F5' : 'rgba(255, 255, 255, 0.5)' }}
                            aria-hidden
                          />
                          <span>{sanitizeUiText(assign.label)}</span>
                        </span>
                        {active && (
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6CC4F5]">Ativa</span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-white/55">
                        {sanitizeUiText(assign.desc)}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45 sm:tracking-[0.12em]">
                      <th scope="col" className="hidden px-2 py-3 sm:table-cell" aria-label="Lista de observação">
                        <Star className="h-3.5 w-3.5" aria-hidden="true" />
                      </th>
                      <th scope="col" className="px-1.5 py-2.5 sm:px-2 sm:py-3">Pos</th>
                      <th scope="col" className="px-1.5 py-2.5 sm:px-2 sm:py-3">Relatório</th>
                      <th scope="col" className="hidden px-2 py-3 sm:table-cell">Veredito</th>
                      <th scope="col" className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3">CA/PA</th>
                      <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">Pedida</th>
                      <th scope="col" className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scoutAssignmentHits.map((hit) => {
                      const canAfford = userClub.budget >= hit.askingPrice;
                      return (
                        <tr
                          key={hit.player.id}
                          className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.025]"
                        >
                          <td className="hidden px-2 py-3 sm:table-cell">
                            <button
                              type="button"
                              aria-label={
                                hit.isShortlisted
                                  ? `Remover ${hit.player.name} da lista`
                                  : `Adicionar ${hit.player.name} à lista`
                              }
                              onClick={() => onToggleShortlist?.(hit.player.id)}
                              className="focus-ring rounded p-1 hover:bg-white/10"
                              style={{ color: hit.isShortlisted ? '#FFC53D' : '#64748B' }}
                            >
                              <Star className={`h-3.5 w-3.5 ${hit.isShortlisted ? 'fill-current' : ''}`} />
                            </button>
                          </td>
                          <td className="px-1.5 py-2.5 text-xs font-semibold text-[#6CC4F5] sm:px-2 sm:py-3">
                            {POSITION_LABEL_PT[hit.player.position]}
                          </td>
                          <td className="max-w-[140px] px-1.5 py-2.5 sm:max-w-none sm:px-2 sm:py-3">
                            <div className="flex items-center gap-1 font-semibold text-white">
                              <button
                                type="button"
                                aria-label={
                                  hit.isShortlisted
                                    ? `Remover ${hit.player.name} da lista`
                                    : `Favoritar ${hit.player.name} na lista`
                                }
                                onClick={() => onToggleShortlist?.(hit.player.id)}
                                className="focus-ring inline-flex min-h-[30px] min-w-[26px] shrink-0 items-center justify-center rounded sm:hidden"
                                style={{ color: hit.isShortlisted ? '#FFC53D' : '#64748B' }}
                              >
                                <Star className={`h-3.5 w-3.5 ${hit.isShortlisted ? 'fill-current' : ''}`} />
                              </button>
                              <span className="truncate">
                                {hit.player.name}{' '}
                                <span className="text-[11px] font-normal tabular-nums text-white/50">
                                  ({hit.clubShortName} · {hit.player.age}a)
                                </span>
                              </span>
                            </div>
                            <div className="truncate text-[11px] text-white/55">
                              {sanitizeUiText(hit.reason)}
                            </div>
                            <div className="text-[10px] font-semibold tabular-nums text-white/65 sm:hidden">
                              {hit.verdict} · {formatCurrencyShortBRL(hit.askingPrice)}
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap sm:table-cell">
                            <span
                              style={{
                                color:
                                  hit.verdict === 'Prioridade'
                                    ? '#10B981'
                                    : hit.verdict === 'Boa Opção'
                                      ? '#6CC4F5'
                                      : '#FFC53D',
                              }}
                            >
                              {hit.verdict}
                            </span>
                          </td>
                          <td className="px-1.5 py-2.5 text-right tabular-nums whitespace-nowrap sm:px-2 sm:py-3">
                            <div className="hidden text-[11px] text-[#FFC53D] sm:block">{hit.currentStarsLabel}</div>
                            <div className="font-display text-sm font-bold text-[#6CC4F5]">
                              {hit.player.overall}/{hit.player.potential}
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-right tabular-nums whitespace-nowrap text-white/80 sm:table-cell">
                            {formatCurrencyShortBRL(hit.askingPrice)}
                          </td>
                          <td className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3 sm:whitespace-nowrap">
                            <div className="flex flex-wrap justify-end gap-1 sm:inline-flex sm:gap-1.5">
                              <button
                                type="button"
                                onClick={() => setScoutTarget(hit.player)}
                                className="focus-ring min-h-[36px] rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:px-2.5 sm:text-xs"
                              >
                                Dossiê
                              </button>
                              {hit.clubId === null ? (
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() => onSignFreeAgent(hit.player.id)}
                                  className="btn-confirm focus-ring min-h-[36px] rounded-[9px] px-2.5 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:text-xs"
                                >
                                  Contratar
                                </button>
                              ) : onNegotiateTransfer ? (
                                <button
                                  type="button"
                                  disabled={!marketOpen}
                                  title={!marketOpen ? closedMarketTitle : undefined}
                                  onClick={() => openNegotiation(hit.clubId!, hit.player)}
                                  className="btn-action focus-ring min-h-[36px] rounded-[9px] px-2.5 py-1 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:text-xs"
                                >
                                  Negociar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canAfford || !marketOpen}
                                  title={!marketOpen ? closedMarketTitle : undefined}
                                  onClick={() => onBuyPlayer(hit.clubId!, hit.player.id)}
                                  className="btn-confirm focus-ring min-h-[36px] rounded-[9px] px-2.5 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:text-xs"
                                >
                                  Comprar
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45 sm:tracking-[0.12em]">
                    <th scope="col" className="hidden px-2 py-3 sm:table-cell" aria-label="Lista de observação">
                      <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    </th>
                    <th scope="col" className="px-1.5 py-2.5 sm:px-2 sm:py-3">Pos</th>
                    <th scope="col" className="px-1.5 py-2.5 sm:px-2 sm:py-3">Atleta</th>
                    {(marketTab === 'global' || marketTab === 'shortlist') && (
                      <th scope="col" className="hidden px-2 py-3 sm:table-cell">Clube</th>
                    )}
                    <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">Id</th>
                    {(marketTab === 'global' || marketTab === 'shortlist') && (
                      <th scope="col" className="hidden px-2 py-3 text-right md:table-cell">Estrelas</th>
                    )}
                    <th scope="col" className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3">OVR</th>
                    <th scope="col" className="hidden px-1.5 py-2.5 text-right sm:table-cell sm:px-2 sm:py-3">
                      {marketTab === 'free' ? 'Luvas' : 'Pedida'}
                    </th>
                    <th scope="col" className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {marketTab === 'global' || marketTab === 'shortlist' ? (
                    globalMarketRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-xs text-white/50">
                          {marketTab === 'shortlist'
                            ? 'Nenhum jogador salvo na sua Lista de Observação. Clique no ícone de estrela em qualquer atleta da Busca Global ou Olheiros.'
                            : 'Nenhum atleta corresponde aos filtros atuais.'}
                        </td>
                      </tr>
                    ) : (
                      globalMarketRows.slice(0, 50).map((row) => {
                        const p = row.player;
                        const canAfford = userClub.budget >= row.askingPrice;
                        const sellerClub = row.clubId
                          ? state.clubs.find((c) => c.id === row.clubId)
                          : null;
                        const sellerCanSell = !sellerClub || sellerClub.players.length > 13;
                        return (
                          <tr
                            key={p.id}
                            className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.025]"
                          >
                            <td className="hidden px-2 py-2.5 sm:table-cell">
                              <button
                                type="button"
                                aria-label={
                                  row.isShortlisted
                                    ? `Remover ${p.name} da lista`
                                    : `Favoritar ${p.name} na lista`
                                }
                                onClick={() => onToggleShortlist?.(p.id)}
                                className="focus-ring rounded p-1 hover:bg-white/10"
                                style={{ color: row.isShortlisted ? '#FFC53D' : '#64748B' }}
                              >
                                <Star className={`h-3.5 w-3.5 ${row.isShortlisted ? 'fill-current' : ''}`} />
                              </button>
                            </td>
                            <td className="px-1.5 py-2.5 text-xs font-semibold text-[#6CC4F5] sm:px-2">
                              {POSITION_LABEL_PT[p.position]}
                            </td>
                            <td className="max-w-[140px] px-1.5 py-2.5 sm:max-w-none sm:px-2">
                              <div className="flex items-center gap-1 font-semibold text-white">
                                <button
                                  type="button"
                                  aria-label={
                                    row.isShortlisted
                                      ? `Remover ${p.name} da lista`
                                      : `Favoritar ${p.name} na lista`
                                  }
                                  onClick={() => onToggleShortlist?.(p.id)}
                                  className="focus-ring inline-flex min-h-[30px] min-w-[26px] shrink-0 items-center justify-center rounded sm:hidden"
                                  style={{ color: row.isShortlisted ? '#FFC53D' : '#64748B' }}
                                >
                                  <Star className={`h-3.5 w-3.5 ${row.isShortlisted ? 'fill-current' : ''}`} />
                                </button>
                                <span className="truncate">{p.name}</span>
                              </div>
                              <div className="truncate text-[10px] tabular-nums text-white/50 sm:text-[11px]">
                                <span className="sm:hidden">
                                  {row.clubShortName} · {p.age}a · {formatCurrencyShortBRL(row.askingPrice)} ·{' '}
                                </span>
                                {row.clubId === null
                                  ? 'Livre'
                                  : `${p.contractYears}a · ${formatCurrencyShortBRL(p.weeklyWage)}/s`}
                              </div>
                            </td>
                            <td className="hidden px-2 py-2.5 text-xs whitespace-nowrap text-white/70 sm:table-cell">
                              {row.clubShortName}
                            </td>
                            <td className="hidden px-2 py-2.5 text-right tabular-nums text-white/65 sm:table-cell">{p.age}</td>
                            <td className="hidden px-2 py-2.5 text-right text-[11px] whitespace-nowrap text-[#FFC53D] md:table-cell">
                              {row.currentStarsLabel}
                            </td>
                            <td className="px-1.5 py-2.5 text-right font-display text-sm font-bold tabular-nums whitespace-nowrap text-white sm:px-2 sm:text-base">
                              {p.overall}
                              <span className="hidden sm:inline"> / {p.potential}</span>
                            </td>
                            <td className="hidden px-1.5 py-2.5 text-right text-xs tabular-nums whitespace-nowrap text-white/80 sm:table-cell sm:px-2 sm:text-[13px]">
                              {formatCurrencyShortBRL(row.askingPrice)}
                            </td>
                            <td className="px-1.5 py-2.5 text-right sm:px-2 sm:whitespace-nowrap">
                              <div className="flex flex-wrap justify-end gap-1 sm:inline-flex sm:gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setScoutTarget(p)}
                                  className="focus-ring min-h-[36px] rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:px-2.5 sm:text-xs"
                                >
                                  Olheiro
                                </button>
                                {row.clubId === null ? (
                                  <button
                                    type="button"
                                    disabled={!canAfford}
                                    onClick={() => onSignFreeAgent(p.id)}
                                    className="btn-confirm focus-ring min-h-[36px] rounded-[9px] px-2 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:px-2.5 sm:text-xs"
                                  >
                                    Contratar
                                  </button>
                                ) : (
                                  <>
                                    {onNegotiateTransfer && (
                                      <button
                                        type="button"
                                        disabled={!sellerCanSell || !marketOpen}
                                        title={!marketOpen ? closedMarketTitle : undefined}
                                        onClick={() => openNegotiation(row.clubId!, p)}
                                        className="btn-action focus-ring min-h-[36px] rounded-[9px] px-2 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:px-2.5 sm:text-xs"
                                      >
                                        Negociar
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={!canAfford || !sellerCanSell || !marketOpen}
                                      title={!marketOpen ? closedMarketTitle : undefined}
                                      onClick={() => onBuyPlayer(row.clubId!, p.id, row.askingPrice)}
                                      className="btn-confirm focus-ring min-h-[36px] rounded-[9px] px-2 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:px-2.5 sm:text-xs"
                                    >
                                      Pagar
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )
                  ) : marketTab === 'free' ? (
                    freeAgentList.map((p) => {
                      const bonus = Math.round(p.weeklyWage * 6);
                      const canAfford = userClub.budget >= bonus;
                      const isShort = (state.shortlistPlayerIds ?? []).includes(p.id);
                      return (
                        <tr
                          key={p.id}
                          className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.025]"
                        >
                          <td className="hidden px-2 py-2.5 sm:table-cell">
                            <button
                              type="button"
                              aria-label={isShort ? `Remover ${p.name} da lista` : `Favoritar ${p.name} na lista`}
                              onClick={() => onToggleShortlist?.(p.id)}
                              className="focus-ring rounded p-1 hover:bg-white/10"
                              style={{ color: isShort ? '#FFC53D' : '#64748B' }}
                            >
                              <Star className={`h-3.5 w-3.5 ${isShort ? 'fill-current' : ''}`} />
                            </button>
                          </td>
                          <td className="px-1.5 py-2.5 text-xs font-semibold text-[#6CC4F5] sm:px-2">
                            {POSITION_LABEL_PT[p.position]}
                          </td>
                          <td className="max-w-[140px] px-1.5 py-2.5 sm:max-w-none sm:px-2">
                            <div className="flex items-center gap-1 font-semibold text-white">
                              <button
                                type="button"
                                aria-label={isShort ? `Remover ${p.name} da lista` : `Favoritar ${p.name} na lista`}
                                onClick={() => onToggleShortlist?.(p.id)}
                                className="focus-ring inline-flex min-h-[30px] min-w-[26px] shrink-0 items-center justify-center rounded sm:hidden"
                                style={{ color: isShort ? '#FFC53D' : '#64748B' }}
                              >
                                <Star className={`h-3.5 w-3.5 ${isShort ? 'fill-current' : ''}`} />
                              </button>
                              <span className="truncate">{p.name}</span>
                            </div>
                            <div className="truncate text-[10px] tabular-nums text-white/50 sm:hidden">
                              {p.age}a · POT {p.potential} · {formatCurrencyShortBRL(bonus)}
                            </div>
                          </td>
                          <td className="hidden px-2 py-2.5 text-right tabular-nums text-white/65 sm:table-cell">{p.age}</td>
                          <td className="px-1.5 py-2.5 text-right font-display text-sm font-bold tabular-nums whitespace-nowrap text-white sm:px-2 sm:text-base">
                            {p.overall}
                            <span className="hidden sm:inline"> / {p.potential}</span>
                          </td>
                          <td className="hidden px-1.5 py-2.5 text-right text-xs tabular-nums whitespace-nowrap text-white/80 sm:table-cell sm:px-2 sm:text-[13px]">
                            {formatCurrencyShortBRL(bonus)}
                          </td>
                          <td className="px-1.5 py-2.5 text-right sm:px-2">
                            <div className="flex flex-wrap justify-end gap-1 sm:inline-flex sm:gap-1.5">
                              <button
                                type="button"
                                onClick={() => setScoutTarget(p)}
                                className="focus-ring min-h-[36px] rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:px-2.5 sm:text-xs"
                              >
                                Olheiro
                              </button>
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => onSignFreeAgent(p.id)}
                                className="btn-confirm focus-ring min-h-[36px] rounded-[9px] px-2.5 py-1.5 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:px-3 sm:text-xs"
                              >
                                Contratar
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    rivalPlayers.map((p) => {
                      const asking = Math.round(p.marketValue * 1.15);
                      const discountOffer = Math.round(asking * 0.85);
                      const canBuy =
                        userClub.budget >= asking && (selectedRival?.players.length ?? 0) > 13;
                      const isShort = (state.shortlistPlayerIds ?? []).includes(p.id);
                      return (
                        <tr
                          key={p.id}
                          className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.025]"
                        >
                          <td className="hidden px-2 py-2.5 sm:table-cell">
                            <button
                              type="button"
                              aria-label={isShort ? `Remover ${p.name} da lista` : `Favoritar ${p.name} na lista`}
                              onClick={() => onToggleShortlist?.(p.id)}
                              className="focus-ring rounded p-1 hover:bg-white/10"
                              style={{ color: isShort ? '#FFC53D' : '#64748B' }}
                            >
                              <Star className={`h-3.5 w-3.5 ${isShort ? 'fill-current' : ''}`} />
                            </button>
                          </td>
                          <td className="px-1.5 py-2.5 text-xs font-semibold text-[#6CC4F5] sm:px-2">
                            {POSITION_LABEL_PT[p.position]}
                          </td>
                          <td className="max-w-[135px] px-1.5 py-2.5 sm:max-w-none sm:px-2">
                            <div className="flex items-center gap-1 font-semibold text-white">
                              <button
                                type="button"
                                aria-label={isShort ? `Remover ${p.name} da lista` : `Favoritar ${p.name} na lista`}
                                onClick={() => onToggleShortlist?.(p.id)}
                                className="focus-ring inline-flex min-h-[30px] min-w-[26px] shrink-0 items-center justify-center rounded sm:hidden"
                                style={{ color: isShort ? '#FFC53D' : '#64748B' }}
                              >
                                <Star className={`h-3.5 w-3.5 ${isShort ? 'fill-current' : ''}`} />
                              </button>
                              <span className="truncate">{p.name}</span>
                            </div>
                            <div className="truncate text-[10px] tabular-nums text-white/50 sm:hidden">
                              {p.age}a · POT {p.potential} · {formatCurrencyShortBRL(asking)}
                            </div>
                          </td>
                          <td className="hidden px-2 py-2.5 text-right tabular-nums text-white/65 sm:table-cell">{p.age}</td>
                          <td className="px-1.5 py-2.5 text-right font-display text-sm font-bold tabular-nums whitespace-nowrap text-white sm:px-2 sm:text-base">
                            {p.overall}
                            <span className="hidden sm:inline"> / {p.potential}</span>
                          </td>
                          <td className="hidden px-1.5 py-2.5 text-right text-xs tabular-nums whitespace-nowrap text-white/80 sm:table-cell sm:px-2 sm:text-[13px]">
                            {formatCurrencyShortBRL(asking)}
                          </td>
                          <td className="px-1.5 py-2.5 text-right sm:px-2 sm:whitespace-nowrap">
                            <div className="flex flex-wrap justify-end gap-1 sm:inline-flex sm:gap-1.5">
                              <button
                                type="button"
                                onClick={() => setScoutTarget(p)}
                                className="focus-ring min-h-[36px] rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:px-2.5 sm:py-1.5 sm:text-xs"
                              >
                                Olheiro
                              </button>
                              {onNegotiateTransfer && (
                                <button
                                  type="button"
                                  disabled={(selectedRival?.players.length ?? 0) <= 13 || !marketOpen}
                                  title={!marketOpen ? closedMarketTitle : undefined}
                                  onClick={() =>
                                    selectedRival && openNegotiation(selectedRival.id, p)
                                  }
                                  className="btn-action focus-ring min-h-[36px] rounded-[9px] px-2 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:px-2.5 sm:py-1.5 sm:text-xs"
                                >
                                  Negociar
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!canBuy || !marketOpen}
                                title={!marketOpen ? closedMarketTitle : undefined}
                                onClick={() =>
                                  selectedRival && onBuyPlayer(selectedRival.id, p.id, discountOffer)
                                }
                                className="focus-ring hidden rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/[0.08] disabled:opacity-45 md:inline-block"
                              >
                                Ofertar -15%
                              </button>
                              <button
                                type="button"
                                disabled={!canBuy || !marketOpen}
                                title={!marketOpen ? closedMarketTitle : undefined}
                                onClick={() => selectedRival && onBuyPlayer(selectedRival.id, p.id)}
                                className="btn-confirm focus-ring min-h-[36px] rounded-[9px] px-2 py-1 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:px-3 sm:py-1.5 sm:text-xs"
                              >
                                <span className="sm:hidden">Pagar</span>
                                <span className="hidden sm:inline">Pagar Pedida</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {(state.aiTransferLedger ?? []).length > 0 && (
            <div className="mt-4 rounded-[10px] border border-white/[0.08] bg-[#081322] p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2">
                <span className="font-display text-sm font-bold uppercase tracking-wide text-[#6CC4F5]">
                  Pulso do Mercado IA
                </span>
                <span className="text-[11px] text-white/50">
                  Últimas movimentações e recusas entre clubes
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(state.aiTransferLedger ?? []).slice(0, 6).map((entry) => {
                  const badgeStyle =
                    entry.decision === 'accepted'
                      ? 'bg-[#10B981]/15 text-[#36D399]'
                      : entry.decision === 'loan'
                        ? 'bg-[#6CC4F5]/15 text-[#6CC4F5]'
                        : 'bg-[#F87171]/15 text-[#F87171]';
                  const badgeLabel =
                    entry.decision === 'accepted'
                      ? 'Aceito'
                      : entry.decision === 'loan'
                        ? 'Empréstimo'
                        : 'Recusado';
                  return (
                    <div
                      key={entry.id}
                      className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {entry.playerName}{' '}
                          <span className="text-[11px] font-normal text-white/55">
                            ({POSITION_LABEL_PT[entry.position]} · {entry.overall})
                          </span>
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyle}`}>
                          {badgeLabel}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-white/65">
                        <span>
                          {entry.sellerShortName} → {entry.buyerShortName}
                        </span>
                        <span className="font-semibold text-white">
                          {formatCurrencyShortBRL(entry.fee)}
                        </span>
                      </div>
                      {entry.reasons[0] && (
                        <p className="mt-1 text-[11px] text-white/50">
                          {sanitizeUiText(entry.reasons[0])}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Training and Youth Academy */}
      {sectionTab === 'training_youth' && (
        <div className="space-y-4">
          <TrainingDataTable
            state={state}
            userClub={userClub}
            onSetTrainingFocus={onSetTrainingFocus}
          />
          <ScoutingDataTable state={state} userClub={userClub} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <TrainingConeIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Microciclo Semanal (12 Focos)
                </h2>
              </div>
              {onSetTrainingIntensity && (
                <div className="flex items-center gap-1 text-[11px]">
                  {(['leve', 'media', 'alta'] as const).map((lvl) => {
                    const active = (state.trainingIntensity ?? 'media') === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onSetTrainingIntensity(lvl)}
                        className="focus-ring min-h-[38px] rounded-[9px] px-2.5 py-1 font-bold uppercase transition-colors sm:min-h-0"
                        style={
                          active
                            ? { backgroundColor: '#FFC53D', color: '#0B1220' }
                            : { backgroundColor: 'rgba(255, 255, 255, 0.05)', color: 'rgba(255, 255, 255, 0.7)' }
                        }
                      >
                        {TRAINING_INTENSITY_EFFECTS[lvl].label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <p className="mt-2.5 text-[11px] text-white/55">
              Carga atual ({TRAINING_INTENSITY_EFFECTS[state.trainingIntensity ?? 'media'].label}):{' '}
              {sanitizeUiText(TRAINING_INTENSITY_EFFECTS[state.trainingIntensity ?? 'media'].desc)}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TRAINING_MICROCYCLE_CATALOG.map((opt) => {
                const active = state.trainingFocus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetTrainingFocus(opt.id)}
                    className={`focus-ring rounded-[10px] border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#6CC4F5]/60 bg-[#6CC4F5]/12'
                        : 'border-white/[0.07] bg-white/[0.025] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold text-white">
                      <span>{sanitizeUiText(opt.label)}</span>
                      <span className="text-[10px] font-semibold text-[#6CC4F5]">
                        {opt.targetAttribute}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-white/55">
                      {sanitizeUiText(opt.desc)}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Categorias de Base (Sub-20)
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs tabular-nums text-white/55">
                  Promovidos: {state.promotedYouthCount}
                </span>
                {onScoutYouth && (
                  <button
                    type="button"
                    onClick={onScoutYouth}
                    className="btn-action focus-ring inline-flex min-h-[40px] items-center gap-1 rounded-[9px] px-3 py-1.5 text-xs font-bold sm:min-h-0"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Peneira Sub-20 (-R$ 280 mil)</span>
                  </button>
                )}
              </div>
            </div>

            {userClub.youthAcademy.length === 0 ? (
              <p className="py-6 text-xs text-white/50">
                Todos os destaques atuais da base já foram promovidos ao elenco profissional.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-white/[0.06] text-xs">
                {userClub.youthAcademy.map((y) => {
                  const report = (state.youthScoutReports ?? []).find((item) => item.playerId === y.id);
                  const potRange =
                    report?.estimatedPotentialRange ??
                    observeAcademyPotentialRange(y, userClub, state.saveId);
                  return (
                  <div key={y.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div className="font-semibold text-white">
                        <span className="mr-1.5 text-[#6CC4F5]">
                          {POSITION_LABEL_PT[y.position]}
                        </span>
                        {y.name}
                      </div>
                      <div className="text-[11px] tabular-nums text-white/55">
                        {y.age} anos · OVR {y.overall} · POT {formatAcademyPotentialObservation(potRange)} · Sal.{' '}
                        {formatCurrencyShortBRL(y.weeklyWage)}/sem
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPromoteYouth(y.id)}
                      className="btn-confirm focus-ring min-h-[40px] rounded-[9px] px-3 py-1.5 font-bold whitespace-nowrap sm:min-h-0"
                    >
                      Promover
                    </button>
                  </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* BASE-01: Rede Regional de Olheiros (Base) */}
          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <ScoutGlassIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Rede Regional de Olheiros (Base)
                </h2>
              </div>
              <span className="text-xs tabular-nums text-white/60">
                Missões ativas:{' '}
                <strong className="text-white">
                  {(state.youthScoutAssignments ?? []).filter((a) => a.status === 'active').length}/2
                </strong>{' '}
                · Relatórios: <strong className="text-white">{(state.youthScoutReports ?? []).length}</strong>
              </span>
            </div>

            {/* Active Missions */}
            {(state.youthScoutAssignments ?? []).some((a) => a.status === 'active') && (
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {(state.youthScoutAssignments ?? [])
                  .filter((a) => a.status === 'active')
                  .map((assignment) => {
                    const reg = YOUTH_SCOUTING_REGIONS.find((r) => r.id === assignment.regionId);
                    const pct = Math.min(
                      100,
                      Math.round((assignment.progressDays / Math.max(1, assignment.durationDays)) * 100)
                    );
                    return (
                      <div
                        key={assignment.id}
                        className="rounded-[10px] border border-[#6CC4F5]/35 bg-[#6CC4F5]/10 p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-white">
                              {reg?.name ?? assignment.regionId} · {assignment.scoutName}
                            </div>
                            <div className="text-[11px] text-white/65">
                              Progresso: {assignment.progressDays}/{assignment.durationDays} dias (Olheiro OVR{' '}
                              {assignment.scoutRating})
                            </div>
                          </div>
                          {onCancelYouthScoutMission && (
                            <button
                              type="button"
                              onClick={() => onCancelYouthScoutMission(assignment.id)}
                              className="focus-ring min-h-[44px] rounded-[9px] border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-white/85 hover:bg-white/[0.12] sm:min-h-0"
                            >
                              Cancelar
                            </button>
                          )}
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/35">
                          <div
                            className="h-full rounded-full bg-[#6CC4F5] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Regional Dispatch Grid */}
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {YOUTH_SCOUTING_REGIONS.map((region) => {
                const activeList = (state.youthScoutAssignments ?? []).filter(
                  (a) => a.status === 'active'
                );
                const isActiveHere = activeList.some((a) => a.regionId === region.id);
                const maxReached = activeList.length >= 2;
                const canAfford = userClub.budget >= region.costBRL;
                const disabled = isActiveHere || maxReached || !canAfford || !onStartYouthScoutMission;

                return (
                  <div
                    key={region.id}
                    className="flex flex-col justify-between rounded-[10px] border border-white/[0.08] bg-white/[0.025] p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-white">{region.name}</div>
                          <div className="text-[11px] text-[#6CC4F5]">
                            {region.country} · Foco:{' '}
                            {region.focusPositions.map((p) => POSITION_LABEL_PT[p]).join(', ')}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-[5px] border border-white/10 bg-black/30 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white/75">
                          {region.durationDays}d
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-white/55">
                        {sanitizeUiText(region.description)}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                      <span className="font-semibold tabular-nums text-white/80">
                        {formatCurrencyShortBRL(region.costBRL)}
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onStartYouthScoutMission?.(region.id)}
                        className="btn-action focus-ring min-h-[44px] rounded-[9px] px-3 py-1.5 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
                      >
                        {isActiveHere ? 'Em missão' : 'Enviar olheiro'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Discovered Regional Reports */}
            <div className="mt-4 border-t border-white/[0.08] pt-3.5">
              <div className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-white/70">
                Talentos Mapeados pela Rede Regional
              </div>
              {(state.youthScoutReports ?? []).length === 0 ? (
                <p className="text-xs text-white/50">
                  Envie um olheiro regional e avance os dias no calendário para receber relatórios Sub-21.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {(state.youthScoutReports ?? []).slice(0, 10).map((report) => {
                    const reg = YOUTH_SCOUTING_REGIONS.find((r) => r.id === report.regionId);
                    const inUserSquad = userClub.players.some((p) => p.id === report.playerId);
                    const inUserYouth = userClub.youthAcademy.some((y) => y.id === report.playerId);
                    const freeAgentMatch = state.freeAgents.find((f) => f.id === report.playerId);
                    const clubOwner = !freeAgentMatch
                      ? state.clubs.find(
                          (c) =>
                            c.id !== userClub.id && c.players.some((p) => p.id === report.playerId)
                        )
                      : null;
                    const persistedTarget =
                      freeAgentMatch ?? clubOwner?.players.find((p) => p.id === report.playerId) ?? null;
                    const isShort = (state.shortlistPlayerIds ?? []).includes(report.playerId);

                    return (
                      <div
                        key={report.id}
                        className="flex items-center justify-between gap-3 rounded-[10px] border border-white/[0.08] bg-[#060D1A]/60 p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white">
                            <span className="text-[#6CC4F5]">
                              {POSITION_LABEL_PT[report.position]}
                            </span>
                            <span className="truncate">{report.playerName}</span>
                            <span className="text-[10px] text-white/50">
                              ({report.age}a · {report.nationality})
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] tabular-nums text-white/60">
                            {clubOwner?.shortName ?? report.sourceClubName} ·{' '}
                            {reg?.name ?? report.regionId} · Confiança {report.confidencePct}%
                          </div>
                          <div className="mt-0.5 text-[11px] font-semibold tabular-nums text-[#10B981]">
                            OVR est. {report.estimatedOverallRange[0]}–{report.estimatedOverallRange[1]} ·
                            POT est. {report.estimatedPotentialRange[0]}–{report.estimatedPotentialRange[1]}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {persistedTarget && (
                            <button
                              type="button"
                              aria-label={
                                isShort
                                  ? `Remover ${report.playerName} da lista`
                                  : `Favoritar ${report.playerName} na lista`
                              }
                              onClick={() => onToggleShortlist?.(report.playerId)}
                              className="focus-ring min-h-[44px] rounded p-1.5 hover:bg-white/10 sm:min-h-0"
                              style={{ color: isShort ? '#FFC53D' : '#64748B' }}
                            >
                              <Star className={`h-3.5 w-3.5 ${isShort ? 'fill-current' : ''}`} />
                            </button>
                          )}
                          {inUserSquad ? (
                            <span className="rounded-[9px] border border-[#10B981]/35 bg-[#10B981]/15 px-2.5 py-1 text-[11px] font-semibold text-[#10B981]">
                              No elenco
                            </span>
                          ) : inUserYouth ? (
                            <span className="rounded-[9px] border border-[#6CC4F5]/35 bg-[#6CC4F5]/15 px-2.5 py-1 text-[11px] font-semibold text-[#6CC4F5]">
                              Na base Sub-20
                            </span>
                          ) : freeAgentMatch ? (
                            <button
                              type="button"
                              onClick={() => onSignFreeAgent(freeAgentMatch.id)}
                              className="btn-confirm focus-ring min-h-[44px] rounded-[9px] px-2.5 py-1 text-[11px] font-bold sm:min-h-0"
                            >
                              Contratar
                            </button>
                          ) : clubOwner && persistedTarget && onNegotiateTransfer ? (
                            <button
                              type="button"
                              disabled={clubOwner.players.length <= 13 || !marketOpen}
                              title={!marketOpen ? closedMarketTitle : undefined}
                              onClick={() => openNegotiation(clubOwner.id, persistedTarget)}
                              className="btn-action focus-ring min-h-[44px] rounded-[9px] px-2.5 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0"
                            >
                              Negociar
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
        </div>
      )}

      {/* 3b. Comissão Técnica */}
      {sectionTab === 'staff' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3.5">
              <Users className="h-4 w-4 text-[#6CC4F5]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Comissão Atual ({(userClub.staff ?? []).length}/5)
              </h2>
            </div>

            <div className="mt-3 space-y-2.5 text-xs">
              {(userClub.staff ?? []).length === 0 ? (
                <p className="text-white/50">
                  Nenhum profissional contratado. Selecione especialistas ao lado.
                </p>
              ) : (
                (userClub.staff ?? []).map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6CC4F5]">
                        {STAFF_ROLE_LABELS[st.role]}
                      </div>
                      <div className="truncate text-sm font-bold text-white">{st.name}</div>
                      <div className="text-[11px] tabular-nums text-white/55">
                        {sanitizeUiText(st.specialty)} · {st.contractMonths}m restantes
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div className="font-display text-xl font-bold text-[#10B981]">
                        {st.rating} OVR
                      </div>
                      <div className="text-[11px] text-white/55">
                        {formatCurrencyShortBRL(st.salaryMonthly)}/mês
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 sm:pb-3.5">
              <Briefcase className="h-4 w-4 text-[#FFC53D]" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Profissionais Disponíveis no Mercado
              </h2>
            </div>

            <div className="mt-2 max-h-[420px] divide-y divide-white/[0.06] overflow-y-auto text-xs">
              {(state.staffMarket ?? []).map((cand) => {
                const fee = cand.salaryMonthly * 2;
                const canAfford = userClub.budget >= fee;
                return (
                  <div key={cand.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.1em] tabular-nums text-[#FFC53D]">
                        {STAFF_ROLE_LABELS[cand.role]} · {cand.rating} OVR
                      </div>
                      <div className="truncate font-semibold text-white">{cand.name}</div>
                      <div className="truncate text-[11px] tabular-nums text-white/55">
                        {sanitizeUiText(cand.specialty)} · Luvas {formatCurrencyShortBRL(fee)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford || !onHireStaff}
                      onClick={() => onHireStaff?.(cand.id)}
                      className="btn-confirm focus-ring min-h-[40px] shrink-0 rounded-[9px] px-3 py-1.5 font-bold disabled:opacity-45 sm:min-h-0"
                    >
                      Contratar
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 4. Finances */}
      {sectionTab === 'finance' && (
        <section className="space-y-3.5 rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:space-y-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <FinanceVaultIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Finanças e Projeção
              </h2>
            </div>
            <div className="text-xs tabular-nums text-white/55">
              Orçamento Salarial Semanal:{' '}
              <strong className="text-white">
                {formatCurrencyShortBRL(weeklyWages)} / {formatCurrencyShortBRL(userClub.weeklyWageBudget)}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="text-white/55">Caixa</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
                {formatCurrencyShortBRL(financeBooks.cash)}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="text-white/55">Dívida</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#EF4444]">
                {formatCurrencyShortBRL(financeBooks.debt)}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="text-white/55">Receita mensal do clube</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#10B981]">
                +{formatCurrencyShortBRL(financeBooks.monthlyRevenue)}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="text-white/55">Situação financeira</div>
              <div
                className="mt-1 font-display text-2xl font-bold tabular-nums"
                style={{
                  color:
                    financeBooks.situation === 'saudavel' || financeBooks.situation === 'estavel'
                      ? '#10B981'
                      : financeBooks.situation === 'apertado'
                        ? '#FFC53D'
                        : '#EF4444',
                }}
              >
                {financeBooks.situationLabel}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="font-bold text-white">Receitas ligadas ao clube</div>
              <div className="mt-2 space-y-1 text-white/70">
                <div>Patrocínio: {formatCurrencyShortBRL(financeBooks.sponsorMonthly)}</div>
                <div>TV: {formatCurrencyShortBRL(financeBooks.tvMonthly)}</div>
                <div>
                  Sócios ({(userClub.socioCount ?? 0).toLocaleString('pt-BR')}):{' '}
                  {formatCurrencyShortBRL(financeBooks.socioMonthly)}
                </div>
                <div>
                  Bilheteria esperada em 2 jogos em casa ({userClub.stadium}, {financeBooks.stadiumCapacity.toLocaleString('pt-BR')} lugares,{' '}
                  {financeBooks.expectedHomeAttendance.toLocaleString('pt-BR')} pagantes por jogo):{' '}
                  {formatCurrencyShortBRL(financeBooks.expectedGateMonthly)}
                </div>
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="font-bold text-white">Custos do elenco e da estrutura</div>
              <div className="mt-2 space-y-1 text-white/70">
                <div>
                  Folha do elenco ({userClub.players.length} atletas):{' '}
                  {formatCurrencyShortBRL(financeBooks.monthlyWageBill)}
                </div>
                <div>Comissão técnica: {formatCurrencyShortBRL(financeBooks.staffMonthly)}</div>
                <div>Estádio e estrutura: {formatCurrencyShortBRL(financeBooks.stadiumOpsMonthly)}</div>
                <div>Juros da dívida: {formatCurrencyShortBRL(financeBooks.debtServiceMonthly)}</div>
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="font-bold text-white">Resultado operacional mensal</div>
              <div
                className="mt-2 font-display text-2xl font-bold tabular-nums"
                style={{ color: financeBooks.operatingResult >= 0 ? '#10B981' : '#EF4444' }}
              >
                {financeBooks.operatingResult >= 0 ? '+' : ''}
                {formatCurrencyShortBRL(financeBooks.operatingResult)}
              </div>
              <div className="mt-2 text-white/55">
                Folha semanal real {formatCurrencyShortBRL(weeklyWages)} · teto{' '}
                {formatCurrencyShortBRL(userClub.weeklyWageBudget)}
              </div>
            </div>
          </div>

          <FinanceDataPanel state={state} userClub={userClub} />

          {userClub.sponsor && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5 text-xs">
              <div>
                <div className="font-bold text-[#6CC4F5]">
                  Patrocinador Máster: {sanitizeUiText(userClub.sponsor.name)}
                </div>
                <div className="text-white/55">
                  Receita mensal garantida: {formatCurrencyShortBRL(userClub.sponsor.monthlyIncome)} ·{' '}
                  {(userClub.socioCount ?? 15000).toLocaleString('pt-BR')} sócios-torcedores
                </div>
              </div>
              <div className="text-xs font-bold tabular-nums text-[#10B981]">
                {userClub.sponsor.remainingMonths} meses de contrato
              </div>
            </div>
          )}

          {((state.pendingInstallments?.length ?? 0) > 0 || (state.appearanceBonuses?.length ?? 0) > 0) && (
            <div className="space-y-2 rounded-[10px] border border-[#6CC4F5]/25 bg-[#081322] p-3.5 text-xs">
              <div className="font-bold uppercase tracking-[0.08em] text-[#6CC4F5]">
                Compromissos de Mercado (Parcelas e Metas)
              </div>
              <div className="divide-y divide-white/[0.06]">
                {(state.pendingInstallments ?? []).map((inst) => (
                  <div key={inst.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="text-white/80">
                      Parcela {inst.installmentIndex}/{inst.totalInstallments} · {inst.playerName} (Dia {inst.dueDay})
                    </span>
                    <span className="font-bold tabular-nums text-[#EF4444]">
                      -{formatCurrencyShortBRL(inst.amount)}
                    </span>
                  </div>
                ))}
                {(state.appearanceBonuses ?? []).map((bonus) => {
                  const p = userClub.players.find((pl) => pl.id === bonus.playerId);
                  const played = Math.max(0, (p?.appearances ?? 0) - bonus.startingMatchesCount);
                  return (
                    <div key={bonus.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="text-white/80">
                        Bônus {bonus.playerName} · {played}/{bonus.targetMatches} jogos
                      </span>
                      <span className="font-bold tabular-nums text-[#FFC53D]">
                        {formatCurrencyShortBRL(bonus.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Facility Upgrades */}
          {onUpgradeFacility && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-white/55">
                <ClubOfficeIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
                <span>Infraestrutura e Ampliação do Clube</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                {([
                  { key: 'stadiumLevel', label: 'Estádio e Sócio', desc: '+4.500 lugares e bilheteria' },
                  { key: 'ctLevel', label: 'Centro de Treino', desc: 'Acelera evolução física/tática' },
                  { key: 'medicalLevel', label: 'Depto. Médico', desc: 'Reduz tempo de recuperação no DM' },
                  { key: 'youthLevel', label: 'Alojamento Base', desc: 'Melhora potencial de revelações' },
                ] as const).map((item) => {
                  const fac = userClub.facilities ?? {
                    stadiumLevel: 2,
                    ctLevel: 2,
                    medicalLevel: 2,
                    youthLevel: 2,
                  };
                  const lvl = fac[item.key];
                  const maxed = lvl >= 5;
                  const cost = getFacilityUpgradeCost(lvl);
                  const stadiumBusy =
                    item.key === 'stadiumLevel' &&
                    Boolean(state.stadiumWork && state.stadiumWork.remainingDays > 0);
                  const remaining = state.stadiumWork?.remainingDays ?? 0;
                  return (
                    <div
                      key={item.key}
                      className="flex flex-col justify-between gap-2.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between font-bold text-white">
                          <span>{item.label}</span>
                          <span className="tabular-nums text-[#6CC4F5]">
                            Nível {lvl}/5
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-white/55">
                          {stadiumBusy
                            ? `Obra em andamento · ${remaining} dia(s) restante(s)`
                            : item.key === 'stadiumLevel'
                              ? `${item.desc} · prazo de 14 dias`
                              : item.desc}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={maxed || stadiumBusy || userClub.budget < cost}
                        onClick={() => onUpgradeFacility(item.key)}
                        className="btn-action focus-ring min-h-[40px] rounded-[9px] px-3 py-1.5 font-bold disabled:opacity-45 sm:min-h-0"
                      >
                        {maxed
                          ? 'Nível Máximo'
                          : stadiumBusy
                            ? `Obra · ${remaining}d`
                            : `Ampliar (${formatCurrencyShortBRL(cost)})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {onSetTicketPrice && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5 text-xs">
              <div>
                <div className="font-bold text-white">Política de Ingresso ({userClub.stadium})</div>
                <div className="text-white/55">
                  Atual: R$ {userClub.ticketPrice ?? 55}. O público e a bilheteria saem da capacidade real do estádio e da torcida.
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from(
                  new Set([25, 35, 40, 55, 85, userClub.ticketPrice ?? 55].filter((price) => price >= 25 && price <= 180))
                )
                  .sort((a, b) => a - b)
                  .map((price) => ({
                    price,
                    label:
                      price <= 25
                        ? 'Popular (R$ 25)'
                        : price <= 35
                          ? 'Acessível (R$ 35)'
                          : price <= 40
                            ? 'Intermediário (R$ 40)'
                            : price <= 55
                              ? 'Padrão (R$ 55)'
                              : `Premium (R$ ${price})`,
                  }))
                  .map((tier) => {
                  const active = (userClub.ticketPrice ?? 55) === tier.price;
                  const preview = computeMatchdayGateRevenue({
                    homeClub: { ...userClub, ticketPrice: tier.price } as unknown as SimClub,
                    awayClub: { reputation: Math.max(60, userClub.reputation - 4) } as SimClub,
                    supporterConfidence: userClub.fanBase,
                  }).value;
                  return (
                    <button
                      key={tier.price}
                      type="button"
                      onClick={() => onSetTicketPrice(tier.price)}
                      className="focus-ring min-h-[40px] rounded-[9px] px-3 py-1.5 font-semibold transition-colors sm:min-h-0"
                      style={
                        active
                          ? { backgroundColor: '#6CC4F5', color: '#060D1A' }
                          : { backgroundColor: 'rgba(255, 255, 255, 0.05)', color: 'rgba(255, 255, 255, 0.7)' }
                      }
                    >
                      {tier.label} · {preview.attendance.toLocaleString('pt-BR')} · {formatCurrencyShortBRL(preview.grossRevenue)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(onRepayDebt || onTakeCredit) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5 text-xs">
              <div>
                <div className="font-bold text-white">Dívida e crédito</div>
                <div className="text-white/55">
                  Limite disponível: {formatCurrencyShortBRL(financeBooks.creditLimit)}. Amortizar reduz juros; tomar crédito aumenta o caixa e a dívida.
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {onRepayDebt && (
                  <button
                    type="button"
                    disabled={financeBooks.debt <= 0 || financeBooks.cash <= 0}
                    onClick={() =>
                      onRepayDebt(Math.min(financeBooks.debt, Math.max(0, Math.round(financeBooks.cash * 0.25))))
                    }
                    className="btn-action focus-ring min-h-[40px] rounded-[9px] px-3 py-1.5 font-bold disabled:opacity-45 sm:min-h-0"
                  >
                    Amortizar 25% do caixa
                  </button>
                )}
                {onTakeCredit && (
                  <button
                    type="button"
                    disabled={financeBooks.creditLimit < 100_000}
                    onClick={() => onTakeCredit(Math.min(financeBooks.creditLimit, Math.max(100_000, Math.round(financeBooks.monthlyRevenue))))}
                    className="focus-ring min-h-[40px] rounded-[9px] bg-white/[0.06] px-3 py-1.5 font-semibold text-white disabled:opacity-45 sm:min-h-0"
                  >
                    Tomar crédito
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-72 divide-y divide-white/[0.06] overflow-y-auto text-xs">
            {state.finances.map((fin) => {
              const catLabel: Record<string, string> = {
                bilheteria: 'Bilheteria',
                salarios: 'Salários',
                transferencia: 'Mercado',
                patrocinio: 'Patrocínio',
                base: 'Base',
                obra: 'Obra',
                premiacao: 'Premiação',
                transmissao: 'TV',
                operacional: 'Operacional',
                divida: 'Dívida',
              };
              return (
                <div key={fin.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] tabular-nums text-white/45">
                      {formatCareerDate(fin.day, state.seasonYear)}
                    </span>
                    <span className="rounded-[4px] border border-[#6CC4F5]/25 bg-[#6CC4F5]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6CC4F5]">
                      {catLabel[fin.category] ?? fin.category}
                    </span>
                    <span className="text-white/85">{sanitizeUiText(fin.label)}</span>
                  </div>
                  <span
                    className="shrink-0 font-bold tabular-nums"
                    style={{ color: fin.amount >= 0 ? '#10B981' : '#EF4444' }}
                  >
                    {fin.amount >= 0
                      ? `+${formatCurrencyShortBRL(fin.amount)}`
                      : formatCurrencyShortBRL(fin.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Board, Supporters and Press */}
      {sectionTab === 'board_press' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <section className="space-y-3.5 rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:space-y-4 sm:p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <BoardTableIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Diretoria e Torcida
                </h2>
              </div>
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="text-[#10B981]">Diretoria {state.boardConfidence}%</span>
                <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-fans)' }}>
                  <SocialFeedIcon className="h-3.5 w-3.5" aria-hidden />
                  Torcida {state.supporterConfidence}%
                </span>
              </div>
            </div>

            {(state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined) ? (
              <div className="rounded-[10px] border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs font-semibold text-[#FCA5A5]">
                Ultimato ativo: {state.ultimatumRemaining} jogo(s) para recuperar a confiança da diretoria!
              </div>
            ) : state.boardAlertActive ? (
              <div className="rounded-[10px] border border-[#FFC53D]/40 bg-[#FFC53D]/10 p-3 text-xs font-semibold text-[#FFC53D]">
                Alerta formal: confiança da diretoria abaixo de 35%.
              </div>
            ) : null}

            <ul className="divide-y divide-white/[0.06] text-xs">
              {state.objectives.map((obj) => (
                <li key={obj.id} className="flex items-center justify-between py-2.5">
                  <span className="text-white/85">{sanitizeUiText(obj.title)}</span>
                  <span
                    className="font-semibold"
                    style={{
                      color:
                        obj.status === 'cumprido'
                          ? '#10B981'
                          : obj.status === 'em_risco'
                            ? '#EF4444'
                            : '#FFC53D',
                    }}
                  >
                    {obj.status === 'cumprido'
                      ? 'Cumprido'
                      : obj.status === 'em_risco'
                        ? 'Em risco'
                        : 'Em andamento'}
                  </span>
                </li>
              ))}
            </ul>

            {onRequestBoardFavor && (
              <div className="space-y-3 border-t border-white/[0.08] pt-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-[#6CC4F5]">
                    <ContractPenIcon className="h-3.5 w-3.5" aria-hidden />
                    <span>Conversar com a Diretoria</span>
                  </div>
                  <span className="text-[11px] tabular-nums text-white/55">
                    Sua confiança: <strong className="text-white">{state.boardConfidence}%</strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      {
                        kind: 'budget',
                        title: 'Pedir Verba Extra',
                        effect: 'Aporte emergencial em caixa para contratações.',
                        minConfidence: 68,
                      },
                      {
                        kind: 'folha',
                        title: 'Aumentar Folha Salarial',
                        effect: 'Amplia o teto semanal de salários em +15%.',
                        minConfidence: 62,
                      },
                      {
                        kind: 'medical',
                        title: 'Reforçar DM',
                        effect: 'Eleva o Depto. Médico e acelera recuperações.',
                        minConfidence: 58,
                      },
                      {
                        kind: 'scout',
                        title: 'Rede de Olheiros',
                        effect: 'Intercâmbio técnico, mais entrosamento e reputação.',
                        minConfidence: 58,
                      },
                      {
                        kind: 'base',
                        title: 'Investimento na Base',
                        effect: 'Evolui a base, libera aporte e potencial Sub-20.',
                        minConfidence: 56,
                      },
                      {
                        kind: 'estadio',
                        title: 'Apoio para Estádio e CT',
                        effect: 'Banca expansão do Estádio ou modernização do CT.',
                        minConfidence: 65,
                      },
                      {
                        kind: 'comissao',
                        title: 'Ampliar Comissão Técnica',
                        effect: 'Eleva comissão (+2 OVR) com verba dedicada.',
                        minConfidence: 58,
                      },
                      {
                        kind: 'paciencia',
                        title: 'Pedir Voto de Confiança',
                        effect: 'Respaldo no cargo e fôlego extra para o projeto.',
                        minConfidence: 25,
                      },
                    ] as Array<{
                      kind: BoardFavorKind;
                      title: string;
                      effect: string;
                      minConfidence: number;
                    }>
                  ).map((req) => {
                    const eligible = state.boardConfidence >= req.minConfidence;
                    return (
                      <button
                        key={req.kind}
                        type="button"
                        onClick={() => (onRequestBoardFavor as (kind: BoardFavorKind) => void)(req.kind)}
                        className="focus-ring flex flex-col justify-between gap-1.5 rounded-[10px] border border-white/[0.08] bg-white/[0.025] p-3 text-left transition-colors hover:bg-white/[0.06]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold leading-snug text-white">
                            {req.title}
                          </span>
                          <span
                            className="shrink-0 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
                            style={
                              eligible
                                ? {
                                    backgroundColor: 'rgba(16, 185, 129, 0.14)',
                                    borderColor: 'rgba(16, 185, 129, 0.35)',
                                    color: '#10B981',
                                  }
                                : {
                                    backgroundColor: 'rgba(255, 197, 61, 0.12)',
                                    borderColor: 'rgba(255, 197, 61, 0.3)',
                                    color: '#FFC53D',
                                  }
                            }
                          >
                            Mín. {req.minConfidence}%
                          </span>
                        </div>
                        <span className="text-[11px] leading-snug text-white/55">
                          {req.effect}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3.5">
              <PressMicIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Coletiva de Imprensa
              </h2>
            </div>

            {state.pendingPress ? (
              <div className="mt-4 space-y-3 text-xs">
                <p className="font-semibold text-white">{sanitizeUiText(state.pendingPress.question)}</p>
                <div className="space-y-2">
                  {state.pendingPress.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onAnswerPress(opt.id)}
                      className="focus-ring flex w-full flex-col gap-1 rounded-[10px] border border-white/[0.08] bg-white/[0.025] p-3 text-left font-medium text-white transition-colors hover:bg-white/[0.06]"
                    >
                      <span>&ldquo;{sanitizeUiText(opt.label)}&rdquo;</span>
                      <span className="text-[11px] tabular-nums text-[#6CC4F5]">
                        Moral {opt.moraleDelta >= 0 ? `+${opt.moraleDelta}` : opt.moraleDelta} · Diretoria {opt.boardDelta >= 0 ? `+${opt.boardDelta}` : opt.boardDelta} · Torcida {opt.supporterDelta >= 0 ? `+${opt.supporterDelta}` : opt.supporterDelta}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-white/50">
                Nenhuma entrevista pendente no momento. Novas coletivas ocorrem após sequências de jogos na competição.
              </p>
            )}
          </section>

          {/* Mercado de Técnicos · Vagas em Aberto & Convites Diretos */}
          <div className="lg:col-span-12 space-y-3">
            {state.sackedAlert && (
              <div className="rounded-[10px] border border-[#EF4444]/45 bg-[#EF4444]/12 p-3 text-xs text-[#FCA5A5]">
                <div className="font-bold text-white">
                  Pressão extrema no {state.sackedAlert.clubName}
                </div>
                <p className="mt-0.5">{state.sackedAlert.reason}</p>
              </div>
            )}
            <ManagerMarketDataTable
              state={state}
              onAcceptManagerJob={onAcceptManagerJob}
              onApplyManagerJob={onApplyManagerJob}
              onCompleteManagerInterview={onCompleteManagerInterview}
              onRefreshManagerMarket={onRefreshManagerMarket}
            />
          </div>
        </div>
      )}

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

      {onApplyEditorState && (
        <ClubEditorModal
          isOpen={editorOpen}
          state={state}
          onApplyState={onApplyEditorState}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </div>
  );
}
