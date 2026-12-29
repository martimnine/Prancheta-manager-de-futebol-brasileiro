import { computeStandings } from './matchEngine';
import type {
  AwardCandidate,
  AwardCategoryResult,
  Club,
  ClubExtended,
  GameState,
  MatchFixture,
  Player,
  PlayerPosition,
  RankingEntry,
  SeasonAwardsReport,
  WorldRankingsSnapshot,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function posGroup(pos: PlayerPosition): 'GK' | 'DEF' | 'MID' | 'FWD' {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 'MID';
  return 'FWD';
}

/**
 * Enriches player deep statistics (minutesPlayed, xG, xA, shots, keyPasses, tackles,
 * interceptions, saves, cleanSheets, bigMatchAvgRating) consistently with actual match events.
 */
export function computePlayerMatchDeepStatDeltas(params: {
  player: Player;
  played: boolean;
  isStarter: boolean;
  goals: number;
  assists: number;
  matchRating: number;
  goalsConceded: number;
  isBigMatch: boolean;
}): Partial<Player> {
  if (!params.played) return {};
  const { player, isStarter, goals, assists, matchRating, goalsConceded, isBigMatch } = params;
  const group = posGroup(player.position);
  const mins = isStarter ? 88 : 24;
  const factor = mins / 90;

  const baseShots =
    group === 'FWD'
      ? 2.1 + goals * 1.15
      : group === 'MID'
        ? 1.1 + goals * 1.1
        : group === 'DEF'
          ? 0.35 + goals * 1.0
          : 0;
  const shots = Math.max(goals, Math.round(baseShots * factor));

  const xg = round2(
    Math.max(
      goals * 0.42,
      shots * (group === 'FWD' ? 0.19 : group === 'MID' ? 0.13 : 0.08) + goals * 0.32
    )
  );

  const keyPasses = Math.max(
    assists,
    Math.round(
      (group === 'MID' ? 2.0 : group === 'FWD' ? 1.3 : group === 'DEF' ? 0.6 : 0.1) *
        factor +
        assists * 1.2
    )
  );
  const xa = round2(Math.max(assists * 0.38, keyPasses * 0.14 + assists * 0.25));

  const tackles = Math.round(
    (group === 'DEF' ? 2.6 : group === 'MID' ? 2.1 : group === 'FWD' ? 0.7 : 0.05) * factor
  );
  const interceptions = Math.round(
    (group === 'DEF' ? 2.2 : group === 'MID' ? 1.6 : group === 'FWD' ? 0.4 : 0.2) * factor
  );
  const saves =
    group === 'GK'
      ? Math.max(1, Math.round((matchRating - 5.2) * 1.6 + (goalsConceded === 0 ? 1 : 0)))
      : 0;
  const cleanSheets = (group === 'GK' || group === 'DEF') && goalsConceded === 0 ? 1 : 0;

  const prevBigCount = player.bigMatchAppearances ?? 0;
  const prevBigAvg = player.bigMatchAvgRating ?? player.averageRating;
  const nextBigCount = isBigMatch ? prevBigCount + 1 : prevBigCount;
  const nextBigAvg = isBigMatch
    ? round2((prevBigAvg * prevBigCount + matchRating) / Math.max(1, nextBigCount))
    : prevBigAvg;

  return {
    minutesPlayed: (player.minutesPlayed ?? 0) + mins,
    xg: round2((player.xg ?? 0) + xg),
    xa: round2((player.xa ?? 0) + xa),
    shots: (player.shots ?? 0) + shots,
    keyPasses: (player.keyPasses ?? 0) + keyPasses,
    tackles: (player.tackles ?? 0) + tackles,
    interceptions: (player.interceptions ?? 0) + interceptions,
    saves: (player.saves ?? 0) + saves,
    cleanSheets: (player.cleanSheets ?? 0) + cleanSheets,
    bigMatchAppearances: nextBigCount,
    bigMatchAvgRating: nextBigAvg,
  };
}

/**
 * Multi-factor weighted player award score (NEVER overall-only).
 * Combines real match performance (rating, goals, assists, xG/xA, defensive/GK impact),
 * league/competition strength, collective success (standings/trophies), consistency, and international caps.
 */
function scorePlayerForAward(params: {
  player: Player;
  club: Club & ClubExtended;
  clubRank: number;
  clubWonTitle: boolean;
  leagueWeight: number;
}): { score: number; summary: string } {
  const { player, club, clubRank, clubWonTitle, leagueWeight } = params;
  const group = posGroup(player.position);
  const apps = Math.max(0, player.appearances);
  const ratingScore = (player.averageRating - 6.0) * 18; // ~14 to ~45
  const goalImpact =
    group === 'FWD'
      ? player.goals * 2.1 + player.assists * 1.5
      : group === 'MID'
        ? player.goals * 2.5 + player.assists * 2.0
        : group === 'DEF'
          ? player.goals * 3.0 + (player.cleanSheets ?? 0) * 1.6 + (player.tackles ?? 0) * 0.08
          : (player.cleanSheets ?? 0) * 2.6 + (player.saves ?? 0) * 0.25;

  const expectedImpact = ((player.xg ?? 0) + (player.xa ?? 0)) * 0.85;
  const consistencyBonus = Math.min(12, apps * 0.35);
  const collectiveBonus =
    (clubWonTitle ? 14 : clubRank <= 2 ? 9 : clubRank <= 4 ? 5 : clubRank <= 8 ? 2 : 0) *
    leagueWeight;
  const bigMatchBonus =
    (player.bigMatchAppearances ?? 0) > 0
      ? Math.max(0, ((player.bigMatchAvgRating ?? 6.8) - 6.6) * 6)
      : 0;
  const internationalBonus =
    (player.internationalCaps ?? 0) * 0.9 + (player.internationalGoals ?? 0) * 2.2;
  // Base ability is a minor tie-breaker (15% max), never the sole driver
  const abilityBase = (player.overall - 60) * 0.35;

  const rawScore =
    (ratingScore + goalImpact + expectedImpact + consistencyBonus + bigMatchBonus) * leagueWeight +
    collectiveBonus +
    internationalBonus +
    abilityBase;

  const summary =
    group === 'GK'
      ? `${apps}J · ${player.cleanSheets ?? 0} SG · ${player.saves ?? 0} defesas · Nota ${player.averageRating.toFixed(1)}`
      : `${apps}J · ${player.goals}G ${player.assists}A · xG ${(player.xg ?? 0).toFixed(1)} · Nota ${player.averageRating.toFixed(1)}${clubWonTitle ? ' · Campeão' : ''}`;

  return {
    score: round2(Math.max(1, rawScore)),
    summary,
  };
}

function buildAwardCategory(
  id: string,
  title: string,
  subtitle: string,
  entries: Array<{
    entityId: string;
    name: string;
    clubName: string;
    nationality?: string;
    position?: PlayerPosition;
    score: number;
    statsSummary: string;
  }>,
  competitionName?: string
): AwardCategoryResult {
  const sorted = [...entries].sort((a, b) => b.score - a.score);
  const top5 = sorted.slice(0, 5);
  const totalTopScore = top5.reduce((s, e) => s + Math.max(1, e.score), 0) || 1;
  const candidates: AwardCandidate[] = top5.map((e) => ({
    ...e,
    voteShare: Math.round((Math.max(1, e.score) / totalTopScore) * 100),
  }));
  return {
    id,
    title,
    subtitle,
    competitionName,
    winner: candidates[0] ?? null,
    candidates,
  };
}

export function computeSeasonAwardsReport(state: GameState): SeasonAwardsReport {
  const rankByClubId = new Map<string, number>();
  const championClubIds = new Set<string>();
  const leagueWeightByClubId = new Map<string, number>();

  for (const comp of state.competitions ?? []) {
    if (comp.type === 'league') {
      const table = computeStandings(state.clubs, state.fixtures, comp.id, state.competitions);
      table.forEach((row, idx) => {
        rankByClubId.set(row.clubId, idx + 1);
        const tierWeight =
          comp.tier === 1 ? 1.12 : comp.tier === 2 ? 0.92 : comp.tier === 3 ? 0.78 : 0.66;
        leagueWeightByClubId.set(row.clubId, tierWeight);
      });
      if (table[0] && (comp.status === 'finished' || table[0].played >= 6)) {
        championClubIds.add(table[0].clubId);
      }
    }
    if (comp.championClubId) championClubIds.add(comp.championClubId);
  }

  const allScoredPlayers = state.clubs.flatMap((club) =>
    club.players.map((player) => {
      const rank = rankByClubId.get(club.id) ?? 10;
      const leagueWeight = leagueWeightByClubId.get(club.id) ?? 1.0;
      const clubWonTitle = championClubIds.has(club.id);
      const { score, summary } = scorePlayerForAward({
        player,
        club,
        clubRank: rank,
        clubWonTitle,
        leagueWeight,
      });
      return {
        player,
        club,
        rank,
        score,
        summary,
      };
    })
  );

  const toCandidate = (item: (typeof allScoredPlayers)[number]) => ({
    entityId: item.player.id,
    name: item.player.name,
    clubName: item.club.name,
    nationality: item.player.nationality,
    position: item.player.position,
    score: item.score,
    statsSummary: item.summary,
  });

  const bestInWorld = buildAwardCategory(
    'world-best',
    'Bola de Ouro — Melhor Jogador do Mundo',
    'Critério ponderado: desempenho real, jogos grandes, títulos, xG/xA e consistência',
    allScoredPlayers.map(toCandidate)
  );

  const primaryLeaguePlayers = allScoredPlayers.filter(
    (x) => x.club.leagueId === state.leagueId
  );
  const leaguePool = primaryLeaguePlayers.length > 0 ? primaryLeaguePlayers : allScoredPlayers;

  const bestInLeague = buildAwardCategory(
    'league-best',
    `Craque da ${state.leagueName}`,
    'Melhor jogador da liga principal na temporada',
    leaguePool.map(toCandidate),
    state.leagueName
  );

  const bestYoungPlayer = buildAwardCategory(
    'best-young',
    'Revelação do Ano (Sub-21)',
    'Melhor atleta com até 21 anos por impacto real e consistência',
    allScoredPlayers.filter((x) => x.player.age <= 21).map(toCandidate)
  );

  const bestGoalkeeper = buildAwardCategory(
    'best-gk',
    'Luva de Ouro — Melhor Goleiro',
    'Defesas, jogos sem sofrer gols e nota média',
    allScoredPlayers.filter((x) => x.player.position === 'GK').map(toCandidate)
  );

  const bestDefender = buildAwardCategory(
    'best-def',
    'Melhor Defensor',
    'Desarmes, interceptações, solidez e jogos sem sofrer gols',
    allScoredPlayers.filter((x) => posGroup(x.player.position) === 'DEF').map(toCandidate)
  );

  const bestMidfielder = buildAwardCategory(
    'best-mid',
    'Melhor Meio-Campista',
    'Passes decisivos, xA, construção e nota média',
    allScoredPlayers.filter((x) => posGroup(x.player.position) === 'MID').map(toCandidate)
  );

  const bestForward = buildAwardCategory(
    'best-fwd',
    'Melhor Atacante',
    'Gols, xG, participações diretas e jogos grandes',
    allScoredPlayers.filter((x) => posGroup(x.player.position) === 'FWD').map(toCandidate)
  );

  const topScorer = buildAwardCategory(
    'top-scorer',
    'Chuteira de Ouro — Artilheiro',
    'Maior goleador oficial da temporada (com desempate por xG e minutos)',
    allScoredPlayers
      .filter((x) => x.player.goals > 0 || x.player.appearances > 0)
      .map((x) => ({
        entityId: x.player.id,
        name: x.player.name,
        clubName: x.club.name,
        nationality: x.player.nationality,
        position: x.player.position,
        score: round2(x.player.goals * 10 + (x.player.xg ?? 0) * 0.4 + x.player.averageRating * 0.2),
        statsSummary: `${x.player.goals} gols em ${x.player.appearances}J · xG ${(x.player.xg ?? 0).toFixed(1)}`,
      }))
  );

  const topAssister = buildAwardCategory(
    'top-assister',
    'Líder de Assistências',
    'Maior garçom da temporada por assistências e passes decisivos',
    allScoredPlayers
      .filter((x) => x.player.assists > 0 || x.player.appearances > 0)
      .map((x) => ({
        entityId: x.player.id,
        name: x.player.name,
        clubName: x.club.name,
        nationality: x.player.nationality,
        position: x.player.position,
        score: round2(x.player.assists * 10 + (x.player.xa ?? 0) * 0.5 + (x.player.keyPasses ?? 0) * 0.08),
        statsSummary: `${x.player.assists} assistências · xA ${(x.player.xa ?? 0).toFixed(1)} · ${x.player.keyPasses ?? 0} passes-chave`,
      }))
  );

  const coachCandidates = state.clubs.map((club) => {
    const rank = rankByClubId.get(club.id) ?? 12;
    const expectedRank = Math.max(1, Math.min(20, Math.round((95 - club.reputation) * 0.45)));
    const overperformance = expectedRank - rank;
    const wonTitle = championClubIds.has(club.id);
    const coachName =
      club.id === state.userClubId ? state.coach.name : club.managerName ?? `Técnico (${club.shortName})`;
    const score = round2(
      Math.max(10, 60 - rank * 2.2 + overperformance * 2.8 + (wonTitle ? 18 : 0) + (club.cohesion ?? 75) * 0.2)
    );
    return {
      entityId: `coach-${club.id}`,
      name: coachName,
      clubName: club.name,
      score,
      statsSummary: `${rank}º lugar · Entrosamento ${club.cohesion ?? 75}%${wonTitle ? ' · Título' : ''}`,
    };
  });

  const bestCoach = buildAwardCategory(
    'best-coach',
    'Melhor Treinador da Temporada',
    'Desempenho relativo ao orçamento, posição final, títulos e coesão tática',
    coachCandidates
  );

  const playerOfMonth = buildAwardCategory(
    'player-month',
    'Jogador do Mês',
    'Melhor fase recente considerando forma e nota média',
    allScoredPlayers.map((x) => ({
      entityId: x.player.id,
      name: x.player.name,
      clubName: x.club.name,
      nationality: x.player.nationality,
      position: x.player.position,
      score: round2(x.player.form * 0.65 + x.player.averageRating * 6 + x.player.goals * 1.2 + x.player.assists),
      statsSummary: `Forma ${x.player.form} · Nota ${x.player.averageRating.toFixed(1)} · ${x.player.goals}G ${x.player.assists}A`,
    }))
  );

  const coachOfMonth = buildAwardCategory(
    'coach-month',
    'Treinador do Mês',
    'Sequência recente de vitórias e consistência coletiva',
    state.clubs.map((club) => {
      const coachName =
        club.id === state.userClubId ? state.coach.name : club.managerName ?? `Técnico (${club.shortName})`;
      const wins = club.consecutiveWins ?? 0;
      const rank = rankByClubId.get(club.id) ?? 12;
      return {
        entityId: `coach-m-${club.id}`,
        name: coachName,
        clubName: club.name,
        score: round2(45 + wins * 8 + (20 - rank) * 1.2),
        statsSummary: `${wins} vitórias seguidas · ${rank}º na tabela`,
      };
    })
  );

  const pickBestXI = (pool: typeof allScoredPlayers): AwardCandidate[] => {
    const slots: Array<{ group: 'GK' | 'DEF' | 'MID' | 'FWD'; count: number }> = [
      { group: 'GK', count: 1 },
      { group: 'DEF', count: 4 },
      { group: 'MID', count: 3 },
      { group: 'FWD', count: 3 },
    ];
    const xi: AwardCandidate[] = [];
    const used = new Set<string>();
    for (const s of slots) {
      const picks = pool
        .filter((x) => posGroup(x.player.position) === s.group && !used.has(x.player.id))
        .sort((a, b) => b.score - a.score)
        .slice(0, s.count);
      for (const p of picks) {
        used.add(p.player.id);
        xi.push(toCandidate(p));
      }
    }
    return xi;
  };

  // Find a genuine recorded goal for "Gol do Ano" (never invent a scorer with 0 goals if goals exist)
  const playedWithGoals = state.fixtures.filter(
    (f) => f.played && f.events.some((e) => e.type === 'goal')
  );
  const bestGoalFixture: MatchFixture | undefined = playedWithGoals[playedWithGoals.length - 1];
  const bestGoalEvent = bestGoalFixture?.events.find((e) => e.type === 'goal');
  const goalOfTheYear = bestGoalEvent
    ? {
        playerName: bestGoalEvent.playerName,
        clubName:
          state.clubs.find((c) => c.id === bestGoalEvent.clubId)?.name ?? 'Clube',
        matchLabel: `${
          state.clubs.find((c) => c.id === bestGoalFixture.homeClubId)?.shortName ?? 'CAS'
        } ${bestGoalFixture.homeGoals ?? 0}x${bestGoalFixture.awayGoals ?? 0} ${
          state.clubs.find((c) => c.id === bestGoalFixture.awayClubId)?.shortName ?? 'FOR'
        }`,
        minute: bestGoalEvent.minute,
        description: bestGoalEvent.text,
      }
    : undefined;

  return {
    seasonYear: state.seasonYear,
    generatedDay: state.currentDay,
    bestInWorld,
    bestInLeague,
    bestYoungPlayer,
    bestGoalkeeper,
    bestDefender,
    bestMidfielder,
    bestForward,
    topScorer,
    topAssister,
    bestCoach,
    playerOfMonth,
    coachOfMonth,
    teamOfSeason: pickBestXI(leaguePool),
    worldXI: pickBestXI(allScoredPlayers),
    goalOfTheYear,
  };
}

function buildRankingEntries(
  items: Array<{ id: string; name: string; subtitle: string; score: number; reason: string }>,
  previousList?: RankingEntry[]
): RankingEntry[] {
  const prevById = new Map((previousList ?? []).map((e) => [e.id, e]));
  const sorted = [...items].sort((a, b) => b.score - a.score);
  return sorted.map((item, idx) => {
    const rank = idx + 1;
    const prev = prevById.get(item.id);
    const previousRank = prev?.rank ?? rank;
    const delta = previousRank - rank; // positive = climbed
    const bestRank = prev ? Math.min(prev.bestRank, rank) : rank;
    const worstRank = prev ? Math.max(prev.worstRank, rank) : rank;
    const trend: RankingEntry['trend'] = delta > 0 ? 'up' : delta < 0 ? 'down' : 'stable';
    return {
      id: item.id,
      name: item.name,
      subtitle: item.subtitle,
      score: round2(item.score),
      rank,
      previousRank,
      delta,
      bestRank,
      worstRank,
      trend,
      reason: item.reason,
    };
  });
}

export function computeWorldRankings(
  state: GameState,
  previous?: WorldRankingsSnapshot | null
): WorldRankingsSnapshot {
  const standingsByClub = new Map<string, { rank: number; points: number; played: number; gd: number }>();
  for (const comp of state.competitions ?? []) {
    if (comp.type !== 'league') continue;
    const table = computeStandings(state.clubs, state.fixtures, comp.id, state.competitions);
    table.forEach((row, idx) => {
      standingsByClub.set(row.clubId, {
        rank: idx + 1,
        points: row.points,
        played: row.played,
        gd: row.goalDiff,
      });
    });
  }

  const clubs = buildRankingEntries(
    state.clubs.map((c) => {
      const st = standingsByClub.get(c.id);
      const ppg = st && st.played > 0 ? st.points / st.played : 1.3;
      const titles = (state.clubHistory?.[c.id]?.titles ?? 0) + (c.titlesCount ?? 0);
      const score = c.reputation * 12 + ppg * 95 + titles * 14 + (c.cohesion ?? 75) * 1.5;
      return {
        id: c.id,
        name: c.name,
        subtitle: `${c.country} · Rep ${c.reputation}`,
        score,
        reason: st && st.played > 0 ? `${st.rank}º na liga (${st.points} pts, SG ${st.gd})` : `Reputação ${c.reputation} e elenco estruturado`,
      };
    }),
    previous?.clubs
  );

  const nationalTeams = buildRankingEntries(
    (state.nationalTeams ?? []).map((nt) => ({
      id: nt.id,
      name: nt.name,
      subtitle: `${nt.confederation} · ${nt.coachName}`,
      score: nt.rankingPoints,
      reason: `${nt.rankingPoints} pts FIFA · Confiança ${nt.fanConfidence}%`,
    })),
    previous?.nationalTeams
  );

  const coaches = buildRankingEntries(
    state.clubs.map((c) => {
      const st = standingsByClub.get(c.id);
      const isUser = c.id === state.userClubId;
      const name = isUser ? state.coach.name : c.managerName ?? `Técnico (${c.shortName})`;
      const ppg = st && st.played > 0 ? st.points / st.played : 1.35;
      const score = (isUser ? state.coachHistory?.reputation ?? 74 : c.reputation - 4) * 8 + ppg * 110 + (c.consecutiveWins ?? 0) * 15;
      return {
        id: `coach-${c.id}`,
        name,
        subtitle: c.name,
        score,
        reason: `${c.consecutiveWins ?? 0}V seguidas · Média ${ppg.toFixed(2)} pts/jogo`,
      };
    }),
    previous?.coaches
  );

  const allPlayers = state.clubs.flatMap((c) => c.players.map((p) => ({ p, c })));

  const players = buildRankingEntries(
    allPlayers
      .map(({ p, c }) => ({
        id: p.id,
        name: p.name,
        subtitle: `${c.shortName} · ${p.position} · ${p.age}a`,
        score: p.overall * 1.2 + p.averageRating * 9 + p.goals * 2.2 + p.assists * 1.6 + (p.xg ?? 0) * 0.8,
        reason: `OVR ${p.overall} · Nota ${p.averageRating.toFixed(1)} · ${p.goals}G ${p.assists}A`,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 40),
    previous?.players
  );

  const youngsters = buildRankingEntries(
    allPlayers
      .filter(({ p }) => p.age <= 21)
      .map(({ p, c }) => ({
        id: p.id,
        name: p.name,
        subtitle: `${c.shortName} · ${p.position} · ${p.age}a`,
        score: p.potential * 1.1 + p.overall * 0.8 + p.averageRating * 6 + p.goals * 2,
        reason: `POT ${p.potential} · OVR ${p.overall} · ${p.appearances}J`,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 25),
    previous?.youngsters
  );

  const topScorers = buildRankingEntries(
    allPlayers
      .filter(({ p }) => p.goals > 0)
      .map(({ p, c }) => ({
        id: p.id,
        name: p.name,
        subtitle: `${c.shortName} · ${p.position}`,
        score: p.goals * 100 + (p.xg ?? 0) * 5 + p.averageRating,
        reason: `${p.goals} gols em ${p.appearances}J · xG ${(p.xg ?? 0).toFixed(1)}`,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 25),
    previous?.topScorers
  );

  const topAssisters = buildRankingEntries(
    allPlayers
      .filter(({ p }) => p.assists > 0)
      .map(({ p, c }) => ({
        id: p.id,
        name: p.name,
        subtitle: `${c.shortName} · ${p.position}`,
        score: p.assists * 100 + (p.xa ?? 0) * 5 + (p.keyPasses ?? 0) * 0.5,
        reason: `${p.assists} assistências · xA ${(p.xa ?? 0).toFixed(1)}`,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 25),
    previous?.topAssisters
  );

  const risingClubs = buildRankingEntries(
    state.clubs
      .map((c) => {
        const st = standingsByClub.get(c.id);
        const streak = c.consecutiveWins ?? 0;
        const score = streak * 25 + (c.cohesion ?? 75) + (st ? Math.max(0, 20 - st.rank) * 3 : 10);
        return {
          id: c.id,
          name: c.name,
          subtitle: `${c.country} · ${streak}V seguidas`,
          score,
          reason: streak >= 2 ? `Sequência de ${streak} vitórias seguidas` : `Entrosamento alto (${c.cohesion ?? 75}%)`,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10),
    previous?.risingClubs
  );

  const crisisClubs = buildRankingEntries(
    state.clubs
      .map((c) => {
        const st = standingsByClub.get(c.id);
        const losses = c.consecutiveLosses ?? 0;
        const score = losses * 28 + (c.inCrisis ? 25 : 0) + (c.budget < 0 ? 30 : 0) + (st ? st.rank * 2.5 : 5);
        return {
          id: c.id,
          name: c.name,
          subtitle: `${c.country} · ${losses}D seguidas`,
          score,
          reason:
            c.budget < 0
              ? 'Caixa negativo e pressão esportiva'
              : losses >= 2
                ? `${losses} derrotas consecutivas`
                : 'Pressão da torcida e da diretoria',
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10),
    previous?.crisisClubs
  );

  return {
    seasonYear: state.seasonYear,
    updatedDay: state.currentDay,
    clubs,
    nationalTeams,
    coaches,
    players,
    youngsters,
    topScorers,
    topAssisters,
    risingClubs,
    crisisClubs,
  };
}
