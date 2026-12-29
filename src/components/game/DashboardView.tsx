import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Bookmark,
  CheckCircle2,
  Circle,
  Heart,
  Mail,
  Maximize2,
  MessageCircle,
  Repeat2,
  Send,
  Tv,
  X,
} from 'lucide-react';
import { buildOppositionScoutReport } from '../../game/cm16Systems';
import {
  computeDashboardHighlights,
  computeOnboardingChecklist,
  computePendingDecisions,
  type PendingDecisionItem,
  type ScreenNavigationIntent,
} from '../../game/careerGuidance';
import { isFirstMatchTutorialActive } from '../../game/firstMatchTutorial';
import { buildDecisionCenterRows, type DecisionCenterRow } from '../../game/decisionCenter';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { computeStandings } from '../../game/matchEngine';
import { listRecentUserMatches } from '../../game/recentMatchHistory';
import {
  formatCurrencyShortBRL,
  getNextUserFixture,
  getUserClub,
  isMatchDay,
} from '../../game/simulationLoop';
import { buildCoachSocialHandle, socialQuickReplies } from '../../game/socialNetwork';
import { resolvePlayer3DAppearance } from '../../game/playerAppearance';
import type {
  GameState,
  NewsItem,
  OnboardingProgressState,
  PlayerConversation,
  ScreenId,
  SocialPost,
} from '../../game/types';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import { SeasonCalendarPanel } from './SeasonCalendarPanel';
import { PortraitAvatar, type PortraitAppearance } from './PortraitAvatar';
import { RecentMatchesStrip } from './RecentMatchesStrip';
import {
  AdvancePlayIcon,
  ClubOfficeIcon,
  DashboardPitchIcon,
  MatchWhistleIcon,
  MedicalCrossIcon,
  PressMicIcon,
  SquadJerseyIcon,
  StandingsTableIcon,
  TacticsBoardIcon,
  TransferArrowsIcon,
} from './PranchetaIcons';

interface DashboardViewProps {
  state: GameState;
  onNavigate: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday?: () => void;
  onAdvanceToNextEvent?: () => void;
  onDismissOnboarding?: () => void;
  onOnboardingEvent?: (patch: Partial<OnboardingProgressState>) => void;
  onResolveScene?: (choiceId: string) => void;
  onSkipScene?: () => void;
  onOpenImmersiveScene?: () => void;
  onOpenImmersivePress?: () => void;
  onOpenImmersiveConversation?: (conversation: PlayerConversation) => void;
  onOpenSeasonEnd?: () => void;
  onInteractSocialPost?: (
    postId: string,
    action: 'like' | 'save' | 'repost' | 'reply',
    replyText?: string,
  ) => void;
}

const CARD_SURFACE =
  'stadium-panel flex h-full flex-col overflow-hidden rounded-[14px] border border-white/[0.08] transition-colors duration-200 hover:border-white/20';

const CARD_HEADER =
  'flex items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2 sm:px-4 sm:py-3';

const CARD_TITLE =
  'flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8FA4BE] sm:gap-2 sm:text-[11px] sm:tracking-[0.14em]';

const INNER_CELL =
  'rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-2.5 py-1.5 sm:px-3 sm:py-2';

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

function toPortraitHairStyle(hairStyle: string): PortraitAppearance['hairStyle'] {
  if (hairStyle === 'moicano' || hairStyle === 'topete') return 'moicano';
  if (hairStyle === 'preso' || hairStyle === 'trancas' || hairStyle === 'longo_faixa') return 'preso';
  if (hairStyle === 'calvo') return 'calvo';
  if (hairStyle === 'ondulado' || hairStyle === 'afro' || hairStyle === 'dreads' || hairStyle === 'mullet') {
    return 'ondulado';
  }
  return 'curto';
}

function toPortraitBeardStyle(beardStyle: string): PortraitAppearance['beardStyle'] {
  if (beardStyle === 'cheia') return 'cheia';
  if (beardStyle === 'cavanhaque') return 'cavanhaque';
  if (beardStyle === 'curta' || beardStyle === 'por_fazer') return 'curta';
  return 'nenhuma';
}

function playerPortraitAppearance(player: {
  id: string;
  name: string;
  nationality?: string;
  age?: number;
  position?: string;
  heightCm?: number;
}): PortraitAppearance {
  const appearance = resolvePlayer3DAppearance({
    id: player.id,
    name: player.name,
    nationality: player.nationality,
    age: player.age,
    position: player.position,
    heightCm: player.heightCm,
  });
  return {
    skinTone: appearance.skinTone,
    faceShape: appearance.faceShape === 'afilado' ? 'afilado' : appearance.faceShape === 'quadrado' || appearance.faceShape === 'largo' ? 'quadrado' : 'oval',
    hairStyle: toPortraitHairStyle(String(appearance.hairStyle)),
    hairColor: appearance.hairColor,
    beardStyle: toPortraitBeardStyle(String(appearance.beardStyle)),
    eyeColor: appearance.eyeColor,
    outfit: 'camisa',
  };
}

function decisionPriorityColor(priority: DecisionCenterRow['priority']): string {
  if (priority === 'Alta') return 'text-[#F87171]';
  if (priority === 'Média') return 'text-[#FFC53D]';
  return 'text-[#6CC4F5]';
}

export function DashboardView({
  state,
  onNavigate,
  onAdvanceDay,
  onAdvanceToMatchday,
  onAdvanceToNextEvent,
  onDismissOnboarding,
  onResolveScene,
  onSkipScene,
  onOpenImmersiveScene,
  onOpenImmersivePress,
  onOpenImmersiveConversation,
  onOpenSeasonEnd,
  onInteractSocialPost,
}: DashboardViewProps) {
  const [selectedNewsId, setSelectedNewsId] = useState<string | null>(null);
  const [expandedNewsItem, setExpandedNewsItem] = useState<NewsItem | null>(null);
  const [feedTab, setFeedTab] = useState<'mensagens' | 'social'>('mensagens');
  const [socialFilter, setSocialFilter] = useState<'todos' | 'criticos' | 'salvos'>('todos');
  const [replyingPostId, setReplyingPostId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [onboardingTab, setOnboardingTab] = useState<'week_1' | 'transfer_window'>('week_1');

  const coachHandle = useMemo(
    () => buildCoachSocialHandle(state.coach.name),
    [state.coach.name],
  );

  const onboardingChecklist = useMemo(() => computeOnboardingChecklist(state), [state]);
  const pendingDecisions = useMemo(() => computePendingDecisions(state), [state]);
  const decisionTableRows = useMemo(() => buildDecisionCenterRows(state), [state]);

  const userClub = getUserClub(state);
  const nextFix = getNextUserFixture(state);
  const matchToday = isMatchDay(state);
  const standings = useMemo(
    () => computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions),
    [state.clubs, state.fixtures, state.leagueId, state.competitions]
  );
  const highlights = useMemo(
    () => computeDashboardHighlights(state, standings),
    [state, standings]
  );
  const rankIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const rank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = standings[rankIdx] ?? standings[0];
  const recentUserMatches = useMemo(() => listRecentUserMatches(state), [state]);
  const nextFixComp = nextFix
    ? state.competitions?.find((c) => c.id === nextFix.competitionId)
    : undefined;

  const homeClub = nextFix ? state.clubs.find((c) => c.id === nextFix.homeClubId) : null;
  const awayClub = nextFix ? state.clubs.find((c) => c.id === nextFix.awayClubId) : null;
  const oppClub = nextFix
    ? nextFix.homeClubId === userClub.id
      ? awayClub
      : homeClub
    : null;
  const oppScoutReport = useMemo(
    () => (oppClub ? buildOppositionScoutReport(userClub, oppClub, standings) : null),
    [oppClub, userClub, standings]
  );

  const inboxItems = state.news.slice(0, 4);
  const selectedInboxItem =
    inboxItems.find((n) => n.id === selectedNewsId) ?? inboxItems[0] ?? null;

  const avgOverall = Math.round(
    userClub.players.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, userClub.players.length)
  );
  const avgMorale = Math.round(
    userClub.players.reduce((sum, p) => sum + p.morale, 0) / Math.max(1, userClub.players.length)
  );
  const injuredPlayers = userClub.players.filter((p) => p.injuredDays > 0);
  const suspendedPlayers = userClub.players.filter((p) => p.suspensionMatches > 0);
  const expiringContracts = userClub.players.filter((p) => p.contractYears <= 1);
  const blockedStarters = userClub.startingIds.filter((id) => {
    const p = userClub.players.find((pl) => pl.id === id);
    return p ? p.injuredDays > 0 || p.suspensionMatches > 0 : false;
  });
  const weeklyWages = userClub.players.reduce((s, p) => s + p.weeklyWage, 0);
  const openConversations = (state.conversations ?? []).filter((c) => !c.resolved);
  const pendingScene = state.pendingScene;
  const mainObjective = state.objectives[0] ?? null;

  const facilities = userClub.facilities ?? {
    stadiumLevel: 2,
    ctLevel: 2,
    medicalLevel: 2,
    youthLevel: 2,
  };
  const staffCount = userClub.staff?.length ?? 0;

  // Partidas da rodada atual (ticker editorial)
  const roundTickerFixtures = useMemo(() => {
    const refFix =
      nextFix ??
      [...state.fixtures]
        .filter((f) => (f.competitionId ?? state.leagueId) === state.leagueId)
        .sort((a, b) => b.round - a.round)[0];
    if (!refFix) return [];
    const targetComp = refFix.competitionId ?? state.leagueId;
    return state.fixtures
      .filter(
        (f) =>
          f.id !== refFix.id &&
          f.round === refFix.round &&
          (f.competitionId ?? state.leagueId) === targetComp
      )
      .slice(0, 8);
  }, [nextFix, state.fixtures, state.leagueId]);

  const clubMap = useMemo(
    () => new Map(state.clubs.map((c) => [c.id, c])),
    [state.clubs]
  );

  const unreadCount = state.news.filter((n) => !n.read).length;
  const socialFeed: SocialPost[] = state.socialFeed ?? [];
  const visibleSocialPosts = socialFeed.filter((post) => {
    if (socialFilter === 'salvos') return Boolean(post.savedByUser);
    if (socialFilter === 'criticos') return post.sentiment === 'critico';
    return true;
  });

  const playedMatches = userRow?.played ?? 0;
  const winRatePct =
    playedMatches > 0 ? Math.round(((userRow?.points ?? 0) / (playedMatches * 3)) * 100) : null;
  const goalDiff = userRow?.goalDiff ?? 0;
  const zoneInfo = useMemo(() => {
    if (playedMatches === 0) {
      return { label: 'Pré-estreia', color: '#9EB2C9' };
    }
    const isTwenty = standings.length >= 18;
    if (isTwenty) {
      if (rank <= 4) return { label: 'Libertadores (G4)', color: '#10B981' };
      if (rank <= 6) return { label: 'Pré-Libertadores', color: '#6CC4F5' };
      if (rank <= 12) return { label: 'Sul-Americana', color: '#F59E0B' };
      if (rank >= 17) return { label: 'Rebaixamento (Z4)', color: '#EF4444' };
      return { label: 'Zona Neutra', color: '#CBD5E1' };
    }
    if (rank <= 4) return { label: 'Acesso (G4)', color: '#10B981' };
    if (rank >= Math.max(10, standings.length - 1)) {
      return { label: 'Zona de Risco', color: '#EF4444' };
    }
    return { label: 'Zona Neutra', color: '#CBD5E1' };
  }, [playedMatches, rank, standings.length]);

  const boardColor =
    state.boardConfidence >= 65
      ? '#10B981'
      : state.boardConfidence < 45
        ? '#EF4444'
        : '#F59E0B';
  const fanColor =
    state.supporterConfidence >= 65
      ? '#10B981'
      : state.supporterConfidence < 45
        ? '#EF4444'
        : '#F59E0B';

  const handleDecisionAction = (item: PendingDecisionItem) => {
    if (item.actionKind === 'open_season_end' && onOpenSeasonEnd) {
      onOpenSeasonEnd();
      return;
    }
    if (item.actionKind === 'open_scene' && onOpenImmersiveScene) {
      onOpenImmersiveScene();
      return;
    }
    if (item.actionKind === 'open_press' && onOpenImmersivePress) {
      onOpenImmersivePress();
      return;
    }
    if (item.actionKind === 'open_conversation' && onOpenImmersiveConversation) {
      const firstOpen = openConversations[0];
      if (firstOpen) {
        onOpenImmersiveConversation(firstOpen);
        return;
      }
    }
    onNavigate(item.targetScreen, item.navigationIntent);
  };

  const renderDecisionAction = (r: DecisionCenterRow) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        handleDecisionAction({
          id: r.id,
          priority:
            r.priority === 'Alta'
              ? 'urgent'
              : r.priority === 'Média'
                ? 'important'
                : 'info',
          category:
            r.category === 'financas'
              ? 'diretoria'
              : (r.category as PendingDecisionItem['category']),
          title: r.pendency,
          detail: r.detail,
          ctaLabel: r.actionLabel,
          targetScreen: r.targetScreen,
          actionKind: r.actionKind,
          navigationIntent: r.navigationIntent,
        });
      }}
      className="focus-ring min-h-[44px] rounded-md bg-[#2E7CF6] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#3B88FF] sm:min-h-[32px]"
    >
      {r.actionLabel}
    </button>
  );

  return (
    <div className="space-y-3 sm:space-y-4">
      <RecentMatchesStrip state={state} />

      {/* Primeiros Passos da Carreira (1ª Semana + 1ª Janela) */}
      {onboardingChecklist.visible && !onboardingDismissed && !isFirstMatchTutorialActive(state) && (
        <section
          aria-label="Primeiros Passos da Carreira"
          className="stadium-panel rounded-[14px] border border-white/[0.08] p-3 sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <h2 className="font-bold text-white">Primeiros Passos da Carreira</h2>
                <span className="text-[#8FA4BE]" aria-hidden="true">·</span>
                <span className="font-semibold tabular-nums text-[#10B981]">
                  {onboardingChecklist.completedCount}/{onboardingChecklist.totalCount} concluídos
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#9EB2C9]">
                Siga o ciclo completo da primeira semana e da primeira janela. O painel se oculta ao concluir tudo.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <div role="tablist" aria-label="Fases dos Primeiros Passos" className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/25 p-0.5">
                <button
                  type="button"
                  role="tab"
                  aria-selected={onboardingTab === 'week_1'}
                  onClick={() => setOnboardingTab('week_1')}
                  className={`focus-ring min-h-[44px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-0 ${
                    onboardingTab === 'week_1'
                      ? 'bg-[#2E7CF6] text-white'
                      : 'text-[#9EB2C9] hover:text-white'
                  }`}
                >
                  1ª Semana ({onboardingChecklist.week1Completed}/{onboardingChecklist.week1Total})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={onboardingTab === 'transfer_window'}
                  onClick={() => setOnboardingTab('transfer_window')}
                  className={`focus-ring min-h-[44px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-0 ${
                    onboardingTab === 'transfer_window'
                      ? 'bg-[#2E7CF6] text-white'
                      : 'text-[#9EB2C9] hover:text-white'
                  }`}
                >
                  1ª Janela ({onboardingChecklist.windowCompleted}/{onboardingChecklist.windowTotal})
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOnboardingDismissed(true);
                  onDismissOnboarding?.();
                }}
                aria-label="Ocultar checklist inicial"
                className="focus-ring inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8FA4BE] transition-colors hover:bg-white/[0.1] hover:text-white sm:min-h-[32px] sm:min-w-[32px]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {onboardingChecklist.steps
              .filter((step) => step.phase === onboardingTab)
              .map((step) => (
                <button
                  key={step.id}
                  type="button"
                  title={step.hint}
                  onClick={() => onNavigate(step.targetScreen, step.navigationIntent)}
                  className="focus-ring flex min-h-[44px] items-center justify-between gap-2.5 rounded-[10px] border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-left transition-colors hover:border-white/25 hover:bg-white/[0.05] sm:min-h-0"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {step.done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[#8FA4BE]" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className={`truncate text-xs font-semibold ${step.done ? 'text-[#9EB2C9] line-through' : 'text-white'}`}>
                        {step.label}
                      </div>
                      <div className="truncate text-[10px] text-[#8FA4BE]">
                        {step.done ? 'Concluído' : step.ctaLabel}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
          </div>
        </section>
      )}

      {/* Central de Decisões Unificada em Tabela Acionável (Prioridade 10) */}
      {decisionTableRows.length > 0 && (
        <section
          aria-label="Central de Decisões"
          className="stadium-panel rounded-[14px] border border-white/[0.08] p-3 sm:p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <h2 className="font-bold text-white">Central de Decisões</h2>
              <span className="text-[#8FA4BE]" aria-hidden="true">·</span>
              <span className="tabular-nums text-[#9EB2C9]">
                {decisionTableRows.length}{' '}
                {decisionTableRows.length === 1 ? 'pendência ativa' : 'pendências ativas'}
              </span>
            </div>
          </div>

          <ul className="space-y-2 md:hidden" aria-label="Decisões pendentes do clube">
            {decisionTableRows.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border border-white/10 bg-[#0A1628]/90 p-3 text-xs [&>button]:mt-2.5 [&>button]:w-full"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-bold ${decisionPriorityColor(r.priority)}`}>{r.priority}</span>
                  <span className="text-[#FFC53D]">{r.deadline}</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-white">{r.pendency}</div>
                <div className="mt-0.5 text-[#9EB2C9]">{r.detail}</div>
                <div className="mt-1 text-[#C6D4E5]">Impacto: {r.impact}</div>
                {renderDecisionAction(r)}
              </li>
            ))}
          </ul>

          <div className="hidden md:block">
            <DataTable<DecisionCenterRow>
              ariaLabel="Tabela de decisões pendentes do clube"
              rows={decisionTableRows}
              getRowId={(r) => r.id}
              compact
              maxHeightClass="max-h-[260px]"
              columns={
                [
                  {
                    id: 'priority',
                    label: 'Prioridade',
                    sticky: true,
                    essential: true,
                    sortable: false,
                    render: (r) => (
                      <span
                        className={`font-bold ${decisionPriorityColor(r.priority)}`}
                      >
                        {r.priority}
                      </span>
                    ),
                  },
                  {
                    id: 'pendency',
                    label: 'Pendência',
                    essential: true,
                    sortable: false,
                    render: (r) => (
                      <div className="min-w-[180px] max-w-md whitespace-normal">
                        <div className="font-semibold text-white">{r.pendency}</div>
                        <div className="text-[11px] text-[#9EB2C9]">{r.detail}</div>
                      </div>
                    ),
                  },
                  {
                    id: 'impact',
                    label: 'Impacto',
                    essential: false,
                    sortable: false,
                    render: (r) => <span className="text-[#C6D4E5]">{r.impact}</span>,
                  },
                  {
                    id: 'deadline',
                    label: 'Prazo',
                    essential: true,
                    sortable: false,
                    render: (r) => <span className="font-mono text-[#FFC53D]">{r.deadline}</span>,
                  },
                  {
                    id: 'action',
                    label: 'Ação',
                    essential: true,
                    sortable: false,
                    align: 'right',
                    render: renderDecisionAction,
                  },
                ] satisfies DataTableColumn<DecisionCenterRow>[]
              }
            />
          </div>
        </section>
      )}

      {/* Resumo Executivo e Avanço Inteligente */}
      <section
        aria-label="Resumo Executivo e Avanço"
        className="stadium-panel rounded-[14px] border border-white/[0.08] p-3 sm:p-4"
      >
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[1fr_1fr_1.2fr_auto] lg:items-center">
          <div className={INNER_CELL}>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
              Descanso · Próximo Jogo
            </div>
            <div className="mt-0.5 flex items-baseline gap-2 text-xs font-bold text-white tabular-nums">
              <span>
                {highlights.isMatchDay
                  ? 'Hoje — Dia de Jogo'
                  : highlights.nextMatchDaysLeft !== null
                    ? `${highlights.restDaysUntilNextMatch} dia(s)`
                    : 'Sem jogo agendado'}
              </span>
              <span className="truncate text-[11px] font-normal text-[#9EB2C9]">
                {highlights.nextMatchLabel}
              </span>
            </div>
          </div>

          <div className={INNER_CELL}>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
              Principal Risco
            </div>
            <div className="mt-0.5 truncate text-xs font-bold text-[#FFC53D]" title={highlights.primaryRiskDetail}>
              {highlights.primaryRiskLabel}
            </div>
          </div>

          <div className={`${INNER_CELL} flex items-center justify-between gap-2`}>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                Decisão Recomendada
              </div>
              <div className="mt-0.5 truncate text-xs font-semibold text-white" title={highlights.recommendedDecision.reason}>
                {highlights.recommendedDecision.label}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleDecisionAction({
                  id: 'exec-rec',
                  priority: 'important',
                  category: 'diretoria',
                  title: highlights.recommendedDecision.label,
                  detail: highlights.recommendedDecision.reason,
                  ctaLabel: highlights.recommendedDecision.ctaLabel,
                  targetScreen: highlights.recommendedDecision.targetScreen,
                  actionKind: highlights.recommendedDecision.actionKind,
                  navigationIntent: highlights.recommendedDecision.navigationIntent,
                })
              }
              className="focus-ring shrink-0 rounded-md border border-[#6CC4F5]/40 bg-[#17334A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:brightness-110"
            >
              {highlights.recommendedDecision.ctaLabel}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
            <button
              type="button"
              onClick={onAdvanceDay}
              className="focus-ring min-h-[36px] rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.1]"
            >
              +1 dia
            </button>
            {onAdvanceToNextEvent && (
              <button
                type="button"
                onClick={onAdvanceToNextEvent}
                className="focus-ring min-h-[36px] rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-xs font-semibold text-[#6CC4F5] hover:bg-white/[0.12]"
              >
                Próx. evento
              </button>
            )}
            {highlights.isMatchDay ? (
              <button
                type="button"
                onClick={() => onNavigate('matchday')}
                className="btn-confirm focus-ring min-h-[36px] rounded-md px-3 py-1.5 text-xs font-bold"
              >
                Ir para Partida
              </button>
            ) : (
              onAdvanceToMatchday && (
                <button
                  type="button"
                  onClick={onAdvanceToMatchday}
                  className="btn-action focus-ring min-h-[36px] rounded-md px-3 py-1.5 text-xs font-bold"
                >
                  Até o jogo
                </button>
              )
            )}
          </div>
        </div>
      </section>

      <SeasonCalendarPanel state={state} onNavigate={onNavigate} />

      {/* Grade Principal 3x2 — Estética Editorial Sóbria (PC/Steam) + 2x2 compacto no mobile */}
      <section
        aria-label="Painel do Técnico"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-1 sm:gap-4 md:grid-cols-2 lg:grid-cols-3"
      >
        {/* 1. PRÓXIMA PARTIDA — Único card com filete de 2px na cor primária do clube */}
        <article
          className={`${CARD_SURFACE} col-span-2 sm:col-span-1`}
          style={{ borderTop: `2px solid ${userClub.colors.primary}` }}
        >
          <header className={CARD_HEADER}>
            <div className={CARD_TITLE}>
              <MatchWhistleIcon className="h-3.5 w-3.5 shrink-0 text-[#8FA4BE]" />
              <span className="truncate">Próxima Partida</span>
            </div>
            <span
              className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider tabular-nums sm:px-2.5"
              style={
                !state.seasonFinished && nextFix && matchToday
                  ? {
                      color: '#10B981',
                      borderColor: 'rgba(16, 185, 129, 0.35)',
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    }
                  : {
                      color: '#9EB2C9',
                      borderColor: 'rgba(255, 255, 255, 0.08)',
                      backgroundColor: 'rgba(255, 255, 255, 0.04)',
                    }
              }
            >
              {state.seasonFinished
                ? `Fim ${state.seasonYear}`
                : nextFix
                  ? matchToday
                    ? 'Hoje'
                    : `Em ${Math.max(1, nextFix.day - state.currentDay)}d`
                  : 'Livre'}
            </span>
          </header>

          <div className="flex flex-1 flex-col justify-between p-3 text-xs sm:p-4">
            {state.seasonFinished ? (
              <div className="space-y-3">
                <div className="text-base font-bold tracking-tight text-white">
                  Temporada {state.seasonYear} Encerrada
                </div>
                <p className="text-xs leading-relaxed text-[#9EB2C9]">
                  Posição final:{' '}
                  <strong className="tabular-nums text-white">{rank}º</strong>{' '}
                  <span className="tabular-nums">({userRow?.points ?? 0} pts)</span>.
                  Confira o balanço, a premiação e avance para {state.seasonYear + 1}.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {onOpenSeasonEnd && (
                    <button
                      type="button"
                      onClick={onOpenSeasonEnd}
                      className="focus-ring rounded-[9px] border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.12]"
                    >
                      Balanço {state.seasonYear}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('awards')}
                    className="focus-ring rounded-[9px] bg-[#10B981] px-3 py-1.5 text-[11px] font-semibold text-[#04120B] transition-colors hover:brightness-110"
                  >
                    Premiação
                  </button>
                </div>
              </div>
            ) : nextFix && homeClub && awayClub ? (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-wider text-[#8FA4BE]">
                    <span className="truncate font-semibold text-[#CBD5E1]">
                      {sanitizeUiText(nextFixComp?.shortName ?? state.leagueName)} ·{' '}
                      {sanitizeUiText(nextFix.stageLabel ?? `R${nextFix.round}`)}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatCareerDate(nextFix.day, state.seasonYear)}
                    </span>
                  </div>

                  {/* Confronto Frente a Frente */}
                  <div className="mt-2 grid grid-cols-11 items-center gap-1 rounded-[10px] border border-white/[0.07] bg-black/25 px-2.5 py-2 sm:mt-3 sm:px-3 sm:py-2.5">
                    <div className="col-span-5 flex min-w-0 items-center gap-2">
                      <ClubCrest
                        shortName={homeClub.shortName}
                        colors={homeClub.colors}
                        pattern={homeClub.badgePattern}
                        tier={homeClub.tier}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold tracking-tight text-white">
                          {homeClub.shortName}
                        </div>
                        <div className="truncate text-[10px] text-[#8FA4BE]">Casa</div>
                      </div>
                    </div>

                    <div className="col-span-1 text-center text-[10px] font-semibold uppercase text-[#64748B]">
                      vs
                    </div>

                    <div className="col-span-5 flex min-w-0 items-center justify-end gap-2 text-right">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold tracking-tight text-white">
                          {awayClub.shortName}
                        </div>
                        <div className="truncate text-[10px] text-[#8FA4BE]">Fora</div>
                      </div>
                      <ClubCrest
                        shortName={awayClub.shortName}
                        colors={awayClub.colors}
                        pattern={awayClub.badgePattern}
                        tier={awayClub.tier}
                        size="sm"
                      />
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#8FA4BE] sm:mt-2">
                    <span className="truncate">
                      Estádio:{' '}
                      <strong className="font-medium text-[#CBD5E1]">
                        {sanitizeUiText(homeClub.stadium)}
                      </strong>
                    </span>
                  </div>

                  {oppScoutReport && (
                    <div className="mt-1.5 rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-2.5 py-1.5 text-[11px] leading-snug sm:mt-2 sm:py-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                        Olheiro ({oppScoutReport.opponentFormation}):{' '}
                      </span>
                      <span className="text-[#CBD5E1]">
                        {sanitizeUiText(oppScoutReport.counterRecommendation.headline)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-2.5 flex items-center gap-2 border-t border-white/[0.06] pt-2.5 sm:mt-3 sm:pt-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('tactics')}
                    className="focus-ring min-h-[40px] rounded-[9px] border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-[#E2E8F0] transition-colors hover:border-white/20 hover:bg-white/[0.08] sm:min-h-0"
                  >
                    Escalação
                  </button>
                  {matchToday ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('matchday')}
                      className="focus-ring ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] bg-[#10B981] px-3.5 py-1.5 text-[11px] font-bold text-[#04120B] transition-all hover:brightness-110 sm:min-h-0"
                    >
                      <span>Ir para Partida</span>
                      <AdvancePlayIcon className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onAdvanceDay}
                      className="focus-ring ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.14] sm:min-h-0"
                    >
                      <span>Avançar dia</span>
                      <AdvancePlayIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-[#8FA4BE]">Nenhum jogo agendado no momento.</p>
            )}
          </div>
        </article>

        {/* 2. ELENCO */}
        <article className={CARD_SURFACE}>
          <header className={CARD_HEADER}>
            <div className={CARD_TITLE}>
              <SquadJerseyIcon className="h-3.5 w-3.5 shrink-0 text-[#8FA4BE]" />
              <span className="truncate">Elenco</span>
            </div>
            <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[#CBD5E1]">
              {userClub.formation}
            </span>
          </header>

          <div
            role="button"
            tabIndex={0}
            aria-label="Abrir tela de elenco"
            onClick={() => onNavigate('squad')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onNavigate('squad');
              }
            }}
            className="focus-ring flex flex-1 cursor-pointer flex-col justify-between p-3 text-xs transition-colors hover:bg-white/[0.02] sm:p-4"
          >
            <div className="flex items-center gap-2.5 sm:gap-3.5">
              <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[10px] border border-white/[0.1] bg-black/30 sm:h-14 sm:w-14">
                <span className="font-display text-2xl font-bold leading-none tabular-nums text-white sm:text-3xl">
                  {avgOverall}
                </span>
                <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-widest text-[#8FA4BE] sm:text-[9px]">
                  OVR
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold tabular-nums text-white sm:text-sm">
                  {userClub.players.length} atletas
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] tabular-nums text-[#8FA4BE] sm:mt-1 sm:gap-x-3 sm:text-[11px]">
                  <span>
                    Entros.{' '}
                    <strong className="font-semibold text-[#10B981]">
                      {userClub.cohesion ?? 78}%
                    </strong>
                  </span>
                  <span className="hidden sm:inline">
                    Moral <strong className="font-semibold text-[#E2E8F0]">{avgMorale}%</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between text-[10px] tabular-nums text-[#8FA4BE] sm:hidden">
              <span>
                DM:{' '}
                <strong style={{ color: injuredPlayers.length > 0 ? '#EF4444' : '#10B981' }}>
                  {injuredPlayers.length}
                </strong>
              </span>
              <span>
                Susp:{' '}
                <strong style={{ color: suspendedPlayers.length > 0 ? '#F59E0B' : '#CBD5E1' }}>
                  {suspendedPlayers.length}
                </strong>
              </span>
            </div>

            <div className="mt-3 hidden grid-cols-2 gap-2 text-[11px] sm:grid">
              <div className={INNER_CELL}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                  Depto. Médico
                </div>
                <div
                  className="mt-1 text-xs font-semibold tabular-nums"
                  style={{ color: injuredPlayers.length > 0 ? '#EF4444' : '#10B981' }}
                >
                  {injuredPlayers.length} lesionado(s)
                </div>
              </div>
              <div className={INNER_CELL}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                  Disciplina
                </div>
                <div
                  className="mt-1 text-xs font-semibold tabular-nums"
                  style={{ color: suspendedPlayers.length > 0 ? '#F59E0B' : '#CBD5E1' }}
                >
                  {suspendedPlayers.length} suspenso(s)
                </div>
              </div>
            </div>

            {blockedStarters.length > 0 ? (
              <div className="mt-2 flex items-center gap-1.5 rounded-[10px] border border-[#EF4444]/35 bg-[#EF4444]/10 px-2 py-1 text-[10px] font-semibold text-[#FCA5A5] sm:mt-3 sm:gap-2 sm:px-2.5 sm:py-1.5 sm:text-[11px]">
                <MedicalCrossIcon className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />
                <span className="truncate">{blockedStarters.length} titular(es) impedido(s)</span>
              </div>
            ) : (
              <div className="mt-3 hidden border-t border-white/[0.06] pt-2.5 text-[11px] text-[#8FA4BE] sm:block">
                11 titulares liberados para a partida
              </div>
            )}
          </div>
        </article>

        {/* 3. TÉCNICO */}
        <article className={CARD_SURFACE}>
          <header className={CARD_HEADER}>
            <div className={CARD_TITLE}>
              <TacticsBoardIcon className="h-3.5 w-3.5 shrink-0 text-[#8FA4BE]" />
              <span className="truncate">Técnico</span>
            </div>
            <span className="hidden shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#CBD5E1] sm:inline-flex">
              {sanitizeUiText(state.coach.philosophy)}
            </span>
          </header>

          <div className="flex flex-1 flex-col justify-between p-3 text-xs sm:p-4">
            <div>
              <div className="hidden text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE] sm:block">
                Comandante · {userClub.shortName}
              </div>
              <div className="truncate text-sm font-bold tracking-tight text-white sm:mt-0.5 sm:text-lg">
                {sanitizeUiText(state.coach.name)}
              </div>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-1.5 text-[11px] sm:mt-3 sm:grid-cols-2 sm:gap-2">
              <div className={INNER_CELL}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                    Diretoria
                  </span>
                  <span
                    className="text-xs font-bold tabular-nums"
                    style={{ color: boardColor }}
                  >
                    {state.boardConfidence}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07] sm:mt-1.5">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, state.boardConfidence))}%`,
                      backgroundColor: boardColor,
                    }}
                  />
                </div>
              </div>

              <div className={INNER_CELL}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                    Torcida
                  </span>
                  <span
                    className="text-xs font-bold tabular-nums"
                    style={{ color: fanColor }}
                  >
                    {state.supporterConfidence}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07] sm:mt-1.5">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, state.supporterConfidence))}%`,
                      backgroundColor: fanColor,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-3 hidden rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-3 py-2 sm:block">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                <span>Meta da Temporada</span>
                {mainObjective && (
                  <span
                    className="font-semibold"
                    style={{
                      color:
                        mainObjective.status === 'cumprido'
                          ? '#10B981'
                          : mainObjective.status === 'em_risco'
                            ? '#EF4444'
                            : '#CBD5E1',
                    }}
                  >
                    {mainObjective.status === 'cumprido'
                      ? 'No alvo'
                      : mainObjective.status === 'em_risco'
                        ? 'Em risco'
                        : 'Em disputa'}
                  </span>
                )}
              </div>
              <div className="mt-1 truncate text-xs font-semibold text-white">
                {mainObjective
                  ? sanitizeUiText(mainObjective.title)
                  : 'Consolidar campanha e manter estabilidade'}
              </div>
            </div>
          </div>
        </article>

        {/* 4. FINANÇAS */}
        <article className={CARD_SURFACE}>
          <header className={CARD_HEADER}>
            <div className={CARD_TITLE}>
              <TransferArrowsIcon className="h-3.5 w-3.5 shrink-0 text-[#8FA4BE]" />
              <span className="truncate">Finanças</span>
            </div>
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
              Caixa
            </span>
          </header>

          <div
            role="button"
            tabIndex={0}
            aria-label="Abrir finanças e mercado"
            onClick={() => onNavigate('club_ops', { clubOpsTab: 'finance' })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onNavigate('club_ops', { clubOpsTab: 'finance' });
              }
            }}
            className="focus-ring flex flex-1 cursor-pointer flex-col justify-between p-3 text-xs transition-colors hover:bg-white/[0.02] sm:p-4"
          >
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                Saldo Disponível
              </div>
              <div
                className="mt-1 font-display text-2xl font-bold leading-none tracking-tight tabular-nums sm:text-3xl"
                style={{ color: userClub.budget < 0 ? '#EF4444' : '#FFFFFF' }}
              >
                {formatCurrencyShortBRL(userClub.budget)}
              </div>
            </div>

            <div className="mt-2 truncate text-[10px] tabular-nums text-[#8FA4BE] sm:hidden">
              Folha: <strong className="text-[#E2E8F0]">{formatCurrencyShortBRL(weeklyWages)}</strong>/s
            </div>

            <div className="mt-3 hidden grid-cols-2 gap-2 text-[11px] sm:grid">
              <div className={INNER_CELL}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                  Folha Semanal
                </div>
                <div className="mt-1 text-xs font-semibold tabular-nums text-[#E2E8F0]">
                  {formatCurrencyShortBRL(weeklyWages)}
                </div>
              </div>
              <div className={INNER_CELL}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                  Contratos ≤ 1a
                </div>
                <div
                  className="mt-1 text-xs font-semibold tabular-nums"
                  style={{ color: expiringContracts.length > 0 ? '#F59E0B' : '#10B981' }}
                >
                  {expiringContracts.length} atleta(s)
                </div>
              </div>
            </div>

            <div className="mt-3 hidden border-t border-white/[0.06] pt-2.5 text-[11px] text-[#8FA4BE] sm:block">
              Olheiros, propostas e balanço financeiro
            </div>
          </div>
        </article>

        {/* 5. COMPETIÇÕES */}
        <article className={CARD_SURFACE}>
          <header className={CARD_HEADER}>
            <div className={CARD_TITLE}>
              <StandingsTableIcon className="h-3.5 w-3.5 shrink-0 text-[#8FA4BE]" />
              <span className="truncate">Competições</span>
            </div>
            <span className="hidden max-w-[145px] shrink-0 truncate text-[10px] font-semibold uppercase tracking-wider text-[#CBD5E1] sm:inline">
              {sanitizeUiText(state.leagueName)}
            </span>
          </header>

          <div
            role="button"
            tabIndex={0}
            aria-label="Abrir tabela de classificação"
            onClick={() => onNavigate('standings')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onNavigate('standings');
              }
            }}
            className="focus-ring flex flex-1 cursor-pointer flex-col justify-between p-3 text-xs transition-colors hover:bg-white/[0.02] sm:p-4"
          >
            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                  Classificação
                </div>
                <div className="mt-1 flex items-baseline gap-1.5 tabular-nums sm:gap-2">
                  <span className="font-display text-3xl font-bold leading-none text-white sm:text-4xl">
                    {rank}º
                  </span>
                  <span className="text-xs font-semibold text-[#CBD5E1] sm:text-sm">
                    {userRow?.points ?? 0} pts
                  </span>
                </div>
              </div>
              <div className="hidden text-right text-[11px] tabular-nums text-[#8FA4BE] sm:block">
                <div className="font-medium text-[#CBD5E1]">
                  {playedMatches} J · {userRow?.won ?? 0}V {userRow?.drawn ?? 0}E{' '}
                  {userRow?.lost ?? 0}D
                </div>
                <div className="mt-0.5 text-[10px]">
                  GP {userRow?.goalsFor ?? 0} · GC {userRow?.goalsAgainst ?? 0}
                </div>
              </div>
            </div>

            <div className="mt-2 truncate text-[10px] font-semibold sm:hidden" style={{ color: zoneInfo.color }}>
              {zoneInfo.label} · {playedMatches} J
            </div>

            <div className="mt-3 hidden grid-cols-2 gap-2 text-[11px] sm:grid">
              <div className={INNER_CELL}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                  Aprov. · SG
                </div>
                <div className="mt-1 text-xs font-semibold tabular-nums text-white">
                  {winRatePct !== null ? `${winRatePct}%` : '—'}{' '}
                  <span className="text-[#8FA4BE]">·</span>{' '}
                  <span
                    style={{
                      color:
                        goalDiff > 0 ? '#10B981' : goalDiff < 0 ? '#EF4444' : '#CBD5E1',
                    }}
                  >
                    {goalDiff > 0 ? `+${goalDiff}` : goalDiff}
                  </span>
                </div>
              </div>
              <div className={INNER_CELL}>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                  Zona Atual
                </div>
                <div
                  className="mt-1 truncate text-xs font-semibold"
                  style={{ color: zoneInfo.color }}
                >
                  {zoneInfo.label}
                </div>
              </div>
            </div>

            <div className="mt-3 hidden items-center justify-between gap-2 rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-3 py-2 sm:flex">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                Forma Recente
              </span>
              <div className="flex min-w-0 items-center gap-1">
                {recentUserMatches.length === 0 ? (
                  <span className="text-[10px] font-medium text-[#8FA4BE]">Estreia</span>
                ) : (
                  recentUserMatches.map((item) => (
                    <span
                      key={item.fixtureId}
                      title={`${item.result} ${item.scoreLabel} vs ${item.opponentShortName}`}
                      className="inline-flex min-h-5 items-center justify-center rounded-md px-1 text-[10px] font-bold tabular-nums"
                      style={
                        item.result === 'V'
                          ? {
                              backgroundColor: 'rgba(16, 185, 129, 0.2)',
                              color: '#10B981',
                              border: '1px solid rgba(16, 185, 129, 0.4)',
                            }
                          : item.result === 'D'
                            ? {
                                backgroundColor: 'rgba(239, 68, 68, 0.18)',
                                color: '#EF4444',
                                border: '1px solid rgba(239, 68, 68, 0.38)',
                              }
                            : {
                                backgroundColor: 'rgba(148, 163, 184, 0.14)',
                                color: '#CBD5E1',
                                border: '1px solid rgba(148, 163, 184, 0.28)',
                              }
                      }
                    >
                      {item.userGoals}–{item.opponentGoals}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </article>

        {/* 6. ESTRUTURA */}
        <article className={`${CARD_SURFACE} col-span-2 sm:col-span-1`}>
          <header className={CARD_HEADER}>
            <div className={CARD_TITLE}>
              <ClubOfficeIcon className="h-3.5 w-3.5 shrink-0 text-[#8FA4BE]" />
              <span className="truncate">Estrutura</span>
            </div>
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
              Clube
            </span>
          </header>

          <div
            role="button"
            tabIndex={0}
            aria-label="Abrir estrutura do clube"
            onClick={() => onNavigate('club_ops', { clubOpsTab: 'finance' })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onNavigate('club_ops', { clubOpsTab: 'finance' });
              }
            }}
            className="focus-ring flex flex-1 cursor-pointer flex-col justify-between p-3 text-xs transition-colors hover:bg-white/[0.02] sm:p-4"
          >
            <div className="grid grid-cols-4 gap-1.5 text-[10px] sm:grid-cols-2 sm:gap-2 sm:text-[11px]">
              {([
                { label: 'Estádio', lvl: facilities.stadiumLevel },
                { label: 'CT', lvl: facilities.ctLevel },
                { label: 'Médico', lvl: facilities.medicalLevel },
                { label: 'Base', lvl: facilities.youthLevel },
              ] as const).map((fac) => (
                <div
                  key={fac.label}
                  className={INNER_CELL}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-medium text-[#8FA4BE]">{fac.label}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-white">
                      {fac.lvl}
                      <span className="text-[#64748B]">/5</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/[0.07] sm:mt-1.5">
                    <div
                      className="h-full rounded-full bg-[#CBD5E1]/70"
                      style={{ width: `${(fac.lvl / 5) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 hidden items-center justify-between rounded-[10px] border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-[11px] sm:flex">
              <span className="font-medium text-[#8FA4BE]">Comissão Técnica</span>
              <span className="font-semibold tabular-nums text-white">
                {staffCount > 0 ? `${staffCount} profissionais` : 'Padrão do clube'}
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* MENSAGENS E REDE SOCIAL */}
      <section
        aria-label="Mensagens e Rede Social"
        className="stadium-panel overflow-hidden rounded-[14px] border border-white/[0.08]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2 sm:px-4 sm:py-2.5">
          <div
            role="tablist"
            aria-label="Alternar entre Mensagens e Rede Social"
            className="flex items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={feedTab === 'mensagens'}
              onClick={() => setFeedTab('mensagens')}
              className="focus-ring inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors sm:min-h-0 sm:gap-2 sm:px-3"
              style={
                feedTab === 'mensagens'
                  ? {
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      color: '#FFFFFF',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                    }
                  : {
                      color: '#8FA4BE',
                      border: '1px solid transparent',
                    }
              }
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mensagens</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#10B981]/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#10B981]">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={feedTab === 'social'}
              onClick={() => setFeedTab('social')}
              className="focus-ring inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors sm:min-h-0 sm:gap-2 sm:px-3"
              style={
                feedTab === 'social'
                  ? {
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      color: '#FFFFFF',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                    }
                  : {
                      color: '#8FA4BE',
                      border: '1px solid transparent',
                    }
              }
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rede Social</span>
              <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#CBD5E1]">
                {socialFeed.length}
              </span>
            </button>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="tabular-nums text-[#8FA4BE]">
              {formatCareerDate(state.currentDay, state.seasonYear)}
            </span>
          </div>
        </div>

        {feedTab === 'mensagens' ? (
          <>
            {/* Barra de Alertas Clicáveis */}
            {(state.pendingPress ||
              openConversations.length > 0 ||
              pendingScene ||
              blockedStarters.length > 0) && (
              <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-black/20 px-4 py-2.5 text-xs">
                {blockedStarters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('tactics')}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/12 px-2.5 py-1 text-[11px] font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EF4444]/20"
                  >
                    <MedicalCrossIcon className="h-3.5 w-3.5 text-[#EF4444]" />
                    <span>{blockedStarters.length} titular(es) impedido(s)</span>
                  </button>
                )}

                {state.pendingPress && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenImmersivePress ? onOpenImmersivePress() : onNavigate('club_ops')
                    }
                    className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-2.5 py-1 text-[11px] font-semibold text-[#FDE68A] transition-colors hover:bg-[#F59E0B]/20"
                  >
                    <PressMicIcon className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Coletiva de Imprensa</span>
                  </button>
                )}

                {openConversations.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenImmersiveConversation
                        ? onOpenImmersiveConversation(openConversations[0])
                        : onNavigate('squad')
                    }
                    className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-[#E2E8F0] transition-colors hover:bg-white/[0.12]"
                  >
                    <SquadJerseyIcon className="h-3.5 w-3.5 text-[#8FA4BE]" />
                    <span>
                      Conversa com {openConversations[0].playerName} ({openConversations.length})
                    </span>
                  </button>
                )}

                {pendingScene && (
                  <button
                    type="button"
                    onClick={() => onOpenImmersiveScene?.()}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.12]"
                  >
                    <DashboardPitchIcon className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>{pendingScene.title}</span>
                  </button>
                )}
              </div>
            )}

            {/* Cena de Carreira Compacta */}
            {pendingScene && (
              <div className="border-b border-white/[0.06] bg-white/[0.02] px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <PortraitAvatar
                      seed={pendingScene.portraitSeed}
                      name={pendingScene.speakerName}
                      accentColor={userClub.colors.primary}
                      size={40}
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                        {sanitizeUiText(pendingScene.speakerName)} ·{' '}
                        {sanitizeUiText(pendingScene.speakerRole)}
                      </div>
                      <div className="truncate text-xs font-semibold text-white">
                        {sanitizeUiText(pendingScene.title)} — &ldquo;
                        {sanitizeUiText(pendingScene.dialogue)}&rdquo;
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onOpenImmersiveScene && (
                      <button
                        type="button"
                        onClick={onOpenImmersiveScene}
                        className="focus-ring rounded-lg bg-[#10B981] px-2.5 py-1 text-[11px] font-bold text-[#04120B] transition-all hover:brightness-110"
                      >
                        Ver Cena
                      </button>
                    )}
                    {pendingScene.choices.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onResolveScene?.(ch.id)}
                        title={ch.effectHint}
                        className="focus-ring rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-[#E2E8F0] transition-colors hover:bg-white/[0.1]"
                      >
                        {ch.label}
                      </button>
                    ))}
                    {onSkipScene && (
                      <button
                        type="button"
                        onClick={onSkipScene}
                        className="rounded-lg px-2 py-1 text-[11px] text-[#8FA4BE] transition-colors hover:text-white"
                      >
                        Pular
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Lista das 4 Últimas Mensagens + Painel de Leitura Rápida */}
            {inboxItems.length === 0 ? (
              <div className="p-5 text-center text-xs text-[#8FA4BE]">
                Caixa de entrada limpa. Avance o calendário para receber relatórios da comissão e diretoria.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="divide-y divide-white/[0.06] border-b border-white/[0.06] bg-black/20 lg:col-span-5 lg:border-b-0 lg:border-r">
                  {inboxItems.map((item) => {
                    const active = selectedInboxItem?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedNewsId(item.id)}
                        className="focus-ring flex w-full flex-col gap-0.5 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                        style={
                          active
                            ? {
                                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                                borderLeft: '2px solid #10B981',
                              }
                            : { borderLeft: '2px solid transparent' }
                        }
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-wider text-[#8FA4BE]">
                          <span style={{ color: !item.read ? '#10B981' : undefined }}>
                            {!item.read ? '● ' : ''}
                            {sanitizeUiText(item.category)}
                          </span>
                          <span className="tabular-nums">
                            {formatCareerDate(item.day, state.seasonYear)}
                          </span>
                        </div>
                        <div className="truncate text-xs font-semibold text-white">
                          {sanitizeUiText(item.title)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col justify-between p-4 lg:col-span-7">
                  {selectedInboxItem && (
                    <>
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[10px] font-medium uppercase tracking-wider text-[#8FA4BE]">
                          <span className="font-semibold text-[#CBD5E1]">
                            {sanitizeUiText(selectedInboxItem.category)}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="tabular-nums">
                              {formatCareerDate(selectedInboxItem.day, state.seasonYear)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setExpandedNewsItem(selectedInboxItem)}
                              className="focus-ring inline-flex items-center gap-1 rounded-[9px] border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-[#CBD5E1] transition-colors hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                            >
                              <Maximize2 className="h-2.5 w-2.5" aria-hidden="true" />
                              <span>Expandir</span>
                            </button>
                          </div>
                        </div>
                        <h3 className="mt-1 text-base font-bold tracking-tight text-white">
                          {sanitizeUiText(selectedInboxItem.title)}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                          {sanitizeUiText(selectedInboxItem.body)}
                        </p>
                      </div>

                      {(selectedInboxItem.category === 'transferencias' ||
                        selectedInboxItem.category === 'competicoes' ||
                        selectedInboxItem.category === 'imprensa' ||
                        oppScoutReport?.keyPlayer) && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {selectedInboxItem.category === 'transferencias' && (
                              <button
                                type="button"
                                onClick={() => onNavigate('club_ops', { clubOpsTab: 'transfers' })}
                                className="focus-ring rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.12]"
                              >
                                Mercado
                              </button>
                            )}
                            {selectedInboxItem.category === 'competicoes' && (
                              <button
                                type="button"
                                onClick={() => onNavigate('standings')}
                                className="focus-ring rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.12]"
                              >
                                Ver Tabela
                              </button>
                            )}
                            {selectedInboxItem.category === 'imprensa' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenImmersivePress
                                    ? onOpenImmersivePress()
                                    : onNavigate('club_ops', { clubOpsTab: 'board_press' })
                                }
                                className="focus-ring rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.12]"
                              >
                                Imprensa
                              </button>
                            )}
                          </div>

                          {oppScoutReport?.keyPlayer && (
                            <span className="text-[10px] tabular-nums text-[#8FA4BE]">
                              <AlertTriangle
                                className="mr-1 inline h-3 w-3 text-[#F59E0B]"
                                aria-hidden="true"
                              />
                              Alerta próx. jogo: {oppScoutReport.keyPlayer.name} (
                              {POSITION_LABEL_PT[oppScoutReport.keyPlayer.position]}{' '}
                              {oppScoutReport.keyPlayer.overall})
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          /* FEED DE REDE SOCIAL EDITORIAL + INTERATIVO */
          <div className="bg-black/20 p-4">
            {/* Cabeçalho do Perfil do Treinador */}
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <PortraitAvatar
                  seed={state.coach.avatarSeed ?? state.coach.name}
                  name={state.coach.name}
                  accentColor={userClub.colors.primary}
                  appearance={state.coach.appearance}
                  size={36}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-white">
                      {state.coach.name}
                    </span>
                    <BadgeCheck
                      className="h-3.5 w-3.5 shrink-0 text-[#10B981]"
                      aria-label="Perfil oficial do técnico"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#8FA4BE]">
                    <span className="font-semibold text-[#10B981]">{coachHandle}</span>
                    <span>·</span>
                    <span className="truncate">Técnico · {userClub.shortName}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[10px] font-medium uppercase tracking-wider text-[#8FA4BE]">
                <span className="tabular-nums">
                  <strong className="text-white">
                    {socialFeed.filter((p) => p.likedByUser).length}
                  </strong>{' '}
                  curtidos
                </span>
                <span className="tabular-nums">
                  <strong className="text-white">
                    {socialFeed.filter((p) => p.savedByUser).length}
                  </strong>{' '}
                  salvos
                </span>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-[#8FA4BE]">
              Curtir um jogador anima o vestiário. Responder à torcida mexe na confiança.
              Salve cobranças para responder depois. Repostar crise sem resposta aumenta a pressão.
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['todos', 'Tudo'],
                  ['criticos', 'Cobranças'],
                  ['salvos', 'Salvos'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSocialFilter(id)}
                  className={`focus-ring min-h-[36px] rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                    socialFilter === id
                      ? 'border-white/20 bg-white/[0.08] text-white'
                      : 'border-white/10 text-[#8FA4BE] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {visibleSocialPosts.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#8FA4BE]">
                {socialFeed.length === 0
                  ? 'A rede social ainda não publicou nada desta carreira.'
                  : socialFilter === 'salvos'
                    ? 'Nenhuma publicação salva. Salve uma cobrança para acompanhar depois.'
                    : 'Nenhuma cobrança no momento. A torcida está acompanhando o trabalho.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {visibleSocialPosts.slice(0, 16).map((post) => {
                  const authorMeta =
                    post.authorType === 'torcedor'
                      ? { label: 'Torcedor', Icon: SquadJerseyIcon }
                      : post.authorType === 'jogador'
                        ? { label: 'Jogador', Icon: TacticsBoardIcon }
                        : post.authorType === 'midia'
                          ? { label: 'Imprensa', Icon: PressMicIcon }
                          : { label: 'Clube', Icon: ClubOfficeIcon };

                  const sentimentMeta =
                    post.sentiment === 'positivo'
                      ? {
                          label: 'Positivo',
                          color: '#10B981',
                          border: 'rgba(16, 185, 129, 0.3)',
                          bg: 'rgba(16, 185, 129, 0.1)',
                        }
                      : post.sentiment === 'critico'
                        ? {
                            label: 'Crítico',
                            color: '#EF4444',
                            border: 'rgba(239, 68, 68, 0.3)',
                            bg: 'rgba(239, 68, 68, 0.1)',
                          }
                        : {
                            label: 'Neutro',
                            color: '#8FA4BE',
                            border: 'rgba(255, 255, 255, 0.1)',
                            bg: 'rgba(255, 255, 255, 0.04)',
                          };

                  const formattedHandle = post.handle.startsWith('@')
                    ? post.handle
                    : `@${post.handle}`;
                  const isReplying = replyingPostId === post.id;
                  const relatedPlayer =
                    (post.authorPlayerId
                      ? userClub.players.find((p) => p.id === post.authorPlayerId)
                      : undefined) ??
                    (post.mediaCard?.playerId
                      ? userClub.players.find((p) => p.id === post.mediaCard?.playerId) ??
                        state.clubs.flatMap((c) => c.players).find((p) => p.id === post.mediaCard?.playerId)
                      : undefined);
                  const authorClub =
                    (post.authorClubId ? clubMap.get(post.authorClubId) : undefined) ??
                    (post.authorType === 'clube' ? userClub : undefined);
                  const homeCardClub = post.mediaCard?.homeClubId
                    ? clubMap.get(post.mediaCard.homeClubId)
                    : undefined;
                  const awayCardClub = post.mediaCard?.awayClubId
                    ? clubMap.get(post.mediaCard.awayClubId)
                    : undefined;
                  const quickReplies = socialQuickReplies(post, userClub, state.coach.name);

                  const submitReply = (text: string) => {
                    const trimmed = text.trim();
                    if (!trimmed) return;
                    onInteractSocialPost?.(post.id, 'reply', trimmed);
                    setReplyDraft('');
                    setReplyingPostId(null);
                  };

                  return (
                    <article
                      key={post.id}
                      className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5 text-xs transition-colors hover:border-white/20"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                            {post.authorType === 'jogador' && relatedPlayer ? (
                              <PortraitAvatar
                                seed={relatedPlayer.id}
                                name={relatedPlayer.name}
                                accentColor={userClub.colors.primary}
                                appearance={playerPortraitAppearance(relatedPlayer)}
                                size={36}
                              />
                            ) : post.authorType === 'clube' && authorClub ? (
                              <ClubCrest
                                shortName={authorClub.shortName}
                                colors={authorClub.colors}
                                pattern={authorClub.badgePattern}
                                shape={authorClub.badgeShape}
                                tier={authorClub.tier}
                                reputation={authorClub.reputation}
                                clubName={authorClub.name}
                                size="sm"
                              />
                            ) : post.authorType === 'midia' ? (
                              <div
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-[#CBD5E1]"
                                aria-hidden="true"
                              >
                                <PressMicIcon className="h-4 w-4" />
                              </div>
                            ) : (
                              <PortraitAvatar
                                seed={post.authorSeed ?? post.handle}
                                name={post.authorName}
                                accentColor={userClub.colors.primary}
                                size={36}
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="truncate font-semibold text-white">
                                  {post.authorName}
                                </span>
                                {post.verified && (
                                  <BadgeCheck
                                    className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1]"
                                    aria-label="Conta verificada"
                                  />
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] text-[#8FA4BE]">
                                <span className="truncate">{formattedHandle}</span>
                                <span>·</span>
                                <span className="shrink-0 font-medium uppercase tracking-wider">
                                  {authorMeta.label}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span
                            className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider"
                            style={{
                              color: sentimentMeta.color,
                              backgroundColor: sentimentMeta.bg,
                              border: `1px solid ${sentimentMeta.border}`,
                            }}
                          >
                            {sentimentMeta.label}
                          </span>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-[#D9E2EA]">
                          {sanitizeUiText(post.text)}
                        </p>
                        {post.contextLine && (
                          <p className="mt-1.5 text-[10px] font-medium uppercase tracking-wider text-[#8FA4BE]">
                            {sanitizeUiText(post.contextLine)}
                          </p>
                        )}

                        {post.mediaCard && (
                          <div
                            className="relative mt-2.5 overflow-hidden rounded-[10px] border border-white/15 p-3 shadow-lg"
                            style={{
                              background: `linear-gradient(135deg, ${post.mediaCard.primaryColor || userClub.colors.primary} 0%, ${post.mediaCard.secondaryColor || '#0B1220'} 68%, #060A12 100%)`,
                            }}
                          >
                            <div className="relative z-10 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 rounded bg-black/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white">
                                <Tv className="h-2.5 w-2.5 text-[#10B981]" aria-hidden="true" />
                                {sanitizeUiText(post.mediaCard.channel)}
                              </span>
                              <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/75">
                                {post.mediaCard.kind === 'match'
                                  ? 'PARTIDA'
                                  : post.mediaCard.kind === 'signing'
                                    ? 'CONTRATAÇÃO'
                                    : 'DESTAQUE'}
                              </span>
                            </div>

                            {post.mediaCard.kind === 'match' && (homeCardClub || awayCardClub || post.mediaCard.score) ? (
                              <div className="relative z-10 mt-2.5 flex items-center justify-between gap-2 rounded-[10px] border border-white/15 bg-black/65 px-3 py-2">
                                <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-white">
                                  {homeCardClub && (
                                    <ClubCrest
                                      shortName={homeCardClub.shortName}
                                      colors={homeCardClub.colors}
                                      pattern={homeCardClub.badgePattern}
                                      shape={homeCardClub.badgeShape}
                                      size="xs"
                                    />
                                  )}
                                  <span className="truncate">{post.mediaCard.badgeLeft ?? userClub.shortName}</span>
                                </span>
                                <span className="font-display text-2xl font-bold tracking-[0.12em] text-white tabular-nums drop-shadow">
                                  {post.mediaCard.score ?? 'x'}
                                </span>
                                <span className="flex min-w-0 items-center justify-end gap-1.5 text-sm font-bold uppercase tracking-wider text-white">
                                  <span className="truncate">{post.mediaCard.badgeRight ?? 'ADV'}</span>
                                  {awayCardClub && (
                                    <ClubCrest
                                      shortName={awayCardClub.shortName}
                                      colors={awayCardClub.colors}
                                      pattern={awayCardClub.badgePattern}
                                      shape={awayCardClub.badgeShape}
                                      size="xs"
                                    />
                                  )}
                                </span>
                              </div>
                            ) : (
                              <div className="relative z-10 mt-2 flex items-start gap-2.5">
                                {relatedPlayer && (
                                  <PortraitAvatar
                                    seed={relatedPlayer.id}
                                    name={relatedPlayer.name}
                                    accentColor={userClub.colors.primary}
                                    appearance={playerPortraitAppearance(relatedPlayer)}
                                    size={48}
                                  />
                                )}
                                <div className="min-w-0">
                                  {post.mediaCard.badgeLeft && (
                                    <span className="mb-1 inline-block rounded border border-white/25 bg-black/35 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/90">
                                      {sanitizeUiText(post.mediaCard.badgeLeft)}
                                    </span>
                                  )}
                                  <div className="font-display text-lg font-bold uppercase leading-tight tracking-wide text-white drop-shadow">
                                    {sanitizeUiText(post.mediaCard.headline)}
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="relative z-10 mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-white/85">
                              <span className="truncate">{sanitizeUiText(post.mediaCard.subline)}</span>
                              {post.mediaCard.score && (
                                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-white/90">
                                  {sanitizeUiText(post.mediaCard.headline)}
                                </span>
                              )}
                            </div>
                            {(post.mediaCard.scorers?.length || post.mediaCard.motmName || post.mediaCard.factLine) && (
                              <p className="relative z-10 mt-1 text-[10px] text-white/80">
                                {[
                                  post.mediaCard.scorers && post.mediaCard.scorers.length > 0
                                    ? `Gols: ${post.mediaCard.scorers.join(', ')}`
                                    : null,
                                  post.mediaCard.motmName ? `Destaque: ${post.mediaCard.motmName}` : null,
                                  post.mediaCard.factLine || null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Resposta do técnico exibida logo abaixo do post */}
                        {post.userReply && (
                          <div
                            className="mt-2.5 rounded-[10px] border border-white/[0.08] bg-black/35 px-3 py-2"
                            style={{ borderLeft: `2px solid ${userClub.colors.primary}` }}
                          >
                            <div className="flex items-center gap-1.5 text-[10px]">
                              <span className="font-semibold text-white">{state.coach.name}</span>
                              <span className="text-[#10B981]">
                                {post.userReplyHandle ?? coachHandle}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#E2E8F0]">
                              {sanitizeUiText(post.userReply)}
                            </p>
                          </div>
                        )}

                        {/* Compositor inline de resposta */}
                        {isReplying && (
                          <div className="mt-2.5 space-y-2 rounded-[10px] border border-white/12 bg-black/45 p-2.5">
                            <div className="flex items-center justify-between gap-2 text-[10px] text-[#8FA4BE]">
                              <span>
                                Respondendo como{' '}
                                <strong className="text-[#10B981]">{coachHandle}</strong>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingPostId(null);
                                  setReplyDraft('');
                                }}
                                className="text-[#8FA4BE] hover:text-white"
                                aria-label="Fechar resposta"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {quickReplies.map((qr) => (
                                <button
                                  key={qr}
                                  type="button"
                                  onClick={() => submitReply(qr)}
                                  className="focus-ring rounded-md border border-white/12 bg-white/[0.05] px-2 py-1 text-left text-[10px] text-[#CBD5E1] transition-colors hover:border-[#10B981]/50 hover:bg-[#10B981]/15 hover:text-white"
                                >
                                  {qr}
                                </button>
                              ))}
                            </div>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                submitReply(replyDraft);
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={replyDraft}
                                onChange={(e) => setReplyDraft(e.target.value)}
                                placeholder={`Escreva como ${coachHandle}...`}
                                maxLength={180}
                                className="flex-1 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-[11px] text-white placeholder-[#64748B] focus:border-[#10B981]/60 focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={!replyDraft.trim()}
                                className="focus-ring inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-[11px] font-bold text-[#04120B] transition-opacity disabled:opacity-40"
                              >
                                <Send className="h-3 w-3" aria-hidden="true" />
                                <span>Enviar</span>
                              </button>
                            </form>
                          </div>
                        )}
                      </div>

                      {/* Barra de Ações Interativas */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[10px] text-[#8FA4BE]">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <button
                            type="button"
                            onClick={() => onInteractSocialPost?.(post.id, 'like')}
                            aria-pressed={Boolean(post.likedByUser)}
                            className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
                            style={{ color: post.likedByUser ? '#EF4444' : '#8FA4BE' }}
                            title="Curtir"
                          >
                            <Heart
                              className="h-3.5 w-3.5"
                              fill={post.likedByUser ? '#EF4444' : 'none'}
                              aria-hidden="true"
                            />
                            <span>{post.likes.toLocaleString('pt-BR')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onInteractSocialPost?.(post.id, 'repost')}
                            aria-pressed={Boolean(post.repostedByUser)}
                            className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
                            style={{ color: post.repostedByUser ? '#10B981' : '#8FA4BE' }}
                            title="Repostar"
                          >
                            <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{post.repostedByUser ? 'Repostado' : 'Repostar'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setReplyingPostId((prev) => (prev === post.id ? null : post.id));
                              setReplyDraft('');
                            }}
                            className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
                            style={{ color: isReplying || post.userReply ? '#38BDF8' : '#8FA4BE' }}
                            title="Responder"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{post.replies.toLocaleString('pt-BR')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onInteractSocialPost?.(post.id, 'save')}
                            aria-pressed={Boolean(post.savedByUser)}
                            className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
                            style={{ color: post.savedByUser ? '#F59E0B' : '#8FA4BE' }}
                            title="Salvar"
                          >
                            <Bookmark
                              className="h-3.5 w-3.5"
                              fill={post.savedByUser ? '#F59E0B' : 'none'}
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          {post.tag && (
                            <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#CBD5E1]">
                              {post.tag.startsWith('#') ? post.tag : `#${post.tag}`}
                            </span>
                          )}
                          <span className="tabular-nums">
                            {formatCareerDate(post.day, state.seasonYear)}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* PARTIDAS DA RODADA (Faixa editorial limpa no rodapé) */}
      {roundTickerFixtures.length > 0 && (
        <section
          aria-label="Partidas da Rodada"
          className="stadium-panel flex flex-wrap items-center gap-3 rounded-[14px] border border-white/[0.08] px-4 py-2.5 text-[11px]"
        >
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] tabular-nums text-[#8FA4BE]">
            <MatchWhistleIcon className="h-3.5 w-3.5 text-[#8FA4BE]" />
            <span>Rodada {roundTickerFixtures[0].round}</span>
          </span>
          <span className="h-3.5 w-px bg-white/[0.1]" aria-hidden="true" />
          <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums text-[#CBD5E1]">
            {roundTickerFixtures.map((fix) => {
              const h = clubMap.get(fix.homeClubId);
              const a = clubMap.get(fix.awayClubId);
              if (!h || !a) return null;
              return (
                <span key={fix.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <strong className="font-semibold text-white">{h.shortName}</strong>
                  <span className="text-[#8FA4BE]">
                    {fix.played ? `${fix.homeGoals}–${fix.awayGoals}` : 'v'}
                  </span>
                  <strong className="font-semibold text-white">{a.shortName}</strong>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal de Leitura Limpa para Mensagem Expandida */}
      {expandedNewsItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={expandedNewsItem.title}
          onClick={() => setExpandedNewsItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="stadium-panel w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#0A111F] shadow-2xl"
            style={{ borderTop: `2px solid ${userClub.colors.primary}` }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#8FA4BE]">
                <Mail className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                <span className="font-semibold text-[#CBD5E1]">
                  {sanitizeUiText(expandedNewsItem.category)}
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  {formatCareerDate(expandedNewsItem.day, state.seasonYear)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setExpandedNewsItem(null)}
                aria-label="Fechar mensagem"
                className="focus-ring rounded-[9px] border border-white/10 bg-white/[0.05] p-1 text-[#8FA4BE] transition-colors hover:bg-white/[0.12] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5">
              <h3 className="text-lg font-bold tracking-tight text-white">
                {sanitizeUiText(expandedNewsItem.title)}
              </h3>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#D9E2EA]">
                {sanitizeUiText(expandedNewsItem.body)}
              </p>
            </div>
            <div className="flex items-center justify-end border-t border-white/[0.08] bg-black/25 px-5 py-3">
              <button
                type="button"
                onClick={() => setExpandedNewsItem(null)}
                className="focus-ring rounded-lg border border-white/15 bg-white/[0.08] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.15]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
