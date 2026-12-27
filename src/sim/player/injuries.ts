import type {
  DecisionResult,
  InjurySeverity,
  SimPlayer,
  SimTrainingFocus,
} from '../types';
import type { SeededRng } from '../rng';

export interface DailyInjuryCheck {
  player: SimPlayer;
  newInjury: {
    severity: InjurySeverity;
    days: number;
    label: string;
  } | null;
}

/**
 * Evaluates daily injury risk & medical recovery.
 * Injury risk scales with low stamina, high training load, age, and injury history.
 */
export function evaluateDailyInjury(
  player: SimPlayer,
  trainingFocus: SimTrainingFocus,
  rng: SeededRng
): DecisionResult<DailyInjuryCheck> {
  const reasons: string[] = [];

  // Already injured -> heal 1 day
  if (player.injuredDays > 0) {
    const remaining = Math.max(0, player.injuredDays - 1);
    const updated: SimPlayer = {
      ...player,
      injuredDays: remaining,
      injuryType: remaining === 0 ? undefined : player.injuryType,
      injurySeverity: remaining === 0 ? undefined : player.injurySeverity,
      status:
        remaining > 0
          ? 'injured'
          : player.suspensionMatches > 0
            ? 'suspended'
            : player.transferListed
              ? 'transfer_listed'
              : 'active',
    };
    if (remaining === 0) {
      reasons.push(`${player.name} recebeu alta do departamento médico.`);
    }
    return {
      value: { player: updated, newInjury: null },
      reasons,
    };
  }

  if (player.loanedOut || trainingFocus === 'descanso') {
    return { value: { player, newInjury: null }, reasons };
  }

  // Daily baseline probability ~ 0.00055 -> ~0.16 per season per player cleanly
  const baseRisk = 0.0005;
  const fatigueMult =
    player.stamina < 50 ? 3.2 : player.stamina < 65 ? 2.1 : player.stamina < 75 ? 1.3 : 0.85;
  const loadMult = trainingFocus === 'fisico' ? 1.65 : trainingFocus === 'tatico' ? 1.05 : 1.0;
  const ageMult = player.age >= 32 ? 1.45 : player.age >= 29 ? 1.15 : 0.95;
  const historyMult = 1 + Math.min(4, player.injuryHistoryCount ?? 0) * 0.18;

  const prob = baseRisk * fatigueMult * loadMult * ageMult * historyMult;

  if (!rng.chance(prob)) {
    return { value: { player, newInjury: null }, reasons };
  }

  const roll = rng.next();
  let severity: InjurySeverity = 'leve';
  let days = 5;
  let label = 'Contusão muscular leve';

  if (roll > 0.90) {
    severity = 'grave';
    days = rng.int(26, 52);
    label = 'Lesão ligamentar / muscular grave';
  } else if (roll > 0.62) {
    severity = 'media';
    days = rng.int(10, 24);
    label = 'Estiramento muscular grau II';
  } else {
    severity = 'leve';
    days = rng.int(3, 9);
    label = 'Sobrecarga muscular leve';
  }

  reasons.push(
    `${player.name} sofreu ${label} (${days} dias) — condição prévia ${player.stamina}%, carga ${trainingFocus}.`
  );

  return {
    value: {
      player: {
        ...player,
        injuredDays: days,
        injuryType: label,
        injurySeverity: severity,
        injuryHistoryCount: (player.injuryHistoryCount ?? 0) + 1,
        status: 'injured',
      },
      newInjury: { severity, days, label },
    },
    reasons,
  };
}
