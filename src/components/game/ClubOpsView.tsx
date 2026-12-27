import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCheck,
  GraduationCap,
  Star,
  UserPlus,
  Users,
} from 'lucide-react';
import { evaluateSquadNeeds, type SimClub } from '../../sim';
import {
  SCOUTING_ASSIGNMENTS,
  runScoutingAssignment,
  searchGlobalTransferMarket,
} from '../../game/cm16Systems';
import {
  TRAINING_INTENSITY_EFFECTS,
  TRAINING_MICROCYCLE_CATALOG,
  generateScoutReport,
} from '../../game/deepSystems';
import {
  formatCurrencyShortBRL,
  getFacilityUpgradeCost,
  getUserClub,
} from '../../game/simulationLoop';
import type {
  BoardFavorKind,
  GameState,
  NewsCategory,
  Player,
  PlayerPosition,
  ScoutingAssignmentId,
  TrainingFocus,
} from '../../game/types';
import {
  POSITION_LABEL_PT,
  STAFF_ROLE_LABELS,
  formatCareerDate,
} from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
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
  onSetTrainingFocus: (focus: TrainingFocus) => void;
  onSetTrainingIntensity?: (intensity: 'leve' | 'media' | 'alta') => void;
  onSetTicketPrice?: (price: number) => void;
  onSignFreeAgent: (playerId: string) => void;
  onBuyPlayer: (fromClubId: string, playerId: string, offerOverride?: number) => void;
  onNegotiateTransfer?: (params: {
    clubId: string;
    playerId: string;
    offerAmount: number;
    sellOnRateBps: number;
    releaseClauseAmount: number;
  }) => void;
  onToggleShortlist?: (playerId: string) => void;
  onSetScoutingAssignment?: (assignmentId: ScoutingAssignmentId) => void;
  onHireStaff?: (staffId: string) => void;
  onUpgradeFacility?: (facilityKey: 'stadiumLevel' | 'ctLevel' | 'medicalLevel' | 'youthLevel') => void;
  onRequestBoardFavor?:
    | ((kind: BoardFavorKind) => void)
    | ((kind: 'budget' | 'medical' | 'scout') => void);
  onScoutYouth?: () => void;
  onPromoteYouth: (youthId: string) => void;
  onAnswerPress: (optionId: string) => void;
  onMarkNewsRead: () => void;
  actionFeedback: string | null;
  economyMode?: boolean;
}

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

export function ClubOpsView({
  state,
  onSetTrainingFocus,
  onSetTrainingIntensity,
  onSetTicketPrice,
  onSignFreeAgent,
  onBuyPlayer,
  onNegotiateTransfer,
  onToggleShortlist,
  onSetScoutingAssignment,
  onHireStaff,
  onUpgradeFacility,
  onRequestBoardFavor,
  onScoutYouth,
  onPromoteYouth,
  onAnswerPress,
  onMarkNewsRead,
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
  const clubScoutRating = userClub.staff?.find((s) => s.role === 'olheiro')?.rating ?? 68;
  const activeAssignmentId: ScoutingAssignmentId =
    state.activeScoutingAssignment ?? 'promessas_sub21';
  const shortlistCount = (state.shortlistPlayerIds ?? []).length;

  useEffect(() => {
    if (!negTarget) return;
    const stillAtRival = state.clubs
      .find((c) => c.id === negTarget.clubId)
      ?.players.some((p) => p.id === negTarget.player.id);
    if (!stillAtRival) {
      setNegTarget(null);
    }
  }, [state.clubs, negTarget]);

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
    <div className="space-y-5">
      {/* Sub-navigation tabs — EA FC / Console Clean */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] px-1 pb-2.5">
        <nav
          role="tablist"
          aria-label="Áreas de gestão do clube"
          className="flex items-center gap-6 overflow-x-auto"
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
                className={`focus-ring relative shrink-0 whitespace-nowrap pb-1 text-sm transition-colors ${
                  active
                    ? 'font-bold text-white'
                    : 'font-medium text-white/45 hover:text-white/80'
                }`}
              >
                {t.label}
                {active && (
                  <span
                    className="absolute right-0 -bottom-[11px] left-0 h-[2px] rounded-full bg-white"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 text-xs tabular-nums text-white/55">
          Saldo:{' '}
          <strong className="font-display text-base font-bold text-white">
            {formatCurrencyShortBRL(userClub.budget)}
          </strong>
        </div>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className="rounded-[10px] border border-[#6CC4F5]/30 bg-[#6CC4F5]/10 px-4 py-2.5 text-xs font-semibold text-[#6CC4F5]"
        >
          {sanitizeUiText(actionFeedback)}
        </div>
      )}

      {/* 1. News Inbox */}
      {sectionTab === 'news' && (
        <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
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
                className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <option value="ALL">Todas as categorias</option>
                <option value="clube">Clube</option>
                <option value="transferencias">Transferências</option>
                <option value="competicoes">Competições</option>
                <option value="imprensa">Imprensa</option>
                <option value="diretoria">Diretoria</option>
              </select>

              <button
                type="button"
                onClick={onMarkNewsRead}
                className="focus-ring inline-flex items-center gap-1.5 rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/[0.08]"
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
        <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-2">
              <TransferArrowsIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Mercado Global e Rede de Olheiros
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {marketTab === 'clubs' && (
                <div className="flex items-center gap-2">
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
                    className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1.5 text-xs font-semibold text-white"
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
                <div className="relative">
                  <ScoutGlassIcon
                    className="pointer-events-none absolute top-2 left-3 h-3.5 w-3.5 text-white/45"
                    aria-hidden
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar atleta, clube ou pos..."
                    aria-label="Filtrar atleta no mercado"
                    className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-white/40"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Sub-abas do Mercado — EA FC / Console Clean */}
          <div
            role="tablist"
            aria-label="Modo do mercado"
            className="flex items-center gap-5 overflow-x-auto border-b border-white/[0.08] pb-2"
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
                  className={`focus-ring relative shrink-0 whitespace-nowrap pb-1 text-xs transition-colors ${
                    active
                      ? 'font-bold text-white'
                      : 'font-medium text-white/45 hover:text-white/80'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span
                      className="absolute right-0 -bottom-[9px] left-0 h-[2px] rounded-full bg-white"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-white/55">
              Carências detectadas:{' '}
              <strong className="text-white">
                {sanitizeUiText(squadNeeds.reasons[0] ?? 'Elenco equilibrado em todos os setores.')}
              </strong>
            </div>
            <div className="tabular-nums text-white/55">
              Elenco: {userClub.players.length}/35 · Lista de Observação: {shortlistCount}
            </div>
          </div>

          {/* Multi-Criteria Global Filter Bar */}
          {(marketTab === 'global' || marketTab === 'shortlist') && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-2.5 text-xs">
              <select
                aria-label="Filtrar por posição"
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value as PlayerPosition | 'ALL')}
                className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white"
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
                className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white"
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
                className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white"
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
                className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white"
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
                className="focus-ring rounded-[9px] border border-white/[0.1] bg-[#0B1526] px-2.5 py-1 text-xs font-semibold text-white"
              >
                <option value="overall">Ordenar: Maior OVR</option>
                <option value="potential">Ordenar: Maior Potencial</option>
                <option value="price_asc">Ordenar: Menor Pedida</option>
                <option value="age_asc">Ordenar: Mais Jovem</option>
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold whitespace-nowrap text-white/80">
                <input
                  type="checkbox"
                  checked={expiringOnly}
                  onChange={(e) => setExpiringOnly(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#FFC53D]"
                />
                <span>Contrato ≤ 1a / Livre</span>
              </label>

              <span className="ml-auto text-[11px] tabular-nums text-white/50">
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
                  onClick={() => onBuyPlayer(activeNeg.clubId, activeNeg.playerId, activeNeg.counterOffer!)}
                  className="btn-confirm focus-ring rounded-[9px] px-3 py-1.5 font-bold whitespace-nowrap"
                >
                  Aceitar contraproposta ({formatCurrencyShortBRL(activeNeg.counterOffer)})
                </button>
              )}
            </div>
          )}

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
                    <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                      <th scope="col" className="px-2 py-3" aria-label="Lista de observação">
                        <Star className="h-3.5 w-3.5" aria-hidden="true" />
                      </th>
                      <th scope="col" className="px-2 py-3">Pos</th>
                      <th scope="col" className="px-2 py-3">Relatório do Olheiro</th>
                      <th scope="col" className="px-2 py-3">Veredito</th>
                      <th scope="col" className="px-2 py-3 text-right">CA / PA</th>
                      <th scope="col" className="px-2 py-3 text-right">Pedida</th>
                      <th scope="col" className="px-2 py-3 text-right">Ação</th>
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
                          <td className="px-2 py-3">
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
                          <td className="px-2 py-3 text-xs font-semibold text-[#6CC4F5]">
                            {POSITION_LABEL_PT[hit.player.position]}
                          </td>
                          <td className="px-2 py-3">
                            <div className="font-semibold text-white">
                              {hit.player.name}{' '}
                              <span className="text-[11px] font-normal tabular-nums text-white/50">
                                ({hit.clubShortName} · {hit.player.age}a)
                              </span>
                            </div>
                            <div className="text-[11px] text-white/55">
                              {sanitizeUiText(hit.reason)}
                            </div>
                          </td>
                          <td className="px-2 py-3 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap">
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
                          <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap">
                            <div className="text-[11px] text-[#FFC53D]">{hit.currentStarsLabel}</div>
                            <div className="font-display text-sm font-bold text-[#6CC4F5]">
                              {hit.player.overall}/{hit.player.potential}
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right tabular-nums whitespace-nowrap text-white/80">
                            {formatCurrencyShortBRL(hit.askingPrice)}
                          </td>
                          <td className="space-x-1.5 px-2 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setScoutTarget(hit.player)}
                              className="focus-ring rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 hover:bg-white/[0.08]"
                            >
                              Dossiê
                            </button>
                            {hit.clubId === null ? (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => onSignFreeAgent(hit.player.id)}
                                className="btn-confirm focus-ring rounded-[9px] px-2.5 py-1 text-xs font-bold disabled:opacity-45"
                              >
                                Contratar
                              </button>
                            ) : onNegotiateTransfer ? (
                              <button
                                type="button"
                                onClick={() => setNegTarget({ clubId: hit.clubId!, player: hit.player })}
                                className="btn-action focus-ring rounded-[9px] px-2.5 py-1 text-xs font-bold"
                              >
                                Negociar
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => onBuyPlayer(hit.clubId!, hit.player.id)}
                                className="btn-confirm focus-ring rounded-[9px] px-2.5 py-1 text-xs font-bold disabled:opacity-45"
                              >
                                Comprar
                              </button>
                            )}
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
                  <tr className="border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                    <th scope="col" className="px-2 py-3" aria-label="Lista de observação">
                      <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    </th>
                    <th scope="col" className="px-2 py-3">Pos</th>
                    <th scope="col" className="px-2 py-3">Atleta</th>
                    {(marketTab === 'global' || marketTab === 'shortlist') && (
                      <th scope="col" className="px-2 py-3">Clube</th>
                    )}
                    <th scope="col" className="px-2 py-3 text-right">Id</th>
                    {(marketTab === 'global' || marketTab === 'shortlist') && (
                      <th scope="col" className="px-2 py-3 text-right">Estrelas</th>
                    )}
                    <th scope="col" className="px-2 py-3 text-right">OVR / POT</th>
                    <th scope="col" className="px-2 py-3 text-right">
                      {marketTab === 'free' ? 'Luvas' : 'Pedida'}
                    </th>
                    <th scope="col" className="px-2 py-3 text-right">Ação</th>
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
                            <td className="px-2 py-2.5">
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
                            <td className="px-2 py-2.5 text-xs font-semibold text-[#6CC4F5]">
                              {POSITION_LABEL_PT[p.position]}
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="font-semibold text-white">{p.name}</div>
                              <div className="text-[11px] tabular-nums text-white/50">
                                {row.clubId === null
                                  ? 'Livre'
                                  : `Contrato: ${p.contractYears}a · ${formatCurrencyShortBRL(p.weeklyWage)}/sem`}
                              </div>
                            </td>
                            <td className="px-2 py-2.5 text-xs whitespace-nowrap text-white/70">
                              {row.clubShortName}
                            </td>
                            <td className="px-2 py-2.5 text-right tabular-nums text-white/65">{p.age}</td>
                            <td className="px-2 py-2.5 text-right text-[11px] whitespace-nowrap text-[#FFC53D]">
                              {row.currentStarsLabel}
                            </td>
                            <td className="px-2 py-2.5 text-right font-display text-base font-bold tabular-nums whitespace-nowrap text-white">
                              {p.overall} / {p.potential}
                            </td>
                            <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap text-white/80">
                              {formatCurrencyShortBRL(row.askingPrice)}
                            </td>
                            <td className="space-x-1.5 px-2 py-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setScoutTarget(p)}
                                className="focus-ring rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-white/80 hover:bg-white/[0.08]"
                              >
                                Olheiro
                              </button>
                              {row.clubId === null ? (
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() => onSignFreeAgent(p.id)}
                                  className="btn-confirm focus-ring rounded-[9px] px-2.5 py-1 text-xs font-bold disabled:opacity-45"
                                >
                                  Contratar
                                </button>
                              ) : (
                                <>
                                  {onNegotiateTransfer && (
                                    <button
                                      type="button"
                                      disabled={!sellerCanSell}
                                      onClick={() => setNegTarget({ clubId: row.clubId!, player: p })}
                                      className="btn-action focus-ring rounded-[9px] px-2.5 py-1 text-xs font-bold disabled:opacity-45"
                                    >
                                      Negociar
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={!canAfford || !sellerCanSell}
                                    onClick={() => onBuyPlayer(row.clubId!, p.id, row.askingPrice)}
                                    className="btn-confirm focus-ring rounded-[9px] px-2.5 py-1 text-xs font-bold disabled:opacity-45"
                                  >
                                    Pagar
                                  </button>
                                </>
                              )}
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
                          <td className="px-2 py-2.5">
                            <button
                              type="button"
                              onClick={() => onToggleShortlist?.(p.id)}
                              className="focus-ring rounded p-1 hover:bg-white/10"
                              style={{ color: isShort ? '#FFC53D' : '#64748B' }}
                            >
                              <Star className={`h-3.5 w-3.5 ${isShort ? 'fill-current' : ''}`} />
                            </button>
                          </td>
                          <td className="px-2 py-2.5 text-xs font-semibold text-[#6CC4F5]">
                            {POSITION_LABEL_PT[p.position]}
                          </td>
                          <td className="px-2 py-2.5 font-semibold text-white">{p.name}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-white/65">{p.age}</td>
                          <td className="px-2 py-2.5 text-right font-display text-base font-bold tabular-nums text-white">
                            {p.overall} / {p.potential}
                          </td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-white/80">
                            {formatCurrencyShortBRL(bonus)}
                          </td>
                          <td className="px-2 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => onSignFreeAgent(p.id)}
                              className="btn-confirm focus-ring rounded-[9px] px-3 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              Contratar
                            </button>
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
                          <td className="px-2 py-2.5">
                            <button
                              type="button"
                              onClick={() => onToggleShortlist?.(p.id)}
                              className="focus-ring rounded p-1 hover:bg-white/10"
                              style={{ color: isShort ? '#FFC53D' : '#64748B' }}
                            >
                              <Star className={`h-3.5 w-3.5 ${isShort ? 'fill-current' : ''}`} />
                            </button>
                          </td>
                          <td className="px-2 py-2.5 text-xs font-semibold text-[#6CC4F5]">
                            {POSITION_LABEL_PT[p.position]}
                          </td>
                          <td className="px-2 py-2.5 font-semibold text-white">{p.name}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-white/65">{p.age}</td>
                          <td className="px-2 py-2.5 text-right font-display text-base font-bold tabular-nums text-white">
                            {p.overall} / {p.potential}
                          </td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-white/80">
                            {formatCurrencyShortBRL(asking)}
                          </td>
                          <td className="space-x-1.5 px-2 py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setScoutTarget(p)}
                              className="focus-ring rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/[0.08]"
                            >
                              Olheiro
                            </button>
                            {onNegotiateTransfer && (
                              <button
                                type="button"
                                disabled={(selectedRival?.players.length ?? 0) <= 13}
                                onClick={() =>
                                  selectedRival && setNegTarget({ clubId: selectedRival.id, player: p })
                                }
                                className="btn-action focus-ring rounded-[9px] px-2.5 py-1.5 text-xs font-bold disabled:opacity-45"
                              >
                                Negociar
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() =>
                                selectedRival && onBuyPlayer(selectedRival.id, p.id, discountOffer)
                              }
                              className="focus-ring rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/[0.08] disabled:opacity-45"
                            >
                              Ofertar -15%
                            </button>
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => selectedRival && onBuyPlayer(selectedRival.id, p.id)}
                              className="btn-confirm focus-ring rounded-[9px] px-3 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              Pagar Pedida
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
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
              <div className="mt-4 rounded-[10px] border border-white/[0.08] bg-white/[0.025] p-4 text-xs">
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
                    className="focus-ring rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/[0.08]"
                  >
                    Fechar dossiê
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/50 p-2.5">
                    <div className="text-white/50">OVR / POT Estimado</div>
                    <div className="mt-0.5 font-bold tabular-nums text-white">
                      {report.estimatedOverallRange[0]}-{report.estimatedOverallRange[1]} /{' '}
                      {report.estimatedPotentialRange[0]}-{report.estimatedPotentialRange[1]}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/50 p-2.5">
                    <div className="text-white/50">Faixa de Valor</div>
                    <div className="mt-0.5 font-bold tabular-nums text-white">
                      {formatCurrencyShortBRL(report.estimatedValueRange[0])} –{' '}
                      {formatCurrencyShortBRL(report.estimatedValueRange[1])}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/50 p-2.5">
                    <div className="text-white/50">Encaixe e Perfil</div>
                    <div className="mt-0.5 font-semibold text-white">
                      {report.tacticalFit}% · {sanitizeUiText(report.personalityHint)}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#060D1A]/50 p-2.5">
                    <div className="text-white/50">Interesse / Risco Lesão</div>
                    <div className="mt-0.5 font-bold uppercase text-white">
                      {report.interestLevel} · {report.injuryRisk}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* 3. Training and Youth Academy */}
      {sectionTab === 'training_youth' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md lg:col-span-6">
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
                        className="focus-ring rounded-[9px] px-2.5 py-1 font-bold uppercase transition-colors"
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

          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md lg:col-span-6">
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
                    className="btn-action focus-ring inline-flex items-center gap-1 rounded-[9px] px-3 py-1.5 text-xs font-bold"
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
                {userClub.youthAcademy.map((y) => (
                  <div key={y.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <div className="font-semibold text-white">
                        <span className="mr-1.5 text-[#6CC4F5]">
                          {POSITION_LABEL_PT[y.position]}
                        </span>
                        {y.name}
                      </div>
                      <div className="text-[11px] tabular-nums text-white/55">
                        {y.age} anos · OVR {y.overall} · POT {y.potential} · Sal.{' '}
                        {formatCurrencyShortBRL(y.weeklyWage)}/sem
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPromoteYouth(y.id)}
                      className="btn-confirm focus-ring rounded-[9px] px-3 py-1.5 font-bold whitespace-nowrap"
                    >
                      Promover
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 3b. Comissão Técnica */}
      {sectionTab === 'staff' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md lg:col-span-6">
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

          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md lg:col-span-6">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3.5">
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
                      className="btn-confirm focus-ring shrink-0 rounded-[9px] px-3 py-1.5 font-bold disabled:opacity-45"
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
        <section className="space-y-4 rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md">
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
              <div className="text-white/55">Saldo Atual em Caixa</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
                {formatCurrencyShortBRL(userClub.budget)}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="text-white/55">Folha Mensal Projetada (4 sem.)</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#EF4444]">
                -{formatCurrencyShortBRL(weeklyWages * 4)}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="text-white/55">Cota Mensal TV + Patrocínio</div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#10B981]">
                +
                {formatCurrencyShortBRL(
                  (userClub.sponsor?.monthlyIncome ?? 0) +
                    (userClub.leagueId.includes('serie-d')
                      ? Math.round(75_000 + userClub.reputation * 1_800)
                      : userClub.leagueId.includes('serie-c')
                        ? Math.round(160_000 + userClub.reputation * 3_500)
                        : userClub.leagueId.includes('serie-b')
                          ? Math.round(360_000 + userClub.reputation * 7_500)
                          : Math.round(950_000 + userClub.reputation * 18_000))
                )}
              </div>
            </div>
            <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="text-white/55">Folga Salarial Semanal</div>
              <div
                className="mt-1 font-display text-2xl font-bold tabular-nums"
                style={{
                  color:
                    userClub.weeklyWageBudget - weeklyWages >= 0 ? '#10B981' : '#EF4444',
                }}
              >
                {formatCurrencyShortBRL(userClub.weeklyWageBudget - weeklyWages)}
              </div>
            </div>
          </div>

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
                          {item.desc}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={maxed || userClub.budget < cost}
                        onClick={() => onUpgradeFacility(item.key)}
                        className="btn-action focus-ring rounded-[9px] px-3 py-1.5 font-bold disabled:opacity-45"
                      >
                        {maxed ? 'Nível Máximo' : `Ampliar (${formatCurrencyShortBRL(cost)})`}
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
                  Atual: R$ {userClub.ticketPrice ?? 55}. Preços populares atraem público e elevam humor da torcida.
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { price: 40, label: 'Popular (R$ 40)' },
                  { price: 55, label: 'Padrão (R$ 55)' },
                  { price: 85, label: 'Premium (R$ 85)' },
                ].map((tier) => {
                  const active = (userClub.ticketPrice ?? 55) === tier.price;
                  return (
                    <button
                      key={tier.price}
                      type="button"
                      onClick={() => onSetTicketPrice(tier.price)}
                      className="focus-ring rounded-[9px] px-3 py-1.5 font-semibold transition-colors"
                      style={
                        active
                          ? { backgroundColor: '#6CC4F5', color: '#060D1A' }
                          : { backgroundColor: 'rgba(255, 255, 255, 0.05)', color: 'rgba(255, 255, 255, 0.7)' }
                      }
                    >
                      {tier.label}
                    </button>
                  );
                })}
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
                premiacao: 'Premiação',
                transmissao: 'TV',
                operacional: 'Operacional',
              };
              return (
                <div key={fin.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] tabular-nums text-white/45">
                      {formatCareerDate(fin.day, state.seasonYear)}
                    </span>
                    <span className="rounded-full bg-[#6CC4F5]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#6CC4F5]">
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="space-y-4 rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md lg:col-span-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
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
              <div className="rounded-[10px] border-l-4 border-[#EF4444] bg-[#EF4444]/10 p-3 text-xs font-semibold text-[#FCA5A5]">
                Ultimato ativo: {state.ultimatumRemaining} jogo(s) para recuperar a confiança da diretoria!
              </div>
            ) : state.boardAlertActive ? (
              <div className="rounded-[10px] border-l-4 border-[#FFC53D] bg-[#FFC53D]/10 p-3 text-xs font-semibold text-[#FFC53D]">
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
                            className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                            style={
                              eligible
                                ? { backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#10B981' }
                                : { backgroundColor: 'rgba(255, 197, 61, 0.14)', color: '#FFC53D' }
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

          <section className="rounded-[14px] border border-white/[0.08] bg-[#0D182A]/82 p-5 backdrop-blur-md lg:col-span-6">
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
        </div>
      )}

      {onNegotiateTransfer && (
        <NegotiationModal
          isOpen={Boolean(negTarget)}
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
          onClose={() => setNegTarget(null)}
        />
      )}
    </div>
  );
}
