import { CURRENT_SAVE_VERSION } from './constants';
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

  const normalizedClubs = dedupeClubs(rawSave.clubs ?? []).map((c) => {
    const cleanPlayers = dedupePlayers(c.players ?? []);
    const cleanYouth = dedupePlayers(c.youthAcademy ?? []);
    const validIds = new Set(cleanPlayers.map((p) => p.id));
    const cleanStarters = Array.from(new Set(c.startingIds ?? [])).filter((id) => validIds.has(id));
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
      startingIds: cleanStarters.length === 11 ? cleanStarters : cleanPlayers.slice(0, 11).map((p) => p.id),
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
      staff: c.staff ?? [],
    };
  });

  const cleanFixtures = dedupeFixtures(rawSave.fixtures ?? [], fallbackLeagueId);
  const cleanFreeAgents = dedupePlayers(rawSave.freeAgents ?? []);
  const competitions = buildDefaultCompetitionsFromLegacy(rawSave, normalizedClubs, cleanFixtures);

  const normalizedPresentation = normalizePresentationQueue(rawSave);

  return {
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
    loans: rawSave.loans ?? [],
    staffMarket: rawSave.staffMarket ?? [],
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
  };
}
