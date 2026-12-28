import type {
  Club,
  FinanceEntry,
  GameState,
  MentoringPair,
  NewsItem,
  Player,
  PlayerPosition,
  PlayerPromise,
  TeamMeetingTone,
} from './types';

export const INTENSIVE_TREATMENT_COST_BRL = 35_000;
export const TEAM_MEETING_COOLDOWN_DAYS = 21;
export const MAX_MENTORING_PAIRS = 3;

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

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === playerId
                ? { ...p, positionRetraining: { targetPosition, progress: keepProgress } }
                : p
            ),
          }
        : c
    ),
  };

  return {
    state: nextState,
    message: `${player.shortName} iniciou adaptação para jogar como ${targetPosition}.`,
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

  let moraleDelta = 4;
  let cohesionDelta = 2;
  let headline = '';

  if (tone === 'cobrar') {
    // Demanding tone works best when leaders are strong or team is slipping; slight risk if morale is very low
    if (snap.averageMorale < 45) {
      moraleDelta = -2;
      cohesionDelta = 1;
      headline = 'Tom duro gera incômodo em parte do elenco, mas cobra foco imediato.';
    } else {
      moraleDelta = 5;
      cohesionDelta = 3;
      headline = 'Cobrança firme no vestiário recebe respaldo dos líderes e eleva a concentração.';
    }
  } else if (tone === 'apoiar') {
    moraleDelta = 7;
    cohesionDelta = 2;
    headline = 'Discurso de confiança alivia a pressão e recupera a moral do elenco.';
  } else {
    moraleDelta = 6;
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
      const nextOvr = Math.min(updated.potential, updated.overall + 1);
      updated = {
        ...updated,
        overall: nextOvr,
        morale: Math.min(100, updated.morale + 6),
        attributes: {
          ...updated.attributes,
          dec: Math.min(99, updated.attributes.dec + 2),
          ldr: Math.min(99, updated.attributes.ldr + 2),
          vis: Math.min(99, updated.attributes.vis + 1),
        },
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
        return { ...p, morale: Math.max(15, p.morale - 14) };
      }
      if (fulfilledPlayerIds.has(p.id)) {
        return { ...p, morale: Math.min(100, p.morale + 8) };
      }
      return p;
    });
  }

  return {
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
