import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { pranchetaBroadcastAddon } from '../../audio/pranchetaBroadcastAddon';
import { GAME_TITLE } from '../../game/constants';
import { computeStandings } from '../../game/matchEngine';
import {
  formatCurrencyShortBRL,
  getUserClub,
  isMatchDay,
} from '../../game/simulationLoop';
import { formatCareerDate } from '../../game/worldGenerator';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import type {
  AiDifficulty,
  GameSettings,
  GameState,
  LayoutMode,
  ScreenId,
  TextScale,
  ThemeMode,
} from '../../game/types';
import { ClubCrest } from './ClubCrest';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  AutoSparkIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CloseCrossIcon,
  ClubOfficeIcon,
  DashboardPitchIcon,
  DesktopMonitorIcon,
  DiagnosticsPulseIcon,
  DriveSyncIcon,
  ExportFileIcon,
  MobilePhoneIcon,
  PressMicIcon,
  SaveDiskIcon,
  SaveSlotsIcon,
  SquadJerseyIcon,
  TacticsBoardIcon,
  TransferArrowsIcon,
  WorldLeagueIcon,
  type PranchetaIconProps,
} from './PranchetaIcons';
import { Ps5TopBarHud } from './Ps5TopBarHud';
import { ShellUtilityDock } from './ShellUtilityDock';
import type { HudVisualStateId, TopBarTabId } from './hudTopBarSpec';
import { SaveLoadSlotsModal } from './SaveLoadSlotsModal';
import { StadiumBackdrop, type BackdropScene } from './StadiumBackdrop';

export interface AdvancingCalendarInfo {
  fromDate: string;
  toDate: string;
  label: string;
  progress: number;
}

interface GameShellProps {
  state: GameState;
  activeScreen: ScreenId;
  paused: boolean;
  settings: GameSettings;
  saveStatus: string | null;
  advancingInfo?: AdvancingCalendarInfo | null;
  canGoBack?: boolean;
  onBackScreen?: () => void;
  onSelectScreen: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday?: () => void;
  onOpenHoliday?: () => void;
  holidayRunning?: boolean;
  holidayPillSlot?: React.ReactNode;
  onTogglePause: (paused: boolean) => void;
  onSaveNow: () => void;
  onLoadSaveState: (loaded: GameState) => void;
  onSavedSlot?: (saved: GameState) => void;
  onOpenSeasonEnd?: () => void;
  onOpenAssetLibrary?: () => void;
  onOpenDiagnostics?: () => void;
  onExportCurrentSave: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onExitToTitle: () => void;
  children: React.ReactNode;
}

interface NavItemDef {
  id: ScreenId;
  shortcut: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<PranchetaIconProps>;
  intent?: ScreenNavigationIntent;
}

const NAV_PILLARS: NavItemDef[] = [
  { id: 'dashboard', shortcut: '1', label: 'Gabinete', shortLabel: 'Gabinete', icon: DashboardPitchIcon },
  { id: 'squad', shortcut: '2', label: 'Elenco', shortLabel: 'Elenco', icon: SquadJerseyIcon },
  { id: 'tactics', shortcut: '3', label: 'Tática', shortLabel: 'Tática', icon: TacticsBoardIcon },
  {
    id: 'club_ops',
    shortcut: '4',
    label: 'Mercado',
    shortLabel: 'Mercado',
    icon: TransferArrowsIcon,
    intent: { clubOpsTab: 'transfers' },
  },
  { id: 'club', shortcut: '5', label: 'Clube', shortLabel: 'Clube', icon: ClubOfficeIcon },
  { id: 'press', shortcut: '6', label: 'Imprensa', shortLabel: 'Imprensa', icon: PressMicIcon },
  { id: 'world', shortcut: '7', label: 'Mundo', shortLabel: 'Mundo', icon: WorldLeagueIcon },
];

const SHORTCUT_TO_PILLAR: Record<string, NavItemDef> = Object.fromEntries(
  NAV_PILLARS.map((item) => [item.shortcut, item])
);

// Backend da Nova TopBar: abas do conceito (gabinete/elenco/...) -> telas reais do save.
const HUD_TAB_TO_SCREEN: Record<
  TopBarTabId,
  { id: ScreenId; intent?: ScreenNavigationIntent }
> = {
  gabinete: { id: 'dashboard' },
  elenco: { id: 'squad' },
  tatica: { id: 'tactics' },
  mercado: { id: 'club_ops', intent: { clubOpsTab: 'transfers' } },
  clube: { id: 'club' },
  imprensa: { id: 'press' },
  mundo: { id: 'world' },
};

function screenToHudTab(screen: ScreenId): TopBarTabId {
  switch (screen) {
    case 'squad':
      return 'elenco';
    case 'tactics':
      return 'tatica';
    case 'club_ops':
      return 'mercado';
    case 'club':
      return 'clube';
    case 'press':
      return 'imprensa';
    case 'world':
    case 'standings':
    case 'awards':
    case 'leagues':
    case 'national_team':
      return 'mundo';
    default:
      return 'gabinete';
  }
}

function resolveActivePillar(screen: ScreenId): ScreenId {
  if (
    screen === 'standings' ||
    screen === 'awards' ||
    screen === 'leagues' ||
    screen === 'national_team' ||
    screen === 'world'
  ) {
    return 'world';
  }
  if (screen === 'club') return 'club';
  if (screen === 'press') return 'press';
  return screen;
}

function formatCompactLeagueName(leagueName: string): string {
  const trimmed = leagueName.trim();
  if (!trimmed) return 'Liga';
  return trimmed.replace(/^Brasileirão\s+/i, '').trim() || trimmed;
}

function detectShortLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth > window.innerHeight && window.innerHeight <= 540;
}

function detectAutoLayout(): 'desktop' | 'mobile' {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth < 1024 || detectShortLandscape()) {
    return 'mobile';
  }
  return 'desktop';
}

export function GameShell({
  state,
  activeScreen,
  paused,
  settings,
  saveStatus,
  advancingInfo,
  canGoBack,
  onBackScreen,
  onSelectScreen,
  onAdvanceDay,
  onAdvanceToMatchday,
  onOpenHoliday,
  holidayRunning = false,
  holidayPillSlot,
  onTogglePause,
  onSaveNow,
  onLoadSaveState,
  onSavedSlot,
  onOpenSeasonEnd,
  onOpenAssetLibrary,
  onOpenDiagnostics,
  onExportCurrentSave,
  onUpdateSettings,
  onExitToTitle,
  children,
}: GameShellProps) {
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [optimisticTab, setOptimisticTab] = useState<ScreenId>(activeScreen);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [detectedLayout, setDetectedLayout] = useState<'desktop' | 'mobile'>(() =>
    detectAutoLayout()
  );
  const [isShortLandscape, setIsShortLandscape] = useState<boolean>(() =>
    detectShortLandscape()
  );
  const [datePulse, setDatePulse] = useState(false);
  const [budgetDelta, setBudgetDelta] = useState<{ amount: number; key: number } | null>(null);
  const prevDayKeyRef = useRef(`${state.seasonYear}-${state.currentDay}`);

  const userClub = getUserClub(state);
  const prevBudgetRef = useRef<{ saveId: string; clubId: string; budget: number }>({
    saveId: state.saveId,
    clubId: userClub.id,
    budget: userClub.budget,
  });

  const mainScrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setOptimisticTab(activeScreen);
  }, [activeScreen]);

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
    if (activeScreen !== 'matchday') {
      soundEngine.stopAmbience();
      pranchetaBroadcastAddon.pauseAmbience();
      pranchetaBroadcastAddon.stopSpeech();
    }
  }, [activeScreen]);

  const activePillar = resolveActivePillar(optimisticTab);
  const hudActiveTab = screenToHudTab(optimisticTab);

  useEffect(() => {
    soundEngine.configure({
      enabled: settings.soundEnabled,
      masterVolume: (settings.masterVolume ?? 75) / 100,
      uiVolume: (settings.uiVolume ?? 65) / 100,
      sfxVolume: (settings.sfxVolume ?? 80) / 100,
      crowdVolume: (settings.crowdVolume ?? 70) / 100,
      economyMode: Boolean(settings.economyMode),
    });
    soundEngine.setMuted(!settings.soundEnabled);
    soundEngine.setEconomyMode(Boolean(settings.economyMode));
  }, [
    settings.soundEnabled,
    settings.masterVolume,
    settings.uiVolume,
    settings.sfxVolume,
    settings.crowdVolume,
    settings.economyMode,
  ]);

  const handleSelectScreen = useCallback(
    (nextScreen: ScreenId, intent?: ScreenNavigationIntent) => {
      if (settings.soundEnabled && nextScreen !== activeScreen) {
        soundEngine.play('ui_tab');
      }
      setOptimisticTab(nextScreen);
      onSelectScreen(nextScreen, intent);
    },
    [onSelectScreen, settings.soundEnabled, activeScreen]
  );

  useEffect(() => {
    const nextKey = `${state.seasonYear}-${state.currentDay}`;
    if (prevDayKeyRef.current !== nextKey) {
      prevDayKeyRef.current = nextKey;
      setDatePulse(true);
      const timer = window.setTimeout(() => setDatePulse(false), 780);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [state.currentDay, state.seasonYear]);

  useEffect(() => {
    const prev = prevBudgetRef.current;
    if (prev.saveId !== state.saveId || prev.clubId !== userClub.id) {
      prevBudgetRef.current = {
        saveId: state.saveId,
        clubId: userClub.id,
        budget: userClub.budget,
      };
      setBudgetDelta(null);
      return undefined;
    }

    const diff = userClub.budget - prev.budget;
    if (diff !== 0) {
      prevBudgetRef.current = {
        saveId: state.saveId,
        clubId: userClub.id,
        budget: userClub.budget,
      };
      setBudgetDelta({ amount: diff, key: Date.now() });
      const timer = window.setTimeout(() => setBudgetDelta(null), 2400);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [state.saveId, userClub.id, userClub.budget]);

  const budgetDeltaLabel = budgetDelta
    ? `${budgetDelta.amount > 0 ? '+' : ''}${formatCurrencyShortBRL(budgetDelta.amount)}`
    : null;

  const fullCareerDate = formatCareerDate(state.currentDay, state.seasonYear);
  const compactCareerDate = fullCareerDate.split(' ').slice(0, 2).join(' ');
  const isAdvancing = Boolean(advancingInfo);

  useEffect(() => {
    const updateLayout = () => {
      setDetectedLayout(detectAutoLayout());
      setIsShortLandscape(detectShortLandscape());
    };
    window.addEventListener('resize', updateLayout);
    window.addEventListener('orientationchange', updateLayout);
    return () => {
      window.removeEventListener('resize', updateLayout);
      window.removeEventListener('orientationchange', updateLayout);
    };
  }, []);

  const layoutMode: LayoutMode = settings.layoutMode ?? 'auto';
  const effectiveLayout: 'desktop' | 'mobile' =
    layoutMode === 'desktop'
      ? 'desktop'
      : layoutMode === 'mobile'
        ? 'mobile'
        : detectedLayout;
  const isDesktopLayout = effectiveLayout === 'desktop';

  useEffect(() => {
    document.documentElement.setAttribute('data-layout-mode', effectiveLayout);
    return () => {
      document.documentElement.removeAttribute('data-layout-mode');
    };
  }, [effectiveLayout]);

  const clubStandingLabel = useMemo(() => {
    const standings = computeStandings(
      state.clubs,
      state.fixtures,
      state.leagueId,
      state.competitions
    );
    const rankIdx = standings.findIndex((row) => row.clubId === userClub.id);
    const userRow = rankIdx >= 0 ? standings[rankIdx] : undefined;
    if (!userRow || userRow.played === 0) {
      return 'Em pré-temporada';
    }
    const shortLeague = formatCompactLeagueName(state.leagueName);
    return `${rankIdx + 1}º · ${shortLeague}`;
  }, [state.clubs, state.fixtures, state.leagueId, state.competitions, state.leagueName, userClub.id]);

  const clubPrimary = userClub.colors?.primary || '#10B981';
  const clubSecondary = userClub.colors?.secondary || '#6CC4F5';
  const shellThemeStyle = {
    color: 'var(--color-text-primary)',
    '--club-primary': clubPrimary,
    '--club-secondary': clubSecondary,
  } as React.CSSProperties;
  const matchToday = isMatchDay(state);
  const unreadCount =
    state.news.filter((n) => !n.read).length + (state.pendingPress ? 1 : 0);
  const hasClubAlert = Boolean(state.sackedAlert || state.boardAlertActive);
  const clubAlertColor = state.sackedAlert ? '#EF4444' : '#F59E0B';

// Estado visual da HUD derivado apenas de dados reais já existentes
  // (dia de jogo, aba ativa, alerta da diretoria e último resultado).
  const hudVisualState: HudVisualStateId =
    (() => {
      if (matchToday && !state.seasonFinished) return 'pre-jogo';
      if (activePillar === 'club_ops') return 'mercado';
      if (hasClubAlert) return 'derrota';
      const lastFixture = state.lastMatchId
        ? state.fixtures.find((f) => f.id === state.lastMatchId)
        : undefined;
      if (
        lastFixture?.played &&
        lastFixture.homeGoals != null &&
        lastFixture.awayGoals != null
      ) {
        const userGoals =
          lastFixture.homeClubId === userClub.id
            ? lastFixture.homeGoals
            : lastFixture.awayGoals;
        const oppGoals =
          lastFixture.homeClubId === userClub.id
            ? lastFixture.awayGoals
            : lastFixture.homeGoals;
        if (userGoals > oppGoals) return 'vitoria';
        if (userGoals < oppGoals) return 'derrota';
      }
      return 'aba-selecionada';
    })();

  const floatingAlert = useMemo<{
    id: string;
    eyebrow: string;
    title: string;
    detail: string;
    actionLabel: string;
    accentColor: string;
    kind: 'board' | 'press' | 'job' | 'market';
  } | null>(() => {
    if (state.sackedAlert) {
      return {
        id: `sacked-${state.seasonYear}-${state.sackedAlert.day}-${state.sackedAlert.clubName}`,
        eyebrow: 'Diretoria',
        title: `Confiança rompida no ${state.sackedAlert.clubName}`,
        detail: 'Avalie propostas no Mercado de Técnicos.',
        actionLabel: 'Abrir Mercado de Técnicos',
        accentColor: '#F59E0B',
        kind: 'board',
      };
    }

    if (state.boardAlertActive) {
      return {
        id: `board-alert-${state.seasonYear}-${state.ultimatumRemaining ?? 'active'}`,
        eyebrow: 'Alerta da Diretoria',
        title: state.ultimatumRemaining
          ? `Ultimato ativo · ${state.ultimatumRemaining} jogo(s)`
          : 'Diretoria monitorando desempenho',
        detail: 'Consulte metas e respaldo em Diretoria e Imprensa.',
        actionLabel: 'Abrir Diretoria e Imprensa',
        accentColor: '#F59E0B',
        kind: 'board',
      };
    }

    if (state.pendingPress) {
      return {
        id: `press-${state.pendingPress.id}`,
        eyebrow: 'Imprensa',
        title: 'Coletiva de imprensa pendente',
        detail: state.pendingPress.question,
        actionLabel: 'Responder coletiva',
        accentColor: '#F59E0B',
        kind: 'press',
      };
    }

    const activeIncomingOffers = (state.incomingTransferOffers ?? []).filter(
      (o) => o.status === 'pending' || o.status === 'countered'
    );
    if (activeIncomingOffers.length > 0) {
      const topBid = [...activeIncomingOffers].sort((a, b) => b.feeOffer - a.feeOffer)[0];
      return {
        id: `offer-${topBid.id}-${topBid.feeOffer}`,
        eyebrow: 'Mercado Vivo',
        title: `Proposta por ${topBid.playerName}`,
        detail: `${topBid.buyerClubName} formalizou oferta pelo atleta. Avalie na mesa de negociações.`,
        actionLabel: 'Avaliar no Mercado',
        accentColor: topBid.urgency === 'irrefusable' ? '#EF4444' : '#22C55E',
        kind: 'market',
      };
    }

    const activeOpenings = (state.managerJobOpenings ?? []).filter(
      (o) => o.expiresDay >= state.currentDay && o.applicationStatus !== 'rejected'
    );
    const priorityJob =
      activeOpenings.find((o) => o.applicationStatus === 'offered') ??
      activeOpenings.find((o) => o.kind === 'convite_direto' || o.kind === 'resgate') ??
      activeOpenings.find((o) => state.currentDay - o.createdDay <= 3);

    if (priorityJob) {
      const titlePrefix =
        priorityJob.applicationStatus === 'offered'
          ? 'Proposta oficial'
          : priorityJob.kind === 'convite_direto'
            ? 'Convite direto'
            : priorityJob.kind === 'resgate'
              ? 'Chamado de resgate'
              : 'Nova vaga aberta';
      return {
        id: `job-${priorityJob.id}-${priorityJob.applicationStatus ?? 'open'}`,
        eyebrow: 'Mercado de Técnicos',
        title: `${titlePrefix} · ${priorityJob.clubName}`,
        detail: `${priorityJob.leagueName} · 1 clique para ver detalhes.`,
        actionLabel: 'Abrir Mercado de Técnicos',
        accentColor: '#6CC4F5',
        kind: 'job',
      };
    }

    return null;
  }, [
    state.sackedAlert,
    state.boardAlertActive,
    state.ultimatumRemaining,
    state.pendingPress,
    state.incomingTransferOffers,
    state.managerJobOpenings,
    state.currentDay,
    state.seasonYear,
  ]);

  const showFloatingAlert =
    Boolean(floatingAlert) &&
    !dismissedAlertIds.includes(floatingAlert!.id) &&
    !paused &&
    !slotsOpen &&
    !isAdvancing;

  const dismissFloatingAlert = useCallback((id: string) => {
    setDismissedAlertIds((prev) => (prev.includes(id) ? prev : [...prev.slice(-15), id]));
  }, []);

  const backdropScene: BackdropScene =
    activeScreen === 'club_ops' || activeScreen === 'club' || activeScreen === 'tactics'
      ? 'ct'
      : activeScreen === 'squad' || activeScreen === 'leagues' || activeScreen === 'press'
        ? 'press'
        : 'stadium';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable) {
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (slotsOpen) setSlotsOpen(false);
        else onTogglePause(!paused);
        return;
      }

      if (!paused && !slotsOpen && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const targetPillar = SHORTCUT_TO_PILLAR[e.key];
        if (targetPillar) {
          e.preventDefault();
          handleSelectScreen(targetPillar.id, targetPillar.intent);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, slotsOpen, onTogglePause, handleSelectScreen]);

  return (
    <div
      data-layout={effectiveLayout}
      data-layout-mode={effectiveLayout}
      className={`relative flex flex-col ${
        isDesktopLayout
          ? 'h-screen overflow-hidden lg:h-screen lg:overflow-hidden'
          : 'h-[100dvh] overflow-hidden'
      }`}
      style={shellThemeStyle}
    >
      <StadiumBackdrop intensity="ambient" scene={backdropScene} />
      <div
        aria-hidden="true"
        className="club-atmosphere-layer pointer-events-none fixed inset-0 z-0"
      />

      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-slate-950"
      >
        Pular para o conteúdo
      </a>

      {/* TopBar HUD PS5 (Nova TopBar): frontend novo, backend ligado ao save real */}
      {matchToday && !state.seasonFinished ? (
        <Ps5TopBarHud
          compact={!isDesktopLayout}
          activeTab={hudActiveTab}
          onSelectTab={(tab) => {
            const target = HUD_TAB_TO_SCREEN[tab];
            handleSelectScreen(target.id, target.intent);
          }}
          stateId="pre-jogo"
          clubName={userClub.name}
          clubSubline={clubStandingLabel}
          budgetText={formatCurrencyShortBRL(userClub.budget)}
          dateText={compactCareerDate}
          pressCount={unreadCount}
          continueLabel="DIA DE JOGO"
          crestSlot={
            <ClubCrest
              shortName={userClub.shortName}
              colors={userClub.colors}
              pattern={userClub.badgePattern}
              shape={userClub.badgeShape}
              tier={userClub.tier}
              reputation={userClub.reputation}
              size="xs"
            />
          }
          clubPrimary={clubPrimary}
          clubSecondary={clubSecondary}
          clubAlert={hasClubAlert ? { color: clubAlertColor } : null}
          continueDisabled={isAdvancing}
          onClubClick={() => handleSelectScreen('dashboard')}
          onAdvanceDay={onAdvanceDay}
          onOpenHoliday={onOpenHoliday}
          holidayRunning={holidayRunning}
          onContinue={() => handleSelectScreen('matchday')}
          budgetDeltaSlot={
            budgetDelta && budgetDeltaLabel ? (
              <span
                key={budgetDelta.key}
                role="status"
                aria-live="polite"
                className={`prancheta-screen-enter pointer-events-none inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 text-[11px] font-bold leading-none tabular-nums ${
                  budgetDelta.amount > 0
                    ? 'border-l-emerald-400 bg-emerald-500/18 text-emerald-300 shadow-[0_0_12px_rgba(34,197,94,0.22)]'
                    : 'border-l-rose-400 bg-rose-500/18 text-rose-300 shadow-[0_0_12px_rgba(248,113,113,0.22)]'
                }`}
              >
                {budgetDeltaLabel}
              </span>
            ) : undefined
          }
          utilitySlot={null}
        />
      ) : !state.seasonFinished ? (
        <Ps5TopBarHud
          compact={!isDesktopLayout}
          activeTab={hudActiveTab}
          onSelectTab={(tab) => {
            const target = HUD_TAB_TO_SCREEN[tab];
            handleSelectScreen(target.id, target.intent);
          }}
          stateId={hudVisualState}
          clubName={userClub.name}
          clubSubline={clubStandingLabel}
          budgetText={formatCurrencyShortBRL(userClub.budget)}
          dateText={compactCareerDate}
          pressCount={unreadCount}
          continueLabel={isAdvancing ? 'AVANÇANDO' : 'CONTINUAR'}
          crestSlot={
            <ClubCrest
              shortName={userClub.shortName}
              colors={userClub.colors}
              pattern={userClub.badgePattern}
              shape={userClub.badgeShape}
              tier={userClub.tier}
              reputation={userClub.reputation}
              size="xs"
            />
          }
          introKey={1}
          dayTickKey={datePulse ? state.currentDay : 0}
          clubPrimary={clubPrimary}
          clubSecondary={clubSecondary}
          clubAlert={hasClubAlert ? { color: clubAlertColor } : null}
          continueDisabled={isAdvancing}
          onClubClick={() => handleSelectScreen('dashboard')}
          onAdvanceDay={onAdvanceDay}
          onOpenHoliday={onOpenHoliday}
          holidayRunning={holidayRunning}
          onContinue={onAdvanceToMatchday ?? onAdvanceDay}
          budgetDeltaSlot={
            budgetDelta && budgetDeltaLabel ? (
              <span
                key={budgetDelta.key}
                role="status"
                aria-live="polite"
                className={`prancheta-screen-enter pointer-events-none inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-[2px] border border-white/[0.08] border-l-[3px] px-2 text-[11px] font-bold leading-none tabular-nums ${
                  budgetDelta.amount > 0
                    ? 'border-l-emerald-400 bg-emerald-500/18 text-emerald-300 shadow-[0_0_12px_rgba(34,197,94,0.22)]'
                    : 'border-l-rose-400 bg-rose-500/18 text-rose-300 shadow-[0_0_12px_rgba(248,113,113,0.22)]'
                }`}
              >
                {budgetDeltaLabel}
              </span>
            ) : undefined
          }
          utilitySlot={null}
        />
      ) : (
        <Ps5TopBarHud
          compact={!isDesktopLayout}
          activeTab={hudActiveTab}
          onSelectTab={(tab) => {
            const target = HUD_TAB_TO_SCREEN[tab];
            handleSelectScreen(target.id, target.intent);
          }}
          stateId="aba-selecionada"
          clubName={userClub.name}
          clubSubline={clubStandingLabel}
          budgetText={formatCurrencyShortBRL(userClub.budget)}
          dateText={compactCareerDate}
          pressCount={unreadCount}
          continueLabel={`FECHAR ${state.seasonYear}`}
          crestSlot={
            <ClubCrest
              shortName={userClub.shortName}
              colors={userClub.colors}
              pattern={userClub.badgePattern}
              shape={userClub.badgeShape}
              tier={userClub.tier}
              reputation={userClub.reputation}
              size="xs"
            />
          }
          clubPrimary={clubPrimary}
          clubSecondary={clubSecondary}
          clubAlert={hasClubAlert ? { color: clubAlertColor } : null}
          onClubClick={() => handleSelectScreen('dashboard')}
          onAdvanceDay={onAdvanceDay}
          onOpenHoliday={onOpenHoliday}
          holidayRunning={holidayRunning}
          onContinue={() => onOpenSeasonEnd?.()}
          utilitySlot={null}
        />
      )}

      {/* Pílula minimizada do Modo Férias em segundo plano */}
      {holidayPillSlot}

      {/* Faixa/Overlay Cinematográfica de Avanço de Calendário (estilo Champman 16 / FM) */}
      {advancingInfo && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed left-1/2 z-40 w-[min(92vw,420px)] -translate-x-1/2 overflow-hidden rounded-xl border border-emerald-400/40 bg-[#151816]/98 shadow-[0_14px_38px_rgba(0,0,0,0.58),0_0_24px_rgba(16,185,129,0.22)] ${
            isDesktopLayout ? 'top-[64px]' : 'top-[50px]'
          }`}
        >
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <span className="truncate text-xs font-semibold tracking-wide text-white/95">
                {advancingInfo.label}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-emerald-400 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-300">
              <span className="text-white/75">{advancingInfo.fromDate}</span>
              <span className="text-emerald-400" aria-hidden="true">
                →
              </span>
              <span className="text-emerald-200">{advancingInfo.toDate}</span>
            </div>
          </div>
          <div className="h-1.5 w-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300 transition-[width] duration-150 ease-out"
              style={{
                width: `${Math.min(100, Math.max(8, advancingInfo.progress))}%`,
                boxShadow: '0 0 12px rgba(52, 211, 153, 0.75)',
              }}
            />
          </div>
        </div>
      )}

      {/* Toast discreto de confirmação (ex: "11 Jan 2026 · Dia avançado" ou "Dia de Jogo!") */}
      {!advancingInfo && saveStatus && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed left-1/2 z-40 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-400/35 bg-[#151816]/96 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 shadow-[0_10px_28px_rgba(0,0,0,0.48),0_0_16px_rgba(16,185,129,0.18)] ${
            isDesktopLayout ? 'top-[64px]' : 'top-[50px]'
          }`}
        >
          <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden />
          <span className="truncate">{saveStatus}</span>
        </div>
      )}

      {/* Notificação flutuante discreta de Diretoria, Imprensa e Mercado de Técnicos */}
      {showFloatingAlert && floatingAlert && (
        <aside
          role="status"
          aria-live="polite"
          aria-label={floatingAlert.title}
          className={`prancheta-screen-enter fixed z-30 overflow-hidden rounded-[2px] border border-white/12 bg-[#151816]/95 shadow-[0_12px_32px_rgba(0,0,0,0.56)] backdrop-blur-md ${
            isDesktopLayout
              ? 'right-4 bottom-5 max-w-[336px]'
              : isShortLandscape
                ? 'right-2 bottom-2 max-w-[260px]'
                : 'right-2 bottom-[76px] max-w-[310px]'
          }`}
          style={{ borderLeft: `3px solid ${floatingAlert.accentColor}` }}
        >
          <div className={`flex items-start gap-2 ${isShortLandscape ? 'p-2' : 'p-3'}`}>
            <button
              type="button"
              onClick={() => {
                dismissFloatingAlert(floatingAlert.id);
                if (floatingAlert.kind === 'press') {
                  handleSelectScreen('press', {
                    pressTab: 'press_room',
                    clubOpsTab: 'board_press',
                  });
                } else if (floatingAlert.kind === 'market') {
                  handleSelectScreen('club_ops', {
                    clubOpsTab: 'transfers',
                  });
                } else {
                  handleSelectScreen('club', {
                    clubTab: 'overview',
                    clubOpsTab: 'board_press',
                  });
                }
              }}
              className="focus-ring flex min-w-0 flex-1 items-start gap-2 rounded text-left transition-opacity hover:opacity-95"
            >
              <span
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]"
                style={{ color: floatingAlert.accentColor }}
                aria-hidden="true"
              >
                {floatingAlert.kind === 'press' ? (
                  <PressMicIcon className="h-3.5 w-3.5" aria-hidden />
                ) : floatingAlert.kind === 'job' ? (
                  <ClubOfficeIcon className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <AlertTriangleIcon className="h-3.5 w-3.5" aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block text-[9px] font-bold uppercase tracking-[0.14em]"
                  style={{ color: floatingAlert.accentColor }}
                >
                  {floatingAlert.eyebrow}
                </span>
                <span
                  className={`mt-0.5 block font-bold leading-snug text-white ${
                    isShortLandscape ? 'text-[11px]' : 'text-xs'
                  }`}
                >
                  {floatingAlert.title}
                </span>
                {!isShortLandscape && (
                  <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-[#9EB2C9]">
                    {floatingAlert.detail}
                  </span>
                )}
                <span
                  className="mt-1 inline-flex items-center gap-0.5 whitespace-nowrap leading-none text-[10px] font-semibold"
                  style={{ color: floatingAlert.accentColor }}
                >
                  <span>{floatingAlert.actionLabel}</span>
                  <ChevronRightIcon className="h-3 w-3 shrink-0" aria-hidden />
                </span>
              </span>
            </button>
            <button
              type="button"
              aria-label="Dispensar aviso"
              title="Dispensar"
              onClick={() => dismissFloatingAlert(floatingAlert.id)}
              className="focus-ring inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#8FA4BE] transition-colors hover:bg-white/10 hover:text-white"
            >
              <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </aside>
      )}

      {/* Área Principal 100% largura (scrollbar colada na borda real da janela, zero aspecto de tela dupla) */}
      <div className="relative z-10 flex min-h-0 w-full flex-1 overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <main
            ref={mainScrollRef}
            id="conteudo-principal"
            className={
              isDesktopLayout
                ? 'game-scrollbar safe-area-x min-h-0 min-w-0 w-full flex-1 overflow-y-auto p-4 lg:overflow-y-auto lg:px-6 lg:py-5 lg:pb-8'
                : 'single-bar-main game-scrollbar landscape-compact-main safe-area-x safe-area-bottom min-h-0 min-w-0 w-full flex-1 overflow-y-auto px-3 py-2.5'
            }
          >
            <div className="mx-auto w-full max-w-[1600px]">
            {isDesktopLayout && canGoBack && onBackScreen && (
              <div className="mb-3 flex">
                <button
                  type="button"
                  onClick={onBackScreen}
                  aria-label="Voltar para a tela anterior"
                  title="Voltar para a tela anterior"
                  className="focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#9EA6A0] transition-colors hover:bg-white/[0.05] hover:text-white"
                >
                  <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden />
                  <span>Voltar</span>
                </button>
              </div>
            )}
            {state.sackedAlert &&
              activeScreen !== 'dashboard' &&
              activeScreen !== 'club_ops' &&
              activeScreen !== 'club' && (
              <div
                role="alert"
                className="mb-3 flex flex-col gap-2.5 rounded-[12px] border border-[#EF4444]/55 bg-[#2A0E16]/90 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" aria-hidden />
                  <div className="min-w-0">
                    <span className="font-bold text-white">
                      Diretoria rompeu confiança no {state.sackedAlert.clubName}:{' '}
                    </span>
                    <span className="text-[#FECACA]">{state.sackedAlert.reason}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSelectScreen('club', {
                      clubTab: 'overview',
                      clubOpsTab: 'board_press',
                    })
                  }
                  className="focus-ring inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-[9px] bg-[#EF4444] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#DC2626] active:scale-[0.97]"
                >
                  Abrir Mercado de Técnicos
                </button>
              </div>
            )}
            <div key={activeScreen} className="prancheta-screen-enter">
              {children}
            </div>
            {!paused && !slotsOpen && (
              <ShellUtilityDock
                onOpenSaves={() => setSlotsOpen(true)}
                onOpenPause={() => onTogglePause(true)}
              />
            )}
            </div>
          </main>
        </div>
      </div>

      {/* Pause Modal */}
      {paused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-4"
        >
          <div
            className="stadium-panel game-scrollbar flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden p-4 sm:p-5"
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 pb-2.5 sm:pb-3">
              <h2 id="pause-modal-title" className="font-display text-lg font-bold uppercase">
                {GAME_TITLE} PAUSA
              </h2>
              <button
                type="button"
                aria-label="Fechar menu de pausa"
                onClick={() => onTogglePause(false)}
                className="focus-ring flex h-11 w-11 items-center justify-center rounded hover:bg-white/10 active:scale-[0.97]"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="game-scrollbar mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1 text-xs sm:mt-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onTogglePause(false)}
                  className="btn-confirm focus-ring touch-target flex-1 rounded-[6px] px-4 py-2.5 font-bold active:scale-[0.97]"
                >
                  Retomar carreira
                </button>
                {!isDesktopLayout && !matchToday && !state.seasonFinished && (
                  <button
                    type="button"
                    disabled={isAdvancing}
                    onClick={() => {
                      onTogglePause(false);
                      onAdvanceDay();
                    }}
                    className="stadium-panel-alt focus-ring touch-target shrink-0 rounded-[6px] px-3 py-2 font-bold tabular-nums text-[#6CC4F5] active:scale-[0.97] disabled:opacity-55"
                  >
                    +1 dia
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSaveNow();
                    onTogglePause(false);
                  }}
                  className="stadium-panel-alt focus-ring touch-target flex items-center justify-center gap-1 px-2 py-2 font-semibold hover:brightness-110"
                >
                  <SaveDiskIcon className="h-3.5 w-3.5" aria-hidden />
                  <span>Salvar</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onTogglePause(false);
                    setSlotsOpen(true);
                  }}
                  className="stadium-panel-alt focus-ring touch-target flex items-center justify-center gap-1 px-2 py-2 font-semibold hover:brightness-110"
                >
                  <SaveSlotsIcon className="h-3.5 w-3.5" aria-hidden />
                  <span>Gravações</span>
                </button>

                <button
                  type="button"
                  onClick={onExportCurrentSave}
                  className="stadium-panel-alt focus-ring touch-target flex items-center justify-center gap-1 px-2 py-2 font-semibold hover:brightness-110"
                >
                  <ExportFileIcon className="h-3.5 w-3.5" aria-hidden />
                  <span>Exportar</span>
                </button>
              </div>

              {(onOpenAssetLibrary || onOpenDiagnostics) && (
                <div
                  className={`grid gap-2 ${
                    onOpenAssetLibrary && onOpenDiagnostics ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {onOpenAssetLibrary && (
                    <button
                      type="button"
                      onClick={() => {
                        onTogglePause(false);
                        onOpenAssetLibrary();
                      }}
                      className="stadium-panel-alt focus-ring touch-target flex items-center justify-center gap-1.5 px-2 py-2 font-semibold hover:brightness-110"
                    >
                      <DriveSyncIcon className="h-3.5 w-3.5" style={{ color: '#6CC4F5' }} aria-hidden />
                      <span>Biblioteca</span>
                    </button>
                  )}
                  {onOpenDiagnostics && (
                    <button
                      type="button"
                      onClick={() => {
                        onTogglePause(false);
                        onOpenDiagnostics();
                      }}
                      className="stadium-panel-alt focus-ring touch-target flex items-center justify-center gap-1.5 px-2 py-2 font-semibold hover:brightness-110"
                    >
                      <DiagnosticsPulseIcon className="h-3.5 w-3.5" style={{ color: '#4ADE80' }} aria-hidden />
                      <span>Auditoria</span>
                    </button>
                  )}
                </div>
              )}

              <div className="stadium-panel-alt space-y-2.5 p-3">
                {/* Seletor rápido de Modo de Tela: Automático | Desktop (PC) | Mobile */}
                <div className="space-y-1.5 border-b border-white/10 pb-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">Modo de Tela</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6CC4F5]">
                      {layoutMode === 'auto'
                        ? `Auto · ${detectedLayout === 'desktop' ? 'PC' : 'Celular'}`
                        : layoutMode === 'desktop'
                          ? 'Computador (PC)'
                          : 'Celular'}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Seletor de modo de tela"
                    className="grid grid-cols-3 gap-1"
                  >
                    {(
                      [
                        { id: 'auto', label: 'Auto', icon: AutoSparkIcon },
                        { id: 'desktop', label: 'PC', icon: DesktopMonitorIcon },
                        { id: 'mobile', label: 'Celular', icon: MobilePhoneIcon },
                      ] as const
                    ).map((opt) => {
                      const OptIcon = opt.icon;
                      const selected = layoutMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onUpdateSettings({ ...settings, layoutMode: opt.id })}
                          className={`focus-ring flex items-center justify-center gap-1 rounded-[4px] border px-1.5 py-1.5 text-[11px] font-semibold transition-colors ${
                            selected
                              ? 'border-[#6CC4F5] bg-[#6CC4F5]/18 text-white'
                              : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <OptIcon className="h-3 w-3 shrink-0" aria-hidden />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-2">
                  <span>Tema</span>
                  <select
                    value={settings.theme === 'dark' ? 'dark' : 'stadium'}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, theme: e.target.value as ThemeMode })
                    }
                    className="stadium-panel min-h-[44px] px-2.5 py-1 text-xs sm:min-h-0"
                  >
                    <option value="stadium">Estádio (Ardósia · Padrão)</option>
                    <option value="dark">Vestiário Noturno (Contraste)</option>
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2">
                  <span>Texto</span>
                  <select
                    value={settings.textSize}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, textSize: e.target.value as TextScale })
                    }
                    className="stadium-panel min-h-[44px] px-2.5 py-1 text-xs sm:min-h-0"
                  >
                    <option value="normal">Normal</option>
                    <option value="large">Grande</option>
                    <option value="xlarge">Maior</option>
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2">
                  <span>Nível dos rivais</span>
                  <select
                    value={settings.aiDifficulty ?? 'equilibrada'}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        aiDifficulty: e.target.value as AiDifficulty,
                      })
                    }
                    className="stadium-panel min-h-[44px] px-2.5 py-1 text-xs sm:min-h-0"
                  >
                    <option value="equilibrada">Equilibrada</option>
                    <option value="desafiadora">Desafiadora</option>
                    <option value="lendaria">Lendária</option>
                  </select>
                </label>

                <div className="space-y-2.5 border-t border-white/10 pt-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EB2C9]">
                    Volumes de Áudio
                  </div>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span>Volume geral</span>
                      <span className="font-bold tabular-nums text-[#6CC4F5]">
                        {settings.masterVolume ?? 75}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.masterVolume ?? 75}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })
                      }
                      className="w-full accent-[#2EA043]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span>Interface e TopBar (menus e cliques)</span>
                      <span className="font-bold tabular-nums text-[#6CC4F5]">
                        {settings.uiVolume ?? 65}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.uiVolume ?? 65}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, uiVolume: Number(e.target.value) })
                      }
                      onPointerUp={() => {
                        if (settings.soundEnabled) soundEngine.play('ui_tab');
                      }}
                      className="w-full accent-[#2EA043]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span>Efeitos de campo (apito e bola)</span>
                      <span className="font-bold tabular-nums text-[#6CC4F5]">
                        {settings.sfxVolume ?? 80}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.sfxVolume ?? 80}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                      }
                      className="w-full accent-[#2EA043]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span>Torcida e estádio</span>
                      <span className="font-bold tabular-nums text-[#6CC4F5]">
                        {settings.crowdVolume ?? 70}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.crowdVolume ?? 70}
                      onChange={(e) =>
                        onUpdateSettings({ ...settings, crowdVolume: Number(e.target.value) })
                      }
                      className="w-full accent-[#2EA043]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span>Narração e comentários</span>
                      <span className="font-bold tabular-nums text-[#6CC4F5]">
                        {settings.narrationVolume ?? 85}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={settings.narrationVolume ?? 85}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value);
                        onUpdateSettings({ ...settings, narrationVolume: nextVal });
                        pranchetaBroadcastAddon.setBusVolume(
                          'vozes',
                          (nextVal / 100) * ((settings.masterVolume ?? 75) / 100)
                        );
                      }}
                      className="w-full accent-[#2EA043]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between">
                      <span>Ritmo do relógio da partida</span>
                      <span className="font-bold tabular-nums text-[#6CC4F5]">
                        {(settings.matchPaceScale ?? 0.75).toFixed(2).replace('.', ',')}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={200}
                      step={5}
                      value={Math.round((settings.matchPaceScale ?? 0.75) * 100)}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          matchPaceScale: Number(e.target.value) / 100,
                        })
                      }
                      className="w-full accent-[#2EA043]"
                    />
                    <div className="flex items-center justify-between text-[10px] text-[#9EA6A0]">
                      <span>Mais cadenciado (0,25x)</span>
                      <span>Padrão (1,00x)</span>
                      <span>Acelerado (2,00x)</span>
                    </div>
                  </label>
                </div>

                <label className="flex items-center justify-between">
                  <span>Narração e comentários na partida</span>
                  <input
                    type="checkbox"
                    checked={settings.narrationEnabled !== false}
                    onChange={(e) => {
                      const next = e.target.checked;
                      onUpdateSettings({ ...settings, narrationEnabled: next });
                      pranchetaBroadcastAddon.setMuted(!next || !settings.soundEnabled);
                    }}
                    className="h-5 w-5 accent-[#157A3A]"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Cenas 3D na partida (gols e lances)</span>
                  <input
                    type="checkbox"
                    disabled={Boolean(settings.economyMode)}
                    checked={settings.match3DEnabled !== false && !settings.economyMode}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, match3DEnabled: e.target.checked })
                    }
                    className="h-5 w-5 accent-[#157A3A] disabled:opacity-45"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Modo leve (economiza bateria)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.economyMode)}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, economyMode: e.target.checked })
                    }
                    className="h-5 w-5 accent-[#157A3A]"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Cenas de vestiário e títulos</span>
                  <input
                    type="checkbox"
                    checked={settings.videosEnabled !== false}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, videosEnabled: e.target.checked })
                    }
                    className="h-5 w-5 accent-[#157A3A]"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Sons da partida</span>
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, soundEnabled: e.target.checked })
                    }
                    className="h-5 w-5 accent-[#157A3A]"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Reduzir movimento</span>
                  <input
                    type="checkbox"
                    checked={settings.reduceMotion}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, reduceMotion: e.target.checked })
                    }
                    className="h-5 w-5 accent-[#157A3A]"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={onExitToTitle}
                className="btn-danger focus-ring touch-target w-full rounded-[6px] px-4 py-2 font-bold"
              >
                Sair para a Tela Inicial
              </button>
            </div>
          </div>
        </div>
      )}

      <SaveLoadSlotsModal
        isOpen={slotsOpen}
        mode="save_or_load"
        currentState={state}
        onClose={() => setSlotsOpen(false)}
        onLoadedState={(st) => {
          setSlotsOpen(false);
          onLoadSaveState(st);
        }}
        onSavedSlot={(saved) => (onSavedSlot ? onSavedSlot(saved) : onLoadSaveState(saved))}
      />
    </div>
  );
}


