import type {
  Club,
  FinanceEntry,
  FormResult,
  GameState,
  MentoringPair,
  NewsItem,
  Player,
  PlayerPersonality,
  PlayerPosition,
  PlayerPromise,
  SocialPost,
  TeamMeetingTone,
  TrainingFocus,
} from './types';
import { computePlayerPersonality } from './deepSystems';
import { calculateOverall } from './playerOverall';
import { buildMediaOutlet, makeClubHandle, prependSocialPosts } from './socialNetwork';

function updatePlayerRelationship(
  player: Player,
  deltas: { coachRelation?: number; teammateChemistry?: number; ego?: number; patience?: number }
): PlayerPersonality {
  const base = computePlayerPersonality(player);
  const clampTrait = (v: number) => Math.max(10, Math.min(99, Math.round(v)));
  return {
    leadership: base.leadership,
    ambition: base.ambition,
    professionalism: base.professionalism,
    ego: clampTrait((base.ego ?? 55) + (deltas.ego ?? 0)),
    loyalty: base.loyalty,
    discipline: base.discipline,
    benchTolerance: base.benchTolerance,
    pressureResistance: base.pressureResistance,
    patience: clampTrait((base.patience ?? 60) + (deltas.patience ?? 0)),
    adaptation: base.adaptation,
    coachRelation: clampTrait((base.coachRelation ?? 68) + (deltas.coachRelation ?? 0)),
    teammateChemistry: clampTrait((base.teammateChemistry ?? 66) + (deltas.teammateChemistry ?? 0)),
    minutesExpectation: base.minutesExpectation,
    wageExpectation: base.wageExpectation,
  };
}

export const INTENSIVE_TREATMENT_COST_BRL = 35_000;
export const TEAM_MEETING_COOLDOWN_DAYS = 21;
export const MAX_MENTORING_PAIRS = 3;

export const DYNAMIC_EVENT_GLOBAL_COOLDOWN_DAYS = 7;
export const TRAINING_INJURY_COOLDOWN_DAYS = 20;
export const UNEXPECTED_BID_COOLDOWN_DAYS = 26;
export const YOUTH_STANDOUT_COOLDOWN_DAYS = 22;
export const DRESSING_ROOM_PULSE_COOLDOWN_DAYS = 16;

export type DynamicClubEventKind =
  | 'training_injury'
  | 'unexpected_bid'
  | 'youth_standout'
  | 'dressing_room_pulse';

export interface DynamicClubEventOutcome {
  triggered: boolean;
  kind: DynamicClubEventKind | null;
  state: GameState;
  newsItem?: NewsItem;
  socialPost?: SocialPost;
}

const TRAINING_FOCUS_LABEL: Record<TrainingFocus, string> = {
  fisico: 'preparação física',
  tecnico: 'fundamentos técnicos',
  tatico: 'organização tática',
  finalizacao: 'finalização',
  descanso: 'recuperação física',
  base: 'integração da base',
  defensivo: 'compactação defensiva',
  construcao: 'saída de bola',
  bolas_paradas: 'bolas paradas',
  transicao: 'transição em velocidade',
  pressao: 'marcação pressão',
  posse: 'posse de bola',
};

function sanitizeClubLifeText(text: string): string {
  return text.replace(/\s*&\s*/g, ' e ').replace(/\s{2,}/g, ' ').trim();
}

function pickClubLifeVariant(seedStr: string, variants: readonly string[]): string {
  if (variants.length === 0) return '';
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return sanitizeClubLifeText(variants[Math.abs(h >>> 0) % variants.length]);
}

function formatClubLifeBRL(amount: number): string {
  return `R$ ${Math.round(amount).toLocaleString('pt-BR')}`;
}

export const RETRAINABLE_POSITIONS_BY_BASE: Record<PlayerPosition, PlayerPosition[]> = {
  GK: [],
  CB: ['DM', 'LB', 'RB'],
  LB: ['CB', 'LW', 'DM', 'RB'],
  RB: ['CB', 'RW', 'DM', 'LB'],
  DM: ['CB', 'CM', 'AM'],
  CM: ['DM', 'AM', 'LW', 'RW'],
  AM: ['CM', 'LW', 'RW', 'ST'],
  LW: ['RW', 'AM', 'ST', 'LB'],
  RW: ['LW', 'AM', 'ST', 'RB'],
  ST: ['LW', 'RW', 'AM'],
};

function deterministicRoll(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 10000) / 10000;
}

export interface DressingRoomLeader {
  playerId: string;
  name: string;
  position: PlayerPosition;
  age: number;
  leadership: number;
  morale: number;
  tier: 'capitão' | 'lider' | 'influente';
}

export interface DressingRoomSnapshot {
  leaders: DressingRoomLeader[];
  averageMorale: number;
  moodLabel: string;
  moodTone: 'alta' | 'estavel' | 'tensao';
  cohesionImpact: number;
  canHoldMeeting: boolean;
  daysUntilNextMeeting: number;
}

/**
 * Computes locker room hierarchy (Captain + top influential veterans) and overall dressing room mood.
 */
export function computeDressingRoomSnapshot(
  club: Club,
  currentDay: number,
  lastTeamMeetingDay?: number | null
): DressingRoomSnapshot {
  const scored = club.players
    .map((p) => {
      const ldr = p.personality?.leadership ?? p.attributes.ldr ?? 65;
      const score =
        ldr * 1.3 +
        p.overall * 0.65 +
        Math.min(14, Math.max(0, p.age - 22) * 1.4) +
        (club.captainId === p.id ? 25 : 0);
      return { player: p, ldr, score };
    })
    .sort((a, b) => b.score - a.score || a.player.id.localeCompare(b.player.id));

  const leaders: DressingRoomLeader[] = scored.slice(0, 4).map((item, idx) => ({
    playerId: item.player.id,
    name: item.player.shortName,
    position: item.player.position,
    age: item.player.age,
    leadership: Math.round(item.ldr),
    morale: Math.round(item.player.morale),
    tier:
      club.captainId === item.player.id || idx === 0
        ? 'capitão'
        : idx <= 2
          ? 'lider'
          : 'influente',
  }));

  const avgMorale = Math.round(
    club.players.reduce((acc, p) => acc + p.morale, 0) / Math.max(1, club.players.length)
  );
  const leaderMorale = Math.round(
    leaders.reduce((acc, l) => acc + l.morale, 0) / Math.max(1, leaders.length)
  );
  const effectiveMood = Math.round(avgMorale * 0.65 + leaderMorale * 0.35);

  let moodLabel = 'Vestiário equilibrado';
  let moodTone: 'alta' | 'estavel' | 'tensao' = 'estavel';
  let cohesionImpact = 0;

  if (effectiveMood >= 76) {
    moodLabel = 'Grupo fechado e confiante';
    moodTone = 'alta';
    cohesionImpact = 3;
  } else if (effectiveMood < 58) {
    moodLabel = 'Clima tenso no vestiário';
    moodTone = 'tensao';
    cohesionImpact = -3;
  }

  const daysSince =
    typeof lastTeamMeetingDay === 'number' ? Math.max(0, currentDay - lastTeamMeetingDay) : 999;
  const daysUntilNextMeeting = Math.max(0, TEAM_MEETING_COOLDOWN_DAYS - daysSince);

  return {
    leaders,
    averageMorale: effectiveMood,
    moodLabel,
    moodTone,
    cohesionImpact,
    canHoldMeeting: daysUntilNextMeeting === 0,
    daysUntilNextMeeting,
  };
}

/**
 * Sets or clears a secondary position retraining plan for a player.
 */
export function setPlayerPositionRetraining(
  state: GameState,
  playerId: string,
  targetPosition: PlayerPosition | null
): { state: GameState; message: string; error?: string } {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state, message: '', error: 'Clube não encontrado.' };
  const player = club.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Jogador não encontrado.' };

  if (targetPosition === null) {
    const nextState: GameState = {
      ...state,
      clubs: state.clubs.map((c) =>
        c.id === club.id
          ? {
              ...c,
              players: c.players.map((p) =>
                p.id === playerId ? { ...p, positionRetraining: null } : p
              ),
            }
          : c
      ),
    };
    return { state: nextState, message: `Retreinamento cancelado para ${player.shortName}.` };
  }

  if (player.position === targetPosition || player.secondaryPositions.includes(targetPosition)) {
    return { state, message: '', error: `${player.shortName} já domina a posição ${targetPosition}.` };
  }

  const allowed = RETRAINABLE_POSITIONS_BY_BASE[player.position] ?? [];
  if (!allowed.includes(targetPosition)) {
    return {
      state,
      message: '',
      error: `Posição ${targetPosition} incompatível com a base de ${player.position}.`,
    };
  }

  const keepProgress =
    player.positionRetraining?.targetPosition === targetPosition
      ? player.positionRetraining.progress
      : 0;
  const personality = computePlayerPersonality(player);
  const adaptationVal = personality.adaptation ?? 62;
  const moraleShift = adaptationVal < 55 ? -3 : adaptationVal >= 75 ? 1 : -1;
  const nextPersonality = updatePlayerRelationship(player, {
    coachRelation: adaptationVal < 55 ? -2 : 1,
  });

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === playerId
                ? {
                    ...p,
                    positionRetraining: { targetPosition, progress: keepProgress },
                    morale: Math.max(15, Math.min(100, p.morale + moraleShift)),
                    personality: nextPersonality,
                  }
                : p
            ),
          }
        : c
    ),
  };

  return {
    state: nextState,
    message:
      adaptationVal < 55
        ? `${player.shortName} sentiu estranhamento inicial ao treinar como ${targetPosition} (Moral ${moraleShift}).`
        : `${player.shortName} iniciou adaptação para jogar como ${targetPosition}.`,
  };
}

/**
 * Pairs a veteran mentor (age >= 26, overall >= 70) with a young prospect (age <= 22).
 */
export function createMentoringPair(
  state: GameState,
  mentorId: string,
  menteeId: string
): { state: GameState; message: string; error?: string } {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state, message: '', error: 'Clube não encontrado.' };
  if (mentorId === menteeId) return { state, message: '', error: 'Selecione atletas diferentes.' };

  const currentPairs = club.mentoringPairs ?? [];
  if (currentPairs.length >= MAX_MENTORING_PAIRS) {
    return {
      state,
      message: '',
      error: `Limite de ${MAX_MENTORING_PAIRS} duplas de mentoria simultâneas atingido.`,
    };
  }

  const mentor = club.players.find((p) => p.id === mentorId);
  const mentee = club.players.find((p) => p.id === menteeId);
  if (!mentor || !mentee) return { state, message: '', error: 'Atleta inválido.' };
  if (mentor.age < 26) {
    return { state, message: '', error: 'O mentor precisa ter pelo menos 26 anos.' };
  }
  if (mentee.age > 23) {
    return { state, message: '', error: 'O mentorado precisa ter até 23 anos.' };
  }
  if (currentPairs.some((mp) => mp.mentorId === mentorId || mp.menteeId === menteeId)) {
    return { state, message: '', error: 'Um dos atletas já participa de outra mentoria ativa.' };
  }

  const newPair: MentoringPair = {
    id: `mnt-${mentorId}-${menteeId}-${state.currentDay}`,
    mentorId,
    menteeId,
    startedDay: state.currentDay,
    progress: 0,
  };

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            mentoringPairs: [...currentPairs, newPair],
          }
        : c
    ),
  };

  return {
    state: nextState,
    message: `${mentor.shortName} passou a apadrinhar ${mentee.shortName} no CT.`,
  };
}

export function removeMentoringPair(state: GameState, pairId: string): GameState {
  return {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId
        ? {
            ...c,
            mentoringPairs: (c.mentoringPairs ?? []).filter((mp) => mp.id !== pairId),
          }
        : c
    ),
  };
}

/**
 * Applies a realistic Medical Department risk decision on an injured user player:
 * - 'poupar': safe standard recovery
 * - 'intensivo': pays R$ 35k to cut remaining injury days by ~35% (min -1 day)
 * - 'sacrificio': injection clears player for the next match (stamina cap 82%, risk of aggravation post-match)
 */
export function applyMedicalRiskDecision(
  state: GameState,
  playerId: string,
  mode: 'poupar' | 'intensivo' | 'sacrificio'
): { state: GameState; message: string; error?: string } {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state, message: '', error: 'Clube não encontrado.' };
  const player = club.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Atleta não encontrado.' };

  if (player.injuredDays <= 0 && !player.playingOnInjection) {
    return { state, message: '', error: `${player.shortName} já está liberado pelo DM.` };
  }

  if (mode === 'poupar') {
    const nextState: GameState = {
      ...state,
      clubs: state.clubs.map((c) =>
        c.id === club.id
          ? {
              ...c,
              players: c.players.map((p) =>
                p.id === playerId ? { ...p, medicalRiskMode: 'poupar', playingOnInjection: false } : p
              ),
            }
          : c
      ),
    };
    return { state: nextState, message: `${player.shortName} seguirá em recuperação conservadora no DM.` };
  }

  if (mode === 'intensivo') {
    if (player.medicalRiskMode === 'intensivo') {
      return { state, message: '', error: `${player.shortName} já está em tratamento intensivo.` };
    }
    if (club.budget < INTENSIVE_TREATMENT_COST_BRL) {
      return { state, message: '', error: 'Caixa insuficiente para tratamento intensivo (R$ 35 mil).' };
    }
    const reducedDays = Math.max(1, player.injuredDays - Math.max(1, Math.round(player.injuredDays * 0.35)));
    const newBudget = club.budget - INTENSIVE_TREATMENT_COST_BRL;
    const finEntry: FinanceEntry = {
      id: `fin-dm-${player.id}-${state.currentDay}`,
      day: state.currentDay,
      label: `DM Intensivo · ${player.shortName}`,
      amount: -INTENSIVE_TREATMENT_COST_BRL,
      clubId: club.id,
      balanceAfter: newBudget,
      category: 'operacional',
    };
    const nextState: GameState = {
      ...state,
      clubs: state.clubs.map((c) =>
        c.id === club.id
          ? {
              ...c,
              budget: newBudget,
              players: c.players.map((p) =>
                p.id === playerId
                  ? { ...p, injuredDays: reducedDays, medicalRiskMode: 'intensivo' }
                  : p
              ),
            }
          : c
      ),
      finances: [finEntry, ...state.finances].slice(0, 80),
    };
    return {
      state: nextState,
      message: `Tratamento intensivo reduz recuperação de ${player.shortName} para ${reducedDays} dia(s).`,
    };
  }

  // 'sacrificio' (playing on injection) — allowed only for mild/moderate injuries <= 8 days
  if (player.injuredDays > 8) {
    return {
      state,
      message: '',
      error: `Lesão grave (${player.injuredDays}d): o DM veta infiltração para ${player.shortName}.`,
    };
  }

  const newsItem: NewsItem = {
    id: `news-sacrificio-${player.id}-${state.currentDay}`,
    day: state.currentDay,
    category: 'lesoes',
    title: `${player.shortName} vai para o sacrifício no ${club.shortName}`,
    body: `Comissão técnica autorizou infiltração médica para ${player.shortName} atuar mesmo fora do ideal físico. Há risco real de agravamento após a partida.`,
    read: false,
  };

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === playerId
                ? {
                    ...p,
                    injuredDays: 0,
                    status: 'active',
                    stamina: Math.min(p.stamina, 82),
                    medicalRiskMode: 'sacrificio',
                    playingOnInjection: true,
                  }
                : p
            ),
          }
        : c
    ),
    news: [newsItem, ...state.news].slice(0, 60),
  };

  return {
    state: nextState,
    message: `${player.shortName} liberado no sacrifício (fôlego limitado a 82% · risco de agravar no pós-jogo).`,
  };
}

/**
 * Post-match resolution for any player who played on injection ('sacrificio').
 * Deterministically evaluates whether the gamble paid off or aggravated the injury.
 */
export function resolvePostMatchInjectionRisks(
  state: GameState,
  fixtureId: string,
  playedIds: readonly string[]
): GameState {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return state;
  const playedSet = new Set(playedIds);
  const risked = club.players.filter((p) => p.playingOnInjection && playedSet.has(p.id));
  if (risked.length === 0) return state;

  const extraNews: NewsItem[] = [];
  const nextPlayers = club.players.map((p) => {
    if (!p.playingOnInjection || !playedSet.has(p.id)) return p;
    const roll = deterministicRoll(`inj-risk-${fixtureId}-${p.id}-${state.currentDay}`);
    if (roll < 0.38) {
      const aggravatedDays = 10 + Math.floor(roll * 20);
      extraNews.push({
        id: `news-aggravated-${p.id}-${state.currentDay}`,
        day: state.currentDay,
        category: 'lesoes',
        title: `Sacrifício cobra o preço: ${p.shortName} agrava lesão`,
        body: `Após atuar no limite com infiltração, ${p.shortName} sentiu novamente e ficará fora por ${aggravatedDays} dias.`,
        read: false,
      });
      return {
        ...p,
        injuredDays: aggravatedDays,
        injurySeverity: 'media' as const,
        injuryType: 'Agravamento muscular pós-infiltração',
        status: 'injured' as const,
        playingOnInjection: false,
        medicalRiskMode: 'poupar' as const,
      };
    }
    extraNews.push({
      id: `news-survived-${p.id}-${state.currentDay}`,
      day: state.currentDay,
      category: 'lesoes',
      title: `${p.shortName} suporta o sacrifício sem agravar`,
      body: `O DM confirmou que ${p.shortName} respondeu bem após atuar com infiltração e evita nova parada longa.`,
      read: false,
    });
    return {
      ...p,
      playingOnInjection: false,
      medicalRiskMode: null,
      morale: Math.min(100, p.morale + 3),
    };
  });

  return {
    ...state,
    clubs: state.clubs.map((c) => (c.id === club.id ? { ...c, players: nextPlayers } : c)),
    news: [...extraNews, ...state.news].slice(0, 60),
  };
}

/**
 * Registers a formal tracked promise with a player (titularidade, minutos, renovacao).
 */
export function registerPlayerPromise(
  state: GameState,
  playerId: string,
  kind: PlayerPromise['kind']
): { state: GameState; message: string; error?: string } {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state, message: '', error: 'Clube não encontrado.' };
  const player = club.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Jogador não encontrado.' };

  const active = state.activePromises ?? [];
  if (active.some((pr) => pr.playerId === playerId && pr.status === 'ativa')) {
    return { state, message: '', error: `${player.shortName} já possui uma promessa ativa em avaliação.` };
  }

  const label =
    kind === 'titularidade'
      ? 'Garantir 3 jogos como titular'
      : kind === 'minutos'
        ? 'Dar sequência em 3 partidas'
        : 'Renovar contrato em até 30 dias';

  const newPromise: PlayerPromise = {
    id: `prm-${playerId}-${state.currentDay}`,
    playerId,
    playerName: player.shortName,
    kind,
    label,
    targetMatches: kind === 'renovacao' ? 1 : 3,
    matchesFulfilled: 0,
    createdDay: state.currentDay,
    deadlineDay: state.currentDay + 30,
    status: 'ativa',
  };

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === playerId ? { ...p, morale: Math.min(100, p.morale + 7) } : p
            ),
          }
        : c
    ),
    activePromises: [newPromise, ...active].slice(0, 12),
  };

  return {
    state: nextState,
    message: `Promessa registrada com ${player.shortName}: "${label}".`,
  };
}

/**
 * Holds a Dressing Room Team Meeting (cooldown 21 days) with deterministic morale & cohesion impact.
 */
export function holdTeamMeeting(
  state: GameState,
  tone: TeamMeetingTone
): { state: GameState; message: string; moraleDelta: number; cohesionDelta: number; error?: string } {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state, message: '', moraleDelta: 0, cohesionDelta: 0, error: 'Clube não encontrado.' };

  const snap = computeDressingRoomSnapshot(club, state.currentDay, state.lastTeamMeetingDay);
  if (!snap.canHoldMeeting) {
    return {
      state,
      message: '',
      moraleDelta: 0,
      cohesionDelta: 0,
      error: `Nova reunião disponível em ${snap.daysUntilNextMeeting} dia(s).`,
    };
  }

  const avgPatience =
    club.players.reduce((acc, p) => acc + (computePlayerPersonality(p).patience ?? 60), 0) /
    Math.max(1, club.players.length);
  const avgRelation =
    club.players.reduce((acc, p) => acc + (computePlayerPersonality(p).coachRelation ?? 68), 0) /
    Math.max(1, club.players.length);

  let moraleDelta = 4;
  let cohesionDelta = 2;
  let headline = '';

  if (tone === 'cobrar') {
    if (snap.averageMorale < 45 || avgRelation < 52) {
      moraleDelta = -2;
      cohesionDelta = 1;
      headline = 'Tom duro gera incômodo em parte do elenco, mas cobra foco imediato.';
    } else {
      moraleDelta = 5;
      cohesionDelta = 3;
      headline = 'Cobrança firme no vestiário recebe respaldo dos líderes e eleva a concentração.';
    }
  } else if (tone === 'apoiar') {
    moraleDelta = avgPatience >= 62 ? 8 : 6;
    cohesionDelta = 2;
    headline = 'Discurso de confiança alivia a pressão e recupera a moral do elenco.';
  } else {
    moraleDelta = avgRelation >= 60 ? 7 : 5;
    cohesionDelta = 4;
    headline = 'Pacto de vestiário fecha o grupo para a sequência decisiva da temporada.';
  }

  const newsItem: NewsItem = {
    id: `news-meeting-${state.currentDay}`,
    day: state.currentDay,
    category: 'clube',
    title: `Reunião de vestiário no ${club.shortName}`,
    body: headline,
    read: false,
  };

  const nextState: GameState = {
    ...state,
    lastTeamMeetingDay: state.currentDay,
    clubs: state.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            cohesion: Math.max(20, Math.min(100, (c.cohesion ?? 68) + cohesionDelta)),
            players: c.players.map((p) => ({
              ...p,
              morale: Math.max(15, Math.min(100, p.morale + moraleDelta)),
              personality: updatePlayerRelationship(p, {
                coachRelation: tone === 'cobrar' && moraleDelta < 0 ? -2 : 2,
                teammateChemistry: tone === 'unir_decisao' ? 3 : 1,
              }),
            })),
          }
        : c
    ),
    news: [newsItem, ...state.news].slice(0, 60),
  };

  return {
    state: nextState,
    message: `${headline} (Moral ${moraleDelta >= 0 ? `+${moraleDelta}` : moraleDelta} · Entrosamento +${cohesionDelta})`,
    moraleDelta,
    cohesionDelta,
  };
}

/**
 * Daily deterministic tick called from advanceDay():
 * 1. Advances positionRetraining progress -> unlocks secondaryPosition at 100%
 * 2. Advances mentoringPairs progress -> boosts mentee composure/attributes/morale
 * 3. Evaluates expired activePromises -> fulfills or breaks with morale & news impact
 */
export function processDailyClubLife(state: GameState): GameState {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return state;

  const extraNews: NewsItem[] = [];
  const ctLevel = club.facilities?.ctLevel ?? 2;
  const baseRetrainStep = 3.2 + ctLevel * 0.6;

  // 1. Position retraining + mentoring maps
  const activePairs = club.mentoringPairs ?? [];
  const menteeIds = new Set(activePairs.map((mp) => mp.menteeId));
  const playerById = new Map(club.players.map((p) => [p.id, p]));

  const nextPairs: MentoringPair[] = [];
  const completedMentees = new Set<string>();
  for (const mp of activePairs) {
    const mentor = playerById.get(mp.mentorId);
    const mentee = playerById.get(mp.menteeId);
    if (!mentor || !mentee) continue;
    const nextProg = Math.min(100, mp.progress + 3.5);
    if (nextProg >= 100) {
      completedMentees.add(mentee.id);
      extraNews.push({
        id: `news-mentor-done-${mentee.id}-${state.currentDay}`,
        day: state.currentDay,
        category: 'clube',
        title: `Mentoria concluída: ${mentee.shortName} evolui com ${mentor.shortName}`,
        body: `O apadrinhamento de ${mentor.shortName} rendeu frutos no CT: ${mentee.shortName} ganhou maturidade tática e evolução técnica.`,
        read: false,
      });
    } else {
      nextPairs.push({ ...mp, progress: Number(nextProg.toFixed(1)) });
    }
  }

  let nextPlayers = club.players.map((p) => {
    let updated = p;

    // Position retraining progress
    if (updated.positionRetraining) {
      const ageFactor = updated.age <= 23 ? 1.25 : updated.age <= 28 ? 1.0 : 0.72;
      const nextProg = Math.min(100, updated.positionRetraining.progress + baseRetrainStep * ageFactor);
      if (nextProg >= 100) {
        const learnedPos = updated.positionRetraining.targetPosition;
        const nextSec = updated.secondaryPositions.includes(learnedPos)
          ? updated.secondaryPositions
          : [...updated.secondaryPositions, learnedPos];
        extraNews.push({
          id: `news-retrain-${updated.id}-${learnedPos}-${state.currentDay}`,
          day: state.currentDay,
          category: 'clube',
          title: `${updated.shortName} domina nova posição (${learnedPos})`,
          body: `Após semanas de trabalho específico no CT, ${updated.shortName} passou a atuar naturalmente como ${learnedPos}.`,
          read: false,
        });
        updated = {
          ...updated,
          secondaryPositions: nextSec,
          positionRetraining: null,
          morale: Math.min(100, updated.morale + 3),
        };
      } else {
        updated = {
          ...updated,
          positionRetraining: {
            ...updated.positionRetraining,
            progress: Number(nextProg.toFixed(1)),
          },
        };
      }
    }

    // Mentoring completion reward
    if (completedMentees.has(updated.id)) {
      const mentoredAttributes = {
        ...updated.attributes,
        dec: Math.min(99, updated.attributes.dec + 2),
        ldr: Math.min(99, updated.attributes.ldr + 2),
        vis: Math.min(99, updated.attributes.vis + 1),
      };
      const nextOvr = Math.min(
        updated.potential,
        calculateOverall(updated.position, mentoredAttributes)
      );
      updated = {
        ...updated,
        overall: nextOvr,
        morale: Math.min(100, updated.morale + 6),
        attributes: mentoredAttributes,
      };
    } else if (menteeIds.has(updated.id) && state.currentDay % 10 === 0) {
      updated = {
        ...updated,
        morale: Math.min(100, updated.morale + 1),
      };
    }

    return updated;
  });

  // 2. Evaluate active promises deadlines & contract renewals
  const brokenPlayerIds = new Set<string>();
  const fulfilledPlayerIds = new Set<string>();
  const nextPromises: PlayerPromise[] = (state.activePromises ?? []).map((pr) => {
    if (pr.status !== 'ativa') return pr;
    const p = nextPlayers.find((pl) => pl.id === pr.playerId);
    if (!p) return { ...pr, status: 'cumprida' as const };

    if (pr.kind === 'renovacao' && p.contractYears >= 2) {
      fulfilledPlayerIds.add(p.id);
      extraNews.push({
        id: `news-prm-ok-${pr.id}`,
        day: state.currentDay,
        category: 'clube',
        title: `Promessa cumprida com ${p.shortName}`,
        body: `A renovação contratual acordada com ${p.shortName} fortaleceu a confiança do elenco na gestão.`,
        read: false,
      });
      return { ...pr, matchesFulfilled: 1, status: 'cumprida' as const };
    }

    if (pr.matchesFulfilled >= pr.targetMatches) {
      fulfilledPlayerIds.add(p.id);
      extraNews.push({
        id: `news-prm-ok-${pr.id}`,
        day: state.currentDay,
        category: 'clube',
        title: `Promessa cumprida: ${p.shortName} celebra sequência`,
        body: `${p.shortName} ganhou os jogos prometidos e elogiou a palavra do treinador no vestiário.`,
        read: false,
      });
      return { ...pr, status: 'cumprida' as const };
    }

    if (state.currentDay >= pr.deadlineDay) {
      brokenPlayerIds.add(p.id);
      extraNews.push({
        id: `news-prm-fail-${pr.id}`,
        day: state.currentDay,
        category: 'clube',
        title: `Promessa quebrada: ${p.shortName} se irrita no vestiário`,
        body: `O prazo da promessa ("${pr.label}") venceu sem cumprimento e derrubou o astral de ${p.shortName}.`,
        read: false,
      });
      return { ...pr, status: 'quebrada' as const };
    }

    return pr;
  });

  if (brokenPlayerIds.size > 0 || fulfilledPlayerIds.size > 0) {
    nextPlayers = nextPlayers.map((p) => {
      if (brokenPlayerIds.has(p.id)) {
        return {
          ...p,
          morale: Math.max(15, p.morale - 14),
          personality: updatePlayerRelationship(p, { coachRelation: -10, patience: -6 }),
        };
      }
      if (fulfilledPlayerIds.has(p.id)) {
        return {
          ...p,
          morale: Math.min(100, p.morale + 8),
          personality: updatePlayerRelationship(p, { coachRelation: 6, patience: 3 }),
        };
      }
      return p;
    });
  }

  const baseState: GameState = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            players: nextPlayers,
            mentoringPairs: nextPairs,
          }
        : c
    ),
    activePromises: nextPromises,
    news: extraNews.length > 0 ? [...extraNews, ...state.news].slice(0, 60) : state.news,
  };

  // Avoid stacking a dynamic club life event on the exact same day a retraining/mentoring/promise news fired
  if (extraNews.length > 0) {
    return baseState;
  }

  return evaluateDailyDynamicClubEvent(baseState).state;
}

function daysSinceNewsPrefix(news: readonly NewsItem[], currentDay: number, prefixes: readonly string[]): number {
  let latestDay = -9999;
  for (const item of news) {
    if (prefixes.some((prefix) => item.id.startsWith(prefix))) {
      if (item.day > latestDay) latestDay = item.day;
    }
  }
  if (latestDay < 0) return 9999;
  return Math.max(0, currentDay - latestDay);
}

function extractUserRecentForm(state: GameState, clubId: string, limit = 5): {
  results: FormResult[];
  playedCount: number;
  latestFixture: GameState['fixtures'][number] | null;
} {
  const played = [...(state.fixtures ?? [])]
    .filter((f) => f.played && (f.homeClubId === clubId || f.awayClubId === clubId))
    .sort((a, b) => a.day - b.day || a.round - b.round);
  const results = played.slice(-limit).map((f): FormResult => {
    const isHome = f.homeClubId === clubId;
    const ug = isHome ? (f.homeGoals ?? 0) : (f.awayGoals ?? 0);
    const og = isHome ? (f.awayGoals ?? 0) : (f.homeGoals ?? 0);
    if (ug > og) return 'V';
    if (ug < og) return 'D';
    if (f.decidedByPenalties && f.penaltyHome != null && f.penaltyAway != null) {
      const up = isHome ? f.penaltyHome : f.penaltyAway;
      const op = isHome ? f.penaltyAway : f.penaltyHome;
      if (up > op) return 'V';
      if (up < op) return 'D';
    }
    return 'E';
  });
  return {
    results,
    playedCount: played.length,
    latestFixture: played.length > 0 ? played[played.length - 1] : null,
  };
}

function boostYouthTrainingAttribute(player: Player): Player['attributes'] {
  const attrs = { ...player.attributes };
  if (player.position === 'GK') {
    attrs.gk = Math.min(99, attrs.gk + 1);
    attrs.dec = Math.min(99, attrs.dec + 1);
  } else if (player.position === 'CB' || player.position === 'DM') {
    attrs.def = Math.min(99, attrs.def + 1);
    attrs.phy = Math.min(99, attrs.phy + 1);
  } else if (player.position === 'LB' || player.position === 'RB') {
    attrs.pac = Math.min(99, attrs.pac + 1);
    attrs.phy = Math.min(99, attrs.phy + 1);
  } else if (player.position === 'CM' || player.position === 'AM') {
    attrs.pas = Math.min(99, attrs.pas + 1);
    attrs.vis = Math.min(99, attrs.vis + 1);
  } else {
    attrs.sho = Math.min(99, attrs.sho + 1);
    attrs.dri = Math.min(99, attrs.dri + 1);
  }
  return attrs;
}

function buildClubLifeSocialPost(params: {
  id: string;
  day: number;
  club: Club;
  authorMode: 'clube' | 'midia';
  text: string;
  sentiment: SocialPost['sentiment'];
  tag: string;
  player?: Player;
  contextLine?: string;
}): SocialPost {
  const seed = Math.round(deterministicRoll(`${params.id}-${params.club.id}`) * 10000);
  const baseLikes = Math.max(45, Math.round(params.club.fanBase * 16 + params.club.reputation * 10));
  const likes = baseLikes + (seed % Math.max(30, Math.round(baseLikes * 0.25)));
  const replies = Math.max(8, Math.round(likes * 0.09) + (seed % 25));
  if (params.authorMode === 'clube') {
    return {
      id: params.id,
      day: params.day,
      authorName: params.club.name,
      handle: makeClubHandle(params.club.shortName),
      authorType: 'clube',
      verified: true,
      authorClubId: params.club.id,
      authorSeed: params.club.id,
      relatedPlayerIds: params.player ? [params.player.id] : undefined,
      text: sanitizeClubLifeText(params.text),
      likes,
      replies,
      sentiment: params.sentiment,
      tag: params.tag,
      contextLine: params.contextLine ? sanitizeClubLifeText(params.contextLine) : undefined,
    };
  }
  const media = buildMediaOutlet(params.club, seed);
  return {
    id: params.id,
    day: params.day,
    authorName: media.name,
    handle: media.handle,
    authorType: 'midia',
    verified: true,
    authorSeed: media.seed,
    relatedPlayerIds: params.player ? [params.player.id] : undefined,
    text: sanitizeClubLifeText(params.text),
    likes,
    replies,
    sentiment: params.sentiment,
    tag: params.tag,
    contextLine: params.contextLine ? sanitizeClubLifeText(params.contextLine) : undefined,
  };
}

/**
 * Avalia de forma 100% determinística e cadenciada (com cooldowns global e por categoria)
 * eventos dinâmicos da vida diária do clube:
 * 1. Lesão muscular em treino correlacionada a cansaço/intensidade
 * 2. Clima de vestiário reagindo à sequência real de resultados
 * 3. Sondagem/proposta inesperada por destaque em boa fase
 * 4. Garoto da base impressionando nos treinos
 */
export function evaluateDailyDynamicClubEvent(state: GameState): DynamicClubEventOutcome {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club || state.currentDay < 4) {
    return { triggered: false, kind: null, state };
  }

  const existingNews = state.news ?? [];
  // Idempotente no mesmo dia
  if (existingNews.some((item) => item.day === state.currentDay && item.id.startsWith('news-clublife-'))) {
    return { triggered: false, kind: null, state };
  }

  // Cooldown global entre eventos dinâmicos (evita spam diário)
  const daysSinceAnyDynamic = daysSinceNewsPrefix(existingNews, state.currentDay, ['news-clublife-']);
  if (daysSinceAnyDynamic < DYNAMIC_EVENT_GLOBAL_COOLDOWN_DAYS) {
    return { triggered: false, kind: null, state };
  }

  const seedPrefix = `${state.saveId}|${state.seasonYear}|${club.id}|d${state.currentDay}`;
  const intensity = state.trainingIntensity ?? 'media';
  const focus = state.trainingFocus ?? 'tecnico';
  const focusLabel = TRAINING_FOCUS_LABEL[focus] ?? 'treino diário';
  const dmLevel = club.facilities?.medicalLevel ?? 2;
  const baseLevel = club.facilities?.youthLevel ?? 2;

  // --------------------------------------------------------------------------
  // 1. Lesão muscular em treino correlacionada a cansaço e intensidade
  // --------------------------------------------------------------------------
  const daysSinceClubLifeInj = daysSinceNewsPrefix(existingNews, state.currentDay, ['news-clublife-inj-']);
  const daysSinceAnyUserInj = daysSinceNewsPrefix(existingNews, state.currentDay, [
    'news-clublife-inj-',
    'news-inj-',
    'news-match-inj-',
  ]);
  if (
    focus !== 'descanso' &&
    daysSinceClubLifeInj >= TRAINING_INJURY_COOLDOWN_DAYS &&
    daysSinceAnyUserInj >= 6
  ) {
    const staminaCutoff = intensity === 'alta' ? 82 : intensity === 'media' ? 74 : 62;
    const fatiguedCandidates = club.players
      .filter((p) => {
        if (p.loanedOut || p.injuredDays > 0 || p.status !== 'active') return false;
        const ageBonus = p.age >= 32 ? 4 : 0;
        return p.stamina <= staminaCutoff + ageBonus;
      })
      .map((p) => {
        const fatigueRisk = Math.max(0, 90 - p.stamina);
        const ageRisk = p.age >= 32 ? 12 : p.age >= 29 ? 5 : 0;
        const resRisk = Math.max(0, 72 - (p.attributes.phy ?? 70)) * 0.4;
        return { player: p, riskScore: fatigueRisk + ageRisk + resRisk };
      })
      .sort((a, b) => b.riskScore - a.riskScore || a.player.id.localeCompare(b.player.id));

    if (fatiguedCandidates.length > 0) {
      const topRisk = fatiguedCandidates[0];
      // Evento raro e auditável: carga leve permanece baixa, carga média é
      // moderada e só a combinação de alta intensidade + fadiga eleva o risco.
      const intensityBonus = intensity === 'alta' ? 0.045 : intensity === 'media' ? 0.012 : -0.012;
      const focusBonus = focus === 'fisico' || focus === 'pressao' ? 0.018 : 0;
      const dmReduction = (dmLevel - 2) * 0.012;
      const chance = Math.max(
        0.012,
        Math.min(0.16, 0.025 + (topRisk.riskScore / 100) * 0.08 + intensityBonus + focusBonus - dmReduction)
      );
      const roll = deterministicRoll(`${seedPrefix}|training_injury`);
      if (roll < chance) {
        const target = topRisk.player;
        const injuryLabel = pickClubLifeVariant(`${seedPrefix}|inj-label|${target.id}`, [
          'fadiga muscular na coxa',
          'estiramento leve na panturrilha',
          'sobrecarga no músculo adutor',
          'desconforto muscular no posterior da coxa',
        ]);
        const rawDays =
          (intensity === 'alta' ? 5 : 3) +
          (target.stamina <= 64 ? 2 : 0) +
          Math.floor(deterministicRoll(`${seedPrefix}|inj-days|${target.id}`) * 3) -
          (dmLevel >= 4 ? 1 : 0);
        const injuredDays = Math.max(3, Math.min(8, rawDays));
        const intensityWord =
          intensity === 'alta'
            ? 'carga alta nos treinos'
            : intensity === 'media'
              ? 'ritmo acumulado de jogos e treinos'
              : 'desgaste físico elevado';

        const newsItem: NewsItem = {
          id: `news-clublife-inj-${target.id}-${state.currentDay}`,
          day: state.currentDay,
          category: 'lesoes',
          title: sanitizeClubLifeText(
            pickClubLifeVariant(`${seedPrefix}|inj-title`, [
              `Desgaste cobra preço: ${target.shortName} sente ${injuryLabel} no treino`,
              `Baixa no CT do ${club.shortName}: ${target.shortName} sofre ${injuryLabel}`,
            ])
          ),
          body: sanitizeClubLifeText(
            `Com fôlego em ${Math.round(target.stamina)}% sob ${intensityWord} (foco em ${focusLabel}), ${target.name} deixou a atividade mais cedo. Departamento médico estima ${injuredDays} dias de recuperação.`
          ),
          read: false,
        };

        const socialPost = buildClubLifeSocialPost({
          id: `soc-clublife-inj-${target.id}-${state.currentDay}`,
          day: state.currentDay,
          club,
          authorMode: 'midia',
          text: `Alerta no CT do ${club.shortName}: ${target.shortName} sentiu ${injuryLabel} durante treino de ${focusLabel} e deve ficar ${injuredDays} dias fora.`,
          sentiment: 'critico',
          tag: 'DM',
          player: target,
          contextLine: `Fôlego ${Math.round(target.stamina)}% · previsão ${injuredDays} dias`,
        });

        const nextState: GameState = {
          ...state,
          clubs: state.clubs.map((c) =>
            c.id === club.id
              ? {
                  ...c,
                  players: c.players.map((p) =>
                    p.id === target.id
                      ? {
                          ...p,
                          injuredDays,
                          injurySeverity: injuredDays >= 6 ? ('media' as const) : ('leve' as const),
                          injuryType: injuryLabel,
                          status: 'injured' as const,
                          stamina: Math.max(45, Math.round(p.stamina - 6)),
                        }
                      : p
                  ),
                }
              : c
          ),
          news: [newsItem, ...existingNews].slice(0, 60),
          socialFeed: state.socialFeed ? prependSocialPosts(state.socialFeed, [socialPost]) : state.socialFeed,
        };

        return { triggered: true, kind: 'training_injury', state: nextState, newsItem, socialPost };
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. Clima de vestiário reagindo à sequência real de resultados
  // --------------------------------------------------------------------------
  const daysSinceRoomPulse = daysSinceNewsPrefix(existingNews, state.currentDay, ['news-clublife-room-']);
  const recentFormInfo = extractUserRecentForm(state, club.id, 5);
  if (daysSinceRoomPulse >= DRESSING_ROOM_PULSE_COOLDOWN_DAYS && recentFormInfo.playedCount >= 3) {
    const results = recentFormInfo.results;
    let winStreak = 0;
    let lossStreak = 0;
    let unbeatenStreak = 0;
    let winlessStreak = 0;
    for (let i = results.length - 1; i >= 0; i -= 1) {
      if (results[i] === 'V') winStreak += 1;
      else break;
    }
    for (let i = results.length - 1; i >= 0; i -= 1) {
      if (results[i] === 'D') lossStreak += 1;
      else break;
    }
    for (let i = results.length - 1; i >= 0; i -= 1) {
      if (results[i] !== 'D') unbeatenStreak += 1;
      else break;
    }
    for (let i = results.length - 1; i >= 0; i -= 1) {
      if (results[i] !== 'V') winlessStreak += 1;
      else break;
    }
    winStreak = Math.max(winStreak, club.consecutiveWins ?? 0);
    lossStreak = Math.max(lossStreak, club.consecutiveLosses ?? 0);

    const latest = recentFormInfo.latestFixture;
    const recentMarqueeWin = Boolean(
      latest &&
        state.currentDay - latest.day <= 4 &&
        (() => {
          const isHome = latest.homeClubId === club.id;
          const ug = isHome ? (latest.homeGoals ?? 0) : (latest.awayGoals ?? 0);
          const og = isHome ? (latest.awayGoals ?? 0) : (latest.homeGoals ?? 0);
          const oppId = isHome ? latest.awayClubId : latest.homeClubId;
          const isDerby = (club.rivalries ?? []).includes(oppId);
          return ug > og && (ug - og >= 3 || isDerby);
        })()
    );

    const snap = computeDressingRoomSnapshot(club, state.currentDay, state.lastTeamMeetingDay);
    const leaderName = snap.leaders[0]?.name ?? club.players[0]?.shortName ?? 'o capitão';

    const positiveRoom = winStreak >= 3 || unbeatenStreak >= 4 || recentMarqueeWin;
    const negativeRoom = !positiveRoom && (lossStreak >= 2 || winlessStreak >= 3 || snap.averageMorale < 54);

    if (positiveRoom || negativeRoom) {
      const chance = positiveRoom ? 0.28 : 0.26;
      if (deterministicRoll(`${seedPrefix}|dressing_room_pulse`) < chance) {
        const moraleShift = positiveRoom ? 2 : -2;
        const cohesionShift = positiveRoom ? 1 : lossStreak >= 3 ? -1 : 0;

        const title = positiveRoom
          ? pickClubLifeVariant(`${seedPrefix}|room-pos-t`, [
              `Vestiário fechado: ${leaderName} celebra grande fase do ${club.shortName}`,
              `Ambiente leve no CT empurra o ${club.shortName} na temporada`,
              `Confiança em alta no vestiário do ${club.shortName}`,
            ])
          : pickClubLifeVariant(`${seedPrefix}|room-neg-t`, [
              `Clima de cobrança no vestiário do ${club.shortName} após sequência ruim`,
              `${leaderName} reúne lideranças para tentar estancar má fase no ${club.shortName}`,
              `Vestiário do ${club.shortName} sente o peso do jejum de vitórias`,
            ]);

        const streakNote = positiveRoom
          ? winStreak >= 3
            ? `embalado por ${winStreak} vitórias seguidas`
            : unbeatenStreak >= 4
              ? `invicto há ${unbeatenStreak} jogos`
              : 'motivado pela atuação marcante na última rodada'
          : lossStreak >= 2
            ? `após ${lossStreak} derrotas consecutivas`
            : winlessStreak >= 3
              ? `diante do jejum de ${winlessStreak} jogos sem vencer`
              : `com o moral médio em ${snap.averageMorale}/100`;

        const body = sanitizeClubLifeText(
          positiveRoom
            ? `O elenco do ${club.name} vive dias de alto astral ${streakNote}. ${leaderName} puxou a sintonia nos treinos, elevando o entrosamento e a confiança do grupo.`
            : `O vestiário do ${club.name} vive semana de tensão ${streakNote}. ${leaderName} cobrou resposta imediata do grupo; uma conversa ou reunião de vestiário pode ajudar a virar a chave.`
        );

        const newsItem: NewsItem = {
          id: `news-clublife-room-${club.id}-${state.currentDay}`,
          day: state.currentDay,
          category: 'clube',
          title,
          body,
          read: false,
        };

        const socialPost = buildClubLifeSocialPost({
          id: `soc-clublife-room-${club.id}-${state.currentDay}`,
          day: state.currentDay,
          club,
          authorMode: positiveRoom ? 'clube' : 'midia',
          text: positiveRoom
            ? `Clima de grupo fechado no CT do ${club.shortName} (${streakNote}). ${leaderName} e o elenco trabalham com confiança alta.`
            : `Bastidores do ${club.shortName}: cobrança interna cresce no vestiário (${streakNote}). Grupo busca resposta já na próxima rodada.`,
          sentiment: positiveRoom ? 'positivo' : 'critico',
          tag: 'Vestiário',
          contextLine: `Moral médio ${Math.max(15, Math.min(100, snap.averageMorale + moraleShift))}/100`,
        });

        const nextState: GameState = {
          ...state,
          clubs: state.clubs.map((c) =>
            c.id === club.id
              ? {
                  ...c,
                  cohesion: Math.max(20, Math.min(100, (c.cohesion ?? 68) + cohesionShift)),
                  players: c.players.map((p) => {
                    if (p.loanedOut) return p;
                    if (positiveRoom) {
                      return { ...p, morale: Math.min(100, p.morale + 2) };
                    }
                    const traits = computePlayerPersonality(p);
                    const drop = (traits.patience ?? 60) < 58 || traits.ego >= 74 ? -3 : -1;
                    return { ...p, morale: Math.max(15, p.morale + drop) };
                  }),
                }
              : c
          ),
          news: [newsItem, ...existingNews].slice(0, 60),
          socialFeed: state.socialFeed ? prependSocialPosts(state.socialFeed, [socialPost]) : state.socialFeed,
        };

        return { triggered: true, kind: 'dressing_room_pulse', state: nextState, newsItem, socialPost };
      }
    }
  }

  // --------------------------------------------------------------------------
  // 3. Sondagem ou proposta inesperada por destaque em boa fase
  // --------------------------------------------------------------------------
  const daysSinceBid = daysSinceNewsPrefix(existingNews, state.currentDay, ['news-clublife-bid-']);
  if (state.currentDay >= 10 && daysSinceBid >= UNEXPECTED_BID_COOLDOWN_DAYS) {
    const activePlayers = club.players.filter(
      (p) => !p.loanedOut && p.injuredDays <= 0 && p.status === 'active'
    );
    const avgOvr =
      activePlayers.length > 0
        ? activePlayers.reduce((sum, p) => sum + p.overall, 0) / activePlayers.length
        : 70;
    const recentBidNewsIds = existingNews
      .filter((n) => n.id.startsWith('news-clublife-bid-'))
      .slice(0, 3)
      .map((n) => n.id);
    const wasRecentlyProbed = (playerId: string) =>
      recentBidNewsIds.some((id) => id.startsWith(`news-clublife-bid-${playerId}-`));
    const hotPlayers = activePlayers
      .filter((p) => p.form >= 68 || p.goals >= 2 || p.overall >= avgOvr + 3)
      .sort((a, b) => {
        const scoreA = a.form * 1.4 + a.goals * 6 + a.assists * 4 + a.overall * 0.9 - (wasRecentlyProbed(a.id) ? 28 : 0);
        const scoreB = b.form * 1.4 + b.goals * 6 + b.assists * 4 + b.overall * 0.9 - (wasRecentlyProbed(b.id) ? 28 : 0);
        return scoreB - scoreA || a.id.localeCompare(b.id);
      });

    if (hotPlayers.length > 0) {
      const star = hotPlayers[0];
      const bidChance = star.form >= 72 || star.goals >= 3 ? 0.18 : 0.11;
      const bidRoll = deterministicRoll(`${seedPrefix}|unexpected_bid`);
      if (bidRoll < bidChance) {
        const domesticSuitors = state.clubs
          .filter((c) => c.id !== club.id && c.reputation >= club.reputation - 4)
          .sort((a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id));
        const useForeignMarket =
          domesticSuitors.length === 0 ||
          club.reputation >= 82 ||
          (star.age <= 22 && star.potential >= 82 && deterministicRoll(`${seedPrefix}|bid-foreign`) < 0.55);

        const suitorLabel = useForeignMarket
          ? pickClubLifeVariant(`${seedPrefix}|bid-ext`, [
              'um clube do futebol europeu',
              'um representante do mercado português',
              'um clube do futebol árabe',
              'uma equipe do futebol mexicano',
            ])
          : `o ${domesticSuitors[Math.floor(deterministicRoll(`${seedPrefix}|bid-dom`) * Math.min(4, domesticSuitors.length))].name}`;

        const feeMultiplier = 1.14 + deterministicRoll(`${seedPrefix}|bid-val`) * 0.28;
        const estimatedOffer = Math.max(
          350_000,
          Math.round((Math.max(250_000, star.marketValue) * feeMultiplier) / 50_000) * 50_000
        );
        const formDetails =
          star.goals >= 2
            ? `${star.goals} gols na temporada e forma ${Math.round(star.form)}`
            : `forma ${Math.round(star.form)} e regularidade como ${star.position}`;

        const traits = computePlayerPersonality(star);
        const unsettled = traits.ambition >= 75 && (club.consecutiveLosses ?? 0) >= 2;

        const newsItem: NewsItem = {
          id: `news-clublife-bid-${star.id}-${state.currentDay}`,
          day: state.currentDay,
          category: 'transferencias',
          title: sanitizeClubLifeText(
            pickClubLifeVariant(`${seedPrefix}|bid-title`, [
              `Mercado agitado: ${star.shortName} desperta sondagem de ${formatClubLifeBRL(estimatedOffer)}`,
              `Destaque em alta: ${star.shortName} entra na mira de ${suitorLabel}`,
              `Sondagem inesperada por ${star.shortName} movimenta os bastidores do ${club.shortName}`,
            ])
          ),
          body: sanitizeClubLifeText(
            `A boa fase de ${star.name} (${formDetails}) chamou atenção de ${suitorLabel}, que sinalizou disposição de chegar a ${formatClubLifeBRL(estimatedOffer)}. ${unsettled ? 'O atleta se mostrou balançado com a possibilidade em meio à fase irregular do time.' : 'O jogador se disse valorizado, mas mantém foco no trabalho no CT.'}`
          ),
          read: false,
        };

        const socialPost = buildClubLifeSocialPost({
          id: `soc-clublife-bid-${star.id}-${state.currentDay}`,
          day: state.currentDay,
          club,
          authorMode: 'midia',
          text: `Bastidores do mercado: em grande fase (${formDetails}), ${star.name} do ${club.shortName} recebeu sondagem de ${suitorLabel} na casa de ${formatClubLifeBRL(estimatedOffer)}.`,
          sentiment: unsettled ? 'critico' : 'neutro',
          tag: 'Mercado',
          player: star,
          contextLine: `${star.position} · OVR ${star.overall} · valor estimado ${formatClubLifeBRL(estimatedOffer)}`,
        });

        const nextState: GameState = {
          ...state,
          clubs: state.clubs.map((c) =>
            c.id === club.id
              ? {
                  ...c,
                  players: c.players.map((p) =>
                    p.id === star.id
                      ? {
                          ...p,
                          morale: Math.max(15, Math.min(100, p.morale + (unsettled ? -2 : 2))),
                          personality: unsettled
                            ? updatePlayerRelationship(p, { patience: -2 })
                            : p.personality,
                        }
                      : p
                  ),
                }
              : c
          ),
          news: [newsItem, ...existingNews].slice(0, 60),
          socialFeed: state.socialFeed ? prependSocialPosts(state.socialFeed, [socialPost]) : state.socialFeed,
        };

        return { triggered: true, kind: 'unexpected_bid', state: nextState, newsItem, socialPost };
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4. Garoto da base impressionando nos treinos
  // --------------------------------------------------------------------------
  const daysSinceYouth = daysSinceNewsPrefix(existingNews, state.currentDay, ['news-clublife-youth-']);
  if (state.currentDay >= 6 && daysSinceYouth >= YOUTH_STANDOUT_COOLDOWN_DAYS) {
    const academyPool = (club.youthAcademy ?? []).filter((p) => p.injuredDays <= 0);
    const seniorYouthPool = club.players.filter(
      (p) => !p.loanedOut && p.injuredDays <= 0 && p.status === 'active' && (p.age <= 20 || p.isYouthProspect)
    );
    const fromAcademy = academyPool.length > 0;
    const pool = fromAcademy ? academyPool : seniorYouthPool;

    if (pool.length > 0) {
      const youthChance = focus === 'base' || baseLevel >= 3 ? 0.24 : 0.14;
      if (deterministicRoll(`${seedPrefix}|youth_standout`) < youthChance) {
        const recentYouthNewsIds = existingNews
          .filter((n) => n.id.startsWith('news-clublife-youth-'))
          .slice(0, 2)
          .map((n) => n.id);
        const wasRecentlySpotlighted = (playerId: string) =>
          recentYouthNewsIds.some((id) => id.startsWith(`news-clublife-youth-${playerId}-`));
        const ranked = [...pool].sort((a, b) => {
          const scoreA = a.potential * 1.2 + a.overall * 0.6 - (wasRecentlySpotlighted(a.id) ? 18 : 0);
          const scoreB = b.potential * 1.2 + b.overall * 0.6 - (wasRecentlySpotlighted(b.id) ? 18 : 0);
          return scoreB - scoreA || a.id.localeCompare(b.id);
        });
        const pickIdx = Math.floor(deterministicRoll(`${seedPrefix}|youth-pick`) * Math.min(3, ranked.length));
        const prospect = ranked[pickIdx];
        const canBumpOvr =
          prospect.overall < prospect.potential &&
          prospect.overall <= 72 &&
          (focus === 'base' || baseLevel >= 3);

        const skillNote = pickClubLifeVariant(`${seedPrefix}|youth-skill|${prospect.id}`, [
          `se destacou pela intensidade e personalidade nos trabalhos de ${focusLabel}`,
          `chamou atenção da comissão técnica com boa leitura de jogo na posição ${prospect.position}`,
          `mostrou maturidade acima da idade (${prospect.age} anos) nos coletivos desta semana`,
        ]);

        const newsItem: NewsItem = {
          id: `news-clublife-youth-${prospect.id}-${state.currentDay}`,
          day: state.currentDay,
          category: 'clube',
          title: sanitizeClubLifeText(
            pickClubLifeVariant(`${seedPrefix}|youth-title`, [
              `Olho na base: ${prospect.shortName} (${prospect.age} anos) impressiona nos treinos do ${club.shortName}`,
              `Promessa em alta no CT: ${prospect.shortName} ganha pontos com a comissão`,
              `Cria da casa brilha no CT e pede passagem no ${club.shortName}`,
            ])
          ),
          body: sanitizeClubLifeText(
            `${prospect.name} (${prospect.position}, ${prospect.age} anos) ${skillNote}.${fromAcademy ? ' O jovem do Sub-20 já aparece como opção interessante para promoção ao elenco profissional.' : ' O jovem do elenco profissional ganha confiança para brigar por minutos nas próximas rodadas.'}${canBumpOvr ? ` A evolução técnica rendeu ganho imediato no rendimento diário (+1 OVR).` : ''}`
          ),
          read: false,
        };

        const socialPost = buildClubLifeSocialPost({
          id: `soc-clublife-youth-${prospect.id}-${state.currentDay}`,
          day: state.currentDay,
          club,
          authorMode: 'clube',
          text: `Talento da casa em evidência no CT! ${prospect.name} (${prospect.position}, ${prospect.age} anos) impressionou a comissão nos treinos de ${focusLabel}. #${club.shortName}`,
          sentiment: 'positivo',
          tag: 'Base',
          player: prospect,
          contextLine: `${prospect.position} · ${prospect.age} anos · ${fromAcademy ? 'Sub-20' : 'Elenco principal'}`,
        });

        const upgradeProspect = (p: Player): Player => {
          if (p.id !== prospect.id) return p;
          const boostedAttributes = boostYouthTrainingAttribute(p);
          return {
            ...p,
            overall: canBumpOvr
              ? Math.min(p.potential, calculateOverall(p.position, boostedAttributes))
              : p.overall,
            form: Math.min(95, p.form + 4),
            morale: Math.min(100, p.morale + 5),
            attributes: boostedAttributes,
          };
        };

        const nextState: GameState = {
          ...state,
          clubs: state.clubs.map((c) =>
            c.id === club.id
              ? {
                  ...c,
                  youthAcademy: fromAcademy ? c.youthAcademy.map(upgradeProspect) : c.youthAcademy,
                  players: fromAcademy ? c.players : c.players.map(upgradeProspect),
                }
              : c
          ),
          news: [newsItem, ...existingNews].slice(0, 60),
          socialFeed: state.socialFeed ? prependSocialPosts(state.socialFeed, [socialPost]) : state.socialFeed,
        };

        return { triggered: true, kind: 'youth_standout', state: nextState, newsItem, socialPost };
      }
    }
  }

  return { triggered: false, kind: null, state };
}

/**
 * Updates active promises progress right after a user match is completed.
 */
export function recordMatchPromisesProgress(
  state: GameState,
  startedIds: readonly string[],
  playedIds: readonly string[]
): GameState {
  const active = state.activePromises ?? [];
  if (active.length === 0) return state;
  const startSet = new Set(startedIds);
  const playSet = new Set(playedIds);

  const nextPromises = active.map((pr) => {
    if (pr.status !== 'ativa') return pr;
    if (pr.kind === 'titularidade' && startSet.has(pr.playerId)) {
      return { ...pr, matchesFulfilled: pr.matchesFulfilled + 1 };
    }
    if (pr.kind === 'minutos' && playSet.has(pr.playerId)) {
      return { ...pr, matchesFulfilled: pr.matchesFulfilled + 1 };
    }
    return pr;
  });

  return { ...state, activePromises: nextPromises };
}

/**
 * Trigger #8: Public praise in press/club channels boosts morale and coach relation (with mild ego inflation on stars).
 */
export function praisePlayerPublicly(
  state: GameState,
  playerId: string
): { state: GameState; message: string; error?: string } {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state, message: '', error: 'Clube não encontrado.' };
  const player = club.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Jogador não encontrado.' };
  if (typeof player.lastPublicFeedbackDay === 'number' && state.currentDay - player.lastPublicFeedbackDay < 7) {
    const waitDays = 7 - (state.currentDay - player.lastPublicFeedbackDay);
    return { state, message: '', error: `Aguarde ${waitDays} dia(s) para nova declaração sobre ${player.shortName}.` };
  }

  const traits = computePlayerPersonality(player);
  const moraleBoost = traits.ego >= 82 ? 5 : 8;
  const egoDelta = traits.ego >= 82 ? 2 : 0;
  const msg =
    egoDelta > 0
      ? `Elogio público animou ${player.shortName} (+${moraleBoost} moral), mas reforçou o ego da estrela.`
      : `Elogio público fortaleceu a confiança de ${player.shortName} (+${moraleBoost} moral · +6 relação).`;

  const newsItem: NewsItem = {
    id: `news-praise-${player.id}-${state.currentDay}`,
    day: state.currentDay,
    category: 'imprensa',
    title: `${state.coach.name} elogia ${player.shortName} publicamente`,
    body: `Técnico exaltou a entrega de ${player.name} nos microfones do ${club.shortName}, elevando o clima no vestiário.`,
    read: false,
  };

  return {
    state: {
      ...state,
      clubs: state.clubs.map((c) =>
        c.id === club.id
          ? {
              ...c,
              players: c.players.map((p) =>
                p.id === playerId
                  ? {
                      ...p,
                      morale: Math.min(100, p.morale + moraleBoost),
                      lastPublicFeedbackDay: state.currentDay,
                      personality: updatePlayerRelationship(p, { coachRelation: 6, ego: egoDelta }),
                    }
                  : p
              ),
            }
          : c
      ),
      news: [newsItem, ...state.news].slice(0, 60),
      updatedAt: new Date().toISOString(),
    },
    message: msg,
  };
}

/**
 * Trigger #9: Public criticism reacts deterministically by professionalism/ego/patience.
 */
export function criticizePlayerPublicly(
  state: GameState,
  playerId: string
): { state: GameState; message: string; error?: string } {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { state, message: '', error: 'Clube não encontrado.' };
  const player = club.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Jogador não encontrado.' };
  if (typeof player.lastPublicFeedbackDay === 'number' && state.currentDay - player.lastPublicFeedbackDay < 7) {
    const waitDays = 7 - (state.currentDay - player.lastPublicFeedbackDay);
    return { state, message: '', error: `Aguarde ${waitDays} dia(s) para nova declaração sobre ${player.shortName}.` };
  }

  const traits = computePlayerPersonality(player);
  const acceptsCriticism = traits.professionalism >= 70 && traits.ego < 76;
  const moraleDelta = acceptsCriticism ? 3 : -7;
  const relationDelta = acceptsCriticism ? 1 : -7;
  const msg = acceptsCriticism
    ? `${player.shortName} aceitou a cobrança com profissionalismo e prometeu resposta em campo (+3 moral).`
    : `Crítica pública gerou atrito com ${player.shortName} (${moraleDelta} moral · relação abalada).`;

  const newsItem: NewsItem = {
    id: `news-crit-${player.id}-${state.currentDay}`,
    day: state.currentDay,
    category: 'imprensa',
    title: `Cobrança pública: ${state.coach.name} pede mais de ${player.shortName}`,
    body: msg,
    read: false,
  };

  return {
    state: {
      ...state,
      clubs: state.clubs.map((c) =>
        c.id === club.id
          ? {
              ...c,
              players: c.players.map((p) =>
                p.id === playerId
                  ? {
                      ...p,
                      morale: Math.max(15, Math.min(100, p.morale + moraleDelta)),
                      lastPublicFeedbackDay: state.currentDay,
                      personality: updatePlayerRelationship(p, {
                        coachRelation: relationDelta,
                        patience: acceptsCriticism ? 0 : -4,
                      }),
                    }
                  : p
              ),
            }
          : c
      ),
      news: [newsItem, ...state.news].slice(0, 60),
      updatedAt: new Date().toISOString(),
    },
    message: msg,
  };
}

/**
 * Trigger #3 helper: when signing a direct positional competitor, incumbents with overlapping position & minutes expectation lose morale.
 */
export function applyDirectCompetitorReaction(
  players: Player[],
  incomingPlayer: Pick<Player, 'id' | 'position' | 'overall'>
): { players: Player[]; affectedNames: string[] } {
  const affectedNames: string[] = [];
  const nextPlayers = players.map((p) => {
    if (p.id === incomingPlayer.id) return p;
    const sameSpot = p.position === incomingPlayer.position;
    if (!sameSpot) return p;
    const traits = computePlayerPersonality(p);
    const closeQuality = Math.abs(p.overall - incomingPlayer.overall) <= 6;
    const expectsMinutes = (traits.minutesExpectation ?? 60) >= 62 || p.squadRole === 'Titular';
    if (!closeQuality || !expectsMinutes) return p;

    const drop = (traits.patience ?? 60) < 55 || traits.ego >= 72 ? -6 : -3;
    affectedNames.push(p.shortName);
    return {
      ...p,
      morale: Math.max(18, p.morale + drop),
      personality: updatePlayerRelationship(p, { coachRelation: -3, patience: -2 }),
    };
  });
  return { players: nextPlayers, affectedNames };
}

/**
 * Trigger #4 helper: selling a club idol/captain hurts locker-room morale & chemistry.
 */
export function applyIdolSaleReaction(
  players: Player[],
  soldPlayer: Pick<Player, 'id' | 'importance'>,
  wasCaptain: boolean
): { players: Player[]; triggered: boolean } {
  const isIdol = wasCaptain || soldPlayer.importance === 'Pilar';
  if (!isIdol) return { players, triggered: false };
  const nextPlayers = players.map((p) => {
    const traits = computePlayerPersonality(p);
    const drop = traits.loyalty >= 72 || traits.leadership >= 72 ? -7 : -4;
    return {
      ...p,
      morale: Math.max(18, p.morale + drop),
      personality: updatePlayerRelationship(p, { teammateChemistry: -5, coachRelation: -3 }),
    };
  });
  return { players: nextPlayers, triggered: true };
}
