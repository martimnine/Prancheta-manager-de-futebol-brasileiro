import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { computeMatchdayGateRevenue, evaluateSquadNeeds, type SimClub } from '../../sim';
import { evaluateCareerClubFinances } from '../../game/clubFinanceCycle';
import {
  evaluateClubCreditPolicy,
  evaluateMidSeasonBudgetBargain,
  getDisplayStadiumName,
} from '../../game/clubEconomyDepth';
import { evaluateClubLegends } from '../../game/squadDepthAndLegacy';
import {
  SCOUTING_ASSIGNMENTS,
  runScoutingAssignment,
  searchGlobalTransferMarket,
} from '../../game/cm16Systems';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import { buildClubNarrativeSnapshot } from '../../game/careerNarrativeEngine';
import {
  TRAINING_INTENSITY_EFFECTS,
  TRAINING_MICROCYCLE_CATALOG,
  generateScoutReport,
} from '../../game/deepSystems';
import {
  buildDeadlineDayOpportunities,
  computeFreeAgentSigningBonus,
  formatTransferWindowHeadline,
  getTransferWindowStatus,
} from '../../game/marketDealsEngine';
import {
  YOUTH_SCOUTING_REGIONS,
  academyPotentialLabel,
  academyRangeForReport,
  formatAcademyPotentialObservation,
  formatCurrencyShortBRL,
  getFacilityUpgradeCost,
  getUserClub,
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
import {
  DeepAnalysisSection,
  NarrativeBanner,
  StatusPill,
  SubTabStrip,
  TacticalPriorityStrip,
  type SubTabItem,
} from '../ui/PranchetaUI';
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
import { TransferHubView } from './transferHub/TransferHubView';
import {
  AcademyCapIcon,
  AddPlayerIcon,
  AlertTriangleIcon,
  AwardsLaurelIcon,
  BoardTableIcon,
  CheckCircleIcon,
  ClockMatchIcon,
  ClubOfficeIcon,
  ContractPenIcon,
  DoubleCheckIcon,
  EditPencilIcon,
  FinanceVaultIcon,
  HandshakeDealIcon,
  InboxEnvelopeIcon,
  PressMicIcon,
  ScoutGlassIcon,
  ShieldAlertIcon,
  SocialFeedIcon,
  StaffBriefcaseIcon,
  StaffGroupIcon,
  StarCrestIcon,
  TrainingConeIcon,
  TransferArrowsIcon,
} from './PranchetaIcons';

interface ClubOpsViewProps {
  state: GameState;
  surfaceMode?: 'all' | 'market' | 'club';
  initialIntent?: (ScreenNavigationIntent & { nonce: number }) | null;
  onSetTrainingFocus: (focus: TrainingFocus) => void;
  onSetTrainingIntensity?: (intensity: 'leve' | 'media' | 'alta') => void;
  onSetTicketPrice?: (price: number) => void;
  onRepayDebt?: (amount: number) => void;
  onTakeCredit?: (amount: number) => void;
  onSignNamingRights?: (
    sponsorName: string,
    commercialName: string,
    monthlyValueBrl: number,
    durationMonths: number
  ) => void;
  onResolveBudgetBargain?: (accept: boolean) => void;
  onInaugurateLegendBust?: (playerId: string) => void;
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
  onAcceptIncomingOffer?: (offerId: string) => void;
  onRejectIncomingOffer?: (offerId: string) => void;
  onCounterIncomingOffer?: (offerId: string, requestedFee: number) => void;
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

const LazyStadium3DPreview = React.lazy(() =>
  import('./Stadium3DPreview').then((m) => ({ default: m.Stadium3DPreview }))
);

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

type ClubOpsSectionTab =
  | 'news'
  | 'transfers'
  | 'training_youth'
  | 'staff'
  | 'finance'
  | 'board_press';

type ClubSurfaceTab = 'finance' | 'board_press' | 'training_youth' | 'staff';
type MarketSurfaceTab = 'global' | 'shortlist' | 'scouting' | 'free' | 'clubs';

function resolveClubModeTab(intent?: ScreenNavigationIntent | null): ClubSurfaceTab {
  const opsTab = intent?.clubOpsTab;
  if (
    opsTab === 'finance' ||
    opsTab === 'board_press' ||
    opsTab === 'training_youth' ||
    opsTab === 'staff'
  ) {
    return opsTab;
  }
  const clubTab = intent?.clubTab;
  if (clubTab === 'training_youth') return 'training_youth';
  if (clubTab === 'infrastructure') return 'staff';
  return 'finance';
}

function mapGapSectorToPosition(sector: string | null): PlayerPosition | 'ALL' {
  switch (sector) {
    case 'GOL':
      return 'GK';
    case 'LAT':
      return 'LB';
    case 'ZAG':
      return 'CB';
    case 'MEI':
      return 'CM';
    case 'PON':
      return 'LW';
    case 'ATA':
      return 'ST';
    default:
      return 'ALL';
  }
}

interface NamingRightsOfferPreview {
  id: string;
  sponsorName: string;
  commercialName: string;
  sectorLabel: string;
  monthlyValueBrl: number;
  durationMonths: number;
  totalValueBrl: number;
}

function buildNamingRightsProposals(
  club: GameState['clubs'][number],
  leagueId: string
): NamingRightsOfferPreview[] {
  const lowerLeague = (leagueId || '').toLowerCase();
  const divisionFactor = lowerLeague.includes('serie-d')
    ? 0.16
    : lowerLeague.includes('serie-c')
      ? 0.28
      : lowerLeague.includes('serie-b')
        ? 0.52
        : lowerLeague.includes('serie-a')
          ? 1.0
          : club.tier === 'grande'
            ? 1.0
            : club.tier === 'pequeno'
              ? 0.24
              : 0.52;

  const repFactor = Math.max(0.42, (club.reputation - 38) / 46);
  const capFactor = Math.max(0.48, Math.min(1.42, club.stadiumCapacity / 34_000));
  const baseMonthly = Math.max(
    35_000,
    Math.round((640_000 * divisionFactor * repFactor * capFactor) / 5_000) * 5_000
  );

  const originalName =
    club.stadiumNamingRights?.originalName ??
    club.lastExpiredNamingRights?.originalName ??
    club.stadium;
  const isLowerTier = divisionFactor <= 0.3;

  const formatCommercialName = (brandShort: string) => {
    if (originalName.toLowerCase().startsWith('arena')) {
      return `${originalName} ${brandShort}`;
    }
    return `${brandShort} ${originalName}`;
  };

  const templates = isLowerTier
    ? [
        {
          id: 'nr-short',
          sponsorName: 'Cooperativa Ouro Verde',
          brandShort: 'Ouro Verde',
          sectorLabel: 'Agronegócio Regional',
          factor: 0.92,
          durationMonths: 12,
        },
        {
          id: 'nr-mid',
          sponsorName: 'Rede MaxFibra',
          brandShort: 'MaxFibra',
          sectorLabel: 'Telecomunicações',
          factor: 1.06,
          durationMonths: 24,
        },
        {
          id: 'nr-long',
          sponsorName: 'Grupo Atlântico Varejo',
          brandShort: 'Atlântico',
          sectorLabel: 'Varejo Nacional',
          factor: 1.18,
          durationMonths: 36,
        },
      ]
    : [
        {
          id: 'nr-short',
          sponsorName: 'Banco Horizonte',
          brandShort: 'Horizonte',
          sectorLabel: 'Serviços Financeiros',
          factor: 0.92,
          durationMonths: 12,
        },
        {
          id: 'nr-mid',
          sponsorName: 'Veloce Telecom',
          brandShort: 'Veloce',
          sectorLabel: 'Telecomunicações',
          factor: 1.06,
          durationMonths: 24,
        },
        {
          id: 'nr-long',
          sponsorName: 'Meridional Seguros',
          brandShort: 'Meridional',
          sectorLabel: 'Seguradora Nacional',
          factor: 1.18,
          durationMonths: 36,
        },
      ];

  return templates.map((tpl) => {
    const monthlyValueBrl = Math.max(
      30_000,
      Math.round((baseMonthly * tpl.factor) / 5_000) * 5_000
    );
    return {
      id: tpl.id,
      sponsorName: tpl.sponsorName,
      commercialName: formatCommercialName(tpl.brandShort),
      sectorLabel: tpl.sectorLabel,
      monthlyValueBrl,
      durationMonths: tpl.durationMonths,
      totalValueBrl: monthlyValueBrl * tpl.durationMonths,
    };
  });
}

export function ClubOpsView({
  state,
  surfaceMode = 'all',
  initialIntent,
  onSetTrainingFocus,
  onSetTrainingIntensity,
  onSetTicketPrice,
  onRepayDebt,
  onTakeCredit,
  onSignNamingRights,
  onResolveBudgetBargain,
  onInaugurateLegendBust,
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
  onAcceptIncomingOffer,
  onRejectIncomingOffer,
  onCounterIncomingOffer,
  onSignBosman,
  onSignLoanWithOption,
  onExerciseLoanOption,
  onRenewOwnPlayer,
  onOnboardingEvent,
  actionFeedback,
  economyMode = false,
}: ClubOpsViewProps) {
  const userClub = getUserClub(state);
  const [sectionTab, setSectionTab] = useState<ClubOpsSectionTab>(() => {
    if (surfaceMode === 'market') return 'transfers';
    if (surfaceMode === 'club') return resolveClubModeTab(initialIntent);
    if (initialIntent?.clubOpsTab) return initialIntent.clubOpsTab;
    if (initialIntent?.clubTab) return resolveClubModeTab(initialIntent);
    return 'news';
  });
  const [newsFilter, setNewsFilter] = useState<'ALL' | NewsCategory>('ALL');
  const [legacyMarketMode, setLegacyMarketMode] = useState<boolean>(false);
  const [marketTab, setMarketTab] = useState<MarketSurfaceTab>(
    initialIntent?.clubOpsMarketTab ?? 'global'
  );
  const [rivalClubId, setRivalClubId] = useState<string>(
    state.clubs.find((c) => c.id !== userClub.id)?.id ?? ''
  );
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<PlayerPosition | 'ALL'>('ALL');
  const [nationalityFilter, setNationalityFilter] = useState<string>('ALL');
  const [minOvrFilter, setMinOvrFilter] = useState<number>(0);
  const [maxAgeFilter, setMaxAgeFilter] = useState<number>(0);
  const [maxPriceFilter, setMaxPriceFilter] = useState<number>(0);
  const [expiringOnly, setExpiringOnly] = useState<boolean>(false);
  type MarketSortKey =
    | 'position'
    | 'name'
    | 'clubName'
    | 'age'
    | 'overall'
    | 'potential'
    | 'contractYears'
    | 'weeklyWage'
    | 'appearances'
    | 'contrib'
    | 'averageRating'
    | 'price';
  const [marketSort, setMarketSort] = useState<{
    key: MarketSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'overall', dir: 'desc' });
  type ScoutHitSortKey =
    | 'position'
    | 'name'
    | 'age'
    | 'verdict'
    | 'overall'
    | 'potential'
    | 'askingPrice';
  const [scoutHitsSort, setScoutHitsSort] = useState<{
    key: ScoutHitSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'overall', dir: 'desc' });
  type YouthSortKey = 'position' | 'name' | 'age' | 'overall' | 'potential' | 'weeklyWage';
  const [youthSort, setYouthSort] = useState<{
    key: YouthSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'overall', dir: 'desc' });
  type StaffCurrentSortKey = 'role' | 'name' | 'rating' | 'contractMonths' | 'salaryMonthly';
  const [staffCurrentSort, setStaffCurrentSort] = useState<{
    key: StaffCurrentSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'rating', dir: 'desc' });
  type StaffMarketSortKey = 'role' | 'name' | 'rating' | 'salaryMonthly' | 'fee';
  const [staffMarketSort, setStaffMarketSort] = useState<{
    key: StaffMarketSortKey;
    dir: 'asc' | 'desc';
  }>({ key: 'rating', dir: 'desc' });
  const [negTarget, setNegTarget] = useState<{ clubId: string; player: Player } | null>(null);
  const [scoutTarget, setScoutTarget] = useState<Player | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const transferWindow = useMemo(
    () => getTransferWindowStatus(state.currentDay),
    [state.currentDay]
  );
  const narrative = useMemo(() => buildClubNarrativeSnapshot(state), [state]);
  const marketOpen = transferWindow.isOpen;
  const closedMarketTitle = 'Janela de transferências fechada';
  const openNegotiation = (clubId: string, player: Player) => {
    if (!marketOpen) return;
    setNegTarget({ clubId, player });
  };
  const deadlineDeals = useMemo(() => buildDeadlineDayOpportunities(state), [state]);
  const activeIncomingOffers = useMemo(
    () =>
      (state.incomingTransferOffers ?? []).filter(
        (o) => o.status === 'pending' || o.status === 'countered'
      ),
    [state.incomingTransferOffers]
  );
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterOfferAmount, setCounterOfferAmount] = useState<number>(0);
  const clubScoutRating = userClub.staff?.find((s) => s.role === 'olheiro')?.rating ?? 68;
  const activeAssignmentId: ScoutingAssignmentId =
    state.activeScoutingAssignment ?? 'promessas_sub21';
  const shortlistCount = (state.shortlistPlayerIds ?? []).length;

  useEffect(() => {
    if (surfaceMode === 'market') {
      setSectionTab('transfers');
      if (initialIntent?.clubOpsMarketTab) {
        setMarketTab(initialIntent.clubOpsMarketTab);
      }
      return;
    }
    if (surfaceMode === 'club') {
      if (initialIntent) {
        setSectionTab(resolveClubModeTab(initialIntent));
      } else {
        setSectionTab((prev) =>
          prev === 'news' || prev === 'transfers' ? 'finance' : prev
        );
      }
      return;
    }
    if (!initialIntent) return;
    if (initialIntent.clubOpsTab) {
      setSectionTab(initialIntent.clubOpsTab);
    } else if (initialIntent.clubTab) {
      setSectionTab(resolveClubModeTab(initialIntent));
    }
    if (initialIntent.clubOpsMarketTab) {
      setMarketTab(initialIntent.clubOpsMarketTab);
    }
  }, [surfaceMode, initialIntent?.nonce]);

  const effectiveSectionTab: ClubOpsSectionTab =
    surfaceMode === 'market'
      ? 'transfers'
      : surfaceMode === 'club' && (sectionTab === 'news' || sectionTab === 'transfers')
        ? 'finance'
        : sectionTab;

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
    return state.freeAgents.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        POSITION_LABEL_PT[p.position].toLowerCase().includes(q)
    );
  }, [state.freeAgents, search]);

  const rivalPlayers = useMemo(() => {
    if (!selectedRival) return [];
    const q = search.trim().toLowerCase();
    return selectedRival.players.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        POSITION_LABEL_PT[p.position].toLowerCase().includes(q)
    );
  }, [selectedRival, search]);

  const availableNationalities = useMemo(() => {
    const set = new Set<string>();
    for (const p of state.freeAgents) {
      if (p.nationality) set.add(p.nationality);
    }
    for (const club of state.clubs) {
      if (club.id === userClub.id) continue;
      for (const p of club.players) {
        if (p.nationality) set.add(p.nationality);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  }, [state.freeAgents, state.clubs, userClub.id]);

  const globalMarketRows = useMemo(() => {
    const base = searchGlobalTransferMarket(state, {
      query: search,
      position: posFilter,
      minOverall: minOvrFilter > 0 ? minOvrFilter : undefined,
      maxAge: maxAgeFilter > 0 ? maxAgeFilter : undefined,
      maxPrice: maxPriceFilter > 0 ? maxPriceFilter : undefined,
      contractExpiringOnly: expiringOnly,
      shortlistOnly: marketTab === 'shortlist',
      sortBy: 'overall',
    });
    if (nationalityFilter === 'ALL') return base;
    return base.filter((r) => r.player.nationality === nationalityFilter);
  }, [
    state,
    search,
    posFilter,
    nationalityFilter,
    minOvrFilter,
    maxAgeFilter,
    maxPriceFilter,
    expiringOnly,
    marketTab,
  ]);

  const clubMapById = useMemo(
    () => new Map(state.clubs.map((c) => [c.id, c])),
    [state.clubs]
  );

  const shortlistSet = useMemo(
    () => new Set(state.shortlistPlayerIds ?? []),
    [state.shortlistPlayerIds]
  );

  const toggleMarketSort = (key: MarketSortKey, defaultDir: 'asc' | 'desc' = 'desc') => {
    setMarketSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: defaultDir }
    );
  };

  const unifiedMarketRows = useMemo(() => {
    type MarketRowItem = {
      player: Player;
      clubId: string | null;
      clubName: string;
      clubShortName: string;
      price: number;
      isShortlisted: boolean;
      sellerCanSell: boolean;
    };
    let items: MarketRowItem[];
    if (marketTab === 'global' || marketTab === 'shortlist') {
      items = globalMarketRows.map((row) => {
        const sellerClub = row.clubId ? clubMapById.get(row.clubId) ?? null : null;
        return {
          player: row.player,
          clubId: row.clubId,
          clubName: row.clubName,
          clubShortName: row.clubShortName,
          price: row.askingPrice,
          isShortlisted: row.isShortlisted,
          sellerCanSell: !sellerClub || sellerClub.players.length > 13,
        };
      });
    } else if (marketTab === 'free') {
      items = freeAgentList.map((p) => ({
        player: p,
        clubId: null,
        clubName: 'Sem Clube (Livre)',
        clubShortName: 'LIVRE',
        price: computeFreeAgentSigningBonus(p),
        isShortlisted: shortlistSet.has(p.id),
        sellerCanSell: true,
      }));
    } else if (marketTab === 'clubs') {
      items = rivalPlayers.map((p) => ({
        player: p,
        clubId: selectedRival?.id ?? null,
        clubName: selectedRival?.name ?? 'Clube Rival',
        clubShortName: selectedRival?.shortName ?? 'RIV',
        price: Math.round(p.marketValue * 1.15),
        isShortlisted: shortlistSet.has(p.id),
        sellerCanSell: (selectedRival?.players.length ?? 0) > 13,
      }));
    } else {
      items = [];
    }

    const mult = marketSort.dir === 'asc' ? 1 : -1;
    const sorted = [...items].sort((a, b) => {
      let cmp = 0;
      switch (marketSort.key) {
        case 'position':
          cmp = POSITION_LABEL_PT[a.player.position].localeCompare(
            POSITION_LABEL_PT[b.player.position],
            'pt-BR',
            { sensitivity: 'base' }
          );
          break;
        case 'name':
          cmp = a.player.name.localeCompare(b.player.name, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'clubName':
          cmp = a.clubName.localeCompare(b.clubName, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'age':
          cmp = a.player.age - b.player.age;
          break;
        case 'overall':
          cmp = a.player.overall - b.player.overall;
          break;
        case 'potential':
          cmp = a.player.potential - b.player.potential;
          break;
        case 'contractYears': {
          const aContract = a.clubId === null ? 0 : a.player.contractYears;
          const bContract = b.clubId === null ? 0 : b.player.contractYears;
          cmp = aContract - bContract;
          break;
        }
        case 'weeklyWage':
          cmp = a.player.weeklyWage - b.player.weeklyWage;
          break;
        case 'appearances':
          cmp = a.player.appearances - b.player.appearances;
          break;
        case 'contrib': {
          const aGa = a.player.goals + a.player.assists;
          const bGa = b.player.goals + b.player.assists;
          cmp = aGa - bGa || a.player.goals - b.player.goals;
          break;
        }
        case 'averageRating': {
          const aValid = a.player.appearances > 0 && a.player.averageRating > 0;
          const bValid = b.player.appearances > 0 && b.player.averageRating > 0;
          if (!aValid && !bValid) return 0;
          if (!aValid) return 1;
          if (!bValid) return -1;
          cmp = a.player.averageRating - b.player.averageRating;
          break;
        }
        case 'price':
          cmp = a.price - b.price;
          break;
      }
      return cmp !== 0
        ? cmp * mult
        : b.player.overall - a.player.overall ||
            a.player.name.localeCompare(b.player.name, 'pt-BR', { sensitivity: 'base' });
    });

    return sorted;
  }, [
    marketTab,
    globalMarketRows,
    freeAgentList,
    rivalPlayers,
    selectedRival,
    clubMapById,
    shortlistSet,
    marketSort,
  ]);

  const scoutAssignmentHits = useMemo(
    () => runScoutingAssignment(state, activeAssignmentId),
    [state, activeAssignmentId]
  );

  const sortedScoutHits = useMemo(() => {
    const verdictRank = (v: string) =>
      v === 'Prioridade' ? 3 : v === 'Boa Opção' ? 2 : 1;
    const mult = scoutHitsSort.dir === 'asc' ? 1 : -1;
    return [...scoutAssignmentHits].sort((a, b) => {
      let cmp = 0;
      switch (scoutHitsSort.key) {
        case 'position':
          cmp = POSITION_LABEL_PT[a.player.position].localeCompare(
            POSITION_LABEL_PT[b.player.position],
            'pt-BR',
            { sensitivity: 'base' }
          );
          break;
        case 'name':
          cmp = a.player.name.localeCompare(b.player.name, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'age':
          cmp = a.player.age - b.player.age;
          break;
        case 'verdict':
          cmp = verdictRank(a.verdict) - verdictRank(b.verdict);
          break;
        case 'overall':
          cmp = a.player.overall - b.player.overall;
          break;
        case 'potential':
          cmp = a.player.potential - b.player.potential;
          break;
        case 'askingPrice':
          cmp = a.askingPrice - b.askingPrice;
          break;
      }
      return cmp !== 0 ? cmp * mult : b.player.overall - a.player.overall;
    });
  }, [scoutAssignmentHits, scoutHitsSort]);

  const sortedYouthAcademy = useMemo(() => {
    const parsePotScore = (label: string) => {
      const nums = label.match(/\d+/g)?.map(Number) ?? [];
      if (nums.length >= 2) return (nums[0] + nums[1]) / 2;
      if (nums.length === 1) return nums[0];
      return 0;
    };
    const mult = youthSort.dir === 'asc' ? 1 : -1;
    return [...userClub.youthAcademy].sort((a, b) => {
      let cmp = 0;
      switch (youthSort.key) {
        case 'position':
          cmp = POSITION_LABEL_PT[a.position].localeCompare(
            POSITION_LABEL_PT[b.position],
            'pt-BR',
            { sensitivity: 'base' }
          );
          break;
        case 'name':
          cmp = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'age':
          cmp = a.age - b.age;
          break;
        case 'overall':
          cmp = a.overall - b.overall;
          break;
        case 'potential':
          cmp =
            parsePotScore(academyPotentialLabel(a, userClub)) -
            parsePotScore(academyPotentialLabel(b, userClub));
          break;
        case 'weeklyWage':
          cmp = a.weeklyWage - b.weeklyWage;
          break;
      }
      return cmp !== 0 ? cmp * mult : b.overall - a.overall;
    });
  }, [userClub, youthSort]);

  const sortedCurrentStaff = useMemo(() => {
    const mult = staffCurrentSort.dir === 'asc' ? 1 : -1;
    return [...(userClub.staff ?? [])].sort((a, b) => {
      let cmp = 0;
      switch (staffCurrentSort.key) {
        case 'role':
          cmp = STAFF_ROLE_LABELS[a.role].localeCompare(STAFF_ROLE_LABELS[b.role], 'pt-BR', {
            sensitivity: 'base',
          });
          break;
        case 'name':
          cmp = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'rating':
          cmp = a.rating - b.rating;
          break;
        case 'contractMonths':
          cmp = a.contractMonths - b.contractMonths;
          break;
        case 'salaryMonthly':
          cmp = a.salaryMonthly - b.salaryMonthly;
          break;
      }
      return cmp !== 0 ? cmp * mult : b.rating - a.rating;
    });
  }, [userClub.staff, staffCurrentSort]);

  const sortedStaffMarket = useMemo(() => {
    const mult = staffMarketSort.dir === 'asc' ? 1 : -1;
    return [...(state.staffMarket ?? [])].sort((a, b) => {
      let cmp = 0;
      switch (staffMarketSort.key) {
        case 'role':
          cmp = STAFF_ROLE_LABELS[a.role].localeCompare(STAFF_ROLE_LABELS[b.role], 'pt-BR', {
            sensitivity: 'base',
          });
          break;
        case 'name':
          cmp = a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'rating':
          cmp = a.rating - b.rating;
          break;
        case 'salaryMonthly':
          cmp = a.salaryMonthly - b.salaryMonthly;
          break;
        case 'fee':
          cmp = a.salaryMonthly * 2 - b.salaryMonthly * 2;
          break;
      }
      return cmp !== 0 ? cmp * mult : b.rating - a.rating;
    });
  }, [state.staffMarket, staffMarketSort]);

  const marketSortSelectValue = `${marketSort.key}:${marketSort.dir}`;
  const MARKET_SORT_PRESETS: ReadonlyArray<{ value: string; label: string }> = [
    { value: 'overall:desc', label: 'Ordenar: Maior OVR' },
    { value: 'potential:desc', label: 'Ordenar: Maior Potencial' },
    { value: 'price:asc', label: 'Ordenar: Menor Pedida' },
    { value: 'age:asc', label: 'Ordenar: Mais Jovem' },
    { value: 'weeklyWage:asc', label: 'Ordenar: Menor Salário' },
    { value: 'contractYears:asc', label: 'Ordenar: Menor Contrato' },
    { value: 'contrib:desc', label: 'Ordenar: Mais G+A' },
    { value: 'averageRating:desc', label: 'Ordenar: Maior Nota' },
  ];
  const isPresetMarketSort = MARKET_SORT_PRESETS.some((p) => p.value === marketSortSelectValue);
  const marketSortColumnLabels: Record<MarketSortKey, string> = {
    position: 'Posição',
    name: 'Atleta',
    clubName: 'Clube',
    age: 'Idade',
    overall: 'OVR',
    potential: 'POT',
    contractYears: 'Contrato',
    weeklyWage: 'Salário',
    appearances: 'Jogos',
    contrib: 'G+A',
    averageRating: 'Nota',
    price: 'Pedida',
  };

  const renderSortHeaderButton = <K extends string>(
    current: { key: K; dir: 'asc' | 'desc' },
    key: K,
    label: string,
    onClick: () => void,
    align: 'left' | 'right' = 'left',
    extraClass = ''
  ) => {
    const active = current.key === key;
    return (
      <button
        type="button"
        onClick={onClick}
        className={`focus-ring inline-flex items-center gap-1 whitespace-nowrap uppercase tracking-[0.1em] transition-colors hover:text-white ${
          align === 'right' ? 'flex-row-reverse' : ''
        } ${active ? 'text-[#6CC4F5]' : ''} ${extraClass}`}
      >
        <span>{label}</span>
        <span
          aria-hidden="true"
          className={active ? 'text-[9px] text-[#6CC4F5]' : 'text-[9px] opacity-35'}
        >
          {active ? (current.dir === 'asc' ? '▲' : '▼') : '⇅'}
        </span>
      </button>
    );
  };

  const filteredNews = useMemo(
    () => state.news.filter((n) => newsFilter === 'ALL' || n.category === newsFilter),
    [state.news, newsFilter]
  );

  const weeklyWages = userClub.players.reduce((s, p) => s + p.weeklyWage, 0);
  const financeBooks = useMemo(() => evaluateCareerClubFinances(userClub), [userClub]);
  const displayStadiumName = useMemo(
    () => getDisplayStadiumName(userClub, state.currentDay),
    [userClub, state.currentDay]
  );
  const originalStadiumName =
    userClub.stadiumNamingRights?.originalName ??
    userClub.lastExpiredNamingRights?.originalName ??
    userClub.stadium;
  const activeNamingRights =
    userClub.stadiumNamingRights && state.currentDay <= userClub.stadiumNamingRights.endDay
      ? userClub.stadiumNamingRights
      : null;
  const namingRightsOffers = useMemo(
    () => buildNamingRightsProposals(userClub, state.leagueId),
    [userClub, state.leagueId]
  );
  const creditPolicy = useMemo(() => evaluateClubCreditPolicy(userClub), [userClub]);
  const activeBudgetBargain = useMemo(
    () => state.pendingBudgetBargain ?? evaluateMidSeasonBudgetBargain(state).proposal,
    [state]
  );
  const clubLegendsReport = useMemo(
    () => evaluateClubLegends(state, userClub),
    [state, userClub]
  );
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

  const unreadNewsCount = useMemo(
    () => state.news.filter((n) => !n.read).length,
    [state.news]
  );

  const activeOptionLoansCount = useMemo(
    () =>
      (state.loans ?? []).filter(
        (l) => l.toClubId === state.userClubId && (l.buyOptionFee ?? 0) > 0 && !l.buyOptionExercised
      ).length,
    [state.loans, state.userClubId]
  );

  const gapFilterPosition = mapGapSectorToPosition(narrative.squad.urgentGapPosition);
  const isGapFilterActive =
    gapFilterPosition !== 'ALL' && posFilter === gapFilterPosition && marketTab === 'global';

  const handleToggleUrgentGapFilter = () => {
    setMarketTab('global');
    if (gapFilterPosition === 'ALL') return;
    setPosFilter((prev) => (prev === gapFilterPosition ? 'ALL' : gapFilterPosition));
    onOnboardingEvent?.({ marketNeedIdentified: true, marketSearched: true });
  };

  const marketSubTabItems: ReadonlyArray<SubTabItem<MarketSurfaceTab>> = [
    { id: 'global', label: 'Explorar Mercado' },
    { id: 'shortlist', label: 'Lista de Alvos', count: shortlistCount },
    { id: 'scouting', label: 'Olheiros' },
    { id: 'free', label: 'Agentes Livres', count: state.freeAgents.length },
    { id: 'clubs', label: 'Clubes Rivais' },
  ];

  const boardAlertIndicator = state.sackedAlert
    ? 'Urgente'
    : state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined
      ? 'Ultimato'
      : state.boardAlertActive
        ? 'Alerta'
        : undefined;

  const clubSubTabItems: ReadonlyArray<SubTabItem<ClubSurfaceTab>> = [
    { id: 'finance', label: 'Finanças e Naming Rights' },
    {
      id: 'board_press',
      label: 'Diretoria e Carreira',
      count: boardAlertIndicator,
    },
    { id: 'training_youth', label: 'Treino e Base' },
    { id: 'staff', label: 'Comissão e Obras' },
  ];

  const allSubTabItems: ReadonlyArray<SubTabItem<ClubOpsSectionTab>> = [
    { id: 'news', label: 'Notícias', count: unreadNewsCount },
    { id: 'transfers', label: 'Transferências' },
    { id: 'training_youth', label: 'Treino e Base' },
    { id: 'staff', label: 'Comissão Técnica' },
    { id: 'finance', label: 'Finanças e Obras' },
    { id: 'board_press', label: 'Diretoria e Imprensa', count: boardAlertIndicator },
  ];

  const clubHeaderStatus = (() => {
    if (effectiveSectionTab === 'finance') {
      return {
        tone: narrative.finance.tone,
        label: narrative.finance.badge,
        headline: narrative.finance.headline,
        detail: narrative.finance.detail,
      };
    }
    if (effectiveSectionTab === 'board_press') {
      return {
        tone: narrative.boardAndFans.tone,
        label: narrative.boardAndFans.badge,
        headline: narrative.boardAndFans.headline,
        detail: null as string | null,
      };
    }
    if (effectiveSectionTab === 'training_youth') {
      return {
        tone: narrative.squad.tone,
        label:
          narrative.squad.tone === 'positive'
            ? 'Elenco equilibrado'
            : narrative.squad.tone === 'warning'
              ? 'Ajustes no elenco'
              : 'Alerta no elenco',
        headline: narrative.squad.headline,
        detail: null as string | null,
      };
    }
    return {
      tone: 'club' as const,
      label: `Comissão ${(userClub.staff ?? []).length}/5`,
      headline: `Estádio: ${sanitizeUiText(displayStadiumName)} · Estrutura e comissão sustentam a evolução do projeto.`,
      detail: null as string | null,
    };
  })();

  const editorButton = onApplyEditorState ? (
    <button
      type="button"
      onClick={() => setEditorOpen(true)}
      className="focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-[9px] border border-[#FFC53D]/35 bg-[#FFC53D]/10 px-2.5 py-1 text-xs font-bold text-[#FFC53D] transition-colors hover:bg-[#FFC53D]/20"
    >
      <EditPencilIcon className="h-3.5 w-3.5" aria-hidden />
      <span>Editor Prancheta</span>
    </button>
  ) : null;

  const renderFacilityUpgrades = () => {
    if (!onUpgradeFacility) return null;
    const facForStadium = userClub.facilities ?? {
      stadiumLevel: 2,
      ctLevel: 2,
      medicalLevel: 2,
      youthLevel: 2,
    };
    const stadiumCost = getFacilityUpgradeCost(facForStadium.stadiumLevel);
    return (
      <div className="space-y-3.5">
        {/* Maquete 3D Low-Poly do Estádio do Clube */}
        <Suspense
          fallback={
            <div className="p-surface flex h-[280px] items-center justify-center text-xs text-[#9EA6A0]">
              Carregando maquete 3D do estádio...
            </div>
          }
        >
          <LazyStadium3DPreview
            clubId={userClub.id}
            clubName={userClub.name}
            clubShortName={userClub.shortName}
            stadiumName={originalStadiumName}
            displayStadiumName={displayStadiumName}
            stadiumCapacity={userClub.stadiumCapacity}
            stadiumLevel={facForStadium.stadiumLevel}
            clubPrimary={userClub.colors.primary}
            clubSecondary={userClub.colors.secondary}
            tier={userClub.tier}
            hasNamingRights={Boolean(activeNamingRights)}
            underConstruction={Boolean(userClub.stadiumWork)}
            workRemainingDays={userClub.stadiumWork?.remainingDays ?? 0}
            workDurationDays={userClub.stadiumWork?.durationDays ?? 14}
            hasLegendBust={(userClub.legendBusts ?? []).length > 0}
            nextUpgradeCostLabel={
              facForStadium.stadiumLevel < 5 ? formatCurrencyShortBRL(stadiumCost) : null
            }
            canAffordUpgrade={userClub.budget >= stadiumCost}
            onUpgradeStadium={() => onUpgradeFacility('stadiumLevel')}
          />
        </Suspense>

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
              Boolean(userClub.stadiumWork);
            const remaining = userClub.stadiumWork?.remainingDays ?? 0;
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
                  className="p-interactive focus-ring min-h-[38px] rounded-[9px] border border-[#FFC53D]/35 bg-[#FFC53D]/12 px-3 py-1.5 font-semibold text-[#FFC53D] hover:border-[#FFC53D]/60 hover:bg-[#FFC53D]/20 disabled:opacity-45 sm:min-h-0"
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
    );
  };

  if (surfaceMode === 'market' && !legacyMarketMode) {
    return (
      <TransferHubView
        state={state}
        userClub={userClub}
        actionFeedback={actionFeedback}
        economyMode={economyMode}
        onSignFreeAgent={onSignFreeAgent}
        onBuyPlayer={onBuyPlayer}
        onNegotiateTransfer={onNegotiateTransfer}
        onToggleShortlist={onToggleShortlist}
        onAcceptIncomingOffer={onAcceptIncomingOffer}
        onRejectIncomingOffer={onRejectIncomingOffer}
        onCounterIncomingOffer={onCounterIncomingOffer}
        onSignLoanWithOption={onSignLoanWithOption}
        onRenewOwnPlayer={onRenewOwnPlayer}
        onOpenLegacyMarket={() => setLegacyMarketMode(true)}
      />
    );
  }

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Camada 1 + Camada 2: Separação Editorial por Pilar */}
      {surfaceMode === 'market' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLegacyMarketMode(false)}
              className="focus-ring inline-flex items-center gap-1.5 rounded-[8px] border border-[#DC2626]/40 bg-[#DC2626]/12 px-3 py-1.5 text-xs font-bold text-[#FECACA] transition-colors hover:bg-[#DC2626]/22 hover:text-white"
            >
              <span>← Voltar à Central de Transferências</span>
            </button>
            <span className="text-[11px] font-semibold text-[#8E9691]">
              Modo Clássico · Olheiros e Relatórios
            </span>
          </div>
          {/* Camada 1 — Cabeçalho Editorial de Mercado (alinhado ao padrão limpo de estúdio) */}
          <header className="border-b border-white/[0.07] pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-stretch gap-3">
                <span
                  aria-hidden="true"
                  className="w-[3px] shrink-0 rounded-[1px]"
                  style={{
                    backgroundColor: 'var(--club-primary, #22C55E)',
                  }}
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="font-display text-2xl font-extrabold leading-none tracking-[-0.02em] text-white sm:text-[32px]">
                      Mercado de Transferências
                    </h1>
                    <div
                      role="status"
                      aria-label={`Status da janela de transferências: ${narrative.market.isOpen ? 'Aberta' : 'Fechada'}`}
                      className="inline-flex items-center gap-2 rounded-[3px] border border-white/[0.12] border-l-2 bg-[#141716] px-3 py-1.5"
                      style={{
                        borderLeftColor: narrative.market.isOpen ? '#22C55E' : '#9EA6A0',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-[1px]"
                        style={{
                          backgroundColor: narrative.market.isOpen ? '#22C55E' : '#9EA6A0',
                        }}
                      />
                      <span className="inline-flex items-center gap-1.5 text-[11px] uppercase leading-none tracking-[0.12em]">
                        <span className="font-semibold text-[#9EA6A0]">Janela:</span>
                        <span
                          className="font-bold"
                          style={{
                            color: narrative.market.isOpen ? '#4ADE80' : '#E1E3DF',
                          }}
                        >
                          {narrative.market.isOpen ? 'Aberta' : 'Fechada'}
                        </span>
                      </span>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[#A8ACA8] sm:text-[13px]">
                    {narrative.market.headline}
                  </p>
                  {narrative.squad.urgentGapLabel && (
                    <div className="pt-1">
                      <TacticalPriorityStrip
                        windowText={
                          transferWindow.isOpen
                            ? `Janela aberta: ${transferWindow.daysRemaining} dias`
                            : 'Janela fechada'
                        }
                        gapLabel={narrative.squad.urgentGapLabel}
                        actionLabel={
                          gapFilterPosition !== 'ALL'
                            ? `Filtrar ${POSITION_LABEL_PT[gapFilterPosition]}`
                            : undefined
                        }
                        activeActionLabel={
                          gapFilterPosition !== 'ALL'
                            ? `Filtro: ${POSITION_LABEL_PT[gapFilterPosition]}`
                            : undefined
                        }
                        active={isGapFilterActive}
                        onAction={
                          gapFilterPosition !== 'ALL'
                            ? handleToggleUrgentGapFilter
                            : undefined
                        }
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end justify-center text-right tabular-nums">
                <span className="text-[10px] font-semibold uppercase tracking-[0.11em] text-[var(--color-text-secondary)]">
                  Saldo disponível
                </span>
                <span className="font-display text-2xl font-bold leading-tight text-white sm:text-[26px]">
                  {formatCurrencyShortBRL(userClub.budget)}
                </span>
                <span className="text-[11px] text-[var(--color-text-secondary)]">
                  Elenco {userClub.players.length}/35 · {shortlistCount} alvo(s)
                </span>
              </div>
            </div>
          </header>

          {/* Camada 2 — Sub-abas limpas só de Mercado */}
          <SubTabStrip
            items={marketSubTabItems}
            activeId={marketTab}
            onChange={setMarketTab}
            ariaLabel="Áreas do mercado de transferências"
          />
        </div>
      ) : surfaceMode === 'club' ? (
        <div className="space-y-3">
          {/* Camada 1 — Cabeçalho Editorial do Clube (sem repetição de texto) */}
          <header className="border-b border-white/[0.07] pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-stretch gap-3">
                <span
                  aria-hidden="true"
                  className="w-[3px] shrink-0 rounded-[1px]"
                  style={{
                    backgroundColor: 'var(--club-primary, #22C55E)',
                  }}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-extrabold leading-none tracking-[-0.02em] text-white sm:text-[30px]">
                      {sanitizeUiText(userClub.name)} · Gestão e Futuro
                    </h1>
                    <StatusPill tone={clubHeaderStatus.tone} size="sm" dot>
                      {clubHeaderStatus.label}
                    </StatusPill>
                  </div>
                  <p className="text-xs leading-relaxed text-[#A6ACA7] sm:text-[13px]">
                    {clubHeaderStatus.headline}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end justify-center text-right tabular-nums">
                <span className="text-[10px] font-semibold uppercase tracking-[0.11em] text-[var(--color-text-secondary)]">
                  Caixa do clube
                </span>
                <span className="font-display text-2xl font-bold leading-tight text-white sm:text-[26px]">
                  {formatCurrencyShortBRL(userClub.budget)}
                </span>
              </div>
            </div>
          </header>

          {/* Camada 2 — Sub-abas limpas do Clube */}
          <SubTabStrip
            items={clubSubTabItems}
            activeId={effectiveSectionTab as ClubSurfaceTab}
            onChange={(nextTab) => setSectionTab(nextTab)}
            ariaLabel="Áreas de gestão do clube"
            rightSlot={editorButton}
          />
        </div>
      ) : (
        /* Fallback legado ('all') */
        <SubTabStrip
          items={allSubTabItems}
          activeId={effectiveSectionTab}
          onChange={(nextTab) => setSectionTab(nextTab)}
          ariaLabel="Áreas de gestão do clube"
          rightSlot={
            <div className="flex items-center gap-3">
              {editorButton}
              <div className="hidden text-xs tabular-nums text-white/55 sm:block">
                Saldo:{' '}
                <strong className="font-display text-base font-bold text-white">
                  {formatCurrencyShortBRL(userClub.budget)}
                </strong>
              </div>
            </div>
          }
        />
      )}

      {state.sackedAlert && effectiveSectionTab !== 'board_press' && (
        <div
          role="alert"
          className="flex flex-col gap-2.5 rounded-[12px] border border-[#EF4444]/55 bg-[#2A0E16]/85 px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" aria-hidden />
            <div className="min-w-0">
              <div className="font-bold text-white">
                Diretoria rompeu confiança · {sanitizeUiText(state.sackedAlert.clubName)}
              </div>
              <p className="mt-0.5 text-[#FECACA]">{sanitizeUiText(state.sackedAlert.reason)}</p>
            </div>
          </div>
          {surfaceMode !== 'market' && (
            <button
              type="button"
              onClick={() => setSectionTab('board_press')}
              className="focus-ring inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-[9px] bg-[#EF4444] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#DC2626] active:scale-[0.97]"
            >
              Abrir Mercado de Técnicos
            </button>
          )}
        </div>
      )}

      {actionFeedback && (
        <div
          role="status"
          className="rounded-[10px] border border-[#6CC4F5]/30 bg-[#6CC4F5]/10 px-3.5 py-2 text-xs font-semibold text-[#6CC4F5] sm:px-4 sm:py-2.5"
        >
          {sanitizeUiText(actionFeedback)}
        </div>
      )}

      {/* 1. News Inbox */}
      {effectiveSectionTab === 'news' && (
        <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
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
                className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-3 py-1.5 text-xs font-semibold text-white sm:min-h-0"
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
                <DoubleCheckIcon className="h-3.5 w-3.5" aria-hidden />
                <span>Marcar tudo lido</span>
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
      {effectiveSectionTab === 'transfers' && (
        <div className="space-y-3.5 sm:space-y-4">
        {activeIncomingOffers.length > 0 && (
          <section
            aria-label="Propostas oficiais recebidas pelo seu elenco"
            className="rounded-[2px] border border-white/[0.1] border-l-[3px] border-l-[#F59E0B] bg-[#191C1A]/95 p-3.5 sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F59E0B]">
                  MESA DE NEGOCIAÇÕES · MERCADO VIVO
                </div>
                <h2 className="mt-0.5 font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                  Propostas Oficiais pelo Seu Elenco ({activeIncomingOffers.length})
                </h2>
              </div>
              <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#111412] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/80">
                RESPOSTA DO TREINADOR
              </span>
            </div>

            <div className="mt-3 divide-y divide-white/[0.08]">
              {activeIncomingOffers.map((offer) => {
                const isIrrefusable = offer.urgency === 'irrefusable';
                const isUrgent = offer.urgency === 'urgent';
                const leftStripe = offer.isArchRival || isIrrefusable
                  ? 'border-l-[#EF4444]'
                  : isUrgent
                    ? 'border-l-[#F59E0B]'
                    : 'border-l-[#22C55E]';
                const ratioPct =
                  offer.marketValuation > 0
                    ? Math.round((offer.feeOffer / offer.marketValuation) * 100)
                    : 100;
                const isCounterOpen = counterOfferId === offer.id;
                const canCounter = offer.counterRounds < 2;

                return (
                  <article
                    key={offer.id}
                    className={`border-l-[3px] ${leftStripe} bg-[#141715]/80 px-3 py-3 first:pt-2.5`}
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-[2px] bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/90">
                            {offer.playerPosition} · OVR {offer.playerOverall} · {offer.playerAge}a
                          </span>
                          <strong className="font-display text-sm font-extrabold uppercase tracking-wide text-white sm:text-base">
                            {offer.playerName}
                          </strong>
                          {offer.isArchRival && (
                            <span className="rounded-[2px] border-l-[3px] border-l-[#EF4444] bg-[#EF4444]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FCA5A5]">
                              ARQUIRRIVAL
                            </span>
                          )}
                          {isIrrefusable && (
                            <span className="rounded-[2px] border-l-[3px] border-l-[#EF4444] bg-[#EF4444]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FCA5A5]">
                              PROPOSTA IRRECUSÁVEL
                            </span>
                          )}
                          {!isIrrefusable && isUrgent && (
                            <span className="rounded-[2px] border-l-[3px] border-l-[#F59E0B] bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FCD34D]">
                              RESPOSTA URGENTE
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[#C7D2CC]">
                          <strong className="text-white">{offer.buyerClubName}</strong> ({offer.buyerClubCountry}) ·{' '}
                          {sanitizeUiText(offer.reason)}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums text-[#9EB2C9]">
                          <span>
                            Oferta:{' '}
                            <strong className="text-sm text-[#4ADE80]">
                              {formatCurrencyShortBRL(offer.feeOffer)}
                            </strong>{' '}
                            <span className="text-[10px] text-white/60">({ratioPct}% da avaliação)</span>
                          </span>
                          <span>
                            Ref. mercado: <strong className="text-white/85">{formatCurrencyShortBRL(offer.marketValuation)}</strong>
                          </span>
                          <span>
                            Válida até: <strong className="text-white/85">{offer.expiresDate}</strong>
                          </span>
                          <span>
                            Rodadas de contraproposta: <strong className="text-white/85">{offer.counterRounds}/2</strong>
                          </span>
                        </div>

                        {offer.buyerResponseNote && (
                          <div className="mt-1.5 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#111412] px-2.5 py-1.5 text-[11px] font-medium text-[#DCFCE7]">
                            {sanitizeUiText(offer.buyerResponseNote)}
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCounterOfferId(null);
                            onAcceptIncomingOffer?.(offer.id);
                          }}
                          className="focus-ring min-h-[36px] rounded-[2px] bg-[#22C55E] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B120E] transition hover:bg-[#16A34A] active:scale-[0.98]"
                        >
                          Aceitar {formatCurrencyShortBRL(offer.feeOffer)}
                        </button>

                        {canCounter && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isCounterOpen) {
                                setCounterOfferId(null);
                              } else {
                                setCounterOfferId(offer.id);
                                setCounterOfferAmount(
                                  Math.round((offer.feeOffer * 1.15) / 50_000) * 50_000
                                );
                              }
                            }}
                            className="focus-ring min-h-[36px] rounded-[2px] border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FCD34D] transition hover:bg-[#F59E0B]/20 active:scale-[0.98]"
                          >
                            {isCounterOpen ? 'Fechar pedida' : 'Contraproposta'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setCounterOfferId(null);
                            onRejectIncomingOffer?.(offer.id);
                          }}
                          className="focus-ring min-h-[36px] rounded-[2px] border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white/80 transition hover:border-[#EF4444]/60 hover:bg-[#EF4444]/15 hover:text-[#FCA5A5] active:scale-[0.98]"
                        >
                          Recusar
                        </button>
                      </div>
                    </div>

                    {isCounterOpen && canCounter && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#9EB2C9]">
                          <span className="font-bold uppercase tracking-wider text-white/75">
                            Pedir ao comprador:
                          </span>
                          {[1.1, 1.2, 1.35].map((mult) => {
                            const suggested = Math.max(
                              offer.feeOffer + 50_000,
                              Math.round((offer.feeOffer * mult) / 50_000) * 50_000
                            );
                            return (
                              <button
                                key={mult}
                                type="button"
                                onClick={() => setCounterOfferAmount(suggested)}
                                className={`rounded-[2px] border px-2 py-1 text-[10px] font-bold uppercase tabular-nums transition ${
                                  counterOfferAmount === suggested
                                    ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#FCD34D]'
                                    : 'border-white/10 bg-[#111412] text-white/75 hover:border-white/25'
                                }`}
                              >
                                +{Math.round((mult - 1) * 100)}% ({formatCurrencyShortBRL(suggested)})
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={offer.feeOffer + 50_000}
                            step={50_000}
                            value={counterOfferAmount}
                            onChange={(e) => setCounterOfferAmount(Math.max(0, Number(e.target.value) || 0))}
                            aria-label="Valor da contraproposta em reais"
                            className="focus-ring w-36 rounded-[2px] border border-white/15 bg-[#111412] px-2.5 py-1.5 text-xs font-semibold tabular-nums text-white"
                          />
                          <button
                            type="button"
                            disabled={counterOfferAmount <= offer.feeOffer}
                            onClick={() => {
                              onCounterIncomingOffer?.(offer.id, counterOfferAmount);
                              setCounterOfferId(null);
                            }}
                            className="focus-ring min-h-[34px] rounded-[2px] bg-[#F59E0B] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#141715] transition hover:bg-[#D97706] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Enviar pedida
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 sm:gap-3 sm:pb-3">
            {surfaceMode === 'market' ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9EB2C9]">
                <span>Diagnóstico do elenco:</span>
                <strong className="text-white">
                  {sanitizeUiText(narrative.squad.urgentGapLabel ?? narrative.squad.headline)}
                </strong>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <TransferArrowsIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
                <h2 className="font-display text-base font-bold uppercase tracking-wide text-white sm:text-lg">
                  Mercado Global e Olheiros
                </h2>
              </div>
            )}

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
                    className="focus-ring min-h-[44px] flex-1 rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1.5 text-xs font-semibold text-white sm:min-h-0 sm:flex-initial"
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
                    placeholder="Buscar atleta ou clube..."
                    aria-label="Filtrar atleta no mercado"
                    className="focus-ring min-h-[44px] w-full rounded-[6px] border border-white/[0.1] bg-[#191C1A] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-white/40 sm:min-h-0 sm:w-60"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Sub-abas do Mercado quando em modo legado ('all') */}
          {surfaceMode !== 'market' && (
            <>
              <SubTabStrip
                items={marketSubTabItems}
                activeId={marketTab}
                onChange={setMarketTab}
                ariaLabel="Modo do mercado"
              />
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
            </>
          )}

          {/* Transfer Window and Deadline Day Strip */}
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
                <ClockMatchIcon
                  className="h-3.5 w-3.5 shrink-0"
                  style={{
                    color: transferWindow.isDeadlineDay
                      ? '#FFC53D'
                      : transferWindow.isOpen
                        ? '#10B981'
                        : 'rgba(255,255,255,0.55)',
                  }}
                  aria-hidden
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
                      className="flex flex-col justify-between gap-2 rounded-[9px] border border-white/[0.08] bg-[#151816] p-2.5"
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

          {/* Multi-Criteria Global Filter Bar */}
          {(marketTab === 'global' || marketTab === 'shortlist') && (
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-[2px] border border-white/[0.08] bg-[#141816]/85 p-2.5 text-xs sm:mt-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              <select
                aria-label="Filtrar por posição"
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value as PlayerPosition | 'ALL')}
                className="focus-ring min-h-[40px] rounded-[2px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value="ALL">Todas Posições</option>
                {(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'] as PlayerPosition[]).map((pos) => (
                  <option key={pos} value={pos}>
                    {POSITION_LABEL_PT[pos]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por nacionalidade"
                value={nationalityFilter}
                onChange={(e) => setNationalityFilter(e.target.value)}
                className="focus-ring min-h-[40px] rounded-[2px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value="ALL">Nacionalidade: Todas</option>
                {availableNationalities.map((nat) => (
                  <option key={nat} value={nat}>
                    {nat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Overall mínimo"
                value={minOvrFilter}
                onChange={(e) => setMinOvrFilter(Number(e.target.value))}
                className="focus-ring min-h-[40px] rounded-[2px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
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
                className="focus-ring min-h-[40px] rounded-[2px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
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
                className="focus-ring min-h-[40px] rounded-[2px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1 text-xs font-semibold text-white sm:min-h-0"
              >
                <option value={0}>Valor: Qualquer</option>
                <option value={userClub.budget}>Cabe no Caixa ({formatCurrencyShortBRL(userClub.budget)})</option>
                <option value={5_000_000}>Até R$ 5M</option>
                <option value={15_000_000}>Até R$ 15M</option>
              </select>

              <select
                aria-label="Ordenar busca global"
                value={marketSortSelectValue}
                onChange={(e) => {
                  const [nextKey, nextDir] = e.target.value.split(':') as [MarketSortKey, 'asc' | 'desc'];
                  if (nextKey && (nextDir === 'asc' || nextDir === 'desc')) {
                    setMarketSort({ key: nextKey, dir: nextDir });
                  }
                }}
                className="focus-ring col-span-2 min-h-[40px] rounded-[2px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1 text-xs font-semibold text-white sm:col-span-1 sm:min-h-0"
              >
                {MARKET_SORT_PRESETS.map((preset) => (
                  <option key={preset.value} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
                {!isPresetMarketSort && (
                  <option value={marketSortSelectValue}>
                    Ordenar: {marketSortColumnLabels[marketSort.key]} (
                    {marketSort.dir === 'asc' ? 'Crescente' : 'Decrescente'})
                  </option>
                )}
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
              <div className="mt-3 rounded-[10px] border border-[#6CC4F5]/35 bg-[#191C1A] p-3.5 text-xs sm:p-4">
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
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#151816]/80 p-2.5">
                    <div className="text-white/50">OVR / POT Estimado</div>
                    <div className="mt-0.5 font-bold tabular-nums text-white">
                      {report.estimatedOverallRange[0]}-{report.estimatedOverallRange[1]} /{' '}
                      {report.estimatedPotentialRange[0]}-{report.estimatedPotentialRange[1]}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#151816]/80 p-2.5">
                    <div className="text-white/50">Faixa de Valor</div>
                    <div className="mt-0.5 font-bold tabular-nums text-white">
                      {formatCurrencyShortBRL(report.estimatedValueRange[0])} –{' '}
                      {formatCurrencyShortBRL(report.estimatedValueRange[1])}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#151816]/80 p-2.5">
                    <div className="text-white/50">Encaixe e Perfil</div>
                    <div className="mt-0.5 font-semibold text-white">
                      {report.tacticalFit}% · {sanitizeUiText(report.personalityHint)}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.06] bg-[#151816]/80 p-2.5">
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

              <div className="overflow-x-auto rounded-[2px] border border-white/[0.08]">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">
                      <th scope="col" className="hidden px-2 py-3 sm:table-cell" aria-label="Lista de observação">
                        <StarCrestIcon className="h-3.5 w-3.5" aria-hidden />
                      </th>
                      <th
                        scope="col"
                        aria-sort={scoutHitsSort.key === 'position' ? (scoutHitsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-1.5 py-2.5 sm:px-2 sm:py-3"
                      >
                        {renderSortHeaderButton(
                          scoutHitsSort,
                          'position',
                          'Pos',
                          () =>
                            setScoutHitsSort((prev) =>
                              prev.key === 'position'
                                ? { key: 'position', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'position', dir: 'asc' }
                            )
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={scoutHitsSort.key === 'name' ? (scoutHitsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-1.5 py-2.5 sm:px-2 sm:py-3"
                      >
                        {renderSortHeaderButton(
                          scoutHitsSort,
                          'name',
                          'Relatório',
                          () =>
                            setScoutHitsSort((prev) =>
                              prev.key === 'name'
                                ? { key: 'name', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'name', dir: 'asc' }
                            )
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={scoutHitsSort.key === 'age' ? (scoutHitsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="hidden px-2 py-3 text-right sm:table-cell"
                      >
                        {renderSortHeaderButton(
                          scoutHitsSort,
                          'age',
                          'Idade',
                          () =>
                            setScoutHitsSort((prev) =>
                              prev.key === 'age'
                                ? { key: 'age', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'age', dir: 'asc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={scoutHitsSort.key === 'verdict' ? (scoutHitsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="hidden px-2 py-3 sm:table-cell"
                      >
                        {renderSortHeaderButton(
                          scoutHitsSort,
                          'verdict',
                          'Veredito',
                          () =>
                            setScoutHitsSort((prev) =>
                              prev.key === 'verdict'
                                ? { key: 'verdict', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'verdict', dir: 'desc' }
                            )
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={scoutHitsSort.key === 'overall' ? (scoutHitsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3"
                      >
                        {renderSortHeaderButton(
                          scoutHitsSort,
                          'overall',
                          'OVR',
                          () =>
                            setScoutHitsSort((prev) =>
                              prev.key === 'overall'
                                ? { key: 'overall', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'overall', dir: 'desc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={scoutHitsSort.key === 'potential' ? (scoutHitsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="hidden px-2 py-3 text-right sm:table-cell"
                      >
                        {renderSortHeaderButton(
                          scoutHitsSort,
                          'potential',
                          'POT',
                          () =>
                            setScoutHitsSort((prev) =>
                              prev.key === 'potential'
                                ? { key: 'potential', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'potential', dir: 'desc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={scoutHitsSort.key === 'askingPrice' ? (scoutHitsSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="hidden px-2 py-3 text-right sm:table-cell"
                      >
                        {renderSortHeaderButton(
                          scoutHitsSort,
                          'askingPrice',
                          'Pedida',
                          () =>
                            setScoutHitsSort((prev) =>
                              prev.key === 'askingPrice'
                                ? { key: 'askingPrice', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'askingPrice', dir: 'asc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th scope="col" className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedScoutHits.map((hit) => {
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
                              <StarCrestIcon filled={hit.isShortlisted} className="h-3.5 w-3.5" aria-hidden />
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
                                className="focus-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded sm:hidden"
                                style={{ color: hit.isShortlisted ? '#FFC53D' : '#64748B' }}
                              >
                                <StarCrestIcon filled={hit.isShortlisted} className="h-3.5 w-3.5" aria-hidden />
                              </button>
                              <span className="truncate">
                                {hit.player.name}{' '}
                                <span className="text-[11px] font-normal tabular-nums text-white/50">
                                  ({hit.clubShortName} · {hit.player.nationality})
                                </span>
                              </span>
                            </div>
                            <div className="truncate text-[11px] text-white/55">
                              {sanitizeUiText(hit.reason)}
                            </div>
                            <div className="text-[10px] font-semibold tabular-nums text-white/65 sm:hidden">
                              {hit.player.age}a · {hit.verdict} · {formatCurrencyShortBRL(hit.askingPrice)}
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-right tabular-nums text-white/75 sm:table-cell">
                            {hit.player.age}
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
                            <div className="font-display text-sm font-bold text-white">
                              {hit.player.overall}
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-right font-display text-sm font-bold tabular-nums whitespace-nowrap text-[#36D399] sm:table-cell">
                            {hit.player.potential}
                          </td>
                          <td className="hidden px-2 py-3 text-right tabular-nums whitespace-nowrap text-white/80 sm:table-cell">
                            {formatCurrencyShortBRL(hit.askingPrice)}
                          </td>
                          <td className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3 sm:whitespace-nowrap">
                            <div className="flex flex-wrap justify-end gap-1 sm:inline-flex sm:gap-1.5">
                              <button
                                type="button"
                                onClick={() => setScoutTarget(hit.player)}
                                className="focus-ring min-h-[36px] rounded-[2px] border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0 sm:px-2.5 sm:text-xs"
                              >
                                Dossiê
                              </button>
                              {hit.clubId === null ? (
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() => onSignFreeAgent(hit.player.id)}
                                  className="btn-confirm focus-ring min-h-[36px] rounded-[2px] px-2.5 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:text-xs"
                                >
                                  Contratar
                                </button>
                              ) : onNegotiateTransfer ? (
                                <button
                                  type="button"
                                  disabled={!marketOpen}
                                  title={!marketOpen ? closedMarketTitle : undefined}
                                  onClick={() => openNegotiation(hit.clubId!, hit.player)}
                                  className="btn-action focus-ring min-h-[36px] rounded-[2px] px-2.5 py-1 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 sm:text-xs"
                                >
                                  Negociar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canAfford || !marketOpen}
                                  title={!marketOpen ? closedMarketTitle : undefined}
                                  onClick={() => onBuyPlayer(hit.clubId!, hit.player.id)}
                                  className="btn-confirm focus-ring min-h-[36px] rounded-[2px] px-2.5 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0 sm:text-xs"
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
            <div className="mt-3 overflow-x-auto rounded-[2px] border border-white/[0.08]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">
                    <th scope="col" className="hidden w-8 px-2 py-2.5 sm:table-cell" aria-label="Lista de observação">
                      <StarCrestIcon className="h-3.5 w-3.5" aria-hidden />
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'position' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="px-2 py-2.5"
                    >
                      {renderSortHeaderButton(marketSort, 'position', 'Pos', () =>
                        toggleMarketSort('position', 'asc')
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'name' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="min-w-[165px] px-2 py-2.5"
                    >
                      {renderSortHeaderButton(marketSort, 'name', 'Atleta', () =>
                        toggleMarketSort('name', 'asc')
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'clubName' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 sm:table-cell"
                    >
                      {renderSortHeaderButton(marketSort, 'clubName', 'Clube', () =>
                        toggleMarketSort('clubName', 'asc')
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'age' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right sm:table-cell"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'age',
                        'Idade',
                        () => toggleMarketSort('age', 'asc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'overall' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="px-2 py-2.5 text-right"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'overall',
                        'OVR',
                        () => toggleMarketSort('overall', 'desc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'potential' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right sm:table-cell"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'potential',
                        'POT',
                        () => toggleMarketSort('potential', 'desc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'contractYears' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right md:table-cell"
                      title="Anos restantes de contrato (até 1 ano destaca oportunidade de pré-contrato ou desconto)"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'contractYears',
                        'Contrato',
                        () => toggleMarketSort('contractYears', 'asc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'weeklyWage' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right lg:table-cell"
                      title="Salário semanal atual"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'weeklyWage',
                        'Salário',
                        () => toggleMarketSort('weeklyWage', 'asc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'appearances' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right lg:table-cell"
                      title="Jogos disputados na temporada"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'appearances',
                        'J',
                        () => toggleMarketSort('appearances', 'desc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'contrib' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right lg:table-cell"
                      title="Gols / Assistências (ordena por participações G+A)"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'contrib',
                        'G / A',
                        () => toggleMarketSort('contrib', 'desc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'averageRating' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right md:table-cell"
                      title="Nota média na temporada"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'averageRating',
                        'Nota',
                        () => toggleMarketSort('averageRating', 'desc'),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={marketSort.key === 'price' ? (marketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right sm:table-cell"
                    >
                      {renderSortHeaderButton(
                        marketSort,
                        'price',
                        marketTab === 'free'
                          ? 'Luvas'
                          : marketTab === 'clubs'
                            ? 'Pedida'
                            : 'Pedida / Luvas',
                        () => toggleMarketSort('price', 'asc'),
                        'right'
                      )}
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] tabular-nums">
                  {unifiedMarketRows.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="px-4 py-8 text-center text-xs text-white/50">
                        {marketTab === 'shortlist'
                          ? 'Nenhum jogador salvo na sua Lista de Observação. Clique no ícone de estrela em qualquer atleta do Mercado ou Olheiros.'
                          : marketTab === 'free'
                            ? 'Nenhum agente livre corresponde à busca atual.'
                            : 'Nenhum atleta corresponde aos filtros atuais.'}
                      </td>
                    </tr>
                  ) : (
                    (marketTab === 'global' || marketTab === 'shortlist'
                      ? unifiedMarketRows.slice(0, 60)
                      : unifiedMarketRows
                    ).map((row) => {
                      const p = row.player;
                      const isFree = row.clubId === null;
                      const isExpiringContract = !isFree && p.contractYears <= 1;
                      const canAfford = userClub.budget >= row.price;
                      const canBuy = canAfford && row.sellerCanSell;
                      const discountOffer = Math.round(row.price * 0.85);
                      const ratingText =
                        p.appearances > 0 && p.averageRating > 0 ? p.averageRating.toFixed(1) : '—';

                      return (
                        <tr
                          key={p.id}
                          className="transition-colors hover:bg-white/[0.03]"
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
                              className="focus-ring rounded-[2px] p-1 hover:bg-white/10"
                              style={{ color: row.isShortlisted ? '#FFC53D' : '#64748B' }}
                            >
                              <StarCrestIcon filled={row.isShortlisted} className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </td>
                          <td className="px-2 py-2.5 font-bold whitespace-nowrap text-[#6CC4F5]">
                            {POSITION_LABEL_PT[p.position]}
                          </td>
                          <td className="max-w-[190px] px-2 py-2.5 sm:max-w-[230px]">
                            <div className="flex items-center gap-1.5 font-semibold text-white">
                              <button
                                type="button"
                                aria-label={
                                  row.isShortlisted
                                    ? `Remover ${p.name} da lista`
                                    : `Favoritar ${p.name} na lista`
                                }
                                onClick={() => onToggleShortlist?.(p.id)}
                                className="focus-ring inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-[2px] sm:hidden"
                                style={{ color: row.isShortlisted ? '#FFC53D' : '#64748B' }}
                              >
                                <StarCrestIcon filled={row.isShortlisted} className="h-3.5 w-3.5" aria-hidden />
                              </button>
                              <span className="truncate">{p.name}</span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-[#9EA6A0]">
                              <span className="truncate">{p.nationality}</span>
                              <span className="sm:hidden">
                                · {row.clubShortName} · {p.age}a · {formatCurrencyShortBRL(row.price)}
                              </span>
                              {isFree && (
                                <span className="rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#2EA043] bg-[#2EA043]/12 px-1 py-px text-[9px] font-bold uppercase tracking-wider text-[#4ADE80]">
                                  Livre
                                </span>
                              )}
                              {isExpiringContract && (
                                <span className="rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#F59E0B] bg-[#F59E0B]/12 px-1 py-px text-[9px] font-bold uppercase tracking-wider text-[#FCD34D]">
                                  Último ano
                                </span>
                              )}
                              {row.isShortlisted && (
                                <span className="rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#FFC53D] bg-[#FFC53D]/12 px-1 py-px text-[9px] font-bold uppercase tracking-wider text-[#FFC53D]">
                                  Na Lista
                                </span>
                              )}
                            </div>
                          </td>
                          <td
                            title={row.clubName}
                            className={`hidden px-2 py-2.5 whitespace-nowrap sm:table-cell ${
                              isFree ? 'font-bold text-[#4ADE80]' : 'text-[#C6CEC8]'
                            }`}
                          >
                            {row.clubShortName}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right text-[#C6CEC8] sm:table-cell">
                            {p.age}
                          </td>
                          <td className="px-2 py-2.5 text-right font-display text-sm font-extrabold text-white">
                            {p.overall}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right font-display text-sm font-bold text-[#36D399] sm:table-cell">
                            {p.potential}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right whitespace-nowrap md:table-cell">
                            {isFree ? (
                              <span className="font-bold text-[#4ADE80]">Livre</span>
                            ) : isExpiringContract ? (
                              <span
                                title="Último ano de contrato — elegível a pré-contrato ou desconto"
                                className="font-bold text-[#FCD34D]"
                              >
                                {p.contractYears}a
                              </span>
                            ) : (
                              <span className="text-[#9EA6A0]">{p.contractYears}a</span>
                            )}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right whitespace-nowrap text-[#B8C0BA] lg:table-cell">
                            {formatCurrencyShortBRL(p.weeklyWage)}/sem
                          </td>
                          <td className="hidden px-2 py-2.5 text-right text-white/80 lg:table-cell">
                            {p.appearances}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right whitespace-nowrap lg:table-cell">
                            <span className="font-bold text-[#E5B869]">{p.goals}</span>
                            <span className="mx-0.5 text-white/30">/</span>
                            <span className="font-semibold text-[#6CC4F5]">{p.assists}</span>
                          </td>
                          <td className="hidden px-2 py-2.5 text-right font-semibold whitespace-nowrap md:table-cell">
                            <span
                              className={
                                p.appearances > 0 && p.averageRating >= 7.2
                                  ? 'text-[#4ADE80]'
                                  : p.appearances > 0
                                    ? 'text-white/85'
                                    : 'text-white/35'
                              }
                            >
                              {ratingText}
                            </span>
                          </td>
                          <td className="hidden px-2 py-2.5 text-right font-semibold whitespace-nowrap text-white sm:table-cell">
                            {formatCurrencyShortBRL(row.price)}
                          </td>
                          <td className="px-2 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setScoutTarget(p)}
                                className="focus-ring min-h-[32px] rounded-[2px] border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/[0.08] sm:min-h-0"
                              >
                                Olheiro
                              </button>
                              {isFree ? (
                                <button
                                  type="button"
                                  disabled={!canAfford}
                                  onClick={() => onSignFreeAgent(p.id)}
                                  className="btn-confirm focus-ring min-h-[32px] rounded-[2px] px-2 py-1 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
                                >
                                  Contratar
                                </button>
                              ) : (
                                <>
                                  {onNegotiateTransfer && (
                                    <button
                                      type="button"
                                      disabled={!row.sellerCanSell || !marketOpen}
                                      title={!marketOpen ? closedMarketTitle : undefined}
                                      onClick={() => openNegotiation(row.clubId!, p)}
                                      className="btn-action focus-ring min-h-[32px] rounded-[2px] px-2 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0"
                                    >
                                      Negociar
                                    </button>
                                  )}
                                  {marketTab === 'clubs' && (
                                    <button
                                      type="button"
                                      disabled={!canBuy || !marketOpen}
                                      title={!marketOpen ? closedMarketTitle : undefined}
                                      onClick={() =>
                                        row.clubId && onBuyPlayer(row.clubId, p.id, discountOffer)
                                      }
                                      className="focus-ring hidden rounded-[2px] border border-white/[0.1] bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/[0.08] disabled:opacity-45 xl:inline-block"
                                    >
                                      -15%
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={!canBuy || !marketOpen}
                                    title={!marketOpen ? closedMarketTitle : undefined}
                                    onClick={() =>
                                      row.clubId &&
                                      onBuyPlayer(
                                        row.clubId,
                                        p.id,
                                        marketTab === 'clubs' ? undefined : row.price
                                      )
                                    }
                                    className="btn-confirm focus-ring min-h-[32px] rounded-[2px] px-2 py-1 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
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
                  )}
                </tbody>
              </table>
            </div>
          )}

        </section>

        {/* Camada 3 — Profundidade em 1 clique: Comparador Avançado, Mercado Raiz (Bosman e Empréstimos) e Movimentações */}
        <DeepAnalysisSection
          title="Comparador Avançado e Mercado Raiz (Bosman e Empréstimos)"
          summary="Compare alvos lado a lado, feche pré-contratos sem passe e gerencie opções de compra"
          count={narrative.market.bosmanCandidatesCount + activeOptionLoansCount}
          badge={
            activeOptionLoansCount > 0 ? (
              <StatusPill tone="warning" size="xs">
                {activeOptionLoansCount} opção(ões) ativa(s)
              </StatusPill>
            ) : undefined
          }
          defaultOpen={false}
        >
          <div className="space-y-4">
            {onSignBosman && onExerciseLoanOption && (
              <MercadoRaizSection
                state={state}
                onSignBosman={onSignBosman}
                onExerciseLoanOption={onExerciseLoanOption}
                onRenewOwnPlayer={onRenewOwnPlayer}
              />
            )}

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
        </DeepAnalysisSection>

        {(state.aiTransferLedger ?? []).length > 0 && (
          <DeepAnalysisSection
            title="Movimentações dos Clubes no Mercado"
            summary="Últimas compras, empréstimos e recusas registradas na temporada"
            count={(state.aiTransferLedger ?? []).length}
            defaultOpen={false}
          >
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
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
          </DeepAnalysisSection>
        )}
        </div>
      )}

      {/* 3. Training and Youth Academy */}
      {effectiveSectionTab === 'training_youth' && (
        <div className="space-y-4">
          <TrainingDataTable
            state={state}
            userClub={userClub}
            onSetTrainingFocus={onSetTrainingFocus}
          />
          <ScoutingDataTable state={state} userClub={userClub} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-6">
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
                            ? { backgroundColor: '#FFC53D', color: '#111412' }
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

          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <AcademyCapIcon className="h-4 w-4 text-[#10B981]" aria-hidden />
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
                    <AddPlayerIcon className="h-3.5 w-3.5" aria-hidden />
                    <span>Peneira Sub-20 (-R$ 280 mil)</span>
                  </button>
                )}
              </div>
            </div>

            {sortedYouthAcademy.length === 0 ? (
              <p className="py-6 text-xs text-white/50">
                Todos os destaques atuais da base já foram promovidos ao elenco profissional.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto rounded-[2px] border border-white/[0.08]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">
                      <th
                        scope="col"
                        aria-sort={youthSort.key === 'position' ? (youthSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-2 py-2.5"
                      >
                        {renderSortHeaderButton(youthSort, 'position', 'Pos', () =>
                          setYouthSort((prev) =>
                            prev.key === 'position'
                              ? { key: 'position', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                              : { key: 'position', dir: 'asc' }
                          )
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={youthSort.key === 'name' ? (youthSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-2 py-2.5"
                      >
                        {renderSortHeaderButton(youthSort, 'name', 'Nome', () =>
                          setYouthSort((prev) =>
                            prev.key === 'name'
                              ? { key: 'name', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                              : { key: 'name', dir: 'asc' }
                          )
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={youthSort.key === 'age' ? (youthSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-2 py-2.5 text-right"
                      >
                        {renderSortHeaderButton(
                          youthSort,
                          'age',
                          'Idade',
                          () =>
                            setYouthSort((prev) =>
                              prev.key === 'age'
                                ? { key: 'age', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'age', dir: 'asc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={youthSort.key === 'overall' ? (youthSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-2 py-2.5 text-right"
                      >
                        {renderSortHeaderButton(
                          youthSort,
                          'overall',
                          'OVR',
                          () =>
                            setYouthSort((prev) =>
                              prev.key === 'overall'
                                ? { key: 'overall', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'overall', dir: 'desc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={youthSort.key === 'potential' ? (youthSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="px-2 py-2.5 text-right"
                      >
                        {renderSortHeaderButton(
                          youthSort,
                          'potential',
                          'Potencial',
                          () =>
                            setYouthSort((prev) =>
                              prev.key === 'potential'
                                ? { key: 'potential', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'potential', dir: 'desc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th
                        scope="col"
                        aria-sort={youthSort.key === 'weeklyWage' ? (youthSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className="hidden px-2 py-2.5 text-right sm:table-cell"
                      >
                        {renderSortHeaderButton(
                          youthSort,
                          'weeklyWage',
                          'Salário',
                          () =>
                            setYouthSort((prev) =>
                              prev.key === 'weeklyWage'
                                ? { key: 'weeklyWage', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'weeklyWage', dir: 'asc' }
                            ),
                          'right'
                        )}
                      </th>
                      <th scope="col" className="px-2 py-2.5 text-right">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] tabular-nums">
                    {sortedYouthAcademy.map((y) => (
                      <tr key={y.id} className="transition-colors hover:bg-white/[0.03]">
                        <td className="px-2 py-2.5 font-bold text-[#6CC4F5]">
                          {POSITION_LABEL_PT[y.position]}
                        </td>
                        <td className="px-2 py-2.5 font-semibold text-white">{y.name}</td>
                        <td className="px-2 py-2.5 text-right text-[#C6CEC8]">{y.age}</td>
                        <td className="px-2 py-2.5 text-right font-display text-sm font-bold text-white">
                          {y.overall}
                        </td>
                        <td className="px-2 py-2.5 text-right font-semibold text-[#36D399]">
                          {academyPotentialLabel(y, userClub)}
                        </td>
                        <td className="hidden px-2 py-2.5 text-right text-[#9EA6A0] sm:table-cell">
                          {formatCurrencyShortBRL(y.weeklyWage)}/sem
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onPromoteYouth(y.id)}
                            className="btn-confirm focus-ring min-h-[32px] rounded-[2px] px-2.5 py-1 text-[11px] font-bold whitespace-nowrap sm:min-h-0"
                          >
                            Promover
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* BASE-01: Rede Regional de Olheiros (Base) */}
          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-12">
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
                        className="flex items-center justify-between gap-3 rounded-[10px] border border-white/[0.08] bg-[#151816]/80 p-3 text-xs"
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
                            POT est.{' '}
                            {formatAcademyPotentialObservation(
                              academyRangeForReport(state, report) ?? report.estimatedPotentialRange
                            )}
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
                              <StarCrestIcon filled={isShort} className="h-3.5 w-3.5" aria-hidden />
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

      {/* 3b. Comissão Técnica e Obras */}
      {effectiveSectionTab === 'staff' && (
        <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3.5">
              <StaffGroupIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Comissão Atual ({(userClub.staff ?? []).length}/5)
              </h2>
            </div>

            <div className="mt-3 text-xs">
              {sortedCurrentStaff.length === 0 ? (
                <p className="text-white/50">
                  Nenhum profissional contratado. Selecione especialistas ao lado.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-[2px] border border-white/[0.08]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/[0.10] bg-[#141816] text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">
                        <th
                          scope="col"
                          aria-sort={staffCurrentSort.key === 'role' ? (staffCurrentSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                          className="px-2 py-2.5"
                        >
                          {renderSortHeaderButton(staffCurrentSort, 'role', 'Função', () =>
                            setStaffCurrentSort((prev) =>
                              prev.key === 'role'
                                ? { key: 'role', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'role', dir: 'asc' }
                            )
                          )}
                        </th>
                        <th
                          scope="col"
                          aria-sort={staffCurrentSort.key === 'name' ? (staffCurrentSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                          className="px-2 py-2.5"
                        >
                          {renderSortHeaderButton(staffCurrentSort, 'name', 'Nome', () =>
                            setStaffCurrentSort((prev) =>
                              prev.key === 'name'
                                ? { key: 'name', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                : { key: 'name', dir: 'asc' }
                            )
                          )}
                        </th>
                        <th
                          scope="col"
                          aria-sort={staffCurrentSort.key === 'rating' ? (staffCurrentSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                          className="px-2 py-2.5 text-right"
                        >
                          {renderSortHeaderButton(
                            staffCurrentSort,
                            'rating',
                            'Nível',
                            () =>
                              setStaffCurrentSort((prev) =>
                                prev.key === 'rating'
                                  ? { key: 'rating', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                  : { key: 'rating', dir: 'desc' }
                              ),
                            'right'
                          )}
                        </th>
                        <th
                          scope="col"
                          aria-sort={staffCurrentSort.key === 'contractMonths' ? (staffCurrentSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                          className="hidden px-2 py-2.5 text-right sm:table-cell"
                        >
                          {renderSortHeaderButton(
                            staffCurrentSort,
                            'contractMonths',
                            'Contrato',
                            () =>
                              setStaffCurrentSort((prev) =>
                                prev.key === 'contractMonths'
                                  ? { key: 'contractMonths', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                  : { key: 'contractMonths', dir: 'asc' }
                              ),
                            'right'
                          )}
                        </th>
                        <th
                          scope="col"
                          aria-sort={staffCurrentSort.key === 'salaryMonthly' ? (staffCurrentSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                          className="px-2 py-2.5 text-right"
                        >
                          {renderSortHeaderButton(
                            staffCurrentSort,
                            'salaryMonthly',
                            'Salário',
                            () =>
                              setStaffCurrentSort((prev) =>
                                prev.key === 'salaryMonthly'
                                  ? { key: 'salaryMonthly', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                                  : { key: 'salaryMonthly', dir: 'asc' }
                              ),
                            'right'
                          )}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] tabular-nums">
                      {sortedCurrentStaff.map((st) => (
                        <tr key={st.id} className="transition-colors hover:bg-white/[0.03]">
                          <td className="px-2 py-2.5 font-semibold whitespace-nowrap text-[#6CC4F5]">
                            {STAFF_ROLE_LABELS[st.role]}
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="font-bold text-white">{st.name}</div>
                            <div className="text-[10px] text-white/55">
                              {sanitizeUiText(st.specialty)}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-right font-display text-sm font-bold text-[#10B981]">
                            {st.rating}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right text-[#9EA6A0] sm:table-cell">
                            {st.contractMonths}m
                          </td>
                          <td className="px-2 py-2.5 text-right whitespace-nowrap text-white/80">
                            {formatCurrencyShortBRL(st.salaryMonthly)}/mês
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-6">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3 sm:pb-3.5">
              <StaffBriefcaseIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden />
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Profissionais Disponíveis no Mercado
              </h2>
            </div>

            <div className="mt-3 max-h-[420px] overflow-x-auto overflow-y-auto rounded-[2px] border border-white/[0.08]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[#141816]">
                  <tr className="border-b border-white/[0.10] text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">
                    <th
                      scope="col"
                      aria-sort={staffMarketSort.key === 'role' ? (staffMarketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="px-2 py-2.5"
                    >
                      {renderSortHeaderButton(staffMarketSort, 'role', 'Função', () =>
                        setStaffMarketSort((prev) =>
                          prev.key === 'role'
                            ? { key: 'role', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                            : { key: 'role', dir: 'asc' }
                        )
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={staffMarketSort.key === 'name' ? (staffMarketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="px-2 py-2.5"
                    >
                      {renderSortHeaderButton(staffMarketSort, 'name', 'Nome', () =>
                        setStaffMarketSort((prev) =>
                          prev.key === 'name'
                            ? { key: 'name', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                            : { key: 'name', dir: 'asc' }
                        )
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={staffMarketSort.key === 'rating' ? (staffMarketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="px-2 py-2.5 text-right"
                    >
                      {renderSortHeaderButton(
                        staffMarketSort,
                        'rating',
                        'Nível',
                        () =>
                          setStaffMarketSort((prev) =>
                            prev.key === 'rating'
                              ? { key: 'rating', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                              : { key: 'rating', dir: 'desc' }
                          ),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={staffMarketSort.key === 'salaryMonthly' ? (staffMarketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right sm:table-cell"
                    >
                      {renderSortHeaderButton(
                        staffMarketSort,
                        'salaryMonthly',
                        'Salário',
                        () =>
                          setStaffMarketSort((prev) =>
                            prev.key === 'salaryMonthly'
                              ? { key: 'salaryMonthly', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                              : { key: 'salaryMonthly', dir: 'asc' }
                          ),
                        'right'
                      )}
                    </th>
                    <th
                      scope="col"
                      aria-sort={staffMarketSort.key === 'fee' ? (staffMarketSort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="hidden px-2 py-2.5 text-right md:table-cell"
                    >
                      {renderSortHeaderButton(
                        staffMarketSort,
                        'fee',
                        'Luvas',
                        () =>
                          setStaffMarketSort((prev) =>
                            prev.key === 'fee'
                              ? { key: 'fee', dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                              : { key: 'fee', dir: 'asc' }
                          ),
                        'right'
                      )}
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] tabular-nums">
                  {sortedStaffMarket.map((cand) => {
                    const fee = cand.salaryMonthly * 2;
                    const canAfford = userClub.budget >= fee;
                    return (
                      <tr key={cand.id} className="transition-colors hover:bg-white/[0.03]">
                        <td className="px-2 py-2.5 font-semibold whitespace-nowrap text-[#FFC53D]">
                          {STAFF_ROLE_LABELS[cand.role]}
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="font-semibold text-white">{cand.name}</div>
                          <div className="text-[10px] text-white/55">
                            {sanitizeUiText(cand.specialty)}
                            <span className="md:hidden"> · Luvas {formatCurrencyShortBRL(fee)}</span>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-right font-display text-sm font-bold text-white">
                          {cand.rating}
                        </td>
                        <td className="hidden px-2 py-2.5 text-right whitespace-nowrap text-[#B8C0BA] sm:table-cell">
                          {formatCurrencyShortBRL(cand.salaryMonthly)}/mês
                        </td>
                        <td className="hidden px-2 py-2.5 text-right whitespace-nowrap text-white/85 md:table-cell">
                          {formatCurrencyShortBRL(fee)}
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={!canAfford || !onHireStaff}
                            onClick={() => onHireStaff?.(cand.id)}
                            className="btn-confirm focus-ring min-h-[32px] shrink-0 rounded-[2px] px-2.5 py-1 text-[11px] font-bold disabled:opacity-45 sm:min-h-0"
                          >
                            Contratar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {onUpgradeFacility && (
          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5">
            {renderFacilityUpgrades()}
          </section>
        )}
        </div>
      )}

      {/* 4. Finances */}
      {effectiveSectionTab === 'finance' && (
        <section className="space-y-3.5 rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:space-y-4 sm:p-5">
          {/* Camada 1 — Faixa Hero de Saúde Financeira Narrativa */}
          <div className="p-surface-hero space-y-3.5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <FinanceVaultIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden />
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Saúde Financeira e Futuro
                </h2>
                <StatusPill tone={narrative.finance.tone} size="sm" dot>
                  {narrative.finance.badge}
                </StatusPill>
              </div>
              <div className="text-xs tabular-nums text-white/60">
                Folha semanal:{' '}
                <strong className="text-white">
                  {formatCurrencyShortBRL(weeklyWages)} / {formatCurrencyShortBRL(userClub.weeklyWageBudget)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-3.5">
                <div className="text-[11px] text-white/55">Caixa Atual</div>
                <div className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
                  {formatCurrencyShortBRL(userClub.budget)}
                </div>
                <div className="mt-1 text-[11px] tabular-nums text-white/55">
                  Dívida:{' '}
                  <span style={{ color: financeBooks.debt > 0 ? '#F87171' : '#10B981' }}>
                    {formatCurrencyShortBRL(financeBooks.debt)}
                  </span>
                </div>
              </div>

              <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-3.5">
                <div className="text-[11px] text-white/55">Balanço Mensal Projetado</div>
                <div
                  className="mt-1 font-display text-2xl font-bold tabular-nums"
                  style={{ color: narrative.finance.monthlyNetBrl >= 0 ? '#10B981' : '#F87171' }}
                >
                  {narrative.finance.monthlyNetBrl >= 0 ? '+' : ''}
                  {formatCurrencyShortBRL(narrative.finance.monthlyNetBrl)}
                </div>
                <div className="mt-1 text-[11px] tabular-nums text-white/55">
                  Receita mensal: +{formatCurrencyShortBRL(financeBooks.monthlyRevenue)}
                </div>
              </div>

              <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-white/55">
                  <span>Termômetro da Folha</span>
                  <strong
                    className="tabular-nums"
                    style={{
                      color:
                        narrative.finance.wageRatioPct >= 75
                          ? '#F87171'
                          : narrative.finance.wageRatioPct >= 60
                            ? '#FFC53D'
                            : '#10B981',
                    }}
                  >
                    {narrative.finance.wageRatioPct}% da receita
                  </strong>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(4, narrative.finance.wageRatioPct))}%`,
                      backgroundColor:
                        narrative.finance.wageRatioPct >= 75
                          ? '#EF4444'
                          : narrative.finance.wageRatioPct >= 60
                            ? '#FFC53D'
                            : '#10B981',
                    }}
                  />
                </div>
                <div className="mt-1.5 text-[11px] text-white/55">
                  Situação: <strong className="text-white">{financeBooks.situationLabel}</strong>
                </div>
              </div>

              <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-white/55">Naming Rights</span>
                  <StatusPill tone={activeNamingRights ? 'positive' : 'info'} size="xs" dot>
                    {activeNamingRights ? 'Ativo' : 'Disponível'}
                  </StatusPill>
                </div>
                {activeNamingRights ? (
                  <>
                    <div className="mt-1 truncate font-display text-lg font-bold text-white">
                      {sanitizeUiText(activeNamingRights.commercialName)}
                    </div>
                    <div className="mt-0.5 text-[11px] tabular-nums text-[#10B981]">
                      +{formatCurrencyShortBRL(activeNamingRights.monthlyValueBrl)}/mês ·{' '}
                      {Math.max(0, activeNamingRights.endDay - state.currentDay)}d
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mt-1 font-display text-lg font-bold text-[#6CC4F5]">
                      Naming Rights disponível
                    </div>
                    <a
                      href="#club-naming-rights-section"
                      className="mt-0.5 inline-block text-[11px] font-semibold text-white/75 underline decoration-white/30 underline-offset-2 hover:text-white"
                    >
                      Ver 3 propostas abaixo
                    </a>
                  </>
                )}
              </div>
            </div>

            <NarrativeBanner
              tone={narrative.finance.tone}
              eyebrow="Leitura da tesouraria"
              headline={
                narrative.finance.lastBigEventNote ??
                `Folha compromete ${narrative.finance.wageRatioPct}% da receita mensal projetada.`
              }
              detail={narrative.finance.detail}
            />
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

          {((state.pendingInstallments?.length ?? 0) > 0 || (state.appearanceBonuses?.length ?? 0) > 0) && (
            <div className="space-y-2 rounded-[10px] border border-[#6CC4F5]/25 bg-[#191C1A] p-3.5 text-xs">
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
          {renderFacilityUpgrades()}

          {onSetTicketPrice && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3.5 text-xs">
              <div>
                <div className="font-bold text-white">Política de Ingresso ({displayStadiumName})</div>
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
                          ? { backgroundColor: '#6CC4F5', color: '#111412' }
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

          {/* Barganha de Orçamento de Meio de Temporada */}
          {activeBudgetBargain && onResolveBudgetBargain && (
            <div className="space-y-3 rounded-[12px] border border-[#FFC53D]/40 bg-[#FFC53D]/10 p-3.5 text-xs sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold uppercase tracking-[0.08em] text-[#FFC53D]">
                  <HandshakeDealIcon className="h-4 w-4 shrink-0" aria-hidden />
                  <span>Revisão Orçamentária de Meio de Turno</span>
                </div>
                <span className="rounded-[6px] border border-[#FFC53D]/35 bg-[#191C1A] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#FFC53D]">
                  {activeBudgetBargain.currentRank}º lugar · Meta Top {activeBudgetBargain.currentTargetRankMax} para Top {activeBudgetBargain.proposedTargetRankMax}
                </span>
              </div>
              <div>
                <div className="text-sm font-bold text-white">
                  {sanitizeUiText(activeBudgetBargain.headline)}
                </div>
                <p className="mt-1 leading-relaxed text-white/75">
                  {sanitizeUiText(activeBudgetBargain.rationale)}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="tabular-nums text-white/75">
                  Impacto no caixa:{' '}
                  <strong
                    className="font-display text-sm font-bold"
                    style={{ color: activeBudgetBargain.budgetDeltaBrl >= 0 ? '#10B981' : '#EF4444' }}
                  >
                    {activeBudgetBargain.budgetDeltaBrl >= 0 ? '+' : ''}
                    {formatCurrencyShortBRL(activeBudgetBargain.budgetDeltaBrl)}
                  </strong>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onResolveBudgetBargain(true)}
                    className="btn-confirm focus-ring min-h-[38px] rounded-[9px] px-3.5 py-1.5 font-bold sm:min-h-0"
                  >
                    Aceitar acordo
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveBudgetBargain(false)}
                    className="focus-ring min-h-[38px] rounded-[9px] border border-white/[0.12] bg-white/[0.05] px-3.5 py-1.5 font-semibold text-white/85 hover:bg-white/[0.1] sm:min-h-0"
                  >
                    Recusar revisão
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Bloco 1: Naming Rights do Estádio */}
          <div
            id="club-naming-rights-section"
            className="space-y-3 rounded-[12px] border border-white/[0.08] bg-[#191C1A] p-3.5 text-xs sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
              <div className="flex items-center gap-2">
                <ContractPenIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
                <div>
                  <div className="font-display text-base font-bold uppercase tracking-wide text-white">
                    Naming Rights do Estádio
                  </div>
                  <div className="text-[11px] text-white/55">
                    Nome atual: <strong className="text-white">{sanitizeUiText(displayStadiumName)}</strong> · Nome original: {sanitizeUiText(originalStadiumName)}
                  </div>
                </div>
              </div>
              <span
                className="rounded-[6px] border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                style={
                  activeNamingRights
                    ? {
                        borderColor: 'rgba(16, 185, 129, 0.4)',
                        backgroundColor: 'rgba(16, 185, 129, 0.14)',
                        color: '#10B981',
                      }
                    : {
                        borderColor: 'rgba(108, 196, 245, 0.35)',
                        backgroundColor: 'rgba(108, 196, 245, 0.12)',
                        color: '#6CC4F5',
                      }
                }
              >
                {activeNamingRights ? 'Contrato ativo' : 'Livre para venda'}
              </span>
            </div>

            {activeNamingRights && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Nome comercial</div>
                    <div className="mt-1 font-display text-base font-bold text-white">
                      {sanitizeUiText(activeNamingRights.commercialName)}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Patrocinador</div>
                    <div className="mt-1 text-sm font-bold text-[#6CC4F5]">
                      {sanitizeUiText(activeNamingRights.sponsorName)}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Receita mensal</div>
                    <div className="mt-1 font-display text-base font-bold tabular-nums text-[#10B981]">
                      +{formatCurrencyShortBRL(activeNamingRights.monthlyValueBrl)}/mês
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Vigência restante</div>
                    <div className="mt-1 font-display text-base font-bold tabular-nums text-white">
                      {Math.max(0, activeNamingRights.endDay - state.currentDay)} dia(s)
                    </div>
                    <div className="text-[10px] tabular-nums text-white/50">
                      Vence no Dia {activeNamingRights.endDay}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-white/60">
                  A parcela mensal cai automaticamente no caixa na virada do mês. Ao fim do contrato, o estádio volta ao nome original ({sanitizeUiText(activeNamingRights.originalName)}).
                </p>
              </div>
            )}

            {(!activeNamingRights || activeNamingRights.renewalEligible) && (
              <div className="space-y-2.5">
                <div className="text-[11px] text-white/65">
                  {activeNamingRights
                    ? 'Contrato na janela de renovação: você pode assinar um novo acordo comercial abaixo.'
                    : `Propostas comerciais calibradas para o porte do ${userClub.shortName} (${userClub.stadiumCapacity.toLocaleString('pt-BR')} lugares · reputação ${userClub.reputation}).`}
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {namingRightsOffers.map((offer) => (
                    <div
                      key={offer.id}
                      className="flex flex-col justify-between gap-3 rounded-[10px] border border-white/[0.08] bg-[#1D201E] p-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">{offer.sponsorName}</span>
                          <span className="rounded-[5px] border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#6CC4F5]">
                            {offer.durationMonths} meses
                          </span>
                        </div>
                        <div className="text-[11px] text-white/50">{offer.sectorLabel}</div>
                        <div className="rounded-[7px] border border-white/[0.06] bg-white/[0.025] px-2.5 py-1.5 text-[11px] text-white/80">
                          Estádio:{' '}
                          <strong className="text-white">{offer.commercialName}</strong>
                        </div>
                        <div className="flex items-baseline justify-between pt-1">
                          <span className="font-display text-lg font-bold tabular-nums text-[#10B981]">
                            +{formatCurrencyShortBRL(offer.monthlyValueBrl)}/mês
                          </span>
                          <span className="text-[11px] tabular-nums text-white/50">
                            Total {formatCurrencyShortBRL(offer.totalValueBrl)}
                          </span>
                        </div>
                      </div>
                      {onSignNamingRights && (
                        <button
                          type="button"
                          onClick={() =>
                            onSignNamingRights(
                              offer.sponsorName,
                              offer.commercialName,
                              offer.monthlyValueBrl,
                              offer.durationMonths
                            )
                          }
                          className="btn-action focus-ring min-h-[38px] w-full rounded-[9px] px-3 py-1.5 font-bold sm:min-h-0"
                        >
                          Assinar naming rights
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bloco 2: Política de Crédito e Dívida */}
          {(() => {
            const severityMeta =
              creditPolicy.severity === 'corte_total'
                ? {
                    label: 'Corte de Crédito',
                    color: '#EF4444',
                    bg: 'rgba(239, 68, 68, 0.14)',
                    border: 'rgba(239, 68, 68, 0.42)',
                  }
                : creditPolicy.severity === 'restricao'
                  ? {
                      label: 'Atenção · Restrição',
                      color: '#F59E0B',
                      bg: 'rgba(245, 158, 11, 0.14)',
                      border: 'rgba(245, 158, 11, 0.4)',
                    }
                  : creditPolicy.severity === 'alerta'
                    ? {
                        label: 'Atenção',
                        color: '#FFC53D',
                        bg: 'rgba(255, 197, 61, 0.13)',
                        border: 'rgba(255, 197, 61, 0.35)',
                      }
                    : {
                        label: 'Saudável',
                        color: '#10B981',
                        bg: 'rgba(16, 185, 129, 0.14)',
                        border: 'rgba(16, 185, 129, 0.38)',
                      };

            const barPct = Math.min(100, Math.max(0, creditPolicy.creditUsedPct));
            return (
              <div className="space-y-3 rounded-[12px] border border-white/[0.08] bg-[#191C1A] p-3.5 text-xs sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
                  <div className="flex items-center gap-2">
                    {creditPolicy.severity === 'normal' ? (
                      <CheckCircleIcon className="h-4 w-4 text-[#10B981]" aria-hidden />
                    ) : (
                      <ShieldAlertIcon
                        className="h-4 w-4"
                        style={{ color: severityMeta.color }}
                        aria-hidden
                      />
                    )}
                    <div className="font-display text-base font-bold uppercase tracking-wide text-white">
                      Política de Crédito e Dívida
                    </div>
                  </div>
                  <span
                    className="rounded-[6px] border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      color: severityMeta.color,
                      backgroundColor: severityMeta.bg,
                      borderColor: severityMeta.border,
                    }}
                  >
                    {severityMeta.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Teto de crédito</div>
                    <div className="mt-1 font-display text-lg font-bold tabular-nums text-white">
                      {formatCurrencyShortBRL(creditPolicy.creditCeilingBrl)}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Teto disponível</div>
                    <div
                      className="mt-1 font-display text-lg font-bold tabular-nums"
                      style={{ color: creditPolicy.remainingCreditBrl > 0 ? '#10B981' : '#EF4444' }}
                    >
                      {formatCurrencyShortBRL(creditPolicy.remainingCreditBrl)}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Limite de compra</div>
                    <div className="mt-1 font-display text-lg font-bold tabular-nums text-[#6CC4F5]">
                      {creditPolicy.isTransferBlocked
                        ? 'Bloqueado'
                        : formatCurrencyShortBRL(creditPolicy.maxSigningBudgetBrl)}
                    </div>
                  </div>
                  <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-[11px] text-white/50">Dívida / receita anual</div>
                    <div
                      className="mt-1 font-display text-lg font-bold tabular-nums"
                      style={{ color: severityMeta.color }}
                    >
                      {Math.round(creditPolicy.debtToRevenueRatio * 100)}%
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] tabular-nums text-white/60">
                    <span>Comprometimento do teto bancário</span>
                    <strong style={{ color: severityMeta.color }}>
                      {creditPolicy.creditUsedPct}%
                    </strong>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${barPct}%`, backgroundColor: severityMeta.color }}
                    />
                  </div>
                </div>

                <div
                  className="rounded-[9px] border p-3 leading-relaxed"
                  style={{
                    borderColor: severityMeta.border,
                    backgroundColor: severityMeta.bg,
                  }}
                >
                  <div className="font-semibold text-white">
                    {sanitizeUiText(creditPolicy.explanation)}
                  </div>
                  {creditPolicy.severity !== 'normal' && creditPolicy.recoverySteps.length > 0 && (
                    <ul className="mt-2 space-y-1 text-[11px] text-white/80">
                      {creditPolicy.recoverySteps.map((step, idx) => (
                        <li key={idx}>• {sanitizeUiText(step)}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {(onRepayDebt || onTakeCredit) && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3">
                    <div className="text-white/60">
                      Operação bancária direta · limite operacional: {formatCurrencyShortBRL(financeBooks.creditLimit)}.
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {onRepayDebt && (
                        <button
                          type="button"
                          disabled={financeBooks.debt <= 0 || financeBooks.cash <= 0}
                          onClick={() =>
                            onRepayDebt(
                              Math.min(financeBooks.debt, Math.max(0, Math.round(financeBooks.cash * 0.25)))
                            )
                          }
                          className="btn-action focus-ring min-h-[40px] rounded-[9px] px-3 py-1.5 font-bold disabled:opacity-45 sm:min-h-0"
                        >
                          Amortizar 25% do caixa
                        </button>
                      )}
                      {onTakeCredit && (
                        <button
                          type="button"
                          disabled={financeBooks.creditLimit < 100_000 || creditPolicy.isTransferBlocked}
                          onClick={() =>
                            onTakeCredit(
                              Math.min(financeBooks.creditLimit, Math.max(100_000, Math.round(financeBooks.monthlyRevenue)))
                            )
                          }
                          className="focus-ring min-h-[40px] rounded-[9px] bg-white/[0.06] px-3 py-1.5 font-semibold text-white disabled:opacity-45 sm:min-h-0"
                        >
                          Tomar crédito
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Bloco 3: Lendas do Estádio e Bustos */}
          <div className="space-y-3 rounded-[12px] border border-white/[0.08] bg-[#191C1A] p-3.5 text-xs sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
              <div className="flex items-center gap-2">
                <AwardsLaurelIcon className="h-4 w-4 text-[#FFC53D]" aria-hidden />
                <div>
                  <div className="font-display text-base font-bold uppercase tracking-wide text-white">
                    Lendas do Estádio e Bustos
                  </div>
                  <div className="text-[11px] text-white/55">
                    Homenagens eternizadas no {sanitizeUiText(displayStadiumName)} inspiram a base Sub-20 (+5 de moral).
                  </div>
                </div>
              </div>
              <span className="rounded-[6px] border border-[#FFC53D]/35 bg-[#FFC53D]/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#FFC53D]">
                {(userClub.legendBusts ?? []).length} busto(s) · {clubLegendsReport.legends.length} elegível(is)
              </span>
            </div>

            {(userClub.legendBusts ?? []).length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(userClub.legendBusts ?? []).map((bust) => (
                  <div
                    key={bust.id}
                    className="rounded-[9px] border border-[#FFC53D]/35 bg-[#FFC53D]/10 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{bust.playerName}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFC53D]">
                        Busto oficial
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] tabular-nums text-white/75">
                      {bust.seasonsAtClub} temp. · {bust.appearancesAtClub} jogos · {bust.titlesAtClub} título(s)
                    </div>
                    <div className="mt-0.5 text-[10px] text-white/55">
                      Inaugurado no {sanitizeUiText(bust.stadiumName)} ({bust.inauguratedSeasonYear})
                    </div>
                  </div>
                ))}
              </div>
            )}

            {clubLegendsReport.legends.length > 0 ? (
              <div className="space-y-2">
                {clubLegendsReport.legends.map((legend) => (
                  <div
                    key={legend.playerId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-white/[0.08] bg-[#1D201E] p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{legend.playerName}</span>
                        <span className="rounded-[5px] border border-[#6CC4F5]/30 bg-[#6CC4F5]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#6CC4F5]">
                          {POSITION_LABEL_PT[legend.position]}
                        </span>
                        <span className="text-[11px] tabular-nums text-white/55">
                          {legend.age} anos
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] tabular-nums text-white/70">
                        {legend.seasonsAtClub} temp. · {legend.appearancesAtClub} jogos · {legend.goalsAtClub}G / {legend.assistsAtClub}A · Nota {legend.averageRatingAtClub.toFixed(2)} · {legend.titlesAtClub} título(s) · Identificação {legend.identificationScore}
                      </div>
                    </div>
                    {legend.bustInaugurated ? (
                      <span className="rounded-[8px] border border-[#10B981]/35 bg-[#10B981]/12 px-3 py-1.5 text-[11px] font-bold text-[#10B981]">
                        Busto inaugurado
                      </span>
                    ) : (
                      onInaugurateLegendBust && (
                        <button
                          type="button"
                          onClick={() => onInaugurateLegendBust(legend.playerId)}
                          className="btn-confirm focus-ring min-h-[38px] rounded-[9px] px-3.5 py-1.5 font-bold sm:min-h-0"
                        >
                          Inaugurar busto
                        </button>
                      )
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="rounded-[9px] border border-white/[0.07] bg-white/[0.025] p-3">
                  <div className="font-semibold text-white">
                    Nenhum atleta do elenco atingiu ainda todos os critérios de Lenda Viva.
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] tabular-nums text-white/65">
                    <span className="rounded-[5px] bg-white/[0.05] px-2 py-0.5">
                      {clubLegendsReport.criteria.minSeasonsAtClub}+ temporadas no clube
                    </span>
                    <span className="rounded-[5px] bg-white/[0.05] px-2 py-0.5">
                      {clubLegendsReport.criteria.minAppearancesAtClub}+ jogos
                    </span>
                    <span className="rounded-[5px] bg-white/[0.05] px-2 py-0.5">
                      {clubLegendsReport.criteria.minTitlesAtClub}+ títulos
                    </span>
                    <span className="rounded-[5px] bg-white/[0.05] px-2 py-0.5">
                      {clubLegendsReport.criteria.minOutfieldGoalContributions}+ gols/assist. ou {clubLegendsReport.criteria.minDefensiveAppearances}+ jogos defensivos (nota {clubLegendsReport.criteria.minDefensiveAverageRating.toFixed(1)}+)
                    </span>
                    <span className="rounded-[5px] bg-white/[0.05] px-2 py-0.5">
                      Identificação {clubLegendsReport.criteria.minIdentificationScore}+
                    </span>
                  </div>
                </div>

                {(clubLegendsReport.nearLegends.length > 0
                  ? clubLegendsReport.nearLegends
                  : clubLegendsReport.allEvaluated.slice(0, 3)
                ).length > 0 && (
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                    {(clubLegendsReport.nearLegends.length > 0
                      ? clubLegendsReport.nearLegends.slice(0, 3)
                      : clubLegendsReport.allEvaluated.slice(0, 3)
                    ).map((cand) => (
                      <div
                        key={cand.playerId}
                        className="rounded-[9px] border border-white/[0.07] bg-[#1D201E] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-bold text-white">{cand.playerName}</span>
                          <span className="shrink-0 text-[10px] font-semibold uppercase text-[#6CC4F5]">
                            {cand.legendTier === 'idolo' ? 'Ídolo' : POSITION_LABEL_PT[cand.position]}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] tabular-nums text-white/65">
                          {cand.seasonsAtClub} temp. · {cand.appearancesAtClub} jogos · {cand.titlesAtClub} título(s) · ID {cand.identificationScore}
                        </div>
                        <div className="mt-1.5 text-[10px] text-white/50">
                          Falta: {cand.unmetCriteria.slice(0, 2).join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Camada 3 — Extrato Contábil e Projeção Detalhada em 1 clique */}
          <DeepAnalysisSection
            title="Extrato Contábil e Projeção Detalhada"
            summary="Receitas, custos detalhados, projeção contábil e lançamentos"
            count={state.finances.length}
            defaultOpen={false}
          >
            <div className="space-y-4">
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
                      Bilheteria esperada em 2 jogos em casa ({displayStadiumName}, {financeBooks.stadiumCapacity.toLocaleString('pt-BR')} lugares,{' '}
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
            </div>
          </DeepAnalysisSection>
        </section>
      )}

      {/* 5. Board, Supporters and Press */}
      {effectiveSectionTab === 'board_press' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
          <section className="space-y-3.5 rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:space-y-4 sm:p-5 lg:col-span-6">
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

          <section className="rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-3.5 sm:p-5 lg:col-span-6">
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

          {/* Mercado de Técnicos · Vagas em Aberto e Convites Diretos */}
          <div id="mercado-tecnicos-section" className="lg:col-span-12 space-y-3">
            {state.sackedAlert && (
              <div
                role="alert"
                className="flex flex-col gap-2.5 rounded-[12px] border border-[#EF4444]/55 bg-[#2A0E16]/85 p-3.5 text-xs text-[#FECACA] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" aria-hidden />
                  <div className="min-w-0">
                    <div className="font-bold text-white">
                      Diretoria rompeu confiança no {sanitizeUiText(state.sackedAlert.clubName)}
                    </div>
                    <p className="mt-0.5">{sanitizeUiText(state.sackedAlert.reason)}</p>
                    <p className="mt-1 text-[11px] text-[#FCA5A5]/90">
                      Escolha uma vaga em aberto ou convite direto na tabela abaixo para continuar sua carreira.
                    </p>
                  </div>
                </div>
                {onRefreshManagerMarket && (
                  <button
                    type="button"
                    onClick={onRefreshManagerMarket}
                    className="focus-ring inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-[9px] bg-[#EF4444] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#DC2626] active:scale-[0.97]"
                  >
                    Abrir Mercado de Técnicos
                  </button>
                )}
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
