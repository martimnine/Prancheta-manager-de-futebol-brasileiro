import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { soundEngine } from '../../audio/soundEngine';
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
import { OfflineIndicator } from './OfflineIndicator';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  AutoSparkIcon,
  CalendarMatchIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CloseCrossIcon,
  ClubOfficeIcon,
  DashboardPitchIcon,
  DesktopMonitorIcon,
  DiagnosticsPulseIcon,
  DriveSyncIcon,
  ExportFileIcon,
  MatchWhistleIcon,
  MobilePhoneIcon,
  PressMicIcon,
  SaveDiskIcon,
  SaveSlotsIcon,
  SlidersControlIcon,
  SquadJerseyIcon,
  TacticsBoardIcon,
  TransferArrowsIcon,
  WorldLeagueIcon,
  type PranchetaIconProps,
} from './PranchetaIcons';
import { PWAInstallButton } from './PWAInstallButton';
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
  const mobileTabRefs = useRef<Partial<Record<ScreenId, HTMLButtonElement | null>>>({});
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const desktopTabRefs = useRef<Partial<Record<ScreenId, HTMLButtonElement | null>>>({});
  const [mobileIndicator, setMobileIndicator] = useState({ left: 0, width: 0, ready: false });
  const [desktopIndicator, setDesktopIndicator] = useState({ left: 0, width: 0, ready: false });

  const userClub = getUserClub(state);
  const prevBudgetRef = useRef<{ saveId: string; clubId: string; budget: number }>({
    saveId: state.saveId,
    clubId: userClub.id,
    budget: userClub.budget,
  });

  useEffect(() => {
    setOptimisticTab(activeScreen);
  }, [activeScreen]);

  const activePillar = resolveActivePillar(optimisticTab);

  const updateDesktopIndicator = useCallback(() => {
    const navEl = desktopNavRef.current;
    const activeEl = desktopTabRefs.current[activePillar];
    if (!navEl || !activeEl) return;
    setDesktopIndicator({ left: activeEl.offsetLeft, width: activeEl.offsetWidth, ready: true });
  }, [activePillar]);

  const updateMobileIndicator = useCallback(() => {
    const navEl = mobileNavRef.current;
    const activeEl = mobileTabRefs.current[activePillar];
    if (!navEl || !activeEl) return;
    setMobileIndicator({ left: activeEl.offsetLeft, width: activeEl.offsetWidth, ready: true });
  }, [activePillar]);

  useEffect(() => {
    soundEngine.setMuted(!settings.soundEnabled);
    soundEngine.setEconomyMode(Boolean(settings.economyMode));
  }, [settings.soundEnabled, settings.economyMode]);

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

  useLayoutEffect(() => {
    if (isDesktopLayout) updateDesktopIndicator();
    else updateMobileIndicator();
  }, [activePillar, isDesktopLayout, updateDesktopIndicator, updateMobileIndicator]);

  useEffect(() => {
    const onResize = () => {
      if (isDesktopLayout) updateDesktopIndicator();
      else updateMobileIndicator();
    };
    window.addEventListener('resize', onResize);
    let observer: ResizeObserver | undefined;
    const navEl = isDesktopLayout ? desktopNavRef.current : mobileNavRef.current;
    if (typeof ResizeObserver !== 'undefined' && navEl) {
      observer = new ResizeObserver(onResize);
      observer.observe(navEl);
    }
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) onResize();
      });
    }
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [isDesktopLayout, updateDesktopIndicator, updateMobileIndicator]);

  useEffect(() => {
    document.documentElement.setAttribute('data-layout-mode', effectiveLayout);
    return () => {
      document.documentElement.removeAttribute('data-layout-mode');
    };
  }, [effectiveLayout]);

  useEffect(() => {
    if (isDesktopLayout) return;
    const activeEl = mobileTabRefs.current[activePillar];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activePillar, isDesktopLayout]);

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
  const hudVisualState: 'aba-selecionada' | 'pre-jogo' | 'vitoria' | 'derrota' | 'mercado' =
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
  const hudWash =
    hudVisualState === 'pre-jogo'
      ? 'radial-gradient(ellipse 70% 55% at 75% 0%, rgba(245, 158, 11, 0.20) 0%, rgba(220, 38, 38, 0.08) 50%, transparent 80%)'
      : hudVisualState === 'vitoria'
        ? 'radial-gradient(ellipse 75% 60% at 50% 0%, rgba(16, 185, 129, 0.24) 0%, rgba(52, 211, 153, 0.08) 48%, transparent 80%)'
        : hudVisualState === 'derrota'
          ? 'radial-gradient(ellipse 75% 55% at 55% 0%, rgba(220, 38, 38, 0.24) 0%, rgba(15, 23, 42, 0.14) 55%, transparent 82%)'
          : hudVisualState === 'mercado'
            ? 'radial-gradient(ellipse 70% 55% at 62% 0%, rgba(16, 185, 129, 0.20) 0%, rgba(56, 189, 248, 0.08) 50%, transparent 80%)'
            : 'radial-gradient(ellipse 70% 55% at 35% 0%, rgba(220, 38, 38, 0.16) 0%, rgba(16, 185, 129, 0.08) 45%, transparent 78%)';
  const hudAccent =
    hudVisualState === 'pre-jogo'
      ? '#FCD34D'
      : hudVisualState === 'vitoria' || hudVisualState === 'mercado'
        ? '#6EE7B7'
        : hudVisualState === 'derrota'
          ? '#FCA5A5'
          : '#F4F6F5';
  const hudGlow =
    hudVisualState === 'pre-jogo'
      ? 'rgba(251, 191, 36, 0.45)'
      : hudVisualState === 'vitoria' || hudVisualState === 'mercado'
        ? 'rgba(52, 211, 153, 0.45)'
        : hudVisualState === 'derrota'
          ? 'rgba(248, 113, 113, 0.42)'
          : 'rgba(244, 246, 245, 0.35)';

  const floatingAlert = useMemo<{
    id: string;
    eyebrow: string;
    title: string;
    detail: string;
    actionLabel: string;
    accentColor: string;
    kind: 'board' | 'press' | 'job';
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

      {/* Barra Superior: Desktop (h-14) ou Barra Única Compacta Mobile Paisagem (44px, sem dock inferior) */}
      <header
        className={`broadcast-topbar topbar-premium ps5-hud safe-area-x safe-area-top z-30 shrink-0 ${
          isDesktopLayout
            ? 'relative h-14'
            : isShortLandscape
              ? 'sticky top-0 h-11'
              : 'sticky top-0 h-12'
        }`}
        data-match-day={matchToday && !state.seasonFinished ? 'true' : undefined}
        data-hud-state={hudVisualState}
        style={
          {
            '--hud-accent': hudAccent,
            '--hud-glow': hudGlow,
          } as React.CSSProperties
        }
      >
        <div aria-hidden="true" className="ps5-hud-scrim" />
        <div aria-hidden="true" className="ps5-hud-wash" style={{ background: hudWash }} />
        {isDesktopLayout ? (
          <div className="topbar-hud-content topbar-hud-content--desktop relative z-10 mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2 px-3 xl:px-4 2xl:grid 2xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            {/* Esquerda: Bloco de Identidade do Clube clicável (leva ao Gabinete) */}
            <div className="ps5-enter-1 flex min-w-0 shrink items-center 2xl:justify-self-start">
              <button
                type="button"
                onClick={() => handleSelectScreen('dashboard')}
                aria-label={`${userClub.name} — ${clubStandingLabel}. Voltar ao Gabinete`}
                title={`${userClub.name} · ${clubStandingLabel}`}
                className="topbar-club-identity focus-ring group flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-2.5 text-left transition-colors hover:bg-white/[0.06] active:scale-[0.98]"
              >
                <span className="ps5-club-crest">
                  <span
                    aria-hidden="true"
                    className="ps5-club-crest-glow"
                    style={{ backgroundColor: hudGlow }}
                  />
                  <ClubCrest
                    shortName={userClub.shortName}
                    colors={userClub.colors}
                    pattern={userClub.badgePattern}
                    shape={userClub.badgeShape}
                    tier={userClub.tier}
                    reputation={userClub.reputation}
                    size="sm"
                  />
                </span>
                <span className="min-w-0">
                  <span className="ps5-club-name block max-w-[120px] truncate text-[15px] font-bold uppercase leading-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] transition-colors group-hover:text-white lg:max-w-[160px] xl:max-w-[200px]">
                    {userClub.name}
                  </span>
                  <span className="block truncate text-[11px] font-medium leading-tight tabular-nums text-[#A6ACA7]">
                    {clubStandingLabel}
                  </span>
                </span>
              </button>
            </div>

            {/* Centro: Pílula Glass Central com os 7 pilares claros e rótulos sempre visíveis */}
            <nav
              ref={desktopNavRef}
              aria-label="Navegação principal do clube"
              className="topbar-nav topbar-nav--desktop ps5-enter-2 no-scrollbar relative flex h-10 min-w-0 max-w-full shrink items-center gap-0.5 overflow-x-auto rounded-full px-1.5 2xl:justify-self-center"
            >
              {desktopIndicator.ready && (
                <span
                  aria-hidden="true"
                  className="ps5-hud-indicator"
                  style={{
                    transform: `translate3d(${desktopIndicator.left}px, 0, 0)`,
                    width: `${desktopIndicator.width}px`,
                  }}
                />
              )}
              {NAV_PILLARS.map((item) => {
                const Icon = item.icon;
                const active = activePillar === item.id;
                const showPressBadge = item.id === 'press' && unreadCount > 0;
                const showClubBadge = item.id === 'club' && hasClubAlert;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      desktopTabRefs.current[item.id] = el;
                    }}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    aria-label={`${item.label} (Atalho ${item.shortcut})`}
                    title={`${item.label} (${item.shortcut})`}
                    onClick={() => handleSelectScreen(item.id, item.intent)}
                    className={`topbar-nav-tab focus-ring relative flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-[11px] transition-all duration-150 active:scale-[0.97] xl:px-2.5 xl:text-xs ${
                      active
                        ? 'font-bold text-white scale-[1.03]'
                        : 'font-medium text-[#A6ACA7] hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 transition-opacity duration-200 xl:h-4 xl:w-4 ${
                        active ? 'opacity-100' : 'opacity-70'
                      }`}
                      style={active ? { color: '#FFFFFF' } : undefined}
                      aria-hidden={true}
                    />
                    <span className="whitespace-nowrap tracking-wide">{item.label}</span>
                    {showPressBadge && (
                      <span
                        className="topbar-press-badge ps5-mono inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full bg-[#5AB4EC] px-1 text-[10px] font-bold leading-none text-[#04121E]"
                        aria-label={`${unreadCount} pendências`}
                      >
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                    {showClubBadge && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full ring-2 ring-[#191C1A]"
                        style={{
                          backgroundColor: clubAlertColor,
                          boxShadow: `0 0 8px ${clubAlertColor}`,
                        }}
                        aria-label="Alerta da diretoria"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Direita: Caixa + Delta Animado + Ações | separador | Data + CTA Único */}
            <div className="ps5-enter-3 flex shrink-0 items-center justify-end gap-1.5 xl:gap-2 2xl:justify-self-end">
              <OfflineIndicator />

              <div className="hidden 2xl:block">
                <PWAInstallButton compact />
              </div>

              {/* Pílula de Saldo + Delta Animado (Desktop) */}
              <div className="relative hidden shrink-0 items-center gap-1.5 lg:inline-flex">
                <div
                  className="glass-pill topbar-value-chip inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px]"
                  title="Saldo disponível em caixa"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: userClub.budget < 0 ? '#F87171' : '#22C55E' }}
                    aria-hidden="true"
                  />
                  <strong className="ps5-mono whitespace-nowrap font-semibold leading-none text-white">
                    {formatCurrencyShortBRL(userClub.budget)}
                  </strong>
                </div>
                {budgetDelta && budgetDeltaLabel && (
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
                )}
              </div>

              {/* Ícone Gravações (Salvar e Carregar) */}
              <button
                type="button"
                onClick={() => setSlotsOpen(true)}
                aria-label="Abrir gravações da carreira"
                title="Salvar e carregar carreira"
                className="glass-pill focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 transition-colors hover:border-white/25 hover:text-white active:scale-[0.97]"
              >
                <SaveSlotsIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
              </button>

              {/* Ícone discreto de Menu de Pausa */}
              <button
                type="button"
                aria-label="Abrir menu de pausa"
                title="Menu de pausa (Esc)"
                onClick={() => onTogglePause(true)}
                className="glass-pill focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 transition-colors hover:border-white/25 hover:text-white active:scale-[0.97]"
              >
                <SlidersControlIcon className="h-4 w-4" aria-hidden />
              </button>

              <span className="hud-divider" aria-hidden="true" />

              {/* Pílula compacta de Data Atual */}
              <div
                title={`Data atual: ${fullCareerDate}`}
                aria-live="polite"
                className={`glass-pill topbar-date-chip inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold tabular-nums transition-colors duration-200 xl:px-3 ${
                  datePulse
                    ? 'border-[#22C55E]/80 bg-[#22C55E]/20 text-emerald-100 shadow-[0_0_16px_rgba(34,197,94,0.42)]'
                    : 'text-white/95'
                }`}
              >
                <CalendarMatchIcon
                  className={`h-3.5 w-3.5 shrink-0 transition-colors duration-300 ${
                    datePulse ? 'text-[#22C55E]' : 'text-[#6CC4F5]'
                  }`}
                  aria-hidden
                />
                <span
                  key={`${state.seasonYear}-${state.currentDay}`}
                  className="ps5-day-tick whitespace-nowrap"
                >
                  {compactCareerDate}
                </span>
              </div>

              {/* Botão pílula principal: DIA DE JOGO › ou CONTINUAR › */}
              {matchToday && !state.seasonFinished ? (
                <button
                  type="button"
                  onClick={() => handleSelectScreen('matchday')}
                  className="topbar-cta topbar-cta--matchday focus-ring inline-flex h-9 items-center gap-1 rounded-full bg-[#22C55E] px-3.5 text-xs font-bold uppercase tracking-wider text-[#04120B] shadow-[0_0_20px_rgba(34,197,94,0.42),inset_0_1px_0_rgba(255,255,255,0.35)] transition-all duration-150 hover:brightness-110 active:scale-[0.97] whitespace-nowrap xl:px-4"
                >
                  <MatchWhistleIcon className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>DIA DE JOGO</span>
                  <ChevronRightIcon className="h-4 w-4 -mr-1" aria-hidden />
                </button>
              ) : !state.seasonFinished ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isAdvancing}
                    onClick={onAdvanceDay}
                    className="glass-pill focus-ring hidden h-9 items-center rounded-full px-2.5 text-[11px] font-semibold tabular-nums text-[#C6D4E5] transition-colors duration-150 hover:border-white/25 hover:text-white active:scale-[0.97] disabled:cursor-wait disabled:opacity-55 2xl:inline-flex whitespace-nowrap"
                    title="Avançar exatamente 1 dia"
                  >
                    +1d
                  </button>
                <button
                  type="button"
                  disabled={isAdvancing}
                  onClick={onAdvanceToMatchday ?? onAdvanceDay}
                  className="topbar-cta topbar-cta--advance btn-action focus-ring relative inline-flex h-9 items-center gap-1 overflow-hidden rounded-full px-3.5 text-xs font-bold uppercase tracking-wider shadow-[0_4px_18px_rgba(255,197,61,0.32)] transition-all duration-150 hover:scale-[1.03] active:scale-[0.97] disabled:cursor-wait disabled:opacity-80 whitespace-nowrap xl:px-4"
                >
                  {datePulse && (
                    <span
                      aria-hidden="true"
                      className="ps5-continue-pulse pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/70"
                    />
                  )}
                  <span>{isAdvancing ? 'AVANÇANDO' : 'CONTINUAR'}</span>
                  <ChevronRightIcon
                    className={`h-4 w-4 -mr-1 ${isAdvancing ? 'animate-pulse' : ''}`}
                    aria-hidden
                  />
                </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenSeasonEnd?.()}
                  className="topbar-cta topbar-cta--season-end focus-ring inline-flex h-9 items-center gap-1 rounded-full bg-[#22C55E] px-4 text-xs font-bold uppercase tracking-wider text-[#04120B] shadow-[0_0_20px_rgba(34,197,94,0.42),inset_0_1px_0_rgba(255,255,255,0.35)] transition-all duration-150 hover:brightness-110 active:scale-[0.97] whitespace-nowrap"
                >
                  <span>FECHAR {state.seasonYear}</span>
                  <ChevronRightIcon className="h-4 w-4 -mr-1" aria-hidden />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* MOBILE / MOBILE PAISAGEM: UMA ÚNICA BARRA COMPACTA NO TOPO (44px, sem dock inferior) */
          <div className="topbar-hud-content topbar-hud-content--mobile relative z-10 mx-auto flex h-full w-full max-w-[1600px] items-center gap-1.5 px-2">
            {/* Esquerda: Pausa + Mini Escudo do Clube + Saldo compacto */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="Abrir menu de pausa"
                title="Menu de pausa"
                onClick={() => onTogglePause(true)}
                className="glass-pill focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/85 active:scale-[0.97]"
              >
                <SlidersControlIcon className="h-3.5 w-3.5" aria-hidden />
              </button>

              <button
                type="button"
                onClick={() => handleSelectScreen('dashboard')}
                aria-label={`${userClub.name} — voltar ao Gabinete`}
                title={`${userClub.name} · ${clubStandingLabel}`}
                className="glass-pill focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-1 active:scale-[0.97]"
              >
                <ClubCrest
                  shortName={userClub.shortName}
                  colors={userClub.colors}
                  pattern={userClub.badgePattern}
                  shape={userClub.badgeShape}
                  tier={userClub.tier}
                  reputation={userClub.reputation}
                  size="xs"
                />
              </button>

              <div
                className="glass-pill topbar-value-chip inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] tabular-nums"
                title="Saldo disponível em caixa"
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: userClub.budget < 0 ? '#F87171' : '#22C55E' }}
                  aria-hidden="true"
                />
                <strong className="whitespace-nowrap font-bold text-white">
                  {formatCurrencyShortBRL(userClub.budget)}
                </strong>
              </div>

              {budgetDelta && budgetDeltaLabel && (
                <span
                  key={budgetDelta.key}
                  role="status"
                  aria-live="polite"
                  className={`prancheta-screen-enter pointer-events-none hidden h-6 shrink-0 items-center whitespace-nowrap rounded-[2px] border border-white/[0.08] border-l-[3px] px-1.5 text-[10px] font-bold leading-none tabular-nums min-[700px]:inline-flex ${
                    budgetDelta.amount > 0
                      ? 'border-l-emerald-400 bg-emerald-500/18 text-emerald-300'
                      : 'border-l-rose-400 bg-rose-500/18 text-rose-300'
                  }`}
                >
                  {budgetDeltaLabel}
                </span>
              )}
            </div>

            {/* Centro: 7 Pilares deslizáveis (rótulo no ativo, ícones limpos nos demais) */}
            <nav
              ref={mobileNavRef}
              aria-label="Navegação principal do clube"
              className="topbar-nav topbar-nav--mobile mobile-nav-strip ps5-enter-2 relative flex h-9 min-w-0 flex-1 items-center overflow-x-auto rounded-full px-1"
            >
              {mobileIndicator.ready && (
                <span
                  aria-hidden="true"
                  className="ps5-hud-indicator"
                  style={{
                    transform: `translate3d(${mobileIndicator.left}px, 0, 0)`,
                    width: `${mobileIndicator.width}px`,
                  }}
                />
              )}
              {NAV_PILLARS.map((item) => {
                const Icon = item.icon;
                const active = activePillar === item.id;
                const showPressBadge = item.id === 'press' && unreadCount > 0;
                const showClubBadge = item.id === 'club' && hasClubAlert;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      mobileTabRefs.current[item.id] = el;
                    }}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    aria-label={item.label}
                    title={item.label}
                    onClick={() => handleSelectScreen(item.id, item.intent)}
                    className={`topbar-nav-tab focus-ring relative inline-flex h-[30px] shrink-0 snap-start items-center justify-center whitespace-nowrap rounded-full text-[11px] transition-all active:scale-[0.97] ${
                      active
                        ? 'gap-1 px-2.5 font-bold text-white scale-[1.03]'
                        : 'w-8 px-0 font-semibold text-[#A6ACA7] hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 transition-opacity duration-200 ${
                        active ? 'opacity-100' : 'opacity-70'
                      }`}
                      style={active ? { color: '#FFFFFF' } : undefined}
                      aria-hidden={true}
                    />
                    {active && <span>{item.shortLabel}</span>}
                    {showPressBadge && (
                      <span
                        className={`topbar-press-badge h-1.5 w-1.5 shrink-0 rounded-full bg-[#5AB4EC] ${
                          active ? '' : 'absolute right-1 top-1 ring-1 ring-[#191C1A]'
                        }`}
                        aria-label={`${unreadCount} pendências`}
                      />
                    )}
                    {showClubBadge && (
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          active ? '' : 'absolute right-1 top-1 ring-1 ring-[#191C1A]'
                        }`}
                        style={{ backgroundColor: clubAlertColor }}
                        aria-label="Alerta da diretoria"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            <span className="hud-divider hidden min-[560px]:block" aria-hidden="true" />

            {/* Direita: Data curta + JOGO / CONTINUAR sempre firme no polegar direito */}
            <div className="flex shrink-0 items-center gap-1">
              <div
                title={`Data atual: ${fullCareerDate}`}
                aria-live="polite"
                className={`glass-pill topbar-date-chip hidden h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[10px] font-semibold tabular-nums min-[560px]:inline-flex ${
                  datePulse
                    ? 'border-[#22C55E]/80 bg-[#22C55E]/20 text-emerald-100'
                    : 'text-white/90'
                }`}
              >
                <span className="whitespace-nowrap">{compactCareerDate}</span>
              </div>

              {matchToday && !state.seasonFinished ? (
                <button
                  type="button"
                  onClick={() => handleSelectScreen('matchday')}
                  className="topbar-cta topbar-cta--matchday focus-ring inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#22C55E] px-3 text-[11px] font-bold uppercase tracking-wider text-[#04120B] shadow-[0_0_16px_rgba(34,197,94,0.45),inset_0_1px_0_rgba(255,255,255,0.3)] active:scale-[0.97]"
                >
                  <MatchWhistleIcon className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>JOGO</span>
                  <ChevronRightIcon className="h-3.5 w-3.5 -mr-0.5" aria-hidden />
                </button>
              ) : !state.seasonFinished ? (
                <button
                  type="button"
                  disabled={isAdvancing}
                  onClick={onAdvanceToMatchday ?? onAdvanceDay}
                  className="topbar-cta topbar-cta--advance btn-action focus-ring inline-flex h-9 shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-3 text-[11px] font-bold uppercase tracking-wider shadow-[0_4px_14px_rgba(255,197,61,0.32)] active:scale-[0.97] disabled:cursor-wait disabled:opacity-80"
                >
                  <span>{isAdvancing ? 'AVANÇANDO' : 'CONTINUAR'}</span>
                  <ChevronRightIcon
                    className={`h-3.5 w-3.5 -mr-0.5 ${isAdvancing ? 'animate-pulse' : ''}`}
                    aria-hidden
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenSeasonEnd?.()}
                  className="topbar-cta topbar-cta--season-end focus-ring inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#22C55E] px-3 text-[11px] font-bold uppercase tracking-wider text-[#04120B] shadow-[0_0_16px_rgba(34,197,94,0.45),inset_0_1px_0_rgba(255,255,255,0.3)] active:scale-[0.97]"
                >
                  <span>FECHAR {state.seasonYear}</span>
                  <ChevronRightIcon className="h-3.5 w-3.5 -mr-0.5" aria-hidden />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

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
          className={`prancheta-screen-enter fixed z-30 overflow-hidden rounded-[11px] border border-white/12 bg-[#151816]/92 shadow-[0_12px_32px_rgba(0,0,0,0.52)] backdrop-blur-md ${
            isShortLandscape
              ? 'right-2 top-12 max-w-[260px]'
              : 'right-4 top-16 max-w-[330px]'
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
                {GAME_TITLE} — Pausa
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

                <label className="block space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span>Volume de campo (apito e torcida)</span>
                    <span className="font-bold tabular-nums text-[#6CC4F5]">
                      {settings.sfxVolume ?? 80}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.sfxVolume ?? 80}
                    onChange={(e) => {
                      const nextVol = Number(e.target.value);
                      onUpdateSettings({
                        ...settings,
                        sfxVolume: nextVol,
                        crowdVolume: nextVol,
                      });
                    }}
                    className="w-full accent-[#2EA043]"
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
