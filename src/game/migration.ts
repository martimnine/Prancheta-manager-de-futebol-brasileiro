import { CURRENT_SAVE_VERSION } from './constants';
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
  DataProfileId,
  GameState,
  MatchFixture,
  Player,
  PlayerHistoryRecord,
} from './types';
import { normalizePresentationQueue } from './presentationQueue';
import { deriveDefaultAiCoachDetails, deriveDefaultClubProfile } from '../sim';
import { deriveClubOpeningDebt } from '../sim/club/finance';
import { ensureCareerSocialFeed } from './socialNetwork';
import { rewriteStockCareerNews } from './careerNews';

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

export function repairClubStartingIds(players: Player[], requestedIds: string[]): string[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  const isAvailable = (p: Player) => !isUnavailableForStartingXi(p);
  const available = players.filter(isAvailable);
  const selected: Player[] = [];
  const add = (p: Player | undefined) => {
    if (p && !selected.some((item) => item.id === p.id)) selected.push(p);
  };

  for (const id of requestedIds) {
    const player = byId.get(id);
    if (player && isAvailable(player)) add(player);
  }
  const goalkeeper = available.find((p) => p.position === 'GK');
  if (goalkeeper && !selected.some((p) => p.position === 'GK')) selected.unshift(goalkeeper);
  for (const player of available) {
    if (selected.length >= 11) break;
    add(player);
  }
  for (const player of players) {
    if (selected.length >= 11) break;
    add(player);
  }
  return selected.slice(0, 11).map((p) => p.id);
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
  const leagueFixtures = fixtures.filter((f) => (f.competitionId ?? leagueId) === leagueId);
  const leagueClubIds = clubs
    .filter((c) => !c.leagueId || c.leagueId === leagueId)
    .map((c) => c.id);
  const finalClubIds = leagueClubIds.length > 0 ? leagueClubIds : clubs.map((c) => c.id);
  const isSerieA = leagueId.includes('serie-a');

  return [
    {
      id: leagueId,
      name: rawSave.leagueName || (isSerieA ? 'Liga Nacional Série A 2026' : 'Liga Nacional Série B 2026'),
      shortName: isSerieA ? 'Série A' : 'Série B',
      type: 'league',
      tier: isSerieA ? 1 : 2,
      season: rawSave.seasonYear,
      clubIds: finalClubIds,
      fixtures: leagueFixtures,
      rules: {
        rounds: rawSave.totalRounds,
        homeAndAway: true,
        promotedCount: isSerieA ? 0 : 4,
        relegatedCount: isSerieA ? 4 : 0,
        tiebreakers: ['points', 'won', 'goalDiff', 'goalsFor', 'h2h'],
      },
      prizeTable: isSerieA
        ? { '1': 18_000_000, '2': 14_500_000, '3': 12_000_000, '4': 10_000_000 }
        : { '1': 7_500_000, '2': 6_000_000, '3': 5_000_000, '4': 4_200_000 },
      status: rawSave.seasonFinished ? 'finished' : 'active',
    },
  ];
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

/**
 * Safely migrates any legacy save (v1.0..v1.4 or unversioned) to CURRENT_SAVE_VERSION ('2.0')
 * without resetting career progress, losing fixtures/trophies, or duplicating clubs/players.
 */
export function migrateGameState(rawSave: GameState): GameState {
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

  const sanitizePlayerName = (p: Player): Player => {
    if (!isPlaceholderPersonName(p.name)) return p;
    const fixed = repairPlaceholderName(p.name, p.id, usedPersonNames);
    return {
      ...p,
      name: fixed,
      shortName: formatShortPersonName(fixed),
    };
  };

  const normalizedClubs = dedupeClubs(rawSave.clubs ?? []).map((c) => {
    const cleanPlayers = dedupePlayers(c.players ?? []).map(sanitizePlayerName);
    const cleanYouth = dedupePlayers(c.youthAcademy ?? []).map(sanitizePlayerName);
    const validIds = new Set(cleanPlayers.map((p) => p.id));
    const cleanStarters = Array.from(new Set(c.startingIds ?? [])).filter((id) => validIds.has(id));
    const cleanStaff = (c.staff ?? []).map((st) =>
      isPlaceholderPersonName(st.name)
        ? { ...st, name: repairPlaceholderName(st.name, st.id, usedPersonNames) }
        : st
    );
    return {
      ...c,
      leagueId: c.leagueId || fallbackLeagueId,
      cohesion: c.cohesion ?? 78,
      width: c.width ?? 'normal',
      ticketPrice: c.ticketPrice ?? 55,
      badgePattern: c.badgePattern ?? 'vertical',
      badgeShape: c.badgeShape ?? 'cut_corner',
      tier: c.tier ?? (c.reputation >= 78 ? 'grande' : c.reputation >= 71 ? 'medio' : 'pequeno'),
      rivalries: c.rivalries ?? [],
      customSlots: c.customSlots ?? null,
      startingIds: repairClubStartingIds(cleanPlayers, cleanStarters),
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
  const cleanFreeAgents = dedupePlayers(rawSave.freeAgents ?? []).map(sanitizePlayerName);
  const cleanStaffMarket = (rawSave.staffMarket ?? []).map((st) =>
    isPlaceholderPersonName(st.name)
      ? { ...st, name: repairPlaceholderName(st.name, st.id, usedPersonNames) }
      : st
  );
  const competitions = buildDefaultCompetitionsFromLegacy(rawSave, normalizedClubs, cleanFixtures);

  const normalizedPresentation = normalizePresentationQueue(rawSave);

  const migrated: GameState = {
    ...rawSave,
    version: CURRENT_SAVE_VERSION,
    slotKey: rawSave.slotKey ?? 'auto',
    dataProfile,
    dataPackId:
      rawSave.dataPackId ??
      (dataProfile === 'private-real' ? 'private-real-pack' : 'prancheta-fictional-2026'),
    dataPackName:
      rawSave.dataPackName ??
      (dataProfile === 'private-real'
        ? 'Base Real Privada Importada'
        : 'Universo Fictício Prancheta 2026'),
    clubs: normalizedClubs,
    fixtures: cleanFixtures,
    competitions,
    freeAgents: cleanFreeAgents,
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
    nationalTeams: rawSave.nationalTeams ?? [],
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
  const nextIds = repairClubStartingIds(club.players, club.startingIds ?? []);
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
