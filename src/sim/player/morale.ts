import type { DecisionResult, SimClub, SimPlayer } from '../types';

export interface MoraleTickResult {
  player: SimPlayer;
  needsConversation: boolean;
  topic: 'minutos' | 'renovacao' | 'saida';
  reason?: string;
}

/**
 * Updates player morale after match/daily tick and tracks consecutive low-morale days.
 * Morale < 35 for 21 consecutive days triggers conversation / exit request.
 */
export function updatePlayerMoraleAndTracker(params: {
  player: SimPlayer;
  matchDelta: number;
  playedRecently: boolean;
  clubAvgWage: number;
}): DecisionResult<MoraleTickResult> {
  const { player, matchDelta, playedRecently, clubAvgWage } = params;
  const reasons: string[] = [];

  let delta = matchDelta;
  if (!playedRecently && (player.importance === 'Pilar' || player.importance === 'Titular')) {
    delta -= 1;
  }
  if (player.weeklyWage < clubAvgWage * 0.65 && player.overall >= 74) {
    delta -= 0.5;
  }

  const nextMorale = Math.max(15, Math.min(99, Math.round(player.morale + delta)));
  const prevLowDays = player.moralLowDays ?? 0;
  const nextLowDays = nextMorale < 35 ? prevLowDays + 1 : nextMorale >= 42 ? 0 : prevLowDays;

  const needsConversation = nextLowDays >= 21;
  const topic: 'minutos' | 'renovacao' | 'saida' =
    nextMorale < 25 ? 'saida' : player.contractYears <= 1 ? 'renovacao' : 'minutos';

  if (needsConversation) {
    reasons.push(
      `${player.name} está há ${nextLowDays} dias com moral abaixo de 35 (${nextMorale}) e pede conversa (${topic}).`
    );
  }

  return {
    value: {
      player: {
        ...player,
        morale: nextMorale,
        moralLowDays: nextLowDays,
      },
      needsConversation,
      topic,
      reason: reasons[0],
    },
    reasons,
  };
}

/**
 * Updates team cohesion: increases when lineup continuity is high, drops on heavy rotation.
 */
export function updateTeamCohesion(
  club: SimClub,
  previousStarterIds: string[],
  currentStarterIds: string[]
): DecisionResult<number> {
  const prevSet = new Set(previousStarterIds);
  const changes = currentStarterIds.filter((id) => !prevSet.has(id)).length;
  const current = club.cohesion ?? 78;

  let delta = 0;
  const reasons: string[] = [];
  if (changes <= 1) {
    delta = 2;
    reasons.push(`${club.shortName}: manutenção da base titular eleva entrosamento (+2).`);
  } else if (changes <= 3) {
    delta = 0;
  } else {
    delta = -Math.min(5, changes - 2);
    reasons.push(`${club.shortName}: ${changes} alterações no onze reduzem entrosamento (${delta}).`);
  }

  const nextCohesion = Math.max(40, Math.min(99, current + delta));
  return { value: nextCohesion, reasons };
}
