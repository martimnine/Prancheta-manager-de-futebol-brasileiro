import {
  deriveDefaultClubProfile,
  findTopTransferTargets,
  getSimPositionGroup,
  selectOpponentLineup,
  type SeededRng,
  type SimClub,
  type SimPlayer,
} from '../sim';
import { computeStandings } from './matchEngine';
import { evaluateBoardObjectives } from './careerGuidance';
import {
  DEFAULT_TRANSFER_CLAUSE_CONFIG,
  makeTransferSettlementId,
  settleSellOnTransfer,
  validReleaseClauseAmount,
} from './transferClauses';
import type {
  AiTransferDecisionEntry,
  Club,
  ClubExtended,
  ClubHistoryRecord,
  CoachHistoryRecord,
  CompetitionState,
  FinanceEntry,
  FormationId,
  GameState,
  LoanAgreement,
  MatchFixture,
  NewsItem,
  OpponentCoachProfile,
  Player,
  PlayerHistoryRecord,
  WorldHistoricalRecord,
  WorldMemoryCategory,
} from './types';

export type WorldMemoryItem = NonNullable<GameState['worldMemory']>[number];

export function appendWorldMemory(
  existing: GameState['worldMemory'] | undefined,
  entry: Omit<WorldMemoryItem, 'kind'> & { kind: WorldMemoryCategory }
): WorldMemoryItem[] {
  const base = existing ? [...existing] : [];
  if (base.some((m) => m.id === entry.id)) return base;
  return [entry, ...base].slice(0, 120);
}

const AI_MANAGER_POOL: Array<{
  name: string;
  formation: FormationId;
  profile: OpponentCoachProfile;
}> = [
  { name: 'Eduardo Baptista', formation: '4-2-3-1', profile: 'equilibrado' },
  { name: 'Cláudio Tencati', formation: '4-4-2', profile: 'reativo' },
  { name: 'Marcelo Cabo', formation: '4-3-3', profile: 'ofensivo' },
  { name: 'Jair Ventura', formation: '5-4-1', profile: 'reativo' },
  { name: 'Thiago Carpini', formation: '4-2-3-1', profile: 'ofensivo' },
  { name: 'Mozart Santos', formation: '4-3-3', profile: 'formador' },
  { name: 'Hélio dos Anjos', formation: '4-4-2', profile: 'equilibrado' },
  { name: 'Fábio Carille', formation: '4-1-4-1', profile: 'reativo' },
  { name: 'Umberto Louzer', formation: '3-5-2', profile: 'reativo' },
  { name: 'Léo Condé', formation: '4-2-2-2', profile: 'equilibrado' },
  { name: 'Guto Ferreira', formation: '4-2-3-1', profile: 'reativo' },
  { name: 'Vagner Mancini', formation: '4-3-3', profile: 'formador' },
];

export function ensureClubHistoryEntry(
  map: Record<string, ClubHistoryRecord>,
  club: Pick<Club, 'id' | 'name'>
): ClubHistoryRecord {
  const existing = map[club.id];
  if (existing) {
    return {
      ...existing,
      clubName: club.name,
      seasons: [...existing.seasons],
    };
  }
  return {
    clubId: club.id,
    clubName: club.name,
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

export function ensurePlayerHistoryEntry(
  map: Record<string, PlayerHistoryRecord>,
  player: Pick<Player, 'id' | 'name' | 'overall'>,
  seasonYear: number
): PlayerHistoryRecord {
  const existing = map[player.id];
  if (existing) {
    return {
      ...existing,
      playerName: player.name,
      previousClubs: [...existing.previousClubs],
      titles: [...existing.titles],
      injuries: [...existing.injuries],
      transfers: [...existing.transfers],
      overallProgression: [...existing.overallProgression],
      seasons: [...existing.seasons],
    };
  }
  return {
    playerId: player.id,
    playerName: player.name,
    previousClubs: [],
    titles: [],
    injuries: [],
    transfers: [],
    overallProgression: [{ season: seasonYear, overall: player.overall }],
    seasons: [],
  };
}

export function recordPlayerTransferHistory(
  playerHistory: Record<string, PlayerHistoryRecord> | undefined,
  params: {
    player: Pick<Player, 'id' | 'name' | 'overall'>;
    season: number;
    day: number;
    fromClub: string;
    toClub: string;
    fee: number;
    kind: 'transfer' | 'loan' | 'free' | 'academy';
  }
): Record<string, PlayerHistoryRecord> {
  return recordPlayerTransferHistoryBatch(playerHistory, [params]);
}

export function recordPlayerTransferHistoryBatch(
  playerHistory: Record<string, PlayerHistoryRecord> | undefined,
  items: ReadonlyArray<{
    player: Pick<Player, 'id' | 'name' | 'overall'>;
    season: number;
    day: number;
    fromClub: string;
    toClub: string;
    fee: number;
    kind: 'transfer' | 'loan' | 'free' | 'academy';
  }>
): Record<string, PlayerHistoryRecord> {
  const next = { ...(playerHistory ?? {}) };
  for (const params of items) {
    const entry = ensurePlayerHistoryEntry(next, params.player, params.season);
    entry.transfers.unshift({
      season: params.season,
      day: params.day,
      fromClub: params.fromClub,
      toClub: params.toClub,
      fee: params.fee,
      kind: params.kind,
    });
    entry.transfers = entry.transfers.slice(0, 30);
    if (params.fromClub && params.fromClub !== 'Agente Livre' && !entry.previousClubs.includes(params.fromClub)) {
      entry.previousClubs.push(params.fromClub);
    }
    next[params.player.id] = entry;
  }
  return next;
}

export function recordPlayerInjuryHistory(
  playerHistory: Record<string, PlayerHistoryRecord> | undefined,
  params: {
    player: Pick<Player, 'id' | 'name' | 'overall'>;
    season: number;
    day: number;
    type: string;
    days: number;
  }
): Record<string, PlayerHistoryRecord> {
  const next = { ...(playerHistory ?? {}) };
  const entry = ensurePlayerHistoryEntry(next, params.player, params.season);
  entry.injuries.unshift({
    season: params.season,
    day: params.day,
    type: params.type,
    days: params.days,
  });
  entry.injuries = entry.injuries.slice(0, 25);
  next[params.player.id] = entry;
  return next;
}

export function recordCoachDecision(
  coachHistory: CoachHistoryRecord | undefined,
  coachName: string,
  userClubName: string,
  params: {
    day: number;
    season: number;
    summary: string;
    formationUsed?: string;
    reputationDelta?: number;
  }
): CoachHistoryRecord {
  const base: CoachHistoryRecord = coachHistory
    ? {
        ...coachHistory,
        clubsManaged: [...coachHistory.clubsManaged],
        formationsUsed: { ...coachHistory.formationsUsed },
        decisionsLog: [...coachHistory.decisionsLog],
        seasons: [...coachHistory.seasons],
      }
    : {
        coachName,
        reputation: 68,
        clubsManaged: [userClubName],
        titles: 0,
        promotions: 0,
        dismissals: 0,
        formationsUsed: {},
        decisionsLog: [],
        seasons: [],
      };

  if (!base.clubsManaged.includes(userClubName)) {
    base.clubsManaged.push(userClubName);
  }
  if (params.formationUsed) {
    base.formationsUsed[params.formationUsed] =
      (base.formationsUsed[params.formationUsed] ?? 0) + 1;
  }
  if (params.reputationDelta) {
    base.reputation = Math.max(40, Math.min(99, base.reputation + params.reputationDelta));
  }
  base.decisionsLog.unshift({
    day: params.day,
    season: params.season,
    summary: params.summary,
  });
  base.decisionsLog = base.decisionsLog.slice(0, 60);
  return base;
}

export function updateHistoryAfterMatches(params: {
  clubs: Array<Club & ClubExtended>;
  playedFixtures: MatchFixture[];
  competitions: CompetitionState[];
  userClubId: string;
  seasonYear: number;
  currentDay: number;
  clubHistory?: Record<string, ClubHistoryRecord>;
  playerHistory?: Record<string, PlayerHistoryRecord>;
  coachHistory?: CoachHistoryRecord;
  historicalRecords?: WorldHistoricalRecord[];
  worldMemory?: GameState['worldMemory'];
  coachName: string;
  injuryEvents?: Array<{ player: Pick<Player, 'id' | 'name' | 'overall'>; type: string; days: number }>;
}): {
  clubHistory: Record<string, ClubHistoryRecord>;
  playerHistory: Record<string, PlayerHistoryRecord>;
  coachHistory: CoachHistoryRecord;
  historicalRecords: WorldHistoricalRecord[];
  worldMemory: WorldMemoryItem[];
} {
  const clubMap = new Map(params.clubs.map((c) => [c.id, c]));
  const clubHistory: Record<string, ClubHistoryRecord> = { ...(params.clubHistory ?? {}) };
  let playerHistory: Record<string, PlayerHistoryRecord> = { ...(params.playerHistory ?? {}) };
  const historicalRecords: WorldHistoricalRecord[] = [...(params.historicalRecords ?? [])];
  let worldMemory: WorldMemoryItem[] = [...(params.worldMemory ?? [])];

  const userClub = clubMap.get(params.userClubId);
  let coachHistory: CoachHistoryRecord = params.coachHistory
    ? {
        ...params.coachHistory,
        clubsManaged: [...params.coachHistory.clubsManaged],
        formationsUsed: { ...params.coachHistory.formationsUsed },
        decisionsLog: [...params.coachHistory.decisionsLog],
        seasons: [...params.coachHistory.seasons],
      }
    : {
        coachName: params.coachName,
        reputation: 68,
        clubsManaged: userClub ? [userClub.name] : [],
        titles: 0,
        promotions: 0,
        dismissals: 0,
        formationsUsed: {},
        decisionsLog: [],
        seasons: [],
      };

  // Track best wins, worst losses, and win streaks per club
  for (const fix of params.playedFixtures) {
    if (!fix.played || fix.homeGoals === null || fix.awayGoals === null) continue;
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;

    const hRec = ensureClubHistoryEntry(clubHistory, home);
    const aRec = ensureClubHistoryEntry(clubHistory, away);
    const margin = Math.abs(fix.homeGoals - fix.awayGoals);
    const scoreStr = `${home.shortName} ${fix.homeGoals}x${fix.awayGoals} ${away.shortName}`;

    if (fix.homeGoals > fix.awayGoals) {
      if (!hRec.bestWin || margin > hRec.bestWin.margin) {
        hRec.bestWin = { label: scoreStr, margin, season: params.seasonYear };
        if (margin >= 4) {
          worldMemory = appendWorldMemory(worldMemory, {
            id: `mem-rec-win-${params.seasonYear}-${home.id}-${fix.id}`,
            day: params.currentDay,
            season: params.seasonYear,
            kind: 'record',
            clubId: home.id,
            summary: `Goleada histórica do ${home.shortName}: ${scoreStr}.`,
          });
        }
      }
      if (!aRec.worstLoss || margin > aRec.worstLoss.margin) {
        aRec.worstLoss = { label: scoreStr, margin, season: params.seasonYear };
      }
    } else if (fix.awayGoals > fix.homeGoals) {
      if (!aRec.bestWin || margin > aRec.bestWin.margin) {
        aRec.bestWin = { label: scoreStr, margin, season: params.seasonYear };
        if (margin >= 4) {
          worldMemory = appendWorldMemory(worldMemory, {
            id: `mem-rec-win-${params.seasonYear}-${away.id}-${fix.id}`,
            day: params.currentDay,
            season: params.seasonYear,
            kind: 'record',
            clubId: away.id,
            summary: `Goleada histórica do ${away.shortName}: ${scoreStr}.`,
          });
        }
      }
      if (!hRec.worstLoss || margin > hRec.worstLoss.margin) {
        hRec.worstLoss = { label: scoreStr, margin, season: params.seasonYear };
      }
    }

    hRec.bestWinStreak = Math.max(hRec.bestWinStreak ?? 0, home.consecutiveWins ?? 0);
    aRec.bestWinStreak = Math.max(aRec.bestWinStreak ?? 0, away.consecutiveWins ?? 0);
    clubHistory[home.id] = hRec;
    clubHistory[away.id] = aRec;

    const isDerby =
      Boolean(home.rivalries?.includes(away.id)) ||
      Boolean(away.rivalries?.includes(home.id)) ||
      (home.state === away.state && (home.id === params.userClubId || away.id === params.userClubId));
    if (isDerby && (fix.homeGoals !== fix.awayGoals || margin === 0)) {
      worldMemory = appendWorldMemory(worldMemory, {
        id: `mem-riv-${params.seasonYear}-${fix.id}`,
        day: params.currentDay,
        season: params.seasonYear,
        kind: 'rivalry',
        clubId: home.id === params.userClubId ? home.id : away.id === params.userClubId ? away.id : home.id,
        summary: `Clássico disputado: ${scoreStr} aquece a rivalidade estadual.`,
      });
    }

    if ((home.consecutiveLosses ?? 0) >= 3 && home.id === params.userClubId) {
      worldMemory = appendWorldMemory(worldMemory, {
        id: `mem-crisis-${params.seasonYear}-d${params.currentDay}-${home.id}`,
        day: params.currentDay,
        season: params.seasonYear,
        kind: 'crisis',
        clubId: home.id,
        summary: `Sequência de ${home.consecutiveLosses} derrotas coloca pressão sobre o ${home.shortName}.`,
      });
    } else if ((away.consecutiveLosses ?? 0) >= 3 && away.id === params.userClubId) {
      worldMemory = appendWorldMemory(worldMemory, {
        id: `mem-crisis-${params.seasonYear}-d${params.currentDay}-${away.id}`,
        day: params.currentDay,
        season: params.seasonYear,
        kind: 'crisis',
        clubId: away.id,
        summary: `Sequência de ${away.consecutiveLosses} derrotas coloca pressão sobre o ${away.shortName}.`,
      });
    }

    if (home.id === params.userClubId || away.id === params.userClubId) {
      const formKey = (userClub?.customSlots?.length ? `${userClub.formation} (Livre)` : userClub?.formation) ?? '4-3-3';
      coachHistory.formationsUsed[formKey] = (coachHistory.formationsUsed[formKey] ?? 0) + 1;
    }
  }

  // Record match injuries (mutates the freshly cloned playerHistory map directly to avoid O(N*K) full-map copies)
  for (const inj of params.injuryEvents ?? []) {
    const entry = ensurePlayerHistoryEntry(playerHistory, inj.player, params.seasonYear);
    entry.injuries.unshift({
      season: params.seasonYear,
      day: params.currentDay,
      type: inj.type,
      days: inj.days,
    });
    entry.injuries = entry.injuries.slice(0, 25);
    playerHistory[inj.player.id] = entry;
  }

  // Record newly finished cup/state competitions into historicalRecords, clubHistory, playerHistory, coachHistory
  for (const comp of params.competitions) {
    if (comp.status !== 'finished' || !comp.championClubId) continue;
    if (comp.type !== 'cup' && comp.type !== 'state') continue;
    const recId = `hist-${comp.id}-${params.seasonYear}`;
    if (historicalRecords.some((r) => r.id === recId)) continue;

    const champ = clubMap.get(comp.championClubId);
    const vice = comp.runnerUpClubId ? clubMap.get(comp.runnerUpClubId) : undefined;
    if (!champ) continue;

    historicalRecords.unshift({
      id: recId,
      season: params.seasonYear,
      competitionId: comp.id,
      competitionName: comp.name,
      winnerClubId: champ.id,
      winnerClubName: champ.name,
      runnerUpClubId: vice?.id,
      runnerUpClubName: vice?.name,
      notes: comp.type === 'cup' ? 'Campeão da Copa Nacional' : `Campeão ${comp.shortName ?? 'Estadual'}`,
    });

    const cRec = ensureClubHistoryEntry(clubHistory, champ);
    cRec.titles += 1;
    cRec.finalsPlayed += 1;
    clubHistory[champ.id] = cRec;

    if (vice) {
      const vRec = ensureClubHistoryEntry(clubHistory, vice);
      vRec.runnerUps += 1;
      vRec.finalsPlayed += 1;
      clubHistory[vice.id] = vRec;
    }

    const titleTag = `${comp.shortName ?? comp.name} ${params.seasonYear}`;
    for (const p of champ.players) {
      const pRec = ensurePlayerHistoryEntry(playerHistory, p, params.seasonYear);
      if (!pRec.titles.includes(titleTag)) {
        pRec.titles.unshift(titleTag);
      }
      playerHistory[p.id] = pRec;
    }

    if (champ.id === params.userClubId) {
      coachHistory.titles += 1;
      coachHistory.reputation = Math.min(99, coachHistory.reputation + (comp.type === 'cup' ? 5 : 2));
      coachHistory.decisionsLog.unshift({
        day: params.currentDay,
        season: params.seasonYear,
        summary: `Conquistou ${comp.name} com o ${champ.name}.`,
      });
    }

    worldMemory = appendWorldMemory(worldMemory, {
      id: `mem-title-${comp.id}-${params.seasonYear}`,
      day: params.currentDay,
      season: params.seasonYear,
      kind: 'title',
      clubId: champ.id,
      summary: `${champ.name} conquistou o título de ${comp.name} (${params.seasonYear}).`,
    });
  }

  return {
    clubHistory,
    playerHistory,
    coachHistory,
    historicalRecords: historicalRecords.slice(0, 120),
    worldMemory,
  };
}

export function snapshotSeasonHistoryBeforeRollover(params: {
  state: GameState;
  promotedIds: Set<string>;
  relegatedIds: Set<string>;
}): {
  clubHistory: Record<string, ClubHistoryRecord>;
  playerHistory: Record<string, PlayerHistoryRecord>;
  coachHistory: CoachHistoryRecord;
  historicalRecords: WorldHistoricalRecord[];
  worldMemory: WorldMemoryItem[];
} {
  const { state, promotedIds, relegatedIds } = params;
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const clubHistory: Record<string, ClubHistoryRecord> = { ...(state.clubHistory ?? {}) };
  const playerHistory: Record<string, PlayerHistoryRecord> = { ...(state.playerHistory ?? {}) };
  const historicalRecords: WorldHistoricalRecord[] = [...(state.historicalRecords ?? [])];
  let worldMemory: WorldMemoryItem[] = [...(state.worldMemory ?? [])];

  const userClub = clubMap.get(state.userClubId) ?? state.clubs[0];
  const coachHistory: CoachHistoryRecord = state.coachHistory
    ? {
        ...state.coachHistory,
        clubsManaged: [...state.coachHistory.clubsManaged],
        formationsUsed: { ...state.coachHistory.formationsUsed },
        decisionsLog: [...state.coachHistory.decisionsLog],
        seasons: [...state.coachHistory.seasons],
      }
    : {
        coachName: state.coach.name,
        reputation: 68,
        clubsManaged: [userClub.name],
        titles: state.trophies?.length ?? 0,
        promotions: 0,
        dismissals: 0,
        formationsUsed: {},
        decisionsLog: [],
        seasons: [],
      };

  const leagueComps = (state.competitions ?? []).filter((c) => c.type === 'league');

  for (const lg of leagueComps) {
    const table = computeStandings(state.clubs, state.fixtures, lg.id, state.competitions);
    if (table.length === 0) continue;

    const leagueClubs = lg.clubIds
      .map((id) => clubMap.get(id))
      .filter((c): c is Club & ClubExtended => Boolean(c));
    const leagueTopScorer = leagueClubs
      .flatMap((c) => c.players)
      .sort((a, b) => b.goals - a.goals || b.averageRating - a.averageRating)[0];

    const champRow = table[0];
    const viceRow = table[1];
    const recId = `hist-${lg.id}-${state.seasonYear}`;
    if (!historicalRecords.some((r) => r.id === recId)) {
      historicalRecords.unshift({
        id: recId,
        season: state.seasonYear,
        competitionId: lg.id,
        competitionName: lg.name,
        winnerClubId: champRow.clubId,
        winnerClubName: champRow.clubName,
        runnerUpClubId: viceRow?.clubId,
        runnerUpClubName: viceRow?.clubName,
        topScorerName: leagueTopScorer?.name,
        topScorerGoals: leagueTopScorer?.goals,
        notes: `${champRow.points} pts (${champRow.won}V ${champRow.drawn}E ${champRow.lost}D)`,
      });
    }

    table.forEach((row, idx) => {
      const club = clubMap.get(row.clubId);
      if (!club) return;
      const pos = idx + 1;
      const isChamp = pos === 1;
      const isVice = pos === 2;
      const isProm = promotedIds.has(club.id);
      const isRel = relegatedIds.has(club.id);

      const clubTopScorer = [...club.players].sort((a, b) => b.goals - a.goals)[0];
      const clubTopAssist = [...club.players].sort((a, b) => b.assists - a.assists)[0];

      const rec = ensureClubHistoryEntry(clubHistory, club);
      if (!rec.seasons.some((s) => s.season === state.seasonYear && s.competitionId === lg.id)) {
        rec.seasons.unshift({
          season: state.seasonYear,
          competitionId: lg.id,
          competitionName: lg.name,
          tier: lg.tier ?? 1,
          position: pos,
          played: row.played,
          won: row.won,
          drawn: row.drawn,
          lost: row.lost,
          goalsFor: row.goalsFor,
          goalsAgainst: row.goalsAgainst,
          points: row.points,
          champion: isChamp,
          runnerUp: isVice,
          promoted: isProm,
          relegated: isRel,
          topScorerName: clubTopScorer?.name,
          topScorerGoals: clubTopScorer?.goals,
          topAssistName: clubTopAssist?.name,
          topAssistCount: clubTopAssist?.assists,
          coachName: club.id === state.userClubId ? state.coach.name : club.managerName,
          finalBudget: club.budget,
        });
      }
      if (isChamp) rec.titles += 1;
      if (isVice) rec.runnerUps += 1;
      if (isProm) rec.promotions += 1;
      if (isRel) rec.relegations += 1;
      if (!rec.pointsRecord || row.points > rec.pointsRecord.points) {
        rec.pointsRecord = {
          points: row.points,
          season: state.seasonYear,
          competitionName: lg.shortName ?? lg.name,
        };
        if (club.id === state.userClubId && row.points >= 65) {
          worldMemory = appendWorldMemory(worldMemory, {
            id: `mem-ptsrec-${lg.id}-${state.seasonYear}`,
            day: state.currentDay,
            season: state.seasonYear,
            kind: 'record',
            clubId: club.id,
            summary: `${club.shortName} alcançou recorde de ${row.points} pontos na ${lg.shortName ?? lg.name}.`,
          });
        }
      }
      clubHistory[club.id] = rec;

      if (isChamp) {
        worldMemory = appendWorldMemory(worldMemory, {
          id: `mem-champ-${lg.id}-${state.seasonYear}`,
          day: state.currentDay,
          season: state.seasonYear,
          kind: 'title',
          clubId: club.id,
          summary: `${club.name} foi campeão da ${lg.shortName ?? lg.name} em ${state.seasonYear}.`,
        });
      }
      if (isProm && club.id === state.userClubId) {
        worldMemory = appendWorldMemory(worldMemory, {
          id: `mem-prom-${lg.id}-${state.seasonYear}-${club.id}`,
          day: state.currentDay,
          season: state.seasonYear,
          kind: 'promotion',
          clubId: club.id,
          summary: `${club.name} conquistou o acesso após grande temporada (${pos}º lugar).`,
        });
      }
      if (isRel && club.id === state.userClubId) {
        worldMemory = appendWorldMemory(worldMemory, {
          id: `mem-rel-${lg.id}-${state.seasonYear}-${club.id}`,
          day: state.currentDay,
          season: state.seasonYear,
          kind: 'relegation',
          clubId: club.id,
          summary: `${club.name} sofreu rebaixamento na ${lg.shortName ?? lg.name} (${pos}º lugar).`,
        });
      }

      if (isChamp) {
        const titleTag = `${lg.shortName ?? lg.name} ${state.seasonYear}`;
        for (const p of club.players) {
          const pRec = ensurePlayerHistoryEntry(playerHistory, p, state.seasonYear);
          if (!pRec.titles.includes(titleTag)) {
            pRec.titles.unshift(titleTag);
          }
          playerHistory[p.id] = pRec;
        }
      }

      if (club.id === state.userClubId) {
        const finalObjectives = evaluateBoardObjectives(state, {
          standingsOverride: table,
          isSeasonEnd: true,
        });
        const objectivesSummary = finalObjectives.map((obj) => ({
          id: obj.id,
          title: obj.title,
          status: obj.status,
          progressLabel: obj.progressLabel,
        }));
        const fulfilledCount = objectivesSummary.filter((o) => o.status === 'cumprido').length;
        const failedCount = objectivesSummary.filter((o) => o.status === 'falhou').length;
        const seasonTitles = (state.trophies ?? [])
          .filter((t) => t.year === state.seasonYear)
          .map((t) => t.title);
        if (isChamp && !seasonTitles.some((t) => t.includes(lg.shortName ?? lg.name))) {
          seasonTitles.push(`Campeão ${lg.shortName ?? lg.name}`);
        }
        if (!coachHistory.seasons.some((s) => s.season === state.seasonYear && s.clubId === club.id)) {
          coachHistory.seasons.unshift({
            season: state.seasonYear,
            clubId: club.id,
            clubName: club.name,
            competitionName: lg.name,
            position: pos,
            points: row.points,
            won: row.won,
            drawn: row.drawn,
            lost: row.lost,
            promoted: isProm,
            relegated: isRel,
            titles: seasonTitles,
            formationUsed: club.formation,
            objectivesSummary,
          });
        }
        if (objectivesSummary.length > 0) {
          const objSummaryText = `Metas ${state.seasonYear} (${club.shortName}): ${fulfilledCount}/${objectivesSummary.length} cumprida(s)${failedCount > 0 ? `, ${failedCount} falhou(aram)` : ''}.`;
          coachHistory.decisionsLog.unshift({
            day: state.currentDay,
            season: state.seasonYear,
            summary: objSummaryText,
          });
          coachHistory.decisionsLog = coachHistory.decisionsLog.slice(0, 60);
          worldMemory = appendWorldMemory(worldMemory, {
            id: `mem-obj-${state.seasonYear}-${club.id}`,
            day: state.currentDay,
            season: state.seasonYear,
            kind: 'key_decision',
            clubId: club.id,
            summary: objSummaryText,
          });
        }
        if (isChamp) {
          coachHistory.titles += 1;
          coachHistory.reputation = Math.min(99, coachHistory.reputation + 6);
        } else if (isProm) {
          coachHistory.promotions += 1;
          coachHistory.reputation = Math.min(99, coachHistory.reputation + 4);
        } else if (isRel) {
          coachHistory.reputation = Math.max(40, coachHistory.reputation - 5);
        } else if (pos <= 4) {
          coachHistory.reputation = Math.min(99, coachHistory.reputation + 2);
        }
      }
    });
  }

  // Snapshot every player's season stats & overall progression
  for (const club of state.clubs) {
    for (const p of club.players) {
      const pRec = ensurePlayerHistoryEntry(playerHistory, p, state.seasonYear);
      if (!pRec.seasons.some((s) => s.season === state.seasonYear && s.clubId === club.id)) {
        pRec.seasons.unshift({
          season: state.seasonYear,
          clubId: club.id,
          clubName: club.name,
          appearances: p.appearances,
          goals: p.goals,
          assists: p.assists,
          yellowCards: p.yellowCards,
          redCards: p.redCards,
          averageRating: p.averageRating,
          overall: p.overall,
          marketValue: p.marketValue,
          weeklyWage: p.weeklyWage,
        });
      }
      if (!pRec.overallProgression.some((o) => o.season === state.seasonYear)) {
        pRec.overallProgression.push({ season: state.seasonYear, overall: p.overall });
      }
      playerHistory[p.id] = pRec;
    }
  }

  if (leagueComps.length > 0 && userClub) {
    const standout = [...userClub.players].sort(
      (a, b) => b.goals * 2 + b.assists + b.averageRating * 2 - (a.goals * 2 + a.assists + a.averageRating * 2)
    )[0];
    if (standout && (standout.goals >= 8 || standout.averageRating >= 7.2)) {
      worldMemory = appendWorldMemory(worldMemory, {
        id: `mem-standout-${state.seasonYear}-${standout.id}`,
        day: state.currentDay,
        season: state.seasonYear,
        kind: 'standout_season',
        clubId: userClub.id,
        playerId: standout.id,
        summary: `${standout.name} brilhou na temporada ${state.seasonYear} (${standout.goals}G, ${standout.assists}A, nota ${standout.averageRating.toFixed(1)}).`,
      });
    }
  }

  return {
    clubHistory,
    playerHistory,
    coachHistory,
    historicalRecords: historicalRecords.slice(0, 120),
    worldMemory,
  };
}

/**
 * Living AI World daily pulse (runs periodically on non-user-match days):
 * - AI clubs sign free agents or trade between AI clubs when they have needs & budget
 * - Underperforming AI clubs replace managers mid-season with realistic tactical shifts
 */
export function runLivingWorldPulse(params: {
  clubs: Array<Club & ClubExtended>;
  freeAgents: Player[];
  fixtures: MatchFixture[];
  competitions: CompetitionState[];
  userClubId: string;
  currentDay: number;
  seasonYear: number;
  news: NewsItem[];
  playerHistory?: Record<string, PlayerHistoryRecord>;
  finances: FinanceEntry[];
  loans?: LoanAgreement[];
  aiTransferLedger?: AiTransferDecisionEntry[];
  worldMemory?: GameState['worldMemory'];
  rng: SeededRng;
}): {
  clubs: Array<Club & ClubExtended>;
  freeAgents: Player[];
  news: NewsItem[];
  playerHistory: Record<string, PlayerHistoryRecord>;
  finances: FinanceEntry[];
  loans: LoanAgreement[];
  aiTransferLedger: AiTransferDecisionEntry[];
  aiTransferLedgerEntries: AiTransferDecisionEntry[];
  worldMemory: WorldMemoryItem[];
} {
  let nextClubs = params.clubs.map((c) => ({ ...c, players: [...c.players] }));
  let nextFreeAgents = [...params.freeAgents];
  const nextNews = [...params.news];
  let nextPlayerHistory = { ...(params.playerHistory ?? {}) };
  let nextFinances = [...params.finances];
  const nextLoans = [...(params.loans ?? [])];
  const ledgerEntries: AiTransferDecisionEntry[] = [];
  let nextWorldMemory: WorldMemoryItem[] = [...(params.worldMemory ?? [])];

  // 1. Periodic AI market activity (every 10 days)
  if (params.currentDay % 10 === 0) {
    const aiClubs = nextClubs.filter((c) => c.id !== params.userClubId);
    if (aiClubs.length >= 2) {
      // A) Free agent signing by an AI club respecting budget, wage ceiling, profile & squad cap (<= 35)
      if (nextFreeAgents.length > 4) {
        const needyClub = aiClubs
          .filter((c) => c.players.length < 27 && c.budget > 1_200_000)
          .sort((a, b) => a.players.length - b.players.length || b.budget - a.budget)[0];

        if (needyClub) {
          const profile = deriveDefaultClubProfile(needyClub as unknown as SimClub);
          const currentWages = needyClub.players.reduce((s, p) => s + p.weeklyWage, 0);
          const sortedFa = [...nextFreeAgents].sort((a, b) => {
            const ageBiasA = profile.archetypes.includes('formador') && a.age <= 23 ? 3 : 0;
            const ageBiasB = profile.archetypes.includes('formador') && b.age <= 23 ? 3 : 0;
            return b.overall + ageBiasB - (a.overall + ageBiasA);
          });
          const candidate = sortedFa.find(
            (fa) =>
              fa.weeklyWage * 6 < needyClub.budget * 0.25 &&
              fa.overall <= needyClub.reputation + 4 &&
              currentWages + fa.weeklyWage <= needyClub.weeklyWageBudget * 1.18
          );
          if (candidate) {
            const signingBonus = Math.round(candidate.weeklyWage * 6);
            needyClub.budget -= signingBonus;
            needyClub.players.push({
              ...candidate,
              contractYears: 2,
              morale: 82,
              status: 'active',
            });
            needyClub.startingIds = selectOpponentLineup(
              needyClub as unknown as SimClub,
              params.rng
            ).value.startingIds;
            nextFreeAgents = nextFreeAgents.filter((f) => f.id !== candidate.id);

            nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
              player: candidate,
              season: params.seasonYear,
              day: params.currentDay,
              fromClub: 'Agente Livre',
              toClub: needyClub.name,
              fee: signingBonus,
              kind: 'free',
            });

            ledgerEntries.push({
              id: `trf-led-fa-${params.currentDay}-${candidate.id}`,
              day: params.currentDay,
              season: params.seasonYear,
              buyerClubId: needyClub.id,
              buyerClubName: needyClub.name,
              buyerShortName: needyClub.shortName,
              sellerClubId: 'free-agents',
              sellerClubName: 'Agentes Livres',
              sellerShortName: 'LIVRE',
              playerId: candidate.id,
              playerName: candidate.name,
              position: candidate.position,
              overall: candidate.overall,
              fee: signingBonus,
              decision: 'accepted',
              reasons: [
                `${needyClub.shortName} reforçou o elenco (${needyClub.players.length}/35) respeitando teto salarial e orçamento.`,
              ],
            });

            if (candidate.overall >= 72) {
              nextNews.unshift({
                id: `news-ai-fa-${params.currentDay}-${candidate.id}`,
                day: params.currentDay,
                category: 'transferencias',
                title: `Mercado: ${needyClub.shortName} fecha com ${candidate.name}`,
                body: `O ${needyClub.name} reforçou seu elenco assinando sem custos de passe com ${candidate.name} (OVR ${candidate.overall}).`,
                read: false,
              });
            }
          }
        }
      }

      // B) AI-to-AI club transfer & loans with profile, needs, wage & roster constraints
      if (params.currentDay % 20 === 0) {
        const buyerPool = aiClubs
          .filter((c) => {
            const prof = deriveDefaultClubProfile(c as unknown as SimClub);
            const minBudget = prof.archetypes.includes('endividado') ? 10_500_000 : 4_500_000;
            return c.budget >= minBudget && c.players.length < 30;
          })
          .sort((a, b) => b.budget - a.budget);
        const sellers = aiClubs.filter((c) => c.players.length >= 21);

        if (buyerPool.length > 0 && sellers.length > 1) {
          const buyer = buyerPool[params.rng.int(0, Math.min(buyerPool.length - 1, 4))];
          const buyerProfile = deriveDefaultClubProfile(buyer as unknown as SimClub);
          const sellerCandidates = sellers.filter((s) => s.id !== buyer.id);
          const seller = sellerCandidates[params.rng.int(0, sellerCandidates.length - 1)];

          if (buyer && seller) {
            const gkCount = seller.players.filter((p) => p.position === 'GK').length;
            const targetSearch = findTopTransferTargets(
              buyer as unknown as SimClub,
              [seller as unknown as SimClub],
              [],
              5
            );
            const topTarget = targetSearch.value.find((t) => t.sellerClubId === seller.id);
            const candidates = seller.players.filter((p) => {
              const buyout = DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release
                ? validReleaseClauseAmount(p.contractClauses?.releaseClauseAmount)
                : undefined;
              const askingPrice = buyout ?? Math.round(p.marketValue * 1.05);
              return (
                (p.position !== 'GK' || gkCount > 2) &&
                p.injuredDays === 0 &&
                !p.loanedOut &&
                p.marketValue > 600_000 &&
                askingPrice <= buyer.budget * 0.45
              );
            });
            const targetFromScout = topTarget
              ? candidates.find((p) => p.id === topTarget.player.id)
              : undefined;
            const chosenTarget =
              targetFromScout ??
              candidates[0] ??
              seller.players.find((p) => p.position !== 'GK' && p.injuredDays === 0);

            if (chosenTarget) {
              const buyout = DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release
                ? validReleaseClauseAmount(chosenTarget.contractClauses?.releaseClauseAmount)
                : undefined;
              const fee = buyout ?? Math.round(chosenTarget.marketValue * 1.05);
              const buyerWages = buyer.players.reduce((s, p) => s + p.weeklyWage, 0);
              const sameGroupCount = buyer.players.filter(
                (p) => getSimPositionGroup(p.position) === getSimPositionGroup(chosenTarget.position)
              ).length;
              const maxSpendRatio = buyerProfile.archetypes.includes('comprador') || buyerProfile.archetypes.includes('rico')
                ? 0.45
                : buyerProfile.archetypes.includes('endividado')
                  ? 0.2
                  : 0.35;

              const rejectionReasons: string[] = [];
              if (seller.players.length <= 19) {
                rejectionReasons.push(`${seller.shortName} bloqueou saída para não ficar abaixo do elenco mínimo.`);
              }
              if (chosenTarget.position === 'GK' && gkCount <= 2) {
                rejectionReasons.push(`${seller.shortName} recusou venda para preservar o mínimo de goleiros.`);
              }
              if (fee > buyer.budget * maxSpendRatio) {
                rejectionReasons.push(
                  `Pedido de R$ ${(fee / 1_000_000).toFixed(1)} mi excedeu o teto de investimento do ${buyer.shortName}.`
                );
              }
              if (buyerWages + chosenTarget.weeklyWage > buyer.weeklyWageBudget * 1.18) {
                rejectionReasons.push(
                  `Salário de ${chosenTarget.shortName} ultrapassaria a margem da folha do ${buyer.shortName}.`
                );
              }
              if (sameGroupCount >= 10) {
                rejectionReasons.push(
                  `${buyer.shortName} desistiu por excesso de concorrência no setor (${chosenTarget.position}).`
                );
              }

              // Check U23 loan opportunity if purchase rejected by fee/budget and seller has depth
              const canLoanInstead =
                rejectionReasons.length > 0 &&
                chosenTarget.age <= 23 &&
                seller.players.length >= 23 &&
                buyer.players.length < 29 &&
                chosenTarget.position !== 'GK' &&
                buyer.budget >= Math.round(chosenTarget.weeklyWage * 4);

              if (canLoanInstead) {
                const loanFee = Math.round(chosenTarget.weeklyWage * 4);
                buyer.budget -= loanFee;
                seller.budget += loanFee;
                seller.players = seller.players.filter((p) => p.id !== chosenTarget.id);
                buyer.players.push({
                  ...chosenTarget,
                  loanedOut: false,
                  morale: 82,
                  status: 'active',
                });
                buyer.startingIds = selectOpponentLineup(buyer as unknown as SimClub, params.rng).value.startingIds;
                seller.startingIds = selectOpponentLineup(seller as unknown as SimClub, params.rng).value.startingIds;
                nextLoans.push({
                  id: `loan-ai-${params.seasonYear}-${params.currentDay}-${chosenTarget.id}`,
                  playerId: chosenTarget.id,
                  playerName: chosenTarget.name,
                  fromClubId: seller.id,
                  toClubId: buyer.id,
                  toClubShort: buyer.shortName,
                  weeksRemaining: 20,
                  feeReceived: loanFee,
                });
                nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
                  player: chosenTarget,
                  season: params.seasonYear,
                  day: params.currentDay,
                  fromClub: seller.name,
                  toClub: buyer.name,
                  fee: loanFee,
                  kind: 'loan',
                });
                ledgerEntries.push({
                  id: `trf-led-loan-${params.currentDay}-${chosenTarget.id}`,
                  day: params.currentDay,
                  season: params.seasonYear,
                  buyerClubId: buyer.id,
                  buyerClubName: buyer.name,
                  buyerShortName: buyer.shortName,
                  sellerClubId: seller.id,
                  sellerClubName: seller.name,
                  sellerShortName: seller.shortName,
                  playerId: chosenTarget.id,
                  playerName: chosenTarget.name,
                  position: chosenTarget.position,
                  overall: chosenTarget.overall,
                  fee: loanFee,
                  decision: 'loan',
                  reasons: [
                    `${seller.shortName} emprestou ${chosenTarget.shortName} (Sub-23) para ganhar rodagem no ${buyer.shortName}.`,
                  ],
                });
              } else if (rejectionReasons.length > 0) {
                ledgerEntries.push({
                  id: `trf-led-rej-${params.currentDay}-${chosenTarget.id}`,
                  day: params.currentDay,
                  season: params.seasonYear,
                  buyerClubId: buyer.id,
                  buyerClubName: buyer.name,
                  buyerShortName: buyer.shortName,
                  sellerClubId: seller.id,
                  sellerClubName: seller.name,
                  sellerShortName: seller.shortName,
                  playerId: chosenTarget.id,
                  playerName: chosenTarget.name,
                  position: chosenTarget.position,
                  overall: chosenTarget.overall,
                  fee,
                  decision: 'rejected',
                  reasons: rejectionReasons,
                });
              } else {
                buyer.budget -= fee;
                seller.budget += fee;
                seller.players = seller.players.filter((p) => p.id !== chosenTarget.id);
                buyer.players.push({
                  ...chosenTarget,
                  contractYears: 3,
                  morale: 84,
                  status: 'active',
                });
                buyer.startingIds = selectOpponentLineup(
                  buyer as unknown as SimClub,
                  params.rng
                ).value.startingIds;
                seller.startingIds = selectOpponentLineup(
                  seller as unknown as SimClub,
                  params.rng
                ).value.startingIds;

                const transferId = makeTransferSettlementId(
                  params.currentDay,
                  chosenTarget.id,
                  seller.id,
                  buyer.id
                );
                const settlement = settleSellOnTransfer({
                  player: chosenTarget,
                  sellerClubId: seller.id,
                  buyerClubId: buyer.id,
                  transferFee: fee,
                  transferId,
                  day: params.currentDay,
                  clubs: nextClubs,
                  finances: nextFinances,
                });
                const principalDebitRef = `transfer:${transferId}:debit`;
                const principalCreditRef = `transfer:${transferId}:credit`;
                const principalEntries: FinanceEntry[] = [
                  {
                    id: `fin-${principalDebitRef}`,
                    day: params.currentDay,
                    label: `Transferência · débito do ${buyer.shortName}: ${chosenTarget.name}`,
                    amount: -fee,
                    clubId: buyer.id,
                    sourceRef: principalDebitRef,
                    category: 'transferencia' as const,
                  },
                  {
                    id: `fin-${principalCreditRef}`,
                    day: params.currentDay,
                    label: `Transferência · crédito ao ${seller.shortName}: ${chosenTarget.name}`,
                    amount: fee,
                    clubId: seller.id,
                    sourceRef: principalCreditRef,
                    category: 'transferencia' as const,
                  },
                ].filter((entry) => !nextFinances.some((existing) => existing.sourceRef === entry.sourceRef));
                nextClubs = settlement.clubs.map((club) =>
                  club.id === buyer.id
                    ? {
                        ...club,
                        players: club.players.map((player) =>
                          player.id === chosenTarget.id ? settlement.player : player
                        ),
                      }
                    : club
                );
                nextFinances = [...principalEntries, ...settlement.finances].slice(0, 60);

                nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
                  player: chosenTarget,
                  season: params.seasonYear,
                  day: params.currentDay,
                  fromClub: seller.name,
                  toClub: buyer.name,
                  fee,
                  kind: 'transfer',
                });

                const reasons = [
                  ...targetSearch.reasons.slice(0, 1),
                  `${buyer.shortName} pagou R$ ${(fee / 1_000_000).toFixed(1)} mi ao ${seller.shortName} dentro da margem de caixa.`,
                ];
                ledgerEntries.push({
                  id: `trf-led-acc-${params.currentDay}-${chosenTarget.id}`,
                  day: params.currentDay,
                  season: params.seasonYear,
                  buyerClubId: buyer.id,
                  buyerClubName: buyer.name,
                  buyerShortName: buyer.shortName,
                  sellerClubId: seller.id,
                  sellerClubName: seller.name,
                  sellerShortName: seller.shortName,
                  playerId: chosenTarget.id,
                  playerName: chosenTarget.name,
                  position: chosenTarget.position,
                  overall: chosenTarget.overall,
                  fee,
                  decision: 'accepted',
                  reasons,
                });

                if (fee >= 6_000_000) {
                  nextWorldMemory = appendWorldMemory(nextWorldMemory, {
                    id: `mem-bigsale-ai-${params.seasonYear}-${params.currentDay}-${chosenTarget.id}`,
                    day: params.currentDay,
                    season: params.seasonYear,
                    kind: 'big_sale',
                    clubId: seller.id,
                    playerId: chosenTarget.id,
                    summary: `${seller.shortName} vendeu ${chosenTarget.name} ao ${buyer.shortName} por R$ ${(fee / 1_000_000).toFixed(1)} mi.`,
                  });
                }

                nextNews.unshift({
                  id: `news-ai-trf-${params.currentDay}-${chosenTarget.id}`,
                  day: params.currentDay,
                  category: 'transferencias',
                  title: `Transferência na liga: ${chosenTarget.name} troca ${seller.shortName} pelo ${buyer.shortName}`,
                  body: `Negócio fechado entre clubes por R$ ${(fee / 1_000_000).toFixed(1)} mi. ${chosenTarget.name} (OVR ${chosenTarget.overall}) já reforça o ${buyer.name}.`,
                  read: false,
                });
              }
            }
          }
        }
      }
    }
  }

  // 2. Periodic AI Manager Churn (after Day 60, every 20 days) — honors clubProfile archetypes
  if (params.currentDay >= 60 && params.currentDay % 20 === 0) {
    const leagues = params.competitions.filter((c) => c.type === 'league');
    for (const lg of leagues) {
      const table = computeStandings(nextClubs, params.fixtures, lg.id, params.competitions);
      if (table.length < 6) continue;
      const bottomZone = table.slice(-3);
      for (const row of bottomZone) {
        if (row.clubId === params.userClubId || row.played < 6) continue;
        const club = nextClubs.find((c) => c.id === row.clubId);
        if (!club) continue;
        const profile = deriveDefaultClubProfile(club as unknown as SimClub);
        const lossThreshold = profile.archetypes.includes('troca_muito_treinador')
          ? 2
          : profile.archetypes.includes('protege_treinador')
            ? 4
            : 3;
        if ((club.consecutiveLosses ?? 0) < lossThreshold) continue;

        const usedNames = new Set(nextClubs.map((c) => c.managerName));
        const replacement =
          AI_MANAGER_POOL.find((m) => !usedNames.has(m.name)) ??
          AI_MANAGER_POOL[params.rng.int(0, AI_MANAGER_POOL.length - 1)];

        const prevManager = club.managerName?.trim() || 'técnico interino';
        club.managerName = replacement.name;
        club.formation = replacement.formation;
        club.coachProfile = replacement.profile;
        club.consecutiveLosses = 0;
        club.startingIds = selectOpponentLineup(
          club as unknown as SimClub,
          params.rng
        ).value.startingIds;

        nextWorldMemory = appendWorldMemory(nextWorldMemory, {
          id: `mem-mgr-ai-${params.seasonYear}-${params.currentDay}-${club.id}`,
          day: params.currentDay,
          season: params.seasonYear,
          kind: 'manager_change',
          clubId: club.id,
          summary: `${club.shortName} trocou o comando (${prevManager} -> ${replacement.name}).`,
        });

        nextNews.unshift({
          id: `news-ai-mgr-${params.currentDay}-${club.id}`,
          day: params.currentDay,
          category: 'competicoes',
          title: `Troca de técnico no ${club.shortName}: sai ${prevManager}, entra ${replacement.name}`,
          body: `Em ${table.findIndex((r) => r.clubId === club.id) + 1}º na ${lg.shortName ?? lg.name}, o ${club.name} aposta no esquema ${replacement.formation} para reagir.`,
          read: false,
        });
        break; // max 1 manager change per league per pulse
      }
    }
  }

  const nextLedger = [...ledgerEntries, ...(params.aiTransferLedger ?? [])].slice(0, 60);

  return {
    clubs: nextClubs,
    freeAgents: nextFreeAgents,
    news: nextNews.slice(0, 45),
    playerHistory: nextPlayerHistory,
    finances: nextFinances,
    loans: nextLoans,
    aiTransferLedger: nextLedger,
    aiTransferLedgerEntries: ledgerEntries,
    worldMemory: nextWorldMemory,
  };
}
