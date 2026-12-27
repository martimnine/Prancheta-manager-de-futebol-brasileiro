import { selectOpponentLineup, type SeededRng, type SimClub } from '../sim';
import { computeStandings } from './matchEngine';
import {
  DEFAULT_TRANSFER_CLAUSE_CONFIG,
  makeTransferSettlementId,
  settleSellOnTransfer,
  validReleaseClauseAmount,
} from './transferClauses';
import type {
  Club,
  ClubExtended,
  ClubHistoryRecord,
  CoachHistoryRecord,
  CompetitionState,
  FinanceEntry,
  FormationId,
  GameState,
  MatchFixture,
  NewsItem,
  OpponentCoachProfile,
  Player,
  PlayerHistoryRecord,
  WorldHistoricalRecord,
} from './types';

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
  const next = { ...(playerHistory ?? {}) };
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
  coachName: string;
  injuryEvents?: Array<{ player: Pick<Player, 'id' | 'name' | 'overall'>; type: string; days: number }>;
}): {
  clubHistory: Record<string, ClubHistoryRecord>;
  playerHistory: Record<string, PlayerHistoryRecord>;
  coachHistory: CoachHistoryRecord;
  historicalRecords: WorldHistoricalRecord[];
} {
  const clubMap = new Map(params.clubs.map((c) => [c.id, c]));
  const clubHistory: Record<string, ClubHistoryRecord> = { ...(params.clubHistory ?? {}) };
  let playerHistory: Record<string, PlayerHistoryRecord> = { ...(params.playerHistory ?? {}) };
  const historicalRecords: WorldHistoricalRecord[] = [...(params.historicalRecords ?? [])];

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
      }
      if (!aRec.worstLoss || margin > aRec.worstLoss.margin) {
        aRec.worstLoss = { label: scoreStr, margin, season: params.seasonYear };
      }
    } else if (fix.awayGoals > fix.homeGoals) {
      if (!aRec.bestWin || margin > aRec.bestWin.margin) {
        aRec.bestWin = { label: scoreStr, margin, season: params.seasonYear };
      }
      if (!hRec.worstLoss || margin > hRec.worstLoss.margin) {
        hRec.worstLoss = { label: scoreStr, margin, season: params.seasonYear };
      }
    }

    hRec.bestWinStreak = Math.max(hRec.bestWinStreak ?? 0, home.consecutiveWins ?? 0);
    aRec.bestWinStreak = Math.max(aRec.bestWinStreak ?? 0, away.consecutiveWins ?? 0);
    clubHistory[home.id] = hRec;
    clubHistory[away.id] = aRec;

    if (home.id === params.userClubId || away.id === params.userClubId) {
      const formKey = (userClub?.customSlots?.length ? `${userClub.formation} (Livre)` : userClub?.formation) ?? '4-3-3';
      coachHistory.formationsUsed[formKey] = (coachHistory.formationsUsed[formKey] ?? 0) + 1;
    }
  }

  // Record match injuries
  for (const inj of params.injuryEvents ?? []) {
    playerHistory = recordPlayerInjuryHistory(playerHistory, {
      player: inj.player,
      season: params.seasonYear,
      day: params.currentDay,
      type: inj.type,
      days: inj.days,
    });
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
  }

  return {
    clubHistory,
    playerHistory,
    coachHistory,
    historicalRecords: historicalRecords.slice(0, 120),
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
} {
  const { state, promotedIds, relegatedIds } = params;
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const clubHistory: Record<string, ClubHistoryRecord> = { ...(state.clubHistory ?? {}) };
  const playerHistory: Record<string, PlayerHistoryRecord> = { ...(state.playerHistory ?? {}) };
  const historicalRecords: WorldHistoricalRecord[] = [...(state.historicalRecords ?? [])];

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
      }
      clubHistory[club.id] = rec;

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

  return {
    clubHistory,
    playerHistory,
    coachHistory,
    historicalRecords: historicalRecords.slice(0, 120),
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
  rng: SeededRng;
}): {
  clubs: Array<Club & ClubExtended>;
  freeAgents: Player[];
  news: NewsItem[];
  playerHistory: Record<string, PlayerHistoryRecord>;
  finances: FinanceEntry[];
} {
  let nextClubs = params.clubs.map((c) => ({ ...c, players: [...c.players] }));
  let nextFreeAgents = [...params.freeAgents];
  const nextNews = [...params.news];
  let nextPlayerHistory = { ...(params.playerHistory ?? {}) };
  let nextFinances = [...params.finances];

  // 1. Periodic AI market activity (every 10 days)
  if (params.currentDay % 10 === 0) {
    const aiClubs = nextClubs.filter((c) => c.id !== params.userClubId);
    if (aiClubs.length >= 2) {
      // A) Free agent signing by an AI club needing squad depth
      if (nextFreeAgents.length > 4) {
        const needyClub = aiClubs
          .filter((c) => c.players.length < 27 && c.budget > 1_200_000)
          .sort((a, b) => a.players.length - b.players.length || b.budget - a.budget)[0];

        if (needyClub) {
          const sortedFa = [...nextFreeAgents].sort((a, b) => b.overall - a.overall);
          const candidate = sortedFa.find(
            (fa) => fa.weeklyWage * 6 < needyClub.budget * 0.25 && fa.overall <= needyClub.reputation + 4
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

      // B) AI-to-AI club transfer when a wealthy AI club targets a starter/rotation player
      if (params.currentDay % 20 === 0) {
        const richBuyers = aiClubs.filter((c) => c.budget >= 8_000_000 && c.players.length < 28);
        const sellers = aiClubs.filter((c) => c.players.length >= 22);
        if (richBuyers.length > 0 && sellers.length > 1) {
          const buyer = richBuyers[params.rng.int(0, richBuyers.length - 1)];
          const sellerPool = sellers.filter((s) => s.id !== buyer.id);
          const seller = sellerPool[params.rng.int(0, sellerPool.length - 1)];
          if (buyer && seller) {
            const gkCount = seller.players.filter((p) => p.position === 'GK').length;
            const candidates = seller.players.filter((p) => {
              const buyout = DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release
                ? validReleaseClauseAmount(p.contractClauses?.releaseClauseAmount)
                : undefined;
              const askingPrice = buyout ?? Math.round(p.marketValue * 1.05);
              return (
                (p.position !== 'GK' || gkCount > 2) &&
                p.injuredDays === 0 &&
                p.marketValue > 600_000 &&
                askingPrice <= buyer.budget * 0.35
              );
            });
            if (candidates.length > 0) {
              const target = candidates[params.rng.int(0, candidates.length - 1)];
              const fee =
                (DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release
                  ? validReleaseClauseAmount(target.contractClauses?.releaseClauseAmount)
                  : undefined) ??
                Math.round(target.marketValue * 1.05);
              buyer.budget -= fee;
              seller.budget += fee;
              seller.players = seller.players.filter((p) => p.id !== target.id);
              buyer.players.push({
                ...target,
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
                target.id,
                seller.id,
                buyer.id
              );
              const settlement = settleSellOnTransfer({
                player: target,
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
                  label: `Transferência · débito do ${buyer.shortName}: ${target.name}`,
                  amount: -fee,
                  clubId: buyer.id,
                  sourceRef: principalDebitRef,
                  category: 'transferencia' as const,
                },
                {
                  id: `fin-${principalCreditRef}`,
                  day: params.currentDay,
                  label: `Transferência · crédito ao ${seller.shortName}: ${target.name}`,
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
                        player.id === target.id ? settlement.player : player
                      ),
                    }
                  : club
              );
              nextFinances = [...principalEntries, ...settlement.finances].slice(0, 60);

              nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
                player: target,
                season: params.seasonYear,
                day: params.currentDay,
                fromClub: seller.name,
                toClub: buyer.name,
                fee,
                kind: 'transfer',
              });

              nextNews.unshift({
                id: `news-ai-trf-${params.currentDay}-${target.id}`,
                day: params.currentDay,
                category: 'transferencias',
                title: `Transferência na liga: ${target.name} troca ${seller.shortName} pelo ${buyer.shortName}`,
                body: `Negócio fechado entre clubes por R$ ${(fee / 1_000_000).toFixed(1)} mi. ${target.name} (OVR ${target.overall}) já reforça o ${buyer.name}.`,
                read: false,
              });
            }
          }
        }
      }
    }
  }

  // 2. Periodic AI Manager Churn (after Day 60, every 20 days)
  if (params.currentDay >= 60 && params.currentDay % 20 === 0) {
    const leagues = params.competitions.filter((c) => c.type === 'league');
    for (const lg of leagues) {
      const table = computeStandings(nextClubs, params.fixtures, lg.id, params.competitions);
      if (table.length < 6) continue;
      const bottomZone = table.slice(-3);
      for (const row of bottomZone) {
        if (row.clubId === params.userClubId || row.played < 6) continue;
        const club = nextClubs.find((c) => c.id === row.clubId);
        if (!club || (club.consecutiveLosses ?? 0) < 2) continue;

        const usedNames = new Set(nextClubs.map((c) => c.managerName));
        const replacement =
          AI_MANAGER_POOL.find((m) => !usedNames.has(m.name)) ??
          AI_MANAGER_POOL[params.rng.int(0, AI_MANAGER_POOL.length - 1)];

        const prevManager = club.managerName;
        club.managerName = replacement.name;
        club.formation = replacement.formation;
        club.coachProfile = replacement.profile;
        club.consecutiveLosses = 0;
        club.startingIds = selectOpponentLineup(
          club as unknown as SimClub,
          params.rng
        ).value.startingIds;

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

  return {
    clubs: nextClubs,
    freeAgents: nextFreeAgents,
    news: nextNews.slice(0, 45),
    playerHistory: nextPlayerHistory,
    finances: nextFinances,
  };
}
