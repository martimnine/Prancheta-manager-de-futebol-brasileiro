/**
 * Rede social da carreira: posts, alcance e imagens derivados do estado real.
 * Núcleo 100% TypeScript puro, determinístico e offline.
 */
import { reserveAllPrivateRealCatalogNames } from '../data/packs/privateRealCatalog';
import { catalogNameKey, pickUniqueClubPlayerName } from './nameGenerator';
import type {
  Club,
  GameState,
  MatchFixture,
  Player,
  SocialMediaCard,
  SocialPost,
  TrainingFocus,
} from './types';

const STOCK_HANDLES = new Set([
  '@arquibancadaraiz',
  '@camisa12dep',
  '@setornortefc',
  '@taticodesofa',
  '@bolanarede_br',
  '@cornetafiel',
  '@centralmercadobr',
  '@pranchetaesporte',
  '@radardabola',
  '@plantaofutebol',
]);

const STOCK_CHANNELS = new Set(['PranchetaTV', 'Futebol ao Vivo', 'Central da Bola']);

const TRAINING_FOCUS_PT: Record<TrainingFocus, string> = {
  fisico: 'físico',
  tecnico: 'técnico',
  tatico: 'tático',
  finalizacao: 'finalização',
  descanso: 'descanso',
  base: 'base',
  defensivo: 'defensivo',
  construcao: 'construção',
  bolas_paradas: 'bolas paradas',
  transicao: 'transição',
  pressao: 'pressão',
  posse: 'posse de bola',
};

const POSITIVE_REPLY_KEYWORDS = [
  'obrigad',
  'torcida',
  'juntos',
  'vamos',
  'trabalho',
  'foco',
  'garra',
  'raca',
  'evoluir',
  'apoio',
  'forca',
  'honra',
  'parabens',
  'orgulho',
  'dedicacao',
  'vitoria',
  'grupo',
  'elenco',
  'entrega',
  'seguimos',
];

const HOSTILE_REPLY_KEYWORDS = [
  'cala boca',
  'calem',
  'idiota',
  'burro',
  'lixo',
  'tanto faz',
  'nao ligo',
];

function hashDeterministic(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function slugHandle(value: string, fallback: string): string {
  const clean = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  return clean || fallback;
}

export function makeClubHandle(shortName: string): string {
  return `@${slugHandle(shortName, 'clube')}oficial`;
}

export function buildCoachSocialHandle(coachName: string): string {
  return `@tec${slugHandle(coachName ?? '', 'tecnico')}`;
}

function makePersonHandle(name: string, suffix: string): string {
  return `@${slugHandle(name, 'torcedor').slice(0, 14)}${slugHandle(suffix, 'fc').slice(0, 6)}`;
}

function formatFeeShort(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}R$ ${(abs / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  if (abs >= 1_000) return `${sign}R$ ${Math.round(abs / 1_000)} mil`;
  return `${sign}R$ ${abs}`;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function userClubOf(state: GameState): Club {
  return state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
}

function nextUserFixtureOf(state: GameState): MatchFixture | null {
  let earliest: MatchFixture | null = null;
  for (const f of state.fixtures) {
    if (f.played) continue;
    if (f.homeClubId !== state.userClubId && f.awayClubId !== state.userClubId) continue;
    if (!earliest || f.day < earliest.day || (f.day === earliest.day && f.round < earliest.round)) {
      earliest = f;
    }
  }
  return earliest;
}

function collectUsedPersonNames(state: GameState): Set<string> {
  const used = reserveAllPrivateRealCatalogNames(new Set<string>());
  used.add(state.coach.name);
  for (const club of state.clubs) {
    for (const player of [...club.players, ...club.youthAcademy]) used.add(player.name);
    for (const staff of club.staff ?? []) used.add(staff.name);
  }
  for (const player of state.freeAgents ?? []) used.add(player.name);
  for (const staff of state.staffMarket ?? []) used.add(staff.name);
  return used;
}

function seededRng(seedKey: string): () => number {
  let state = hashDeterministic(seedKey) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export interface SocialIdentity {
  name: string;
  handle: string;
  seed: string;
}

export function buildFanIdentity(state: GameState, seedKey: string): SocialIdentity {
  const club = userClubOf(state);
  const used = collectUsedPersonNames(state);
  const name = pickUniqueClubPlayerName(seededRng(`fan:${seedKey}`), used, `fan-${seedKey}`, {
    country: club.country,
    state: club.state,
    city: club.city,
  });
  return {
    name,
    handle: makePersonHandle(name, club.city),
    seed: `fan-${seedKey}-${catalogNameKey(name)}`,
  };
}

export function buildMediaOutlet(club: Club, seed: number): SocialIdentity {
  const outlets: SocialIdentity[] = [
    {
      name: `Diário de ${club.city}`,
      handle: `@diario${slugHandle(club.city, 'cidade')}`,
      seed: `media-diario-${club.id}`,
    },
    {
      name: `Rádio ${club.stadium}`,
      handle: `@radio${slugHandle(club.stadium, 'estadio')}`,
      seed: `media-radio-${club.id}`,
    },
    {
      name: `${club.state} Esporte`,
      handle: `@${slugHandle(club.state, 'uf')}esporte`,
      seed: `media-uf-${club.id}`,
    },
  ];
  return outlets[seed % outlets.length];
}

function socialReach(club: Club, seed: number, weight = 1): { likes: number; replies: number } {
  const base = Math.round((club.fanBase * 26 + club.reputation * 18 + club.stadiumCapacity / 90) * weight);
  const likes = Math.max(48, base + (seed % Math.max(36, Math.round(base * 0.22))));
  const replies = Math.max(8, Math.round(likes * 0.08) + (seed % 40));
  return { likes, replies };
}

function captainOf(club: Club): Player | undefined {
  return club.players.find((p) => p.id === club.captainId) ?? club.players[0];
}

function bestPlayer(club: Club): Player {
  return [...club.players].sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id))[0];
}

function formLeaders(club: Club, count = 2): Player[] {
  return [...club.players]
    .filter((p) => p.injuredDays <= 0)
    .sort((a, b) => b.form - a.form || b.overall - a.overall || a.id.localeCompare(b.id))
    .slice(0, count);
}

function playerContext(player: Player): string {
  const form = Math.round(player.form);
  const goalsLabel = player.goals === 1 ? '1 gol' : `${player.goals} gols`;
  return `${player.shortName} · ${player.position} · OVR ${player.overall} · forma ${form} · ${goalsLabel}`;
}

function resolveClubPlayerByMatchName(club: Club, rawName?: string): Player | undefined {
  if (!rawName) return undefined;
  const cleaned = rawName.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (!cleaned || cleaned === 'Destaque Coletivo') return undefined;
  return club.players.find(
    (player) =>
      player.name === rawName ||
      player.shortName === rawName ||
      player.name === cleaned ||
      player.shortName === cleaned,
  );
}

export function formatScorerList(names: string[]): string[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts.entries()].map(([name, count]) => (count > 1 ? `${name} (${count})` : name));
}

function competitionContext(
  state: GameState,
  fixture: MatchFixture | null | undefined,
): { isLeague: boolean; label: string } {
  const competitionId = fixture?.competitionId ?? state.leagueId;
  const competition = state.competitions?.find((c) => c.id === competitionId);
  const isLeague =
    !competition || competition.type === 'league' || competitionId === state.leagueId;
  return {
    isLeague,
    label: competition?.shortName ?? competition?.name ?? state.leagueName,
  };
}

function daysUntilLabel(currentDay: number, matchDay: number): string {
  const delta = matchDay - currentDay;
  if (delta <= 0) return 'hoje';
  if (delta === 1) return 'amanhã';
  return `em ${delta} dias`;
}

function clubTag(club: Club): string {
  return `#${club.shortName}`;
}

function matchCard(params: {
  club: Club;
  opp: Club;
  channel: string;
  headline: string;
  tableLine: string;
  score: string;
  scorers?: string[];
  motmName?: string;
  factLine?: string;
  venue: string;
}): SocialMediaCard {
  return {
    kind: 'match',
    channel: params.channel,
    headline: params.headline,
    subline: `${params.club.name} x ${params.opp.name} · ${params.tableLine} · ${params.venue}`,
    primaryColor: params.club.colors.primary,
    secondaryColor: params.opp.colors.primary,
    badgeLeft: params.club.shortName,
    badgeRight: params.opp.shortName,
    score: params.score,
    homeClubId: params.club.id,
    awayClubId: params.opp.id,
    scorers: params.scorers,
    motmName: params.motmName,
    venue: params.venue,
    factLine: params.factLine,
  };
}

export function prependSocialPosts(
  existing: SocialPost[] | undefined,
  incoming: SocialPost[],
): SocialPost[] {
  if (incoming.length === 0) return (existing ?? []).slice(0, 25);
  const seen = new Set<string>();
  const merged: SocialPost[] = [];
  for (const post of [...incoming, ...(existing ?? [])]) {
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    merged.push(post);
    if (merged.length >= 25) break;
  }
  return merged;
}

function feedLooksStock(feed: SocialPost[] | undefined): boolean {
  if (!feed || feed.length === 0) return true;
  return feed.some(
    (post) =>
      STOCK_HANDLES.has(post.handle) ||
      (post.mediaCard?.channel ? STOCK_CHANNELS.has(post.mediaCard.channel) : false),
  );
}

export function buildOpeningSocialPosts(state: GameState): SocialPost[] {
  const club = userClubOf(state);
  const captain = captainOf(club);
  const star = bestPlayer(club);
  const nextFix = nextUserFixtureOf(state);
  const oppId = nextFix
    ? nextFix.homeClubId === club.id
      ? nextFix.awayClubId
      : nextFix.homeClubId
    : undefined;
  const opp = oppId ? state.clubs.find((c) => c.id === oppId) : undefined;
  const seed = hashDeterministic(`open-${state.saveId}-${club.id}-${state.seasonYear}`);
  const fan = buildFanIdentity(state, `open-fan-${club.id}-${state.seasonYear}`);
  const media = buildMediaOutlet(club, seed);
  const objective = state.objectives[0]?.title ?? `Honrar a camisa do ${club.shortName}`;
  const reachClub = socialReach(club, seed, 1.15);
  const reachStar = socialReach(club, seed + 3, 0.9);
  const reachFan = socialReach(club, seed + 7, 0.45);
  const posts: SocialPost[] = [];

  posts.push({
    id: `soc-open-${state.seasonYear}-${club.id}-clube`,
    day: state.currentDay,
    authorName: club.name,
    handle: makeClubHandle(club.shortName),
    authorType: 'clube',
    verified: true,
    authorClubId: club.id,
    authorSeed: club.id,
    text: `${state.coach.name} assume o ${club.name} em ${club.city}. Estádio ${club.stadium} (${club.stadiumCapacity.toLocaleString('pt-BR')} lugares). Meta: ${objective}. ${clubTag(club)}`,
    likes: reachClub.likes,
    replies: reachClub.replies,
    sentiment: 'positivo',
    tag: 'Apresentação',
    contextLine: `Reputação ${club.reputation} · torcida ${club.fanBase} · ${state.leagueName}`,
  });

  if (captain) {
    posts.push({
      id: `soc-open-${state.seasonYear}-${club.id}-cap`,
      day: state.currentDay,
      authorName: captain.name,
      handle: makePersonHandle(captain.shortName, club.shortName),
      authorType: 'jogador',
      verified: true,
      authorPlayerId: captain.id,
      authorClubId: club.id,
      authorSeed: captain.id,
      relatedPlayerIds: [captain.id],
      text: `Capitão do ${club.shortName} falando: o grupo está fechado com ${state.coach.name}. Vamos defender ${club.stadium} em cada jogo. ${clubTag(club)}`,
      likes: reachStar.likes,
      replies: reachStar.replies,
      sentiment: 'positivo',
      tag: 'Vestiário',
      contextLine: playerContext(captain),
    });
  }

  if (star && star.id !== captain?.id) {
    posts.push({
      id: `soc-open-${state.seasonYear}-${club.id}-star`,
      day: state.currentDay,
      authorName: star.name,
      handle: makePersonHandle(star.shortName, club.shortName),
      authorType: 'jogador',
      verified: true,
      authorPlayerId: star.id,
      authorClubId: club.id,
      authorSeed: star.id,
      relatedPlayerIds: [star.id],
      text: `Pronto para a temporada pelo ${club.shortName}. Quero repetir o nível de quem lidera o elenco e ajudar o time em ${club.city}.`,
      likes: Math.round(reachStar.likes * 0.85),
      replies: reachStar.replies,
      sentiment: 'neutro',
      tag: 'Elenco',
      contextLine: playerContext(star),
    });
  }

  if (opp && nextFix) {
    posts.push({
      id: `soc-open-${state.seasonYear}-${club.id}-previa`,
      day: state.currentDay,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      authorSeed: media.seed,
      text: `Prévia: ${club.shortName} enfrenta o ${opp.name} ${daysUntilLabel(state.currentDay, nextFix.day)}. O ${opp.shortName} chega com reputação ${opp.reputation}; o ${club.shortName} tem reputação ${club.reputation}.`,
      likes: socialReach(club, seed + 11, 0.7).likes,
      replies: socialReach(club, seed + 11, 0.7).replies,
      sentiment: 'neutro',
      tag: 'Pré-jogo',
      contextLine: `${nextFix.homeClubId === club.id ? club.stadium : opp.stadium} · ${competitionContext(state, nextFix).label}`,
      mediaCard: {
        kind: 'match',
        channel: media.name,
        headline: `${club.shortName} x ${opp.shortName}`,
        subline: `${club.name} x ${opp.name} · ${nextFix.homeClubId === club.id ? club.stadium : opp.stadium}`,
        primaryColor: club.colors.primary,
        secondaryColor: opp.colors.primary,
        badgeLeft: club.shortName,
        badgeRight: opp.shortName,
        homeClubId: club.id,
        awayClubId: opp.id,
        venue: nextFix.homeClubId === club.id ? club.stadium : opp.stadium,
        factLine: `Reputação ${club.reputation} x ${opp.reputation}`,
      },
    });
  }

  posts.push({
    id: `soc-open-${state.seasonYear}-${club.id}-fan`,
    day: state.currentDay,
    authorName: fan.name,
    handle: fan.handle,
    authorType: 'torcedor',
    authorSeed: fan.seed,
    text:
      club.reputation >= 78
        ? `Torcedor de ${club.city}: quero o ${club.shortName} brigando em cima. ${state.coach.name} tem elenco para isso.`
        : `Aqui em ${club.city} a cobrança é por entrega. Se o ${club.shortName} competir, a arquibancada responde.`,
    likes: reachFan.likes,
    replies: reachFan.replies,
    sentiment: club.reputation >= 78 ? 'positivo' : 'neutro',
    tag: 'Torcida',
    contextLine: `Confiança da torcida ${state.supporterConfidence} · base ${club.fanBase}`,
  });

  return posts;
}

export function ensureCareerSocialFeed(state: GameState): SocialPost[] {
  const current = state.socialFeed ?? [];
  if (current.length > 0 && !feedLooksStock(current)) {
    return current.slice(0, 25);
  }
  const kept = current.filter(
    (post) =>
      !STOCK_HANDLES.has(post.handle) &&
      !(post.mediaCard?.channel && STOCK_CHANNELS.has(post.mediaCard.channel)),
  );
  return prependSocialPosts(kept, buildOpeningSocialPosts(state));
}

export function buildMatchSocialPosts(params: {
  fixture: MatchFixture;
  day: number;
  club: Club;
  opp: Club;
  coachName: string;
  userGoals: number;
  oppGoals: number;
  won: boolean;
  lost: boolean;
  isDerby: boolean;
  rank: number;
  isUserHome: boolean;
  supporterConfidence: number;
  state: GameState;
}): SocialPost[] {
  const seed = hashDeterministic(`${params.fixture.id}-${params.day}-${params.club.id}`);
  const fan = buildFanIdentity(params.state, `match-fan-${params.fixture.id}`);
  const media = buildMediaOutlet(params.club, seed + 2);
  const score = `${params.userGoals}x${params.oppGoals}`;
  const venue = params.isUserHome ? params.club.stadium : params.opp.stadium;
  const userScorerNames = params.fixture.events
    .filter((e) => e.type === 'goal' && e.clubId === params.club.id)
    .map((e) => e.playerName);
  const userScorerIds = formatScorerList(userScorerNames);
  const scorerCounts = new Map<string, number>();
  for (const name of userScorerNames) scorerCounts.set(name, (scorerCounts.get(name) ?? 0) + 1);
  const scorerPlayers = params.club.players
    .filter((p) => userScorerNames.includes(p.name) || userScorerNames.includes(p.shortName))
    .sort((a, b) => {
      const goalsA = scorerCounts.get(a.name) ?? scorerCounts.get(a.shortName) ?? 0;
      const goalsB = scorerCounts.get(b.name) ?? scorerCounts.get(b.shortName) ?? 0;
      return goalsB - goalsA || b.overall - a.overall || a.id.localeCompare(b.id);
    });
  const competition = competitionContext(params.state, params.fixture);
  const tableLine = competition.isLeague
    ? `${params.rank}º na ${competition.label}`
    : competition.label;
  const motmFromMatch = resolveClubPlayerByMatchName(params.club, params.fixture.stats?.manOfTheMatch);
  const star = scorerPlayers[0] ?? motmFromMatch ?? formLeaders(params.club, 1)[0];
  const motm = motmFromMatch ?? star;
  const possession = params.fixture.stats
    ? params.isUserHome
      ? params.fixture.stats.homePossession
      : params.fixture.stats.awayPossession
    : undefined;
  const shots = params.fixture.stats
    ? params.isUserHome
      ? params.fixture.stats.homeShots
      : params.fixture.stats.awayShots
    : undefined;
  const factLine = [
    possession != null ? `posse ${possession}%` : null,
    shots != null ? `${shots} finalizações` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const streakWin = params.club.consecutiveWins ?? 0;
  const streakLoss = params.club.consecutiveLosses ?? 0;
  const streakWinLabel = streakWin === 1 ? '1 vitória' : `${streakWin} vitórias`;
  const streakLossLabel = streakLoss === 1 ? '1 derrota seguida' : `${streakLoss} derrotas seguidas`;
  const clubReach = socialReach(params.club, seed, params.isDerby ? 1.45 : 1.1);
  const fanReach = socialReach(params.club, seed + 5, 0.5);
  const posts: SocialPost[] = [];

  if (params.won) {
    const bigWin = params.userGoals - params.oppGoals >= 2;
    posts.push({
      id: `soc-match-${params.fixture.id}-clube`,
      day: params.day,
      authorName: params.club.name,
      handle: makeClubHandle(params.club.shortName),
      authorType: 'clube',
      verified: true,
      authorClubId: params.club.id,
      authorSeed: params.club.id,
      text: params.isDerby
        ? `Clássico em ${venue}: ${params.club.shortName} vence o ${params.opp.shortName} por ${score}. ${clubTag(params.club)}`
        : `Fim de jogo em ${venue}: ${params.club.shortName} ${score} ${params.opp.shortName}. ${tableLine}. ${clubTag(params.club)}`,
      likes: clubReach.likes,
      replies: clubReach.replies,
      sentiment: 'positivo',
      tag: 'Pós-Jogo',
      contextLine: `${tableLine} · sequência ${streakWinLabel} · torcida ${params.supporterConfidence}`,
      mediaCard: matchCard({
        club: params.club,
        opp: params.opp,
        channel: media.name,
        headline: params.isDerby ? 'VITÓRIA NO CLÁSSICO' : `${params.club.shortName} VENCE`,
        tableLine,
        score,
        scorers: userScorerIds,
        motmName: motm?.name,
        factLine,
        venue,
      }),
    });
    posts.push({
      id: `soc-match-${params.fixture.id}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      authorSeed: fan.seed,
      text: bigWin
        ? `${fan.name.split(' ')[0]} em ${params.club.city}: ${score} no ${params.opp.shortName} com o time do ${params.coachName} jogando junto. Dá para sonhar.`
        : `Vitória suada contra o ${params.opp.shortName}. ${params.club.shortName}: ${tableLine}. O trabalho do ${params.coachName} começa a aparecer.`,
      likes: fanReach.likes,
      replies: fanReach.replies,
      sentiment: 'positivo',
      tag: 'Torcida',
      contextLine: `Torcida ${params.supporterConfidence} · ${venue}`,
    });
    if (star) {
      const scored = userScorerNames.includes(star.name) || userScorerNames.includes(star.shortName);
      posts.push({
        id: `soc-match-${params.fixture.id}-plr`,
        day: params.day,
        authorName: star.name,
        handle: makePersonHandle(star.shortName, params.club.shortName),
        authorType: 'jogador',
        verified: true,
        authorPlayerId: star.id,
        authorClubId: params.club.id,
        authorSeed: star.id,
        relatedPlayerIds: [star.id],
        text: scored
          ? `Gol e três pontos em ${venue}. Obrigado à torcida do ${params.club.shortName} até o último minuto.`
          : `Vitória importante em ${venue}. Seguimos juntos pelo ${params.club.shortName}.`,
        likes: socialReach(params.club, seed + 9, 1.2).likes,
        replies: socialReach(params.club, seed + 9, 1.2).replies,
        sentiment: 'positivo',
        tag: 'Destaque',
        contextLine: playerContext(star),
        mediaCard: {
          kind: 'milestone',
          channel: media.name,
          headline: scored ? `GOL DE ${star.shortName.toUpperCase()}` : `DESTAQUE: ${star.shortName.toUpperCase()}`,
          subline: `${star.position} · OVR ${star.overall} · forma ${Math.round(star.form)} · ${star.goals === 1 ? '1 gol' : `${star.goals} gols`} na temporada`,
          primaryColor: params.club.colors.primary,
          secondaryColor: params.club.colors.secondary,
          badgeLeft: params.club.shortName,
          badgeRight: star.shirtNumber ? `#${star.shirtNumber}` : star.position,
          playerId: star.id,
          playerName: star.name,
          venue,
        },
      });
    }
  } else if (params.lost) {
    posts.push({
      id: `soc-match-${params.fixture.id}-midia`,
      day: params.day,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      authorSeed: media.seed,
      text: `${params.club.shortName} perde por ${score} para o ${params.opp.shortName} em ${venue}. Pressão sobre ${params.coachName} cresce; ${tableLine}${streakLoss >= 2 ? ` e ${streakLossLabel}` : ''}.`,
      likes: clubReach.likes,
      replies: clubReach.replies,
      sentiment: 'critico',
      tag: 'Análise',
      contextLine: factLine || tableLine,
      mediaCard: matchCard({
        club: params.club,
        opp: params.opp,
        channel: media.name,
        headline: params.isDerby ? 'TROPEÇO NO CLÁSSICO' : `${params.opp.shortName} LEVA A MELHOR`,
        tableLine,
        score,
        scorers: userScorerIds,
        motmName: motm?.name,
        factLine,
        venue,
      }),
    });
    posts.push({
      id: `soc-match-${params.fixture.id}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      authorSeed: fan.seed,
      text: params.isDerby
        ? `Perder o clássico para o ${params.opp.shortName} em ${venue} dói. ${params.coachName} precisa ajustar a equipe já.`
        : `Derrota por ${score} para o ${params.opp.shortName}. A torcida de ${params.club.city} cobra reação na próxima rodada. ${clubTag(params.club)}`,
      likes: fanReach.likes,
      replies: fanReach.replies,
      sentiment: 'critico',
      tag: 'Torcida',
      contextLine: `Confiança ${params.supporterConfidence} · ${tableLine}`,
    });
    if (motm && motm.form < 55) {
      posts.push({
        id: `soc-match-${params.fixture.id}-forma`,
        day: params.day,
        authorName: media.name,
        handle: media.handle,
        authorType: 'midia',
        verified: true,
        authorSeed: media.seed,
        relatedPlayerIds: [motm.id],
        text: `${motm.name} saiu de ${venue} com forma ${Math.round(motm.form)}. O ${params.club.shortName} precisa recuperar o ${motm.position} antes do próximo compromisso.`,
        likes: fanReach.likes,
        replies: fanReach.replies,
        sentiment: 'critico',
        tag: 'Forma',
        contextLine: playerContext(motm),
      });
    }
  } else {
    posts.push({
      id: `soc-match-${params.fixture.id}-midia`,
      day: params.day,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      authorSeed: media.seed,
      text: `Tudo igual em ${venue}: ${params.club.shortName} ${score} ${params.opp.shortName}. Equipe de ${params.coachName}: ${tableLine}.`,
      likes: clubReach.likes,
      replies: clubReach.replies,
      sentiment: 'neutro',
      tag: 'Placar',
      contextLine: factLine || tableLine,
      mediaCard: matchCard({
        club: params.club,
        opp: params.opp,
        channel: media.name,
        headline: 'TUDO IGUAL NO PLACAR',
        tableLine,
        score,
        scorers: userScorerIds,
        motmName: motm?.name,
        factLine,
        venue,
      }),
    });
    posts.push({
      id: `soc-match-${params.fixture.id}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      authorSeed: fan.seed,
      text: `Empate em ${score} com o ${params.opp.shortName}. Faltou capricho na frente, mas o ponto entra na conta do ${params.club.shortName}.`,
      likes: fanReach.likes,
      replies: fanReach.replies,
      sentiment: 'neutro',
      tag: 'Torcida',
      contextLine: `Torcida ${params.supporterConfidence} · ${venue}`,
    });
    if (motm) {
      posts.push({
        id: `soc-match-${params.fixture.id}-plr`,
        day: params.day,
        authorName: motm.name,
        handle: makePersonHandle(motm.shortName, params.club.shortName),
        authorType: 'jogador',
        verified: true,
        authorPlayerId: motm.id,
        authorClubId: params.club.id,
        authorSeed: motm.id,
        relatedPlayerIds: [motm.id],
        text: `Ponto somado em ${venue}. O ${params.club.shortName} precisava de consistência e o grupo respondeu.`,
        likes: socialReach(params.club, seed + 9, 0.95).likes,
        replies: socialReach(params.club, seed + 9, 0.95).replies,
        sentiment: 'neutro',
        tag: 'Destaque',
        contextLine: playerContext(motm),
        mediaCard: {
          kind: 'milestone',
          channel: media.name,
          headline: `DESTAQUE: ${motm.shortName.toUpperCase()}`,
          subline: `${motm.position} · OVR ${motm.overall} · forma ${Math.round(motm.form)} · ${motm.goals === 1 ? '1 gol' : `${motm.goals} gols`} na temporada`,
          primaryColor: params.club.colors.primary,
          secondaryColor: params.club.colors.secondary,
          badgeLeft: params.club.shortName,
          badgeRight: motm.shirtNumber ? `#${motm.shirtNumber}` : motm.position,
          playerId: motm.id,
          playerName: motm.name,
          venue,
        },
      });
    }
  }

  return posts;
}

export function buildSigningSocialPosts(params: {
  day: number;
  club: Club;
  player: Player;
  kind: 'compra' | 'livre' | 'base';
  fee?: number;
  /** Faixa observada de quem sobe da base; o potencial exato não vai a público. */
  potentialLabel?: string;
  state: GameState;
}): SocialPost[] {
  const seed = hashDeterministic(`sign-${params.day}-${params.player.id}-${params.kind}`);
  const fan = buildFanIdentity(params.state, `sign-fan-${params.player.id}-${params.day}`);
  const media = buildMediaOutlet(params.club, seed + 1);
  const isYouth = params.kind === 'base';
  const reach = socialReach(params.club, seed, params.player.overall >= 76 ? 1.25 : 0.85);

  const officialPost: SocialPost = {
    id: `soc-sign-${params.day}-${params.player.id}-clube`,
    day: params.day,
    authorName: params.club.name,
    handle: makeClubHandle(params.club.shortName),
    authorType: 'clube',
    verified: true,
    authorClubId: params.club.id,
    authorSeed: params.club.id,
    relatedPlayerIds: [params.player.id],
    text: isYouth
      ? `Cria da base: ${params.player.name} (${params.player.position}, ${params.player.age} anos) sobe ao profissional do ${params.club.shortName}. ${clubTag(params.club)}`
      : `Bem-vindo, ${params.player.shortName}! ${params.player.name} (${params.player.position}, OVR ${params.player.overall}) é reforço do ${params.club.name}. ${clubTag(params.club)}`,
    likes: reach.likes,
    replies: reach.replies,
    sentiment: 'positivo',
    tag: isYouth ? 'Base' : 'Mercado',
    contextLine: playerContext(params.player),
    mediaCard: {
      kind: 'signing',
      channel: media.name,
      headline: isYouth
        ? `JOIA DA BASE: ${params.player.shortName.toUpperCase()}`
        : `${params.player.shortName.toUpperCase()} NO ${params.club.shortName}`,
      subline: isYouth
        ? `${params.player.position} · ${params.player.age} anos${params.potentialLabel ? ` · POT ${params.potentialLabel}` : ''}`
        : `${params.player.position} · OVR ${params.player.overall}${params.fee ? ` · ${formatFeeShort(params.fee)}` : ' · passe livre'}`,
      primaryColor: params.club.colors.primary,
      secondaryColor: params.club.colors.secondary,
      badgeLeft: params.club.shortName,
      badgeRight: params.player.shirtNumber ? `#${params.player.shirtNumber}` : params.player.position,
      playerId: params.player.id,
      playerName: params.player.name,
      homeClubId: params.club.id,
    },
  };

  const reactionPost: SocialPost =
    params.player.overall >= 76
      ? {
          id: `soc-sign-${params.day}-${params.player.id}-midia`,
          day: params.day,
          authorName: media.name,
          handle: media.handle,
          authorType: 'midia',
          verified: true,
          authorSeed: media.seed,
          relatedPlayerIds: [params.player.id],
          text: `${params.player.name} chega ao ${params.club.shortName} com status de titular${params.fee ? ` por ${formatFeeShort(params.fee)}` : ' sem taxa de transferência'}. Forma atual ${Math.round(params.player.form)}.`,
          likes: socialReach(params.club, seed + 4, 0.8).likes,
          replies: socialReach(params.club, seed + 4, 0.8).replies,
          sentiment: 'positivo',
          tag: 'Mercado',
          contextLine: playerContext(params.player),
        }
      : {
          id: `soc-sign-${params.day}-${params.player.id}-fan`,
          day: params.day,
          authorName: fan.name,
          handle: fan.handle,
          authorType: 'torcedor',
          authorSeed: fan.seed,
          relatedPlayerIds: [params.player.id],
          text: isYouth
            ? `${params.player.name} ${params.potentialLabel ? `tem potencial estimado em ${params.potentialLabel}` : 'chega da base'}. A torcida de ${params.club.city} quer minutagem para o garoto.`
            : `Aposta em ${params.player.name} (${params.player.position}, OVR ${params.player.overall}). Pode compor o elenco do ${params.club.shortName}.`,
          likes: socialReach(params.club, seed + 6, 0.4).likes,
          replies: socialReach(params.club, seed + 6, 0.4).replies,
          sentiment: 'positivo',
          tag: isYouth ? 'Base' : 'Torcida',
          contextLine: playerContext(params.player),
        };

  return [officialPost, reactionPost];
}

export function buildFarewellSocialPosts(params: {
  season: number;
  day: number;
  club: Club;
  player: Player;
  identificationTier: string;
  transferFee: number;
  state: GameState;
}): SocialPost[] {
  if (params.identificationTier === 'profissional') return [];
  const seed = hashDeterministic(
    `farewell-${params.season}-${params.day}-${params.club.id}-${params.player.id}`,
  );
  const fan = buildFanIdentity(params.state, `farewell-fan-${params.player.id}`);

  if (params.identificationTier === 'idolo') {
    return [
      {
        id: `soc-farewell-${params.season}-${params.day}-${params.player.id}-plr`,
        day: params.day,
        authorName: params.player.name,
        handle: makePersonHandle(params.player.shortName, params.club.shortName),
        authorType: 'jogador',
        verified: true,
        authorPlayerId: params.player.id,
        authorClubId: params.club.id,
        authorSeed: params.player.id,
        relatedPlayerIds: [params.player.id],
        text: params.player.isYouthProspect
          ? `Hora de me despedir. Obrigado, torcida do ${params.club.shortName}. ${clubTag(params.club)}`
          : `Levo o ${params.club.shortName} no peito. ${params.player.appearances} jogos com essa camisa. Até logo, ${params.club.city}. ${clubTag(params.club)}`,
        likes: socialReach(params.club, seed, 1.4).likes,
        replies: socialReach(params.club, seed, 1.4).replies,
        sentiment: 'neutro',
        tag: 'Despedida',
        contextLine: playerContext(params.player),
        mediaCard: {
          kind: 'milestone',
          channel: buildMediaOutlet(params.club, seed).name,
          headline: `DESPEDIDA DE ${params.player.shortName.toUpperCase()}`,
          subline: `${params.player.appearances} jogos · ${params.player.goals} gols · ${formatFeeShort(params.transferFee)}`,
          primaryColor: params.club.colors.primary,
          secondaryColor: params.club.colors.secondary,
          badgeLeft: params.club.shortName,
          badgeRight: params.player.shirtNumber ? `#${params.player.shirtNumber}` : params.player.position,
          playerId: params.player.id,
          playerName: params.player.name,
        },
      },
      {
        id: `soc-farewell-${params.season}-${params.day}-${params.player.id}-fan`,
        day: params.day,
        authorName: fan.name,
        handle: fan.handle,
        authorType: 'torcedor',
        authorSeed: fan.seed,
        relatedPlayerIds: [params.player.id],
        text: `A diretoria vende ${params.player.name} por ${formatFeeShort(params.transferFee)}. Ídolo do ${params.club.shortName} não se negocia assim. ${clubTag(params.club)}`,
        likes: socialReach(params.club, seed + 2, 0.9).likes,
        replies: socialReach(params.club, seed + 2, 0.9).replies,
        sentiment: 'critico',
        tag: 'Torcida',
        contextLine: playerContext(params.player),
      },
    ];
  }

  return [
    {
      id: `soc-farewell-${params.season}-${params.day}-${params.player.id}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      authorSeed: fan.seed,
      relatedPlayerIds: [params.player.id],
      text: params.player.isYouthProspect
        ? `Dói ver o cria ${params.player.name} sair do ${params.club.shortName}. Honrou o manto. Sucesso! ${clubTag(params.club)}`
        : `${params.player.name} deixa o ${params.club.shortName} após ${params.player.appearances} jogos. Boa sorte na sequência. ${clubTag(params.club)}`,
      likes: socialReach(params.club, seed, 0.55).likes,
      replies: socialReach(params.club, seed, 0.55).replies,
      sentiment: 'neutro',
      tag: 'Despedida',
      contextLine: playerContext(params.player),
    },
  ];
}

export function buildPressSocialPosts(params: {
  day: number;
  club: Club;
  coachName: string;
  optionId: string;
  headline: string;
  supporterDelta: number;
  state: GameState;
}): SocialPost[] {
  const seed = hashDeterministic(`press-${params.day}-${params.optionId}`);
  const media = buildMediaOutlet(params.club, seed);
  const fan = buildFanIdentity(params.state, `press-fan-${params.day}-${params.optionId}`);
  const sentiment: SocialPost['sentiment'] =
    params.supporterDelta > 0 ? 'positivo' : params.supporterDelta < 0 ? 'critico' : 'neutro';

  return [
    {
      id: `soc-press-${params.day}-${params.optionId}-midia`,
      day: params.day,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      authorSeed: media.seed,
      text: `Coletiva em ${params.club.city}: ${params.headline} A fala de ${params.coachName} repercute no ${params.club.shortName}.`,
      likes: socialReach(params.club, seed, 0.75).likes,
      replies: socialReach(params.club, seed, 0.75).replies,
      sentiment,
      tag: 'Coletiva',
      contextLine: `Torcida ${params.state.supporterConfidence} · diretoria ${params.state.boardConfidence}`,
    },
    {
      id: `soc-press-${params.day}-${params.optionId}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      authorSeed: fan.seed,
      text:
        sentiment === 'positivo'
          ? `${fan.name.split(' ')[0]}: gostei da postura do ${params.coachName}. A torcida do ${params.club.shortName} precisava ouvir isso.`
          : sentiment === 'critico'
            ? `A fala do ${params.coachName} não pegou bem em ${params.club.city}. Agora é responder em campo.`
            : `Coletiva protocolar do ${params.coachName}. O foco do ${params.club.shortName} é o próximo jogo.`,
      likes: socialReach(params.club, seed + 3, 0.4).likes,
      replies: socialReach(params.club, seed + 3, 0.4).replies,
      sentiment,
      tag: 'Torcida',
    },
  ];
}

export function buildDailySocialPosts(params: {
  state: GameState;
  injuryName?: string;
  injuryLabel?: string;
}): SocialPost[] {
  const club = userClubOf(params.state);
  const seed = hashDeterministic(`day-${params.state.currentDay}-${club.id}`);
  const media = buildMediaOutlet(club, seed);
  const fan = buildFanIdentity(params.state, `day-fan-${params.state.currentDay}-${club.id}`);
  const posts: SocialPost[] = [];

  if (params.injuryName && params.injuryLabel) {
    const injured = club.players.find(
      (p) => p.name === params.injuryName || p.shortName === params.injuryName,
    );
    posts.push({
      id: `soc-day-${params.state.currentDay}-inj-${hashDeterministic(params.injuryName) % 9999}`,
      day: params.state.currentDay,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      authorSeed: media.seed,
      relatedPlayerIds: injured ? [injured.id] : undefined,
      authorPlayerId: injured?.id,
      text: `DM do ${club.shortName}: ${params.injuryName} sofre ${params.injuryLabel} e vira preocupação para ${params.state.coach.name}.${injured ? ` Forma ${Math.round(injured.form)} · ${injured.injuredDays === 1 ? '1 dia previsto' : `${injured.injuredDays} dias previstos`}.` : ''}`,
      likes: socialReach(club, seed, 0.7).likes,
      replies: socialReach(club, seed, 0.7).replies,
      sentiment: 'critico',
      tag: 'DM',
      contextLine: injured ? playerContext(injured) : params.injuryLabel,
    });
    return posts;
  }

  const nextFix = nextUserFixtureOf(params.state);
  const daysToMatch = nextFix ? nextFix.day - params.state.currentDay : 99;
  if (daysToMatch === 1 && nextFix) {
    const oppId = nextFix.homeClubId === club.id ? nextFix.awayClubId : nextFix.homeClubId;
    const opp = params.state.clubs.find((c) => c.id === oppId);
    if (opp) {
      const venue = nextFix.homeClubId === club.id ? club.stadium : opp.stadium;
      posts.push({
        id: `soc-day-${params.state.currentDay}-vespera`,
        day: params.state.currentDay,
        authorName: media.name,
        handle: media.handle,
        authorType: 'midia',
        verified: true,
        authorSeed: media.seed,
        text: `Véspera em ${club.city}: ${club.shortName} enfrenta o ${opp.shortName} amanhã em ${venue}. Reputação ${club.reputation} x ${opp.reputation}.`,
        likes: socialReach(club, seed, 0.8).likes,
        replies: socialReach(club, seed, 0.8).replies,
        sentiment: 'neutro',
        tag: 'Pré-jogo',
        contextLine: `${competitionContext(params.state, nextFix).label} · torcida ${params.state.supporterConfidence}`,
        mediaCard: {
          kind: 'match',
          channel: media.name,
          headline: `${club.shortName} x ${opp.shortName}`,
          subline: `${club.name} x ${opp.name} · ${venue} · reputação ${club.reputation} x ${opp.reputation}`,
          primaryColor: club.colors.primary,
          secondaryColor: opp.colors.primary,
          badgeLeft: club.shortName,
          badgeRight: opp.shortName,
          homeClubId: club.id,
          awayClubId: opp.id,
          venue,
        },
      });
      return posts;
    }
  }

  if (params.state.currentDay % 3 !== 0 && params.state.currentDay !== 2) return posts;

  const leader = formLeaders(club, 1)[0];
  const focus = TRAINING_FOCUS_PT[params.state.trainingFocus] ?? params.state.trainingFocus;
  const moodPositive = params.state.supporterConfidence >= 65;
  const moodCritical = params.state.supporterConfidence < 45;
  const reach = socialReach(club, seed, moodPositive ? 0.7 : 0.45);

  if (leader && moodPositive) {
    posts.push({
      id: `soc-day-${params.state.currentDay}-pulse`,
      day: params.state.currentDay,
      authorName: club.name,
      handle: makeClubHandle(club.shortName),
      authorType: 'clube',
      verified: true,
      authorClubId: club.id,
      authorSeed: club.id,
      relatedPlayerIds: [leader.id],
      text: `CT em ${club.city}: foco em ${focus}. ${leader.shortName} lidera a forma do elenco (${Math.round(leader.form)}). Grupo fechado com ${params.state.coach.name}. ${clubTag(club)}`,
      likes: reach.likes,
      replies: reach.replies,
      sentiment: 'positivo',
      tag: 'Dia a Dia',
      contextLine: playerContext(leader),
    });
    return posts;
  }

  posts.push({
    id: `soc-day-${params.state.currentDay}-pulse`,
    day: params.state.currentDay,
    authorName: moodPositive ? club.name : fan.name,
    handle: moodPositive ? makeClubHandle(club.shortName) : fan.handle,
    authorType: moodPositive ? 'clube' : 'torcedor',
    verified: moodPositive,
    authorClubId: moodPositive ? club.id : undefined,
    authorSeed: moodPositive ? club.id : fan.seed,
    relatedPlayerIds: leader ? [leader.id] : undefined,
    text: moodCritical
      ? `Clima tenso em ${club.city}. A torcida do ${club.shortName} espera reação já no próximo jogo. Confiança em ${params.state.supporterConfidence}.`
      : `Treino no ${club.stadium}: foco em ${focus}.${leader ? ` ${leader.shortName} aparece com forma ${Math.round(leader.form)}.` : ''} A arquibancada quer ver isso em campo.`,
    likes: reach.likes,
    replies: reach.replies,
    sentiment: moodPositive ? 'positivo' : moodCritical ? 'critico' : 'neutro',
    tag: 'Dia a Dia',
    contextLine: leader ? playerContext(leader) : `Foco ${focus}`,
  });
  return posts;
}

export function buildLoanSocialPost(params: {
  day: number;
  club: Club;
  player: Player;
  destinationName: string;
  destinationShort: string;
  weeks: number;
  tierLabel: string;
  offerId: string;
}): SocialPost {
  const media = buildMediaOutlet(params.club, hashDeterministic(params.offerId));
  const reach = socialReach(params.club, hashDeterministic(params.offerId), 0.55);
  return {
    id: `soc-loan-${params.day}-${params.player.id}`,
    day: params.day,
    authorName: params.club.name,
    handle: makeClubHandle(params.club.shortName),
    authorType: 'clube',
    verified: true,
    authorClubId: params.club.id,
    authorSeed: params.club.id,
    relatedPlayerIds: [params.player.id],
    text: `Empréstimo: ${params.player.name} defende o ${params.destinationName} (${params.tierLabel}) por ${params.weeks} semanas. Boa sorte, ${params.player.shortName}. ${clubTag(params.club)}`,
    likes: reach.likes,
    replies: reach.replies,
    sentiment: 'neutro',
    tag: 'Empréstimo',
    contextLine: playerContext(params.player),
    mediaCard: {
      kind: 'milestone',
      channel: media.name,
      headline: `${params.player.shortName.toUpperCase()} EMPRESTADO`,
      subline: `${params.destinationShort} · ${params.weeks} semanas · OVR ${params.player.overall}`,
      primaryColor: params.club.colors.primary,
      secondaryColor: params.club.colors.secondary,
      badgeLeft: params.club.shortName,
      badgeRight: params.destinationShort,
      playerId: params.player.id,
      playerName: params.player.name,
    },
  };
}

export function buildShirtSalesSocialPost(params: {
  seasonYear: number;
  day: number;
  club: Club;
  player: Player;
  shirtNumber: number;
  salesBonus: number;
}): SocialPost {
  const seed = hashDeterministic(
    `shirt-sales-${params.seasonYear}-${params.day}-${params.player.id}-${params.shirtNumber}`,
  );
  const media = buildMediaOutlet(params.club, seed);
  const reach = socialReach(params.club, seed, 1.3);
  return {
    id: `soc-shirt-${params.seasonYear}-${params.day}-${params.player.id}`,
    day: params.day,
    authorName: params.club.name,
    handle: makeClubHandle(params.club.shortName),
    authorType: 'clube',
    verified: true,
    authorClubId: params.club.id,
    authorSeed: params.club.id,
    relatedPlayerIds: [params.player.id],
    text: `A camisa #${params.shirtNumber} de ${params.player.name} esgotou nas lojas do ${params.club.shortName}. ${formatFeeShort(params.salesBonus)} em vendas oficiais. ${clubTag(params.club)}`,
    likes: reach.likes,
    replies: reach.replies,
    sentiment: 'positivo',
    tag: 'Marketing',
    contextLine: playerContext(params.player),
    mediaCard: {
      kind: 'milestone',
      channel: media.name,
      headline: `CAMISA #${params.shirtNumber} ESGOTADA`,
      subline: `${params.player.name} · ${formatFeeShort(params.salesBonus)} em vendas`,
      primaryColor: params.club.colors.primary,
      secondaryColor: params.club.colors.secondary,
      badgeLeft: params.club.shortName,
      badgeRight: `#${params.shirtNumber}`,
      playerId: params.player.id,
      playerName: params.player.name,
    },
  };
}

function evaluateReplySupporterDelta(replyText: string, sentiment: SocialPost['sentiment']): number {
  const normalized = replyText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (HOSTILE_REPLY_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return -2;
  }

  let positiveHits = 0;
  for (const kw of POSITIVE_REPLY_KEYWORDS) {
    if (normalized.includes(kw)) positiveHits += 1;
  }

  if (positiveHits >= 2 || (positiveHits >= 1 && replyText.length >= 18)) {
    return sentiment === 'critico' ? 3 : 2;
  }
  return sentiment === 'critico' ? 1 : 1;
}

function bumpPlayerMorale(state: GameState, playerId: string, delta: number): GameState {
  if (!playerId || delta === 0) return state;
  return {
    ...state,
    clubs: state.clubs.map((club) => {
      if (club.id !== state.userClubId) return club;
      return {
        ...club,
        players: club.players.map((p) =>
          p.id === playerId ? { ...p, morale: clamp(p.morale + delta, 15, 100) } : p,
        ),
      };
    }),
  };
}

export function interactSocialPost(
  state: GameState,
  postId: string,
  action: 'like' | 'save' | 'repost' | 'reply',
  replyText?: string,
): GameState {
  const feed = state.socialFeed ?? [];
  const targetIndex = feed.findIndex((p) => p.id === postId);
  if (targetIndex < 0) return state;

  const post = feed[targetIndex];
  let updatedPost: SocialPost = post;
  let supporterDelta = 0;
  let nextState = state;
  const firstCareerTouch = !post.careerEffectApplied;

  if (action === 'like') {
    const nextLiked = !post.likedByUser;
    updatedPost = {
      ...post,
      likedByUser: nextLiked,
      likes: Math.max(0, post.likes + (nextLiked ? 1 : -1)),
    };
    if (nextLiked && firstCareerTouch) {
      if (post.authorType === 'jogador' && post.authorPlayerId) {
        nextState = bumpPlayerMorale(nextState, post.authorPlayerId, 2);
      } else if (post.sentiment === 'positivo') {
        supporterDelta = 1;
      }
      updatedPost = { ...updatedPost, careerEffectApplied: true };
    }
  } else if (action === 'save') {
    updatedPost = {
      ...post,
      savedByUser: !post.savedByUser,
    };
  } else if (action === 'repost') {
    const nextReposted = !post.repostedByUser;
    const delta = nextReposted ? 1 : -1;
    updatedPost = {
      ...post,
      repostedByUser: nextReposted,
      likes: Math.max(0, post.likes + delta),
      replies: Math.max(0, post.replies + delta),
    };
    if (nextReposted && firstCareerTouch) {
      if (post.sentiment === 'critico' && !post.userReply) {
        supporterDelta = -1;
      } else if (post.sentiment === 'positivo') {
        supporterDelta = 1;
        if (post.authorPlayerId) nextState = bumpPlayerMorale(nextState, post.authorPlayerId, 1);
      }
      updatedPost = { ...updatedPost, careerEffectApplied: true };
    }
  } else if (action === 'reply') {
    const cleanReply = (replyText ?? '').trim();
    if (!cleanReply) return state;
    const isFirstReply = !post.userReply;
    updatedPost = {
      ...post,
      userReply: cleanReply,
      userReplyHandle: buildCoachSocialHandle(state.coach.name),
      replies: isFirstReply ? post.replies + 1 : post.replies,
    };
    if (isFirstReply) {
      supporterDelta = evaluateReplySupporterDelta(cleanReply, post.sentiment);
      if (post.authorType === 'jogador' && post.authorPlayerId) {
        nextState = bumpPlayerMorale(nextState, post.authorPlayerId, supporterDelta >= 0 ? 3 : -2);
      }
      updatedPost = { ...updatedPost, careerEffectApplied: true };
    }
  }

  const nextFeed = feed.map((item, idx) => (idx === targetIndex ? updatedPost : item));
  const nextSupporterConfidence =
    supporterDelta !== 0
      ? clamp(nextState.supporterConfidence + supporterDelta, 0, 100)
      : nextState.supporterConfidence;

  return {
    ...nextState,
    socialFeed: nextFeed,
    supporterConfidence: nextSupporterConfidence,
  };
}

export function socialQuickReplies(post: SocialPost, club: Club, coachName: string): string[] {
  if (post.sentiment === 'critico') {
    return [
      `Respeito a cobrança da torcida do ${club.shortName}. Vamos dar resposta em campo.`,
      `Grupo fechado e trabalhando forte no ${club.stadium} para o próximo jogo.`,
    ];
  }
  if (post.authorType === 'jogador') {
    return [
      `Obrigado, ${post.authorName.split(' ')[0]}. Seguimos juntos pelo ${club.shortName}.`,
      `${coachName} conta com você. Pés no chão e trabalho diário.`,
    ];
  }
  return [
    `Obrigado pelo apoio da torcida de ${club.city}. Seguimos juntos.`,
    `Pés no chão e trabalho diário pelo ${club.shortName}.`,
  ];
}
