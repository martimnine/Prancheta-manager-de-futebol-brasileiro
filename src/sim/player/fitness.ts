import type {
  DecisionResult,
  SimPlayer,
  SimTrainingFocus,
} from '../types';

/**
 * Daily physical condition & sharpness update per training focus.
 */
export function applyDailyFitnessAndTraining(
  player: SimPlayer,
  trainingFocus: SimTrainingFocus,
  isUserClub: boolean
): DecisionResult<SimPlayer> {
  const agePenalty = player.age >= 32 ? -1 : player.age <= 21 ? 1 : 0;
  const focusRecovery =
    trainingFocus === 'descanso'
      ? 16
      : trainingFocus === 'fisico'
        ? 5
        : trainingFocus === 'base'
          ? 10
          : 9;

  const recovery = player.injuredDays > 0 ? 5 : Math.max(3, focusRecovery + agePenalty);
  const nextStamina = Math.min(100, Math.max(20, player.stamina + recovery));

  let nextForm = player.form;
  if (player.injuredDays === 0) {
    if (trainingFocus === 'tatico' || trainingFocus === 'tecnico') {
      nextForm = Math.min(98, player.form + (isUserClub ? 1 : 0.4));
    } else if (
      trainingFocus === 'finalizacao' &&
      (player.position === 'ST' || player.position === 'LW' || player.position === 'RW' || player.position === 'AM')
    ) {
      nextForm = Math.min(98, player.form + (isUserClub ? 1.2 : 0.5));
    }
    nextForm = Number(Math.max(40, Math.min(99, nextForm)).toFixed(0));
  }

  const reasons: string[] = [];
  if (trainingFocus === 'descanso') {
    reasons.push(`${player.shortName} recuperou +${recovery}% de condição com treino regenerativo.`);
  } else if (trainingFocus === 'fisico') {
    reasons.push(`${player.shortName} realizou carga física intensa (condição ${nextStamina}%).`);
  }

  return {
    value: {
      ...player,
      stamina: Math.round(nextStamina),
      form: Math.round(nextForm),
    },
    reasons,
  };
}
