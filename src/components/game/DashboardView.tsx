import { useMemo, useRef, useState } from 'react';
import { buildOppositionScoutReport } from '../../game/cm16Systems';
import { getDisplayStadiumName } from '../../game/clubEconomyDepth';
import { buildClubNarrativeSnapshot } from '../../game/careerNarrativeEngine';
import {
  computeOnboardingChecklist,
  type PendingDecisionItem,
  type ScreenNavigationIntent,
} from '../../game/careerGuidance';
import { buildDecisionCenterRows, type DecisionCenterRow } from '../../game/decisionCenter';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { computeStandings } from '../../game/matchEngine';
import { listRecentUserMatches, RECENT_MATCH_HISTORY_LIMIT } from '../../game/recentMatchHistory';
import {
  formatCurrencyShortBRL,
  getNextUserFixture,
  getUserClub,
  isMatchDay,
} from '../../game/simulationLoop';
import { buildCoachSocialHandle, socialQuickReplies } from '../../game/socialNetwork';
import { resolvePlayer3DAppearance } from '../../game/playerAppearance';
import type {
  FormResult,
  GameState,
  NewsItem,
  OnboardingProgressState,
  PlayerConversation,
  ScreenId,
  SocialPost,
} from '../../game/types';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import {
  DeepAnalysisSection,
  NarrativeBanner,
  StateButton,
  StatusPill,
  SubTabStrip,
} from '../ui/PranchetaUI';
import { ClubCrest } from './ClubCrest';
import { SeasonCalendarPanel } from './SeasonCalendarPanel';
import { PortraitAvatar, type PortraitAppearance } from './PortraitAvatar';
import {
  AlertTriangleIcon,
  BookmarkTagIcon,
  BroadcastScreenIcon,
  CalendarMatchIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CloseCrossIcon,
  ClubOfficeIcon,
  ExpandViewIcon,
  HeartLikeIcon,
  InboxEnvelopeIcon,
  MatchWhistleIcon,
  MedicalCrossIcon,
  PressMicIcon,
  ReplyBubbleIcon,
  RepostArrowsIcon,
  ScoutGlassIcon,
  SendPaperIcon,
  SocialFeedIcon,
  SquadJerseyIcon,
  StandingsTableIcon,
  StepCircleIcon,
  TacticsBoardIcon,
  VerifiedCrestIcon,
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

type DeepAnalysisTabId = 'decisions' | 'calendar' | 'social' | 'club_details';

const FORM_STYLE: Record<FormResult, { bar: string; text: string; label: string }> = {
  V: { bar: '#22C55E', text: '#4ADE80', label: 'Vitória' },
  E: { bar: '#94A3B8', text: '#CBD5E1', label: 'Empate' },
  D: { bar: '#EF4444', text: '#F87171', label: 'Derrota' },
};

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

function toPortraitHairStyle(hairStyle: string): PortraitAppearance['hairStyle'] {
  if (hairStyle === 'moicano' || hairStyle === 'topete') return 'moicano';
  if (hairStyle === 'preso' || hairStyle === 'trancas' || hairStyle === 'longo_faixa') return 'preso';
  if (hairStyle === 'calvo') return 'calvo';
  if (
    hairStyle === 'ondulado' ||
    hairStyle === 'afro' ||
    hairStyle === 'dreads' ||
    hairStyle === 'mullet'
  ) {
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
    faceShape:
      appearance.faceShape === 'afilado'
        ? 'afilado'
        : appearance.faceShape === 'quadrado' || appearance.faceShape === 'largo'
          ? 'quadrado'
          : 'oval',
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
  const [socialFilter, setSocialFilter] = useState<'todos' | 'criticos' | 'salvos'>('todos');
  const [replyingPostId, setReplyingPostId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [onboardingTab, setOnboardingTab] = useState<'week_1' | 'transfer_window'>('week_1');
  const [deepOpen, setDeepOpen] = useState(false);
  const [deepTab, setDeepTab] = useState<DeepAnalysisTabId>('decisions');
  const deepSectionRef = useRef<HTMLDivElement | null>(null);

  const openDeepAnalysis = (tab: DeepAnalysisTabId) => {
    setDeepTab(tab);
    setDeepOpen(true);
    window.requestAnimationFrame(() => {
      deepSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const coachHandle = useMemo(
    () => buildCoachSocialHandle(state.coach.name),
    [state.coach.name]
  );

  const narrative = useMemo(() => buildClubNarrativeSnapshot(state), [state]);
  const onboardingChecklist = useMemo(() => computeOnboardingChecklist(state), [state]);
  const decisionTableRows = useMemo(() => buildDecisionCenterRows(state), [state]);

  const userClub = getUserClub(state);
  const nextFix = getNextUserFixture(state);
  const matchToday = isMatchDay(state);

  const standings = useMemo(
    () => computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions),
    [state.clubs, state.fixtures, state.leagueId, state.competitions]
  );

  const rankIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const rank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = standings[rankIdx] ?? standings[0];

  const recentUserMatches = useMemo(
    () => listRecentUserMatches(state, RECENT_MATCH_HISTORY_LIMIT),
    [state]
  );

  const nextFixComp = nextFix
    ? state.competitions?.find((c) => c.id === nextFix.competitionId)
    : undefined;

  const clubMap = useMemo(
    () => new Map(state.clubs.map((c) => [c.id, c])),
    [state.clubs]
  );

  const homeClub = nextFix ? clubMap.get(nextFix.homeClubId) ?? null : null;
  const awayClub = nextFix ? clubMap.get(nextFix.awayClubId) ?? null : null;
  const userStadiumName = getDisplayStadiumName(userClub, state.currentDay);
  const matchStadiumName = homeClub
    ? getDisplayStadiumName(homeClub, state.currentDay)
    : userStadiumName;

  const oppClub = nextFix
    ? nextFix.homeClubId === userClub.id
      ? awayClub
      : homeClub
    : null;

  const oppScoutReport = useMemo(
    () => (oppClub ? buildOppositionScoutReport(userClub, oppClub, standings) : null),
    [oppClub, userClub, standings]
  );

  const upcomingUserFixtures = useMemo(() => {
    return state.fixtures
      .filter(
        (f) =>
          !f.played &&
          (f.homeClubId === userClub.id || f.awayClubId === userClub.id) &&
          (!nextFix || f.id !== nextFix.id)
      )
      .sort((a, b) => a.day - b.day || a.round - b.round || a.id.localeCompare(b.id))
      .slice(0, 3);
  }, [state.fixtures, userClub.id, nextFix]);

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

  const avgOverall = Math.round(
    userClub.players.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, userClub.players.length)
  );
  const avgMorale = Math.round(
    userClub.players.reduce((sum, p) => sum + p.morale, 0) / Math.max(1, userClub.players.length)
  );
  const weeklyWages = userClub.players.reduce((s, p) => s + p.weeklyWage, 0);
  const blockedStarters = userClub.startingIds.filter((id) => {
    const p = userClub.players.find((pl) => pl.id === id);
    return p ? p.injuredDays > 0 || p.suspensionMatches > 0 : false;
  });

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

  const journalItems = state.news.slice(0, 3);
  const selectedNewsItem =
    journalItems.find((n) => n.id === selectedNewsId) ?? journalItems[0] ?? null;
  const unreadCount = state.news.filter((n) => !n.read).length;

  const socialFeed: SocialPost[] = state.socialFeed ?? [];
  const hotSocialPosts = socialFeed.slice(0, 2);
  const visibleSocialPosts = socialFeed.filter((post) => {
    if (socialFilter === 'salvos') return Boolean(post.savedByUser);
    if (socialFilter === 'criticos') return post.sentiment === 'critico';
    return true;
  });

  const playedMatches = userRow?.played ?? 0;
  const winRatePct =
    playedMatches > 0 ? Math.round(((userRow?.points ?? 0) / (playedMatches * 3)) * 100) : null;
  const goalDiff = userRow?.goalDiff ?? 0;

  const hasUrgentBannerAlerts = Boolean(
    state.sackedAlert ||
      blockedStarters.length > 0 ||
      state.pendingPress ||
      openConversations.length > 0
  );

  const urgentHeadline = useMemo(() => {
    if (state.sackedAlert) {
      return `Diretoria rompeu confiança em ${sanitizeUiText(state.sackedAlert.clubName)}: ${sanitizeUiText(state.sackedAlert.reason)}`;
    }
    const items: string[] = [];
    if (blockedStarters.length > 0) {
      items.push(
        blockedStarters.length === 1
          ? '1 titular impedido na escalação'
          : `${blockedStarters.length} titulares impedidos na escalação`
      );
    }
    if (state.pendingPress) {
      items.push('coletiva de imprensa aguardando resposta');
    }
    if (openConversations.length > 0) {
      items.push(
        openConversations.length === 1
          ? `${sanitizeUiText(openConversations[0].playerName)} pediu conversa`
          : `${openConversations.length} atletas aguardam conversa`
      );
    }
    if (items.length === 0) return '';
    const joined = items.join(' · ');
    return joined.charAt(0).toUpperCase() + joined.slice(1) + '.';
  }, [state.sackedAlert, blockedStarters.length, state.pendingPress, openConversations]);

  const showOnboardingInDeep = !onboardingDismissed && onboardingChecklist.visible;
  const daysToNextMatch = nextFix ? Math.max(1, nextFix.day - state.currentDay) : null;
  const emptyRecentSlots = Math.max(0, RECENT_MATCH_HISTORY_LIMIT - recentUserMatches.length);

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
      className="focus-ring min-h-[40px] rounded-md bg-[#2E7CF6] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#3B88FF] sm:min-h-[32px]"
    >
      {sanitizeUiText(r.actionLabel)}
    </button>
  );

  const renderSocialPostCard = (post: SocialPost, compactMode = false) => {
    const authorLabel =
      post.authorType === 'torcedor'
        ? 'Torcedor'
        : post.authorType === 'jogador'
          ? 'Jogador'
          : post.authorType === 'midia'
            ? 'Imprensa'
            : 'Clube';

    const sentimentTone =
      post.sentiment === 'positivo'
        ? 'positive'
        : post.sentiment === 'critico'
          ? 'danger'
          : 'neutral';
    const sentimentLabel =
      post.sentiment === 'positivo'
        ? 'Positivo'
        : post.sentiment === 'critico'
          ? 'Crítico'
          : 'Neutro';

    const formattedHandle = post.handle.startsWith('@') ? post.handle : `@${post.handle}`;
    const isReplying = replyingPostId === post.id;
    const relatedPlayer =
      (post.authorPlayerId
        ? userClub.players.find((p) => p.id === post.authorPlayerId)
        : undefined) ??
      (post.mediaCard?.playerId
        ? userClub.players.find((p) => p.id === post.mediaCard?.playerId) ??
          state.clubs
            .flatMap((c) => c.players)
            .find((p) => p.id === post.mediaCard?.playerId)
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
        className={`flex flex-col justify-between text-xs ${
          compactMode
            ? 'py-3 first:pt-0 last:pb-0'
            : 'stadium-subcard p-3.5 transition-colors hover:border-white/20'
        }`}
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
                  size={34}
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
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-[#CBD5E1]"
                  aria-hidden="true"
                >
                  <PressMicIcon className="h-4 w-4" />
                </div>
              ) : (
                <PortraitAvatar
                  seed={post.authorSeed ?? post.handle}
                  name={post.authorName}
                  accentColor={userClub.colors.primary}
                  size={34}
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="truncate font-semibold text-white">
                    {sanitizeUiText(post.authorName)}
                  </span>
                  {post.verified && (
                    <VerifiedCrestIcon
                      className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1]"
                      aria-label="Conta verificada"
                    />
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-[#8FA4BE]">
                  <span className="truncate">{formattedHandle}</span>
                  <span>·</span>
                  <span className="shrink-0 font-medium">{authorLabel}</span>
                </div>
              </div>
            </div>

            <StatusPill tone={sentimentTone} size="xs">
              {sentimentLabel}
            </StatusPill>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#D9E2EA]">
            {sanitizeUiText(post.text)}
          </p>
          {post.contextLine && (
            <p className="mt-1 text-[10px] font-medium text-[#8FA4BE]">
              {sanitizeUiText(post.contextLine)}
            </p>
          )}

          {post.mediaCard && (
            <div
              className="relative mt-2.5 overflow-hidden rounded-[10px] border border-white/15 p-2.5 shadow-md"
              style={{
                background: `linear-gradient(135deg, ${post.mediaCard.primaryColor || userClub.colors.primary} 0%, ${post.mediaCard.secondaryColor || '#0B1220'} 68%, #060A12 100%)`,
              }}
            >
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded bg-black/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white">
                  <BroadcastScreenIcon className="h-2.5 w-2.5 text-[#10B981]" aria-hidden />
                  {sanitizeUiText(post.mediaCard.channel)}
                </span>
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/75">
                  {post.mediaCard.kind === 'match'
                    ? 'PARTIDA'
                    : post.mediaCard.kind === 'signing'
                      ? 'CONTRATAÇÃO'
                      : 'DESTAQUE'}
                </span>
              </div>

              {post.mediaCard.kind === 'match' &&
              (homeCardClub || awayCardClub || post.mediaCard.score) ? (
                <div className="relative z-10 mt-2 flex items-center justify-between gap-2 rounded-[9px] border border-white/15 bg-black/65 px-3 py-1.5">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
                    {homeCardClub && (
                      <ClubCrest
                        shortName={homeCardClub.shortName}
                        colors={homeCardClub.colors}
                        pattern={homeCardClub.badgePattern}
                        shape={homeCardClub.badgeShape}
                        size="xs"
                      />
                    )}
                    <span className="truncate">
                      {post.mediaCard.badgeLeft ?? userClub.shortName}
                    </span>
                  </span>
                  <span className="font-display text-xl font-bold tracking-[0.1em] text-white tabular-nums drop-shadow">
                    {post.mediaCard.score ?? 'x'}
                  </span>
                  <span className="flex min-w-0 items-center justify-end gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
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
                      size={44}
                    />
                  )}
                  <div className="min-w-0">
                    {post.mediaCard.badgeLeft && (
                      <span className="mb-1 inline-block rounded border border-white/25 bg-black/35 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/90">
                        {sanitizeUiText(post.mediaCard.badgeLeft)}
                      </span>
                    )}
                    <div className="font-display text-base font-bold uppercase leading-tight tracking-wide text-white drop-shadow">
                      {sanitizeUiText(post.mediaCard.headline)}
                    </div>
                  </div>
                </div>
              )}

              <div className="relative z-10 mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-white/85">
                <span className="truncate">{sanitizeUiText(post.mediaCard.subline)}</span>
                {post.mediaCard.score && (
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-white/90">
                    {sanitizeUiText(post.mediaCard.headline)}
                  </span>
                )}
              </div>
              {(post.mediaCard.scorers?.length ||
                post.mediaCard.motmName ||
                post.mediaCard.factLine) && (
                <p className="relative z-10 mt-1 text-[10px] text-white/80">
                  {[
                    post.mediaCard.scorers && post.mediaCard.scorers.length > 0
                      ? `Gols: ${post.mediaCard.scorers.join(', ')}`
                      : null,
                    post.mediaCard.motmName ? `Destaque: ${post.mediaCard.motmName}` : null,
                    post.mediaCard.factLine ? sanitizeUiText(post.mediaCard.factLine) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          )}

          {post.userReply && (
            <div
              className="mt-2 rounded-[9px] border border-white/[0.08] bg-black/35 px-3 py-2"
              style={{ borderLeft: `2px solid ${userClub.colors.primary}` }}
            >
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="font-semibold text-white">{sanitizeUiText(state.coach.name)}</span>
                <span className="text-[#10B981]">{post.userReplyHandle ?? coachHandle}</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#E2E8F0]">
                {sanitizeUiText(post.userReply)}
              </p>
            </div>
          )}

          {isReplying && (
            <div className="mt-2 space-y-2 rounded-[9px] border border-white/12 bg-black/45 p-2.5">
              <div className="flex items-center justify-between gap-2 text-[10px] text-[#8FA4BE]">
                <span>
                  Respondendo como <strong className="text-[#10B981]">{coachHandle}</strong>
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
                  <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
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
                    {sanitizeUiText(qr)}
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
                  <SendPaperIcon className="h-3 w-3" aria-hidden />
                  <span>Enviar</span>
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[10px] text-[#8FA4BE]">
          <div className="flex items-center gap-1 tabular-nums">
            <button
              type="button"
              onClick={() => onInteractSocialPost?.(post.id, 'like')}
              aria-pressed={Boolean(post.likedByUser)}
              className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
              style={{ color: post.likedByUser ? '#EF4444' : '#8FA4BE' }}
              title="Curtir"
            >
              <HeartLikeIcon className="h-3.5 w-3.5" filled={Boolean(post.likedByUser)} aria-hidden />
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
              <RepostArrowsIcon className="h-3.5 w-3.5" aria-hidden />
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
              title={`Responder como ${coachHandle}`}
            >
              <ReplyBubbleIcon className="h-3.5 w-3.5" aria-hidden />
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
              <BookmarkTagIcon
                className="h-3.5 w-3.5"
                filled={Boolean(post.savedByUser)}
                aria-hidden
              />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {post.tag && (
              <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#CBD5E1]">
                {post.tag.startsWith('#') ? post.tag : `#${post.tag}`}
              </span>
            )}
            <span className="tabular-nums">{formatCareerDate(post.day, state.seasonYear)}</span>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-3.5 sm:space-y-4 [@media(orientation:landscape)_and_(max-height:540px)]:space-y-2">
      {/* ======================================================================
          1. TOPO EDITORIAL DO CLUBE ("Quem sou?") — Sem caixa pesada
          ====================================================================== */}
      <header
        aria-label="Identidade do clube"
        className="flex flex-col gap-2 border-b border-white/[0.07] pb-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 [@media(orientation:landscape)_and_(max-height:540px)]:flex-row [@media(orientation:landscape)_and_(max-height:540px)]:items-center [@media(orientation:landscape)_and_(max-height:540px)]:justify-between [@media(orientation:landscape)_and_(max-height:540px)]:py-1"
      >
        <div className="flex min-w-0 items-center gap-3 [@media(orientation:landscape)_and_(max-height:540px)]:gap-2">
          <span
            aria-hidden="true"
            className="hidden h-9 w-[3px] shrink-0 rounded-full lg:block [@media(orientation:landscape)_and_(max-height:540px)]:hidden"
            style={{
              backgroundColor: 'var(--club-primary, #10B981)',
              boxShadow: '0 0 12px color-mix(in srgb, var(--club-primary, #10B981) 55%, transparent)',
            }}
          />
          <span
            className="relative inline-flex shrink-0 items-center justify-center rounded-full p-1 lg:hidden [@media(orientation:landscape)_and_(max-height:540px)]:inline-flex [@media(orientation:landscape)_and_(max-height:540px)]:p-0.5"
            style={{
              background: `radial-gradient(circle, color-mix(in srgb, ${userClub.colors.primary} 30%, transparent) 0%, transparent 72%)`,
            }}
          >
            <ClubCrest
              shortName={userClub.shortName}
              colors={userClub.colors}
              pattern={userClub.badgePattern}
              shape={userClub.badgeShape}
              tier={userClub.tier}
              reputation={userClub.reputation}
              clubName={userClub.name}
              size="sm"
            />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h1 className="font-display text-2xl font-bold leading-none text-white sm:text-[30px] [@media(orientation:landscape)_and_(max-height:540px)]:text-base">
                {sanitizeUiText(userClub.name)}
              </h1>
              <p className="text-xs font-medium tabular-nums text-[#9EB2C9] [@media(orientation:landscape)_and_(max-height:540px)]:text-[11px]">
                {playedMatches > 0 ? (
                  <>
                    <strong className="font-semibold text-white">{rank}º</strong>
                    {' · '}
                    <span>{sanitizeUiText(state.leagueName)}</span>
                    {' · '}
                    <span>{userRow?.points ?? 0} pts</span>
                  </>
                ) : (
                  <>
                    <strong className="font-semibold text-white">Pré-temporada</strong>
                    {' · '}
                    <span>{sanitizeUiText(state.leagueName)}</span>
                  </>
                )}
                <span className="hidden sm:inline [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                  {' · '}
                  {sanitizeUiText(userStadiumName)}
                </span>
              </p>
            </div>
            <p className="mt-1 text-xs leading-snug text-[#C6D4E5] sm:text-[13px] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
              {sanitizeUiText(narrative.clubPulseSummary)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-start text-left sm:items-end sm:text-right [@media(orientation:landscape)_and_(max-height:540px)]:items-end [@media(orientation:landscape)_and_(max-height:540px)]:text-right">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-white sm:text-[13px] [@media(orientation:landscape)_and_(max-height:540px)]:text-[11px]">
            <span className="text-[#8FA4BE] font-normal hidden sm:inline [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
              Meta:
            </span>
            <span className="truncate max-w-[260px] sm:max-w-[300px]">
              {mainObjective
                ? sanitizeUiText(mainObjective.title)
                : 'Consolidar campanha e manter estabilidade'}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-[#8FA4BE] [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
            Comandante <span className="text-[#CBD5E1]">{sanitizeUiText(state.coach.name)}</span>
            {' · '}
            <span className="text-[#6CC4F5]">{coachHandle}</span>
          </div>
        </div>
      </header>

      {/* ======================================================================
          2. FAIXA VIVA DE ATENÇÃO HOJE (Condicional — apenas pendências vivas)
          ====================================================================== */}
      {pendingScene && (
        <section
          aria-label="Cena pendente da carreira"
          className="p-surface flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 sm:px-4"
          style={{
            borderLeftWidth: '2px',
            borderLeftColor: 'var(--club-primary, #10B981)',
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <PortraitAvatar
              seed={pendingScene.portraitSeed}
              name={pendingScene.speakerName}
              accentColor={userClub.colors.primary}
              size={38}
            />
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.11em] text-[#8FA4BE]">
                {sanitizeUiText(pendingScene.speakerName)} ·{' '}
                {sanitizeUiText(pendingScene.speakerRole)}
              </div>
              <p className="truncate text-xs font-semibold text-white sm:text-[13px]">
                {sanitizeUiText(pendingScene.title)} — &ldquo;
                {sanitizeUiText(pendingScene.dialogue)}&rdquo;
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenImmersiveScene && (
              <StateButton variant="match" size="sm" onClick={onOpenImmersiveScene}>
                Abrir cena
              </StateButton>
            )}
            {pendingScene.choices.map((ch) => (
              <StateButton
                key={ch.id}
                variant="ghost"
                size="sm"
                title={sanitizeUiText(ch.effectHint)}
                onClick={() => onResolveScene?.(ch.id)}
              >
                {sanitizeUiText(ch.label)}
              </StateButton>
            ))}
            {onSkipScene && (
              <button
                type="button"
                onClick={onSkipScene}
                className="focus-ring rounded-md px-2 py-1 text-[11px] font-medium text-[#8FA4BE] transition-colors hover:text-white"
              >
                Pular
              </button>
            )}
          </div>
        </section>
      )}

      {hasUrgentBannerAlerts && (
        <NarrativeBanner
          tone={state.sackedAlert || blockedStarters.length > 0 ? 'danger' : 'warning'}
          eyebrow={state.sackedAlert ? 'Urgência na diretoria' : 'Atenção hoje'}
          headline={urgentHeadline}
          detail={
            state.sackedAlert
              ? 'Avalie convites diretos e vagas abertas no Mercado de Técnicos para assumir um novo clube.'
              : undefined
          }
          action={
            <div className="flex flex-wrap items-center gap-1.5">
              {state.sackedAlert && (
                <StateButton
                  variant="danger"
                  size="sm"
                  icon={<AlertTriangleIcon className="h-3.5 w-3.5" />}
                  onClick={() => onNavigate('club_ops', { clubOpsTab: 'board_press' })}
                >
                  Abrir Mercado de Técnicos
                </StateButton>
              )}
              {blockedStarters.length > 0 && (
                <StateButton
                  variant="danger"
                  size="sm"
                  icon={<MedicalCrossIcon className="h-3.5 w-3.5" />}
                  onClick={() => onNavigate('tactics')}
                >
                  {blockedStarters.length === 1
                    ? 'Corrigir 1 titular impedido'
                    : `Corrigir ${blockedStarters.length} titulares impedidos`}
                </StateButton>
              )}
              {state.pendingPress && (
                <StateButton
                  variant="primary"
                  size="sm"
                  icon={<PressMicIcon className="h-3.5 w-3.5" />}
                  onClick={() =>
                    onOpenImmersivePress
                      ? onOpenImmersivePress()
                      : onNavigate('club_ops', { clubOpsTab: 'board_press' })
                  }
                >
                  Responder Coletiva 3D
                </StateButton>
              )}
              {openConversations.length > 0 && (
                <StateButton
                  variant="ghost"
                  size="sm"
                  icon={<SquadJerseyIcon className="h-3.5 w-3.5" />}
                  onClick={() =>
                    onOpenImmersiveConversation
                      ? onOpenImmersiveConversation(openConversations[0])
                      : onNavigate('squad', { squadTab: 'conversas' })
                  }
                >
                  Conversar com {sanitizeUiText(openConversations[0].playerName)}
                </StateButton>
              )}
            </div>
          }
        />
      )}

      {/* ======================================================================
          3. PALCO CENTRAL — 2 COLUNAS ASSIMÉTRICAS (7:5 acima da dobra)
          ====================================================================== */}
      <section
        aria-label="Palco principal do clube"
        className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:gap-4 [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-12 [@media(orientation:landscape)_and_(max-height:540px)]:gap-2.5"
      >
        {/* COLUNA ESQUERDA (7/12) — PROTAGONISTA: O PRÓXIMO DESAFIO */}
        <article className="p-surface-hero flex h-full flex-col justify-between overflow-hidden lg:col-span-7 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-7">
          {/* Cabeçalho limpo da competição (NUNCA truncar o nome) */}
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5 sm:px-5 sm:py-3 [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <MatchWhistleIcon
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--club-primary, #10B981)' }}
              />
              <span className="whitespace-normal break-words text-xs font-semibold leading-snug text-[#E2E8F0] sm:text-[13px]">
                {state.seasonFinished
                  ? `Temporada ${state.seasonYear} · Encerramento`
                  : nextFix
                    ? `${sanitizeUiText(nextFixComp?.name ?? nextFixComp?.shortName ?? state.leagueName)} · ${sanitizeUiText(nextFix.stageLabel ?? `Rodada ${nextFix.round}`)}`
                    : sanitizeUiText(state.leagueName)}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {nextFix && !state.seasonFinished && (
                <span className="text-[11px] font-medium tabular-nums text-[#8FA4BE]">
                  {formatCareerDate(nextFix.day, state.seasonYear)}
                </span>
              )}
              {state.seasonFinished ? (
                <StatusPill tone="neutral" size="xs">
                  Fim de Temporada
                </StatusPill>
              ) : nextFix ? (
                matchToday ? (
                  <StatusPill tone="positive" size="xs" dot>
                    Dia de Jogo
                  </StatusPill>
                ) : (
                  <StatusPill tone="info" size="xs">
                    {daysToNextMatch === 1 ? 'Em 1 dia' : `Em ${daysToNextMatch} dias`}
                  </StatusPill>
                )
              ) : (
                <StatusPill tone="neutral" size="xs">
                  Agenda Livre
                </StatusPill>
              )}
            </div>
          </header>

          {/* Corpo do Confronto */}
          <div className="flex flex-1 flex-col justify-between px-4 py-3.5 sm:px-5 sm:py-4 [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-2">
            {state.seasonFinished ? (
              <div className="my-auto space-y-3 py-2">
                <div className="font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">
                  Temporada {state.seasonYear} Encerrada
                </div>
                <p className="text-xs leading-relaxed text-[#C6D4E5] sm:text-sm">
                  Posição final:{' '}
                  <strong className="font-display text-lg tabular-nums text-white">{rank}º</strong>{' '}
                  <span className="tabular-nums text-[#9EB2C9]">({userRow?.points ?? 0} pts)</span>.
                  Confira o balanço da diretoria, a premiação e prepare {state.seasonYear + 1}.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {onOpenSeasonEnd && (
                    <StateButton
                      variant="primary"
                      size="md"
                      onClick={onOpenSeasonEnd}
                      rightIcon={<ChevronRightIcon className="h-4 w-4" />}
                    >
                      Balanço {state.seasonYear}
                    </StateButton>
                  )}
                  <StateButton
                    variant="match"
                    size="md"
                    onClick={() => onNavigate('awards')}
                    rightIcon={<ChevronRightIcon className="h-4 w-4" />}
                  >
                    Gala de Premiação
                  </StateButton>
                </div>
              </div>
            ) : nextFix && homeClub && awayClub ? (
              <>
                <div>
                  {/* Confronto Frente a Frente com presença de estádio */}
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl border border-white/[0.06] px-3 py-3 sm:gap-4 sm:px-4 sm:py-3.5 [@media(orientation:landscape)_and_(max-height:540px)]:px-2.5 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
                    style={{
                      backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${homeClub.colors.primary} 14%, rgba(5,10,19,0.55)) 0%, rgba(5,10,19,0.48) 50%, color-mix(in srgb, ${awayClub.colors.primary} 14%, rgba(5,10,19,0.55)) 100%)`,
                    }}
                  >
                    {/* Mandante */}
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      <span
                        className="relative inline-flex shrink-0 items-center justify-center rounded-full p-1 drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
                        style={{
                          background: `radial-gradient(circle, color-mix(in srgb, ${homeClub.colors.primary} 34%, transparent) 0%, transparent 72%)`,
                        }}
                      >
                        <span className="hidden sm:inline-flex [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                          <ClubCrest
                            shortName={homeClub.shortName}
                            colors={homeClub.colors}
                            pattern={homeClub.badgePattern}
                            shape={homeClub.badgeShape}
                            tier={homeClub.tier}
                            reputation={homeClub.reputation}
                            clubName={homeClub.name}
                            size="lg"
                          />
                        </span>
                        <span className="inline-flex sm:hidden [@media(orientation:landscape)_and_(max-height:540px)]:inline-flex">
                          <ClubCrest
                            shortName={homeClub.shortName}
                            colors={homeClub.colors}
                            pattern={homeClub.badgePattern}
                            shape={homeClub.badgeShape}
                            tier={homeClub.tier}
                            reputation={homeClub.reputation}
                            clubName={homeClub.name}
                            size="md"
                          />
                        </span>
                      </span>
                      <div className="min-w-0">
                        <div className="font-display line-clamp-2 text-lg font-bold leading-tight text-white sm:text-[22px] [@media(orientation:landscape)_and_(max-height:540px)]:text-base">
                          {sanitizeUiText(homeClub.name)}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8FA4BE]">
                          <span>Casa</span>
                          {homeClub.id === userClub.id && (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: 'var(--club-primary, #10B981)' }}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Centro Editorial VS */}
                    <div className="flex flex-col items-center justify-center px-1 text-center">
                      <span className="font-display text-xl font-bold leading-none tracking-[0.18em] text-[#9EB2C9] sm:text-2xl [@media(orientation:landscape)_and_(max-height:540px)]:text-base">
                        VS
                      </span>
                      <span className="mt-1 max-w-[110px] truncate text-[10px] font-medium text-[#8FA4BE] sm:max-w-[140px]">
                        {sanitizeUiText(matchStadiumName)}
                      </span>
                    </div>

                    {/* Visitante */}
                    <div className="flex min-w-0 items-center justify-end gap-2.5 text-right sm:gap-3">
                      <div className="min-w-0">
                        <div className="font-display line-clamp-2 text-lg font-bold leading-tight text-white sm:text-[22px] [@media(orientation:landscape)_and_(max-height:540px)]:text-base">
                          {sanitizeUiText(awayClub.name)}
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8FA4BE]">
                          {awayClub.id === userClub.id && (
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: 'var(--club-primary, #10B981)' }}
                              aria-hidden="true"
                            />
                          )}
                          <span>Fora</span>
                        </div>
                      </div>
                      <span
                        className="relative inline-flex shrink-0 items-center justify-center rounded-full p-1 drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]"
                        style={{
                          background: `radial-gradient(circle, color-mix(in srgb, ${awayClub.colors.primary} 34%, transparent) 0%, transparent 72%)`,
                        }}
                      >
                        <span className="hidden sm:inline-flex [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                          <ClubCrest
                            shortName={awayClub.shortName}
                            colors={awayClub.colors}
                            pattern={awayClub.badgePattern}
                            shape={awayClub.badgeShape}
                            tier={awayClub.tier}
                            reputation={awayClub.reputation}
                            clubName={awayClub.name}
                            size="lg"
                          />
                        </span>
                        <span className="inline-flex sm:hidden [@media(orientation:landscape)_and_(max-height:540px)]:inline-flex">
                          <ClubCrest
                            shortName={awayClub.shortName}
                            colors={awayClub.colors}
                            pattern={awayClub.badgePattern}
                            shape={awayClub.badgeShape}
                            tier={awayClub.tier}
                            reputation={awayClub.reputation}
                            clubName={awayClub.name}
                            size="md"
                          />
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* História do Confronto + O que está em jogo + Leitura do Rival */}
                  <div className="mt-3 space-y-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:mt-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill tone="club" size="xs">
                        {sanitizeUiText(narrative.nextMatch.stakesLabel)}
                      </StatusPill>
                      <h2 className="font-sans text-xs font-semibold leading-snug text-white sm:text-[13px] [@media(orientation:landscape)_and_(max-height:540px)]:line-clamp-1 [@media(orientation:landscape)_and_(max-height:540px)]:text-[11px]">
                        {sanitizeUiText(narrative.nextMatch.headline)}
                      </h2>
                    </div>

                    <p className="text-xs leading-relaxed text-[#A8BBD1] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                      {sanitizeUiText(narrative.nextMatch.opponentSummary)}
                    </p>

                    {oppScoutReport && (
                      <div className="flex items-center gap-1.5 pt-0.5 text-[11px] leading-snug text-[#9EB2C9] [@media(orientation:landscape)_and_(max-height:540px)]:pt-0 [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
                        <ScoutGlassIcon className="h-3.5 w-3.5 shrink-0 text-[#6CC4F5]" />
                        <p className="min-w-0 truncate">
                          <span className="font-semibold text-[#6CC4F5]">
                            Olheiro ({oppScoutReport.opponentFormation}):
                          </span>{' '}
                          <span className="text-[#E2E8F0]">
                            {sanitizeUiText(oppScoutReport.counterRecommendation.headline)}
                          </span>
                          {oppScoutReport.keyPlayer && (
                            <span className="tabular-nums text-[#9EB2C9]">
                              {' · '}Alerta: <strong className="text-white">{sanitizeUiText(oppScoutReport.keyPlayer.name)}</strong>{' '}
                              ({POSITION_LABEL_PT[oppScoutReport.keyPlayer.position]}{' '}
                              {oppScoutReport.keyPlayer.overall})
                            </span>
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Camada 2 — Ações Principais do Confronto (sem duplicação com HUD) */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2 [@media(orientation:landscape)_and_(max-height:540px)]:mt-2">
                  {matchToday ? (
                    <>
                      <StateButton
                        variant="match"
                        size="md"
                        onClick={() => onNavigate('matchday')}
                        rightIcon={<ChevronRightIcon className="h-4 w-4" />}
                        className="px-4 uppercase tracking-[0.06em]"
                      >
                        IR PARA O JOGO
                      </StateButton>
                      <StateButton
                        variant="ghost"
                        size="md"
                        icon={<TacticsBoardIcon className="h-3.5 w-3.5" />}
                        onClick={() => onNavigate('tactics')}
                      >
                        Ajustar Escalação
                      </StateButton>
                    </>
                  ) : (
                    <>
                      <StateButton
                        variant="action"
                        size="md"
                        onClick={onAdvanceToMatchday ?? onAdvanceDay}
                        rightIcon={<ChevronRightIcon className="h-4 w-4" />}
                        className="px-4 uppercase tracking-[0.06em]"
                      >
                        AVANÇAR ATÉ O JOGO
                      </StateButton>
                      <StateButton
                        variant="ghost"
                        size="md"
                        icon={<TacticsBoardIcon className="h-3.5 w-3.5" />}
                        onClick={() => onNavigate('tactics')}
                      >
                        Preparar Tática
                      </StateButton>
                      {onAdvanceToNextEvent && (
                        <StateButton
                          variant="ghost"
                          size="sm"
                          onClick={onAdvanceToNextEvent}
                          className="ml-auto text-[#9EB2C9]"
                        >
                          Próx. evento
                        </StateButton>
                      )}
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="my-auto space-y-2.5 py-2">
                <p className="text-sm font-semibold text-white">
                  {sanitizeUiText(narrative.nextMatch.headline)}
                </p>
                <p className="text-xs leading-relaxed text-[#9EB2C9]">
                  {sanitizeUiText(narrative.nextMatch.opponentSummary)}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <StateButton
                    variant="action"
                    size="md"
                    onClick={onAdvanceDay}
                    rightIcon={<ChevronRightIcon className="h-4 w-4" />}
                  >
                    Avançar calendário
                  </StateButton>
                  <StateButton
                    variant="ghost"
                    size="md"
                    onClick={() => onNavigate('tactics')}
                  >
                    Preparar Tática
                  </StateButton>
                </div>
              </div>
            )}
          </div>

          {/* Rodapé Integrado do Protagonista: Últimos 5 jogos + Próximos 3 compromissos */}
          <footer className="flex flex-col gap-2.5 border-t border-white/[0.06] bg-black/15 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 [@media(orientation:landscape)_and_(max-height:540px)]:flex-row [@media(orientation:landscape)_and_(max-height:540px)]:items-center [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5">
            {/* Esquerda: Momento (Últimos 5 jogos) */}
            <div
              data-testid="recent-matches-strip"
              aria-label="Últimos cinco jogos"
              className="flex min-w-0 items-center gap-2"
            >
              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.11em] text-[#8FA4BE]">
                Momento
              </span>
              <ol className="flex items-center gap-1">
                {recentUserMatches.map((item) => {
                  const style = FORM_STYLE[item.result];
                  return (
                    <li
                      key={item.fixtureId}
                      title={`${style.label} ${item.scoreLabel} contra ${sanitizeUiText(item.opponentName)} (${item.venue === 'casa' ? 'Casa' : 'Fora'})`}
                      className="flex min-w-[44px] flex-col items-center rounded-[7px] border border-white/[0.07] bg-[#071122]/85 px-1.5 py-1 text-center"
                      style={{ borderBottom: `2px solid ${style.bar}` }}
                    >
                      <span className="max-w-[42px] truncate text-[8px] font-semibold uppercase tracking-wider text-[#9EB2C9]">
                        {item.opponentShortName}
                      </span>
                      <span className="font-display text-xs font-bold leading-none tabular-nums text-white">
                        {item.userGoals}–{item.opponentGoals}
                      </span>
                    </li>
                  );
                })}
                {Array.from({ length: emptyRecentSlots }, (_, idx) => (
                  <li
                    key={`empty-form-${idx}`}
                    aria-hidden="true"
                    className="flex min-w-[34px] flex-col items-center justify-center rounded-[7px] border border-white/[0.05] bg-[#071122]/45 px-1.5 py-1 text-center"
                  >
                    <span className="text-[8px] font-semibold text-[#5B6E87]">
                      J{recentUserMatches.length + idx + 1}
                    </span>
                    <span className="font-display text-xs font-bold leading-none text-[#475569]">
                      —
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Direita: Próximos 3 compromissos + link Calendário */}
            <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-end">
              {upcomingUserFixtures.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="hidden shrink-0 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8FA4BE] xl:inline">
                    A seguir
                  </span>
                  {upcomingUserFixtures.map((fix) => {
                    const isHome = fix.homeClubId === userClub.id;
                    const rival = clubMap.get(isHome ? fix.awayClubId : fix.homeClubId);
                    if (!rival) return null;
                    return (
                      <span
                        key={fix.id}
                        title={`${sanitizeUiText(rival.name)} (${isHome ? 'Casa' : 'Fora'}) · ${formatCareerDate(fix.day, state.seasonYear)}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-[7px] border border-white/[0.07] bg-white/[0.03] px-1.5 py-1 text-[10px] font-semibold text-[#CBD5E1]"
                      >
                        <ClubCrest
                          shortName={rival.shortName}
                          colors={rival.colors}
                          pattern={rival.badgePattern}
                          shape={rival.badgeShape}
                          size="xs"
                        />
                        <span>{rival.shortName}</span>
                        <span className="text-[9px] text-[#8FA4BE]">{isHome ? 'C' : 'F'}</span>
                      </span>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => openDeepAnalysis('calendar')}
                className="focus-ring inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[#6CC4F5] transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <span>Calendário</span>
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </footer>
        </article>

        {/* COLUNA DIREITA (5/12) — "COMO ESTOU?": PULSO VIVO DO CLUBE */}
        <aside
          aria-label="Pulso vivo do clube"
          className="p-surface flex h-full flex-col overflow-hidden lg:col-span-5 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-5"
        >
          <header className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5 [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8FA4BE]">
              Pulso do Clube
            </span>
            <button
              type="button"
              onClick={() => onNavigate('standings')}
              className="focus-ring inline-flex items-center gap-1 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:text-white"
            >
              <span>{sanitizeUiText(narrative.standings.zoneLabel)}</span>
              <ChevronRightIcon className="h-3.5 w-3.5 text-[#8FA4BE]" />
            </button>
          </header>

          <div className="flex flex-1 flex-col divide-y divide-white/[0.06]">
            {/* 1. Vestiário e Elenco */}
            <button
              type="button"
              onClick={() => onNavigate('squad')}
              className="focus-ring group flex w-full flex-1 items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03] [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#8FA4BE]">
                    Vestiário e Elenco
                  </span>
                  <StatusPill tone={narrative.dressingRoom.tone} size="xs">
                    {sanitizeUiText(narrative.dressingRoom.badge)}
                  </StatusPill>
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-lg font-bold leading-tight tabular-nums text-white [@media(orientation:landscape)_and_(max-height:540px)]:text-base">
                    OVR {avgOverall} · Moral {avgMorale}%
                  </span>
                  <span className="truncate text-[11px] text-[#8FA4BE] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                    {narrative.squad.urgentGapLabel
                      ? sanitizeUiText(narrative.squad.urgentGapLabel)
                      : blockedStarters.length > 0
                        ? `${blockedStarters.length} titular(es) impedido(s)`
                        : '11 titulares prontos'}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs leading-snug text-[#C6D4E5] [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
                  {sanitizeUiText(narrative.dressingRoom.headline)}
                </p>
              </div>
              <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#6F85A3] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white" />
            </button>

            {/* 2. Diretoria e Torcida */}
            <button
              type="button"
              onClick={() =>
                onNavigate('club', { clubTab: 'overview', clubOpsTab: 'board_press' })
              }
              className="focus-ring group flex w-full flex-1 items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03] [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#8FA4BE]">
                    Diretoria e Torcida
                  </span>
                  <StatusPill tone={narrative.boardAndFans.tone} size="xs">
                    {sanitizeUiText(narrative.boardAndFans.badge)}
                  </StatusPill>
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-lg font-bold leading-tight tabular-nums text-white [@media(orientation:landscape)_and_(max-height:540px)]:text-base">
                    Dir. {state.boardConfidence}% · Torc. {state.supporterConfidence}%
                  </span>
                  <span className="truncate text-[11px] text-[#8FA4BE] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                    {sanitizeUiText(narrative.boardAndFans.pressureLabel)}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs leading-snug text-[#C6D4E5] [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
                  {sanitizeUiText(narrative.boardAndFans.headline)}
                </p>
              </div>
              <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#6F85A3] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white" />
            </button>

            {/* 3. Saúde do Caixa */}
            <button
              type="button"
              onClick={() => onNavigate('club', { clubTab: 'finance', clubOpsTab: 'finance' })}
              className="focus-ring group flex w-full flex-1 items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03] [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#8FA4BE]">
                    Saúde do Caixa
                  </span>
                  <StatusPill tone={narrative.finance.tone} size="xs">
                    {sanitizeUiText(narrative.finance.badge)}
                  </StatusPill>
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                  <span
                    className="font-display text-lg font-bold leading-tight tabular-nums [@media(orientation:landscape)_and_(max-height:540px)]:text-base"
                    style={{ color: userClub.budget < 0 ? '#F87171' : '#FFFFFF' }}
                  >
                    {formatCurrencyShortBRL(userClub.budget)}
                  </span>
                  <span className="truncate text-[11px] tabular-nums text-[#8FA4BE] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                    Folha {formatCurrencyShortBRL(weeklyWages)}/sem ({narrative.finance.wageRatioPct}%)
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs leading-snug text-[#C6D4E5] [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
                  {sanitizeUiText(narrative.finance.headline)}
                </p>
              </div>
              <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#6F85A3] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white" />
            </button>

            {/* 4. Mercado e Janela */}
            <button
              type="button"
              onClick={() => onNavigate('club_ops', { clubOpsTab: 'transfers' })}
              className="focus-ring group flex w-full flex-1 items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03] [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#8FA4BE]">
                    Mercado e Janela
                  </span>
                  <StatusPill tone={narrative.market.isOpen ? 'positive' : 'neutral'} size="xs">
                    {narrative.market.isOpen ? 'Aberta' : 'Fechada'}
                  </StatusPill>
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-lg font-bold leading-tight text-white [@media(orientation:landscape)_and_(max-height:540px)]:text-base">
                    {sanitizeUiText(narrative.market.windowBadge)}
                  </span>
                  <span className="truncate text-[11px] tabular-nums text-[#8FA4BE] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                    {narrative.market.bosmanCandidatesCount} pré-contratos · {narrative.market.freeAgentsCount} livres
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-1 text-xs leading-snug text-[#C6D4E5] [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
                  {sanitizeUiText(narrative.market.headline)}
                </p>
              </div>
              <ChevronRightIcon className="h-4 w-4 shrink-0 text-[#6F85A3] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white" />
            </button>
          </div>
        </aside>
      </section>

      {/* ======================================================================
          4. FAIXA EDITORIAL DO DIA (Mundo Vivo abaixo da 1ª dobra)
          ====================================================================== */}
      <section
        aria-label="Jornal do Clube e Voz da Arquibancada"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start"
      >
        {/* Esquerda (6/12) — Jornal do Clube */}
        <article className="p-surface flex flex-col overflow-hidden lg:col-span-6">
          <header className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <InboxEnvelopeIcon className="h-4 w-4 shrink-0 text-[#8FA4BE]" aria-hidden />
              <h2 className="font-display text-base font-bold tracking-wide text-white">
                Jornal do Clube
              </h2>
              {unreadCount > 0 && (
                <StatusPill tone="positive" size="xs">
                  {unreadCount} novas
                </StatusPill>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('press', { pressTab: 'news', clubOpsTab: 'news' })}
              className="focus-ring inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[#6CC4F5] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <span>Abrir Imprensa</span>
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </header>

          {journalItems.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-[#8FA4BE]">
              Edição em aberto. Avance o calendário para receber relatórios da comissão, imprensa e diretoria.
            </div>
          ) : (
            <div className="flex flex-1 flex-col">
              {/* Lista das 3 últimas manchetes */}
              <div className="divide-y divide-white/[0.06] border-b border-white/[0.06] bg-black/15">
                {journalItems.map((item) => {
                  const active = selectedNewsItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedNewsId(item.id)}
                      className="focus-ring flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
                      style={
                        active
                          ? {
                              backgroundColor: 'rgba(255, 255, 255, 0.05)',
                              borderLeft: '2px solid var(--club-primary, #10B981)',
                            }
                          : { borderLeft: '2px solid transparent' }
                      }
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8FA4BE]">
                          {!item.read && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
                          )}
                          <span>{sanitizeUiText(item.category)}</span>
                        </div>
                        <div className="mt-0.5 truncate text-xs font-semibold text-white">
                          {sanitizeUiText(item.title)}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] tabular-nums text-[#8FA4BE]">
                        {formatCareerDate(item.day, state.seasonYear)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Leitura imediata da matéria selecionada */}
              {selectedNewsItem && (
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8FA4BE]">
                      <span className="text-[#CBD5E1]">
                        {sanitizeUiText(selectedNewsItem.category)} ·{' '}
                        {formatCareerDate(selectedNewsItem.day, state.seasonYear)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedNewsItem(selectedNewsItem)}
                        className="focus-ring inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-[#CBD5E1] transition-colors hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                      >
                        <ExpandViewIcon className="h-3 w-3" aria-hidden />
                        <span>Expandir</span>
                      </button>
                    </div>
                    <h3 className="mt-1.5 font-sans text-sm font-bold leading-snug text-white">
                      {sanitizeUiText(selectedNewsItem.title)}
                    </h3>
                    <p className="mt-1.5 line-clamp-4 text-xs leading-relaxed text-[#C6D4E5]">
                      {sanitizeUiText(selectedNewsItem.body)}
                    </p>
                  </div>

                  {(selectedNewsItem.category === 'transferencias' ||
                    selectedNewsItem.category === 'competicoes' ||
                    selectedNewsItem.category === 'imprensa') && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2.5">
                      {selectedNewsItem.category === 'transferencias' && (
                        <StateButton
                          variant="ghost"
                          size="sm"
                          onClick={() => onNavigate('club_ops', { clubOpsTab: 'transfers' })}
                        >
                          Ir ao Mercado
                        </StateButton>
                      )}
                      {selectedNewsItem.category === 'competicoes' && (
                        <StateButton
                          variant="ghost"
                          size="sm"
                          onClick={() => onNavigate('standings')}
                        >
                          Ver Tabela
                        </StateButton>
                      )}
                      {selectedNewsItem.category === 'imprensa' && (
                        <StateButton
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            onOpenImmersivePress
                              ? onOpenImmersivePress()
                              : onNavigate('press', { pressTab: 'press_room', clubOpsTab: 'board_press' })
                          }
                        >
                          Sala de Imprensa
                        </StateButton>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </article>

        {/* Direita (6/12) — Voz da Arquibancada */}
        <article className="p-surface flex flex-col overflow-hidden lg:col-span-6">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <PortraitAvatar
                seed={state.coach.avatarSeed ?? state.coach.name}
                name={state.coach.name}
                accentColor={userClub.colors.primary}
                appearance={state.coach.appearance}
                size={30}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display text-base font-bold leading-none tracking-wide text-white">
                    Voz da Arquibancada
                  </h2>
                  <StatusPill tone={narrative.boardAndFans.tone} size="xs">
                    {sanitizeUiText(narrative.boardAndFans.fanMoodLabel)}
                  </StatusPill>
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[10px] text-[#8FA4BE]">
                  <span className="font-semibold text-[#22C55E]">{coachHandle}</span>
                  <VerifiedCrestIcon
                    className="h-3 w-3 shrink-0 text-[#22C55E]"
                    aria-label="Perfil oficial do técnico"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openDeepAnalysis('social')}
              className="focus-ring inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[#6CC4F5] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <span>Ver tudo ({socialFeed.length})</span>
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </header>

          <div className="flex-1 px-4 py-3">
            {hotSocialPosts.length === 0 ? (
              <div className="flex h-full items-center justify-center py-6 text-center text-xs text-[#8FA4BE]">
                Ainda não há repercussão da arquibancada. Entre em campo ou movimente o mercado para agitar a torcida.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {hotSocialPosts.map((post) => renderSocialPostCard(post, true))}
              </div>
            )}
          </div>
        </article>
      </section>

      {/* ======================================================================
          5. CAMADA 3 — ANÁLISE DETALHADA EM 1 CLIQUE (Fechada por padrão)
          ====================================================================== */}
      <div ref={deepSectionRef}>
        <DeepAnalysisSection
          title="Análise Detalhada do Clube e Operações"
          summary={`Decisões (${decisionTableRows.length}) · Calendário · Rede Social (${socialFeed.length}) · Estrutura`}
          badge={
            decisionTableRows.length > 0 ? (
              <StatusPill tone="warning" size="xs">
                {decisionTableRows.length}{' '}
                {decisionTableRows.length === 1 ? 'pendência' : 'pendências'}
              </StatusPill>
            ) : showOnboardingInDeep ? (
              <StatusPill tone="info" size="xs">
                Primeiros Passos {onboardingChecklist.completedCount}/{onboardingChecklist.totalCount}
              </StatusPill>
            ) : undefined
          }
          defaultOpen={false}
          open={deepOpen}
          onOpenChange={setDeepOpen}
        >
          <SubTabStrip<DeepAnalysisTabId>
            ariaLabel="Seções da Análise Detalhada"
            activeId={deepTab}
            onChange={setDeepTab}
            items={[
              {
                id: 'decisions',
                label: 'Central de Decisões',
                count: decisionTableRows.length,
                icon: <AlertTriangleIcon className="h-3.5 w-3.5" />,
              },
              {
                id: 'calendar',
                label: 'Calendário e Janelas',
                icon: <CalendarMatchIcon className="h-3.5 w-3.5" />,
              },
              {
                id: 'social',
                label: 'Rede Social Completa',
                count: socialFeed.length,
                icon: <SocialFeedIcon className="h-3.5 w-3.5" />,
              },
              {
                id: 'club_details',
                label: 'Estrutura, Comissão e Rodada',
                icon: <ClubOfficeIcon className="h-3.5 w-3.5" />,
              },
            ]}
          />

          <div className="mt-3.5">
            {/* ABA 1: CENTRAL DE DECISÕES + PRIMEIROS PASSOS */}
            {deepTab === 'decisions' && (
              <div className="space-y-4">
                {showOnboardingInDeep && (
                  <section
                    aria-label="Primeiros Passos da Carreira"
                    className="stadium-subcard p-3 sm:p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <h3 className="font-sans font-bold text-white">
                            Primeiros Passos da Carreira
                          </h3>
                          <span className="text-[#8FA4BE]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold tabular-nums text-[#22C55E]">
                            {onboardingChecklist.completedCount}/{onboardingChecklist.totalCount}{' '}
                            concluídos
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#9EB2C9]">
                          Siga os passos da primeira semana e da primeira janela. O guia fecha ao concluir tudo.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div
                          role="tablist"
                          aria-label="Fases dos Primeiros Passos"
                          className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/25 p-0.5"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={onboardingTab === 'week_1'}
                            onClick={() => setOnboardingTab('week_1')}
                            className={`focus-ring min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-0 ${
                              onboardingTab === 'week_1'
                                ? 'bg-[#2E7CF6] text-white'
                                : 'text-[#9EB2C9] hover:text-white'
                            }`}
                          >
                            1ª Semana ({onboardingChecklist.week1Completed}/
                            {onboardingChecklist.week1Total})
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={onboardingTab === 'transfer_window'}
                            onClick={() => setOnboardingTab('transfer_window')}
                            className={`focus-ring min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-0 ${
                              onboardingTab === 'transfer_window'
                                ? 'bg-[#2E7CF6] text-white'
                                : 'text-[#9EB2C9] hover:text-white'
                            }`}
                          >
                            1ª Janela ({onboardingChecklist.windowCompleted}/
                            {onboardingChecklist.windowTotal})
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOnboardingDismissed(true);
                            onDismissOnboarding?.();
                          }}
                          aria-label="Ocultar guia inicial"
                          className="focus-ring inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8FA4BE] transition-colors hover:bg-white/[0.1] hover:text-white"
                        >
                          <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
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
                            title={sanitizeUiText(step.hint)}
                            onClick={() => onNavigate(step.targetScreen, step.navigationIntent)}
                            className="focus-ring flex min-h-[42px] items-center justify-between gap-2.5 rounded-[9px] border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-left transition-colors hover:border-white/20 hover:bg-white/[0.05] sm:min-h-0"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {step.done ? (
                                <CheckCircleIcon
                                  className="h-4 w-4 shrink-0 text-[#22C55E]"
                                  aria-hidden
                                />
                              ) : (
                                <StepCircleIcon
                                  className="h-4 w-4 shrink-0 text-[#8399B5]"
                                  aria-hidden
                                />
                              )}
                              <div className="min-w-0">
                                <div
                                  className={`truncate text-xs font-semibold ${
                                    step.done ? 'text-[#8399B5] line-through' : 'text-white'
                                  }`}
                                >
                                  {sanitizeUiText(step.label)}
                                </div>
                                <div className="truncate text-[10px] text-[#8399B5]">
                                  {step.done ? 'Concluído' : sanitizeUiText(step.ctaLabel)}
                                </div>
                              </div>
                            </div>
                          </button>
                        ))}
                    </div>
                  </section>
                )}

                {decisionTableRows.length === 0 ? (
                  <div className="py-5 text-center text-xs text-[#8FA4BE]">
                    Nenhuma pendência aberta na Central de Decisões. Tudo pronto para seguir a temporada.
                  </div>
                ) : (
                  <>
                    <ul className="space-y-2 md:hidden" aria-label="Decisões pendentes do clube">
                      {decisionTableRows.map((r) => (
                        <li
                          key={r.id}
                          className="rounded-lg border border-white/10 bg-[#0A1628]/90 p-3 text-xs [&>button]:mt-2.5 [&>button]:w-full"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className={`font-bold ${decisionPriorityColor(r.priority)}`}>
                              {r.priority}
                            </span>
                            <span className="tabular-nums text-[#FFC53D]">{r.deadline}</span>
                          </div>
                          <div className="mt-1 text-sm font-semibold text-white">
                            {sanitizeUiText(r.pendency)}
                          </div>
                          <div className="mt-0.5 text-[#9EB2C9]">{sanitizeUiText(r.detail)}</div>
                          <div className="mt-1 text-[#C6D4E5]">
                            Impacto: {sanitizeUiText(r.impact)}
                          </div>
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
                        maxHeightClass="max-h-[300px]"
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
                                  <div className="font-semibold text-white">
                                    {sanitizeUiText(r.pendency)}
                                  </div>
                                  <div className="text-[11px] text-[#9EB2C9]">
                                    {sanitizeUiText(r.detail)}
                                  </div>
                                </div>
                              ),
                            },
                            {
                              id: 'impact',
                              label: 'Impacto',
                              essential: false,
                              sortable: false,
                              render: (r) => (
                                <span className="text-[#C6D4E5]">{sanitizeUiText(r.impact)}</span>
                              ),
                            },
                            {
                              id: 'deadline',
                              label: 'Prazo',
                              essential: true,
                              sortable: false,
                              render: (r) => (
                                <span className="font-semibold tabular-nums text-[#FFC53D]">
                                  {sanitizeUiText(r.deadline)}
                                </span>
                              ),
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
                  </>
                )}
              </div>
            )}

            {/* ABA 2: CALENDÁRIO E JANELAS */}
            {deepTab === 'calendar' && (
              <SeasonCalendarPanel state={state} onNavigate={onNavigate} />
            )}

            {/* ABA 3: REDE SOCIAL COMPLETA */}
            {deepTab === 'social' && (
              <div className="space-y-3">
                <div className="stadium-subcard flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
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
                          {sanitizeUiText(state.coach.name)}
                        </span>
                        <VerifiedCrestIcon
                          className="h-3.5 w-3.5 shrink-0 text-[#22C55E]"
                          aria-label="Perfil oficial do técnico"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#8FA4BE]">
                        <span className="font-semibold text-[#22C55E]">{coachHandle}</span>
                        <span>·</span>
                        <span className="truncate">Técnico · {userClub.shortName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums text-[#8FA4BE]">
                    <span>
                      <strong className="text-white">
                        {socialFeed.filter((p) => p.likedByUser).length}
                      </strong>{' '}
                      curtidos
                    </span>
                    <span>
                      <strong className="text-white">
                        {socialFeed.filter((p) => p.savedByUser).length}
                      </strong>{' '}
                      salvos
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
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
                        className={`focus-ring min-h-[34px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          socialFilter === id
                            ? 'border-white/20 bg-white/[0.08] text-white'
                            : 'border-white/10 text-[#8FA4BE] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#8FA4BE]">
                    Curtir atletas anima o vestiário; responder à torcida mexe na confiança.
                  </p>
                </div>

                {visibleSocialPosts.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#8FA4BE]">
                    {socialFeed.length === 0
                      ? 'Ainda não há repercussão da torcida. Avance o calendário ou entre em campo.'
                      : socialFilter === 'salvos'
                        ? 'Nenhuma publicação salva. Salve uma cobrança para acompanhar depois.'
                        : 'Nenhuma cobrança no momento. A torcida está acompanhando o trabalho.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {visibleSocialPosts.slice(0, 16).map((post) => renderSocialPostCard(post, false))}
                  </div>
                )}
              </div>
            )}

            {/* ABA 4: ESTRUTURA, COMISSÃO E RODADA */}
            {deepTab === 'club_details' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                  {/* Estrutura (Estádio, CT, Médico, Base) */}
                  <div className="stadium-subcard p-3.5 lg:col-span-7">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 font-sans text-xs font-bold uppercase tracking-[0.1em] text-[#CBD5E1]">
                        <ClubOfficeIcon className="h-3.5 w-3.5 text-[#8FA4BE]" />
                        <span>Infraestrutura do Clube</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('club', { clubTab: 'infrastructure', clubOpsTab: 'finance' })
                        }
                        className="focus-ring inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#6CC4F5] hover:text-white"
                      >
                        <span>Expandir obras</span>
                        <ChevronRightIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {(
                        [
                          { label: 'Estádio', lvl: facilities.stadiumLevel },
                          { label: 'CT', lvl: facilities.ctLevel },
                          { label: 'Médico', lvl: facilities.medicalLevel },
                          { label: 'Base', lvl: facilities.youthLevel },
                        ] as const
                      ).map((fac) => (
                        <div
                          key={fac.label}
                          className="rounded-[9px] border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px]">
                            <span className="font-medium text-[#8FA4BE]">{fac.label}</span>
                            <span className="font-display text-base font-bold leading-none tabular-nums text-white">
                              {fac.lvl}
                              <span className="text-[#6F85A3]">/5</span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${(fac.lvl / 5) * 100}%`,
                                backgroundColor: 'var(--club-primary, #10B981)',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Comissão Técnica e Resumo da Campanha */}
                  <div className="stadium-subcard flex flex-col justify-between gap-3 p-3.5 lg:col-span-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 font-sans text-xs font-bold uppercase tracking-[0.1em] text-[#CBD5E1]">
                          <StandingsTableIcon className="h-3.5 w-3.5 text-[#8FA4BE]" />
                          <span>Campanha e Comissão</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => onNavigate('club_ops', { clubOpsTab: 'staff' })}
                          className="focus-ring inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#6CC4F5] hover:text-white"
                        >
                          <span>Comissão</span>
                          <ChevronRightIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                            Comissão Técnica
                          </div>
                          <div className="mt-0.5 font-semibold tabular-nums text-white">
                            {staffCount > 0 ? `${staffCount} profissionais` : 'Padrão do clube'}
                          </div>
                        </div>
                        <div className="rounded-[9px] border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                            Aprov. · SG
                          </div>
                          <div className="mt-0.5 font-semibold tabular-nums text-white">
                            {winRatePct !== null ? `${winRatePct}%` : '—'}{' '}
                            <span className="text-[#8FA4BE]">·</span>{' '}
                            <span
                              style={{
                                color:
                                  goalDiff > 0
                                    ? '#22C55E'
                                    : goalDiff < 0
                                      ? '#F87171'
                                      : '#CBD5E1',
                              }}
                            >
                              {goalDiff > 0 ? `+${goalDiff}` : goalDiff}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px] tabular-nums text-[#9EB2C9]">
                      <span>
                        {playedMatches} J · {userRow?.won ?? 0}V {userRow?.drawn ?? 0}E{' '}
                        {userRow?.lost ?? 0}D (GP {userRow?.goalsFor ?? 0} · GC{' '}
                        {userRow?.goalsAgainst ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('standings')}
                        className="focus-ring shrink-0 font-semibold text-[#6CC4F5] hover:text-white"
                      >
                        Tabela ›
                      </button>
                    </div>
                  </div>
                </div>

                {/* Partidas da Rodada */}
                {roundTickerFixtures.length > 0 && (
                  <div className="stadium-subcard px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] tabular-nums text-[#8FA4BE]">
                        <MatchWhistleIcon className="h-3.5 w-3.5" />
                        <span>Partidas da Rodada {roundTickerFixtures[0].round}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('standings')}
                        className="focus-ring text-[11px] font-semibold text-[#6CC4F5] hover:text-white"
                      >
                        Ver classificação ›
                      </button>
                    </div>
                    <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                      {roundTickerFixtures.map((fix) => {
                        const h = clubMap.get(fix.homeClubId);
                        const a = clubMap.get(fix.awayClubId);
                        if (!h || !a) return null;
                        return (
                          <div
                            key={fix.id}
                            className="flex items-center justify-between gap-2 rounded-[8px] border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-[11px] tabular-nums"
                          >
                            <span className="flex min-w-0 items-center gap-1.5 font-semibold text-white">
                              <ClubCrest
                                shortName={h.shortName}
                                colors={h.colors}
                                pattern={h.badgePattern}
                                shape={h.badgeShape}
                                size="xs"
                              />
                              <span className="truncate">{h.shortName}</span>
                            </span>
                            <span className="shrink-0 font-display text-sm font-bold text-[#9EB2C9]">
                              {fix.played ? `${fix.homeGoals}–${fix.awayGoals}` : 'vs'}
                            </span>
                            <span className="flex min-w-0 items-center justify-end gap-1.5 font-semibold text-white">
                              <span className="truncate">{a.shortName}</span>
                              <ClubCrest
                                shortName={a.shortName}
                                colors={a.colors}
                                pattern={a.badgePattern}
                                shape={a.badgeShape}
                                size="xs"
                              />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </DeepAnalysisSection>
      </div>

      {/* ======================================================================
          MODAL DE LEITURA LIMPA PARA NOTÍCIA EXPANDIDA (90dvh em mobile)
          ====================================================================== */}
      {expandedNewsItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={sanitizeUiText(expandedNewsItem.title)}
          onClick={() => setExpandedNewsItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="stadium-panel flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0A111F] shadow-2xl"
            style={{ borderTop: `2px solid ${userClub.colors.primary}` }}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-2.5 sm:px-5 sm:py-3.5">
              <div className="flex min-w-0 items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em] text-[#8FA4BE]">
                <InboxEnvelopeIcon className="h-3.5 w-3.5 shrink-0 text-[#10B981]" aria-hidden />
                <span className="truncate font-semibold text-[#CBD5E1]">
                  {sanitizeUiText(expandedNewsItem.category)}
                </span>
                <span>·</span>
                <span className="shrink-0 tabular-nums">
                  {formatCareerDate(expandedNewsItem.day, state.seasonYear)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setExpandedNewsItem(null)}
                aria-label="Fechar mensagem"
                className="focus-ring inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[9px] border border-white/10 bg-white/[0.05] p-1 text-[#8FA4BE] transition-colors hover:bg-white/[0.12] hover:text-white active:scale-[0.97]"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="game-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-5">
              <h3 className="font-sans text-base font-bold tracking-tight text-white sm:text-lg">
                {sanitizeUiText(expandedNewsItem.title)}
              </h3>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#D9E2EA] sm:mt-3">
                {sanitizeUiText(expandedNewsItem.body)}
              </p>
            </div>
            <div className="flex shrink-0 items-center justify-end border-t border-white/[0.08] bg-black/25 px-4 py-2.5 sm:px-5 sm:py-3">
              <button
                type="button"
                onClick={() => setExpandedNewsItem(null)}
                className="focus-ring min-h-[40px] rounded-lg border border-white/15 bg-white/[0.08] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.15] active:scale-[0.97]"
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
