import { computeStandings, mapSimResultToLegacy, simulateMatch } from './matchEngine';
import {
  buildAppearanceBonusRecord,
  buildInstallmentSchedule,
  evaluateStructuredOfferValue,
  evaluateSwapPlayerForClub,
  settlePendingMarketCommitments,
} from './marketDealsEngine';
import {
  acceptMidSeasonManagerJob,
  applyForManagerJob,
  completeManagerInterview,
  refreshMidSeasonJobMarket,
} from './managerMarketEngine';
import {
  computeClubPitchPartnerships,
  computeOpponentInstructionEffect,
  recordMatchPartnershipsForClub,
} from './pranchetaProEngine';
import {
  applyDirectCompetitorReaction,
  applyIdolSaleReaction,
  applyMedicalRiskDecision,
  createMentoringPair,
  criticizePlayerPublicly,
  holdTeamMeeting,
  praisePlayerPublicly,
  processDailyClubLife,
  recordMatchPromisesProgress,
  registerPlayerPromise,
  removeMentoringPair,
  resolvePostMatchInjectionRisks,
  setPlayerPositionRetraining,
} from './clubLifeEngine';
import {
  exerciseLoanBuyOption,
  settleSeasonPreContracts,
  signBosmanPreContract,
  signLoanWithBuyOption,
} from './mercadoRaizEngine';
import {
  TRAINING_INTENSITY_EFFECTS,
  TRAINING_MICROCYCLE_CATALOG,
  computePlayerPersonality,
} from './deepSystems';
import {
  advanceCompetitionStages,
  applyMatchImpactOnClubs,
  buildSimultaneousCompetitions,
  getLeagueShortNameForTier,
  getLeagueTierFromId,
  resolveKnockoutDrawOnResult,
  scheduleFriendlyMatch,
  simulateBatchAiFixtures,
} from './competitionsEngine';
import {
  appendWorldMemory,
  recordCoachDecision,
  recordPlayerInjuryHistory,
  recordPlayerTransferHistory,
  runLivingWorldPulse,
  snapshotSeasonHistoryBeforeRollover,
  updateHistoryAfterMatches,
} from './historyEngine';
import {
  buildInternationalSchedule,
  evaluateNationalTeamInvites,
  simulateInternationalWindow,
} from './nationalTeamsEngine';
import {
  computeSeasonAwardsReport,
  computeWorldRankings,
} from './awardsAndRankingsEngine';
import {
  computeMatchdayGateRevenue,
  createSeededRng,
  deriveFixtureMatchSeed,
  evaluateBoardConfidence,
  evaluateFanMatchReaction,
  evaluateFanSaleReaction,
  evaluateTransferNegotiation,
  generateContextualMediaStory,
  runDailySimulationCycle,
  selectOpponentLineup,
  simulateRoundAsync,
  updateTeamCohesion,
  wrapRng,
  type MatchSectorAdjustments,
  type SimClub,
  type SimMatchFixture,
  type SimMatchResult,
  type SimPlayer,
  type SimTrainingFocus,
} from '../sim';
import type {
  BoardFavorKind,
  CareerScene,
  Club,
  Cm16TeamInstructions,
  CustomTacticSlot,
  DefensiveLine,
  FieldWidth,
  FormationId,
  GameState,
  IndividualTrainingFocus,
  LoanOffer,
  MatchFixture,
  MatchTempo,
  Mentality,
  NewsItem,
  Player,
  PlayerConversation,
  Pressing,
  ScoutingAssignmentId,
  SlotRoleAssignment,
  SocialPost,
  TacticalStyle,
  TrainingFocus,
  TrophyRecord,
} from './types';
import { createNewGameState, pickBestLineup } from './worldGenerator';
import {
  buildBoardMeetingPresentationEvent,
  buildCareerFactPresentationEvent,
  buildDerbyPresentationEvent,
  buildPlayerFarewellEvent,
  buildSeasonOutcomePresentationEvent,
  buildTransferPresentationEvent,
  computeClubIdentificationTier,
  type ClubIdentificationTier,
} from './presentationEvents';
import { enqueuePresentationEvent } from './presentationQueue';
import {
  DEFAULT_TRANSFER_CLAUSE_CONFIG,
  makeTransferSettlementId,
  settleSellOnTransfer,
  validReleaseClauseAmount,
} from './transferClauses';
import { processLoanCycle, withLoanSnapshot } from './loanCycle';
import {
  YOUTH_SCOUTING_REGIONS,
  advanceYouthScoutingDay,
  cancelYouthScoutingMission,
  startYouthScoutingMission,
} from './youthScoutingNetwork';

export {
  YOUTH_SCOUTING_REGIONS,
  advanceYouthScoutingDay,
  cancelYouthScoutingMission,
  scheduleFriendlyMatch,
  startYouthScoutingMission,
};

export function getUserClub(state: GameState): Club {
  return state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
}

function hashDeterministic(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function makeClubHandle(shortName: string): string {
  const clean = shortName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  return `@${clean || 'clube'}oficial`;
}

export function buildCoachSocialHandle(coachName: string): string {
  const clean = (coachName ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  return `@tec${clean || 'tecnico'}`;
}

const MEDIA_CARD_CHANNELS = [
  'PranchetaTV',
  'Futebol ao Vivo',
  'Central da Bola',
] as const;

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

function evaluateReplySupporterDelta(replyText: string): number {
  const normalized = replyText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (HOSTILE_REPLY_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return -1;
  }

  let positiveHits = 0;
  for (const kw of POSITIVE_REPLY_KEYWORDS) {
    if (normalized.includes(kw)) positiveHits += 1;
  }

  if (positiveHits >= 2 || (positiveHits >= 1 && replyText.length >= 18)) {
    return 2;
  }
  return 1;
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

  if (action === 'like') {
    const nextLiked = !post.likedByUser;
    updatedPost = {
      ...post,
      likedByUser: nextLiked,
      likes: Math.max(0, post.likes + (nextLiked ? 1 : -1)),
    };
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
      supporterDelta = evaluateReplySupporterDelta(cleanReply);
    }
  }

  const nextFeed = feed.map((item, idx) => (idx === targetIndex ? updatedPost : item));
  const nextSupporterConfidence =
    supporterDelta !== 0
      ? Math.max(0, Math.min(100, state.supporterConfidence + supporterDelta))
      : state.supporterConfidence;

  return {
    ...state,
    socialFeed: nextFeed,
    supporterConfidence: nextSupporterConfidence,
  };
}

function prependSocialPosts(
  existing: SocialPost[] | undefined,
  incoming: SocialPost[]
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

const FAN_ACCOUNTS: Array<{ name: string; handle: string }> = [
  { name: 'Arquibancada Raiz', handle: '@arquibancadaraiz' },
  { name: 'Camisa 12 Depressão', handle: '@camisa12dep' },
  { name: 'Setor Norte FC', handle: '@setornortefc' },
  { name: 'Tático de Sofá', handle: '@taticodesofa' },
  { name: 'Bola na Rede BR', handle: '@bolanarede_br' },
  { name: 'Corneta Fiel', handle: '@cornetafiel' },
];

const MEDIA_ACCOUNTS: Array<{ name: string; handle: string }> = [
  { name: 'Central do Mercado BR', handle: '@centralmercadobr' },
  { name: 'Prancheta Esporte', handle: '@pranchetaesporte' },
  { name: 'Radar da Bola', handle: '@radardabola' },
  { name: 'Plantão Futebol', handle: '@plantaofutebol' },
];

function buildMatchSocialPosts(params: {
  fixtureId: string;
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
  starPlayer?: string;
}): SocialPost[] {
  const seed = hashDeterministic(`${params.fixtureId}-${params.day}-${params.club.id}`);
  const fan = FAN_ACCOUNTS[seed % FAN_ACCOUNTS.length];
  const media = MEDIA_ACCOUNTS[(seed + 2) % MEDIA_ACCOUNTS.length];
  const channel = MEDIA_CARD_CHANNELS[seed % MEDIA_CARD_CHANNELS.length];
  const score = `${params.userGoals}x${params.oppGoals}`;
  const clubTag = `#${params.club.shortName}`;

  const posts: SocialPost[] = [];

  if (params.won) {
    const bigWin = params.userGoals - params.oppGoals >= 2;
    posts.push({
      id: `soc-match-${params.fixtureId}-clube`,
      day: params.day,
      authorName: params.club.name,
      handle: makeClubHandle(params.club.shortName),
      authorType: 'clube',
      verified: true,
      text: params.isDerby
        ? `VITÓRIA NO CLÁSSICO! ${params.club.shortName} vence o ${params.opp.shortName} por ${score} com entrega total em campo! ${clubTag}`
        : `Fim de jogo! ${params.club.shortName} ${score} ${params.opp.shortName}. Mais 3 pontos na conta do grupo! ${clubTag}`,
      likes: 1800 + (seed % 4200) + (params.isDerby ? 2500 : 0),
      replies: 140 + (seed % 380),
      sentiment: 'positivo',
      tag: 'Pós-Jogo',
      mediaCard: {
        kind: 'match',
        channel,
        headline: params.isDerby
          ? `VITÓRIA NO CLÁSSICO!`
          : `${params.club.shortName} VENCE EM CAMPO`,
        subline: `${params.club.name} x ${params.opp.name} • ${params.rank}º na tabela`,
        primaryColor: params.club.colors.primary,
        secondaryColor: params.opp.colors.primary,
        badgeLeft: params.club.shortName,
        badgeRight: params.opp.shortName,
        score,
      },
    });
    posts.push({
      id: `soc-match-${params.fixtureId}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      text: bigWin
        ? `Que atuação absurda do time do ${params.coachName}! ${score} no ${params.opp.shortName} jogando bonito. Assim dá pra sonhar alto!`
        : `Vitória suada contra o ${params.opp.shortName}, ${params.club.shortName} em ${params.rank}º lugar. O trabalho do ${params.coachName} está encaixando!`,
      likes: 420 + (seed % 1400),
      replies: 48 + (seed % 160),
      sentiment: 'positivo',
      tag: 'Torcida',
    });
    if (params.starPlayer) {
      const playerHandle = `@${params.starPlayer.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14)}`;
      posts.push({
        id: `soc-match-${params.fixtureId}-plr`,
        day: params.day,
        authorName: params.starPlayer,
        handle: playerHandle,
        authorType: 'jogador',
        verified: true,
        text: `Feliz demais pelo gol e pelos 3 pontos hoje! Obrigado à torcida do ${params.club.shortName} pelo apoio até o último minuto.`,
        likes: 2200 + (seed % 3900),
        replies: 190 + (seed % 420),
        sentiment: 'positivo',
        tag: 'Destaque',
      });
    }
  } else if (params.lost) {
    posts.push({
      id: `soc-match-${params.fixtureId}-midia`,
      day: params.day,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      text: `${params.club.shortName} perde por ${score} para o ${params.opp.shortName} e liga o sinal de alerta. Pressão sobre ${params.coachName} cresce nas redes.`,
      likes: 950 + (seed % 2600),
      replies: 210 + (seed % 520),
      sentiment: 'critico',
      tag: 'Análise',
      mediaCard: {
        kind: 'match',
        channel,
        headline: params.isDerby
          ? `TROPEÇO DURO NO CLÁSSICO`
          : `${params.opp.shortName} LEVA A MELHOR`,
        subline: `${params.club.name} x ${params.opp.name} • ${params.rank}º na tabela`,
        primaryColor: params.opp.colors.primary,
        secondaryColor: params.club.colors.primary,
        badgeLeft: params.club.shortName,
        badgeRight: params.opp.shortName,
        score,
      },
    });
    posts.push({
      id: `soc-match-${params.fixtureId}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      text: params.isDerby
        ? `Perder clássico pro ${params.opp.shortName} desse jeito não dá! Precisa ajustar a marcação urgente, ${params.coachName}.`
        : `Derrota dura contra o ${params.opp.shortName} (${score}). Time precisa reagir já na próxima rodada! ${clubTag}`,
      likes: 310 + (seed % 980),
      replies: 95 + (seed % 290),
      sentiment: 'critico',
      tag: 'Torcida',
    });
  } else {
    posts.push({
      id: `soc-match-${params.fixtureId}-midia`,
      day: params.day,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      text: `Tudo igual: ${params.club.shortName} ${score} ${params.opp.shortName}. Equipe de ${params.coachName} segue em ${params.rank}º na tabela.`,
      likes: 640 + (seed % 1500),
      replies: 85 + (seed % 210),
      sentiment: 'neutro',
      tag: 'Placar',
      mediaCard: {
        kind: 'match',
        channel,
        headline: `TUDO IGUAL NO PLACAR`,
        subline: `${params.club.name} x ${params.opp.name} • ${params.rank}º na tabela`,
        primaryColor: params.club.colors.primary,
        secondaryColor: params.opp.colors.primary,
        badgeLeft: params.club.shortName,
        badgeRight: params.opp.shortName,
        score,
      },
    });
    posts.push({
      id: `soc-match-${params.fixtureId}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      text: `Empate em ${score} com o ${params.opp.shortName}. Faltou caprichar um pouco mais na finalização, mas o ponto soma.`,
      likes: 190 + (seed % 620),
      replies: 32 + (seed % 110),
      sentiment: 'neutro',
      tag: 'Torcida',
    });
  }

  return posts;
}

function buildSigningSocialPosts(params: {
  day: number;
  club: Club;
  player: Player;
  kind: 'compra' | 'livre' | 'base';
  fee?: number;
}): SocialPost[] {
  const seed = hashDeterministic(`sign-${params.day}-${params.player.id}-${params.kind}`);
  const fan = FAN_ACCOUNTS[seed % FAN_ACCOUNTS.length];
  const media = MEDIA_ACCOUNTS[(seed + 1) % MEDIA_ACCOUNTS.length];
  const channel = MEDIA_CARD_CHANNELS[seed % MEDIA_CARD_CHANNELS.length];
  const isYouth = params.kind === 'base';

  const officialPost: SocialPost = {
    id: `soc-sign-${params.day}-${params.player.id}-clube`,
    day: params.day,
    authorName: params.club.name,
    handle: makeClubHandle(params.club.shortName),
    authorType: 'clube',
    verified: true,
    text: isYouth
      ? `CRIADO EM CASA! ${params.player.name} (${params.player.position}, ${params.player.age} anos) sobe oficialmente ao elenco profissional! #${params.club.shortName}`
      : `BEM-VINDO, ${params.player.shortName.toUpperCase()}! ${params.player.name} (${params.player.position}, OVR ${params.player.overall}) é o novo reforço do ${params.club.name}! #${params.club.shortName}`,
    likes: 2100 + (seed % 5400),
    replies: 240 + (seed % 610),
    sentiment: 'positivo',
    tag: isYouth ? 'Base' : 'Mercado',
    mediaCard: {
      kind: 'signing',
      channel,
      headline: isYouth
        ? `JOIA DA BASE: ${params.player.shortName.toUpperCase()}`
        : `FECHADO! ${params.player.shortName.toUpperCase()} NO ${params.club.shortName}`,
      subline: isYouth
        ? `${params.player.position} • ${params.player.age} anos • POT ${params.player.potential}`
        : `${params.player.position} • OVR ${params.player.overall}${params.fee ? ` • ${formatCurrencyShortBRL(params.fee)}` : ' • Passe Livre'}`,
      primaryColor: params.club.colors.primary,
      secondaryColor: params.club.colors.secondary,
      badgeLeft: params.club.shortName,
      badgeRight: params.player.shirtNumber ? `#${params.player.shirtNumber}` : params.player.position,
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
          text: `Contratação de peso! ${params.player.name} chega ao ${params.club.shortName} com status de titular${params.fee ? ` por ${formatCurrencyShortBRL(params.fee)}` : ' sem custos de transferência'}.`,
          likes: 1350 + (seed % 3100),
          replies: 145 + (seed % 380),
          sentiment: 'positivo',
          tag: 'Mercado',
        }
      : {
          id: `soc-sign-${params.day}-${params.player.id}-fan`,
          day: params.day,
          authorName: fan.name,
          handle: fan.handle,
          authorType: 'torcedor',
          text: isYouth
            ? `Boa! ${params.player.name} tem muito potencial (POT ${params.player.potential}). Tem que dar minutagem pro garoto!`
            : `Curti a aposta em ${params.player.name} (${params.player.position}). Boa composição de elenco pro ${params.club.shortName}!`,
          likes: 340 + (seed % 1100),
          replies: 40 + (seed % 130),
          sentiment: 'positivo',
          tag: isYouth ? 'Base' : 'Torcida',
        };

  return [officialPost, reactionPost];
}

function buildFarewellSocialPosts(params: {
  season: number;
  day: number;
  club: Club;
  player: Player;
  identificationTier: ClubIdentificationTier;
  transferFee: number;
}): SocialPost[] {
  if (params.identificationTier === 'profissional') return [];

  const seed = hashDeterministic(
    `farewell-${params.season}-${params.day}-${params.club.id}-${params.player.id}`,
  );
  const fan = FAN_ACCOUNTS[seed % FAN_ACCOUNTS.length];
  const clubTag = `#${params.club.shortName}`;

  if (params.identificationTier === 'idolo') {
    const playerHandle = `@${params.player.shortName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'atleta'}`;
    const playerPost: SocialPost = {
      id: `soc-farewell-${params.season}-${params.day}-${params.player.id}-plr`,
      day: params.day,
      authorName: params.player.name,
      handle: playerHandle,
      authorType: 'jogador',
      verified: true,
      text: params.player.isYouthProspect
        ? `Chegou a hora de me despedir da minha casa. Obrigado por tudo, nação do ${params.club.shortName}. Um dia eu volto! ${clubTag}`
        : `Levo o ${params.club.shortName} para sempre no coração. Obrigado por cada grito na arquibancada. Isso é um até logo! ${clubTag}`,
      likes: 4200 + (seed % 6800),
      replies: 680 + (seed % 1100),
      sentiment: 'neutro',
      tag: 'Despedida',
    };

    const fanBacklashPost: SocialPost = {
      id: `soc-farewell-${params.season}-${params.day}-${params.player.id}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      text: `Absurdo a diretoria vender o ${params.player.name} por ${formatCurrencyShortBRL(params.transferFee)}! Ídolo que ama a camisa do ${params.club.shortName} não se negocia assim. Torcida revoltada! ${clubTag}`,
      likes: 1850 + (seed % 3400),
      replies: 390 + (seed % 780),
      sentiment: 'critico',
      tag: 'Torcida',
    };

    return [playerPost, fanBacklashPost];
  }

  // 'identificado'
  const fanEmotionalPost: SocialPost = {
    id: `soc-farewell-${params.season}-${params.day}-${params.player.id}-fan`,
    day: params.day,
    authorName: fan.name,
    handle: fan.handle,
    authorType: 'torcedor',
    text: params.player.isYouthProspect
      ? `Dói ver um cria da base como o ${params.player.name} saindo do ${params.club.shortName}, mas sempre honrou o manto. Obrigado e sucesso! ${clubTag}`
      : `Vai deixar saudade, ${params.player.name}! Sempre se entregou pelo ${params.club.shortName} (${params.player.appearances} jogos). Boa sorte na nova caminhada! ${clubTag}`,
    likes: 920 + (seed % 2100),
    replies: 145 + (seed % 360),
    sentiment: 'neutro',
    tag: 'Despedida',
  };

  return [fanEmotionalPost];
}

function buildPressSocialPosts(params: {
  day: number;
  club: Club;
  coachName: string;
  optionId: string;
  headline: string;
  supporterDelta: number;
}): SocialPost[] {
  const seed = hashDeterministic(`press-${params.day}-${params.optionId}`);
  const media = MEDIA_ACCOUNTS[seed % MEDIA_ACCOUNTS.length];
  const fan = FAN_ACCOUNTS[(seed + 3) % FAN_ACCOUNTS.length];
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
      text: `COLETIVA: ${params.headline} — declaração de ${params.coachName} repercute nos bastidores do ${params.club.shortName}.`,
      likes: 820 + (seed % 1900),
      replies: 110 + (seed % 320),
      sentiment,
      tag: 'Coletiva',
    },
    {
      id: `soc-press-${params.day}-${params.optionId}-fan`,
      day: params.day,
      authorName: fan.name,
      handle: fan.handle,
      authorType: 'torcedor',
      text:
        sentiment === 'positivo'
          ? `Gostei da postura do ${params.coachName} na coletiva! Falou o que a torcida do ${params.club.shortName} precisava ouvir.`
          : sentiment === 'critico'
            ? `Não pegou bem essa fala do ${params.coachName} na coletiva... agora é responder dentro de campo.`
            : `Coletiva protocolar do ${params.coachName}. Foco total no próximo compromisso do ${params.club.shortName}.`,
      likes: 260 + (seed % 840),
      replies: 42 + (seed % 150),
      sentiment,
      tag: 'Torcida',
    },
  ];
}

function buildDailySocialPost(params: {
  day: number;
  club: Club;
  coachName: string;
  trainingFocus: TrainingFocus;
  supporterConfidence: number;
  injuryName?: string;
  injuryLabel?: string;
}): SocialPost | null {
  const seed = hashDeterministic(`day-${params.day}-${params.club.id}`);

  if (params.injuryName && params.injuryLabel) {
    const media = MEDIA_ACCOUNTS[seed % MEDIA_ACCOUNTS.length];
    return {
      id: `soc-day-${params.day}-inj-${hashDeterministic(params.injuryName) % 9999}`,
      day: params.day,
      authorName: media.name,
      handle: media.handle,
      authorType: 'midia',
      verified: true,
      text: `DM do ${params.club.shortName}: ${params.injuryName} sofre ${params.injuryLabel} no treino e vira preocupação para ${params.coachName}.`,
      likes: 510 + (seed % 1300),
      replies: 80 + (seed % 240),
      sentiment: 'critico',
      tag: 'DM',
    };
  }

  // Generate an ambient post every 3 days (or on day 2 so feed isn't empty early)
  if (params.day % 3 !== 0 && params.day !== 2) return null;

  const fan = FAN_ACCOUNTS[seed % FAN_ACCOUNTS.length];
  const moodPositive = params.supporterConfidence >= 65;
  const moodCritical = params.supporterConfidence < 45;

  return {
    id: `soc-day-${params.day}-pulse`,
    day: params.day,
    authorName: moodPositive ? params.club.name : fan.name,
    handle: moodPositive ? makeClubHandle(params.club.shortName) : fan.handle,
    authorType: moodPositive ? 'clube' : 'torcedor',
    verified: moodPositive,
    text: moodPositive
      ? `Semana de trabalho intenso no CT com foco em "${params.trainingFocus}". Elenco fechado com ${params.coachName} para a sequência! #${params.club.shortName}`
      : moodCritical
        ? `Clima tenso no ${params.club.shortName}. A torcida espera mudança de postura já no próximo jogo.`
        : `Treino forte hoje com foco em ${params.trainingFocus}. Ansioso pra ver como o ${params.club.shortName} vai entrar em campo!`,
    likes: 320 + (seed % 1600),
    replies: 35 + (seed % 180),
    sentiment: moodPositive ? 'positivo' : moodCritical ? 'critico' : 'neutro',
    tag: 'Dia a Dia',
  };
}

function enqueueTransferPresentation(
  state: GameState,
  player: Player,
  transferType: 'compra' | 'livre' | 'base',
  transferFee: number,
  contractYears: number,
): GameState {
  const club = getUserClub(state);
  const event = buildTransferPresentationEvent({
    // GameState ainda não possui um careerId separado; saveId é o identificador
    // estável disponível até a migração definitiva do modelo de carreira.
    careerId: state.saveId,
    season: state.seasonYear,
    day: state.currentDay,
    clubId: club.id,
    playerId: player.id,
    payload: {
      playerName: player.name,
      playerPosition: player.position,
      shirtNumber: player.shirtNumber ?? 0,
      overall: player.overall,
      clubName: club.name,
      clubShortName: club.shortName,
      clubColors: {
        primary: club.colors.primary,
        secondary: club.colors.secondary,
      },
      transferType,
      transferFee,
      contractYears,
      coachName: state.coach.name,
      playerNationality: player.nationality,
      playerId: player.id,
      presentationText:
        transferType === 'base'
          ? `${player.name} ganha espaço no elenco principal após se destacar nas categorias de base.`
          : `${player.name} chega para fortalecer o projeto do ${club.name}.`,
    },
  });

  return enqueuePresentationEvent(state, event) as GameState;
}

export function assignSigningShirtNumber(
  state: GameState,
  playerId: string,
  chosenNumber: number,
  preferredNumber?: number,
): { state: GameState; shirtSalesBonus: number; satisfiedStar: boolean } {
  const userClub = getUserClub(state);
  const targetPlayer = userClub.players.find((p) => p.id === playerId);
  if (!targetPlayer) {
    return { state, shirtSalesBonus: 0, satisfiedStar: false };
  }

  const normalizedChosen =
    typeof chosenNumber === 'number' && Number.isFinite(chosenNumber) && Math.floor(chosenNumber) > 0
      ? Math.max(1, Math.min(99, Math.floor(chosenNumber)))
      : targetPlayer.shirtNumber && targetPlayer.shirtNumber > 0
        ? targetPlayer.shirtNumber
        : 19;

  const conflictPlayer = userClub.players.find(
    (p) => p.id !== playerId && p.shirtNumber === normalizedChosen,
  );

  let reallocatedNumber: number | null = null;
  if (conflictPlayer) {
    const usedNumbers = new Set<number>([normalizedChosen]);
    for (const p of userClub.players) {
      if (p.id !== conflictPlayer.id && p.id !== playerId && typeof p.shirtNumber === 'number') {
        usedNumbers.add(p.shirtNumber);
      }
    }
    for (let n = 12; n <= 99; n++) {
      if (!usedNumbers.has(n)) {
        reallocatedNumber = n;
        break;
      }
    }
    if (reallocatedNumber === null) {
      for (let n = 1; n <= 99; n++) {
        if (!usedNumbers.has(n)) {
          reallocatedNumber = n;
          break;
        }
      }
    }
  }

  const isStar = targetPlayer.overall >= 82;
  const satisfiedStar =
    isStar &&
    typeof preferredNumber === 'number' &&
    Number.isFinite(preferredNumber) &&
    Math.floor(preferredNumber) > 0 &&
    normalizedChosen === Math.floor(preferredNumber);

  const finId = `fin-shirt-${state.seasonYear}-${state.currentDay}-${playerId}`;
  const alreadyCredited = state.finances.some((entry) => entry.id === finId);

  let shirtSalesBonus = 0;
  if (isStar && !alreadyCredited) {
    const starFactor = Math.max(1, targetPlayer.overall - 80);
    const fanFactor = 0.65 + (userClub.fanBase / 100) * 0.85;
    const rawBonus = satisfiedStar
      ? (450_000 + starFactor * 180_000) * fanFactor
      : (180_000 + starFactor * 60_000) * fanFactor;
    shirtSalesBonus = Math.round(rawBonus / 10_000) * 10_000;
  }

  const nextBudget = userClub.budget + shirtSalesBonus;
  const nextPlayers = userClub.players.map((p) => {
    if (p.id === playerId) {
      return {
        ...p,
        shirtNumber: normalizedChosen,
        morale:
          satisfiedStar && !alreadyCredited
            ? Math.min(100, p.morale + 6)
            : p.morale,
      };
    }
    if (conflictPlayer && p.id === conflictPlayer.id && reallocatedNumber !== null) {
      return {
        ...p,
        shirtNumber: reallocatedNumber,
      };
    }
    return p;
  });

  const nextClubs = state.clubs.map((c) =>
    c.id === userClub.id
      ? {
          ...c,
          budget: nextBudget,
          players: nextPlayers,
        }
      : c,
  );

  const nextFinances =
    shirtSalesBonus > 0
      ? [
          {
            id: finId,
            day: state.currentDay,
            label: satisfiedStar
              ? `Explosão de vendas: camisa #${normalizedChosen} de ${targetPlayer.shortName}`
              : `Vendas de camisas: #${normalizedChosen} de ${targetPlayer.shortName}`,
            amount: shirtSalesBonus,
            clubId: userClub.id,
            balanceAfter: nextBudget,
            sourceRef: playerId,
            category: 'patrocinio' as const,
          },
          ...state.finances,
        ].slice(0, 60)
      : state.finances;

  let nextSocialFeed = state.socialFeed;
  if (satisfiedStar && !alreadyCredited) {
    const seed = hashDeterministic(
      `shirt-sales-${state.seasonYear}-${state.currentDay}-${playerId}-${normalizedChosen}`,
    );
    const channel = MEDIA_CARD_CHANNELS[seed % MEDIA_CARD_CHANNELS.length];
    const shirtPost: SocialPost = {
      id: `soc-shirt-${state.seasonYear}-${state.currentDay}-${playerId}`,
      day: state.currentDay,
      authorName: userClub.name,
      handle: makeClubHandle(userClub.shortName),
      authorType: 'clube',
      verified: true,
      text: `ESTOQUE ESGOTADO! A camisa #${normalizedChosen} de ${targetPlayer.name} virou febre nas lojas do ${userClub.shortName} e rendeu ${formatCurrencyShortBRL(shirtSalesBonus)} em vendas! #${userClub.shortName}`,
      likes: 3400 + (seed % 6500),
      replies: 320 + (seed % 780),
      sentiment: 'positivo',
      tag: 'Marketing',
      mediaCard: {
        kind: 'milestone',
        channel,
        headline: `CAMISA #${normalizedChosen} ESGOTADA!`,
        subline: `${targetPlayer.name} • +${formatCurrencyShortBRL(shirtSalesBonus)} em vendas oficiais`,
        primaryColor: userClub.colors.primary,
        secondaryColor: userClub.colors.secondary,
        badgeLeft: userClub.shortName,
        badgeRight: `#${normalizedChosen}`,
      },
    };
    nextSocialFeed = prependSocialPosts(state.socialFeed, [shirtPost]);
  }

  return {
    state: {
      ...state,
      clubs: nextClubs,
      finances: nextFinances,
      socialFeed: nextSocialFeed,
    },
    shirtSalesBonus,
    satisfiedStar,
  };
}

function enqueuePlayerFarewellPresentation(
  state: GameState,
  player: Player,
  club: Club,
  destinationClubName: string,
  transferFee: number,
  identification: {
    tier: ClubIdentificationTier;
    loyalty: number;
    shouldPlayFarewellScene: boolean;
  },
): GameState {
  if (!identification.shouldPlayFarewellScene) {
    return state;
  }

  const event = buildPlayerFarewellEvent({
    careerId: state.saveId,
    season: state.seasonYear,
    day: state.currentDay,
    clubId: club.id,
    playerId: player.id,
    payload: {
      playerName: player.name,
      playerPosition: player.position,
      shirtNumber: player.shirtNumber ?? 0,
      overall: player.overall,
      clubName: club.name,
      clubShortName: club.shortName,
      clubColors: {
        primary: club.colors.primary,
        secondary: club.colors.secondary,
      },
      loyalty: identification.loyalty,
      identificationTier: identification.tier,
      appearances: player.appearances,
      goals: player.goals,
      assists: player.assists,
      isYouthProspect: Boolean(player.isYouthProspect),
      destinationClubName,
      transferFee,
      coachName: state.coach.name,
    },
  });

  return enqueuePresentationEvent(state, event) as GameState;
}

export function getNextUserFixture(state: GameState) {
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

export function isMatchDay(state: GameState): boolean {
  const next = getNextUserFixture(state);
  return next !== null && next.day <= state.currentDay;
}

function ensureValidSetPieceTakers(club: Club, nextStartingIds: string[]): {
  captainId: string | null;
  penaltyTakerId: string | null;
  freeKickTakerId: string | null;
  cornerTakerId: string | null;
} {
  const starterSet = new Set(nextStartingIds);
  const starters = nextStartingIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const fallback = starters[0]?.id ?? null;
  const pickIfValid = (id: string | null | undefined, sorter: (a: Player, b: Player) => number): string | null => {
    if (id && starterSet.has(id)) return id;
    const sorted = [...starters].sort(sorter);
    return sorted[0]?.id ?? fallback;
  };

  return {
    captainId: pickIfValid(club.captainId, (a, b) => b.attributes.ldr - a.attributes.ldr),
    penaltyTakerId: pickIfValid(club.penaltyTakerId, (a, b) => b.attributes.sho - a.attributes.sho),
    freeKickTakerId: pickIfValid(club.freeKickTakerId, (a, b) => b.attributes.pas + b.attributes.sho - (a.attributes.pas + a.attributes.sho)),
    cornerTakerId: pickIfValid(
      club.cornerTakerId,
      (a, b) => (b.attributes.crossing ?? b.attributes.pas) - (a.attributes.crossing ?? a.attributes.pas)
    ),
  };
}

export function updateUserTactics(
  state: GameState,
  patch: {
    formation?: FormationId;
    customSlots?: CustomTacticSlot[] | null;
    mentality?: Mentality;
    pressing?: Pressing;
    tacticalStyle?: TacticalStyle;
    defensiveLine?: DefensiveLine;
    tempo?: MatchTempo;
    width?: FieldWidth;
    captainId?: string | null;
    penaltyTakerId?: string | null;
    freeKickTakerId?: string | null;
    cornerTakerId?: string | null;
    setPieceTactics?: Club['setPieceTactics'];
    slotRoles?: Record<number, SlotRoleAssignment>;
    teamInstructions?: Cm16TeamInstructions;
    autoPick?: boolean;
  }
): GameState {
  const clubs = state.clubs.map((club) => {
    if (club.id !== state.userClubId) return club;
    const nextFormation = patch.formation ?? club.formation;
    const nextCustomSlots =
      patch.customSlots !== undefined
        ? patch.customSlots
        : patch.formation && patch.formation !== club.formation
          ? null
          : club.customSlots ?? null;
    const startingIds =
      patch.autoPick || (patch.formation && patch.formation !== club.formation)
        ? pickBestLineup(club.players, nextFormation, nextCustomSlots)
        : club.startingIds;

    const updatedClubBase: Club = {
      ...club,
      formation: nextFormation,
      customSlots: nextCustomSlots,
      mentality: patch.mentality ?? club.mentality,
      pressing: patch.pressing ?? club.pressing,
      tacticalStyle: patch.tacticalStyle ?? club.tacticalStyle,
      defensiveLine: patch.defensiveLine ?? club.defensiveLine,
      tempo: patch.tempo ?? club.tempo,
      width: patch.width ?? club.width ?? 'normal',
      captainId: patch.captainId !== undefined ? patch.captainId : club.captainId,
      penaltyTakerId:
        patch.penaltyTakerId !== undefined ? patch.penaltyTakerId : club.penaltyTakerId,
      freeKickTakerId:
        patch.freeKickTakerId !== undefined ? patch.freeKickTakerId : club.freeKickTakerId,
      cornerTakerId:
        patch.cornerTakerId !== undefined ? patch.cornerTakerId : club.cornerTakerId,
      setPieceTactics:
        patch.setPieceTactics !== undefined ? patch.setPieceTactics : club.setPieceTactics,
      slotRoles:
        patch.slotRoles !== undefined
          ? patch.slotRoles
          : patch.formation && patch.formation !== club.formation
            ? undefined
            : club.slotRoles,
      teamInstructions:
        patch.teamInstructions !== undefined ? patch.teamInstructions : club.teamInstructions,
      startingIds,
    };

    const validTakers = ensureValidSetPieceTakers(updatedClubBase, startingIds);
    return {
      ...updatedClubBase,
      ...validTakers,
    };
  });
  return { ...state, clubs, updatedAt: new Date().toISOString() };
}

export function swapClubPlayersInLineup(
  state: GameState,
  playerIdA: string,
  playerIdB: string
): GameState {
  if (playerIdA === playerIdB) return state;
  const userClub = getUserClub(state);
  const playerA = userClub.players.find((p) => p.id === playerIdA);
  const playerB = userClub.players.find((p) => p.id === playerIdB);
  if (!playerA || !playerB) return state;

  const idxA = userClub.startingIds.indexOf(playerIdA);
  const idxB = userClub.startingIds.indexOf(playerIdB);
  const isBlocked = (p: Player) => p.injuredDays > 0 || p.suspensionMatches > 0 || Boolean(p.loanedOut);

  // Prevent promoting an injured/suspended bench player into the starting XI
  if (idxA !== -1 && idxB === -1 && isBlocked(playerB)) {
    return {
      ...state,
      lastAiReasons: [`${playerB.shortName} está indisponível (${playerB.injuredDays > 0 ? 'lesionado' : 'suspenso'}) e não pode entrar entre os titulares.`],
    };
  }
  if (idxB !== -1 && idxA === -1 && isBlocked(playerA)) {
    return {
      ...state,
      lastAiReasons: [`${playerA.shortName} está indisponível (${playerA.injuredDays > 0 ? 'lesionado' : 'suspenso'}) e não pode entrar entre os titulares.`],
    };
  }

  const clubs = state.clubs.map((club) => {
    if (club.id !== state.userClubId) return club;
    const nextStarters = [...club.startingIds];
    const sIdxA = nextStarters.indexOf(playerIdA);
    const sIdxB = nextStarters.indexOf(playerIdB);

    let rotatedStarter = false;
    if (sIdxA !== -1 && sIdxB !== -1) {
      nextStarters[sIdxA] = playerIdB;
      nextStarters[sIdxB] = playerIdA;
    } else if (sIdxA !== -1 && sIdxB === -1) {
      nextStarters[sIdxA] = playerIdB;
      rotatedStarter = true;
    } else if (sIdxA === -1 && sIdxB !== -1) {
      nextStarters[sIdxB] = playerIdA;
      rotatedStarter = true;
    }
    const nextCohesion = rotatedStarter
      ? Math.max(40, (club.cohesion ?? 78) - 1)
      : (club.cohesion ?? 78);
    const validTakers = ensureValidSetPieceTakers(club, nextStarters);
    return {
      ...club,
      startingIds: nextStarters,
      cohesion: nextCohesion,
      ...validTakers,
    };
  });

  return { ...state, clubs, updatedAt: new Date().toISOString() };
}

export function setTrainingFocus(state: GameState, focus: TrainingFocus): GameState {
  return { ...state, trainingFocus: focus, updatedAt: new Date().toISOString() };
}

export function setTrainingIntensity(
  state: GameState,
  intensity: 'leve' | 'media' | 'alta'
): GameState {
  return { ...state, trainingIntensity: intensity, updatedAt: new Date().toISOString() };
}

export function setPlayerIndividualTraining(
  state: GameState,
  playerId: string,
  focus: IndividualTrainingFocus
): GameState {
  const clubs = state.clubs.map((club) => {
    if (club.id !== state.userClubId) return club;
    return {
      ...club,
      players: club.players.map((p) =>
        p.id === playerId ? { ...p, individualTraining: focus } : p
      ),
    };
  });
  return { ...state, clubs, updatedAt: new Date().toISOString() };
}

export function toggleShortlistPlayer(state: GameState, playerId: string): GameState {
  const current = new Set(state.shortlistPlayerIds ?? []);
  if (current.has(playerId)) current.delete(playerId);
  else current.add(playerId);
  return {
    ...state,
    shortlistPlayerIds: Array.from(current),
    updatedAt: new Date().toISOString(),
  };
}

export function setScoutingAssignment(
  state: GameState,
  assignmentId: ScoutingAssignmentId
): GameState {
  return {
    ...state,
    activeScoutingAssignment: assignmentId,
    updatedAt: new Date().toISOString(),
  };
}

export function dismissPendingCutscene(state: GameState): GameState {
  if (!state.pendingCutscene) return state;
  return { ...state, pendingCutscene: null, updatedAt: new Date().toISOString() };
}

function mapToBaseSimFocus(focus: TrainingFocus): SimTrainingFocus {
  if (
    focus === 'fisico' ||
    focus === 'tecnico' ||
    focus === 'tatico' ||
    focus === 'finalizacao' ||
    focus === 'descanso' ||
    focus === 'base'
  ) {
    return focus;
  }
  if (focus === 'pressao') return 'fisico';
  if (focus === 'posse') return 'tecnico';
  return 'tatico';
}

export function setUserTicketPrice(state: GameState, price: number): GameState {
  const safePrice = Math.max(25, Math.min(180, Math.round(price)));
  const clubs = state.clubs.map((c) =>
    c.id === state.userClubId ? { ...c, ticketPrice: safePrice } : c
  );
  return {
    ...state,
    clubs,
    lastAiReasons: [`Preço do ingresso ajustado para R$ ${safePrice}.`],
    updatedAt: new Date().toISOString(),
  };
}

function applySimulatedRoundResults(
  state: GameState,
  targetDay: number,
  nextUserFix: MatchFixture,
  resultsByFixtureId: Map<string, ReturnType<typeof mapSimResultToLegacy>>,
  rng: () => number
): GameState {
  const seeded = wrapRng(rng);
  const compMeta = state.competitions?.find((c) => c.id === nextUserFix.competitionId);
  const compShort = compMeta?.shortName ?? state.leagueName;
  const stageDesc = nextUserFix.stageLabel ?? `Rodada ${nextUserFix.round}`;

  // Apply player match stats/cards/injuries and update cohesion per simulated fixture
  const baseImpact = applyMatchImpactOnClubs(
    state.clubs,
    state.fixtures,
    resultsByFixtureId,
    state.userClubId
  );

  // Update team cohesion for clubs that played
  const clubById = new Map(baseImpact.clubs.map((c) => [c.id, c]));
  for (const [fixId, sim] of resultsByFixtureId.entries()) {
    const fix = baseImpact.fixtures.find((f) => f.id === fixId);
    if (!fix) continue;
    const h = clubById.get(fix.homeClubId);
    const a = clubById.get(fix.awayClubId);
    if (h) h.cohesion = updateTeamCohesion(h as unknown as SimClub, h.startingIds, sim.homeStarterIds).value;
    if (a) a.cohesion = updateTeamCohesion(a as unknown as SimClub, a.startingIds, sim.awayStarterIds).value;
  }

  let clubsAfterMatch = Array.from(clubById.values());
  let updatedFixtures = baseImpact.fixtures;
  const userAiReasons = [...baseImpact.userAiReasons];

  let nextFinances = [...state.finances];
  let nextNews = [...state.news];
  let nextTrophies = [...(state.trophies ?? [])];
  let nextCompetitions = state.competitions ? [...state.competitions] : [];

  // Advance Cup / State knockout brackets and distribute cup/state awards
  if (nextCompetitions.length > 0) {
    const stageAdv = advanceCompetitionStages({
      clubs: clubsAfterMatch,
      fixtures: updatedFixtures,
      competitions: nextCompetitions,
      userClubId: state.userClubId,
      currentDay: state.currentDay,
      seasonYear: state.seasonYear,
      finances: nextFinances,
      news: nextNews,
      trophies: nextTrophies,
    });
    clubsAfterMatch = stageAdv.clubs;
    updatedFixtures = stageAdv.fixtures;
    nextCompetitions = stageAdv.competitions;
    nextFinances = stageAdv.finances;
    nextNews = stageAdv.news;
    nextTrophies = stageAdv.trophies;
  }

  const userFixResult = updatedFixtures.find((f) => f.id === nextUserFix.id) ?? nextUserFix;
  const standings = computeStandings(
    clubsAfterMatch,
    updatedFixtures,
    state.leagueId,
    nextCompetitions
  );
  const userRank = Math.max(1, standings.findIndex((s) => s.clubId === state.userClubId) + 1);

  const clubMap = new Map(clubsAfterMatch.map((c) => [c.id, c]));
  const userClub = clubMap.get(state.userClubId)!;
  const isUserHome = userFixResult.homeClubId === state.userClubId;
  const homeTeam = clubMap.get(userFixResult.homeClubId)!;
  const awayTeam = clubMap.get(userFixResult.awayClubId)!;
  const oppClub = isUserHome ? awayTeam : homeTeam;

  if (isUserHome) {
    const gateRes = computeMatchdayGateRevenue({
      homeClub: userClub as unknown as SimClub,
      awayClub: oppClub as unknown as SimClub,
      supporterConfidence: state.supporterConfidence,
      rng: seeded,
    });
    userClub.budget += gateRes.value.grossRevenue;
    nextFinances.unshift({
      id: `fin-gate-${userFixResult.id}`,
      day: state.currentDay,
      label: `Bilheteria ${compShort} (${stageDesc} · ${gateRes.value.attendance.toLocaleString('pt-BR')} · R$ ${gateRes.value.ticketPrice})`,
      amount: gateRes.value.grossRevenue,
      category: 'bilheteria',
    });
    userAiReasons.push(...gateRes.reasons);
  }

  const uGoals = (isUserHome ? userFixResult.homeGoals : userFixResult.awayGoals) ?? 0;
  const oppGoals = (isUserHome ? userFixResult.awayGoals : userFixResult.homeGoals) ?? 0;

  const rankObj = state.objectives.find((o) => o.targetRankMax !== undefined);
  const targetRankMax = rankObj?.targetRankMax ?? 8;

  const boardEval = evaluateBoardConfidence({
    club: userClub as unknown as SimClub,
    opponent: oppClub as unknown as SimClub,
    isHome: isUserHome,
    goalsFor: uGoals,
    goalsAgainst: oppGoals,
    currentRank: userRank,
    targetRankMax,
    previousConfidence: state.boardConfidence,
    ultimatumRemaining: state.ultimatumRemaining ?? null,
  });
  userAiReasons.push(...boardEval.reasons);

  const isDerby =
    userClub.state === oppClub.state ||
    (userClub.reputation >= 80 && oppClub.reputation >= 80);
  const fanEval = evaluateFanMatchReaction({
    club: userClub as unknown as SimClub,
    opponent: oppClub as unknown as SimClub,
    goalsFor: uGoals,
    goalsAgainst: oppGoals,
    isDerby,
    ticketPrice: userClub.ticketPrice ?? 55,
    consecutiveWins: userClub.consecutiveWins ?? 0,
    consecutiveLosses: userClub.consecutiveLosses ?? 0,
    previousConfidence: state.supporterConfidence,
  });
  userAiReasons.push(...fanEval.reasons);

  const nextBoardConf = boardEval.value.confidence;
  const nextSupConf = fanEval.value.confidence;

  const nextObjectives = state.objectives.map((obj) => {
    if (obj.targetRankMax !== undefined) {
      return {
        ...obj,
        status:
          userRank <= obj.targetRankMax
            ? ('cumprido' as const)
            : userRank <= obj.targetRankMax + 3
              ? ('em_andamento' as const)
              : ('em_risco' as const),
      };
    }
    if (obj.keepPositiveBalance) {
      return {
        ...obj,
        status: userClub.budget >= 0 ? ('cumprido' as const) : ('em_risco' as const),
      };
    }
    if (obj.promoteYouthCount !== undefined) {
      return {
        ...obj,
        status:
          state.promotedYouthCount >= obj.promoteYouthCount
            ? ('cumprido' as const)
            : ('em_andamento' as const),
      };
    }
    return obj;
  });

  // Ensure AI clubs always update their next starting lineup excluding injured/suspended players
  const cleanedClubs = Array.from(clubMap.values()).map((c) => {
    if (c.id !== state.userClubId) {
      const lineup = selectOpponentLineup(c as unknown as SimClub, seeded);
      return { ...c, startingIds: lineup.value.startingIds };
    }
    return c;
  });

  const topUserScorerId = isUserHome
    ? resultsByFixtureId.get(nextUserFix.id)?.homeGoalScorers[0]
    : resultsByFixtureId.get(nextUserFix.id)?.awayGoalScorers[0];
  const starPlayer = topUserScorerId
    ? userClub.players.find((p) => p.id === topUserScorerId)?.name
    : undefined;

  const targetRound = nextUserFix.round;
  const penTag =
    userFixResult.decidedByPenalties &&
    userFixResult.penaltyHome != null &&
    userFixResult.penaltyAway != null
      ? ` (${userFixResult.penaltyHome}x${userFixResult.penaltyAway} pên.)`
      : '';

  const mediaStory = generateContextualMediaStory(
    {
      currentDay: state.currentDay,
      coachName: state.coach.name,
      clubName: userClub.name,
      clubShort: userClub.shortName,
      oppName: oppClub.name,
      oppShort: oppClub.shortName,
      round: targetRound,
      rank: userRank,
      won:
        uGoals > oppGoals ||
        Boolean(
          userFixResult.decidedByPenalties &&
            ((isUserHome
              ? (userFixResult.penaltyHome ?? 0) > (userFixResult.penaltyAway ?? 0)
              : (userFixResult.penaltyAway ?? 0) > (userFixResult.penaltyHome ?? 0)))
        ),
      lost:
        uGoals < oppGoals ||
        Boolean(
          userFixResult.decidedByPenalties &&
            ((isUserHome
              ? (userFixResult.penaltyHome ?? 0) < (userFixResult.penaltyAway ?? 0)
              : (userFixResult.penaltyAway ?? 0) < (userFixResult.penaltyHome ?? 0)))
        ),
      drew: uGoals === oppGoals && !userFixResult.decidedByPenalties,
      goalsFor: uGoals,
      goalsAgainst: oppGoals,
      streakWins: userClub.consecutiveWins ?? 0,
      streakLosses: userClub.consecutiveLosses ?? 0,
      boardConfidence: nextBoardConf,
      supporterConfidence: nextSupConf,
      starPlayerName: starPlayer,
      formation: userClub.formation,
      tacticalStyle: userClub.tacticalStyle,
      userPossession: userFixResult.stats
        ? isUserHome
          ? userFixResult.stats.homePossession
          : userFixResult.stats.awayPossession
        : undefined,
      userShots: userFixResult.stats
        ? isUserHome
          ? userFixResult.stats.homeShots
          : userFixResult.stats.awayShots
        : undefined,
      recentMediaHistory: state.recentMediaHistory ?? [],
      recentMemorySummary: state.worldMemory?.find((m) => m.clubId === state.userClubId)?.summary,
    },
    seeded
  );

  const roundNews: NewsItem = {
    id: `news-${userFixResult.id}`,
    day: state.currentDay,
    category: mediaStory.value.category,
    title: `${compShort} · ${stageDesc}: ${homeTeam.shortName} ${userFixResult.homeGoals} x ${userFixResult.awayGoals} ${awayTeam.shortName}${penTag}`,
    body: `${mediaStory.value.body} ${userFixResult.stats?.tacticalSummary ?? ''}`.trim(),
    read: false,
  };

  const nextRecentMedia = [
    { key: mediaStory.value.templateKey, day: state.currentDay },
    ...(state.recentMediaHistory ?? []).filter((e) => state.currentDay - e.day < 30),
  ].slice(0, 24);

  const totalUserMatchesPlayed = updatedFixtures.filter(
    (f) => f.played && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  ).length;

  const nextPress =
    totalUserMatchesPlayed % 3 === 0 && !state.pendingPress && mediaStory.value.pressPrompt
      ? {
          id: `press-d${targetDay}`,
          day: state.currentDay,
          question: mediaStory.value.pressPrompt.question,
          options: mediaStory.value.pressPrompt.options,
        }
      : state.pendingPress;

  const remainingUserMatches = updatedFixtures.some(
    (f) => !f.played && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  );
  const remainingPrimaryLeagueMatches = updatedFixtures.some(
    (f) => !f.played && (f.competitionId ?? state.leagueId) === state.leagueId
  );
  const seasonDone = !remainingUserMatches && !remainingPrimaryLeagueMatches;

  let nextScene: CareerScene | null | undefined = state.pendingScene;
  if (!nextScene) {
    if (seasonDone) {
      nextScene = {
        id: `scene-end-${state.seasonYear}`,
        day: state.currentDay,
        trigger: 'season_end',
        speakerName: 'Dir. Roberto Macedo',
        speakerRole: `Diretoria · ${userClub.shortName}`,
        portraitSeed: 42,
        title: `Balanço da Temporada ${state.seasonYear}`,
        dialogue:
          userRank === 1
            ? `Campanha histórica! Conquistamos o título da ${state.leagueName} com autoridade.`
            : `Fechamos a ${state.leagueName} na ${userRank}ª colocação. Hora de avaliar o planejamento.`,
        choices: [
          {
            id: 'end-stay',
            label: 'Manter a base titular e mirar ainda mais alto no próximo ano.',
            effectHint: 'Diretoria +5 · Torcida +4 · Moral +4',
            moraleDelta: 4,
            boardDelta: 5,
            supporterDelta: 4,
            cohesionDelta: 4,
            headline: `${state.coach.name} projeta continuidade no ${userClub.name}.`,
          },
          {
            id: 'end-refresh',
            label: 'Renovar setores com foco em jovens da base.',
            effectHint: 'Moral +3 · Entrosamento +2',
            moraleDelta: 3,
            boardDelta: 3,
            supporterDelta: 2,
            cohesionDelta: 2,
            headline: `${userClub.shortName} planeja reformulação gradual para ${state.seasonYear + 1}.`,
          },
        ],
      };
    } else if (boardEval.value.ultimatumRemaining !== null && !boardEval.value.fired) {
      nextScene = {
        id: `scene-ultimatum-d${targetDay}`,
        day: state.currentDay,
        trigger: 'crisis',
        speakerName: 'Dir. Roberto Macedo',
        speakerRole: 'Conselho Gestor · Ultimato',
        portraitSeed: 19,
        title: `Ultimato da Diretoria (${boardEval.value.ultimatumRemaining} jogos)`,
        dialogue: `A confiança caiu para ${nextBoardConf}%. Você tem ${boardEval.value.ultimatumRemaining} partida(s) para reverter o cenário no campeonato.`,
        choices: [
          {
            id: 'cr-fight',
            label: 'Garantir reação imediata e cobrar comprometimento máximo do grupo.',
            effectHint: 'Diretoria +4 · Moral +2',
            moraleDelta: 2,
            boardDelta: 4,
            supporterDelta: 3,
            cohesionDelta: 2,
            headline: `${state.coach.name} aceita pressão e promete virada no ${userClub.shortName}.`,
          },
          {
            id: 'cr-compact',
            label: 'Reforçar disciplina tática e proteger o sistema defensivo.',
            effectHint: 'Entrosamento +4 · Diretoria +2',
            moraleDelta: 1,
            boardDelta: 2,
            supporterDelta: 1,
            cohesionDelta: 4,
            headline: `${state.coach.name} fecha os treinos para reagir sob ultimato.`,
          },
        ],
      };
    } else if (nextBoardConf < 35 && totalUserMatchesPlayed % 2 === 0) {
      nextScene = {
        id: `scene-crisis-d${targetDay}`,
        day: state.currentDay,
        trigger: 'crisis',
        speakerName: 'Dir. Roberto Macedo',
        speakerRole: 'Conselho Gestor · Alerta',
        portraitSeed: 19,
        title: 'Alerta Formal da Diretoria',
        dialogue: `A confiança está em ${nextBoardConf}% (< 35%). O conselho espera evolução clara nas próximas rodadas.`,
        choices: [
          {
            id: 'cr-6pts',
            label: 'Assumir a responsabilidade e buscar sequência forte já nos próximos jogos.',
            effectHint: 'Diretoria +5 · Moral +2',
            moraleDelta: 2,
            boardDelta: 5,
            supporterDelta: 3,
            cohesionDelta: 1,
            headline: `${state.coach.name} banca reação imediata no ${userClub.shortName}.`,
          },
          {
            id: 'cr-tactic',
            label: 'Pedir paciência para ajustar a compactação defensiva nos treinos.',
            effectHint: 'Entrosamento +4 · Diretoria +2',
            moraleDelta: 1,
            boardDelta: 2,
            supporterDelta: 0,
            cohesionDelta: 4,
            headline: `${state.coach.name} foca em ajustes táticos durante cobrança interna.`,
          },
        ],
      };
    } else if (totalUserMatchesPlayed === 4 || totalUserMatchesPlayed === 10) {
      nextScene = {
        id: `scene-derby-m${totalUserMatchesPlayed}`,
        day: state.currentDay,
        trigger: 'derby',
        speakerName: 'Aux. Téc. Marcos Ferreira',
        speakerRole: 'Comissão Técnica',
        portraitSeed: 73,
        title: 'Preparação de Jogo Grande',
        dialogue: `A semana é de confronto decisivo pela temporada. Qual ênfase damos no último treino?`,
        choices: [
          {
            id: 'db-compact',
            label: 'Compactação defensiva e bolas paradas.',
            effectHint: 'Entrosamento +3 · Moral +2',
            moraleDelta: 2,
            boardDelta: 2,
            supporterDelta: 2,
            cohesionDelta: 3,
            headline: `${userClub.shortName} fecha treinos focando em bola parada.`,
          },
          {
            id: 'db-attack',
            label: 'Treino ofensivo em velocidade para agredir desde o início.',
            effectHint: 'Moral +4 · Torcida +3',
            moraleDelta: 4,
            boardDelta: 1,
            supporterDelta: 3,
            cohesionDelta: 1,
            headline: `${state.coach.name} prepara time agressivo para o próximo duelo.`,
          },
        ],
      };
    }
  }

  const existingConvs = state.conversations ?? [];
  const nextConversations = [...existingConvs];
  if (totalUserMatchesPlayed % 3 === 1 && totalUserMatchesPlayed > 1 && nextConversations.filter((c) => !c.resolved).length < 2) {
    const reserve = userClub.players.find(
      (p) => !userClub.startingIds.includes(p.id) && p.overall >= 70 && !p.isYouthProspect
    );
    if (reserve && !nextConversations.some((c) => c.playerId === reserve.id && !c.resolved)) {
      nextConversations.unshift({
        id: `conv-${reserve.id}-m${totalUserMatchesPlayed}`,
        day: state.currentDay,
        playerId: reserve.id,
        playerName: reserve.name,
        topic: reserve.contractYears <= 1 ? 'renovacao' : 'minutos',
        message:
          reserve.contractYears <= 1
            ? `Professor, meu vínculo termina em breve. Gostaria de conversar sobre uma renovação para seguir no projeto.`
            : `Professor, venho treinando forte e sinto que posso ajudar mais entre os titulares nas próximas rodadas.`,
        resolved: false,
      });
    }
  }

  if (seasonDone && userRank === 1 && !nextTrophies.some((t) => t.year === state.seasonYear && t.competition === state.leagueName)) {
    nextTrophies = [
      {
        id: `trp-${state.seasonYear}-${state.leagueId}`,
        title: `Campeão da ${state.leagueName}`,
        competition: state.leagueName,
        year: state.seasonYear,
        clubName: userClub.name,
        tier: state.leagueId.includes('serie-a') ? 1 : 2,
      },
      ...nextTrophies,
    ];
  }

  const leagueMatchesPlayed = updatedFixtures.filter(
    (f) =>
      f.played &&
      (f.competitionId ?? state.leagueId) === state.leagueId &&
      (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  ).length;
  const displayRound = Math.min(state.totalRounds, Math.max(1, leagueMatchesPlayed + (remainingPrimaryLeagueMatches ? 1 : 0)));

  const playedNowIds = new Set(resultsByFixtureId.keys());
  const playedNowFixtures = updatedFixtures.filter((f) => playedNowIds.has(f.id) && f.played);
  const playerLookup = new Map<string, Player>();
  for (const c of cleanedClubs) {
    for (const p of c.players) playerLookup.set(p.id, p);
  }
  const matchInjuryEvents: Array<{ player: Player; type: string; days: number }> = [];
  for (const sim of resultsByFixtureId.values()) {
    for (const inj of sim.injuredDetails) {
      const p = playerLookup.get(inj.playerId);
      if (p) matchInjuryEvents.push({ player: p, type: inj.label, days: inj.days });
    }
  }
  const histAfterRound = updateHistoryAfterMatches({
    clubs: cleanedClubs,
    playedFixtures: playedNowFixtures,
    competitions: nextCompetitions,
    userClubId: state.userClubId,
    seasonYear: state.seasonYear,
    currentDay: targetDay,
    clubHistory: state.clubHistory,
    playerHistory: state.playerHistory,
    coachHistory: state.coachHistory,
    historicalRecords: state.historicalRecords,
    worldMemory: state.worldMemory,
    coachName: state.coach.name,
    injuryEvents: matchInjuryEvents,
  });

  const matchWon =
    uGoals > oppGoals ||
    Boolean(
      userFixResult.decidedByPenalties &&
        (isUserHome
          ? (userFixResult.penaltyHome ?? 0) > (userFixResult.penaltyAway ?? 0)
          : (userFixResult.penaltyAway ?? 0) > (userFixResult.penaltyHome ?? 0))
    );
  const matchLost =
    uGoals < oppGoals ||
    Boolean(
      userFixResult.decidedByPenalties &&
        (isUserHome
          ? (userFixResult.penaltyHome ?? 0) < (userFixResult.penaltyAway ?? 0)
          : (userFixResult.penaltyAway ?? 0) < (userFixResult.penaltyHome ?? 0))
    );
  const matchSocialPosts = buildMatchSocialPosts({
    fixtureId: userFixResult.id,
    day: state.currentDay,
    club: userClub,
    opp: oppClub,
    coachName: state.coach.name,
    userGoals: uGoals,
    oppGoals,
    won: matchWon,
    lost: matchLost,
    isDerby,
    rank: userRank,
    starPlayer,
  });

  const baseFinishedState: GameState = {
    ...state,
    clubs: cleanedClubs,
    fixtures: updatedFixtures,
    competitions: nextCompetitions,
    currentRound: displayRound,
    lastMatchId: userFixResult.id,
    boardConfidence: nextBoardConf,
    supporterConfidence: nextSupConf,
    boardAlertActive: boardEval.value.alertActive,
    ultimatumRemaining: boardEval.value.ultimatumRemaining,
    coachFired: boardEval.value.fired,
    objectives: nextObjectives,
    finances: nextFinances.slice(0, 60),
    news: [roundNews, ...nextNews].slice(0, 40),
    socialFeed: prependSocialPosts(state.socialFeed, matchSocialPosts),
    recentMediaHistory: nextRecentMedia,
    lastAiReasons: userAiReasons.slice(0, 8),
    pendingPress: nextPress,
    pendingScene: nextScene,
    conversations: nextConversations.slice(0, 12),
    trophies: nextTrophies,
    clubHistory: histAfterRound.clubHistory,
    playerHistory: histAfterRound.playerHistory,
    coachHistory: histAfterRound.coachHistory,
    historicalRecords: histAfterRound.historicalRecords,
    worldMemory: histAfterRound.worldMemory,
    seasonFinished: seasonDone,
    updatedAt: new Date().toISOString(),
  };

  baseFinishedState.worldRankings = computeWorldRankings(baseFinishedState, state.worldRankings);

  let enrichedState: GameState = baseFinishedState;

  // A cena depende do placar e da sequência real de gols; nunca participa do resultado.
  if (uGoals > oppGoals && !userFixResult.decidedByPenalties) {
    const orderedGoals = userFixResult.events
      .filter((event) => event.type === 'goal')
      .slice()
      .sort((a, b) => a.minute - b.minute);
    let homeScore = 0;
    let awayScore = 0;
    let decisiveGoal: (typeof orderedGoals)[number] | null = null;
    for (const goal of orderedGoals) {
      const wasTied = homeScore === awayScore;
      if (goal.clubId === userFixResult.homeClubId) homeScore += 1;
      else if (goal.clubId === userFixResult.awayClubId) awayScore += 1;
      const userWasScoring = goal.clubId === userClub.id;
      const userTookLead = isUserHome ? homeScore > awayScore : awayScore > homeScore;
      if (wasTied && userWasScoring && userTookLead) decisiveGoal = goal;
    }
    if (decisiveGoal) {
      const event = buildCareerFactPresentationEvent({
        type: 'DecisiveGoal',
        factId: userFixResult.id,
        careerId: state.saveId,
        season: state.seasonYear,
        day: targetDay,
        clubId: userClub.id,
        playerId: undefined,
        opponentClubId: oppClub.id,
        priority: 'high',
        tier: 'animated',
        title: `Gol decisivo: ${decisiveGoal.playerName}`,
        context: `${compShort} · ${stageDesc}`,
        payload: {
          headline: `${userClub.shortName} vence por ${uGoals} a ${oppGoals}`,
          evidence: [
            `${decisiveGoal.playerName} marcou aos ${decisiveGoal.minute} minutos.`,
            `Placar final registrado: ${homeTeam.shortName} ${userFixResult.homeGoals} x ${userFixResult.awayGoals} ${awayTeam.shortName}.`,
          ],
          consequence: 'O resultado já foi aplicado à carreira e ao histórico da competição.',
          subjectName: decisiveGoal.playerName,
          targetScreen: 'matchday',
        },
      });
      enrichedState = enqueuePresentationEvent(enrichedState, event) as GameState;
    }
  }

  if (boardEval.value.ultimatumRemaining !== null && !boardEval.value.fired && nextBoardConf <= 38) {
    enrichedState = enqueuePresentationEvent(
      enrichedState,
      buildBoardMeetingPresentationEvent({
        careerId: state.saveId,
        season: state.seasonYear,
        day: state.currentDay,
        clubId: userClub.id,
        clubName: userClub.name,
        clubShortName: userClub.shortName,
        clubColors: userClub.colors,
        boardConfidence: nextBoardConf,
        ultimatumRemaining: boardEval.value.ultimatumRemaining,
      })
    ) as GameState;
  }

  if (seasonDone) {
    enrichedState.seasonAwards = computeSeasonAwardsSummary(enrichedState);
    const fullAwardsReport = computeSeasonAwardsReport(enrichedState);
    const prevAwards = (state.awardsHistory ?? []).filter((a) => a.seasonYear !== state.seasonYear);
    enrichedState.awardsHistory = [fullAwardsReport, ...prevAwards].slice(0, 15);

    const userStandingsRow = standings.find((s) => s.clubId === userClub.id);
    const userPoints = userStandingsRow?.points ?? 0;
    const clubTier = getLeagueTierFromId(state.leagueId);
    const outcomeType =
      userRank === 1
        ? 'SeasonWon'
        : clubTier >= 2 && userRank <= 4
          ? 'PromotionConfirmed'
          : clubTier <= 3 && userRank >= Math.max(17, standings.length - 3)
            ? 'RelegationConfirmed'
            : null;

    if (outcomeType) {
      enrichedState = enqueuePresentationEvent(
        enrichedState,
        buildSeasonOutcomePresentationEvent({
          type: outcomeType,
          careerId: state.saveId,
          season: state.seasonYear,
          day: state.currentDay,
          clubId: userClub.id,
          clubName: userClub.name,
          clubShortName: userClub.shortName,
          clubColors: userClub.colors,
          leagueName: state.leagueName,
          finalRank: userRank,
          points: userPoints,
        })
      ) as GameState;
    }
  }

  // Prancheta Pro + Club Life post-match progression: partnerships, promises, injection risks
  const userResForHooks = resultsByFixtureId.get(nextUserFix.id);
  if (userResForHooks) {
    const startedIds = isUserHome ? userResForHooks.homeStarterIds : userResForHooks.awayStarterIds;
    const subInIds = isUserHome ? userResForHooks.homeSubInIds : userResForHooks.awaySubInIds;
    const playedIds = Array.from(new Set([...startedIds, ...subInIds]));
    enrichedState = {
      ...enrichedState,
      clubs: enrichedState.clubs.map((c) =>
        c.id === enrichedState.userClubId
          ? { ...c, playerPartnerships: recordMatchPartnershipsForClub(c, startedIds) }
          : c
      ),
      opponentInstruction:
        enrichedState.opponentInstruction?.targetFixtureId === nextUserFix.id
          ? null
          : enrichedState.opponentInstruction ?? null,
    };
    enrichedState = recordMatchPromisesProgress(enrichedState, startedIds, playedIds);
    enrichedState = resolvePostMatchInjectionRisks(enrichedState, nextUserFix.id, playedIds);
  }

  return enrichedState;
}

export function simulateCurrentRound(
  state: GameState,
  rng?: () => number
): GameState {
  const nextUserFix = getNextUserFixture(state);
  if (!nextUserFix) return state;

  const targetDay = Math.max(state.currentDay, nextUserFix.day);
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const resolvedSeed = hashDeterministic(
    `${state.saveId}:${state.seasonYear}:${state.currentDay}:${state.currentRound}`
  );
  const fallbackRng = createSeededRng(resolvedSeed);
  const deterministicRng = rng ?? (() => fallbackRng.next());
  const seeded = wrapRng(deterministicRng);
  const resultsByFixtureId = new Map<string, ReturnType<typeof mapSimResultToLegacy>>();
  const roundFixtures = state.fixtures.filter((f) => !f.played && f.day <= targetDay);
  const sectorAdjustmentsByFixture = buildRoundSectorAdjustments(
    roundFixtures,
    state.clubs,
    state.userClubId,
    state.opponentInstruction
  );

  for (const fix of roundFixtures) {
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;
    const raw = rng
      ? simulateMatch(
          fix,
          home,
          away,
          deterministicRng,
          state.userClubId,
          sectorAdjustmentsByFixture[fix.id]
        )
      : simulateMatch(
          fix,
          home,
          away,
          undefined,
          state.userClubId,
          sectorAdjustmentsByFixture[fix.id],
          deriveFixtureMatchSeed(resolvedSeed, fix.id)
        );
    const resolved = resolveKnockoutDrawOnResult(
      raw,
      home,
      away,
      state.competitions,
      seeded
    );
    resultsByFixtureId.set(fix.id, resolved);
  }

  return applySimulatedRoundResults(
    { ...state, currentDay: targetDay },
    targetDay,
    nextUserFix,
    resultsByFixtureId,
    deterministicRng
  );
}

/**
 * Asynchronous round simulation executed in the Web Worker host with clean main-thread fallback.
 */
export function buildRoundSectorAdjustments(
  fixtures: MatchFixture[],
  clubs: Club[],
  userClubId: string,
  opponentInstruction: GameState['opponentInstruction']
): Record<string, MatchSectorAdjustments> {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const map: Record<string, MatchSectorAdjustments> = {};
  for (const fix of fixtures) {
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;
    const homePartner = computeClubPitchPartnerships(home);
    const awayPartner = computeClubPitchPartnerships(away);
    const userIsHome = home.id === userClubId;
    const userInMatch = userIsHome || away.id === userClubId;
    const oppInst = userInMatch
      ? computeOpponentInstructionEffect(opponentInstruction, userIsHome ? away : home)
      : { userDefenseBonus: 0, opponentAttackPenalty: 0 };

    map[fix.id] = {
      home: {
        attackBonus: homePartner.attackBonus - (userInMatch && !userIsHome ? oppInst.opponentAttackPenalty : 0),
        midfieldBonus: homePartner.midfieldBonus,
        defenseBonus: homePartner.defenseBonus + (userInMatch && userIsHome ? oppInst.userDefenseBonus : 0),
        cohesionBonus: homePartner.cohesionBonus,
      },
      away: {
        attackBonus: awayPartner.attackBonus - (userInMatch && userIsHome ? oppInst.opponentAttackPenalty : 0),
        midfieldBonus: awayPartner.midfieldBonus,
        defenseBonus: awayPartner.defenseBonus + (userInMatch && !userIsHome ? oppInst.userDefenseBonus : 0),
        cohesionBonus: awayPartner.cohesionBonus,
      },
    };
  }
  return map;
}

export async function simulateCurrentRoundAsync(
  state: GameState,
  seed?: number
): Promise<GameState> {
  const resolvedSeed =
    seed ??
    hashDeterministic(`${state.saveId}:${state.seasonYear}:${state.currentDay}:${state.currentRound}`);
  const nextUserFix = getNextUserFixture(state);
  if (!nextUserFix) return state;

  const targetDay = Math.max(state.currentDay, nextUserFix.day);
  const dayFixtures = state.fixtures.filter((f) => f.day <= targetDay && !f.played);
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const seeded = createSeededRng(resolvedSeed);
  const sectorAdjustmentsByFixtureId = buildRoundSectorAdjustments(
    dayFixtures,
    state.clubs,
    state.userClubId,
    state.opponentInstruction
  );

  const workerResults: SimMatchResult[] = await simulateRoundAsync({
    fixtures: dayFixtures as unknown as SimMatchFixture[],
    clubs: state.clubs as unknown as SimClub[],
    seed: resolvedSeed,
    userClubId: state.userClubId,
    sectorAdjustmentsByFixtureId,
  });

  const resultsByFixtureId = new Map<string, ReturnType<typeof mapSimResultToLegacy>>();
  for (const simRes of workerResults) {
    const legacy = mapSimResultToLegacy(simRes);
    const home = clubMap.get(legacy.fixture.homeClubId);
    const away = clubMap.get(legacy.fixture.awayClubId);
    if (home && away) {
      resultsByFixtureId.set(
        legacy.fixture.id,
        resolveKnockoutDrawOnResult(legacy, home, away, state.competitions, seeded)
      );
    } else {
      resultsByFixtureId.set(legacy.fixture.id, legacy);
    }
  }

  return applySimulatedRoundResults(
    { ...state, currentDay: targetDay },
    targetDay,
    nextUserFix,
    resultsByFixtureId,
    () => seeded.next()
  );
}

export function advanceDay(
  state: GameState,
  rng?: () => number
): GameState {
  const defaultRngObj = rng
    ? null
    : createSeededRng(state.currentDay * 977 + state.currentRound * 31);
  const resolvedRng: () => number = rng ?? (() => defaultRngObj!.next());
  const nextDay = state.currentDay + 1;
  const isWeeklyPayday = nextDay % 7 === 0;
  const nextFinances = [...state.finances];
  const nextNews = [...state.news];

  const simOut = runDailySimulationCycle(
    {
      currentDay: state.currentDay,
      userClubId: state.userClubId,
      trainingFocus: mapToBaseSimFocus(state.trainingFocus),
      clubs: state.clubs as unknown as SimClub[],
      fixtures: state.fixtures as unknown as SimMatchFixture[],
      freeAgents: state.freeAgents as unknown as SimPlayer[],
      hasPendingPress: false,
      hasPendingScene: false,
      hasUnresolvedUrgentConversation: false,
    },
    wrapRng(resolvedRng)
  );

  const microDef = TRAINING_MICROCYCLE_CATALOG.find((m) => m.id === state.trainingFocus);
  const intensityDef = TRAINING_INTENSITY_EFFECTS[state.trainingIntensity ?? 'media'];

  const isMonthlyPayday = nextDay % 30 === 0;
  const clubs = (simOut.value.clubs as unknown as GameState['clubs']).map((c) => {
    if (c.id !== state.userClubId) return c;
    let nextClub = { ...c };

    // Apply Staff + Facility + Microcycle/Intensity bonuses
    const preparador = nextClub.staff?.find((s) => s.role === 'preparador');
    const medLevel = nextClub.facilities?.medicalLevel ?? 2;
    const extraStamina = (preparador && preparador.rating >= 74 ? 2 : 0) + intensityDef.staminaBonus;
    const extraHeal = medLevel >= 3 && nextDay % 2 === 0 ? 1 : 0;
    const cohesionBoost = microDef && nextDay % 4 === 0 ? Math.min(1, microDef.cohesionDelta) : 0;
    if (cohesionBoost > 0) {
      nextClub.cohesion = Math.min(100, (nextClub.cohesion ?? 75) + cohesionBoost);
    }
    if (extraStamina !== 0 || extraHeal > 0) {
      nextClub.players = nextClub.players.map((p) => {
        const nextInj = p.injuredDays > 0 ? Math.max(0, p.injuredDays - extraHeal) : 0;
        return {
          ...p,
          stamina: Math.max(25, Math.min(100, p.stamina + extraStamina)),
          injuredDays: nextInj,
          status: nextInj > 0 ? 'injured' : p.suspensionMatches > 0 ? 'suspended' : p.transferListed ? 'transfer_listed' : 'active',
        };
      });
    }

    if (isWeeklyPayday) {
      const wages = nextClub.players.reduce((s, p) => s + p.weeklyWage, 0);
      const netWeekly = simOut.value.weeklyNetByClubId[nextClub.id] ?? -wages;
      const commercial = netWeekly + wages;
      nextFinances.unshift({
        id: `fin-wage-${nextDay}`,
        day: nextDay,
        label: `Folha salarial semanal (Dia ${nextDay})`,
        amount: -wages,
        category: 'salarios',
      });
      if (commercial > 0) {
        nextFinances.unshift({
          id: `fin-comm-${nextDay}`,
          day: nextDay,
          label: `Cotas comerciais e sócio-torcedor (Dia ${nextDay})`,
          amount: commercial,
          category: 'patrocinio',
        });
      }
      if (nextClub.budget < 0) {
        nextClub = {
          ...nextClub,
          players: nextClub.players.map((p) => {
            const traits = computePlayerPersonality(p);
            const drop = traits.loyalty < 60 ? -6 : -4;
            return {
              ...p,
              morale: Math.max(15, p.morale + drop),
              personality: {
                ...traits,
                coachRelation: Math.max(10, (traits.coachRelation ?? 68) - 4),
              },
            };
          }),
        };
        if (!nextNews.some((n) => n.id === `news-wage-delay-${nextDay}`)) {
          nextNews.unshift({
            id: `news-wage-delay-${nextDay}`,
            day: nextDay,
            category: 'clube',
            title: `Atraso salarial afeta clima do elenco no ${nextClub.shortName}`,
            body: 'O saldo negativo em caixa gerou apreensão no pagamento semanal e reduziu o astral do vestiário.',
            read: false,
          });
        }
      }
    }

    if (isMonthlyPayday) {
      const staffPayroll = (nextClub.staff ?? []).reduce((s, st) => s + st.salaryMonthly, 0);
      const sponsorIncome = nextClub.sponsor?.monthlyIncome ?? 0;
      const clubTier = getLeagueTierFromId(nextClub.leagueId);
      const tvQuota =
        clubTier === 1
          ? Math.round(950_000 + nextClub.reputation * 18_000)
          : clubTier === 2
            ? Math.round(360_000 + nextClub.reputation * 7_500)
            : clubTier === 3
              ? Math.round(160_000 + nextClub.reputation * 3_500)
              : Math.round(75_000 + nextClub.reputation * 1_800);
      const fac = nextClub.facilities ?? {
        stadiumLevel: 2,
        ctLevel: 2,
        medicalLevel: 2,
        youthLevel: 2,
      };
      const operationalCost = Math.round(
        fac.stadiumLevel * 95_000 +
          fac.ctLevel * 65_000 +
          fac.medicalLevel * 55_000 +
          fac.youthLevel * 45_000
      );

      nextClub.budget += sponsorIncome + tvQuota - staffPayroll - operationalCost;

      if (sponsorIncome > 0 && nextClub.sponsor) {
        nextFinances.unshift({
          id: `fin-sponsor-${nextDay}`,
          day: nextDay,
          label: `Patrocínio Máster: ${nextClub.sponsor.name}`,
          amount: sponsorIncome,
          category: 'patrocinio',
        });
      }
      nextFinances.unshift({
        id: `fin-tv-${nextDay}`,
        day: nextDay,
        label: `Cota mensal de transmissão (${getLeagueShortNameForTier(clubTier)})`,
        amount: tvQuota,
        category: 'transmissao',
      });
      if (staffPayroll > 0) {
        nextFinances.unshift({
          id: `fin-staffpay-${nextDay}`,
          day: nextDay,
          label: 'Folha mensal da Comissão Técnica',
          amount: -staffPayroll,
          category: 'salarios',
        });
      }
      nextFinances.unshift({
        id: `fin-ops-${nextDay}`,
        day: nextDay,
        label: 'Manutenção operacional (Estádio, CT, DM e Base)',
        amount: -operationalCost,
        category: 'operacional',
      });
    }

    return nextClub;
  });

  // Notify user club of new training injuries or youth development
  for (const inj of simOut.value.injuryEvents) {
    if (inj.clubId === state.userClubId) {
      nextNews.unshift({
        id: `news-inj-${nextDay}-${inj.playerId}`,
        day: nextDay,
        category: 'lesoes',
        title: `DM: ${inj.playerName} sofre ${inj.label}`,
        body: `Departamento médico estima ${inj.days} dias de recuperação.`,
        read: false,
      });
    }
  }

  for (const devMsg of simOut.value.developmentEvents) {
    nextNews.unshift({
      id: `news-dev-${nextDay}-${nextNews.length}`,
      day: nextDay,
      category: 'clube',
      title: 'Evolução nos treinos',
      body: devMsg,
      read: false,
    });
  }

  const nextConvs = [...(state.conversations ?? [])];
  for (const trig of simOut.value.conversationTriggers) {
    if (!nextConvs.some((c) => c.playerId === trig.playerId && !c.resolved)) {
      nextConvs.unshift({
        id: `conv-morale-${nextDay}-${trig.playerId}`,
        day: nextDay,
        playerId: trig.playerId,
        playerName: trig.playerName,
        topic: trig.topic,
        message: `Professor, minha insatisfação vem crescendo nas últimas semanas (${trig.reason}). Precisamos definir meu espaço no elenco.`,
        resolved: false,
      });
    }
  }

  let nextClubs = clubs;
  let nextFixtures = state.fixtures;
  let nextCompetitions = state.competitions ? [...state.competitions] : [];
  let nextFreeAgents = simOut.value.freeAgents as unknown as Player[];
  let finalFinances = nextFinances;
  let finalNews = nextNews;
  let finalTrophies = [...(state.trophies ?? [])];
  let nextClubHistory = state.clubHistory;
  let nextPlayerHistory = state.playerHistory;
  let nextCoachHistory = state.coachHistory;
  let nextHistoricalRecords = state.historicalRecords;
  let nextWorldMemory = state.worldMemory;

  // Record training injuries into persistent playerHistory
  for (const inj of simOut.value.injuryEvents) {
    const club = nextClubs.find((c) => c.id === inj.clubId);
    const p = club?.players.find((pl) => pl.id === inj.playerId);
    if (p) {
      nextPlayerHistory = recordPlayerInjuryHistory(nextPlayerHistory, {
        player: p,
        season: state.seasonYear,
        day: nextDay,
        type: inj.label,
        days: inj.days,
      });
    }
  }

  // Auto-simulate AI-only fixtures due on <= nextDay when nextDay is NOT a user matchday
  const userHasMatchByNextDay = nextFixtures.some(
    (f) =>
      !f.played &&
      f.day <= nextDay &&
      (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  );
  if (!userHasMatchByNextDay) {
    const seededDay = wrapRng(resolvedRng);
    const dueAiFixtures = nextFixtures.filter(
      (f) =>
        !f.played &&
        f.day <= nextDay &&
        f.homeClubId !== state.userClubId &&
        f.awayClubId !== state.userClubId
    );
    if (dueAiFixtures.length > 0) {
      const batch = simulateBatchAiFixtures(
        dueAiFixtures,
        nextClubs,
        nextCompetitions,
        seededDay,
        state.userClubId
      );
      const impacted = applyMatchImpactOnClubs(
        nextClubs,
        nextFixtures,
        batch,
        state.userClubId
      );
      nextClubs = impacted.clubs.map((c) =>
        c.id !== state.userClubId
          ? { ...c, startingIds: selectOpponentLineup(c as unknown as SimClub, seededDay).value.startingIds }
          : c
      );
      nextFixtures = impacted.fixtures;

      if (nextCompetitions.length > 0) {
        const adv = advanceCompetitionStages({
          clubs: nextClubs,
          fixtures: nextFixtures,
          competitions: nextCompetitions,
          userClubId: state.userClubId,
          currentDay: nextDay,
          seasonYear: state.seasonYear,
          finances: finalFinances,
          news: finalNews,
          trophies: finalTrophies,
        });
        nextClubs = adv.clubs;
        nextFixtures = adv.fixtures;
        nextCompetitions = adv.competitions;
        finalFinances = adv.finances;
        finalNews = adv.news;
        finalTrophies = adv.trophies;
      }

      const playedAiIds = new Set(batch.keys());
      const playedAiFixes = nextFixtures.filter((f) => playedAiIds.has(f.id) && f.played);
      const histAi = updateHistoryAfterMatches({
        clubs: nextClubs,
        playedFixtures: playedAiFixes,
        competitions: nextCompetitions,
        userClubId: state.userClubId,
        seasonYear: state.seasonYear,
        currentDay: nextDay,
        clubHistory: nextClubHistory,
        playerHistory: nextPlayerHistory,
        coachHistory: nextCoachHistory,
        historicalRecords: nextHistoricalRecords,
        worldMemory: nextWorldMemory,
        coachName: state.coach.name,
      });
      nextClubHistory = histAi.clubHistory;
      nextPlayerHistory = histAi.playerHistory;
      nextCoachHistory = histAi.coachHistory;
      nextHistoricalRecords = histAi.historicalRecords;
      nextWorldMemory = histAi.worldMemory;
    }
  }

  // Living AI world pulse (AI market moves + AI manager changes)
  const pulse = runLivingWorldPulse({
    clubs: nextClubs,
    freeAgents: nextFreeAgents,
    fixtures: nextFixtures,
    competitions: nextCompetitions,
    userClubId: state.userClubId,
    currentDay: nextDay,
    seasonYear: state.seasonYear,
    news: finalNews,
    playerHistory: nextPlayerHistory,
    finances: finalFinances,
    loans: state.loans,
    aiTransferLedger: state.aiTransferLedger,
    worldMemory: nextWorldMemory,
    rng: wrapRng(resolvedRng),
  });
  nextClubs = pulse.clubs;
  nextFreeAgents = pulse.freeAgents;
  finalNews = pulse.news;
  nextPlayerHistory = pulse.playerHistory;
  finalFinances = pulse.finances;
  nextWorldMemory = pulse.worldMemory;
  const nextAiTransferLedger = pulse.aiTransferLedger;

  // Loan terms are expressed in weeks; settle only on weekly boundaries.
  // This runs after the living-world pulse so a represented destination is
  // cleaned before the player is restored to the origin club.
  const loanCycle = processLoanCycle(
    { clubs: nextClubs, loans: pulse.loans },
    isWeeklyPayday,
  );
  nextClubs = loanCycle.clubs;
  if (loanCycle.expired.length > 0) {
    for (const expired of loanCycle.expired) {
      finalNews.unshift({
        id: `news-loan-expired-${nextDay}-${expired.loan.playerId}`,
        day: nextDay,
        category: 'transferencias',
        title: `Empréstimo encerrado: ${expired.playerName}`,
        body: `${expired.playerName} retornou ao clube de origem após o fim do vínculo de empréstimo.`,
        read: false,
      });
    }
  }

  const userClubAfterDay = nextClubs.find((c) => c.id === state.userClubId) ?? nextClubs[0];
  const userInjuryToday = simOut.value.injuryEvents.find((e) => e.clubId === state.userClubId);
  const dailySocialPost = buildDailySocialPost({
    day: nextDay,
    club: userClubAfterDay,
    coachName: state.coach.name,
    trainingFocus: state.trainingFocus,
    supporterConfidence: state.supporterConfidence,
    injuryName: userInjuryToday?.playerName,
    injuryLabel: userInjuryToday?.label,
  });

  // Prune expired loan offers & refresh offers periodically for loan-listed players
  let nextLoanOffers = (state.loanOffers ?? []).filter((o) => o.expiresDay >= nextDay);
  if (nextDay % 5 === 0) {
    const listedPlayers = userClubAfterDay.players.filter((p) => p.loanListed && !p.loanedOut);
    for (const lp of listedPlayers) {
      const activeForPlayer = nextLoanOffers.filter((o) => o.playerId === lp.id);
      if (activeForPlayer.length < 2) {
        const generated = generateRealisticLoanOffersForPlayer(
          { ...state, currentDay: nextDay, clubs: nextClubs },
          lp,
          userClubAfterDay
        );
        const existingClubNames = new Set(activeForPlayer.map((o) => o.fromClubName));
        const fresh = generated.find((g) => !existingClubNames.has(g.fromClubName));
        if (fresh) {
          nextLoanOffers = [fresh, ...nextLoanOffers];
        }
      }
    }
  }

  let advancedState: GameState = {
    ...state,
    currentDay: nextDay,
    clubs: nextClubs,
    fixtures: nextFixtures,
    competitions: nextCompetitions,
    freeAgents: nextFreeAgents,
    loans: loanCycle.loans,
    loanOffers: nextLoanOffers,
    finances: finalFinances.slice(0, 60),
    news: finalNews.slice(0, 40),
    socialFeed: dailySocialPost
      ? prependSocialPosts(state.socialFeed, [dailySocialPost])
      : (state.socialFeed ?? []).slice(0, 25),
    trophies: finalTrophies,
    clubHistory: nextClubHistory,
    playerHistory: nextPlayerHistory,
    coachHistory: nextCoachHistory,
    historicalRecords: nextHistoricalRecords,
    worldMemory: nextWorldMemory,
    aiTransferLedger: nextAiTransferLedger,
    conversations: nextConvs.slice(0, 12),
    lastAiReasons: simOut.value.reasons.slice(0, 6),
    updatedAt: new Date().toISOString(),
  };

  // Process any FIFA International Window fixtures scheduled for <= nextDay
  const intSim = simulateInternationalWindow(advancedState, nextDay);
  if (intSim.playedCount > 0) {
    advancedState = intSim.state;
    advancedState.worldRankings = computeWorldRankings(advancedState, state.worldRankings);
  }

  // Evaluate merit-based national team invitations
  advancedState = evaluateNationalTeamInvites(advancedState);

  // Advance active regional youth scouting missions (idempotent per day)
  advancedState = advanceYouthScoutingDay(advancedState);

  // Process daily CT position retraining, veteran mentoring pairs, and tracked player promises
  advancedState = processDailyClubLife(advancedState);

  // Settle due transfer installments & reached appearance bonuses (idempotent)
  const marketSettled = settlePendingMarketCommitments({
    clubs: advancedState.clubs,
    finances: advancedState.finances,
    news: advancedState.news,
    pendingInstallments: advancedState.pendingInstallments,
    appearanceBonuses: advancedState.appearanceBonuses,
    currentDay: advancedState.currentDay,
    seasonYear: advancedState.seasonYear,
    userClubId: advancedState.userClubId,
  });
  advancedState = {
    ...advancedState,
    clubs: marketSettled.clubs,
    finances: marketSettled.finances,
    news: marketSettled.news,
    pendingInstallments: marketSettled.pendingInstallments,
    appearanceBonuses: marketSettled.appearanceBonuses,
  };

  // Refresh mid-season managerial job market & playable sacking rescue when confidence collapses
  const criticalBoardCrisis = advancedState.boardConfidence <= 14;
  if (
    criticalBoardCrisis ||
    advancedState.currentDay % 10 === 0 ||
    !(advancedState.managerJobOpenings && advancedState.managerJobOpenings.length > 0)
  ) {
    const refreshedOpenings = refreshMidSeasonJobMarket(advancedState, {
      forceEmergency: criticalBoardCrisis,
    });
    const currentUserClub = advancedState.clubs.find((c) => c.id === advancedState.userClubId);
    advancedState = {
      ...advancedState,
      managerJobOpenings: refreshedOpenings,
      sackedAlert:
        criticalBoardCrisis && !advancedState.sackedAlert && currentUserClub
          ? {
              clubName: currentUserClub.name,
              reason: 'A diretoria comunicou rompimento de confiança e liberou você para negociar com outros clubes imediatamente.',
              day: advancedState.currentDay,
            }
          : advancedState.sackedAlert ?? null,
    };
  }

  // Enqueue DerbyStarted presentation event when arriving on a rivalry matchday
  if (isMatchDay(advancedState)) {
    const nextFix = getNextUserFixture(advancedState);
    if (nextFix) {
      const userClubToday = getUserClub(advancedState);
      const oppId = nextFix.homeClubId === userClubToday.id ? nextFix.awayClubId : nextFix.homeClubId;
      const oppClubToday = advancedState.clubs.find((c) => c.id === oppId);
      const isRivalryDay =
        oppClubToday &&
        (userClubToday.state === oppClubToday.state ||
          (userClubToday.reputation >= 80 && oppClubToday.reputation >= 80));
      if (oppClubToday && isRivalryDay) {
        const compName =
          advancedState.competitions?.find((c) => c.id === nextFix.competitionId)?.name ??
          advancedState.leagueName;
        advancedState = enqueuePresentationEvent(
          advancedState,
          buildDerbyPresentationEvent({
            careerId: advancedState.saveId,
            season: advancedState.seasonYear,
            day: advancedState.currentDay,
            clubId: userClubToday.id,
            opponentClubId: oppClubToday.id,
            clubName: userClubToday.name,
            clubShortName: userClubToday.shortName,
            clubColors: userClubToday.colors,
            opponentName: oppClubToday.name,
            opponentShortName: oppClubToday.shortName,
            opponentColors: oppClubToday.colors,
            competitionName: compName,
            stageLabel: nextFix.stageLabel ?? `Rodada ${nextFix.round}`,
          })
        ) as GameState;
      }
    }
  }

  return advancedState;
}

export type SmartAdvanceStopTrigger =
  | 'jogo'
  | 'coletiva'
  | 'conversa_urgente'
  | 'lesao_relevante'
  | 'proposta'
  | 'contrato_expirando'
  | 'decisao_diretoria'
  | 'evento_carreira';

export interface SmartAdvanceResult {
  state: GameState;
  stopReason: string | null;
  trigger: SmartAdvanceStopTrigger | null;
  daysAdvanced: number;
}

export interface SmartAdvanceOptions {
  maxDays?: number;
  stopOnTriggers?: SmartAdvanceStopTrigger[];
}

function collectInitialSignalSets(state: GameState) {
  const userClub = getUserClub(state);
  const starterSet = new Set(userClub.startingIds);
  const relevantInjuredIds = new Set(
    userClub.players
      .filter((p) => (starterSet.has(p.id) || p.overall >= 72) && p.injuredDays >= 7)
      .map((p) => p.id)
  );
  const offerIds = new Set([
    ...(state.loanOffers ?? []).map((o) => `loan:${o.id}`),
    ...(state.managerJobOpenings ?? []).map((o) => `job:${o.id}`),
    ...(state.nationalTeamInvites ?? []).map((o) => `nat:${o.id}`),
  ]);
  const expiringIds = new Set(
    userClub.players
      .filter((p) => (starterSet.has(p.id) || p.overall >= 72) && p.contractYears <= 1)
      .map((p) => p.id)
  );
  return { relevantInjuredIds, offerIds, expiringIds };
}

function detectSmartAdvanceTrigger(
  curr: GameState,
  daysAdvanced: number,
  baseline: ReturnType<typeof collectInitialSignalSets>,
  allowedTriggers: Set<SmartAdvanceStopTrigger> | null,
  includePeriodicContracts: boolean
): { trigger: SmartAdvanceStopTrigger; reason: string | null } | null {
  const isAllowed = (t: SmartAdvanceStopTrigger) => !allowedTriggers || allowedTriggers.has(t);

  if (isAllowed('jogo') && (isMatchDay(curr) || !getNextUserFixture(curr))) {
    return { trigger: 'jogo', reason: null };
  }

  const userClub = getUserClub(curr);
  const starterSet = new Set(userClub.startingIds);

  if (
    isAllowed('decisao_diretoria') &&
    (curr.boardAlertActive ||
      (curr.ultimatumRemaining !== null &&
        curr.ultimatumRemaining !== undefined &&
        curr.ultimatumRemaining <= 2) ||
      Boolean(curr.sackedAlert))
  ) {
    return {
      trigger: 'decisao_diretoria',
      reason: 'Avanço pausado: decisão urgente da diretoria exige atenção.',
    };
  }

  if (isAllowed('evento_carreira') && curr.pendingScene) {
    return {
      trigger: 'evento_carreira',
      reason: 'Avanço pausado: decisão de carreira pendente no Painel.',
    };
  }

  if (isAllowed('coletiva') && curr.pendingPress) {
    return {
      trigger: 'coletiva',
      reason: 'Avanço pausado: coletiva de imprensa pendente.',
    };
  }

  if (isAllowed('conversa_urgente') && (curr.conversations ?? []).some((c) => !c.resolved)) {
    return {
      trigger: 'conversa_urgente',
      reason: 'Avanço pausado: atleta aguarda conversa no elenco.',
    };
  }

  if (daysAdvanced > 0 && isAllowed('lesao_relevante')) {
    const newInjury = userClub.players.find(
      (p) =>
        (starterSet.has(p.id) || p.overall >= 72) &&
        p.injuredDays >= 7 &&
        !baseline.relevantInjuredIds.has(p.id)
    );
    if (newInjury) {
      return {
        trigger: 'lesao_relevante',
        reason: `Avanço pausado: lesão relevante em ${newInjury.shortName} (${newInjury.injuredDays}d fora).`,
      };
    }
  }

  if (daysAdvanced > 0 && isAllowed('proposta')) {
    const hasNewOffer =
      (curr.loanOffers ?? []).some((o) => !baseline.offerIds.has(`loan:${o.id}`)) ||
      (curr.managerJobOpenings ?? []).some((o) => !baseline.offerIds.has(`job:${o.id}`)) ||
      (curr.nationalTeamInvites ?? []).some((o) => !baseline.offerIds.has(`nat:${o.id}`)) ||
      Boolean(curr.transferSession && curr.transferSession.status === 'open');
    if (hasNewOffer) {
      return {
        trigger: 'proposta',
        reason: 'Avanço pausado: nova proposta ou convite recebido.',
      };
    }
  }

  if (daysAdvanced > 0 && isAllowed('contrato_expirando')) {
    const expiringPlayers = userClub.players.filter(
      (p) => (starterSet.has(p.id) || p.overall >= 72) && p.contractYears <= 1
    );
    const newlyExpiring = expiringPlayers.find((p) => !baseline.expiringIds.has(p.id));
    const periodicAlert = includePeriodicContracts && curr.currentDay % 7 === 0 && expiringPlayers.length > 0;
    if (newlyExpiring || periodicAlert) {
      const target = newlyExpiring ?? expiringPlayers[0];
      return {
        trigger: 'contrato_expirando',
        reason: `Avanço pausado: contrato de ${target.shortName} (${target.overall} OVR) está vencendo.`,
      };
    }
  }

  return null;
}

/**
 * Avança o calendário dia a dia de forma determinística até o próximo evento relevante
 * (jogo, coletiva, conversa urgente, lesão relevante, proposta, contrato expirando,
 * decisão da diretoria ou evento de carreira).
 */
export function advanceToNextEventSmart(
  state: GameState,
  options?: SmartAdvanceOptions
): SmartAdvanceResult {
  const maxDays = options?.maxDays ?? 30;
  const allowedSet = options?.stopOnTriggers ? new Set(options.stopOnTriggers) : null;
  const baseline = collectInitialSignalSets(state);

  let curr = state;
  for (let i = 0; i < maxDays; i++) {
    const hit = detectSmartAdvanceTrigger(curr, i, baseline, allowedSet, true);
    if (hit) {
      return {
        state: curr,
        stopReason: hit.reason,
        trigger: hit.trigger,
        daysAdvanced: i,
      };
    }
    curr = advanceDay(curr);
  }

  const finalHit = detectSmartAdvanceTrigger(curr, maxDays, baseline, allowedSet, true);
  return {
    state: curr,
    stopReason: finalHit?.reason ?? null,
    trigger: finalHit?.trigger ?? null,
    daysAdvanced: curr.currentDay - state.currentDay,
  };
}

/**
 * Advances days up to the next matchday, pausing early if any urgent career decision or event arises.
 */
export function advanceToMatchdaySmart(state: GameState): SmartAdvanceResult {
  const baseline = collectInitialSignalSets(state);
  const matchdayTriggers = new Set<SmartAdvanceStopTrigger>([
    'jogo',
    'evento_carreira',
    'decisao_diretoria',
    'coletiva',
    'conversa_urgente',
    'lesao_relevante',
  ]);

  let curr = state;
  for (let i = 0; i < 30; i++) {
    const hit = detectSmartAdvanceTrigger(curr, i, baseline, matchdayTriggers, false);
    if (hit) {
      return {
        state: curr,
        stopReason: hit.reason,
        trigger: hit.trigger,
        daysAdvanced: i,
      };
    }
    curr = advanceDay(curr);
  }

  return {
    state: curr,
    stopReason: null,
    trigger: null,
    daysAdvanced: curr.currentDay - state.currentDay,
  };
}

const SOUTH_AMERICAN_COUNTRIES = new Set([
  'brasil',
  'argentina',
  'uruguai',
  'chile',
  'colombia',
  'paraguai',
  'equador',
  'peru',
  'bolivia',
  'venezuela',
]);

const EUROPEAN_COUNTRIES = new Set([
  'espanha',
  'inglaterra',
  'italia',
  'alemanha',
  'franca',
  'portugal',
  'holanda',
  'belgica',
  'noruega',
  'suecia',
  'dinamarca',
  'polonia',
  'croacia',
  'suica',
  'austria',
  'escocia',
  'irlanda',
  'grecia',
  'turquia',
]);

function normalizeCountryKey(value?: string): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface ClubSigningPrestigeEvaluation {
  allowed: boolean;
  prestigeScore: number;
  requiredPrestige: number;
  wageMultiplier: number;
  reasons: string[];
}

/**
 * Avalia o Prestígio Global (0–100) do clube do usuário para contratar um atleta,
 * combinando reputação base, divisão, títulos na carreira (Nacional, Copa, Continental, Mundial),
 * estrutura (Estádio + CT), receita comercial/sócios e posição atual na liga.
 *
 * Aplica regra realista de mercado Brasil/América do Sul vs Elite Europeia:
 * atletas de elite europeia/mundial (OVR >= 84, idade <= 31) exigem prestígio global
 * elevado (conquistado via títulos continentais/Mundial, estrutura top e forte receita comercial),
 * enquanto veteranos (idade >= 33) e atletas sul-americanos têm exigência reduzida.
 */
export function evaluateClubPrestigeForSigning(
  state: GameState,
  targetPlayer: Player,
  sellerClub?: Club | null
): ClubSigningPrestigeEvaluation {
  const userClub = getUserClub(state);

  // 1. Reputação base do clube
  const repComponent = Math.round(userClub.reputation * 0.62);

  // 2. Divisão / Tier (Série A / B / C / D)
  const clubLeague = state.competitions?.find((c) => c.id === userClub.leagueId);
  const leagueIdLower = (userClub.leagueId ?? '').toLowerCase();
  const tier =
    clubLeague?.tier ??
    (leagueIdLower.includes('serie-d')
      ? 4
      : leagueIdLower.includes('serie-c')
        ? 3
        : leagueIdLower.includes('serie-b')
          ? 2
          : 1);
  const tierDelta = tier === 1 ? 4 : tier === 2 ? -12 : tier === 3 ? -22 : -30;

  // 3. Títulos conquistados na carreira (Nacional, Copa, Continental/Libertadores, Mundial de Clubes)
  const careerTrophies = (state.trophies ?? []).filter(
    (t) =>
      normalizeCountryKey(t.clubName) === normalizeCountryKey(userClub.name) ||
      normalizeCountryKey(t.clubName) === normalizeCountryKey(userClub.shortName)
  );
  const historicalWins = (state.historicalRecords ?? []).filter(
    (r) =>
      r.winnerClubId === userClub.id &&
      r.season >= state.seasonYear - 25 &&
      !careerTrophies.some(
        (t) =>
          t.year === r.season &&
          normalizeCountryKey(t.competition) === normalizeCountryKey(r.competitionName)
      )
  );

  let worldTitles = 0;
  let continentalTitles = 0;
  let nationalLeagueTitles = 0;
  let cupTitles = 0;

  const classifyTitle = (labelRaw: string) => {
    const label = normalizeCountryKey(labelRaw);
    if (label.includes('mundial') || label.includes('world cup') || label.includes('intercontinental')) {
      worldTitles += 1;
    } else if (
      label.includes('libertadores') ||
      label.includes('champions') ||
      label.includes('continental') ||
      label.includes('sul-americana') ||
      label.includes('sulamericana')
    ) {
      continentalTitles += 1;
    } else if (label.includes('copa')) {
      cupTitles += 1;
    } else {
      nationalLeagueTitles += 1;
    }
  };

  for (const t of careerTrophies) classifyTitle(`${t.title} ${t.competition}`);
  for (const h of historicalWins) classifyTitle(h.competitionName);

  const recordedHistoryTitles = state.clubHistory?.[userClub.id]?.titles ?? 0;
  const classifiedCount = worldTitles + continentalTitles + nationalLeagueTitles + cupTitles;
  const extraHistoryTitles = Math.max(0, recordedHistoryTitles - classifiedCount);

  const titleBonus = Math.min(
    26,
    Math.min(24, worldTitles * 12) +
      Math.min(16, continentalTitles * 7) +
      Math.min(12, nationalLeagueTitles * 4) +
      Math.min(9, cupTitles * 3) +
      Math.min(9, extraHistoryTitles * 3)
  );

  // 4. Estrutura (Estádio + CT)
  const stadiumLevel = userClub.facilities?.stadiumLevel ?? 2;
  const ctLevel = userClub.facilities?.ctLevel ?? 2;
  const facilitiesScore = Math.round(((stadiumLevel + ctLevel) / 10) * 12);

  // 5. Receita comercial / vendas de camisas / sócios
  const sponsorMonthly = userClub.sponsor?.monthlyIncome ?? 0;
  const socioCount = userClub.socioCount ?? 0;
  const recentCommercial = state.finances
    .filter(
      (f) =>
        f.amount > 0 &&
        (f.category === 'patrocinio' ||
          f.category === 'bilheteria' ||
          /camisa|comercial|merchandising|patroc/i.test(f.label))
    )
    .slice(0, 12)
    .reduce((sum, f) => sum + f.amount, 0);
  const commercialRaw =
    Math.min(4, sponsorMonthly / 900_000) +
    Math.min(4, socioCount / 30_000 + userClub.fanBase / 50) +
    Math.min(2, recentCommercial / 4_000_000);
  const commercialScore = Math.round(Math.max(0, Math.min(10, commercialRaw)));

  // 6. Posição atual na tabela
  const standings = computeStandings(state.clubs, state.fixtures, userClub.leagueId, state.competitions);
  const userRowIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const userRow = userRowIdx >= 0 ? standings[userRowIdx] : null;
  let positionDelta = 0;
  if (userRow && userRow.played > 0) {
    const rank = userRowIdx + 1;
    if (rank === 1) positionDelta = 4;
    else if (rank <= 4) positionDelta = 2;
    else if (standings.length >= 8 && rank >= standings.length - 3) positionDelta = -4;
  }

  const prestigeScore = Math.max(
    0,
    Math.min(100, repComponent + tierDelta + titleBonus + facilitiesScore + commercialScore + positionDelta)
  );

  // Avalia contexto geográfico e nível do atleta-alvo
  const userCountryKey = normalizeCountryKey(userClub.country);
  const isUserSouthAmerican =
    userClub.continent === 'América do Sul' ||
    (userClub.continent !== 'Europa' && SOUTH_AMERICAN_COUNTRIES.has(userCountryKey));

  const sellerCountryKey = normalizeCountryKey(sellerClub?.country);
  const isSellerEuropean =
    sellerClub?.continent === 'Europa' || EUROPEAN_COUNTRIES.has(sellerCountryKey);
  const isFreeAgent = !sellerClub;

  const playerNatKey = normalizeCountryKey(targetPlayer.nationality);
  const isSouthAmericanPlayer = SOUTH_AMERICAN_COUNTRIES.has(playerNatKey);

  // Regra de mercado: Brasil/América do Sul tentando contratar estrela de elite europeia/mundial
  const isEliteTarget =
    (isSellerEuropean && targetPlayer.overall >= 84) ||
    (isFreeAgent && targetPlayer.overall >= 85) ||
    (!isSouthAmericanPlayer && targetPlayer.overall >= 85);

  if (!isUserSouthAmerican || !isEliteTarget) {
    const baselineRequired = Math.max(20, Math.min(78, targetPlayer.overall - 12));
    return {
      allowed: true,
      prestigeScore,
      requiredPrestige: baselineRequired,
      wageMultiplier: 1.0,
      reasons: [
        `Prestígio global (${prestigeScore}/100) compatível com a negociação por ${targetPlayer.name}.`,
      ],
    };
  }

  // Exigência base por faixa de OVR para estrelas de elite europeia/mundial
  let requiredPrestige =
    targetPlayer.overall >= 90 ? 94 : targetPlayer.overall >= 87 ? 88 : 82;

  // Ajuste realista: veteranos (33+) e atletas sul-americanos têm exigência reduzida
  if (targetPlayer.age >= 33) {
    requiredPrestige -= 18;
  } else if (targetPlayer.age === 32) {
    requiredPrestige -= 6;
  }

  if (isSouthAmericanPlayer) {
    requiredPrestige -= 7;
  }

  requiredPrestige = Math.max(55, Math.min(98, requiredPrestige));

  const allowed = prestigeScore >= requiredPrestige;
  const deficit = Math.max(0, requiredPrestige - prestigeScore);
  const wageMultiplier = allowed
    ? Math.round((1.06 + Math.max(0, (targetPlayer.overall - 83) * 0.025)) * 100) / 100
    : Math.round((1.28 + Math.min(0.32, deficit * 0.015)) * 100) / 100;

  if (!allowed) {
    const reasons: string[] = [
      `Prestígio global insuficiente (${prestigeScore}/${requiredPrestige}): atletas de elite europeia exigem títulos continentais/Mundial, estrutura top e forte receita comercial.`,
    ];
    if (continentalTitles === 0 && worldTitles === 0) {
      reasons.push(
        `Falta peso internacional recente: conquiste títulos continentais (Libertadores) ou o Mundial de Clubes para atrair ${targetPlayer.name} (OVR ${targetPlayer.overall}).`
      );
    }
    if (stadiumLevel < 4 || ctLevel < 4) {
      reasons.push(
        `Estrutura abaixo do padrão europeu (Estádio Nv.${stadiumLevel}, CT Nv.${ctLevel}): eleve o Estádio e o CT para ampliar o prestígio do clube.`
      );
    }
    if (commercialScore < 7) {
      reasons.push(
        `Receita comercial e base de sócios ainda limitadas (${commercialScore}/10): fortaleça patrocínios e vendas de camisas.`
      );
    }
    return {
      allowed: false,
      prestigeScore,
      requiredPrestige,
      wageMultiplier,
      reasons,
    };
  }

  return {
    allowed: true,
    prestigeScore,
    requiredPrestige,
    wageMultiplier,
    reasons: [
      `Prestígio global aprovado (${prestigeScore}/${requiredPrestige}): ${userClub.shortName} tem estatura internacional para atrair ${targetPlayer.name}.`,
    ],
  };
}

export function signFreeAgent(state: GameState, playerId: string): { state: GameState; error?: string } {
  const player = state.freeAgents.find((p) => p.id === playerId);
  if (!player) return { state, error: 'Jogador livre não encontrado.' };

  const userClub = getUserClub(state);
  if (userClub.players.length >= 35) {
    return { state, error: 'Elenco atingiu o limite máximo de 35 atletas.' };
  }

  const prestigeEval = evaluateClubPrestigeForSigning(state, player, null);
  if (!prestigeEval.allowed) {
    return {
      state: {
        ...state,
        lastAiReasons: prestigeEval.reasons,
      },
      error: prestigeEval.reasons[0],
    };
  }

  const adjustedWage = Math.round(player.weeklyWage * prestigeEval.wageMultiplier);
  const signingBonus = Math.round(adjustedWage * 6);
  if (userClub.budget < signingBonus) {
    return { state, error: 'Orçamento insuficiente para luvas de contratação.' };
  }

  const incomingFree: Player = {
    ...player,
    weeklyWage: adjustedWage,
    morale: 85,
    status: 'active',
  };
  let competitorAffectedNames: string[] = [];
  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    const reaction = applyDirectCompetitorReaction(c.players, incomingFree);
    competitorAffectedNames = reaction.affectedNames;
    return {
      ...c,
      budget: c.budget - signingBonus,
      players: [...reaction.players, incomingFree],
    };
  });

  const freeAgents = state.freeAgents.filter((p) => p.id !== playerId);
  const finances = [
    {
      id: `fin-sign-${state.seasonYear}-d${state.currentDay}-${player.id}-${state.finances.length + 1}`,
      day: state.currentDay,
      label: `Luvas por contratação livre: ${player.name}`,
      amount: -signingBonus,
      category: 'transferencia' as const,
    },
    ...state.finances,
  ].slice(0, 60);

  const news: NewsItem[] = [
    {
      id: `news-sign-${state.seasonYear}-d${state.currentDay}-${player.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'transferencias' as const,
      title: `${userClub.shortName} anuncia chegada de ${player.name}`,
      body: `Sem custos de transferência, o atleta de ${player.age} anos (${player.position}, OVR ${player.overall}) reforça o elenco.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  const nextMemory = appendWorldMemory(state.worldMemory, {
    id: `mem-sign-${state.seasonYear}-d${state.currentDay}-${player.id}`,
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'transfer',
    clubId: userClub.id,
    playerId: player.id,
    summary: `${userClub.shortName} contratou ${player.name} (${player.position}) sem custos.`,
  });
  const nextReasons =
    competitorAffectedNames.length > 0
      ? [`Concorrência no setor afetou moral de: ${competitorAffectedNames.join(', ')}.`]
      : state.lastAiReasons;

  return {
    state: enqueueTransferPresentation({
      ...state,
      clubs,
      freeAgents,
      finances,
      news,
      socialFeed: prependSocialPosts(
        state.socialFeed,
        buildSigningSocialPosts({
          day: state.currentDay,
          club: userClub,
          player,
          kind: 'livre',
          fee: signingBonus,
        })
      ),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: 'Agente Livre',
        toClub: userClub.name,
        fee: signingBonus,
        kind: 'free',
      }),
      worldMemory: nextMemory,
      lastAiReasons: nextReasons,
      updatedAt: new Date().toISOString(),
    }, player, 'livre', signingBonus, Math.max(1, player.contractYears)),
  };
}

export function renewPlayerContract(
  state: GameState,
  playerId: string,
  extraYears: number
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) return { state, error: 'Jogador não pertence ao clube.' };

  const newWage = Math.round(target.weeklyWage * 1.12);
  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              contractYears: Math.min(5, p.contractYears + extraYears),
              weeklyWage: newWage,
              morale: Math.min(99, p.morale + 8),
              moralLowDays: 0,
            }
          : p
      ),
    };
  });

  return {
    state: { ...state, clubs, updatedAt: new Date().toISOString() },
  };
}

export function sellPlayerFromClub(state: GameState, playerId: string): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  if (userClub.players.length <= 13) {
    return { state, error: 'Elenco mínimo atingido para competir na liga.' };
  }
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) return { state, error: 'Atleta não encontrado.' };

  const saleAmount = Math.round(target.marketValue * 0.9);
  const fanReaction = evaluateFanSaleReaction(
    target as unknown as SimPlayer,
    state.supporterConfidence
  );

  let idolAffected = false;
  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    const remaining = c.players.filter((p) => p.id !== playerId);
    const idolReaction = applyIdolSaleReaction(remaining, target, c.captainId === playerId);
    idolAffected = idolReaction.triggered;
    const startingIds = c.startingIds.includes(playerId)
      ? pickBestLineup(idolReaction.players, c.formation)
      : c.startingIds;
    return {
      ...c,
      budget: c.budget + saleAmount,
      players: idolReaction.players,
      startingIds,
      captainId: c.captainId === playerId ? idolReaction.players[0]?.id ?? null : c.captainId,
      penaltyTakerId: c.penaltyTakerId === playerId ? idolReaction.players[0]?.id ?? null : c.penaltyTakerId,
    };
  });

  const transferId = makeTransferSettlementId(state.currentDay, target.id, userClub.id, 'free-agent-market');
  const settlement = settleSellOnTransfer({
    player: target,
    sellerClubId: userClub.id,
    buyerClubId: 'free-agent-market',
    transferFee: saleAmount,
    transferId,
    day: state.currentDay,
    clubs,
    finances: state.finances,
  });

  const finances = [
    {
      id: `fin-sale-${transferId}`,
      day: state.currentDay,
      label: `Venda de ${target.name}`,
      amount: saleAmount,
      clubId: userClub.id,
      sourceRef: `sale:${transferId}`,
      category: 'transferencia' as const,
    },
    ...settlement.finances,
  ].slice(0, 60);

  const nextNews =
    fanReaction.reasons.length > 0
      ? [
          {
            id: `news-sale-${state.seasonYear}-${state.currentDay}-${target.id}`,
            day: state.currentDay,
            category: 'torcida' as const,
            title: `Venda de ${target.name} repercute entre torcedores`,
            body: fanReaction.reasons[0],
            read: false,
          },
          ...state.news,
        ].slice(0, 40)
      : state.news;

  const identification = computeClubIdentificationTier(target);
  const farewellSocialPosts = buildFarewellSocialPosts({
    season: state.seasonYear,
    day: state.currentDay,
    club: userClub,
    player: target,
    identificationTier: identification.tier,
    transferFee: saleAmount,
  });

  const nextMemory =
    saleAmount >= 5_000_000 || target.importance === 'Pilar' || userClub.captainId === playerId
      ? appendWorldMemory(state.worldMemory, {
          id: `mem-sale-${state.seasonYear}-d${state.currentDay}-${target.id}`,
          day: state.currentDay,
          season: state.seasonYear,
          kind: 'big_sale',
          clubId: userClub.id,
          playerId: target.id,
          summary: `${userClub.shortName} negociou ${target.name} por ${formatCurrencyBRL(saleAmount)}.`,
        })
      : state.worldMemory;

  const nextReasons = idolAffected
    ? [`Saída de referência (${target.shortName}) abalou o clima do vestiário.`, ...fanReaction.reasons]
    : fanReaction.reasons;

  const nextState: GameState = {
    ...state,
    clubs: settlement.clubs,
    freeAgents: [...state.freeAgents, { ...settlement.player, status: 'free_agent' }],
    supporterConfidence: fanReaction.value.confidence,
    finances,
    news: nextNews,
    socialFeed:
      farewellSocialPosts.length > 0
        ? prependSocialPosts(state.socialFeed, farewellSocialPosts)
        : state.socialFeed,
    playerHistory: recordPlayerTransferHistory(state.playerHistory, {
      player: target,
      season: state.seasonYear,
      day: state.currentDay,
      fromClub: userClub.name,
      toClub: 'Mercado Livre',
      fee: saleAmount,
      kind: 'transfer',
    }),
    worldMemory: nextMemory,
    lastAiReasons: nextReasons,
    updatedAt: new Date().toISOString(),
  };

  return {
    state: enqueuePlayerFarewellPresentation(
      nextState,
      target,
      userClub,
      'Mercado Livre',
      saleAmount,
      identification,
    ),
  };
}

export function buyPlayerFromClub(
  state: GameState,
  fromClubId: string,
  playerId: string,
  offerOverride?: number
): { state: GameState; error?: string; counterOffer?: number; reasons?: string[] } {
  const userClub = getUserClub(state);
  const sellerClub = state.clubs.find((c) => c.id === fromClubId);
  if (!sellerClub) return { state, error: 'Clube vendedor não encontrado.' };
  const player = sellerClub.players.find((p) => p.id === playerId);
  if (!player) return { state, error: 'Atleta não encontrado.' };

  const prestigeEval = evaluateClubPrestigeForSigning(state, player, sellerClub);
  if (!prestigeEval.allowed) {
    return {
      state: {
        ...state,
        lastAiReasons: prestigeEval.reasons,
      },
      reasons: prestigeEval.reasons,
      error: prestigeEval.reasons[0],
    };
  }

  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const buyerRank = standings.findIndex((s) => s.clubId === userClub.id) + 1 || 10;

  const prevNeg =
    state.transferNegotiation &&
    state.transferNegotiation.clubId === fromClubId &&
    state.transferNegotiation.playerId === playerId
      ? state.transferNegotiation
      : null;

  const round = prevNeg ? prevNeg.round + 1 : 1;

  // Base asking estimation when user pays asking price directly
  const importancePremium =
    player.importance === 'Pilar'
      ? 1.38
      : sellerClub.startingIds.includes(player.id)
        ? 1.22
        : player.transferListed
          ? 0.9
          : 1.08;
  const fullAsking = Math.round(player.marketValue * importancePremium);
  const offer = offerOverride ?? fullAsking;
  const releaseClauseAmount = DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release
    ? validReleaseClauseAmount(player.contractClauses?.releaseClauseAmount)
    : undefined;
  const exercisesReleaseClause = releaseClauseAmount !== undefined && offer >= releaseClauseAmount;
  const agreedFee = exercisesReleaseClause ? releaseClauseAmount : offer;

  if (exercisesReleaseClause && userClub.budget < agreedFee) {
    return { state, error: `Caixa insuficiente para acionar a multa de ${formatCurrencyBRL(agreedFee)}.` };
  }

  const evalRes = evaluateTransferNegotiation({
    buyerClub: userClub as unknown as SimClub,
    buyerRank,
    sellerClub: sellerClub as unknown as SimClub,
    player: player as unknown as SimPlayer,
    offerAmount: agreedFee,
    promisedRole: 'Titular',
    round: offerOverride === undefined ? 1 : round,
  });

  if (!exercisesReleaseClause && evalRes.value.outcome !== 'accepted') {
    const fallbackCounter = evalRes.value.counterOffer ?? evalRes.value.askingPrice;
    const nextNeg = {
      clubId: fromClubId,
      playerId,
      round,
      counterOffer: evalRes.value.counterOffer,
      lastReasons: evalRes.reasons,
    };
    return {
      state: {
        ...state,
        transferNegotiation: nextNeg,
        lastAiReasons: evalRes.reasons,
      },
      counterOffer: fallbackCounter,
      reasons: evalRes.reasons,
      error: evalRes.reasons[0] ?? `${sellerClub.shortName} recusou a proposta por ${player.name}.`,
    };
  }

  const reasons = exercisesReleaseClause
    ? [`Multa de liberação de ${formatCurrencyBRL(agreedFee)} acionada.`]
    : evalRes.reasons;
  const transferId = makeTransferSettlementId(state.currentDay, player.id, sellerClub.id, userClub.id);
  const settlement = settleSellOnTransfer({
    player,
    sellerClubId: sellerClub.id,
    buyerClubId: userClub.id,
    transferFee: agreedFee,
    transferId,
    day: state.currentDay,
    clubs: state.clubs,
    finances: state.finances,
  });

  const incomingBuy: Player = {
    ...settlement.player,
    weeklyWage: Math.round(evalRes.value.proposedWage * prestigeEval.wageMultiplier),
    morale: 86,
    status: 'active',
  };
  let buyAffectedNames: string[] = [];
  const clubs = settlement.clubs.map((c) => {
    if (c.id === state.userClubId) {
      const reaction = applyDirectCompetitorReaction(c.players, incomingBuy);
      buyAffectedNames = reaction.affectedNames;
      return {
        ...c,
        budget: c.budget - agreedFee,
        players: [...reaction.players, incomingBuy],
      };
    }
    if (c.id === fromClubId) {
      const remaining = c.players.filter((p) => p.id !== playerId);
      const startingIds = c.startingIds.includes(playerId)
        ? pickBestLineup(remaining, c.formation)
        : c.startingIds;
      return {
        ...c,
        budget: c.budget + agreedFee,
        players: remaining,
        startingIds,
      };
    }
    return c;
  });

  const finances = [
    {
      id: `fin-buy-${transferId}`,
      day: state.currentDay,
      label: `Contratação de ${player.name} (${sellerClub.shortName})`,
      amount: -agreedFee,
      clubId: userClub.id,
      sourceRef: transferId,
      category: 'transferencia' as const,
    },
    ...settlement.finances,
  ].slice(0, 60);

  const news: NewsItem[] = [
    {
      id: `news-buy-${state.seasonYear}-d${state.currentDay}-${player.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'transferencias' as const,
      title: `Fechado! ${player.name} deixa o ${sellerClub.shortName} rumo ao ${userClub.shortName}`,
      body: `Negociação concluída por ${formatCurrencyBRL(agreedFee)}. ${reasons[0] ?? ''}`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  const nextMemory = appendWorldMemory(state.worldMemory, {
    id: `mem-buy-${state.seasonYear}-d${state.currentDay}-${player.id}`,
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'transfer',
    clubId: userClub.id,
    playerId: player.id,
    summary: `${userClub.shortName} contratou ${player.name} (${sellerClub.shortName}) por ${formatCurrencyBRL(agreedFee)}.`,
  });
  const combinedReasons =
    buyAffectedNames.length > 0
      ? [...reasons, `Concorrência no setor mexeu com: ${buyAffectedNames.join(', ')}.`]
      : reasons;

  return {
    reasons: combinedReasons,
    state: enqueueTransferPresentation({
      ...state,
      clubs,
      finances,
      news,
      socialFeed: prependSocialPosts(
        state.socialFeed,
        buildSigningSocialPosts({
          day: state.currentDay,
          club: userClub,
          player,
          kind: 'compra',
          fee: agreedFee,
        })
      ),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: sellerClub.name,
        toClub: userClub.name,
        fee: agreedFee,
        kind: 'transfer',
      }),
      worldMemory: nextMemory,
      transferNegotiation: null,
      lastAiReasons: combinedReasons,
      updatedAt: new Date().toISOString(),
    }, settlement.player, 'compra', agreedFee, Math.max(1, player.contractYears)),
  };
}

export function promoteYouthPlayer(
  state: GameState,
  youthId: string
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  if (userClub.players.length >= 35) {
    return { state, error: 'Elenco atingiu o limite máximo de 35 atletas.' };
  }
  const prospect = userClub.youthAcademy.find((y) => y.id === youthId);
  if (!prospect) return { state, error: 'Jovem da base não encontrado.' };

  const promoted: Player = {
    ...prospect,
    isYouthProspect: false,
    squadRole: 'Jovem',
    morale: 88,
    status: 'active',
  };

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: [...c.players, promoted],
      youthAcademy: c.youthAcademy.filter((y) => y.id !== youthId),
    };
  });

  const nextPromotedCount = state.promotedYouthCount + 1;
  const objectives = state.objectives.map((obj) =>
    obj.promoteYouthCount !== undefined
      ? {
          ...obj,
          status:
            nextPromotedCount >= obj.promoteYouthCount
              ? ('cumprido' as const)
              : ('em_andamento' as const),
        }
      : obj
  );

  const news: NewsItem[] = [
    {
      id: `news-youth-${state.seasonYear}-d${state.currentDay}-${promoted.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'clube' as const,
      title: `Base em alta: ${promoted.name} sobe ao profissional`,
      body: `Revelação de ${promoted.age} anos (${promoted.position}, OVR ${promoted.overall} · POT ${promoted.potential}) passa a integrar o elenco principal do ${userClub.shortName}.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  return {
    state: enqueueTransferPresentation({
      ...state,
      clubs,
      promotedYouthCount: nextPromotedCount,
      supporterConfidence: Math.min(99, state.supporterConfidence + 2),
      objectives,
      news,
      socialFeed: prependSocialPosts(
        state.socialFeed,
        buildSigningSocialPosts({
          day: state.currentDay,
          club: userClub,
          player: promoted,
          kind: 'base',
        })
      ),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player: promoted,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: `${userClub.shortName} Sub-20`,
        toClub: userClub.name,
        fee: 0,
        kind: 'academy',
      }),
      worldMemory: appendWorldMemory(state.worldMemory, {
        id: `mem-acad-${state.seasonYear}-d${state.currentDay}-${promoted.id}`,
        day: state.currentDay,
        season: state.seasonYear,
        kind: 'academy_graduate',
        clubId: userClub.id,
        playerId: promoted.id,
        summary: `${promoted.name} (${promoted.position}, POT ${promoted.potential}) subiu da base do ${userClub.shortName}.`,
      }),
      updatedAt: new Date().toISOString(),
    }, promoted, 'base', 0, Math.max(1, promoted.contractYears)),
  };
}

export function answerPressConference(state: GameState, optionId: string): GameState {
  if (!state.pendingPress) return state;
  const opt = state.pendingPress.options.find((o) => o.id === optionId);
  if (!opt) return state;

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) => ({
        ...p,
        morale: Math.min(99, Math.max(25, p.morale + opt.moraleDelta)),
      })),
    };
  });

  const news: NewsItem[] = [
    {
      id: `news-press-${state.seasonYear}-d${state.currentDay}-${opt.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'imprensa' as const,
      title: opt.headline,
      body: `Em entrevista coletiva, ${state.coach.name} respondeu: "${opt.label}"`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  const userClub = getUserClub(state);
  const userClubName = userClub.name;
  return {
    ...state,
    clubs,
    boardConfidence: Math.min(99, Math.max(10, state.boardConfidence + opt.boardDelta)),
    supporterConfidence: Math.min(99, Math.max(10, state.supporterConfidence + opt.supporterDelta)),
    news,
    socialFeed: prependSocialPosts(
      state.socialFeed,
      buildPressSocialPosts({
        day: state.currentDay,
        club: userClub,
        coachName: state.coach.name,
        optionId: opt.id,
        headline: opt.headline,
        supporterDelta: opt.supporterDelta,
      })
    ),
    coachHistory: recordCoachDecision(state.coachHistory, state.coach.name, userClubName, {
      day: state.currentDay,
      season: state.seasonYear,
      summary: `Coletiva: ${opt.headline}`,
    }),
    worldMemory: appendWorldMemory(state.worldMemory, {
      id: `mem-press-${state.seasonYear}-d${state.currentDay}-${opt.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'key_decision',
      clubId: userClub.id,
      summary: `Coletiva: ${opt.headline}`,
    }),
    pendingPress: null,
    updatedAt: new Date().toISOString(),
  };
}

export function markAllNewsRead(state: GameState): GameState {
  return {
    ...state,
    news: state.news.map((n) => ({ ...n, read: true })),
  };
}

export function resolveCareerScene(state: GameState, choiceId: string): GameState {
  if (!state.pendingScene) return state;
  const choice = state.pendingScene.choices.find((c) => c.id === choiceId);
  if (!choice) return { ...state, pendingScene: null };

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      cohesion: Math.min(99, Math.max(40, (c.cohesion ?? 78) + (choice.cohesionDelta ?? 0))),
      players: c.players.map((p) => ({
        ...p,
        morale: Math.min(99, Math.max(25, p.morale + choice.moraleDelta)),
      })),
    };
  });

  const news: NewsItem[] = [
    {
      id: `news-scene-${state.seasonYear}-d${state.currentDay}-${choice.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'diretoria' as const,
      title: choice.headline,
      body: `${state.pendingScene.title}: ${choice.label}`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  const userClubName = getUserClub(state).name;
  return {
    ...state,
    clubs,
    boardConfidence: Math.min(99, Math.max(10, state.boardConfidence + choice.boardDelta)),
    supporterConfidence: Math.min(99, Math.max(10, state.supporterConfidence + choice.supporterDelta)),
    news,
    coachHistory: recordCoachDecision(state.coachHistory, state.coach.name, userClubName, {
      day: state.currentDay,
      season: state.seasonYear,
      summary: `${state.pendingScene.title}: ${choice.headline}`,
    }),
    worldMemory: appendWorldMemory(state.worldMemory, {
      id: `mem-scene-${state.seasonYear}-d${state.currentDay}-${choice.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'key_decision',
      clubId: getUserClub(state).id,
      summary: `${state.pendingScene.title}: ${choice.headline}`,
    }),
    pendingScene: null,
    updatedAt: new Date().toISOString(),
  };
}

export function skipCareerScene(state: GameState): GameState {
  return {
    ...state,
    pendingScene: null,
    updatedAt: new Date().toISOString(),
  };
}

export function answerPlayerConversation(
  state: GameState,
  conversationId: string,
  decision: 'accept' | 'decline'
): GameState {
  const convs = state.conversations ?? [];
  const target = convs.find((c) => c.id === conversationId);
  if (!target || target.resolved) return state;

  const promiseText =
    decision === 'accept'
      ? target.topic === 'renovacao'
        ? 'Promessa registrada: avaliar renovação neste mês.'
        : 'Promessa registrada: dar minutos nas próximas rodadas.'
      : 'Resposta franca: precisa aguardar oportunidade nos treinos.';

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === target.playerId
          ? {
              ...p,
              morale: Math.min(99, Math.max(25, p.morale + (decision === 'accept' ? 10 : -4))),
              moralLowDays: decision === 'accept' ? 0 : p.moralLowDays,
            }
          : p
      ),
    };
  });

  const updatedConvs: PlayerConversation[] = convs.map((c) =>
    c.id === conversationId
      ? { ...c, resolved: true, promiseMade: promiseText }
      : c
  );

  return {
    ...state,
    clubs,
    conversations: updatedConvs,
    updatedAt: new Date().toISOString(),
  };
}

export function simulateQuickFriendly(
  homeClubId: string,
  awayClubId: string,
  seed?: number
): {
  homeClub: Club;
  awayClub: Club;
  fixture: MatchFixture;
} {
  const baseSeed = seed ?? hashDeterministic(`${homeClubId}:${awayClubId}`);
  const tempState = createNewGameState({
    userClubId: homeClubId,
    coach: { name: 'Amistoso Rápido', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: baseSeed,
  });
  const tempState2 =
    tempState.clubs.some((c) => c.id === awayClubId)
      ? tempState
      : createNewGameState({
          userClubId: awayClubId,
          coach: { name: 'Amistoso Rápido', nationality: 'Brasil', philosophy: 'equilibrado' },
          seed: baseSeed + 7,
        });

  const homeClub = tempState.clubs.find((c) => c.id === homeClubId) ?? tempState.clubs[0];
  const awayClub =
    tempState.clubs.find((c) => c.id === awayClubId) ??
    tempState2.clubs.find((c) => c.id === awayClubId) ??
    tempState.clubs[1];

  const fixture: MatchFixture = {
    id: `quick-${homeClub.id}-${awayClub.id}-${baseSeed}`,
    round: 1,
    day: 1,
    homeClubId: homeClub.id,
    awayClubId: awayClub.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };

  const rng = createSeededRng(baseSeed + 17);
  const sim = simulateMatch(fixture, homeClub, awayClub, () => rng.next());
  return {
    homeClub,
    awayClub,
    fixture: sim.fixture,
  };
}

export function formatCurrencyBRL(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}R$ ${(abs / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}R$ ${Math.round(abs / 1_000)} mil`;
  }
  return `${sign}R$ ${abs}`;
}

export function formatCurrencyShortBRL(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}R$ ${(abs / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  }
  if (abs >= 1_000) {
    return `${sign}R$ ${Math.round(abs / 1_000)} mil`;
  }
  return `${sign}R$ ${abs}`;
}

export function getFacilityUpgradeCost(currentLevel: number): number {
  return currentLevel * 1_800_000 + 1_200_000;
}

export function upgradeClubFacility(
  state: GameState,
  facilityKey: 'stadiumLevel' | 'ctLevel' | 'medicalLevel' | 'youthLevel'
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  const fac = userClub.facilities ?? {
    stadiumLevel: 2,
    ctLevel: 2,
    medicalLevel: 2,
    youthLevel: 2,
  };
  const currLevel = fac[facilityKey];
  if (currLevel >= 5) {
    return { state, error: 'Estrutura já está no nível máximo (5/5).' };
  }
  const cost = getFacilityUpgradeCost(currLevel);
  if (userClub.budget < cost) {
    return {
      state,
      error: `Saldo insuficiente. Melhoria custa ${formatCurrencyBRL(cost)}.`,
    };
  }

  const labelMap = {
    stadiumLevel: 'Estádio e Sócio-Torcedor',
    ctLevel: 'Centro de Treinamento',
    medicalLevel: 'Departamento Médico',
    youthLevel: 'Alojamento da Base',
  } as const;

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    const nextFac = { ...(c.facilities ?? fac), [facilityKey]: currLevel + 1 };
    const extraCap = facilityKey === 'stadiumLevel' ? 4500 : 0;
    const extraSocio = facilityKey === 'stadiumLevel' ? 2800 : 0;
    return {
      ...c,
      budget: c.budget - cost,
      stadiumCapacity: c.stadiumCapacity + extraCap,
      socioCount: (c.socioCount ?? 15000) + extraSocio,
      facilities: nextFac,
    };
  });

  const finances = [
    {
      id: `fin-fac-${state.seasonYear}-d${state.currentDay}-${facilityKey}-${currLevel + 1}-${state.finances.length + 1}`,
      day: state.currentDay,
      label: `Ampliação: ${labelMap[facilityKey]} (Nível ${currLevel + 1})`,
      amount: -cost,
      category: 'base' as const,
    },
    ...state.finances,
  ].slice(0, 60);

  const news: NewsItem[] = [
    {
      id: `news-fac-${state.seasonYear}-d${state.currentDay}-${facilityKey}-${currLevel + 1}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'clube' as const,
      title: `${userClub.shortName} aprova obra em ${labelMap[facilityKey]}`,
      body: `Investimento de ${formatCurrencyBRL(cost)} eleva o setor para o nível ${currLevel + 1}/5.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  return {
    state: {
      ...state,
      clubs,
      finances,
      news,
      lastAiReasons: [`${labelMap[facilityKey]} evoluído para Nível ${currLevel + 1}.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function hireStaffMember(
  state: GameState,
  staffId: string
): { state: GameState; error?: string } {
  const candidate = (state.staffMarket ?? []).find((s) => s.id === staffId);
  if (!candidate) return { state, error: 'Profissional não encontrado no mercado.' };

  const userClub = getUserClub(state);
  const fee = candidate.salaryMonthly * 2;
  if (userClub.budget < fee) {
    return { state, error: `Caixa insuficiente para multa/luvas (${formatCurrencyBRL(fee)}).` };
  }

  const currentStaff = [...(userClub.staff ?? [])];
  const oldStaff = currentStaff.find((s) => s.role === candidate.role);
  const nextStaff = [
    ...currentStaff.filter((s) => s.role !== candidate.role),
    candidate,
  ];
  const nextMarket = [
    ...(state.staffMarket ?? []).filter((s) => s.id !== staffId),
    ...(oldStaff ? [oldStaff] : []),
  ];

  const clubs = state.clubs.map((c) =>
    c.id === state.userClubId
      ? {
          ...c,
          budget: c.budget - fee,
          staff: nextStaff,
        }
      : c
  );

  const finances = [
    {
      id: `fin-staff-${state.seasonYear}-d${state.currentDay}-${staffId}-${state.finances.length + 1}`,
      day: state.currentDay,
      label: `Contratação na comissão: ${candidate.name}`,
      amount: -fee,
      category: 'salarios' as const,
    },
    ...state.finances,
  ].slice(0, 60);

  return {
    state: {
      ...state,
      clubs,
      staffMarket: nextMarket,
      finances,
      lastAiReasons: [`${candidate.name} (${candidate.rating} OVR) assumiu como novo integrante da comissão.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function requestBoardFavor(
  state: GameState,
  kind: BoardFavorKind
): { state: GameState; approved: boolean; message: string } {
  const userClub = getUserClub(state);
  const normalizedKind =
    kind === 'verba'
      ? 'budget'
      : kind === 'dm'
        ? 'medical'
        : kind === 'olheiros'
          ? 'scout'
          : kind;

  const thresholdMap: Record<
    'budget' | 'medical' | 'scout' | 'folha' | 'base' | 'estadio' | 'comissao' | 'paciencia',
    number
  > = {
    budget: 68,
    medical: 58,
    scout: 58,
    folha: 62,
    base: 56,
    estadio: 65,
    comissao: 58,
    paciencia: 25,
  };
  const threshold = thresholdMap[normalizedKind];

  if (state.boardConfidence < threshold) {
    const msg = `Diretoria recusou o pedido (confiança atual em ${state.boardConfidence}%, mínimo ${threshold}%).`;
    return {
      approved: false,
      message: msg,
      state: {
        ...state,
        boardConfidence: Math.max(10, state.boardConfidence - 2),
        lastAiReasons: [msg],
      },
    };
  }

  let nextState = { ...state };
  let msg = '';
  const fac = userClub.facilities ?? {
    stadiumLevel: 2,
    ctLevel: 2,
    medicalLevel: 2,
    youthLevel: 2,
  };

  if (normalizedKind === 'budget') {
    const boost = Math.round(Math.max(1_200_000, userClub.weeklyWageBudget * 2.5));
    nextState = {
      ...state,
      boardConfidence: Math.max(40, state.boardConfidence - 6),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId ? { ...c, budget: c.budget + boost } : c
      ),
      finances: [
        {
          id: `fin-board-${state.currentDay}-budget`,
          day: state.currentDay,
          label: 'Aporte emergencial aprovado pela Diretoria',
          amount: boost,
          category: 'patrocinio' as const,
        },
        ...state.finances,
      ].slice(0, 60),
    };
    msg = `Diretoria liberou aporte de ${formatCurrencyBRL(boost)} para reforços.`;
  } else if (normalizedKind === 'medical') {
    const nextMed = Math.min(5, fac.medicalLevel + 1);
    nextState = {
      ...state,
      boardConfidence: Math.max(40, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              facilities: { ...fac, medicalLevel: nextMed },
              players: c.players.map((p) =>
                p.injuredDays > 0
                  ? {
                      ...p,
                      injuredDays: Math.max(0, p.injuredDays - 3),
                      status: p.injuredDays <= 3 ? 'active' : 'injured',
                    }
                  : p
              ),
            }
          : c
      ),
    };
    msg = `Departamento Médico recebeu verba extra (Nível ${nextMed}/5) e acelerou recuperações.`;
  } else if (normalizedKind === 'scout') {
    nextState = {
      ...state,
      boardConfidence: Math.max(40, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              cohesion: Math.min(99, (c.cohesion ?? 78) + 3),
              reputation: Math.min(95, c.reputation + 1),
            }
          : c
      ),
    };
    msg = 'Diretoria autorizou rede extra de observação e intercâmbio técnico.';
  } else if (normalizedKind === 'folha') {
    const extraWage = Math.round(Math.max(80_000, userClub.weeklyWageBudget * 0.15));
    nextState = {
      ...state,
      boardConfidence: Math.max(40, state.boardConfidence - 5),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? { ...c, weeklyWageBudget: c.weeklyWageBudget + extraWage }
          : c
      ),
      news: [
        {
          id: `news-board-folha-${state.currentDay}`,
          day: state.currentDay,
          category: 'diretoria' as const,
          title: `Diretoria aprova aumento no teto salarial do ${userClub.shortName}`,
          body: `Orçamento semanal de salários ampliado em +${formatCurrencyBRL(extraWage)}/sem para renovações e reforços.`,
          read: false,
        },
        ...state.news,
      ].slice(0, 40),
    };
    msg = `Teto salarial ampliado em +${formatCurrencyBRL(extraWage)}/semana.`;
  } else if (normalizedKind === 'base') {
    const nextYouthLevel = Math.min(5, fac.youthLevel + 1);
    const youthGrant = fac.youthLevel >= 5 ? 500_000 : 250_000;
    nextState = {
      ...state,
      boardConfidence: Math.max(40, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              budget: c.budget + youthGrant,
              youthStrength: Math.min(99, (c.youthStrength ?? 72) + 4),
              facilities: { ...fac, youthLevel: nextYouthLevel },
              youthAcademy: c.youthAcademy.map((y) => ({
                ...y,
                morale: Math.min(99, y.morale + 5),
                potential: Math.min(95, y.potential + 1),
              })),
            }
          : c
      ),
      finances: [
        {
          id: `fin-board-${state.currentDay}-base`,
          day: state.currentDay,
          label: 'Investimento emergencial da Diretoria nas Categorias de Base',
          amount: youthGrant,
          category: 'base' as const,
        },
        ...state.finances,
      ].slice(0, 60),
    };
    msg = `Categorias de Base fortalecidas (Nível ${nextYouthLevel}/5) com aporte de ${formatCurrencyBRL(youthGrant)}.`;
  } else if (normalizedKind === 'estadio') {
    const upgradeStadium = fac.stadiumLevel <= fac.ctLevel && fac.stadiumLevel < 5;
    const upgradeCt = !upgradeStadium && fac.ctLevel < 5;
    const nextStadium = upgradeStadium ? fac.stadiumLevel + 1 : fac.stadiumLevel;
    const nextCt = upgradeCt ? fac.ctLevel + 1 : fac.ctLevel;
    const fallbackSubsidy = !upgradeStadium && !upgradeCt ? 1_000_000 : 0;

    nextState = {
      ...state,
      boardConfidence: Math.max(40, state.boardConfidence - 5),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              budget: c.budget + fallbackSubsidy,
              stadiumCapacity: c.stadiumCapacity + (upgradeStadium ? 3000 : 0),
              socioCount: (c.socioCount ?? 15000) + (upgradeStadium ? 1800 : 0),
              facilities: { ...fac, stadiumLevel: nextStadium, ctLevel: nextCt },
            }
          : c
      ),
      finances:
        fallbackSubsidy > 0
          ? [
              {
                id: `fin-board-${state.currentDay}-estadio`,
                day: state.currentDay,
                label: 'Verba da Diretoria para modernização de Estádio e CT',
                amount: fallbackSubsidy,
                category: 'operacional' as const,
              },
              ...state.finances,
            ].slice(0, 60)
          : state.finances,
    };
    msg = upgradeStadium
      ? `Diretoria bancou expansão do Estádio (Nível ${nextStadium}/5, +3.000 lugares).`
      : upgradeCt
        ? `Diretoria financiou modernização do CT (Nível ${nextCt}/5).`
        : `Estádio e CT já estão no máximo; Diretoria liberou ${formatCurrencyBRL(fallbackSubsidy)} de manutenção.`;
  } else if (normalizedKind === 'comissao') {
    const staffFund = Math.round(Math.max(600_000, userClub.weeklyWageBudget * 1.1));
    nextState = {
      ...state,
      boardConfidence: Math.max(40, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              budget: c.budget + staffFund,
              staff: (c.staff ?? []).map((st) => ({
                ...st,
                rating: Math.min(95, st.rating + 2),
              })),
            }
          : c
      ),
      finances: [
        {
          id: `fin-board-${state.currentDay}-comissao`,
          day: state.currentDay,
          label: 'Verba extra da Diretoria para Comissão Técnica',
          amount: staffFund,
          category: 'salarios' as const,
        },
        ...state.finances,
      ].slice(0, 60),
    };
    msg = `Comissão técnica reforçada (+2 OVR interno) e verba extra de ${formatCurrencyBRL(staffFund)} aprovada.`;
  } else {
    // 'paciencia': vote of confidence / patience in the project
    const boostedConf = Math.min(75, Math.max(state.boardConfidence + 8, 45));
    const nextUltimatum =
      state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined
        ? state.ultimatumRemaining + 2
        : null;
    nextState = {
      ...state,
      boardConfidence: boostedConf,
      boardAlertActive: false,
      ultimatumRemaining: nextUltimatum,
      news: [
        {
          id: `news-board-paciencia-${state.currentDay}`,
          day: state.currentDay,
          category: 'diretoria' as const,
          title: `Diretoria do ${userClub.shortName} declara voto de confiança em ${state.coach.name}`,
          body: `Conselho gestor pediu paciência à torcida e garantiu respaldo ao projeto técnico nas próximas rodadas.`,
          read: false,
        },
        ...state.news,
      ].slice(0, 40),
    };
    msg = `Diretoria concedeu voto de confiança no projeto (confiança subiu para ${boostedConf}%).`;
  }

  return {
    approved: true,
    message: msg,
    state: {
      ...nextState,
      lastAiReasons: [msg],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function renewPlayerContractCustom(
  state: GameState,
  playerId: string,
  extraYears: number,
  weeklyWageOverride?: number
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) return { state, error: 'Atleta não pertence ao elenco.' };

  const minAcceptable = Math.round(target.weeklyWage * 0.96);
  const nextWage = weeklyWageOverride ?? Math.round(target.weeklyWage * 1.12);
  if (nextWage < minAcceptable) {
    return {
      state,
      error: `${target.shortName} recusou: salário mínimo esperado de ${formatCurrencyBRL(minAcceptable)}/sem.`,
    };
  }

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              contractYears: Math.min(5, Math.max(1, p.contractYears + extraYears)),
              weeklyWage: nextWage,
              morale: Math.min(99, p.morale + 9),
              moralLowDays: 0,
            }
          : p
      ),
    };
  });

  return {
    state: {
      ...state,
      clubs,
      lastAiReasons: [`Contrato de ${target.name} renovado por +${extraYears} ano(s).`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function loanOutPlayer(
  state: GameState,
  playerId: string,
  targetClubId: string
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  if (userClub.players.length <= 15) {
    return { state, error: 'Mantenha ao menos 15 atletas disponíveis antes de emprestar.' };
  }
  const target = userClub.players.find((p) => p.id === playerId);
  const destClub = state.clubs.find((c) => c.id === targetClubId);
  if (!target || !destClub || destClub.id === userClub.id) {
    return { state, error: 'Clube ou atleta inválido para empréstimo.' };
  }

  const loanFee = Math.round(target.marketValue * 0.12);
  const clubs = state.clubs.map((c) => {
    if (c.id === userClub.id) {
      const rem = c.players.filter((p) => p.id !== playerId);
      const startingIds = c.startingIds.includes(playerId) ? pickBestLineup(rem, c.formation) : c.startingIds;
      return { ...c, budget: c.budget + loanFee, players: rem, startingIds };
    }
    if (c.id === destClub.id) {
      return {
        ...c,
        players: [...c.players, { ...target, loanedOut: true, morale: 80 }],
      };
    }
    return c;
  });

  const loanSeq = (state.loans ?? []).length + 1;
  const loanRecord = {
    id: `loan-${state.seasonYear}-d${state.currentDay}-${target.id}-${destClub.id}-${loanSeq}`,
    playerId: target.id,
    playerName: target.name,
    fromClubId: userClub.id,
    toClubId: destClub.id,
    toClubShort: destClub.shortName,
    weeksRemaining: 24,
    feeReceived: loanFee,
  };

  return {
    state: {
      ...state,
      clubs,
      loans: [loanRecord, ...(state.loans ?? [])],
      finances: [
        {
          id: `fin-loan-${state.seasonYear}-d${state.currentDay}-${target.id}-${state.finances.length + 1}`,
          day: state.currentDay,
          label: `Empréstimo de ${target.shortName} ao ${destClub.shortName}`,
          amount: loanFee,
          category: 'transferencia' as const,
        },
        ...state.finances,
      ].slice(0, 60),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player: target,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: userClub.name,
        toClub: destClub.name,
        fee: loanFee,
        kind: 'loan',
      }),
      lastAiReasons: [`${target.name} emprestado ao ${destClub.shortName} com taxa de ${formatCurrencyBRL(loanFee)}.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

interface LoanCandidateClub {
  name: string;
  shortName: string;
  country: string;
  tierLabel: string;
  minOvr: number;
  maxOvr: number;
  wageCapacity: number; // 0.35 - 1.0
  feeFactor: number;    // multiplier on marketValue
}

const EXTERNAL_LOAN_CLUBS: LoanCandidateClub[] = [
  // Brasil (Série B / C)
  { name: 'Novorizontino', shortName: 'NOV', country: 'Brasil', tierLabel: 'Série B · Brasil', minOvr: 60, maxOvr: 76, wageCapacity: 0.55, feeFactor: 0.04 },
  { name: 'Ponte Preta', shortName: 'PON', country: 'Brasil', tierLabel: 'Série B · Brasil', minOvr: 58, maxOvr: 75, wageCapacity: 0.5, feeFactor: 0.03 },
  { name: 'Vila Nova', shortName: 'VIL', country: 'Brasil', tierLabel: 'Série B · Brasil', minOvr: 59, maxOvr: 75, wageCapacity: 0.52, feeFactor: 0.03 },
  { name: 'Ceará', shortName: 'CEA', country: 'Brasil', tierLabel: 'Série A/B · Brasil', minOvr: 65, maxOvr: 79, wageCapacity: 0.72, feeFactor: 0.06 },
  { name: 'Sport Recife', shortName: 'SPT', country: 'Brasil', tierLabel: 'Série A/B · Brasil', minOvr: 66, maxOvr: 79, wageCapacity: 0.7, feeFactor: 0.06 },
  { name: 'Remo', shortName: 'REM', country: 'Brasil', tierLabel: 'Série C · Brasil', minOvr: 52, maxOvr: 69, wageCapacity: 0.4, feeFactor: 0.02 },
  // Exterior
  { name: 'Famalicão', shortName: 'FAM', country: 'Portugal', tierLabel: 'Liga Portugal', minOvr: 66, maxOvr: 80, wageCapacity: 0.78, feeFactor: 0.08 },
  { name: 'Estoril Praia', shortName: 'EST', country: 'Portugal', tierLabel: 'Liga Portugal', minOvr: 65, maxOvr: 79, wageCapacity: 0.74, feeFactor: 0.07 },
  { name: 'Braga', shortName: 'BRA', country: 'Portugal', tierLabel: 'Liga Portugal · Elite', minOvr: 73, maxOvr: 86, wageCapacity: 0.92, feeFactor: 0.11 },
  { name: 'Talleres', shortName: 'TAL', country: 'Argentina', tierLabel: 'Liga Profesional · ARG', minOvr: 67, maxOvr: 80, wageCapacity: 0.72, feeFactor: 0.07 },
  { name: 'Nacional', shortName: 'NAC', country: 'Uruguai', tierLabel: 'Primera · URU', minOvr: 62, maxOvr: 77, wageCapacity: 0.6, feeFactor: 0.05 },
  { name: 'Pachuca', shortName: 'PAC', country: 'México', tierLabel: 'Liga MX', minOvr: 70, maxOvr: 84, wageCapacity: 0.9, feeFactor: 0.1 },
  { name: 'Orlando City', shortName: 'ORL', country: 'Estados Unidos', tierLabel: 'MLS', minOvr: 71, maxOvr: 85, wageCapacity: 0.95, feeFactor: 0.11 },
  { name: 'Almería', shortName: 'ALM', country: 'Espanha', tierLabel: 'LaLiga 2 · ESP', minOvr: 68, maxOvr: 82, wageCapacity: 0.85, feeFactor: 0.09 },
  { name: 'Kashima Antlers', shortName: 'KAS', country: 'Japão', tierLabel: 'J1 League · JPN', minOvr: 67, maxOvr: 81, wageCapacity: 0.88, feeFactor: 0.09 },
  { name: 'Al-Wasl', shortName: 'WAS', country: 'Emirados Árabes', tierLabel: 'UAE Pro League', minOvr: 72, maxOvr: 88, wageCapacity: 1.0, feeFactor: 0.13 },
];

function generateRealisticLoanOffersForPlayer(
  state: GameState,
  player: Player,
  userClub: Club
): LoanOffer[] {
  const seed = hashDeterministic(
    `loan-offers-${state.seasonYear}-${state.currentDay}-${player.id}`
  );
  const rng = createSeededRng(seed);
  const isStarter = userClub.startingIds.includes(player.id);
  const isProspect = player.age <= 22 && player.potential >= player.overall + 5;
  const effectiveOvr = isProspect ? Math.min(86, player.overall + 4) : player.overall;

  // Combine domestic league clubs + external clubs suited to player's level
  const domesticCandidates: LoanCandidateClub[] = state.clubs
    .filter((c) => c.id !== userClub.id)
    .map((c) => {
      const cTier = getLeagueTierFromId(c.leagueId);
      return {
        name: c.name,
        shortName: c.shortName,
        country: c.country || 'Brasil',
        tierLabel: `${getLeagueShortNameForTier(cTier)} · Brasil`,
        minOvr: Math.max(52, c.reputation - 15),
        maxOvr: Math.min(92, c.reputation + 8),
        wageCapacity: cTier === 1 ? 0.82 : cTier === 2 ? 0.58 : cTier === 3 ? 0.42 : 0.30,
        feeFactor: cTier === 1 ? 0.09 : cTier === 2 ? 0.05 : cTier === 3 ? 0.03 : 0.02,
      };
    });

  const allPool = [...domesticCandidates, ...EXTERNAL_LOAN_CLUBS];
  const matched = allPool.filter(
    (c) => effectiveOvr >= c.minOvr && effectiveOvr <= c.maxOvr
  );
  const pool = matched.length >= 3 ? matched : allPool;

  // Older players with very high wages draw fewer offers; young prospects and strong players draw 2-3
  const desiredCount =
    isProspect || (player.overall >= 72 && player.age <= 29)
      ? 2 + (rng.next() > 0.42 ? 1 : 0)
      : 1 + (rng.next() > 0.45 ? 1 : 0);

  const shuffled = [...pool].sort((a, b) => {
    const ha = hashDeterministic(`${seed}-${a.name}`);
    const hb = hashDeterministic(`${seed}-${b.name}`);
    return ha - hb;
  });

  const chosen: LoanCandidateClub[] = [];
  const usedNames = new Set<string>();
  for (const cand of shuffled) {
    if (usedNames.has(cand.name)) continue;
    usedNames.add(cand.name);
    chosen.push(cand);
    if (chosen.length >= desiredCount) break;
  }

  const weekOptions = [16, 20, 24, 32];
  return chosen.map((club, idx) => {
    // High weekly wages slightly reduce wageSharePct from smaller clubs
    const wagePressure = player.weeklyWage > 140_000 ? 0.85 : player.weeklyWage > 75_000 ? 0.93 : 1.0;
    const rawShare = club.wageCapacity * wagePressure * (0.9 + rng.next() * 0.22);
    const wageSharePct = Math.max(30, Math.min(100, Math.round((rawShare * 100) / 5) * 5));

    const starterBonus = isStarter ? 1.25 : isProspect ? 1.1 : 0.85;
    const rawFee = player.marketValue * club.feeFactor * starterBonus * (0.8 + rng.next() * 0.45);
    const loanFee =
      player.age <= 20 && player.overall < 68
        ? Math.round(rawFee / 10_000) * 10_000
        : Math.max(40_000, Math.round(rawFee / 10_000) * 10_000);

    const weeks = weekOptions[Math.floor(rng.next() * weekOptions.length)] ?? 24;
    const expiresDay = state.currentDay + 9 + Math.floor(rng.next() * 6);

    return {
      id: `loan-offer-${player.id}-d${state.currentDay}-${idx}`,
      playerId: player.id,
      playerName: player.name,
      fromClubName: club.name,
      fromClubShort: club.shortName,
      country: club.country,
      tierLabel: club.tierLabel,
      wageSharePct,
      loanFee,
      weeks,
      expiresDay,
    };
  });
}

export function togglePlayerLoanList(
  state: GameState,
  playerId: string
): { state: GameState; listed: boolean; offersGenerated: number; error?: string } {
  const userClub = getUserClub(state);
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) {
    return { state, listed: false, offersGenerated: 0, error: 'Atleta não encontrado no elenco.' };
  }
  if (target.loanedOut) {
    return { state, listed: false, offersGenerated: 0, error: 'Atleta já está emprestado.' };
  }

  const nextListed = !Boolean(target.loanListed);
  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === playerId ? { ...p, loanListed: nextListed } : p
      ),
    };
  });

  const existingOtherOffers = (state.loanOffers ?? []).filter((o) => o.playerId !== playerId);

  if (!nextListed) {
    return {
      listed: false,
      offersGenerated: 0,
      state: {
        ...state,
        clubs,
        loanOffers: existingOtherOffers,
        lastAiReasons: [`${target.shortName} removido da lista de empréstimos.`],
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const generatedOffers = generateRealisticLoanOffersForPlayer(state, target, userClub);
  const news: NewsItem[] =
    generatedOffers.length > 0
      ? [
          {
            id: `news-loanlist-${state.currentDay}-${target.id}`,
            day: state.currentDay,
            category: 'transferencias' as const,
            title: `${generatedOffers.length} proposta(s) de empréstimo por ${target.shortName}`,
            body: `Clubes interessados (${generatedOffers.map((o) => `${o.fromClubName} · ${o.country}`).join(', ')}) enviaram ofertas oficiais.`,
            read: false,
          },
          ...state.news,
        ].slice(0, 40)
      : state.news;

  return {
    listed: true,
    offersGenerated: generatedOffers.length,
    state: {
      ...state,
      clubs,
      loanOffers: [...generatedOffers, ...existingOtherOffers],
      news,
      lastAiReasons: [
        `${target.shortName} listado para empréstimo (${generatedOffers.length} proposta(s) recebida(s)).`,
      ],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function acceptLoanOffer(
  state: GameState,
  offerId: string
): { state: GameState; error?: string; message?: string } {
  const offer = (state.loanOffers ?? []).find((o) => o.id === offerId);
  if (!offer) {
    return { state, error: 'Proposta de empréstimo não encontrada ou expirada.' };
  }

  const userClub = getUserClub(state);
  if (userClub.players.length <= 15) {
    return { state, error: 'Mantenha ao menos 15 atletas disponíveis antes de emprestar.' };
  }

  const target = userClub.players.find((p) => p.id === offer.playerId);
  if (!target) {
    return { state, error: 'Atleta não pertence mais ao elenco.' };
  }

  const domesticDest = state.clubs.find(
    (c) => c.id !== userClub.id && c.name === offer.fromClubName
  );
  const toClubId = domesticDest?.id ?? `ext-${offer.fromClubShort.toLowerCase()}`;

  const clubs = state.clubs.map((c) => {
    if (c.id === userClub.id) {
      const rem = c.players.filter((p) => p.id !== target.id);
      const startingIds = c.startingIds.includes(target.id)
        ? pickBestLineup(rem, c.formation, c.customSlots)
        : c.startingIds;
      const validTakers = ensureValidSetPieceTakers({ ...c, players: rem }, startingIds);
      return {
        ...c,
        budget: c.budget + offer.loanFee,
        players: rem,
        startingIds,
        ...validTakers,
      };
    }
    if (domesticDest && c.id === domesticDest.id) {
      return {
        ...c,
        players: [...c.players, { ...target, loanedOut: true, loanListed: false, morale: 82 }],
      };
    }
    return c;
  });

  const loanRecord = {
    id: `loan-${state.currentDay}-${target.id}`,
    playerId: target.id,
    playerName: target.name,
    fromClubId: userClub.id,
    toClubId,
    toClubShort: offer.fromClubShort,
    weeksRemaining: offer.weeks,
    feeReceived: offer.loanFee,
  };
  const persistedLoan = withLoanSnapshot(loanRecord, target);

  const msg = `${target.name} emprestado ao ${offer.fromClubName} (${offer.country}) por ${offer.weeks} semanas — ${offer.wageSharePct}% do salário pagos + ${formatCurrencyBRL(offer.loanFee)}.`;

  const loanPost: SocialPost = {
    id: `soc-loan-${state.currentDay}-${target.id}`,
    day: state.currentDay,
    authorName: userClub.name,
    handle: makeClubHandle(userClub.shortName),
    authorType: 'clube',
    verified: true,
    text: `Empréstimo oficializado: ${target.name} defenderá o ${offer.fromClubName} (${offer.tierLabel}) pelas próximas ${offer.weeks} semanas. Boa sorte! #${userClub.shortName}`,
    likes: 780 + (hashDeterministic(offer.id) % 1600),
    replies: 65 + (hashDeterministic(offer.id) % 190),
    sentiment: 'neutro',
    tag: 'Empréstimo',
  };

  return {
    message: msg,
    state: {
      ...state,
      clubs,
      loans: [persistedLoan, ...(state.loans ?? [])],
      loanOffers: (state.loanOffers ?? []).filter((o) => o.playerId !== target.id),
      finances:
        offer.loanFee > 0
          ? [
              {
                id: `fin-loan-${state.currentDay}-${target.id}`,
                day: state.currentDay,
                label: `Taxa de empréstimo: ${target.shortName} → ${offer.fromClubShort}`,
                amount: offer.loanFee,
                category: 'transferencia' as const,
              },
              ...state.finances,
            ].slice(0, 60)
          : state.finances,
      news: [
        {
          id: `news-loan-acc-${state.currentDay}-${target.id}`,
          day: state.currentDay,
          category: 'transferencias' as const,
          title: `${target.shortName} emprestado ao ${offer.fromClubName}`,
          body: msg,
          read: false,
        },
        ...state.news,
      ].slice(0, 40),
      socialFeed: prependSocialPosts(state.socialFeed, [loanPost]),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player: target,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: userClub.name,
        toClub: offer.fromClubName,
        fee: offer.loanFee,
        kind: 'loan',
      }),
      lastAiReasons: [msg],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function rejectLoanOffer(state: GameState, offerId: string): GameState {
  const offer = (state.loanOffers ?? []).find((o) => o.id === offerId);
  if (!offer) return state;
  return {
    ...state,
    loanOffers: (state.loanOffers ?? []).filter((o) => o.id !== offerId),
    lastAiReasons: [`Proposta do ${offer.fromClubName} por ${offer.playerName} recusada.`],
    updatedAt: new Date().toISOString(),
  };
}

export {
  acceptMidSeasonManagerJob,
  applyForManagerJob,
  completeManagerInterview,
  refreshMidSeasonJobMarket,
};

export function negotiateTransferOffer(
  state: GameState,
  params: {
    clubId: string;
    playerId: string;
    offerAmount: number;
    /** Novo contrato em basis points; sellOnPct permanece para carregar chamadas antigas. */
    sellOnRateBps?: number;
    sellOnPct?: 0 | 10 | 15;
    releaseClauseAmount: number;
    installmentCount?: 0 | 2 | 3;
    installmentTotal?: number;
    appearanceBonusAmount?: number;
    appearanceBonusMatches?: number;
    swapPlayerId?: string | null;
  }
): { state: GameState; outcome: 'accepted' | 'counter' | 'rejected'; message: string } {
  const userClub = getUserClub(state);
  const sellerClub = state.clubs.find((c) => c.id === params.clubId);
  const player = sellerClub?.players.find((p) => p.id === params.playerId);
  if (!sellerClub || !player) {
    return { state, outcome: 'rejected', message: 'Atleta ou clube indisponível.' };
  }

  const prestigeEval = evaluateClubPrestigeForSigning(state, player, sellerClub);
  if (!prestigeEval.allowed) {
    const prevSession =
      state.transferSession &&
      state.transferSession.clubId === params.clubId &&
      state.transferSession.playerId === params.playerId
        ? state.transferSession
        : null;
    const msg = prestigeEval.reasons[0];
    return {
      outcome: 'rejected',
      message: msg,
      state: {
        ...state,
        transferSession: {
          clubId: params.clubId,
          playerId: params.playerId,
          round: (prevSession?.round ?? 0) + 1,
          offerAmount: params.offerAmount,
          sellOnPct: params.sellOnPct,
          sellOnRateBps: params.sellOnRateBps ?? (params.sellOnPct ?? 0) * 100,
          releaseClauseAmount: params.releaseClauseAmount,
          patience: 0,
          counterOffer: null,
          lastReasons: prestigeEval.reasons,
          status: 'rejected',
        },
        lastAiReasons: prestigeEval.reasons,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const releaseClauseAmount = !DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release || params.releaseClauseAmount === 0
    ? undefined
    : validReleaseClauseAmount(params.releaseClauseAmount);
  const sellOnRateBps = params.sellOnRateBps ?? (params.sellOnPct ?? 0) * 100;
  const installmentCount = params.installmentCount ?? 0;
  const installmentTotal = installmentCount > 0 ? Math.max(0, Math.round(params.installmentTotal ?? 0)) : 0;
  const appearanceBonusAmount = Math.max(0, Math.round(params.appearanceBonusAmount ?? 0));
  const appearanceBonusMatches = appearanceBonusAmount > 0 ? Math.max(5, Math.round(params.appearanceBonusMatches ?? 15)) : 0;

  const swapEval = evaluateSwapPlayerForClub(userClub, params.swapPlayerId);
  if (swapEval.error) {
    return { state, outcome: 'rejected', message: swapEval.error };
  }

  if (
    !Number.isSafeInteger(params.offerAmount) ||
    params.offerAmount < 0 ||
    (params.offerAmount === 0 && swapEval.creditValue === 0 && installmentTotal === 0) ||
    !Number.isSafeInteger(sellOnRateBps) ||
    !DEFAULT_TRANSFER_CLAUSE_CONFIG.allowedSellOnRatesBps.includes(sellOnRateBps) ||
    !DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.sell_on ||
    (params.releaseClauseAmount !== 0 && releaseClauseAmount === undefined) ||
    (!DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release && params.releaseClauseAmount !== 0)
  ) {
    return { state, outcome: 'rejected', message: 'Os termos da proposta são inválidos.' };
  }

  const prev =
    state.transferSession &&
    state.transferSession.clubId === params.clubId &&
    state.transferSession.playerId === params.playerId &&
    state.transferSession.status === 'open'
      ? state.transferSession
      : null;

  const round = prev ? prev.round + 1 : 1;
  // A venda futura é considerada na avaliação, mas só se torna obrigação após o aceite.
  const olheiro = userClub.staff?.find((s) => s.role === 'olheiro');
  const scoutBonusMult = olheiro && olheiro.rating >= 75 ? 1.05 : 1.0;
  const sellOnMult = 1 + (sellOnRateBps / 100) * 0.008;
  const structuredEval = evaluateStructuredOfferValue({
    upfrontCash: params.offerAmount,
    installmentCount,
    installmentTotal,
    appearanceBonusAmount,
    swapCreditValue: swapEval.creditValue,
  });
  const effectiveOffer = Math.round(
    structuredEval.effectiveOfferValue * sellOnMult * scoutBonusMult
  );
  const immediateCashNeeded = structuredEval.immediateCashOutlay;

  if (userClub.budget < immediateCashNeeded) {
    const msg = `Saldo em caixa (${formatCurrencyBRL(userClub.budget)}) insuficiente para a entrada à vista de ${formatCurrencyBRL(immediateCashNeeded)}.`;
    return {
      state: { ...state, lastAiReasons: [msg] },
      outcome: 'rejected',
      message: msg,
    };
  }

  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const buyerRank = standings.findIndex((s) => s.clubId === userClub.id) + 1 || 10;

  const evalRes = evaluateTransferNegotiation({
    buyerClub: { ...userClub, budget: Math.max(userClub.budget, effectiveOffer) } as unknown as SimClub,
    buyerRank,
    sellerClub: sellerClub as unknown as SimClub,
    player: player as unknown as SimPlayer,
    offerAmount: effectiveOffer,
    promisedRole: 'Titular',
    round,
  });

  if (evalRes.value.outcome === 'accepted') {
    const transferId = makeTransferSettlementId(state.currentDay, player.id, sellerClub.id, userClub.id);
    const totalFeeForRecords = params.offerAmount + installmentTotal + swapEval.creditValue;
    const settlement = settleSellOnTransfer({
      player,
      sellerClubId: sellerClub.id,
      buyerClubId: userClub.id,
      transferFee: params.offerAmount + installmentTotal,
      transferId,
      day: state.currentDay,
      clubs: state.clubs,
      finances: state.finances,
    });
    const sellOn = sellOnRateBps > 0 && DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.sell_on
      ? {
          beneficiaryClubId: sellerClub.id,
          baseAmount: params.offerAmount + installmentTotal,
          rateBps: sellOnRateBps,
          trigger: 'permanent_transfer' as const,
          status: 'pending' as const,
        }
      : settlement.player.contractClauses?.sellOn;
    const contractClauses = {
      version: 1 as const,
      ...(releaseClauseAmount === undefined ? {} : { releaseClauseAmount }),
      ...(sellOn === undefined ? {} : { sellOn }),
    };
    const incomingPlayer: Player = {
      ...settlement.player,
      weeklyWage: Math.round(evalRes.value.proposedWage * prestigeEval.wageMultiplier),
      morale: 88,
      status: 'active',
      contractClauses,
    };
    const swappedOut = swapEval.player;
    let negAffectedNames: string[] = [];
    const clubs = settlement.clubs.map((c) => {
      if (c.id === state.userClubId) {
        const basePlayers = swappedOut
          ? c.players.filter((p) => p.id !== swappedOut.id)
          : c.players;
        const reaction = applyDirectCompetitorReaction(basePlayers, incomingPlayer);
        negAffectedNames = reaction.affectedNames;
        const nextPlayers = [...reaction.players, incomingPlayer];
        const nextStarting =
          swappedOut && c.startingIds.includes(swappedOut.id)
            ? pickBestLineup(nextPlayers, c.formation)
            : c.startingIds;
        return {
          ...c,
          budget: c.budget - immediateCashNeeded,
          players: nextPlayers,
          startingIds: nextStarting,
        };
      }
      if (c.id === sellerClub.id) {
        const remaining = c.players.filter((p) => p.id !== player.id);
        const withSwap = swappedOut
          ? [...remaining, { ...swappedOut, morale: 78, status: 'active' as const }]
          : remaining;
        return {
          ...c,
          budget: c.budget + immediateCashNeeded,
          players: withSwap,
          startingIds: c.startingIds.includes(player.id)
            ? pickBestLineup(withSwap, c.formation)
            : c.startingIds,
        };
      }
      return c;
    });

    const newInstallments = buildInstallmentSchedule({
      transferId,
      playerName: player.name,
      payerClubId: userClub.id,
      receiverClubId: sellerClub.id,
      installmentCount,
      installmentTotal,
      currentDay: state.currentDay,
      seasonYear: state.seasonYear,
    });
    const newBonus = buildAppearanceBonusRecord({
      transferId,
      player: incomingPlayer,
      payerClubId: userClub.id,
      receiverClubId: sellerClub.id,
      amount: appearanceBonusAmount,
      targetMatches: appearanceBonusMatches,
    });

    const dealParts: string[] = [`${formatCurrencyBRL(immediateCashNeeded)} à vista`];
    if (installmentCount > 0 && installmentTotal > 0) {
      dealParts.push(`${installmentCount}× (${formatCurrencyBRL(installmentTotal)})`);
    }
    if (appearanceBonusAmount > 0) {
      dealParts.push(`bônus ${formatCurrencyBRL(appearanceBonusAmount)}/${appearanceBonusMatches}j`);
    }
    if (swappedOut) {
      dealParts.push(`troca por ${swappedOut.shortName}`);
    }
    const msg = `Acordo fechado! ${player.name} assina com o ${userClub.shortName} (${dealParts.join(' + ')}).`;

    let nextPlayerHistory = recordPlayerTransferHistory(state.playerHistory, {
      player,
      season: state.seasonYear,
      day: state.currentDay,
      fromClub: sellerClub.name,
      toClub: userClub.name,
      fee: totalFeeForRecords,
      kind: 'transfer',
    });
    if (swappedOut) {
      nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
        player: swappedOut,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: userClub.name,
        toClub: sellerClub.name,
        fee: swapEval.creditValue,
        kind: 'transfer',
      });
    }

    const nextMemory = appendWorldMemory(state.worldMemory, {
      id: `mem-neg-${state.seasonYear}-d${state.currentDay}-${player.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'transfer',
      clubId: userClub.id,
      playerId: player.id,
      summary: `${userClub.shortName} fechou negociação por ${player.name} (${sellerClub.shortName}).`,
    });
    const finalReasons =
      negAffectedNames.length > 0
        ? [...evalRes.reasons, `Concorrência no setor mexeu com: ${negAffectedNames.join(', ')}.`]
        : evalRes.reasons;

    return {
      outcome: 'accepted',
      message: msg,
      state: {
        ...state,
        clubs,
        transferSession: null,
        transferNegotiation: null,
        pendingInstallments: [...(state.pendingInstallments ?? []), ...newInstallments],
        appearanceBonuses: newBonus
          ? [...(state.appearanceBonuses ?? []), newBonus]
          : state.appearanceBonuses ?? [],
        finances: [
          {
            id: `fin-neg-${transferId}`,
            day: state.currentDay,
            label: swappedOut
              ? `Contratação de ${player.name} + troca ${swappedOut.shortName} (${sellerClub.shortName})`
              : `Contratação de ${player.name} (${sellerClub.shortName})`,
            amount: -immediateCashNeeded,
            clubId: userClub.id,
            sourceRef: transferId,
            category: 'transferencia' as const,
          },
          ...settlement.finances,
        ].slice(0, 60),
        news: [
          {
            id: `news-neg-${transferId}-${state.news.length + 1}`,
            day: state.currentDay,
            category: 'transferencias' as const,
            title: `Reforço fechado: ${player.name} no ${userClub.shortName}`,
            body: msg,
            read: false,
          },
          ...state.news,
        ].slice(0, 40),
        socialFeed: prependSocialPosts(
          state.socialFeed,
          buildSigningSocialPosts({
            day: state.currentDay,
            club: userClub,
            player,
            kind: 'compra',
            fee: immediateCashNeeded,
          })
        ),
        playerHistory: nextPlayerHistory,
        worldMemory: nextMemory,
        lastAiReasons: finalReasons,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const prevPatience = prev?.patience ?? 88;
  const patienceDrop = evalRes.value.outcome === 'counter' ? 24 : 45;
  const nextPatience = Math.max(0, prevPatience - patienceDrop);
  const closed = nextPatience <= 0 || round >= 3 || evalRes.value.outcome === 'rejected';
  const msg = evalRes.reasons[0] ?? `${sellerClub.shortName} apresentou contraproposta.`;

  return {
    outcome: closed ? 'rejected' : 'counter',
    message: msg,
    state: {
      ...state,
      transferSession: {
        clubId: params.clubId,
        playerId: params.playerId,
        round,
        offerAmount: params.offerAmount,
        sellOnPct: params.sellOnPct,
        sellOnRateBps,
        releaseClauseAmount: params.releaseClauseAmount,
        patience: nextPatience,
        counterOffer: evalRes.value.counterOffer,
        lastReasons: evalRes.reasons,
        status: closed ? 'rejected' : 'open',
      },
      lastAiReasons: evalRes.reasons,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function scoutNewYouthProspect(
  state: GameState
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  if (userClub.youthAcademy.length >= 9) {
    return { state, error: 'Sub-20 atingiu capacidade máxima de 9 observados. Promova ou aguarde.' };
  }
  const cost = 280_000;
  if (userClub.budget < cost) {
    return { state, error: `Caixa insuficiente (${formatCurrencyBRL(cost)} para peneira regional).` };
  }
  const youthCoord = userClub.staff?.find((s) => s.role === 'base');
  const facYouth = userClub.facilities?.youthLevel ?? 2;
  const bonus = Math.round(((youthCoord?.rating ?? 70) - 68) * 0.22 + facYouth * 1.3);
  const rng = () => createSeededRng(state.currentDay * 131 + userClub.youthAcademy.length * 19 + 7).next();
  const positions: Array<'GK' | 'CB' | 'LB' | 'RB' | 'DM' | 'CM' | 'AM' | 'LW' | 'RW' | 'ST'> = [
    'ST', 'CM', 'CB', 'LW', 'AM', 'GK', 'RB',
  ];
  const pos = positions[Math.floor(rng() * positions.length)];
  const baseTarget = Math.min(76, (userClub.reputation - 14) + bonus);
  const firsts = ['Kauã', 'Davi', 'Luan', 'Matheus', 'Breno', 'Enzo', 'João'];
  const lasts = ['Alencar', 'Teixeira', 'Mendes', 'Rocha', 'Barbosa', 'Cardoso', 'Nunes'];
  const name = `${firsts[Math.floor(rng() * firsts.length)]} ${lasts[Math.floor(rng() * lasts.length)]}`;
  const ovr = Math.max(58, Math.min(76, baseTarget + Math.floor(rng() * 5 - 2)));
  const pot = Math.min(94, ovr + 12 + Math.floor(rng() * 7));

  const prospectSeq = userClub.youthAcademy.length + state.promotedYouthCount + 1;
  const newProspect: Player = {
    id: `${userClub.id}-y-${state.seasonYear}-d${state.currentDay}-${prospectSeq}`,
    name,
    shortName: `${name.split(' ')[0][0]}. ${name.split(' ')[1]}`,
    age: 16 + Math.floor(rng() * 3),
    nationality: 'Brasil',
    position: pos,
    secondaryPositions: [],
    preferredFoot: rng() > 0.72 ? 'left' : 'right',
    overall: ovr,
    potential: pot,
    stamina: 92,
    morale: 84,
    form: 76,
    goals: 0,
    assists: 0,
    appearances: 0,
    averageRating: 6.8,
    yellowCards: 0,
    redCards: 0,
    injuredDays: 0,
    suspensionMatches: 0,
    contractYears: 3,
    weeklyWage: 2400,
    marketValue: Math.round((ovr - 45) ** 2.2 * 1900),
    squadRole: 'Jovem',
    status: 'active',
    transferListed: false,
    isYouthProspect: true,
    attributes: {
      pac: ovr + 4,
      sho: pos === 'ST' ? ovr + 5 : ovr - 4,
      pas: ovr + 2,
      dri: ovr + 3,
      def: pos === 'CB' ? ovr + 5 : ovr - 8,
      phy: ovr - 2,
      vis: ovr + 1,
      dec: ovr,
      ldr: 58,
      gk: pos === 'GK' ? ovr + 4 : 22,
    },
  };

  const clubs = state.clubs.map((c) =>
    c.id === state.userClubId
      ? { ...c, budget: c.budget - cost, youthAcademy: [newProspect, ...c.youthAcademy] }
      : c
  );

  return {
    state: {
      ...state,
      clubs,
      finances: [
        {
          id: `fin-scout-youth-${state.seasonYear}-d${state.currentDay}-${prospectSeq}-${state.finances.length + 1}`,
          day: state.currentDay,
          label: `Peneira e captação Sub-20 (${newProspect.shortName})`,
          amount: -cost,
          category: 'base' as const,
        },
        ...state.finances,
      ].slice(0, 60),
      lastAiReasons: [`Novo talento encontrado: ${newProspect.name} (${newProspect.position}, POT ${newProspect.potential}).`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function commitLiveUserMatchResult(
  state: GameState,
  userMatchResult: ReturnType<typeof mapSimResultToLegacy>,
  seed?: number,
  aiDifficultyMult = 1
): GameState {
  const resolvedSeed =
    seed ??
    hashDeterministic(`${state.saveId}:${state.seasonYear}:${state.currentDay}:${userMatchResult.fixture.id}`);
  const nextUserFix = getNextUserFixture(state);
  if (!nextUserFix) return state;

  const targetDay = Math.max(state.currentDay, nextUserFix.day);
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const seeded = createSeededRng(resolvedSeed);
  const resultsByFixtureId = new Map<string, ReturnType<typeof mapSimResultToLegacy>>();

  const liveHome = clubMap.get(userMatchResult.fixture.homeClubId);
  const liveAway = clubMap.get(userMatchResult.fixture.awayClubId);
  const resolvedUserResult =
    liveHome && liveAway
      ? resolveKnockoutDrawOnResult(
          userMatchResult,
          liveHome,
          liveAway,
          state.competitions,
          seeded
        )
      : userMatchResult;

  resultsByFixtureId.set(resolvedUserResult.fixture.id, resolvedUserResult);

  for (const fix of state.fixtures) {
    if (fix.day > targetDay || fix.played || fix.id === resolvedUserResult.fixture.id) continue;
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;
    const scaledHome =
      aiDifficultyMult > 1 ? { ...home, cohesion: Math.min(99, (home.cohesion ?? 78) + Math.round((aiDifficultyMult - 1) * 40)) } : home;
    const scaledAway =
      aiDifficultyMult > 1 ? { ...away, cohesion: Math.min(99, (away.cohesion ?? 78) + Math.round((aiDifficultyMult - 1) * 40)) } : away;
    const raw = simulateMatch(fix, scaledHome, scaledAway, () => seeded.next(), state.userClubId);
    resultsByFixtureId.set(
      fix.id,
      resolveKnockoutDrawOnResult(raw, home, away, state.competitions, seeded)
    );
  }

  return applySimulatedRoundResults(
    { ...state, currentDay: targetDay },
    targetDay,
    nextUserFix,
    resultsByFixtureId,
    () => seeded.next()
  );
}

function replaceYearSuffix(id: string, nextYear: number): string {
  return /\d{4}$/.test(id) ? id.replace(/\d{4}$/, String(nextYear)) : id;
}

function getLeaguePromotionRelegationSummary(state: GameState) {
  const comps = state.competitions ?? [];
  const leagueComps = comps
    .filter((c) => c.type === 'league')
    .sort((a, b) => (a.tier ?? getLeagueTierFromId(a.id)) - (b.tier ?? getLeagueTierFromId(b.id)));

  const serieAComp = leagueComps.find((c) => (c.tier ?? getLeagueTierFromId(c.id)) === 1);
  const serieBComp = leagueComps.find((c) => (c.tier ?? getLeagueTierFromId(c.id)) === 2);

  const tableByCompId = new Map<string, ReturnType<typeof computeStandings>>();
  for (const lg of leagueComps) {
    tableByCompId.set(lg.id, computeStandings(state.clubs, state.fixtures, lg.id, comps));
  }

  const serieATable = serieAComp ? (tableByCompId.get(serieAComp.id) ?? []) : [];
  const serieBTable = serieBComp ? (tableByCompId.get(serieBComp.id) ?? []) : [];

  const promotedIds = new Set<string>();
  const relegatedIds = new Set<string>();
  const promotedToCompId = new Map<string, string>();
  const relegatedToCompId = new Map<string, string>();
  const promotedToLabel = new Map<string, string>();
  const relegatedToLabel = new Map<string, string>();

  const pairSummaries: Array<{
    upperShort: string;
    lowerShort: string;
    promotedNames: string[];
    relegatedNames: string[];
  }> = [];

  for (let i = 0; i < leagueComps.length - 1; i++) {
    const upperComp = leagueComps[i];
    const lowerComp = leagueComps[i + 1];
    const upperTier = upperComp.tier ?? getLeagueTierFromId(upperComp.id);
    const lowerTier = lowerComp.tier ?? getLeagueTierFromId(lowerComp.id);
    if (lowerTier !== upperTier + 1) continue;

    const upperTable = tableByCompId.get(upperComp.id) ?? [];
    const lowerTable = tableByCompId.get(lowerComp.id) ?? [];
    const configuredSwap = Math.min(
      upperComp.rules?.relegatedCount ?? 4,
      lowerComp.rules?.promotedCount ?? 4
    );
    const swap = Math.min(
      configuredSwap > 0 ? configuredSwap : 4,
      Math.floor(upperTable.length / 3),
      Math.floor(lowerTable.length / 3)
    );
    if (swap <= 0) continue;

    const upperShort = upperComp.shortName ?? getLeagueShortNameForTier(upperTier as 1 | 2 | 3 | 4);
    const lowerShort = lowerComp.shortName ?? getLeagueShortNameForTier(lowerTier as 1 | 2 | 3 | 4);
    const relRows = upperTable.slice(upperTable.length - swap);
    const promRows = lowerTable.slice(0, swap);

    for (const r of relRows) {
      relegatedIds.add(r.clubId);
      relegatedToCompId.set(r.clubId, lowerComp.id);
      relegatedToLabel.set(r.clubId, lowerShort);
    }
    for (const r of promRows) {
      promotedIds.add(r.clubId);
      promotedToCompId.set(r.clubId, upperComp.id);
      promotedToLabel.set(r.clubId, upperShort);
    }

    pairSummaries.push({
      upperShort,
      lowerShort,
      promotedNames: promRows.map((r) => r.clubName),
      relegatedNames: relRows.map((r) => r.clubName),
    });
  }

  // Backward-compatible top-pair fields (Série A <-> Série B) + full pyramid maps
  const topSwap =
    serieAComp && serieBComp
      ? Math.min(4, Math.floor(serieATable.length / 4), Math.floor(serieBTable.length / 3))
      : 0;
  const topRelegatedRows = topSwap > 0 ? serieATable.slice(serieATable.length - topSwap) : [];
  const topPromotedRows = topSwap > 0 ? serieBTable.slice(0, topSwap) : [];

  return {
    leagueComps,
    tableByCompId,
    serieAComp,
    serieBComp,
    serieATable,
    serieBTable,
    swapCount: topSwap,
    promotedIds,
    relegatedIds,
    promotedToCompId,
    relegatedToCompId,
    promotedToLabel,
    relegatedToLabel,
    pairSummaries,
    relegatedClubNames: topRelegatedRows.map((r) => r.clubName),
    promotedClubNames: topPromotedRows.map((r) => r.clubName),
  };
}

export function computeSeasonAwardsSummary(state: GameState) {
  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const userRank = Math.max(1, standings.findIndex((s) => s.clubId === state.userClubId) + 1);
  const leagueClubIds = new Set(standings.map((s) => s.clubId));
  const leagueClubs =
    leagueClubIds.size > 0
      ? state.clubs.filter((c) => leagueClubIds.has(c.id))
      : state.clubs;
  const allPlayers = leagueClubs.flatMap((c) =>
    c.players.map((p) => ({ player: p, club: c }))
  );
  const topScorer = [...allPlayers].sort((a, b) => b.player.goals - a.player.goals)[0];
  const topAssist = [...allPlayers].sort((a, b) => b.player.assists - a.player.assists)[0];
  const revelation =
    [...allPlayers]
      .filter((x) => x.player.age <= 21)
      .sort((a, b) => b.player.averageRating - a.player.averageRating)[0] ?? topScorer;

  const divSummary = getLeaguePromotionRelegationSummary(state);
  const userPromoted = divSummary.promotedIds.has(state.userClubId);
  const userRelegated = divSummary.relegatedIds.has(state.userClubId);
  const promotedDestLabel = divSummary.promotedToLabel.get(state.userClubId) ?? 'Série A';
  const relegatedDestLabel = divSummary.relegatedToLabel.get(state.userClubId) ?? 'Série B';

  const leagueTier = getLeagueTierFromId(state.leagueId);
  const basePrize =
    leagueTier === 1
      ? 18_000_000
      : leagueTier === 2
        ? 7_500_000
        : leagueTier === 3
          ? 2_800_000
          : 1_200_000;
  const rankFactor = Math.max(0.25, 1.35 - (userRank - 1) * 0.06);
  const prizeMoney = Math.round(basePrize * rankFactor);

  const statusBanner =
    userRank === 1
      ? `Campeão da ${state.leagueName}!${userPromoted ? ` Acesso garantido à ${promotedDestLabel}!` : ''}`
      : userPromoted
        ? `Acesso histórico garantido para a ${promotedDestLabel} ${state.seasonYear + 1}!`
        : userRelegated
          ? `Rebaixamento confirmado para a ${relegatedDestLabel} ${state.seasonYear + 1}. Hora de reconstruir.`
          : userRank <= 4
            ? 'Classificação histórica ao G4!'
            : 'Campanha concluída com permanência assegurada.';

  return {
    topScorerName: topScorer?.player.name ?? 'Artilheiro',
    topScorerGoals: topScorer?.player.goals ?? 0,
    topAssistName: topAssist?.player.name ?? 'Garçom',
    topAssistCount: topAssist?.player.assists ?? 0,
    revelationName: revelation?.player.name ?? 'Jovem Destaque',
    revelationClub: revelation?.club.shortName ?? '',
    prizeMoney,
    userFinalRank: userRank,
    statusBanner,
    championClubName: standings[0]?.clubName,
    promotedClubNames: divSummary.promotedClubNames,
    relegatedClubNames: divSummary.relegatedClubNames,
    userPromoted,
    userRelegated,
  };
}

export function startNextSeason(state: GameState, newClubId?: string): GameState {
  // Ensure any remaining AI league/cup matches from the closing season are completed before calculating promotion/relegation
  let closingState = state;
  const unplayedRemaining = closingState.fixtures.filter((f) => !f.played);
  if (unplayedRemaining.length > 0 && unplayedRemaining.length <= 40) {
    const closeRng = createSeededRng(state.seasonYear * 9973 + state.currentDay);
    const batch = simulateBatchAiFixtures(
      unplayedRemaining,
      closingState.clubs,
      closingState.competitions,
      closeRng,
      closingState.userClubId
    );
    const impacted = applyMatchImpactOnClubs(
      closingState.clubs,
      closingState.fixtures,
      batch,
      closingState.userClubId
    );
    closingState = {
      ...closingState,
      clubs: impacted.clubs,
      fixtures: impacted.fixtures,
    };
  }

  const awards = closingState.seasonAwards ?? computeSeasonAwardsSummary(closingState);
  const divSummary = getLeaguePromotionRelegationSummary(closingState);
  const seasonSnapshot = snapshotSeasonHistoryBeforeRollover({
    state: closingState,
    promotedIds: divSummary.promotedIds,
    relegatedIds: divSummary.relegatedIds,
  });
  const nextYear = closingState.seasonYear + 1;
  const targetClubId = newClubId ?? closingState.userClubId;

  const existingLeagues = (closingState.competitions ?? []).filter((c) => c.type === 'league');
  const nextLeagueIdMap = new Map<string, string>();
  for (const lg of existingLeagues) {
    nextLeagueIdMap.set(lg.id, replaceYearSuffix(lg.id, nextYear));
  }

  const rankByClubId = new Map<string, { rank: number; tier: 1 | 2 | 3 | 4 }>();
  for (const lg of divSummary.leagueComps) {
    const lgTier = (lg.tier ?? getLeagueTierFromId(lg.id)) as 1 | 2 | 3 | 4;
    const table = divSummary.tableByCompId.get(lg.id) ?? [];
    table.forEach((row, idx) => {
      rankByClubId.set(row.clubId, { rank: idx + 1, tier: lgTier });
    });
  }

  const clubs = closingState.clubs.map((c) => {
    const isOldUser = c.id === closingState.userClubId;
    const isPromoted = divSummary.promotedIds.has(c.id);
    const isRelegated = divSummary.relegatedIds.has(c.id);

    let nextLeagueId = nextLeagueIdMap.get(c.leagueId) ?? replaceYearSuffix(c.leagueId, nextYear);
    const promTargetOldId = divSummary.promotedToCompId.get(c.id);
    const relTargetOldId = divSummary.relegatedToCompId.get(c.id);
    if (isPromoted && promTargetOldId) {
      nextLeagueId = nextLeagueIdMap.get(promTargetOldId) ?? replaceYearSuffix(promTargetOldId, nextYear);
    } else if (isRelegated && relTargetOldId) {
      nextLeagueId = nextLeagueIdMap.get(relTargetOldId) ?? replaceYearSuffix(relTargetOldId, nextYear);
    }

    const rankInfo = rankByClubId.get(c.id);
    const clubTier = rankInfo?.tier ?? getLeagueTierFromId(c.leagueId);
    const tierBasePrize =
      clubTier === 1
        ? 18_000_000
        : clubTier === 2
          ? 7_500_000
          : clubTier === 3
            ? 2_800_000
            : 1_200_000;
    const leaguePrize = isOldUser
      ? awards.prizeMoney
      : Math.round(
          tierBasePrize *
            Math.max(0.25, 1.35 - ((rankInfo?.rank ?? 10) - 1) * 0.06)
        );

    let nextReputation = c.reputation;
    let nextFanBase = c.fanBase;
    let nextWeeklyWageBudget = c.weeklyWageBudget;
    let nextSponsor = c.sponsor ? { ...c.sponsor } : undefined;
    let nextTier = c.tier;

    if (isPromoted) {
      nextReputation = Math.min(92, c.reputation + 3);
      nextFanBase = Math.min(96, c.fanBase + 4);
      nextWeeklyWageBudget = Math.round(c.weeklyWageBudget * 1.32);
      if (nextSponsor) {
        nextSponsor.monthlyIncome = Math.round(nextSponsor.monthlyIncome * 1.45);
        nextSponsor.remainingMonths = Math.max(12, nextSponsor.remainingMonths);
      }
      nextTier = nextReputation >= 78 ? 'grande' : 'medio';
    } else if (isRelegated) {
      nextReputation = Math.max(58, c.reputation - 3);
      nextFanBase = Math.max(45, c.fanBase - 4);
      nextWeeklyWageBudget = Math.round(c.weeklyWageBudget * 0.78);
      if (nextSponsor) {
        nextSponsor.monthlyIncome = Math.round(nextSponsor.monthlyIncome * 0.68);
        nextSponsor.remainingMonths = Math.max(12, nextSponsor.remainingMonths);
      }
      nextTier = nextReputation >= 71 ? 'medio' : 'pequeno';
    } else if (nextSponsor) {
      nextSponsor.remainingMonths = Math.max(12, nextSponsor.remainingMonths);
    }

    const updatedPlayers = c.players.map((p) => {
      const nextAge = p.age + 1;
      const delta = nextAge <= 23 ? 2 : nextAge >= 32 ? -1 : 0;
      const nextOvr = Math.max(58, Math.min(94, p.overall + delta));
      const nextContract = Math.max(1, p.contractYears - 1);
      return {
        ...p,
        age: nextAge,
        overall: nextOvr,
        contractYears: nextContract,
        goals: 0,
        assists: 0,
        appearances: 0,
        averageRating: 6.7,
        minutesPlayed: 0,
        xg: 0,
        xa: 0,
        shots: 0,
        keyPasses: 0,
        tackles: 0,
        interceptions: 0,
        saves: 0,
        cleanSheets: 0,
        bigMatchAppearances: 0,
        yellowCards: 0,
        redCards: 0,
        stamina: 95,
        injuredDays: 0,
        suspensionMatches: 0,
        status: 'active' as const,
      };
    });

    return {
      ...c,
      leagueId: nextLeagueId,
      reputation: nextReputation,
      fanBase: nextFanBase,
      weeklyWageBudget: nextWeeklyWageBudget,
      sponsor: nextSponsor,
      tier: nextTier,
      budget: c.budget + leaguePrize,
      players: updatedPlayers,
      startingIds: pickBestLineup(updatedPlayers, c.formation, c.customSlots),
      consecutiveWins: 0,
      consecutiveLosses: 0,
    };
  });

  // Build updated league definitions preserving custom DataPack leagues or Série A/B/C/D pyramid
  const leagueDefinitions =
    existingLeagues.length > 0
      ? existingLeagues.map((lg) => {
          const nextId = nextLeagueIdMap.get(lg.id) ?? replaceYearSuffix(lg.id, nextYear);
          const nextName = lg.name.replace(/\d{4}/g, String(nextYear));
          const members = clubs.filter((c) => c.leagueId === nextId).map((c) => c.id);
          const lgTier = (lg.tier ?? getLeagueTierFromId(lg.id)) as 1 | 2 | 3 | 4;
          return {
            id: nextId,
            name: nextName.includes(String(nextYear)) ? nextName : `${nextName} ${nextYear}`,
            shortName: lg.shortName ?? getLeagueShortNameForTier(lgTier),
            tier: lgTier,
            clubIds: members,
            prizeTable: lg.prizeTable,
          };
        })
      : undefined;

  const rebuilt = buildSimultaneousCompetitions({
    clubs,
    seasonYear: nextYear,
    leagueDefinitions: leagueDefinitions?.filter((d) => d.clubIds.length >= 2),
    includeStateCups: clubs.length >= 4,
    includeNationalCup: clubs.length >= 4,
    guaranteedCupClubId: targetClubId,
    seed: nextYear * 313 + clubs.length,
  });

  const activeClub = clubs.find((c) => c.id === targetClubId) ?? clubs[0];
  const activeLeagueComp =
    rebuilt.competitions.find((c) => c.id === activeClub.leagueId) ??
    rebuilt.competitions.find((c) => c.type === 'league');
  const nextLeagueId = activeLeagueComp?.id ?? activeClub.leagueId;
  const nextLeagueName = activeLeagueComp?.name ?? `Liga Nacional ${nextYear}`;
  const nextTotalRounds =
    activeLeagueComp?.rules.rounds ??
    Math.max(1, (activeLeagueComp?.clubIds.length ?? clubs.length) * 2 - 2);
  const nextLeagueTier = (activeLeagueComp?.tier ?? getLeagueTierFromId(nextLeagueId)) as 1 | 2 | 3 | 4;
  const leagueShort = activeLeagueComp?.shortName ?? getLeagueShortNameForTier(nextLeagueTier);
  const baseTargetRank =
    nextLeagueTier === 1
      ? activeClub.reputation >= 80
        ? 4
        : activeClub.reputation >= 74
          ? 8
          : 12
      : nextLeagueTier === 2
        ? activeClub.reputation >= 70
          ? 4
          : 6
        : nextLeagueTier === 3
          ? activeClub.reputation >= 64
            ? 4
            : 6
          : activeClub.reputation >= 59
            ? 4
            : 6;
  const recentClubMemory = seasonSnapshot.worldMemory.filter(
    (m) => m.clubId === activeClub.id && m.season === closingState.seasonYear
  );
  const targetRank =
    !newClubId && recentClubMemory.some((m) => m.kind === 'promotion')
      ? Math.min(16, baseTargetRank + 2)
      : !newClubId && recentClubMemory.some((m) => m.kind === 'title') && nextLeagueTier === 1
        ? Math.max(1, baseTargetRank - 1)
        : baseTargetRank;

  const tvOpeningAdvance =
    nextLeagueTier === 1
      ? 3_200_000
      : nextLeagueTier === 2
        ? 1_200_000
        : nextLeagueTier === 3
          ? 550_000
          : 250_000;
  const clubsWithTvAdvance = clubs.map((c) =>
    c.id === activeClub.id ? { ...c, budget: c.budget + tvOpeningAdvance } : c
  );

  const memoryOpeningNote = recentClubMemory[0]?.summary ? ` Memória recente: ${recentClubMemory[0].summary}` : '';
  const rolloverNews: NewsItem[] = [
    {
      id: `news-newseason-${nextYear}`,
      day: 1,
      category: 'clube',
      title: `Temporada ${nextYear} aberta no ${activeClub.name}!`,
      body: `Elenco reapresentado na ${leagueShort} com premiação de ${formatCurrencyShortBRL(awards.prizeMoney)} e cota inicial de TV creditadas.${memoryOpeningNote}`,
      read: false,
    },
  ];
  if (divSummary.pairSummaries.length > 0) {
    const summaryLines = divSummary.pairSummaries.map(
      (p) => `Sobem à ${p.upperShort}: ${p.promotedNames.join(', ')}. Caem à ${p.lowerShort}: ${p.relegatedNames.join(', ')}.`
    );
    rolloverNews.push({
      id: `news-promrel-${nextYear}`,
      day: 1,
      category: 'competicoes',
      title: `Acesso e Rebaixamento definidos para ${nextYear}`,
      body: summaryLines.join(' '),
      read: false,
    });
  }

  const nextCoachHistory = {
    ...seasonSnapshot.coachHistory,
    clubsManaged: Array.from(
      new Set([...seasonSnapshot.coachHistory.clubsManaged, activeClub.name])
    ),
  };

  const closingAwardsReport = computeSeasonAwardsReport(closingState);
  const nextAwardsHistory = [
    closingAwardsReport,
    ...(closingState.awardsHistory ?? []).filter((r) => r.seasonYear !== closingState.seasonYear),
  ].slice(0, 15);
  const nextIntFixtures = buildInternationalSchedule(closingState.nationalTeams ?? [], nextYear);

  const rolledState: GameState = {
    ...closingState,
    seasonYear: nextYear,
    leagueId: nextLeagueId,
    leagueName: nextLeagueName,
    totalRounds: nextTotalRounds,
    currentDay: 1,
    currentRound: 1,
    userClubId: activeClub.id,
    boardConfidence: newClubId ? 78 : Math.min(90, Math.max(62, closingState.boardConfidence + 8)),
    supporterConfidence: newClubId ? 76 : Math.min(90, Math.max(60, closingState.supporterConfidence + 6)),
    coachFired: false,
    boardAlertActive: false,
    ultimatumRemaining: null,
    promotedYouthCount: 0,
    clubs: clubsWithTvAdvance,
    fixtures: rebuilt.fixtures,
    competitions: rebuilt.competitions,
    internationalFixtures: nextIntFixtures,
    awardsHistory: nextAwardsHistory,
    clubHistory: seasonSnapshot.clubHistory,
    playerHistory: seasonSnapshot.playerHistory,
    coachHistory: nextCoachHistory,
    historicalRecords: seasonSnapshot.historicalRecords,
    worldMemory: seasonSnapshot.worldMemory,
    objectives: [
      {
        id: `obj-rank-${nextYear}`,
        title: `Terminar entre os ${targetRank} primeiros da ${leagueShort} ${nextYear}`,
        targetRankMax: targetRank,
        status: 'em_andamento',
      },
      {
        id: `obj-fin-${nextYear}`,
        title: 'Manter saldo financeiro positivo no caixa do clube',
        keepPositiveBalance: true,
        status: activeClub.budget >= 0 ? 'cumprido' : 'em_risco',
      },
    ],
    finances: [
      {
        id: `fin-tv-open-${nextYear}`,
        day: 1,
        label: `Adiantamento de Direitos de TV — ${leagueShort} ${nextYear}`,
        amount: tvOpeningAdvance,
        category: 'transmissao' as const,
      },
      {
        id: `fin-prize-${nextYear}`,
        day: 1,
        label: `Premiação final da temporada ${closingState.seasonYear}`,
        amount: awards.prizeMoney,
        category: 'premiacao' as const,
      },
    ],
    news: rolloverNews,
    pendingPress: null,
    pendingScene: null,
    seasonAwards: null,
    lastMatchId: null,
    seasonFinished: false,
    updatedAt: new Date().toISOString(),
  };

  const rolledWithBosman = settleSeasonPreContracts(rolledState);
  rolledWithBosman.worldRankings = computeWorldRankings(rolledWithBosman, closingState.worldRankings);
  return rolledWithBosman;
}

export function updateOpponentInstruction(
  state: GameState,
  instruction: GameState['opponentInstruction']
): GameState {
  return {
    ...state,
    opponentInstruction: instruction ?? null,
    updatedAt: new Date().toISOString(),
  };
}

export {
  applyMedicalRiskDecision,
  createMentoringPair,
  criticizePlayerPublicly,
  exerciseLoanBuyOption,
  holdTeamMeeting,
  praisePlayerPublicly,
  registerPlayerPromise,
  removeMentoringPair,
  setPlayerPositionRetraining,
  signBosmanPreContract,
  signLoanWithBuyOption,
};
