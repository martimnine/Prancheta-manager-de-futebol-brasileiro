const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/**
 * Valuation base calibrada para o mercado brasileiro/europeu.
 * A curva é exponencial para evitar que OVR 85+ seja precificado como um
 * titular comum, sem transformar jogadores de OVR médio em ativos irreais.
 */
export function computeBaselineMarketValue(overall: number, age: number): number {
  const rating = clamp(Math.round(overall), 45, 96);
  if (rating < 84) {
    const legacyAgeFactor = age <= 23 ? 1.25 : 0.92;
    return Math.max(
      85_000,
      Math.round(((Math.max(49, rating) - 48) ** 2.32) * 1900 * legacyAgeFactor),
    );
  }
  const ageFactor =
    age <= 20
      ? 1.32
      : age <= 23
        ? 1.2
        : age <= 26
          ? 1.08
          : age <= 29
            ? 0.96
            : age <= 32
              ? 0.76
              : age <= 35
                ? 0.56
                : 0.38;
  const qualityCurve = 150_000 * Math.pow(1.17, rating - 50);
  return Math.max(85_000, Math.round(qualityCurve * ageFactor));
}

/** Piso semanal para impedir que craques internacionais sejam contratados por
 * luvas e salários de jogador de rotação quando chegam sem clube. */
export function computeMinimumEliteWeeklyWage(overall: number, age: number): number {
  const rating = Math.round(overall);
  const base =
    rating >= 92 ? 1_600_000
      : rating >= 89 ? 1_150_000
        : rating >= 86 ? 780_000
          : rating >= 83 ? 480_000
            : rating >= 80 ? 270_000
              : 0;
  if (base <= 0) return 0;
  const ageFactor = age >= 36 ? 0.5 : age >= 33 ? 0.68 : age >= 31 ? 0.84 : 1;
  return Math.round(base * ageFactor / 1_000) * 1_000;
}

export function computeBaselineWeeklyWage(
  overall: number,
  age: number,
  isYouth = false,
): number {
  const value = computeBaselineMarketValue(overall, age);
  const calculated = Math.round(value * 0.0052 + (isYouth ? 1_800 : 4_800));
  return Math.max(
    calculated,
    Math.round(computeMinimumEliteWeeklyWage(overall, age)),
  );
}
