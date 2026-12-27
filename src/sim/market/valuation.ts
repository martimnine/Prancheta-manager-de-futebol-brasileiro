import type { SimPlayer } from '../types';

/**
 * Market valuation formula from IA_DO_GAME.md:
 * overall curve * age factor * potential factor * form factor * contract years factor.
 */
export function computeSimMarketValue(player: SimPlayer): number {
  const ovrBase = Math.max(8, player.overall - 48);
  const curve = Math.pow(ovrBase, 2.32) * 1900;

  const ageFactor =
    player.age <= 20
      ? 1.32
      : player.age <= 23
        ? 1.25
        : player.age <= 26
          ? 1.12
          : player.age <= 29
            ? 0.96
            : player.age <= 32
              ? 0.72
              : 0.45;

  const potentialDiff = Math.max(0, player.potential - player.overall);
  const potentialFactor = 1 + Math.min(0.45, potentialDiff * 0.032);
  const formFactor = 0.90 + (Math.max(40, Math.min(99, player.form)) - 40) / 59 * 0.20;
  const contractFactor =
    player.contractYears <= 1
      ? 0.76
      : player.contractYears === 2
        ? 0.95
        : player.contractYears === 3
          ? 1.04
          : 1.12;

  return Math.max(85_000, Math.round(curve * ageFactor * potentialFactor * formFactor * contractFactor));
}

export function estimateFairWeeklyWage(overall: number, age: number): number {
  const ovrBase = Math.max(8, overall - 48);
  const baseVal = Math.pow(ovrBase, 2.32) * 1900;
  const agePrem = age >= 26 && age <= 31 ? 1.1 : age <= 20 ? 0.72 : 0.95;
  return Math.max(2500, Math.round(baseVal * 0.0052 * agePrem + 3800));
}
