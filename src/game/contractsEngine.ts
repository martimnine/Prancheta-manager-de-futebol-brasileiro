import { createSeededRng } from '../sim/rng';
import type {
  Club,
  ContractDeparture,
  ContractRolloverReport,
  GameState,
  LoanAgreement,
  NewsItem,
  Player,
} from './types';

export const MAX_CONTRACT_YEARS = 5;
export const RENEWAL_MORALE_BONUS = 9;
/** Elenco mínimo garantido ao usuário depois das saídas por fim de contrato. */
export const MIN_USER_SQUAD_AFTER_EXPIRY = 16;
export const MAX_FREE_AGENTS = 80;

/** Aposentadoria na virada, sorteada por atleta para que a prévia coincida com o resultado. */
export function willRetireAtRollover(player: Pick<Player, 'id' | 'age' | 'overall'>): boolean {
  if (player.age >= 37) return true;
  if (player.age >= 35 && player.overall <= 66) return createSeededRng(`retire:${player.id}:${player.age}`).chance(0.5);
  return false;
}

export function isContractExpiring(player: Pick<Player, 'contractYears'>): boolean {
  return !(player.contractYears > 1);
}

/** Duração de um contrato novo, usada em contratações e renovações da IA. */
export function newContractYears(age: number): number {
  return age >= 32 ? 2 : 3;
}

export function marketWeeklyWage(marketValue: number): number {
  return Math.round(marketValue * 0.0052 + 4800);
}

function loanedPlayerIds(loans: LoanAgreement[] | undefined): Set<string> {
  return new Set((loans ?? []).filter((l) => !l.buyOptionExercised).map((l) => l.playerId));
}

function duePreContracts(state: GameState, arrivalYear: number) {
  return new Map(
    (state.pendingPreContracts ?? [])
      .filter((d) => !d.settled && d.arrivalSeasonYear <= arrivalYear)
      .map((d) => [d.playerId, d] as const),
  );
}

function toDeparture(state: GameState, player: Player, clubId: string, arrivalYear: number): ContractDeparture {
  const deal = duePreContracts(state, arrivalYear).get(player.id);
  const dest = deal && deal.fromClubId === clubId ? state.clubs.find((c) => c.id === deal.toClubId) : undefined;
  return {
    playerId: player.id,
    playerName: player.name,
    position: player.position,
    age: player.age,
    overall: player.overall,
    weeklyWage: player.weeklyWage,
    destination: dest ? 'pre_contrato' : 'agente_livre',
    ...(dest ? { destinationClubId: dest.id, destinationClubName: dest.name } : {}),
  };
}

const byOverall = (a: { overall: number; playerId: string }, b: { overall: number; playerId: string }) =>
  b.overall - a.overall || a.playerId.localeCompare(b.playerId);

export interface ExpiringContractsPreview {
  departures: ContractDeparture[];
  weeklyWageSaved: number;
  squadSizeAfter: number;
  /** Quantos reforços emergenciais seriam necessários para manter o elenco mínimo. */
  emergencyReinforcementsNeeded: number;
}

/** Prévia de quem deixa o clube do usuário na virada se nada for renovado. */
export function getExpiringContractsPreview(state: GameState): ExpiringContractsPreview {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return { departures: [], weeklyWageSaved: 0, squadSizeAfter: 0, emergencyReinforcementsNeeded: 0 };
  const onLoan = loanedPlayerIds(state.loans);
  const departures = club.players
    .filter((p) => isContractExpiring(p) && !onLoan.has(p.id) && !willRetireAtRollover(p))
    .map((p) => toDeparture(state, p, club.id, state.seasonYear + 1))
    .sort(byOverall);
  const squadSizeAfter = club.players.length - departures.length;
  const floor = Math.min(club.players.length, MIN_USER_SQUAD_AFTER_EXPIRY);
  return {
    departures,
    weeklyWageSaved: departures.reduce((sum, d) => sum + d.weeklyWage, 0),
    squadSizeAfter,
    emergencyReinforcementsNeeded: departures.length > 0 ? Math.max(0, floor - squadSizeAfter) : 0,
  };
}

export function getLastContractRolloverReport(state: GameState): ContractRolloverReport | null {
  return state.lastContractRolloverReport ?? null;
}

// ---------------------------------------------------------------------------
// Renovação pelo usuário
// ---------------------------------------------------------------------------

export interface RenewalEligibility {
  allowed: boolean;
  reason?: string;
  moraleBonus: number;
}

export function getRenewalEligibility(state: GameState, playerId: string): RenewalEligibility {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  const player = club?.players.find((p) => p.id === playerId);
  const deny = (reason: string): RenewalEligibility => ({ allowed: false, reason, moraleBonus: 0 });
  if (!player) return deny('Atleta não pertence ao elenco.');
  if (loanedPlayerIds(state.loans).has(player.id)) return deny(`${player.shortName} está emprestado e não pode renovar.`);
  if ((state.pendingPreContracts ?? []).some((d) => !d.settled && d.playerId === player.id)) {
    return deny(`${player.shortName} já assinou pré-contrato com outro clube.`);
  }
  if (player.lastRenewalSeason === state.seasonYear) {
    return deny(`${player.shortName} já renovou o contrato nesta temporada.`);
  }
  if (player.contractYears >= MAX_CONTRACT_YEARS) {
    return deny(`${player.shortName} já tem o contrato máximo de ${MAX_CONTRACT_YEARS} anos.`);
  }
  return { allowed: true, moraleBonus: player.contractYears <= 2 ? RENEWAL_MORALE_BONUS : 0 };
}

export function applyRenewal(
  player: Player,
  params: { extraYears: number; weeklyWage: number; seasonYear: number; moraleBonus: number },
): Player {
  const extra = Number.isFinite(params.extraYears) ? Math.max(1, Math.round(params.extraYears)) : 1;
  return {
    ...player,
    contractYears: Math.min(MAX_CONTRACT_YEARS, Math.max(0, player.contractYears || 0) + extra),
    weeklyWage: params.weeklyWage,
    lastRenewalSeason: params.seasonYear,
    morale: params.moraleBonus > 0 ? Math.max(player.morale, Math.min(99, player.morale + params.moraleBonus)) : player.morale,
    moralLowDays: params.moraleBonus > 0 ? 0 : player.moralLowDays,
  };
}

// ---------------------------------------------------------------------------
// Virada de temporada
// ---------------------------------------------------------------------------

export interface ContractRolloverPolicy {
  userClubId: string;
  protectedIds: Set<string>;
}

export function buildContractRolloverPolicy(state: GameState): ContractRolloverPolicy {
  return {
    userClubId: state.userClubId,
    protectedIds: new Set([...loanedPlayerIds(state.loans), ...duePreContracts(state, state.seasonYear + 1).keys()]),
  };
}

export function toFreeAgent(player: Player): Player {
  const { contractClauses: _clauses, lastRenewalSeason: _renewal, ...rest } = player;
  return {
    ...rest,
    contractYears: 0,
    status: 'free_agent',
    transferListed: false,
    loanListed: false,
    loanedOut: false,
    individualTraining: undefined,
    positionRetraining: null,
    medicalRiskMode: null,
    playingOnInjection: false,
    consecutiveUnusedMatches: 0,
    moralLowDays: 0,
  };
}

function aiRenewal(player: Player): Player {
  // Novo contrato: o salário se aproxima do valor de mercado, com variação limitada.
  const market = marketWeeklyWage(player.marketValue);
  const wage = Math.round(Math.max(player.weeklyWage * 0.85, Math.min(player.weeklyWage * 1.3, market)));
  return { ...player, contractYears: newContractYears(player.age), weeklyWage: wage };
}

/** Decide o destino dos contratos vencidos de um clube. `players` já envelhecidos. */
export function settleClubContracts(
  club: Club,
  players: Player[],
  policy: ContractRolloverPolicy,
): { kept: Player[]; released: Player[]; renewed: number } {
  const isUser = club.id === policy.userClubId;
  const ranked = [...players].sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id));
  const core = new Set(ranked.slice(0, Math.max(14, Math.ceil(players.length * 0.7))).map((p) => p.id));
  const maxAiReleases = Math.max(0, Math.min(2, players.length - 20));
  const aiRelease = new Set<string>();
  if (!isUser) {
    for (const p of [...ranked].reverse()) {
      if (aiRelease.size >= maxAiReleases) break;
      if (p.contractYears > 0 || policy.protectedIds.has(p.id) || core.has(p.id)) continue;
      if (p.position === 'GK' || (p.age <= 23 && p.potential >= p.overall + 6)) continue;
      aiRelease.add(p.id);
    }
  }

  const kept: Player[] = [];
  const released: Player[] = [];
  let renewed = 0;
  for (const p of players) {
    if (p.contractYears > 0) kept.push(p);
    else if (policy.protectedIds.has(p.id)) kept.push({ ...p, contractYears: 1 });
    else if (isUser || aiRelease.has(p.id)) released.push(p);
    else {
      kept.push(aiRenewal(p));
      renewed++;
    }
  }
  return { kept, released, renewed };
}

/** Escolhe no mercado um substituto compatível para um clube da IA. */
export function pickAiReplacement(pool: Player[], club: Club, position: Player['position']): Player | undefined {
  const target = club.reputation - 6;
  return pool
    .filter((p) => p.position === position && p.age <= 33 && p.overall >= target - 8 && p.overall <= target + 6)
    .sort((a, b) => Math.abs(a.overall - target) - Math.abs(b.overall - target) || a.id.localeCompare(b.id))[0];
}

export function signAiFreeAgent(player: Player): Player {
  return { ...player, status: 'active', contractYears: newContractYears(player.age), morale: 80 };
}

export function capFreeAgents(pool: Player[], keepIds: Set<string>): Player[] {
  if (pool.length <= MAX_FREE_AGENTS) return pool;
  const keep = pool.filter((p) => keepIds.has(p.id));
  const rest = pool
    .filter((p) => !keepIds.has(p.id))
    .sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, MAX_FREE_AGENTS - keep.length));
  return [...keep, ...rest];
}

export interface ContractRolloverOutcome {
  userReleased: Player[];
  emergencyIds: string[];
  aiRenewals: number;
  aiReleases: number;
}

/** Grava o relatório da virada e remove pendências de quem saiu. */
export function applyContractRolloverReport(
  before: GameState,
  rolled: GameState,
  outcome: ContractRolloverOutcome,
): GameState {
  const club = before.clubs.find((c) => c.id === before.userClubId);
  const after = rolled.clubs.find((c) => c.id === before.userClubId);
  if (!club || !after) return rolled;

  const original = new Map(club.players.map((p) => [p.id, p]));
  const departures = outcome.userReleased.map((p) =>
    toDeparture(before, original.get(p.id) ?? p, club.id, rolled.seasonYear),
  );
  for (const deal of duePreContracts(before, rolled.seasonYear).values()) {
    const p = original.get(deal.playerId);
    const moved = rolled.clubs.find((c) => c.id === deal.toClubId)?.players.some((x) => x.id === deal.playerId);
    if (p && moved && deal.fromClubId === club.id) departures.push(toDeparture(before, p, club.id, rolled.seasonYear));
  }
  departures.sort(byOverall);

  const report: ContractRolloverReport = {
    fromSeasonYear: before.seasonYear,
    toSeasonYear: rolled.seasonYear,
    clubId: club.id,
    clubName: club.name,
    departures,
    weeklyWageSaved: departures.reduce((sum, d) => sum + d.weeklyWage, 0),
    emergencyReinforcements: after.players
      .filter((p) => outcome.emergencyIds.includes(p.id))
      .map((p) => ({ playerId: p.id, playerName: p.name, position: p.position })),
    squadSizeAfter: after.players.length,
    aiRenewals: outcome.aiRenewals,
    aiReleases: outcome.aiReleases,
  };
  if (departures.length === 0) return { ...rolled, lastContractRolloverReport: report };

  const gone = new Set(departures.map((d) => d.playerId));
  const news: NewsItem = {
    id: `news-contracts-${rolled.seasonYear}-${club.id}`,
    day: 1,
    category: 'transferencias',
    title: `${departures.length} atleta(s) deixam o ${club.shortName} no fim do contrato`,
    body: `Saíram: ${departures.map((d) => d.playerName).join(', ')}.`,
    read: false,
  };
  return {
    ...rolled,
    lastContractRolloverReport: report,
    conversations: (rolled.conversations ?? []).filter((c) => c.resolved || !gone.has(c.playerId)),
    activePromises: (rolled.activePromises ?? []).filter((p) => p.status !== 'ativa' || !gone.has(p.playerId)),
    news: [...rolled.news, news],
  };
}

/** Saves antigos: atletas com contrato zerado ganham um ano de carência. Idempotente. */
export function grantContractGrace(player: Player): Player {
  return player.contractYears >= 1 ? player : { ...player, contractYears: 1 };
}

export function migrateContracts(state: GameState): GameState {
  return {
    ...state,
    lastContractRolloverReport: state.lastContractRolloverReport ?? null,
    clubs: state.clubs.map((c) =>
      c.players.some((p) => !(p.contractYears >= 1)) ? { ...c, players: c.players.map(grantContractGrace) } : c,
    ),
    loans: (state.loans ?? []).map((loan) => {
      const withSnap = loan as LoanAgreement & { playerSnapshot?: Player };
      return withSnap.playerSnapshot && !(withSnap.playerSnapshot.contractYears >= 1)
        ? ({ ...withSnap, playerSnapshot: grantContractGrace(withSnap.playerSnapshot) } as LoanAgreement)
        : loan;
    }),
  };
}
