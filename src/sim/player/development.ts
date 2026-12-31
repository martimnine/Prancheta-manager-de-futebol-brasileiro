import type {
  DecisionResult,
  SimPlayer,
  SimTrainingFocus,
} from '../types';
import type { SeededRng } from '../rng';

/**
 * Monthly player development curve:
 * - Grows until ~24 (capped strictly by `potential`)
 * - Stabilizes 25..30
 * - Declines after 30 (physical first), preventing league-wide OVR inflation over 10 seasons.
 */
export function evaluateMonthlyPlayerDevelopment(
  player: SimPlayer,
  clubReputation: number,
  trainingFocus: SimTrainingFocus,
  rng: SeededRng
): DecisionResult<SimPlayer> {
  if (player.injuredDays > 15) {
    return { value: player, reasons: [] };
  }

  const reasons: string[] = [];
  const minutesFactor = Math.min(1.25, 0.55 + player.appearances * 0.04);
  const facilityFactor = 0.75 + (clubReputation / 100) * 0.45; // 1.07..1.20 for top clubs
  const trainingBonus =
    trainingFocus === 'base' && player.age <= 22
      ? 1.35
      : trainingFocus === 'tecnico' || trainingFocus === 'tatico'
        ? 1.15
        : trainingFocus === 'descanso'
          ? 0.85
          : 1.0;

  let nextOverall = player.overall;
  const nextAttrs = { ...player.attributes };

  if (player.age <= 24) {
    if (player.overall < player.potential) {
      const gap = player.potential - player.overall;
      const baseProb = player.age <= 20 ? 0.34 : player.age <= 22 ? 0.25 : 0.16;
      const prob = Math.min(0.75, baseProb * minutesFactor * facilityFactor * trainingBonus * Math.min(1.3, 0.7 + gap * 0.06));
      if (rng.chance(prob)) {
        nextOverall = Math.min(player.potential, player.overall + 1);
        nextAttrs.pas = Math.min(97, nextAttrs.pas + 1);
        nextAttrs.dec = Math.min(97, nextAttrs.dec + 1);
        if (player.position === 'GK') nextAttrs.gk = Math.min(97, nextAttrs.gk + 1);
        else nextAttrs.sho = Math.min(97, nextAttrs.sho + (rng.chance(0.5) ? 1 : 0));
        reasons.push(`${player.shortName} (${player.age}a) evoluiu +1 OVR (${nextOverall}/${player.potential}).`);
      }
    }
  } else if (player.age <= 30) {
    // Prime plateau: tiny chance to peak +1 if under potential and playing heavily
    if (player.overall < player.potential && player.appearances >= 12 && rng.chance(0.06 * facilityFactor)) {
      nextOverall = Math.min(player.potential, player.overall + 1);
      nextAttrs.dec = Math.min(97, nextAttrs.dec + 1);
      reasons.push(`${player.shortName} atingiu novo pico técnico (${nextOverall} OVR).`);
    }
  } else {
    // Decline after 30: physical drops first, mental keeps longer
    const declineProb = player.age >= 35 ? 0.42 : player.age >= 33 ? 0.28 : 0.15;
    if (rng.chance(declineProb)) {
      nextOverall = Math.max(54, player.overall - 1);
      nextAttrs.pac = Math.max(32, nextAttrs.pac - 2);
      nextAttrs.phy = Math.max(38, nextAttrs.phy - 1);
      if (nextAttrs.staminaAttr) {
        nextAttrs.staminaAttr = Math.max(40, nextAttrs.staminaAttr - 2);
      }
      reasons.push(`${player.shortName} (${player.age}a) sofreu queda física natural (-1 OVR para ${nextOverall}).`);
    }
  }

  return {
    value: {
      ...player,
      overall: nextOverall,
      attributes: nextAttrs,
      developmentHistory:
        nextOverall !== player.overall
          ? [
              ...(player.developmentHistory ?? []),
              {
                age: player.age,
                overall: nextOverall,
                potential: player.potential,
                delta: nextOverall - player.overall,
                reason: reasons[0] ?? 'Evolução mensal registrada.',
              },
            ].slice(-8)
          : player.developmentHistory,
    },
    reasons,
  };
}
