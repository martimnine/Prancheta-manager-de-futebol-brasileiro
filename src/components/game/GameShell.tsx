import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  FolderSync,
  HardDrive,
  Monitor,
  MoreHorizontal,
  Save,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { GAME_TITLE } from '../../game/constants';
import {
  formatCurrencyShortBRL,
  getUserClub,
  isMatchDay,
} from '../../game/simulationLoop';
import { formatCareerDate } from '../../game/worldGenerator';
import type {
  AiDifficulty,
  GameSettings,
  GameState,
  LayoutMode,
  ScreenId,
  TextScale,
  ThemeMode,
} from '../../game/types';
import { OfflineIndicator } from './OfflineIndicator';
import {
  AwardsLaurelIcon,
  ClubOfficeIcon,
  DashboardPitchIcon,
  MatchWhistleIcon,
  NationalCrestIcon,
  SquadJerseyIcon,
  StandingsTableIcon,
  TacticsBoardIcon,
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
  onSelectScreen: (screen: ScreenId) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday?: () => void;
  onTogglePause: (paused: boolean) => void;
  onSaveNow: () => void;
  onLoadSaveState: (loaded: GameState) => void;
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
}

const ALL_NAV_ITEMS: NavItemDef[] = [
  { id: 'dashboard', shortcut: '1', label: 'Painel', shortLabel: 'Painel', icon: DashboardPitchIcon },
  { id: 'squad', shortcut: '2', label: 'Elenco', shortLabel: 'Elenco', icon: SquadJerseyIcon },
  { id: 'tactics', shortcut: '3', label: 'Tática', shortLabel: 'Tática', icon: TacticsBoardIcon },
  { id: 'matchday', shortcut: '4', label: 'Partida', shortLabel: 'Partida', icon: MatchWhistleIcon },
  { id: 'standings', shortcut: '5', label: 'Tabela', shortLabel: 'Tabela', icon: StandingsTableIcon },
  { id: 'awards', shortcut: '6', label: 'Prêmios', shortLabel: 'Prêmios', icon: AwardsLaurelIcon },
  { id: 'club_ops', shortcut: '7', label: 'Mercado', shortLabel: 'Mercado', icon: ClubOfficeIcon },
  { id: 'leagues', shortcut: '8', label: 'Competições', shortLabel: 'Competições', icon: WorldLeagueIcon },
  { id: 'national_team', shortcut: '9', label: 'Seleção', shortLabel: 'Seleção', icon: NationalCrestIcon },
];

const MOBILE_PRIMARY_IDS: ScreenId[] = ['dashboard', 'squad', 'tactics', 'matchday'];
const MOBILE_PRIMARY_NAV_ITEMS: NavItemDef[] = ALL_NAV_ITEMS.filter((item) =>
  MOBILE_PRIMARY_IDS.includes(item.id)
);
const MOBILE_SECONDARY_NAV_ITEMS: NavItemDef[] = ALL_NAV_ITEMS.filter(
  (item) => !MOBILE_PRIMARY_IDS.includes(item.id)
);

const SHORTCUT_TO_SCREEN: Record<string, ScreenId> = Object.fromEntries(
  ALL_NAV_ITEMS.map((item) => [item.shortcut, item.id])
);

function detectAutoLayout(): 'desktop' | 'mobile' {
  if (typeof window === 'undefined') return 'desktop';
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const shortLandscape =
    window.innerWidth > window.innerHeight && window.innerHeight <= 540;
  if (window.innerWidth < 1024 || (coarsePointer && shortLandscape)) {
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
  onSelectScreen,
  onAdvanceDay,
  onAdvanceToMatchday,
  onTogglePause,
  onSaveNow,
  onLoadSaveState,
  onOpenSeasonEnd,
  onOpenAssetLibrary,
  onOpenDiagnostics,
  onExportCurrentSave,
  onUpdateSettings,
  onExitToTitle,
  children,
}: GameShellProps) {
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [optimisticTab, setOptimisticTab] = useState<ScreenId>(activeScreen);
  const [detectedLayout, setDetectedLayout] = useState<'desktop' | 'mobile'>(() =>
    detectAutoLayout()
  );
  const [datePulse, setDatePulse] = useState(false);
  const prevDayKeyRef = useRef(`${state.seasonYear}-${state.currentDay}`);

  useEffect(() => {
    setOptimisticTab(activeScreen);
  }, [activeScreen]);

  const handleSelectScreen = useCallback(
    (nextScreen: ScreenId) => {
      setMoreMenuOpen(false);
      setOptimisticTab(nextScreen);
      onSelectScreen(nextScreen);
    },
    [onSelectScreen]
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

  const fullCareerDate = formatCareerDate(state.currentDay, state.seasonYear);
  const compactCareerDate = fullCareerDate.split(' ').slice(0, 2).join(' ');
  const isAdvancing = Boolean(advancingInfo);

  useEffect(() => {
    const updateLayout = () => setDetectedLayout(detectAutoLayout());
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

  const userClub = getUserClub(state);
  const clubAccent = userClub.colors.primary || 'var(--color-accent)';
  const matchToday = isMatchDay(state);
  const unreadCount =
    state.news.filter((n) => !n.read).length +
    (state.pendingPress ? 1 : 0) +
    (state.pendingScene ? 1 : 0) +
    (state.conversations ?? []).filter((c) => !c.resolved).length;

  const backdropScene: BackdropScene =
    activeScreen === 'club_ops' || activeScreen === 'tactics'
      ? 'ct'
      : activeScreen === 'squad' || activeScreen === 'leagues'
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
        if (moreMenuOpen) setMoreMenuOpen(false);
        else if (slotsOpen) setSlotsOpen(false);
        else onTogglePause(!paused);
        return;
      }

      if (!paused && !slotsOpen && !moreMenuOpen && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const targetScreen = SHORTCUT_TO_SCREEN[e.key];
        if (targetScreen) {
          e.preventDefault();
          handleSelectScreen(targetScreen);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, slotsOpen, moreMenuOpen, onTogglePause, handleSelectScreen]);

  return (
    <div
      data-layout={effectiveLayout}
      className={`relative flex flex-col ${
        isDesktopLayout
          ? 'h-screen overflow-hidden lg:h-screen lg:overflow-hidden'
          : 'h-[100dvh] overflow-hidden'
      }`}
      style={{ color: 'var(--color-text-primary)' }}
    >
      <StadiumBackdrop intensity="ambient" scene={backdropScene} />

      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-slate-950"
      >
        Pular para o conteúdo
      </a>

      {/* Barra Superior Flutuante Horizontal estilo Empire Eleven 2026 (h-14) — ZERO Sidebar fixa */}
      <header
        className={`broadcast-topbar safe-area-x safe-area-top z-30 shrink-0 ${
          isDesktopLayout ? 'relative h-14' : 'sticky top-0 min-h-14'
        }`}
        style={{
          borderTop: `2px solid ${clubAccent}`,
          boxShadow: `0 6px 24px rgba(0, 0, 0, 0.35), inset 0 1px 0 ${clubAccent}33`,
        }}
      >
        <div
          className={`mx-auto flex h-full max-w-[1600px] items-center justify-between gap-1.5 px-2 sm:gap-2 sm:px-4 ${
            isDesktopLayout ? '' : 'min-h-14'
          }`}
        >
          {/* Esquerda em Mobile: Saldo compacto visível sem desperdiçar espaço */}
          <div className={`flex min-w-0 items-center gap-1.5 ${isDesktopLayout ? 'lg:flex-1' : ''}`}>
            <div
              className={`glass-pill inline-flex h-11 max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] tabular-nums ${
                isDesktopLayout ? 'lg:hidden' : ''
              }`}
              title="Saldo disponível em caixa"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
              <strong className="whitespace-nowrap font-semibold text-white">
                {formatCurrencyShortBRL(userClub.budget)}
              </strong>
            </div>
          </div>

          {/* Centro: Pílula Glass Central (rounded-full) com os 9 ícones esportivos autorais */}
          <nav
            aria-label="Navegação principal do clube"
            className={`glass-pill h-10 max-w-full items-center gap-0.5 overflow-x-auto rounded-full px-1.5 ${
              isDesktopLayout ? 'flex' : 'hidden'
            }`}
          >
            {ALL_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = optimisticTab === item.id;
              const hasUnread = item.id === 'club_ops' && unreadCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  aria-label={`${item.label} (Atalho ${item.shortcut})`}
                  title={`${item.label} (${item.shortcut})`}
                  onClick={() => handleSelectScreen(item.id)}
                  className={`focus-ring relative flex h-8 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${
                    active
                      ? 'gap-1.5 px-3 text-xs font-bold text-white'
                      : 'w-8 text-white/65 hover:bg-white/10 hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: `${clubAccent}2E`,
                          border: `1px solid ${clubAccent}88`,
                          boxShadow: `0 0 12px ${clubAccent}28`,
                        }
                      : undefined
                  }
                >
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={active ? { color: clubAccent } : undefined}
                    aria-hidden={true}
                  />
                  {active && <span className="whitespace-nowrap tracking-wide">{item.label}</span>}
                  {hasUnread && (
                    <span
                      className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#6CC4F5] ring-2 ring-[#0A1424]"
                      aria-label={`${unreadCount} pendências`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Direita: Saldo + Slots + Menu de Pausa + Data + CONTINUAR / PARTIDA */}
          <div className="flex flex-1 shrink-0 items-center justify-end gap-1 sm:gap-2">
            <OfflineIndicator />

            <div className="hidden 2xl:block">
              <PWAInstallButton compact />
            </div>

            {/* Pílula de Saldo (Desktop) */}
            <div
              className="glass-pill hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px] tabular-nums lg:inline-flex"
              title="Saldo disponível em caixa"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
              <strong className="whitespace-nowrap font-semibold leading-none text-white">
                {formatCurrencyShortBRL(userClub.budget)}
              </strong>
            </div>

            {/* Ícone Slots (Salvar/Carregar) — no celular fica no menu de pausa */}
            {isDesktopLayout && (
            <button
              type="button"
              onClick={() => setSlotsOpen(true)}
              aria-label="Gerenciar slots de save"
              title="Salvar / Carregar (Slots)"
              className="glass-pill focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/80 transition-colors hover:border-white/25 hover:text-white sm:h-9 sm:w-9"
            >
              <HardDrive className="h-3.5 w-3.5 text-[#6CC4F5] sm:h-4 sm:w-4" aria-hidden="true" />
            </button>
            )}

            {/* Ícone discreto de Menu de Pausa */}
            <button
              type="button"
              aria-label="Abrir menu de pausa"
              title="Menu / Pausa (Esc)"
              onClick={() => onTogglePause(true)}
              className={`glass-pill focus-ring inline-flex shrink-0 items-center justify-center rounded-full text-white/80 transition-colors hover:border-white/25 hover:text-white ${
                isDesktopLayout ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-11 w-11'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </button>

            {/* Pílula compacta de Data Atual (pisca/destaca brevemente quando o dia avança) */}
            <div
              title={`Data atual: ${fullCareerDate}`}
              aria-live="polite"
              className={`glass-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2 text-[10px] font-semibold tabular-nums transition-colors duration-200 sm:gap-1.5 sm:px-3 sm:text-[11px] ${
                isDesktopLayout ? 'h-8 sm:h-9' : 'h-11'
              } ${
                datePulse
                  ? 'border-emerald-400/80 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.45)]'
                  : 'text-white/90'
              }`}
            >
              <Calendar
                className={`shrink-0 transition-colors duration-300 ${
                  isDesktopLayout ? 'h-3 w-3 sm:h-3.5 sm:w-3.5' : 'hidden h-3.5 w-3.5 min-[420px]:block'
                } ${datePulse ? 'text-emerald-300' : 'text-[#6CC4F5]'}`}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">{compactCareerDate}</span>
            </div>

            {/* Botão pílula principal: PARTIDA › (verde esmeralda em dia de jogo) ou CONTINUAR › */}
            {matchToday && !state.seasonFinished ? (
              <button
                type="button"
                onClick={() => handleSelectScreen('matchday')}
                className={`focus-ring inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_0_18px_rgba(16,185,129,0.42)] transition-colors duration-150 hover:bg-emerald-500 whitespace-nowrap sm:px-4 sm:text-xs ${
                  isDesktopLayout ? 'h-8 sm:h-9' : 'h-11'
                }`}
              >
                <MatchWhistleIcon className="h-3.5 w-3.5" aria-hidden={true} />
                <span>PARTIDA</span>
                <ChevronRight className="h-3.5 w-3.5 -mr-0.5 sm:h-4 sm:w-4 sm:-mr-1" aria-hidden="true" />
              </button>
            ) : !state.seasonFinished ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isAdvancing}
                  onClick={onAdvanceDay}
                  className="glass-pill focus-ring hidden h-9 items-center rounded-full px-2.5 text-[11px] font-semibold tabular-nums text-white/80 transition-colors duration-150 hover:border-white/25 hover:text-white disabled:cursor-wait disabled:opacity-55 xl:inline-flex whitespace-nowrap"
                  title="Avançar exatamente 1 dia"
                >
                  +1d
                </button>
                <button
                  type="button"
                  disabled={isAdvancing}
                  onClick={onAdvanceToMatchday ?? onAdvanceDay}
                  className={`btn-action focus-ring inline-flex items-center gap-0.5 rounded-full px-2.5 text-[11px] font-bold uppercase tracking-wider shadow-[0_4px_16px_rgba(255,197,61,0.28)] transition-colors duration-150 disabled:cursor-wait disabled:opacity-80 whitespace-nowrap sm:gap-1 sm:px-4 sm:text-xs ${
                    isDesktopLayout ? 'h-8 sm:h-9' : 'h-11'
                  }`}
                >
                  <span>{isAdvancing ? 'AVANÇANDO' : 'CONTINUAR'}</span>
                  <ChevronRight
                    className={`h-3.5 w-3.5 -mr-0.5 sm:h-4 sm:w-4 sm:-mr-1 ${isAdvancing ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenSeasonEnd?.()}
                className={`focus-ring inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_0_18px_rgba(16,185,129,0.42)] transition-colors duration-150 hover:bg-emerald-500 whitespace-nowrap sm:px-4 sm:text-xs ${
                  isDesktopLayout ? 'h-8 sm:h-9' : 'h-11'
                }`}
              >
                <span>FECHAR {state.seasonYear}</span>
                <ChevronRight className="h-3.5 w-3.5 -mr-0.5 sm:h-4 sm:w-4 sm:-mr-1" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Faixa/Overlay Cinematográfica de Avanço de Calendário (estilo Champman 16 / FM) */}
      {advancingInfo && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-[64px] z-40 w-[min(92vw,420px)] -translate-x-1/2 overflow-hidden rounded-xl border border-emerald-400/40 bg-[#081322]/98 shadow-[0_14px_38px_rgba(0,0,0,0.58),0_0_24px_rgba(16,185,129,0.22)]"
        >
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <span className="truncate text-xs font-semibold tracking-wide text-white/95">
                {advancingInfo.label}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-300">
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
          className="pointer-events-none fixed left-1/2 top-[64px] z-40 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-400/35 bg-[#081322]/96 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 shadow-[0_10px_28px_rgba(0,0,0,0.48),0_0_16px_rgba(16,185,129,0.18)]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
          <span className="truncate">{saveStatus}</span>
        </div>
      )}

      {/* Área Principal 100% largura (ZERO Sidebar fixa) */}
      <div
        className={`relative mx-auto flex w-full max-w-[1600px] flex-1 ${
          isDesktopLayout ? 'min-h-0 overflow-hidden' : 'min-h-0 overflow-hidden'
        }`}
      >
        <div className={`flex min-w-0 flex-1 flex-col ${isDesktopLayout ? 'min-h-0 overflow-hidden' : 'min-h-0 overflow-hidden'}`}>
          <main
            id="conteudo-principal"
            className={
              isDesktopLayout
                ? 'game-scrollbar safe-area-x min-h-0 min-w-0 flex-1 overflow-y-auto p-4 lg:overflow-y-auto lg:px-6 lg:py-5 lg:pb-8'
                : 'game-shell-main game-scrollbar landscape-compact-main safe-area-x min-h-0 min-w-0 flex-1 overflow-y-auto pt-3.5 [--safe-pad-x:0.875rem] sm:pt-4 sm:[--safe-pad-x:1rem]'
            }
          >
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Nav: 4 destinos principais + Mais (retrato e paisagem) */}
      {!isDesktopLayout && (
      <nav
        aria-label="Navegação rápida"
        className="one-hand-dock landscape-compact-nav safe-area-bottom safe-area-x fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t"
        style={{
          backgroundColor: 'rgba(10, 20, 36, 0.98)',
          borderColor: 'var(--color-border-strong)',
        }}
      >
        {MOBILE_PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = optimisticTab === item.id;
          const showMatchDot = item.id === 'matchday' && matchToday && !state.seasonFinished;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => handleSelectScreen(item.id)}
              className="focus-ring relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-semibold transition-colors duration-150"
              style={{
                color: active ? '#FFFFFF' : 'var(--color-text-secondary)',
                borderTop: active ? `2px solid ${clubAccent}` : '2px solid transparent',
              }}
            >
              <Icon
                className="h-5 w-5 shrink-0"
                style={active ? { color: clubAccent } : undefined}
                aria-hidden={true}
              />
              <span className="max-w-full truncate">{item.shortLabel}</span>
              {showMatchDot && (
                <span
                  className="absolute right-3 top-1.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0A1424]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}

        {(() => {
          const secondaryActive = MOBILE_SECONDARY_NAV_ITEMS.some((i) => i.id === optimisticTab);
          const activeSecondary = MOBILE_SECONDARY_NAV_ITEMS.find((i) => i.id === optimisticTab);
          const isHighlighted = moreMenuOpen || secondaryActive;
          return (
            <button
              type="button"
              aria-expanded={moreMenuOpen}
              aria-controls="mobile-more-sheet"
              aria-label="Mais seções do clube"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              className="focus-ring relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-semibold transition-colors duration-150"
              style={{
                color: isHighlighted ? '#FFFFFF' : 'var(--color-text-secondary)',
                borderTop: isHighlighted ? `2px solid ${clubAccent}` : '2px solid transparent',
              }}
            >
              <MoreHorizontal
                className="h-5 w-5 shrink-0"
                style={isHighlighted ? { color: clubAccent } : undefined}
                aria-hidden={true}
              />
              <span className="max-w-full truncate">
                {activeSecondary ? activeSecondary.shortLabel : 'Mais'}
              </span>
              {unreadCount > 0 && (
                <span
                  className="absolute right-3 top-1.5 h-2 w-2 rounded-full bg-[#6CC4F5] ring-2 ring-[#0A1424]"
                  aria-label={`${unreadCount} pendências`}
                />
              )}
            </button>
          );
        })()}
      </nav>
      )}

      {/* Bottom Sheet do Menu "Mais" em Mobile */}
      {moreMenuOpen && !isDesktopLayout && (
        <div
          id="mobile-more-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Outras seções e atalhos"
          className="fixed inset-0 z-40 flex items-end bg-black/70"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            className="game-scrollbar safe-area-bottom max-h-[min(82dvh,640px)] w-full overflow-y-auto rounded-t-2xl border-t border-white/15 bg-[#0B1628]/98 p-4 [--safe-pad-bottom:1.5rem] shadow-[0_-12px_40px_rgba(0,0,0,0.65)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="min-w-0">
                <div className="truncate font-display text-base font-bold uppercase tracking-wide text-white">
                  {userClub.name}
                </div>
                <div className="text-[11px] tabular-nums text-white/60">
                  Caixa: {formatCurrencyShortBRL(userClub.budget)} · {compactCareerDate}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {!matchToday && !state.seasonFinished && (
                  <button
                    type="button"
                    disabled={isAdvancing}
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onAdvanceDay();
                    }}
                    className="glass-pill focus-ring inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-bold tabular-nums text-[#6CC4F5] disabled:opacity-55"
                  >
                    +1 dia
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Fechar menu mais"
                  onClick={() => setMoreMenuOpen(false)}
                  className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-white/80 hover:bg-white/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MOBILE_SECONDARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = optimisticTab === item.id;
                const hasUnread = item.id === 'club_ops' && unreadCount > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectScreen(item.id)}
                    className={`focus-ring relative flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                      active
                        ? 'border-white/25 bg-white/12 text-white'
                        : 'border-white/[0.08] bg-white/[0.03] text-white/85 hover:bg-white/[0.07]'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: `${clubAccent}99`,
                            backgroundColor: `${clubAccent}24`,
                          }
                        : undefined
                    }
                  >
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={active ? { color: clubAccent } : { color: '#6CC4F5' }}
                      aria-hidden={true}
                    />
                    <span className="truncate">{item.label}</span>
                    {hasUnread && (
                      <span className="ml-auto rounded-full bg-[#6CC4F5] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#060D1A]">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {paused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 sm:items-center sm:p-4"
        >
          <div className="stadium-panel game-scrollbar max-h-[92dvh] w-full max-w-md overflow-y-auto p-5" style={{ boxShadow: 'var(--shadow-float)' }}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="pause-modal-title" className="font-display text-lg font-bold uppercase">
                {GAME_TITLE} — Pausa
              </h2>
              <button
                type="button"
                aria-label="Fechar menu de pausa"
                onClick={() => onTogglePause(false)}
                className="focus-ring flex h-11 w-11 items-center justify-center rounded hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="game-scrollbar mt-4 max-h-[75vh] space-y-2.5 overflow-y-auto pr-1 text-xs">
              <button
                type="button"
                onClick={() => onTogglePause(false)}
                className="btn-confirm focus-ring touch-target w-full rounded-[6px] px-4 py-2.5 font-bold"
              >
                Retomar Carreira
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSaveNow();
                    onTogglePause(false);
                  }}
                  className="stadium-panel-alt focus-ring touch-target flex items-center justify-center gap-1 px-2 py-2 font-semibold hover:brightness-110"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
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
                  <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Slots (4)</span>
                </button>

                <button
                  type="button"
                  onClick={onExportCurrentSave}
                  className="stadium-panel-alt focus-ring touch-target flex items-center justify-center gap-1 px-2 py-2 font-semibold hover:brightness-110"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>JSON</span>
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
                      <FolderSync className="h-3.5 w-3.5" style={{ color: '#6CC4F5' }} aria-hidden="true" />
                      <span>Drive</span>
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
                      <Activity className="h-3.5 w-3.5" style={{ color: '#4ADE80' }} aria-hidden="true" />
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
                        ? `Auto · ${detectedLayout === 'desktop' ? 'PC' : 'Mobile'}`
                        : layoutMode === 'desktop'
                          ? 'Desktop (PC)'
                          : 'Mobile'}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Seletor de modo de tela"
                    className="grid grid-cols-3 gap-1"
                  >
                    {(
                      [
                        { id: 'auto', label: 'Auto', icon: Sparkles },
                        { id: 'desktop', label: 'PC', icon: Monitor },
                        { id: 'mobile', label: 'Celular', icon: Smartphone },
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
                          <OptIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-2">
                  <span>Tema</span>
                  <select
                    value={settings.theme}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, theme: e.target.value as ThemeMode })
                    }
                    className="stadium-panel min-h-[44px] px-2.5 py-1 text-xs sm:min-h-0"
                  >
                    <option value="stadium">Estádio</option>
                    <option value="light">Claro</option>
                    <option value="dark">Escuro</option>
                    <option value="system">Sistema</option>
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
                  <span>IA adversária</span>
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

                <label className="flex items-center justify-between">
                  <span>Modo uma mão</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.oneHandMode)}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, oneHandMode: e.target.checked })
                    }
                    className="h-5 w-5 accent-[#157A3A]"
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span>Modo economia (bateria/leve)</span>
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
                  <span>Cenas contextuais</span>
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
        onSavedSlot={(saved) => onLoadSaveState(saved)}
      />
    </div>
  );
}
