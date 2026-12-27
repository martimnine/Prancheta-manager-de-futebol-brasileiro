import type {
  DecisionResult,
  OpponentCoachProfile,
  SimClub,
  SimFormationId,
  SimPlayer,
} from '../types';
import {
  computePlayerEffective,
  isPlayerAvailableForMatch,
  resolveTacticalSlots,
} from '../match/ratings';
import type { SeededRng } from '../rng';

export interface LineupPlan {
  startingIds: string[];
  benchIds: string[];
  restingIds: string[];
  excludedUnavailableIds: string[];
}

function getProfileSlotBias(
  player: SimPlayer,
  profile: OpponentCoachProfile
): number {
  if (profile === 'formador' && player.age <= 22) {
    return 1.06; // Prioritizes youth development slightly
  }
  if (profile === 'ofensivo' && (player.position === 'AM' || player.position === 'LW' || player.position === 'RW' || player.position === 'ST')) {
    return 1.02;
  }
  if (profile === 'reativo' && (player.position === 'CB' || player.position === 'DM')) {
    return 1.02;
  }
  return 1.0;
}

/**
 * Selects optimal 11 starters strictly excluding injured or suspended players,
 * preferring fit starters and resting players with stamina < 70 whenever viable alternatives exist.
 */
export function selectOpponentLineup(
  club: SimClub,
  _rng?: SeededRng,
  formationOverride?: SimFormationId
): DecisionResult<LineupPlan> {
  const formation = formationOverride ?? club.formation;
  const profile: OpponentCoachProfile = club.coachProfile ?? inferCoachProfile(club);
  const slots = resolveTacticalSlots(
    formation,
    formationOverride && formationOverride !== club.formation ? null : club.customSlots
  );
  const reasons: string[] = [];

  const availablePool = club.players.filter(isPlayerAvailableForMatch);
  const excludedUnavailableIds = club.players
    .filter((p) => !isPlayerAvailableForMatch(p))
    .map((p) => p.id);

  if (excludedUnavailableIds.length > 0) {
    reasons.push(
      `${excludedUnavailableIds.length} atleta(s) lesionado(s) ou suspenso(s) foram vetados da relação.`
    );
  }

  const chosen = new Set<string>();
  const restingIds: string[] = [];
  const startingIds: string[] = [];

  for (const slotPos of slots) {
    const candidates = availablePool.filter((p) => !chosen.has(p.id));
    if (candidates.length === 0) break;

    // Separate rested candidates (stamina >= 70) from fatigued ones (< 70)
    const restedCandidates = candidates.filter((p) => p.stamina >= 70);
    const searchPool = restedCandidates.length > 0 ? restedCandidates : candidates;

    let bestPlayer = searchPool[0];
    let bestScore = -1;

    for (const p of searchPool) {
      const { effective } = computePlayerEffective(p, slotPos);
      const profileBias = getProfileSlotBias(p, profile);
      const score = effective * profileBias;
      if (score > bestScore) {
        bestScore = score;
        bestPlayer = p;
      }
    }

    // Track if we intentionally rested a higher-OVR fatigued player
    if (restedCandidates.length > 0) {
      const fatiguedBetter = candidates.find(
        (c) =>
          c.stamina < 70 &&
          c.position === slotPos &&
          computePlayerEffective(c, slotPos).effective > bestScore
      );
      if (fatiguedBetter && !restingIds.includes(fatiguedBetter.id)) {
        restingIds.push(fatiguedBetter.id);
      }
    }

    chosen.add(bestPlayer.id);
    startingIds.push(bestPlayer.id);
  }

  if (restingIds.length > 0) {
    reasons.push(
      `Técnico (${profile}) poupou ${restingIds.length} atleta(s) com condição abaixo de 70%.`
    );
  } else {
    reasons.push(`Escalação (${profile}) priorizou maior nota efetiva por setor em ${formation}.`);
  }

  const benchIds = availablePool
    .filter((p) => !chosen.has(p.id))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 9)
    .map((p) => p.id);

  return {
    value: {
      startingIds,
      benchIds,
      restingIds,
      excludedUnavailableIds,
    },
    reasons,
  };
}

export function inferCoachProfile(club: SimClub): OpponentCoachProfile {
  if (club.coachProfile) return club.coachProfile;
  if (club.mentality === 'ofensiva' || club.tacticalStyle === 'pressao_alta') return 'ofensivo';
  if (club.mentality === 'defensiva' || club.tacticalStyle === 'bloco_baixo' || club.tacticalStyle === 'contra-ataque') {
    return 'reativo';
  }
  const avgAge =
    club.players.reduce((s, p) => s + p.age, 0) / Math.max(1, club.players.length);
  if (avgAge <= 23.5 || club.tier === 'pequeno') return 'formador';
  return 'equilibrado';
}
