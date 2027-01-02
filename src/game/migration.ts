import { CURRENT_SAVE_VERSION } from './constants';
import {
  appendCareerEventLog,
  createCareerEventLogEntry,
  normalizeCareerEventLog,
} from './careerEventLog';
import {
  CURRENT_RULE_VERSION,
  resolveSaveEnvelopeMetadata,
} from './saveMetadata';
import {
  formatShortPersonName,
  isPlaceholderPersonName,
  repairPlaceholderName,
} from './nameGenerator';
import type {
  Club,
  ClubExtended,
  ClubHistoryRecord,
  CoachHistoryRecord,
  CompetitionState,
  CustomTacticSlot,
  DataProfileId,
  FormationId,
  GameState,
  MatchFixture,
  Player,
  PlayerHistoryRecord,
  PlayerPosition,
} from './types';
import { normalizePresentationQueue } from './presentationQueue';
import { deriveDefaultAiCoachDetails, deriveDefaultClubProfile, SIM_FORMATION_SLOTS } from '../sim';
import { calculateOverall } from './playerOverall';
import { deriveClubOpeningDebt } from '../sim/club/finance';
import { ensureCareerSocialFeed } from './socialNetwork';
import { rewriteStockCareerNews } from './careerNews';
import { canonicalizeNationality } from './nationalTeamsEngine';
import { generateDefaultStaffMarket } from './worldGenerator';
import { getFictional2027ClubById, needsLegacyFictionalClubRepair } from '../data/packs/fictionalWorld2027';

function dedupePlayers(players: Player[]): Player[] {
  const seen = new Set<string>();
  const out: Player[] = [];
  for (const p of players) {
    if (!p || typeof p.id !== 'string' || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}

function dedupeClubs(clubs: Array<Club & ClubExtended>): Array<Club & ClubExtended> {
  const seen = new Set<string>();
  const out: Array<Club & ClubExtended> = [];
  for (const c of clubs) {
    if (!c || typeof c.id !== 'string' || seen.has(c.id)) continue;
    seen.add(c.id);
    out.push(c);
  }
  return out;
}

function dedupeFixtures(fixtures: MatchFixture[], fallbackCompId: string): MatchFixture[] {
  const seen = new Set<string>();
  const out: MatchFixture[] = [];
  for (const f of fixtures) {
    if (!f || typeof f.id !== 'string' || seen.has(f.id)) continue;
    seen.add(f.id);
    out.push({
      ...f,
      competitionId: f.competitionId ?? fallbackCompId,
    });
  }
  return out;
}

export function isUnavailableForStartingXi(player: Player): boolean {
  return (
    (player.injuredDays ?? 0) > 0 ||
    (player.suspensionMatches ?? 0) > 0 ||
    player.status === 'injured' ||
    player.status === 'suspended'
  );
}

function positionGroup(pos: PlayerPosition): 'GK' | 'DEF' | 'MID' | 'FWD' {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 'MID';
  return 'FWD';
}

function replacementScore(player: Player, slot: PlayerPosition): number {
  const samePos = player.position === slot ? 300 : 0;
  const sameGroup = positionGroup(player.position) === positionGroup(slot) ? 120 : 0;
  const gkPenalty = slot !== 'GK' && player.position === 'GK' ? -400 : 0;
  const missingGkPenalty = slot === 'GK' && player.position !== 'GK' ? -400 : 0;
  return samePos + sameGroup + gkPenalty + missingGkPenalty + player.overall;
}

function formationSlots(
  formation?: FormationId,
  customSlots?: CustomTacticSlot[] | null
): PlayerPosition[] {
  if (Array.isArray(customSlots) && customSlots.length === 11) {
    return customSlots.map((slot) => slot.role);
  }
  return SIM_FORMATION_SLOTS[formation ?? '4-3-3'] ?? SIM_FORMATION_SLOTS['4-3-3'];
}

export function repairClubStartingIds(
  players: Player[],
  requestedIds: string[],
  formation?: FormationId,
  customSlots?: CustomTacticSlot[] | null
): string[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  const isAvailable = (p: Player) => !isUnavailableForStartingXi(p);
  const slots = formationSlots(formation, customSlots);
  const selected: Array<Player | undefined> = Array.from({ length: 11 }, () => undefined);
  const used = new Set<string>();

  requestedIds.slice(0, 11).forEach((id, index) => {
    const player = byId.get(id);
    if (player && isAvailable(player) && !used.has(player.id)) {
      selected[index] = player;
      used.add(player.id);
    }
  });

  const pickBest = (slot: PlayerPosition, pool: Player[]) => {
    let best: Player | undefined;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const player of pool) {
      if (used.has(player.id)) continue;
      const score = replacementScore(player, slot);
      if (score > bestScore) {
        best = player;
        bestScore = score;
      }
    }
    return best;
  };

  for (let index = 0; index < 11; index++) {
    if (selected[index]) continue;
    const available = players.filter(isAvailable);
    const chosen = pickBest(slots[index] ?? 'CM', available) ?? pickBest(slots[index] ?? 'CM', players);
    if (!chosen) continue;
    selected[index] = chosen;
    used.add(chosen.id);
  }

  return selected.filter((player): player is Player => Boolean(player)).map((player) => player.id);
}

function buildDefaultCompetitionsFromLegacy(
  rawSave: GameState,
  clubs: Array<Club & ClubExtended>,
  fixtures: MatchFixture[]
): CompetitionState[] {
  if (Array.isArray(rawSave.competitions) && rawSave.competitions.length > 0) {
    return rawSave.competitions.map((comp) => ({
      ...comp,
      fixtures: dedupeFixtures(comp.fixtures ?? [], comp.id),
      clubIds: Array.from(new Set(comp.clubIds ?? [])),
      prizeTable: comp.prizeTable ?? {},
      rules: comp.rules ?? {},
    }));
  }

  const leagueId = rawSave.leagueId || 'br-serie-a-2026';
  const distinctCompIds = new Set<string>([leagueId]);
  for (const f of fixtures) {
    if (f.competitionId) distinctCompIds.add(f.competitionId);
  }

  const reconstructed: CompetitionState[] = [];
  for (const compId of distinctCompIds) {
    const compFixtures = fixtures.filter((f) => (f.competitionId ?? leagueId) === compId);
    const fixtureClubIds = Array.from(
      new Set(compFixtures.flatMap((f) => [f.homeClubId, f.awayClubId]))
    );
    const byLeague = clubs.filter((c) => c.leagueId === compId).map((c) => c.id);
    const finalClubIds =
      byLeague.length > 0
        ? byLeague
        : fixtureClubIds.length > 0
          ? fixtureClubIds
          : clubs.map((c) => c.id);
    const lower = compId.toLowerCase();
    const isCup = lower.includes('copa');
    const isState = lower.startsWith('est-');
    const isContinental = lower.includes('continental') || lower.includes('-sul-');
    const isFriendly = lower.includes('amistoso');
    const isSerieA = lower.includes('serie-a');
    const isSerieB = lower.includes('serie-b');
    const isSerieC = lower.includes('serie-c');
    const isSerieD = lower.includes('serie-d');
    const tier: 1 | 2 | 3 | 4 = isSerieD ? 4 : isSerieC ? 3 : isSerieB ? 2 : 1;
    const type: CompetitionState['type'] = isFriendly
      ? 'friendly'
      : isContinental
        ? 'continental'
        : isCup
          ? 'cup'
          : isState
            ? 'state'
            : 'league';
    const allPlayed = compFixtures.length > 0 && compFixtures.every((f) => f.played);

    reconstructed.push({
      id: compId,
      name:
        compId === leagueId && rawSave.leagueName
          ? rawSave.leagueName
          : isCup
            ? `Copa Nacional ${rawSave.seasonYear}`
            : isState
              ? `Campeonato Estadual ${rawSave.seasonYear}`
              : isContinental
                ? `Copa Continental ${rawSave.seasonYear}`
                : isSerieA
                  ? `Liga Nacional Série A ${rawSave.seasonYear}`
                  : isSerieB
                    ? `Liga Nacional Série B ${rawSave.seasonYear}`
                    : `Competição ${compId}`,
      shortName: isCup ? 'Copa' : isState ? 'Estadual' : isSerieA ? 'Série A' : isSerieB ? 'Série B' : compId,
      type,
      tier,
      season: rawSave.seasonYear,
      clubIds: finalClubIds,
      fixtures: compFixtures,
      rules:
        type === 'league'
          ? {
              rounds: compId === leagueId ? rawSave.totalRounds : Math.max(1, (finalClubIds.length - 1) * 2),
              homeAndAway: true,
              promotedCount: tier > 1 ? 4 : 0,
              relegatedCount: tier < 4 ? 4 : 0,
              tiebreakers: ['points', 'won', 'goalDiff', 'goalsFor', 'h2h'],
            }
          : { extraTimeOnDraw: true, penaltiesOnDraw: true },
      prizeTable:
        type === 'league'
          ? isSerieA
            ? { '1': 18_000_000, '2': 14_500_000, '3': 12_000_000, '4': 10_000_000 }
            : { '1': 7_500_000, '2': 6_000_000, '3': 5_000_000, '4': 4_200_000 }
          : {},
      status: rawSave.seasonFinished || allPlayed ? 'finished' : 'active',
    });
  }
  return reconstructed;
}

function buildInitialClubHistory(
  clubs: Array<Club & ClubExtended>,
  existing?: Record<string, ClubHistoryRecord>
): Record<string, ClubHistoryRecord> {
  const out: Record<string, ClubHistoryRecord> = { ...(existing ?? {}) };
  for (const c of clubs) {
    if (!out[c.id]) {
      out[c.id] = {
        clubId: c.id,
        clubName: c.name,
        titles: 0,
        runnerUps: 0,
        promotions: 0,
        relegations: 0,
        finalsPlayed: 0,
        bestWin: null,
        worstLoss: null,
        pointsRecord: null,
        bestWinStreak: 0,
        seasons: [],
      };
    }
  }
  return out;
}

function buildInitialPlayerHistory(
  clubs: Array<Club & ClubExtended>,
  freeAgents: Player[],
  seasonYear: number,
  existing?: Record<string, PlayerHistoryRecord>
): Record<string, PlayerHistoryRecord> {
  const out: Record<string, PlayerHistoryRecord> = { ...(existing ?? {}) };
  for (const club of clubs) {
    for (const p of club.players) {
      if (!out[p.id]) {
        out[p.id] = {
          playerId: p.id,
          playerName: p.name,
          previousClubs: [],
          titles: [],
          injuries: [],
          transfers: [],
          overallProgression: [{ season: seasonYear, overall: p.overall }],
          seasons: [],
        };
      } else if (isPlaceholderPersonName(out[p.id].playerName)) {
        out[p.id] = { ...out[p.id], playerName: p.name };
      }
    }
  }
  for (const fa of freeAgents) {
    if (!out[fa.id]) {
      out[fa.id] = {
        playerId: fa.id,
        playerName: fa.name,
        previousClubs: [],
        titles: [],
        injuries: [],
        transfers: [],
        overallProgression: [{ season: seasonYear, overall: fa.overall }],
        seasons: [],
      };
    } else if (isPlaceholderPersonName(out[fa.id].playerName)) {
      out[fa.id] = { ...out[fa.id], playerName: fa.name };
    }
  }
  return out;
}

function buildInitialCoachHistory(rawSave: GameState): CoachHistoryRecord {
  const userClub = rawSave.clubs.find((c) => c.id === rawSave.userClubId) ?? rawSave.clubs[0];
  if (rawSave.coachHistory) {
    return rawSave.coachHistory;
  }
  return {
    coachName: rawSave.coach?.name ?? 'Treinador',
    reputation: userClub ? Math.max(55, Math.min(85, userClub.reputation - 8)) : 65,
    clubsManaged: userClub ? [userClub.name] : [],
    titles: (rawSave.trophies ?? []).length,
    promotions: 0,
    dismissals: 0,
    formationsUsed: userClub ? { [userClub.formation]: 1 } : {},
    decisionsLog: [],
    seasons: [],
  };
}

export class SaveMigrationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`Save corrompido rejeitado na migração: ${issues.join(' | ')}`);
    this.name = 'SaveMigrationError';
    this.issues = issues;
  }
}

/**
 * Validates raw persisted save payloads against structurally impossible corruptions
 * before migration so corrupted saves are explicitly rejected instead of silently wiped.
 */
export function validateRawSaveForMigration(rawSave: unknown): {
  ok: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!rawSave || typeof rawSave !== 'object' || Array.isArray(rawSave)) {
    return { ok: false, errors: ['Save inválido: estrutura raiz não é um objeto.'] };
  }

  const candidate = rawSave as Record<string, unknown>;

  if (!Array.isArray(candidate.clubs) || candidate.clubs.length === 0) {
    errors.push('Save corrompido: lista de clubes ausente ou vazia.');
  } else {
    const validClubIds = new Set<string>();
    for (let i = 0; i < candidate.clubs.length; i++) {
      const club = candidate.clubs[i] as Record<string, unknown> | null | undefined;
      if (!club || typeof club !== 'object' || typeof club.id !== 'string' || !club.id.trim()) {
        errors.push(`Save corrompido: clube no índice ${i} sem identificador válido.`);
        continue;
      }
      validClubIds.add(club.id);
      if (club.budget !== undefined && (typeof club.budget !== 'number' || !Number.isFinite(club.budget))) {
        errors.push(`Save corrompido: orçamento não finito no clube ${club.id}.`);
      }
      if (club.players !== undefined && !Array.isArray(club.players)) {
        errors.push(`Save corrompido: elenco do clube ${club.id} não é uma lista.`);
      }
    }

    if (typeof candidate.userClubId !== 'string' || !candidate.userClubId.trim()) {
      errors.push('Save corrompido: userClubId ausente ou inválido.');
    } else if (!validClubIds.has(candidate.userClubId)) {
      errors.push(`Save corrompido: clube do usuário (${candidate.userClubId}) inexistente no save.`);
    }
  }

  if (
    typeof candidate.seasonYear !== 'number' ||
    !Number.isFinite(candidate.seasonYear) ||
    !Number.isInteger(candidate.seasonYear) ||
    candidate.seasonYear < 1900 ||
    candidate.seasonYear > 3000
  ) {
    errors.push(`Save corrompido: seasonYear inválido (${String(candidate.seasonYear)}).`);
  }

  if (
    typeof candidate.currentDay !== 'number' ||
    !Number.isFinite(candidate.currentDay) ||
    candidate.currentDay < 0
  ) {
    errors.push(`Save corrompido: currentDay inválido (${String(candidate.currentDay)}).`);
  }

  if (candidate.fixtures !== undefined && !Array.isArray(candidate.fixtures)) {
    errors.push('Save corrompido: fixtures não é uma lista válida.');
  }

  if (
    candidate.saveMetadata !== undefined &&
    candidate.saveMetadata !== null &&
    (typeof candidate.saveMetadata !== 'object' || Array.isArray(candidate.saveMetadata))
  ) {
    errors.push('Save corrompido: saveMetadata inválido.');
  } else if (candidate.saveMetadata && typeof candidate.saveMetadata === 'object') {
    const meta = candidate.saveMetadata as Record<string, unknown>;
    if (
      meta.globalSeed !== undefined &&
      (typeof meta.globalSeed !== 'number' || !Number.isFinite(meta.globalSeed) || meta.globalSeed <= 0)
    ) {
      errors.push('Save corrompido: saveMetadata.globalSeed inválido.');
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Non-throwing wrapper around migrateGameState that preserves explicit corruption errors.
 */
export function tryMigrateGameState(
  rawSave: unknown
): { ok: true; state: GameState } | { ok: false; errors: string[] } {
  const precheck = validateRawSaveForMigration(rawSave);
  if (!precheck.ok) {
    return { ok: false, errors: precheck.errors };
  }
  try {
    return { ok: true, state: migrateGameState(rawSave as GameState) };
  } catch (err) {
    if (err instanceof SaveMigrationError) {
      return { ok: false, errors: err.issues };
    }
    return {
      ok: false,
      errors: [err instanceof Error ? err.message : 'Falha inesperada ao migrar save.'],
    };
  }
}

/**
 * Safely migrates any legacy save (v1.0..v1.4 or unversioned) to CURRENT_SAVE_VERSION ('2.0')
 * without resetting career progress, losing fixtures/trophies, or duplicating clubs/players.
 * Rejects structurally corrupted saves explicitly via SaveMigrationError instead of silently wiping them.
 */
export function migrateGameState(rawSave: GameState): GameState {
  const precheck = validateRawSaveForMigration(rawSave);
  if (!precheck.ok) {
    throw new SaveMigrationError(precheck.errors);
  }

  const fallbackLeagueId = rawSave.leagueId || 'br-serie-a-2026';
  const dataProfile: DataProfileId = rawSave.dataProfile ?? 'fictional';

  const usedPersonNames = new Set<string>();
  const registerKnownNames = (players: Player[]) => {
    for (const p of players) {
      if (p?.name && !isPlaceholderPersonName(p.name)) usedPersonNames.add(p.name);
    }
  };
  for (const c of rawSave.clubs ?? []) {
    registerKnownNames(c.players ?? []);
    registerKnownNames(c.youthAcademy ?? []);
    for (const st of c.staff ?? []) {
      if (st?.name && !isPlaceholderPersonName(st.name)) usedPersonNames.add(st.name);
    }
  }
  registerKnownNames(rawSave.freeAgents ?? []);
  for (const st of rawSave.staffMarket ?? []) {
    if (st?.name && !isPlaceholderPersonName(st.name)) usedPersonNames.add(st.name);
  }

  const sanitizePlayerName = (p: Player, nationality: string): Player => {
    if (isPlaceholderPersonName(p.name)) {
      const fixed = repairPlaceholderName(p.name, p.id, usedPersonNames, {
        country: nationality,
        position: p.position,
      });
      return {
        ...p,
        name: fixed,
        shortName: formatShortPersonName(fixed),
      };
    }
    if (typeof p.shortName === 'string' && isPlaceholderPersonName(p.shortName)) {
      return {
        ...p,
        shortName: formatShortPersonName(p.name),
      };
    }
    return p;
  };

  const finiteOr = (val: unknown, fallback: number, min?: number, max?: number): number => {
    const num = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
    const lo = min !== undefined ? Math.max(min, num) : num;
    return max !== undefined ? Math.min(max, lo) : lo;
  };

  const sanitizePlayer = (rawP: Player, fallbackCountry = 'Brasil'): Player => {
    const safeNationality = canonicalizeNationality(rawP.nationality, fallbackCountry);
    const p = sanitizePlayerName(rawP, safeNationality);
    // Saves antigos guardavam o overall sorteado: ele passa a ser recalculado
    // dos atributos salvos (fonte única de verdade), sem tocar nos atributos.
    const storedOverall = Math.round(finiteOr(p.overall, 68, 1, 99));
    const calculated = p.attributes ? calculateOverall(p.position, p.attributes) : storedOverall;
    const safeOverall = Number.isFinite(calculated) && calculated > 0 ? calculated : storedOverall;
    // O potencial nunca pode ficar abaixo do overall recalculado (o overall
    // pode ter subido alguns pontos ao derivar dos atributos salvos).
    const storedPotential = Math.round(finiteOr(p.potential, Math.max(safeOverall, 68), 1, 99));
    const safePotential = Math.max(safeOverall, Math.min(97, storedPotential));
    return {
      ...p,
      nationality: safeNationality,
      age: Math.round(finiteOr(p.age, 24, 15, 50)),
      overall: safeOverall,
      potential: safePotential,
      stamina: Math.round(finiteOr(p.stamina, 85, 0, 100)),
      morale: Math.round(finiteOr(p.morale, 75, 0, 100)),
      form: Math.round(finiteOr(p.form, 70, 0, 100)),
      weeklyWage: Math.max(0, Math.round(finiteOr(p.weeklyWage, 15_000, 0))),
      marketValue: Math.max(0, Math.round(finiteOr(p.marketValue, 500_000, 0))),
      contractYears: Math.max(0, Math.round(finiteOr(p.contractYears, 2, 0))),
      injuredDays: Math.max(0, Math.round(finiteOr(p.injuredDays, 0, 0))),
      suspensionMatches: Math.max(0, Math.round(finiteOr(p.suspensionMatches, 0, 0))),
      goals: Math.max(0, Math.round(finiteOr(p.goals, 0, 0))),
      assists: Math.max(0, Math.round(finiteOr(p.assists, 0, 0))),
      appearances: Math.max(0, Math.round(finiteOr(p.appearances, 0, 0))),
      averageRating: Number(finiteOr(p.averageRating, 6.7, 3.0, 10.0).toFixed(1)),
    };
  };

  const normalizedClubs = dedupeClubs(rawSave.clubs ?? []).map((rawClub) => {
    const repairedSeed = needsLegacyFictionalClubRepair(rawClub) ? getFictional2027ClubById(rawClub.id) : undefined;
    const c = repairedSeed
      ? {
          ...rawClub,
          name: repairedSeed.name,
          shortName: repairedSeed.shortName,
          city: repairedSeed.city,
          state: repairedSeed.state,
          stadium: repairedSeed.stadium,
          stadiumCapacity: repairedSeed.stadiumCapacity,
          colors: repairedSeed.colors,
        }
      : rawClub;
    const safeClubCountry = canonicalizeNationality(c.country, 'Brasil');
    const cleanPlayers = dedupePlayers(c.players ?? []).map((p) => sanitizePlayer(p, safeClubCountry));
    const cleanYouth = dedupePlayers(c.youthAcademy ?? []).map((p) => sanitizePlayer(p, safeClubCountry));
    const validIds = new Set(cleanPlayers.map((p) => p.id));
    const cleanStarters = Array.from(new Set(c.startingIds ?? [])).filter((id) => validIds.has(id));
    const cleanStaff = (c.staff ?? []).map((st) =>
      isPlaceholderPersonName(st.name)
        ? { ...st, name: repairPlaceholderName(st.name, st.id, usedPersonNames) }
        : st
    );
    const safeRep = Math.round(finiteOr(c.reputation, 70, 1, 100));
    const safeCohesion = Math.round(finiteOr(c.cohesion, 78, 0, 100));
    const safeFanBase = Math.round(finiteOr(c.fanBase, 70, 1, 100));
    const safeTicket = Math.round(finiteOr(c.ticketPrice, 55, 10, 300));
    const safeWageBudget = Math.max(
      0,
      Math.round(
        finiteOr(
          c.weeklyWageBudget,
          Math.round(cleanPlayers.reduce((sum, pl) => sum + pl.weeklyWage, 0) * 1.18),
          0
        )
      )
    );
    return {
      ...c,
      country: safeClubCountry,
      leagueId: c.leagueId || fallbackLeagueId,
      reputation: safeRep,
      fanBase: safeFanBase,
      cohesion: safeCohesion,
      weeklyWageBudget: safeWageBudget,
      width: c.width ?? 'normal',
      ticketPrice: safeTicket,
      badgePattern: c.badgePattern ?? 'vertical',
      badgeShape: c.badgeShape ?? 'cut_corner',
      tier: c.tier ?? (safeRep >= 78 ? 'grande' : safeRep >= 71 ? 'medio' : 'pequeno'),
      rivalries: c.rivalries ?? [],
      customSlots: c.customSlots ?? null,
      startingIds: repairClubStartingIds(cleanPlayers, cleanStarters, c.formation, c.customSlots),
      players: cleanPlayers,
      youthAcademy: cleanYouth,
      freeKickTakerId: c.freeKickTakerId ?? c.penaltyTakerId ?? cleanPlayers[0]?.id ?? null,
      cornerTakerId: c.cornerTakerId ?? cleanPlayers[1]?.id ?? null,
      facilities: c.facilities ?? {
        stadiumLevel: c.tier === 'grande' ? 3 : 2,
        ctLevel: c.tier === 'grande' ? 3 : 2,
        medicalLevel: 2,
        youthLevel: 2,
      },
      sponsor: c.sponsor ?? {
        name: c.tier === 'grande' ? 'Banco do Vale' : 'Energia Sul',
        monthlyIncome: c.tier === 'grande' ? 2_200_000 : c.tier === 'medio' ? 1_200_000 : 750_000,
        remainingMonths: 10,
      },
      socioCount: c.socioCount ?? Math.round((c.fanBase ?? 70) * 420),
      staff: cleanStaff,
      clubProfile: deriveDefaultClubProfile({
        ...c,
        tier: c.tier ?? (c.reputation >= 78 ? 'grande' : c.reputation >= 71 ? 'medio' : 'pequeno'),
        youthAcademy: cleanYouth,
      } as unknown as Parameters<typeof deriveDefaultClubProfile>[0]),
      aiCoachDetails: deriveDefaultAiCoachDetails({
        ...c,
        tier: c.tier ?? (c.reputation >= 78 ? 'grande' : c.reputation >= 71 ? 'medio' : 'pequeno'),
      } as unknown as Parameters<typeof deriveDefaultAiCoachDetails>[0]),
      debt:
        typeof c.debt === 'number' && Number.isFinite(c.debt)
          ? Math.max(0, Math.round(c.debt))
          : deriveClubOpeningDebt({
              ...c,
              players: cleanPlayers,
              staff: cleanStaff,
              clubProfile: deriveDefaultClubProfile({
                ...c,
                tier: c.tier ?? (c.reputation >= 78 ? 'grande' : c.reputation >= 71 ? 'medio' : 'pequeno'),
                youthAcademy: cleanYouth,
              } as unknown as Parameters<typeof deriveDefaultClubProfile>[0]),
            }),
    };
  });

  const cleanFixtures = dedupeFixtures(rawSave.fixtures ?? [], fallbackLeagueId);
  const cleanFreeAgents = dedupePlayers(rawSave.freeAgents ?? []).map((p) => sanitizePlayer(p, 'Brasil'));
  const existingStaffMarket = (rawSave.staffMarket ?? []).map((st) =>
    isPlaceholderPersonName(st.name)
      ? { ...st, name: repairPlaceholderName(st.name, st.id, usedPersonNames) }
      : st
  );
  const cleanStaffMarket =
    existingStaffMarket.length >= 6
      ? existingStaffMarket
      : (() => {
          let seed =
            ((rawSave.seasonYear ?? 2026) * 2654435761 +
              (rawSave.currentDay ?? 1) * 97 +
              normalizedClubs.length * 31) >>>
            0;
          const staffRng = () => {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
          };
          return [
            ...existingStaffMarket,
            ...generateDefaultStaffMarket(
              staffRng,
              usedPersonNames,
              15 - existingStaffMarket.length,
              'stm-mig'
            ),
          ];
        })();
  const competitions = buildDefaultCompetitionsFromLegacy(rawSave, normalizedClubs, cleanFixtures);

  const normalizedPresentation = normalizePresentationQueue(rawSave);
  const previousMigrationCount = Array.isArray(rawSave.saveMetadata?.migrationHistory)
    ? rawSave.saveMetadata.migrationHistory.length
    : 0;
  const resolvedDataPackId =
    rawSave.dataPackId ??
    (dataProfile === 'private-real' ? 'private-real-pack' : 'prancheta-fictional-2026');
  const saveMetadata = resolveSaveEnvelopeMetadata(
    {
      ...rawSave,
      dataPackId: resolvedDataPackId,
      leagueId: fallbackLeagueId,
    },
    {
      targetFormatVersion: CURRENT_SAVE_VERSION,
      ruleVersion: CURRENT_RULE_VERSION,
    }
  );

  let careerEventLog = normalizeCareerEventLog(rawSave.careerEventLog);
  if (saveMetadata.migrationHistory.length > previousMigrationCount) {
    const latestMigration =
      saveMetadata.migrationHistory[saveMetadata.migrationHistory.length - 1];
    careerEventLog = appendCareerEventLog(
      careerEventLog,
      createCareerEventLogEntry({
        day: saveMetadata.updatedDay,
        season: rawSave.seasonYear,
        type: 'migration_applied',
        entityId: saveMetadata.careerId,
        origin: 'migration',
        consequence: `Save migrado de ${latestMigration.fromVersion} para ${latestMigration.toVersion}.`,
        ruleVersion: saveMetadata.ruleVersion,
        seed: saveMetadata.globalSeed,
        sourceCommand: 'migrate_save',
      })
    );
  }

  const migrated: GameState = {
    ...rawSave,
    version: CURRENT_SAVE_VERSION,
    slotKey: rawSave.slotKey ?? 'auto',
    saveMetadata,
    careerEventLog,
    dataProfile,
    dataPackId: resolvedDataPackId,
    dataPackName:
      rawSave.dataPackName ??
      (dataProfile === 'private-real'
        ? 'Base Real Privada Importada'
        : 'Universo Fictício Prancheta 2026'),
    clubs: normalizedClubs,
    coach: rawSave.coach
      ? {
          ...rawSave.coach,
          nationality: canonicalizeNationality(rawSave.coach.nationality, 'Brasil'),
        }
      : rawSave.coach,
    fixtures: cleanFixtures,
    competitions,
    freeAgents: cleanFreeAgents,
    finances: Array.isArray(rawSave.finances) ? rawSave.finances : [],
    news: Array.isArray(rawSave.news) ? rawSave.news : [],
    objectives: Array.isArray(rawSave.objectives) ? rawSave.objectives : [],
    boardConfidence: Math.round(finiteOr(rawSave.boardConfidence, 70, 0, 100)),
    supporterConfidence: Math.round(finiteOr(rawSave.supporterConfidence, 70, 0, 100)),
    conversations: rawSave.conversations ?? [],
    trophies: rawSave.trophies ?? [],
    historicalRecords: rawSave.historicalRecords ?? [],
    clubHistory: buildInitialClubHistory(normalizedClubs, rawSave.clubHistory),
    playerHistory: buildInitialPlayerHistory(
      normalizedClubs,
      cleanFreeAgents,
      rawSave.seasonYear,
      rawSave.playerHistory
    ),
    coachHistory: buildInitialCoachHistory(rawSave),
    careerMode: rawSave.careerMode ?? 'club',
    regionId: rawSave.regionId ?? 'brasil',
    userNationalTeamId: rawSave.userNationalTeamId ?? null,
    nationalTeams: (rawSave.nationalTeams ?? []).map((nt) => ({
      ...nt,
      country: canonicalizeNationality(nt.country, 'Brasil'),
    })),
    internationalFixtures: rawSave.internationalFixtures ?? [],
    awardsHistory: rawSave.awardsHistory ?? [],
    worldRankings: rawSave.worldRankings ?? undefined,
    recentMediaHistory: rawSave.recentMediaHistory ?? [],
    worldMemory: Array.isArray(rawSave.worldMemory) ? rawSave.worldMemory : [],
    aiTransferLedger: Array.isArray(rawSave.aiTransferLedger) ? rawSave.aiTransferLedger : [],
    loans: rawSave.loans ?? [],
    staffMarket: cleanStaffMarket,
    ultimatumRemaining: rawSave.ultimatumRemaining ?? null,
    boardAlertActive: rawSave.boardAlertActive ?? rawSave.boardConfidence < 35,
    pendingPresentationEvents: normalizedPresentation.pendingPresentationEvents,
    completedPresentationEventIds: normalizedPresentation.completedPresentationEventIds,
    youthScoutAssignments: Array.isArray(rawSave.youthScoutAssignments)
      ? rawSave.youthScoutAssignments
      : [],
    youthScoutReports: Array.isArray(rawSave.youthScoutReports)
      ? rawSave.youthScoutReports
      : [],
    onboardingProgress:
      rawSave.onboardingProgress ??
      (rawSave.currentDay > 21 && rawSave.lastMatchId ? { mastered: true } : undefined),
  };

  return rewriteStockCareerNews({
    ...migrated,
    socialFeed: ensureCareerSocialFeed(migrated),
  });
}

export function repairUnavailableUserStarters(state: GameState): GameState {
  const club = state.clubs.find((item) => item.id === state.userClubId);
  if (!club) return state;
  const nextIds = repairClubStartingIds(
    club.players,
    club.startingIds ?? [],
    club.formation,
    club.customSlots
  );
  const currentIds = club.startingIds ?? [];
  if (
    nextIds.length === currentIds.length &&
    nextIds.every((id, index) => id === currentIds[index])
  ) {
    return state;
  }
  return {
    ...state,
    clubs: state.clubs.map((item) =>
      item.id === club.id ? { ...item, startingIds: nextIds } : item
    ),
  };
}

export function userStartingIdsDiffer(left: GameState, right: GameState): boolean {
  const leftClub = left.clubs.find((item) => item.id === left.userClubId);
  const rightClub = right.clubs.find((item) => item.id === right.userClubId);
  const leftIds = leftClub?.startingIds ?? [];
  const rightIds = rightClub?.startingIds ?? [];
  return leftIds.length !== rightIds.length || leftIds.some((id, index) => id !== rightIds[index]);
}
