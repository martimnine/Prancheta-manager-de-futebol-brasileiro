import type { DecisionResult, SimClub } from '../types';
import type { SeededRng } from '../rng';

export interface GateRevenueResult {
  attendance: number;
  occupancyPct: number;
  ticketPrice: number;
  grossRevenue: number;
}

/**
 * Ticket price elasticity + club tier + opponent pull determine realistic gate income.
 */
export function computeMatchdayGateRevenue(params: {
  homeClub: SimClub;
  awayClub: SimClub;
  supporterConfidence: number;
  rng?: SeededRng;
}): DecisionResult<GateRevenueResult> {
  const { homeClub, awayClub, supporterConfidence, rng } = params;
  const ticketPrice = Math.max(25, Math.min(180, homeClub.ticketPrice ?? 55));

  // Price elasticity: ~55 is baseline, >80 cuts occupancy sharply, <=45 boosts it
  const priceDemand =
    ticketPrice <= 45
      ? 1.1
      : ticketPrice <= 65
        ? 1.0
        : Math.max(0.45, 1 - (ticketPrice - 65) * 0.008);

  const moodDemand = 0.72 + (supporterConfidence / 100) * 0.32;
  const rivalPull = awayClub.reputation >= 80 ? 1.12 : awayClub.reputation <= 70 ? 0.92 : 1.0;
  const variance = rng ? rng.float(0.94, 1.06) : 1.0;

  const occupancy = Math.max(
    0.25,
    Math.min(0.98, 0.62 * priceDemand * moodDemand * rivalPull * variance)
  );
  const attendance = Math.round(homeClub.stadiumCapacity * occupancy);
  const grossRevenue = attendance * ticketPrice;

  return {
    value: {
      attendance,
      occupancyPct: Math.round(occupancy * 100),
      ticketPrice,
      grossRevenue,
    },
    reasons: [
      `Público de ${attendance.toLocaleString('pt-BR')} (${Math.round(occupancy * 100)}% lotação) a R$ ${ticketPrice} gerou bilheteria de R$ ${grossRevenue.toLocaleString('pt-BR')}.`,
    ],
  };
}

/**
 * Balanced weekly TV/sponsorship revenue vs player wages so clubs stay solvent
 * over 10 automated seasons unless severely mismanaged.
 */
export function computeWeeklyClubFinances(club: SimClub): DecisionResult<{
  wagesOutflow: number;
  commercialInflow: number;
  netWeekly: number;
}> {
  const wagesOutflow = club.players.reduce((s, p) => s + p.weeklyWage, 0);
  const tierBase =
    club.tier === 'grande' ? 1_050_000 : club.tier === 'medio' ? 540_000 : 320_000;
  const repBonus = Math.round(club.reputation * 6_500 + club.fanBase * 3_500);
  const archetypes = club.clubProfile?.archetypes ?? [];
  let profileMult = 1.0;
  if (archetypes.includes('rico')) profileMult += 0.1;
  if (archetypes.includes('torcida_grande')) profileMult += 0.08;
  if (archetypes.includes('pequeno_sustentavel')) profileMult += 0.03;
  if (archetypes.includes('dependente_premiacoes')) profileMult -= 0.04;
  if (archetypes.includes('endividado') && club.budget >= 0) profileMult -= 0.06;

  const commercialInflow = Math.round((tierBase + repBonus) * 0.55 * Math.max(0.85, Math.min(1.22, profileMult)));
  const netWeekly = commercialInflow - wagesOutflow;

  return {
    value: {
      wagesOutflow,
      commercialInflow,
      netWeekly,
    },
    reasons: [
      `Fluxo semanal ${club.shortName}: receitas comerciais +${commercialInflow.toLocaleString('pt-BR')} vs folha -${wagesOutflow.toLocaleString('pt-BR')}.`,
    ],
  };
}
