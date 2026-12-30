import { useEffect, useMemo, useState } from 'react';
import { buildClubNarrativeSnapshot } from '../../game/careerNarrativeEngine';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import { resolvePlayer3DAppearance } from '../../game/playerAppearance';
import { getUserClub } from '../../game/simulationLoop';
import { buildCoachSocialHandle, socialQuickReplies } from '../../game/socialNetwork';
import type {
  Club,
  GameState,
  NewsCategory,
  NewsItem,
  ScreenId,
  SocialPost,
} from '../../game/types';
import { formatCareerDate } from '../../game/worldGenerator';
import {
  ClimateStatusBadge,
  DeepAnalysisSection,
  EmptyStateCard,
  NarrativeBanner,
  StateButton,
  StatusPill,
  SubTabStrip,
  type PranchetaTone,
  type SubTabItem,
} from '../ui/PranchetaUI';
import { ClubCrest } from './ClubCrest';
import { PortraitAvatar, type PortraitAppearance } from './PortraitAvatar';
import {
  BookmarkTagIcon,
  BroadcastScreenIcon,
  ChevronRightIcon,
  CloseCrossIcon,
  DoubleCheckIcon,
  HeartLikeIcon,
  InboxEnvelopeIcon,
  MedicalCrossIcon,
  PressMicIcon,
  ReplyBubbleIcon,
  RepostArrowsIcon,
  SendPaperIcon,
  SocialFeedIcon,
  StandingsTableIcon,
  TacticsBoardIcon,
  TransferArrowsIcon,
  VerifiedCrestIcon,
} from './PranchetaIcons';

export type PressTabId = 'news' | 'social' | 'press_room';

export interface PressHubViewProps {
  state: GameState;
  initialIntent?: (ScreenNavigationIntent & { nonce: number }) | null;
  onNavigate: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onMarkNewsRead: () => void;
  onAnswerPress: (optionId: string) => void;
  onOpenImmersivePress?: () => void;
  onInteractSocialPost?: (
    postId: string,
    action: 'like' | 'save' | 'repost' | 'reply',
    replyText?: string
  ) => void;
}

type NewsFilterId =
  | 'all'
  | 'clube'
  | 'transferencias'
  | 'competicoes'
  | 'imprensa'
  | 'diretoria'
  | 'lesoes'
  | 'torcida';

type SocialFilterId = 'todos' | 'cobrancas' | 'salvos';

const NEWS_FILTER_ITEMS: ReadonlyArray<{ id: NewsFilterId; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'clube', label: 'Clube' },
  { id: 'transferencias', label: 'Mercado' },
  { id: 'competicoes', label: 'Competições' },
  { id: 'imprensa', label: 'Imprensa' },
  { id: 'diretoria', label: 'Diretoria' },
  { id: 'lesoes', label: 'Lesões' },
  { id: 'torcida', label: 'Torcida' },
];

const NEWS_CATEGORY_META: Record<
  NewsCategory,
  { label: string; tone: PranchetaTone }
> = {
  clube: { label: 'Clube', tone: 'club' },
  transferencias: { label: 'Mercado', tone: 'info' },
  competicoes: { label: 'Competições', tone: 'club' },
  selecao: { label: 'Seleção', tone: 'info' },
  imprensa: { label: 'Imprensa', tone: 'warning' },
  diretoria: { label: 'Diretoria', tone: 'warning' },
  lesoes: { label: 'Lesões', tone: 'danger' },
  torcida: { label: 'Torcida', tone: 'positive' },
};

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

function toPortraitHairStyle(hairStyle: string): PortraitAppearance['hairStyle'] {
  if (hairStyle === 'moicano' || hairStyle === 'topete') return 'moicano';
  if (hairStyle === 'preso' || hairStyle === 'trancas' || hairStyle === 'longo_faixa') {
    return 'preso';
  }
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

function formatSignedDelta(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

function deltaTone(value: number): PranchetaTone {
  if (value > 0) return 'positive';
  if (value < 0) return 'danger';
  return 'neutral';
}

function matchesNewsFilter(item: NewsItem, filter: NewsFilterId): boolean {
  if (filter === 'all') return true;
  if (filter === 'competicoes') {
    return item.category === 'competicoes' || item.category === 'selecao';
  }
  return item.category === filter;
}

export function PressHubView({
  state,
  initialIntent,
  onNavigate,
  onMarkNewsRead,
  onAnswerPress,
  onOpenImmersivePress,
  onInteractSocialPost,
}: PressHubViewProps) {
  const [activeTab, setActiveTab] = useState<PressTabId>(
    () => initialIntent?.pressTab ?? 'news'
  );
  const [newsFilter, setNewsFilter] = useState<NewsFilterId>('all');
  const [selectedNewsId, setSelectedNewsId] = useState<string | null>(null);

  const [socialFilter, setSocialFilter] = useState<SocialFilterId>('todos');
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [replyingPostId, setReplyingPostId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  useEffect(() => {
    if (initialIntent?.pressTab) {
      setActiveTab(initialIntent.pressTab);
    }
  }, [initialIntent?.nonce, initialIntent?.pressTab]);

  const userClub = useMemo(() => getUserClub(state), [state]);
  const narrative = useMemo(() => buildClubNarrativeSnapshot(state), [state]);
  const coachHandle = useMemo(
    () => buildCoachSocialHandle(state.coach.name),
    [state.coach.name]
  );

  const clubMap = useMemo(() => {
    const map = new Map<string, Club>();
    for (const club of state.clubs) {
      map.set(club.id, club);
    }
    return map;
  }, [state.clubs]);

  const allNews = useMemo(
    () =>
      [...(state.news ?? [])].sort(
        (a, b) => b.day - a.day || Number(a.read) - Number(b.read)
      ),
    [state.news]
  );

  const unreadNewsCount = useMemo(
    () => allNews.filter((item) => !item.read).length,
    [allNews]
  );

  const filteredNews = useMemo(
    () => allNews.filter((item) => matchesNewsFilter(item, newsFilter)),
    [allNews, newsFilter]
  );

  const selectedNews = useMemo(() => {
    if (filteredNews.length === 0) return null;
    if (selectedNewsId) {
      const found = filteredNews.find((item) => item.id === selectedNewsId);
      if (found) return found;
    }
    return filteredNews[0];
  }, [filteredNews, selectedNewsId]);

  const socialFeed = useMemo(
    () => [...(state.socialFeed ?? [])].sort((a, b) => b.day - a.day),
    [state.socialFeed]
  );

  const socialStats = useMemo(() => {
    let positive = 0;
    let neutral = 0;
    let critical = 0;
    let saved = 0;
    for (const post of socialFeed) {
      if (post.sentiment === 'positivo') positive += 1;
      else if (post.sentiment === 'critico') critical += 1;
      else neutral += 1;
      if (post.savedByUser) saved += 1;
    }
    return { positive, neutral, critical, saved };
  }, [socialFeed]);

  const trendingTopics = useMemo(() => {
    const bucket = new Map<
      string,
      { tag: string; count: number; latestDay: number; criticalCount: number; positiveCount: number }
    >();
    for (const post of socialFeed) {
      const rawTag = sanitizeUiText(post.tag).trim();
      if (!rawTag) continue;
      const normalized = rawTag.replace(/^#/, '');
      if (!normalized) continue;
      const key = normalized.toLowerCase();
      const existing = bucket.get(key);
      if (existing) {
        existing.count += 1;
        existing.latestDay = Math.max(existing.latestDay, post.day);
        if (post.sentiment === 'critico') existing.criticalCount += 1;
        if (post.sentiment === 'positivo') existing.positiveCount += 1;
      } else {
        bucket.set(key, {
          tag: normalized,
          count: 1,
          latestDay: post.day,
          criticalCount: post.sentiment === 'critico' ? 1 : 0,
          positiveCount: post.sentiment === 'positivo' ? 1 : 0,
        });
      }
    }
    return [...bucket.values()]
      .sort(
        (a, b) =>
          b.count - a.count ||
          b.latestDay - a.latestDay ||
          a.tag.localeCompare(b.tag, 'pt-BR')
      )
      .slice(0, 6);
  }, [socialFeed]);

  const filteredSocialFeed = useMemo(() => {
    return socialFeed.filter((post) => {
      if (socialFilter === 'cobrancas' && post.sentiment !== 'critico') return false;
      if (socialFilter === 'salvos' && !post.savedByUser) return false;
      if (activeTagFilter) {
        const postTag = sanitizeUiText(post.tag).trim().replace(/^#/, '').toLowerCase();
        if (postTag !== activeTagFilter.toLowerCase()) return false;
      }
      return true;
    });
  }, [socialFeed, socialFilter, activeTagFilter]);

  const pressHistoryItems = useMemo(() => {
    return allNews
      .filter(
        (item) =>
          item.category === 'imprensa' ||
          /coletiva|declara|entrevista|imprensa/i.test(`${item.title} ${item.body}`)
      )
      .slice(0, 8);
  }, [allNews]);

  const coachPortraitAppearance: PortraitAppearance | undefined = state.coach.appearance
    ? {
        skinTone: state.coach.appearance.skinTone,
        faceShape: state.coach.appearance.faceShape,
        hairStyle: state.coach.appearance.hairStyle,
        hairColor: state.coach.appearance.hairColor,
        beardStyle: state.coach.appearance.beardStyle,
        eyeStyle: state.coach.appearance.eyeStyle,
        eyeColor: state.coach.appearance.eyeColor,
        mouthStyle: state.coach.appearance.mouthStyle,
        bodyType: state.coach.appearance.bodyType,
        outfit: state.coach.appearance.outfit,
        tattooStyle: state.coach.appearance.tattooStyle,
      }
    : undefined;

  const attendancePct = narrative.boardAndFans.attendanceImpactPct;

  const subTabs: ReadonlyArray<SubTabItem<PressTabId>> = [
    {
      id: 'news',
      label: 'Jornal e Bastidores',
      count: unreadNewsCount,
      icon: <InboxEnvelopeIcon className="h-3.5 w-3.5" aria-hidden />,
    },
    {
      id: 'social',
      label: 'Arquibancada Social',
      count: socialFeed.length,
      icon: <SocialFeedIcon className="h-3.5 w-3.5" aria-hidden />,
    },
    {
      id: 'press_room',
      label: 'Sala de Coletivas',
      count: state.pendingPress ? 1 : 0,
      icon: <PressMicIcon className="h-3.5 w-3.5" aria-hidden />,
    },
  ];

  const renderContextualArticleCtas = (article: NewsItem) => {
    const primaryAction = (() => {
      if (article.category === 'transferencias') {
        return {
          label: 'Abrir Mercado',
          icon: <TransferArrowsIcon className="h-3.5 w-3.5" aria-hidden />,
          onClick: () => onNavigate('club_ops', { clubOpsTab: 'transfers' }),
        };
      }
      if (article.category === 'competicoes' || article.category === 'selecao') {
        return {
          label: 'Ver Classificação',
          icon: <StandingsTableIcon className="h-3.5 w-3.5" aria-hidden />,
          onClick: () =>
            onNavigate('world', {
              worldTab: article.category === 'selecao' ? 'national_team' : 'standings',
            }),
        };
      }
      if (article.category === 'imprensa' && state.pendingPress && onOpenImmersivePress) {
        return {
          label: 'Abrir Sala de Coletiva 3D',
          icon: <PressMicIcon className="h-3.5 w-3.5" aria-hidden />,
          onClick: onOpenImmersivePress,
        };
      }
      if (article.category === 'lesoes') {
        return {
          label: 'Ajustar Tática',
          icon: <TacticsBoardIcon className="h-3.5 w-3.5" aria-hidden />,
          onClick: () => onNavigate('tactics'),
        };
      }
      if (article.category === 'torcida') {
        return {
          label: 'Ver Arquibancada Social',
          icon: <SocialFeedIcon className="h-3.5 w-3.5" aria-hidden />,
          onClick: () => setActiveTab('social'),
        };
      }
      return {
        label: 'Ajustar Tática',
        icon: <TacticsBoardIcon className="h-3.5 w-3.5" aria-hidden />,
        onClick: () => onNavigate('tactics'),
      };
    })();

    const paperGhostBtnClass =
      '!border-[#1C1E1C]/25 !bg-[#1C1E1C]/[0.06] !text-[#1C1E1C] hover:!bg-[#1C1E1C]/[0.14] hover:!text-[#1C1E1C]';

    return (
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#1C1E1C]/15 pt-4">
        <StateButton
          variant="primary"
          size="sm"
          icon={primaryAction.icon}
          rightIcon={<ChevronRightIcon className="h-3.5 w-3.5" aria-hidden />}
          onClick={primaryAction.onClick}
        >
          {primaryAction.label}
        </StateButton>

        {article.category !== 'transferencias' && (
          <StateButton
            variant="ghost"
            size="sm"
            className={paperGhostBtnClass}
            icon={<TransferArrowsIcon className="h-3.5 w-3.5" aria-hidden />}
            onClick={() => onNavigate('club_ops', { clubOpsTab: 'transfers' })}
          >
            Abrir Mercado
          </StateButton>
        )}

        {article.category !== 'competicoes' && article.category !== 'selecao' && (
          <StateButton
            variant="ghost"
            size="sm"
            className={paperGhostBtnClass}
            icon={<StandingsTableIcon className="h-3.5 w-3.5" aria-hidden />}
            onClick={() => onNavigate('world', { worldTab: 'standings' })}
          >
            Ver Classificação
          </StateButton>
        )}

        {article.category === 'lesoes' && (
          <StateButton
            variant="ghost"
            size="sm"
            className={paperGhostBtnClass}
            icon={<MedicalCrossIcon className="h-3.5 w-3.5" aria-hidden />}
            onClick={() => onNavigate('squad', { squadFilter: 'INJURED' })}
          >
            Departamento Médico
          </StateButton>
        )}

        {state.pendingPress &&
          onOpenImmersivePress &&
          primaryAction.label !== 'Abrir Sala de Coletiva 3D' && (
            <StateButton
              variant="match"
              size="sm"
              icon={<PressMicIcon className="h-3.5 w-3.5" aria-hidden />}
              onClick={onOpenImmersivePress}
            >
              Abrir Sala de Coletiva 3D
            </StateButton>
          )}
      </div>
    );
  };

  const renderSocialPostCard = (post: SocialPost) => {
    const authorLabel =
      post.authorType === 'torcedor'
        ? 'Torcedor'
        : post.authorType === 'jogador'
          ? 'Jogador'
          : post.authorType === 'midia'
            ? 'Imprensa'
            : 'Clube';

    const sentimentTone: PranchetaTone =
      post.sentiment === 'positivo'
        ? 'positive'
        : post.sentiment === 'critico'
          ? 'danger'
          : 'neutral';
    const sentimentLabel =
      post.sentiment === 'positivo'
        ? 'Positivo'
        : post.sentiment === 'critico'
          ? 'Cobrança'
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
    const cleanTag = sanitizeUiText(post.tag).trim().replace(/^#/, '');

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
        className="p-surface flex flex-col justify-between p-3.5 text-xs transition-colors hover:border-white/[0.14] sm:p-4"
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
                    {sanitizeUiText(post.authorName)}
                  </span>
                  {post.verified && (
                    <VerifiedCrestIcon
                      className="h-3.5 w-3.5 shrink-0 text-[#6CC4F5]"
                      aria-label="Conta verificada"
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-[#8FA4BE]">
                  <span className="truncate">{formattedHandle}</span>
                  <span>·</span>
                  <span className="shrink-0 font-medium">{authorLabel}</span>
                  <span>·</span>
                  <span className="shrink-0 tabular-nums">
                    {formatCareerDate(post.day, state.seasonYear)}
                  </span>
                </div>
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center rounded-[2px] border-l-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] ${
                sentimentTone === 'positive'
                  ? 'border-[#2EA043] bg-[#2EA043]/15 text-[#4ADE80]'
                  : sentimentTone === 'danger'
                    ? 'border-[#C95A5A] bg-[#C95A5A]/15 text-[#FCA5A5]'
                    : 'border-[#9EA6A0] bg-white/[0.06] text-[#CBD5E1]'
              }`}
            >
              {sentimentLabel}
            </span>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#E2E8F0] sm:text-[13px]">
            {sanitizeUiText(post.text)}
          </p>

          {(post.contextLine || cleanTag) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[#8FA4BE]">
              {post.contextLine && (
                <span className="font-medium">{sanitizeUiText(post.contextLine)}</span>
              )}
              {cleanTag && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveTagFilter((prev) =>
                      prev?.toLowerCase() === cleanTag.toLowerCase() ? null : cleanTag
                    )
                  }
                  className="focus-ring rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#5B9BD5] bg-[#141716] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#93C5FD] transition-colors hover:bg-white/[0.06]"
                >
                  #{cleanTag}
                </button>
              )}
            </div>
          )}

          {post.mediaCard && (
            <div
              className="relative mt-3 overflow-hidden rounded-[10px] border border-white/15 p-3 shadow-md"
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
                <div className="relative z-10 mt-2 flex items-center justify-between gap-2 rounded-[9px] border border-white/15 bg-black/65 px-3 py-2">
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
                    <div className="font-display text-base font-bold uppercase leading-tight tracking-wide text-white drop-shadow sm:text-lg">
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
              className="mt-2.5 rounded-[9px] border border-white/[0.08] bg-black/35 px-3 py-2"
              style={{ borderLeft: `2px solid ${userClub.colors.primary}` }}
            >
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="font-semibold text-white">
                  {sanitizeUiText(state.coach.name)}
                </span>
                <span className="text-[#10B981]">
                  {post.userReplyHandle ?? coachHandle}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#E2E8F0]">
                {sanitizeUiText(post.userReply)}
              </p>
            </div>
          )}

          {isReplying && (
            <div className="mt-2.5 space-y-2 rounded-[9px] border border-white/12 bg-black/45 p-2.5">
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
                  className="focus-ring rounded p-0.5 text-[#8FA4BE] hover:text-white"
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
                    className="focus-ring rounded-md border border-white/12 bg-white/[0.05] px-2.5 py-1 text-left text-[11px] text-[#CBD5E1] transition-colors hover:border-[#10B981]/50 hover:bg-[#10B981]/15 hover:text-white"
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
                  className="focus-ring flex-1 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-[11px] text-white placeholder-[#64748B]"
                />
                <button
                  type="submit"
                  disabled={!replyDraft.trim()}
                  className="focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-[11px] font-bold text-[#04120B] transition-opacity disabled:opacity-40"
                >
                  <SendPaperIcon className="h-3 w-3" aria-hidden />
                  <span>Enviar</span>
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-[#8FA4BE]">
          <div className="flex flex-wrap items-center gap-1 tabular-nums">
            <button
              type="button"
              onClick={() => onInteractSocialPost?.(post.id, 'like')}
              aria-pressed={Boolean(post.likedByUser)}
              className="focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-white/[0.06]"
              style={{ color: post.likedByUser ? '#EF4444' : '#8FA4BE' }}
              title="Curtir"
            >
              <HeartLikeIcon
                className="h-3.5 w-3.5"
                filled={Boolean(post.likedByUser)}
                aria-hidden
              />
              <span>{post.likes.toLocaleString('pt-BR')}</span>
            </button>

            <button
              type="button"
              onClick={() => onInteractSocialPost?.(post.id, 'repost')}
              aria-pressed={Boolean(post.repostedByUser)}
              className="focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-white/[0.06]"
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
              className="focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-white/[0.06]"
              style={{ color: isReplying || post.userReply ? '#38BDF8' : '#8FA4BE' }}
              title={`Responder como ${coachHandle}`}
            >
              <ReplyBubbleIcon className="h-3.5 w-3.5" aria-hidden />
              <span>{post.replies.toLocaleString('pt-BR')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onInteractSocialPost?.(post.id, 'save')}
            aria-pressed={Boolean(post.savedByUser)}
            className="focus-ring inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-white/[0.06]"
            style={{ color: post.savedByUser ? '#FFC53D' : '#8FA4BE' }}
            title={post.savedByUser ? 'Salvo nos favoritos' : 'Salvar post'}
          >
            <BookmarkTagIcon
              className="h-3.5 w-3.5"
              filled={Boolean(post.savedByUser)}
              aria-hidden
            />
            <span>{post.savedByUser ? 'Salvo' : 'Salvar'}</span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-3 sm:space-y-4">
      {/* Topo Editorial: Filete 3px + Título + Narrativa Viva + Status da Torcida */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-stretch gap-3">
          <span
            aria-hidden="true"
            className="w-[3px] shrink-0 rounded-[1px]"
            style={{ backgroundColor: 'var(--club-primary, #22C55E)' }}
          />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[var(--color-text-primary)] sm:text-[30px]">
              Imprensa e Arquibancada
            </h1>
            <p className="mt-1 line-clamp-2 text-xs leading-snug text-[var(--color-text-secondary)] sm:text-[13px]">
              {sanitizeUiText(narrative.boardAndFans.headline)}
            </p>
          </div>
        </div>

        <ClimateStatusBadge
          moodLabel={sanitizeUiText(narrative.boardAndFans.fanMoodLabel)}
          attendancePct={attendancePct}
          tone={narrative.boardAndFans.tone}
        />
      </header>

      {/* Sub-abas Editoriais */}
      <SubTabStrip
        items={subTabs}
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel="Seções de Imprensa e Arquibancada"
        rightSlot={
          state.pendingPress && activeTab !== 'press_room' ? (
            <StateButton
              variant="match"
              size="sm"
              icon={<PressMicIcon className="h-3.5 w-3.5" aria-hidden />}
              onClick={() => setActiveTab('press_room')}
            >
              Coletiva pendente
            </StateButton>
          ) : undefined
        }
      />

      {/* ABA 1: JORNAL E BASTIDORES (Master-Detail 5:7) */}
      {activeTab === 'news' && (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:gap-4">
          {/* Coluna Esquerda (5/12): Filtros + Lista Editorial */}
          <section
            aria-label="Lista de manchetes"
            className="p-surface flex flex-col overflow-hidden lg:col-span-5"
          >
            <div className="border-b border-[var(--border-calm,rgba(255,255,255,0.07))] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.11em] text-[var(--color-text-secondary)] tabular-nums">
                  Edição do dia · {filteredNews.length}
                </span>
                <StateButton
                  variant="ghost"
                  size="sm"
                  disabled={unreadNewsCount === 0}
                  disabledReason="Todas as manchetes já estão lidas"
                  icon={<DoubleCheckIcon className="h-3.5 w-3.5" aria-hidden />}
                  onClick={onMarkNewsRead}
                >
                  Marcar tudo lido
                </StateButton>
              </div>

              <div
                role="group"
                aria-label="Filtrar notícias por editoria"
                className="mt-2.5 flex flex-wrap items-center gap-1.5"
              >
                {NEWS_FILTER_ITEMS.map((item) => {
                  const selected = newsFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setNewsFilter(item.id)}
                      className={`focus-ring shrink-0 rounded-[2px] border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                        selected
                          ? 'p-selected border-l-[3px] text-[var(--color-text-primary)]'
                          : 'border-white/[0.08] bg-[#141716] text-[var(--color-text-secondary)] hover:border-white/[0.16] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[460px] divide-y divide-[var(--border-calm,rgba(255,255,255,0.07))] overflow-y-auto lg:max-h-[580px]">
              {filteredNews.length === 0 ? (
                <div className="p-4">
                  <EmptyStateCard
                    title="Sem notas nesta editoria"
                    description="Nenhuma manchete registrada neste filtro até o momento."
                    actionLabel="Ver todas as editorias"
                    onAction={() => setNewsFilter('all')}
                  />
                </div>
              ) : (
                filteredNews.map((item) => {
                  const isSelected = selectedNews?.id === item.id;
                  const meta = NEWS_CATEGORY_META[item.category] ?? {
                    label: item.category,
                    tone: 'neutral' as PranchetaTone,
                  };
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedNewsId(item.id)}
                      aria-pressed={isSelected}
                      className={`focus-ring flex w-full flex-col gap-1 px-3.5 py-3 text-left transition-colors ${
                        isSelected
                          ? 'p-selected'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <div className="flex items-center gap-1.5">
                          {!item.read && (
                            <span
                              aria-label="Não lida"
                              className="h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[#60A5FA]"
                            />
                          )}
                          <StatusPill tone={meta.tone} size="xs">
                            {meta.label}
                          </StatusPill>
                        </div>
                        <span className="tabular-nums text-[var(--color-text-secondary)]">
                          {formatCareerDate(item.day, state.seasonYear)}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-[var(--color-text-primary)] sm:text-[13px]">
                        {sanitizeUiText(item.title)}
                      </p>
                      <p className="line-clamp-1 text-[11px] text-[var(--color-text-secondary)]">
                        {sanitizeUiText(item.body)}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Coluna Direita (7/12): Recorte Editorial Diário da Bola (.p-paper-aged) */}
          <section aria-label="Artigo em destaque" className="space-y-3 lg:col-span-7">
            {selectedNews ? (
              <article className="p-paper-aged flex flex-col gap-4 p-4 sm:p-6">
                <div>
                  {/* Cabeçalho Jornalístico Diário da Bola */}
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-double border-[#1C1E1C]/25 pb-2.5">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-display text-sm font-extrabold uppercase tracking-[0.14em] text-[#1C1E1C]">
                        DIÁRIO DA BOLA
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#585D59]">
                        Recorte de Imprensa
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] tabular-nums text-[#585D59]">
                      {formatCareerDate(selectedNews.day, state.seasonYear)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="p-stamp border-[#2B4C7E]/50 text-[#2B4C7E]">
                        {NEWS_CATEGORY_META[selectedNews.category]?.label ??
                          selectedNews.category}
                      </span>
                      {!selectedNews.read && (
                        <span className="p-stamp border-[#2E6F40]/50 text-[#2E6F40]">
                          Nova edição
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#585D59]">
                      Caderno de Futebol · {sanitizeUiText(userClub.shortName)}
                    </span>
                  </div>

                  <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-[0.01em] text-[#1C1E1C] sm:text-[32px]">
                    {sanitizeUiText(selectedNews.title)}
                  </h2>

                  <div className="mt-3.5 space-y-3 border-l-2 border-[#2B4C7E]/35 pl-3.5 text-sm leading-relaxed text-[#2C302C] sm:text-[15px]">
                    <p>{sanitizeUiText(selectedNews.body)}</p>
                  </div>

                  <div className="mt-5 rounded-[6px] border border-[#1C1E1C]/15 bg-[#1C1E1C]/[0.04] px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#2B4C7E]">
                      Repercussão no clube
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#1C1E1C] sm:text-[13px]">
                      {sanitizeUiText(narrative.boardAndFans.pressureLabel)}
                    </p>
                    {narrative.boardAndFans.detail && (
                      <p className="mt-0.5 text-[11px] leading-snug text-[#585D59] sm:text-xs">
                        {sanitizeUiText(narrative.boardAndFans.detail)}
                      </p>
                    )}
                  </div>
                </div>

                {renderContextualArticleCtas(selectedNews)}
              </article>
            ) : (
              <EmptyStateCard
                eyebrow="Redação do clube"
                title="Nenhuma notícia selecionada"
                description="Avance os dias no calendário ou altere o filtro de editoria para acompanhar os bastidores do campeonato."
                actionLabel="Limpar filtro"
                onAction={() => setNewsFilter('all')}
              />
            )}
          </section>
        </div>
      )}

      {/* ABA 2: ARQUIBANCADA SOCIAL (8:4) */}
      {activeTab === 'social' && (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:gap-4">
          {/* Coluna Principal (8/12) */}
          <div className="space-y-3 lg:col-span-8">
            {/* Cartão do Perfil do Técnico */}
            <section className="p-surface flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <PortraitAvatar
                  seed={state.coach.avatarSeed ?? state.coach.name}
                  name={state.coach.name}
                  accentColor={userClub.colors.primary}
                  appearance={coachPortraitAppearance}
                  size={44}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-display text-lg font-extrabold leading-none tracking-[-0.01em] text-white">
                      {sanitizeUiText(state.coach.name)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#9EA6A0]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#2EA043]">
                      <span>{coachHandle}</span>
                      <svg
                        aria-label="Técnico oficial"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="h-3.5 w-3.5 shrink-0 text-[#2EA043]"
                      >
                        <path
                          fillRule="evenodd"
                          clipRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        />
                      </svg>
                    </span>
                    <span>·</span>
                    <span className="truncate">{sanitizeUiText(userClub.name)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'todos', label: 'Tudo', count: socialFeed.length },
                    { id: 'cobrancas', label: 'Cobranças', count: socialStats.critical },
                    { id: 'salvos', label: 'Salvos', count: socialStats.saved },
                  ] as const
                ).map((f) => {
                  const selected = socialFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSocialFilter(f.id)}
                      className={`focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider tabular-nums transition-colors ${
                        selected
                          ? 'p-selected border-l-[3px] text-[var(--color-text-primary)]'
                          : 'border-white/[0.08] bg-[#141716] text-[var(--color-text-secondary)] hover:border-white/[0.16] hover:text-[var(--color-text-primary)]'
                      }`}
                    >
                      <span>{f.label}</span>
                      <span className="text-[10px] opacity-80">{f.count}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {activeTagFilter && (
              <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#6CC4F5]/30 bg-[#6CC4F5]/10 px-3 py-2 text-xs text-[#E2E8F0]">
                <span>
                  Filtrando assunto: <strong className="text-[#6CC4F5]">#{activeTagFilter}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTagFilter(null)}
                  className="focus-ring inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/10"
                >
                  <CloseCrossIcon className="h-3 w-3" aria-hidden />
                  <span>Limpar</span>
                </button>
              </div>
            )}

            {/* Feed de Posts */}
            {filteredSocialFeed.length === 0 ? (
              <EmptyStateCard
                eyebrow="Arquibancada Social"
                title="Nenhuma publicação neste filtro"
                description={
                  socialFilter === 'salvos'
                    ? 'Você ainda não salvou publicações da torcida ou da imprensa.'
                    : socialFilter === 'cobrancas'
                      ? 'Nenhuma cobrança crítica registrada no feed neste momento.'
                      : 'Nenhuma publicação encontrada para o assunto selecionado.'
                }
                actionLabel="Mostrar todo o feed"
                onAction={() => {
                  setSocialFilter('todos');
                  setActiveTagFilter(null);
                }}
              />
            ) : (
              <div className="space-y-3">{filteredSocialFeed.map(renderSocialPostCard)}</div>
            )}
          </div>

          {/* Coluna Lateral (4/12): Pulso da Arquibancada + Assuntos do Momento */}
          <aside aria-label="Pulso da Arquibancada" className="space-y-3 lg:col-span-4">
            <section className="p-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Pulso da Arquibancada
                </h2>
                <StatusPill tone={narrative.boardAndFans.tone} size="xs" dot>
                  {sanitizeUiText(narrative.boardAndFans.fanMoodLabel)}
                </StatusPill>
              </div>

              <div className="mt-3">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-[var(--color-text-secondary)]">
                    Termômetro da torcida
                  </span>
                  <span className="font-display text-xl font-bold tabular-nums text-white">
                    {Math.round(state.supporterConfidence)}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, Math.min(100, Math.round(state.supporterConfidence)))}%`,
                      backgroundColor:
                        narrative.boardAndFans.tone === 'danger'
                          ? '#F87171'
                          : narrative.boardAndFans.tone === 'warning'
                            ? '#FFC53D'
                            : 'var(--club-primary, #10B981)',
                    }}
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-[9px] border border-[var(--border-calm,rgba(255,255,255,0.07))] bg-white/[0.02] p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-secondary)]">
                    Impacto de público
                  </div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-white">
                    {attendancePct >= 0 ? `+${attendancePct}%` : `${attendancePct}%`}
                  </div>
                  <div className="text-[10px] text-[var(--color-text-secondary)]">
                    Projeção no estádio
                  </div>
                </div>

                <div className="rounded-[9px] border border-[var(--border-calm,rgba(255,255,255,0.07))] bg-white/[0.02] p-2.5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--color-text-secondary)]">
                    Diretoria
                  </div>
                  <div className="mt-1 font-display text-xl font-bold tabular-nums text-white">
                    {Math.round(state.boardConfidence)}%
                  </div>
                  <div className="truncate text-[10px] text-[var(--color-text-secondary)]">
                    {sanitizeUiText(narrative.boardAndFans.pressureLabel)}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] tabular-nums text-[var(--color-text-secondary)]">
                <span>Positivos: {socialStats.positive}</span>
                <span>Neutros: {socialStats.neutral}</span>
                <span>Cobranças: {socialStats.critical}</span>
              </div>
            </section>

            {/* Assuntos do Momento derivados de post.tag */}
            <section className="p-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Assuntos do Momento
                </h2>
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)] tabular-nums">
                  {trendingTopics.length} tags
                </span>
              </div>

              {trendingTopics.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--color-text-secondary)]">
                  Ainda não há hashtags em destaque no feed. Novas discussões surgem após jogos e movimentações.
                </p>
              ) : (
                <ul className="mt-2.5 divide-y divide-white/[0.06]">
                  {trendingTopics.map((topic, idx) => {
                    const isSelected =
                      activeTagFilter?.toLowerCase() === topic.tag.toLowerCase();
                    const tone: PranchetaTone =
                      topic.criticalCount > topic.positiveCount
                        ? 'danger'
                        : topic.positiveCount > 0
                          ? 'positive'
                          : 'neutral';
                    return (
                      <li key={topic.tag}>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTagFilter((prev) =>
                              prev?.toLowerCase() === topic.tag.toLowerCase()
                                ? null
                                : topic.tag
                            )
                          }
                          aria-pressed={isSelected}
                          className={`focus-ring flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left transition-colors ${
                            isSelected ? 'p-selected' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)] tabular-nums">
                              #{idx + 1} em alta
                            </div>
                            <div className="truncate text-xs font-bold text-white">
                              #{topic.tag}
                            </div>
                          </div>
                          <StatusPill tone={tone} size="xs" dot>
                            {topic.count} {topic.count === 1 ? 'post' : 'posts'}
                          </StatusPill>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <DeepAnalysisSection
              title="Leitura de bastidores"
              summary={sanitizeUiText(narrative.boardAndFans.badge)}
            >
              <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
                {sanitizeUiText(narrative.boardAndFans.detail)}
              </p>
            </DeepAnalysisSection>
          </aside>
        </div>
      )}

      {/* ABA 3: SALA DE COLETIVAS */}
      {activeTab === 'press_room' && (
        <div className="space-y-4">
          {state.pendingPress ? (
            <section
              aria-label="Coletiva pendente"
              className="p-surface-hero p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <StatusPill tone="warning" size="sm" dot>
                    Coletiva convocada
                  </StatusPill>
                  <span className="text-xs font-medium tabular-nums text-[var(--color-text-secondary)]">
                    {formatCareerDate(state.pendingPress.day, state.seasonYear)}
                  </span>
                </div>

                {onOpenImmersivePress && (
                  <StateButton
                    variant="match"
                    size="md"
                    icon={<PressMicIcon className="h-4 w-4" aria-hidden />}
                    onClick={onOpenImmersivePress}
                  >
                    Abrir Sala de Coletiva 3D ›
                  </StateButton>
                )}
              </div>

              <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-white sm:text-[32px]">
                {sanitizeUiText(state.pendingPress.question)}
              </h2>

              <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] sm:text-[13px]">
                Escolha sua declaração direta abaixo ou entre na sala 3D para responder diante dos jornalistas.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {state.pendingPress.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onAnswerPress(opt.id)}
                    className="p-surface p-interactive focus-ring flex flex-col justify-between gap-2.5 p-3.5 text-left"
                  >
                    <p className="text-xs font-semibold leading-snug text-white sm:text-[13px]">
                      &ldquo;{sanitizeUiText(opt.label)}&rdquo;
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill tone={deltaTone(opt.moraleDelta)} size="xs">
                        Moral {formatSignedDelta(opt.moraleDelta)}
                      </StatusPill>
                      <StatusPill tone={deltaTone(opt.boardDelta)} size="xs">
                        Diretoria {formatSignedDelta(opt.boardDelta)}
                      </StatusPill>
                      <StatusPill tone={deltaTone(opt.supporterDelta)} size="xs">
                        Torcida {formatSignedDelta(opt.supporterDelta)}
                      </StatusPill>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <EmptyStateCard
              eyebrow="Sala de Coletivas"
              icon={<PressMicIcon className="h-5 w-5" aria-hidden />}
              title="Nenhuma coletiva pendente no momento"
              description="As entrevistas coletivas são convocadas antes de clássicos, decisões e após sequências marcantes na temporada."
              actionLabel="Ler Jornal e Bastidores"
              onAction={() => setActiveTab('news')}
            />
          )}

          <NarrativeBanner
            tone={narrative.boardAndFans.tone}
            eyebrow="Clima com imprensa e cúpula"
            headline={sanitizeUiText(narrative.boardAndFans.headline)}
            detail={sanitizeUiText(narrative.boardAndFans.detail)}
            action={{
              label: 'Ir para Arquibancada Social',
              onClick: () => setActiveTab('social'),
            }}
          />

          {/* Histórico recente de declarações da imprensa */}
          <section className="p-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-calm,rgba(255,255,255,0.07))] pb-3">
              <div className="flex items-center gap-2">
                <PressMicIcon className="h-4 w-4 text-[#6CC4F5]" aria-hidden />
                <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                  Histórico Recente de Declarações
                </h3>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-[var(--color-text-secondary)]">
                {pressHistoryItems.length}{' '}
                {pressHistoryItems.length === 1 ? 'registro' : 'registros'}
              </span>
            </div>

            {pressHistoryItems.length === 0 ? (
              <p className="py-5 text-center text-xs text-[var(--color-text-secondary)]">
                Suas declarações em coletivas e repercussões na imprensa aparecerão arquivadas aqui.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-white/[0.06]">
                {pressHistoryItems.map((entry) => (
                  <article key={entry.id} className="py-3 first:pt-2 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--color-text-secondary)]">
                      <StatusPill
                        tone={NEWS_CATEGORY_META[entry.category]?.tone ?? 'warning'}
                        size="xs"
                      >
                        {NEWS_CATEGORY_META[entry.category]?.label ?? 'Imprensa'}
                      </StatusPill>
                      <span className="tabular-nums">
                        {formatCareerDate(entry.day, state.seasonYear)}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-xs font-semibold text-white sm:text-[13px]">
                      {sanitizeUiText(entry.title)}
                    </h4>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--color-text-secondary)] sm:text-xs">
                      {sanitizeUiText(entry.body)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
