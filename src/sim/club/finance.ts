import type { DecisionResult, SimClub } from '../types';
import type { SeededRng } from '../rng';

export interface GateRevenueResult {
  attendance: number;
  occupancyPct: number;
  ticketPrice: number;
  grossRevenue: number;
}

export type ClubFinancialSituation = 'saudavel' | 'estavel' | 'apertado' | 'endividado' | 'crise';

export interface ClubFinancePlayer {
  weeklyWage: number;
  loanedOut?: boolean;
}

export interface ClubFinanceStaff {
  salaryMonthly: number;
}

export interface ClubFinanceFacilities {
  stadiumLevel: number;
  ctLevel: number;
  medicalLevel: number;
  youthLevel: number;
}

export interface ClubFinanceSubject {
  id: string;
  shortName: string;
  budget: number;
  debt?: number;
  reputation: number;
  fanBase: number;
  stadiumCapacity: number;
  ticketPrice?: number;
  leagueId?: string;
  tier?: 'grande' | 'medio' | 'pequeno';
  players: ClubFinancePlayer[];
  staff?: ClubFinanceStaff[];
  facilities?: ClubFinanceFacilities;
  sponsor?: { name?: string; monthlyIncome: number };
  socioCount?: number;
  clubProfile?: { archetypes?: string[] };
  inCrisis?: boolean;
}

export interface ClubFinanceBooks {
  cash: number;
  debt: number;
  situation: ClubFinancialSituation;
  situationLabel: string;
  weeklyWageBill: number;
  monthlyWageBill: number;
  staffMonthly: number;
  sponsorMonthly: number;
  tvMonthly: number;
  socioMonthly: number;
  expectedGateMonthly: number;
  expectedHomeAttendance: number;
  ticketPrice: number;
  stadiumCapacity: number;
  stadiumOpsMonthly: number;
  debtServiceMonthly: number;
  monthlyRevenue: number;
  monthlyCosts: number;
  operatingResult: number;
  cashRunwayMonths: number;
  creditLimit: number;
}

const SITUATION_LABEL: Record<ClubFinancialSituation, string> = {
  saudavel: 'Saudável',
  estavel: 'Estável',
  apertado: 'Apertado',
  endividado: 'Endividado',
  crise: 'Crise',
};

const DEBT_MONTHLY_RATE = 0.011;
const OVERDRAFT_MONTHLY_RATE = 0.022;
const EXPECTED_HOME_MATCHES_PER_MONTH = 2;

/** Limites de equilíbrio: receitas recorrentes não podem criar crédito infinito. */
export const FINANCE_LIMITS = {
  maxWageShareOfRecurringRevenue: 0.62,
  maxSponsorShareOfTvRevenue: 1.5,
  maxCreditMonthsOfRevenue: 2.5,
  maxOverdraftInterestMonthlyRate: 0.022,
} as const;

function clampTicketPrice(price: number | undefined): number {
  return Math.max(25, Math.min(180, Math.round(price ?? 55)));
}

export function leagueTierFromFinanceSubject(club: Pick<ClubFinanceSubject, 'leagueId' | 'tier'>): 1 | 2 | 3 | 4 {
  const lower = (club.leagueId || '').toLowerCase();
  if (lower.includes('serie-d')) return 4;
  if (lower.includes('serie-c')) return 3;
  if (lower.includes('serie-b')) return 2;
  if (lower.includes('serie-a')) return 1;
  if (club.tier === 'grande') return 1;
  if (club.tier === 'medio') return 2;
  return 3;
}

export function weeklyWageBillOf(players: ClubFinancePlayer[] | undefined): number {
  return (players ?? []).reduce((sum, player) => sum + Math.max(0, player.weeklyWage || 0), 0);
}

export function staffPayrollOf(staff: ClubFinanceStaff[] | undefined): number {
  return (staff ?? []).reduce((sum, member) => sum + Math.max(0, member.salaryMonthly || 0), 0);
}

export function socioCountOf(club: Pick<ClubFinanceSubject, 'socioCount' | 'fanBase' | 'reputation'>): number {
  if (typeof club.socioCount === 'number' && Number.isFinite(club.socioCount)) {
    return Math.max(0, Math.round(club.socioCount));
  }
  return Math.max(0, Math.round((club.fanBase ?? 50) * 450 + (club.reputation ?? 50) * 120));
}

export function socioMonthlyFee(ticketPrice: number | undefined): number {
  return Math.max(12, Math.round(clampTicketPrice(ticketPrice) * 0.85));
}

export function computeSocioMonthlyIncome(club: ClubFinanceSubject): number {
  return socioCountOf(club) * socioMonthlyFee(club.ticketPrice);
}

export function computeTvMonthlyQuota(club: ClubFinanceSubject): number {
  const tier = leagueTierFromFinanceSubject(club);
  if (tier === 1) return Math.round(950_000 + club.reputation * 18_000);
  if (tier === 2) return Math.round(360_000 + club.reputation * 7_500);
  if (tier === 3) return Math.round(160_000 + club.reputation * 3_500);
  return Math.round(75_000 + club.reputation * 1_800);
}

function clampSponsorIncome(monthlyIncome: number, tvMonthly: number): number {
  const safeIncome = Math.max(0, Math.round(monthlyIncome));
  return Math.min(safeIncome, Math.round(tvMonthly * FINANCE_LIMITS.maxSponsorShareOfTvRevenue));
}

function defaultFacilities(club: ClubFinanceSubject): ClubFinanceFacilities {
  if (club.facilities) return club.facilities;
  const level = club.tier === 'grande' ? 3 : club.tier === 'pequeno' ? 1 : 2;
  return {
    stadiumLevel: level,
    ctLevel: level,
    medicalLevel: level,
    youthLevel: club.tier === 'pequeno' ? 2 : level,
  };
}

export function computeStadiumOpsMonthly(club: ClubFinanceSubject): number {
  const fac = defaultFacilities(club);
  return Math.round(
    Math.max(8_000, club.stadiumCapacity) * 5 +
      fac.stadiumLevel * 42_000 +
      fac.ctLevel * 28_000 +
      fac.medicalLevel * 22_000 +
      fac.youthLevel * 16_000
  );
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
  const ticketPrice = clampTicketPrice(homeClub.ticketPrice);

  // Price elasticity: ~55 is baseline, >80 cuts occupancy sharply, <=45 boosts it
  const priceDemand =
    ticketPrice <= 45
      ? 1.1
      : ticketPrice <= 65
        ? 1.0
        : Math.max(0.45, 1 - (ticketPrice - 65) * 0.008);

  const moodDemand = 0.72 + (supporterConfidence / 100) * 0.32;
  const rivalPull = awayClub.reputation >= 80 ? 1.12 : awayClub.reputation <= 70 ? 0.92 : 1.0;
  const fanDemand = 0.88 + (Math.max(1, Math.min(100, homeClub.fanBase)) / 100) * 0.16;
  const variance = rng ? rng.float(0.94, 1.06) : 1.0;

  const occupancy = Math.max(
    0.22,
    Math.min(0.98, 0.58 * priceDemand * moodDemand * rivalPull * fanDemand * variance)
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

function expectedHomeGate(club: ClubFinanceSubject): GateRevenueResult {
  const standInAway = {
    reputation: Math.max(60, club.reputation - 4),
  } as SimClub;
  return computeMatchdayGateRevenue({
    homeClub: club as unknown as SimClub,
    awayClub: standInAway,
    supporterConfidence: club.fanBase,
  }).value;
}

export function deriveClubOpeningDebt(club: ClubFinanceSubject): number {
  if (typeof club.debt === 'number' && Number.isFinite(club.debt)) {
    return Math.max(0, Math.round(club.debt));
  }

  const monthlyWages = weeklyWageBillOf(club.players) * 4;
  const staffMonthly = staffPayrollOf(club.staff);
  const monthlyBurn = monthlyWages + staffMonthly;
  const cash = Number.isFinite(club.budget) ? club.budget : 0;
  const archetypes = club.clubProfile?.archetypes ?? [];
  const indebtedProfile = archetypes.includes('endividado') || Boolean(club.inCrisis);

  if (cash < 0) {
    return Math.round(-cash + monthlyWages * 2);
  }
  if (indebtedProfile) {
    return Math.round(monthlyWages * 5 + staffMonthly);
  }
  if (cash < monthlyWages * 2) {
    return Math.round(monthlyBurn);
  }
  return 0;
}

function classifySituation(books: {
  cash: number;
  debt: number;
  monthlyRevenue: number;
  monthlyCosts: number;
  operatingResult: number;
  debtServiceMonthly: number;
}): ClubFinancialSituation {
  const runway = books.monthlyCosts > 0 ? books.cash / books.monthlyCosts : 99;
  if (books.cash < 0 || runway < 0.35) return 'crise';
  if (
    books.debt > 0 &&
    (books.debt > Math.max(books.cash, books.monthlyRevenue) ||
      books.debtServiceMonthly * 4 > Math.max(0, books.operatingResult) + Math.max(0, books.cash) * 0.15)
  ) {
    return 'endividado';
  }
  if (books.operatingResult < 0 || runway < 1.25) return 'apertado';
  if (runway < 3 || books.debt > 0) return 'estavel';
  return 'saudavel';
}

export function evaluateClubFinanceBooks(club: ClubFinanceSubject): ClubFinanceBooks {
  const weeklyWageBill = weeklyWageBillOf(club.players);
  const monthlyWageBill = weeklyWageBill * 4;
  const staffMonthly = staffPayrollOf(club.staff);
  const tvMonthly = computeTvMonthlyQuota(club);
  const sponsorMonthly = clampSponsorIncome(club.sponsor?.monthlyIncome ?? 0, tvMonthly);
  const socioMonthly = computeSocioMonthlyIncome(club);
  const gate = expectedHomeGate(club);
  const expectedGateMonthly = gate.grossRevenue * EXPECTED_HOME_MATCHES_PER_MONTH;
  const stadiumOpsMonthly = computeStadiumOpsMonthly(club);
  const debt = Math.max(0, Math.round(club.debt ?? deriveClubOpeningDebt(club)));
  const cash = Number.isFinite(club.budget) ? Math.round(club.budget) : 0;
  const debtInterest = Math.round(debt * DEBT_MONTHLY_RATE);
  const overdraftInterest = cash < 0 ? Math.round(-cash * OVERDRAFT_MONTHLY_RATE) : 0;
  const debtServiceMonthly = debtInterest + overdraftInterest;
  const monthlyRevenue = sponsorMonthly + tvMonthly + socioMonthly + expectedGateMonthly;
  const monthlyCosts = monthlyWageBill + staffMonthly + stadiumOpsMonthly + debtServiceMonthly;
  const operatingResult = monthlyRevenue - monthlyCosts;
  const cashRunwayMonths = monthlyCosts > 0 ? cash / monthlyCosts : 99;
  // Crédito cobre no máximo 2,5 meses de receita recorrente e nunca ignora a dívida atual.
  const liquidityCredit = Math.max(0, monthlyRevenue * FINANCE_LIMITS.maxCreditMonthsOfRevenue - debt);
  const wageHeadroom = Math.max(0, monthlyRevenue * FINANCE_LIMITS.maxWageShareOfRecurringRevenue - monthlyWageBill);
  const creditLimit = Math.max(0, Math.round(Math.min(liquidityCredit, wageHeadroom * 3)));
  const situation = classifySituation({
    cash,
    debt,
    monthlyRevenue,
    monthlyCosts,
    operatingResult,
    debtServiceMonthly,
  });

  return {
    cash,
    debt,
    situation,
    situationLabel: SITUATION_LABEL[situation],
    weeklyWageBill,
    monthlyWageBill,
    staffMonthly,
    sponsorMonthly,
    tvMonthly,
    socioMonthly,
    expectedGateMonthly,
    expectedHomeAttendance: gate.attendance,
    ticketPrice: gate.ticketPrice,
    stadiumCapacity: club.stadiumCapacity,
    stadiumOpsMonthly,
    debtServiceMonthly,
    monthlyRevenue,
    monthlyCosts,
    operatingResult,
    cashRunwayMonths,
    creditLimit,
  };
}

export interface MonthlyFinanceSettlement {
  cash: number;
  debt: number;
  sponsorIncome: number;
  tvQuota: number;
  staffPayroll: number;
  operationalCost: number;
  debtServicePaid: number;
  debtServiceCapitalized: number;
}

export function settleMonthlyClubFinances(club: ClubFinanceSubject): MonthlyFinanceSettlement {
  const books = evaluateClubFinanceBooks(club);
  let cash = books.cash + books.sponsorMonthly + books.tvMonthly - books.staffMonthly - books.stadiumOpsMonthly;
  let debt = books.debt;
  const interest = Math.round(debt * DEBT_MONTHLY_RATE) + (cash < 0 ? Math.round(-cash * OVERDRAFT_MONTHLY_RATE) : 0);
  let debtServicePaid = 0;
  let debtServiceCapitalized = 0;

  if (interest > 0) {
    if (cash >= interest) {
      cash -= interest;
      debtServicePaid = interest;
    } else {
      const paid = Math.max(0, cash);
      debtServicePaid = paid;
      debtServiceCapitalized = interest - paid;
      cash -= paid;
      debt += debtServiceCapitalized;
    }
  }

  return {
    cash: Math.round(cash),
    debt: Math.max(0, Math.round(debt)),
    sponsorIncome: books.sponsorMonthly,
    tvQuota: books.tvMonthly,
    staffPayroll: books.staffMonthly,
    operationalCost: books.stadiumOpsMonthly,
    debtServicePaid,
    debtServiceCapitalized,
  };
}

/**
 * Weekly player wages versus membership income derived from sócios and ticket policy.
 * Sponsorship, TV, staff, stadium operations and debt settle on the monthly cycle.
 */
export function computeWeeklyClubFinances(club: SimClub): DecisionResult<{
  wagesOutflow: number;
  commercialInflow: number;
  netWeekly: number;
}> {
  const wagesOutflow = weeklyWageBillOf(club.players);
  const commercialInflow = Math.round(computeSocioMonthlyIncome(club as unknown as ClubFinanceSubject) / 4);
  const netWeekly = commercialInflow - wagesOutflow;

  return {
    value: {
      wagesOutflow,
      commercialInflow,
      netWeekly,
    },
    reasons: [
      `Fluxo semanal ${club.shortName}: sócios +${commercialInflow.toLocaleString('pt-BR')} vs folha do elenco -${wagesOutflow.toLocaleString('pt-BR')}.`,
    ],
  };
}
