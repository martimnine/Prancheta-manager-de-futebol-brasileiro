import type { DecisionResult, SimClub, SimPlayer } from '../types';

export interface FanReactionInput {
  club: SimClub;
  opponent: SimClub;
  goalsFor: number;
  goalsAgainst: number;
  isDerby: boolean;
  ticketPrice: number;
  consecutiveWins: number;
  consecutiveLosses: number;
  previousConfidence: number;
}

/**
 * Supporter mood reacts to:
 * - Derbies / clássicos (amplified swing)
 * - Win / loss streaks
 * - Ticket price fairness
 * - Selling key idols (`importance === 'Pilar'`)
 */
export function evaluateFanMatchReaction(
  input: FanReactionInput
): DecisionResult<{ confidence: number; delta: number }> {
  const {
    goalsFor,
    goalsAgainst,
    isDerby,
    ticketPrice,
    consecutiveWins,
    consecutiveLosses,
    previousConfidence,
  } = input;

  const reasons: string[] = [];
  let delta = 0;

  if (goalsFor > goalsAgainst) {
    delta += isDerby ? 8 : 4;
    if (isDerby) reasons.push(`Vitória em clássico inflamou as arquibancadas (+8 torcida).`);
  } else if (goalsFor < goalsAgainst) {
    delta -= isDerby ? 9 : 5;
    if (isDerby) reasons.push(`Derrota em clássico causou forte protesto da torcida (-9 torcida).`);
  }

  if (consecutiveWins >= 3) {
    delta += 2;
    reasons.push(`Sequência de ${consecutiveWins} vitórias empolga o torcedor (+2).`);
  } else if (consecutiveLosses >= 3) {
    delta -= 3;
    reasons.push(`Jejum negativo de ${consecutiveLosses} derrotas derruba o ânimo (-3).`);
  }

  if (ticketPrice >= 95) {
    delta -= 3;
    reasons.push(`Ingresso caro (R$ ${ticketPrice}) gera reclamações nas arquibancadas (-3).`);
  } else if (ticketPrice <= 45) {
    delta += 1;
    reasons.push(`Ingresso popular (R$ ${ticketPrice}) aproxima a torcida do estádio (+1).`);
  }

  const nextConfidence = Math.max(10, Math.min(99, Math.round(previousConfidence + delta)));
  return {
    value: { confidence: nextConfidence, delta },
    reasons,
  };
}

export function evaluateFanSaleReaction(
  soldPlayer: SimPlayer,
  previousConfidence: number
): DecisionResult<{ confidence: number; delta: number }> {
  const reasons: string[] = [];
  let delta = 0;
  if (soldPlayer.importance === 'Pilar' || soldPlayer.overall >= 82) {
    delta = -7;
    reasons.push(`Venda do ídolo ${soldPlayer.name} causou forte frustração na torcida (-7).`);
  } else if (soldPlayer.overall >= 76) {
    delta = -2;
    reasons.push(`Saída de ${soldPlayer.shortName} dividiu opiniões entre os torcedores (-2).`);
  }
  const nextConfidence = Math.max(10, Math.min(99, Math.round(previousConfidence + delta)));
  return {
    value: { confidence: nextConfidence, delta },
    reasons,
  };
}
