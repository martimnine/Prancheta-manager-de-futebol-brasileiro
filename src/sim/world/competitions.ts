import type {
  SimClub,
  SimMatchFixture,
  SimPlayer,
  SimPosition,
} from '../types';
import type { SeededRng } from '../rng';
import { selectOpponentLineup } from '../coach/lineup';
import { computeSimMarketValue, estimateFairWeeklyWage } from '../market/valuation';
import { runAiClubSquadMaintenance } from '../market/needs';

export interface SimStandingRow {
  clubId: string;
  clubName: string;
  shortName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export function computeSimStandings(
  clubs: SimClub[],
  fixtures: SimMatchFixture[]
): SimStandingRow[] {
  const map = new Map<string, SimStandingRow>();
  for (const c of clubs) {
    map.set(c.id, {
      clubId: c.id,
      clubName: c.name,
      shortName: c.shortName,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
    });
  }

  for (const f of fixtures) {
    if (!f.played || f.homeGoals === null || f.awayGoals === null) continue;
    const h = map.get(f.homeClubId);
    const a = map.get(f.awayClubId);
    if (!h || !a) continue;

    h.played++;
    a.played++;
    h.goalsFor += f.homeGoals;
    h.goalsAgainst += f.awayGoals;
    a.goalsFor += f.awayGoals;
    a.goalsAgainst += f.homeGoals;

    if (f.homeGoals > f.awayGoals) {
      h.won++;
      h.points += 3;
      a.lost++;
    } else if (f.homeGoals < f.awayGoals) {
      a.won++;
      a.points += 3;
      h.lost++;
    } else {
      h.drawn++;
      a.drawn++;
      h.points++;
      a.points++;
    }

    h.goalDiff = h.goalsFor - h.goalsAgainst;
    a.goalDiff = a.goalsFor - a.goalsAgainst;
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      b.points - a.points ||
      b.won - a.won ||
      b.goalDiff - a.goalDiff ||
      b.goalsFor - a.goalsFor ||
      a.clubName.localeCompare(b.clubName)
  );
}

export function buildRoundRobinSchedule(
  clubIds: string[],
  intervalDays = 4
): SimMatchFixture[] {
  const list = [...clubIds];
  if (list.length % 2 !== 0) list.push('BYE');
  const n = list.length;
  const half = n / 2;
  const firstHalf: SimMatchFixture[] = [];

  for (let round = 1; round <= n - 1; round++) {
    const day = 3 + (round - 1) * intervalDays;
    for (let i = 0; i < half; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a === 'BYE' || b === 'BYE') continue;
      const isEvenRound = round % 2 === 0;
      const homeClubId = i === 0 && isEvenRound ? b : i % 2 === 1 ? b : a;
      const awayClubId = homeClubId === a ? b : a;
      firstHalf.push({
        id: `sim-r${round}-${homeClubId}-${awayClubId}`,
        round,
        day,
        homeClubId,
        awayClubId,
        played: false,
        homeGoals: null,
        awayGoals: null,
        events: [],
        stats: null,
      });
    }
    const fixed = list[0];
    const rotated = [fixed, list[n - 1], ...list.slice(1, n - 1)];
    for (let k = 0; k < n; k++) list[k] = rotated[k];
  }

  const totalFirstRounds = n - 1;
  const secondHalf: SimMatchFixture[] = firstHalf.map((f) => {
    const round = f.round + totalFirstRounds;
    const day = 3 + (round - 1) * intervalDays;
    return {
      id: `sim-r${round}-${f.awayClubId}-${f.homeClubId}`,
      round,
      day,
      homeClubId: f.awayClubId,
      awayClubId: f.homeClubId,
      played: false,
      homeGoals: null,
      awayGoals: null,
      events: [],
      stats: null,
    };
  });

  return [...firstHalf, ...secondHalf];
}

const REGEN_POSITIONS: SimPosition[] = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
const FIRST_NAMES = ['Lucas', 'Rafael', 'Gabriel', 'Bruno', 'Matheus', 'Caio', 'Arthur', 'Pedro', 'Vítor', 'Henrique'];
const LAST_NAMES = ['Silva', 'Santos', 'Oliveira', 'Costa', 'Lima', 'Gomes', 'Ribeiro', 'Almeida', 'Mendes', 'Rocha'];

function buildFreshProspect(
  id: string,
  baseTarget: number,
  pos: SimPosition,
  rng: SeededRng,
  isYouthAcademy: boolean
): SimPlayer {
  const f = rng.pick(FIRST_NAMES) ?? 'Lucas';
  const l = rng.pick(LAST_NAMES) ?? 'Silva';
  const name = `${f} ${l}`;
  const shortName = `${f[0]}. ${l}`;
  const age = isYouthAcademy ? rng.int(16, 18) : rng.int(18, 22);
  const overall = Math.max(58, Math.min(76, Math.round(baseTarget - rng.int(6, 13))));
  const potential = Math.max(overall + 4, Math.min(91, overall + rng.int(6, 14)));
  const weeklyWage = estimateFairWeeklyWage(overall, age);

  const p: SimPlayer = {
    id,
    name,
    shortName,
    age,
    position: pos,
    secondaryPositions: [],
    overall,
    potential,
    stamina: 92,
    morale: 82,
    form: 75,
    goals: 0,
    assists: 0,
    appearances: 0,
    averageRating: 6.7,
    yellowCards: 0,
    redCards: 0,
    injuredDays: 0,
    suspensionMatches: 0,
    contractYears: rng.int(2, 4),
    weeklyWage,
    marketValue: 500_000,
    squadRole: isYouthAcademy ? 'Jovem' : 'Rodízio',
    status: 'active',
    transferListed: false,
    isYouthProspect: isYouthAcademy,
    attributes: {
      pac: overall + 3,
      sho: pos === 'ST' ? overall + 4 : overall - 6,
      pas: overall,
      dri: overall,
      def: pos === 'CB' || pos === 'DM' ? overall + 4 : overall - 10,
      phy: overall - 1,
      vis: overall - 2,
      dec: overall - 3,
      ldr: Math.max(45, overall - 12),
      gk: pos === 'GK' ? overall + 2 : 22,
    },
  };
  p.marketValue = computeSimMarketValue(p);
  return p;
}

/**
 * Transitions all clubs and free agents into the next season:
 * - Distributes end-of-season league prize money
 * - Ages players +1, retires veterans >=37, resets seasonal counters
 * - Replenishes youth academies & enforces 22..35 squad limits cleanly
 */
export function rolloverToNextSeason(params: {
  clubs: SimClub[];
  freeAgents: SimPlayer[];
  standings: SimStandingRow[];
  nextYear: number;
  rng: SeededRng;
}): {
  clubs: SimClub[];
  freeAgents: SimPlayer[];
} {
  const { clubs, freeAgents, standings, nextYear, rng } = params;
  const rankByClub = new Map<string, number>();
  standings.forEach((row, idx) => rankByClub.set(row.clubId, idx + 1));

  let updatedFreeAgents = freeAgents
    .filter((fa) => fa.age < 36)
    .map((fa) => {
      const aged = { ...fa, age: fa.age + 1, overall: fa.age >= 31 ? Math.max(58, fa.overall - 1) : fa.overall };
      aged.marketValue = computeSimMarketValue(aged);
      return aged;
    });

  // Top up free agent pool up to 24 players
  let faSeq = 1;
  while (updatedFreeAgents.length < 24) {
    const pos = REGEN_POSITIONS[(updatedFreeAgents.length + faSeq) % REGEN_POSITIONS.length];
    updatedFreeAgents.push(
      buildFreshProspect(`regen-fa-${nextYear}-${faSeq++}`, 74, pos, rng, false)
    );
  }

  let nextClubs: SimClub[] = clubs.map((club) => {
    const rank = rankByClub.get(club.id) ?? 10;
    const prizeMoney = Math.max(1_500_000, (21 - rank) * 850_000);
    // Keep finances realistic without permanent debt traps for well-positioned clubs
    const tvAdvance = club.tier === 'grande' ? 14_000_000 : club.tier === 'medio' ? 8_500_000 : 5_500_000;
    let nextBudget = Math.max(club.budget + prizeMoney + tvAdvance, -2_000_000);

    const retainedPlayers: SimPlayer[] = [];
    for (const p of club.players) {
      // Retire players >= 37 (or >=35 with low OVR)
      if (p.age >= 37 || (p.age >= 35 && p.overall <= 66 && rng.chance(0.5))) {
        continue;
      }
      const nextAge = p.age + 1;
      let nextOvr = p.overall;
      if (nextAge >= 32) {
        nextOvr = Math.max(55, p.overall - rng.int(0, 2));
      } else if (nextAge <= 23 && p.overall < p.potential) {
        nextOvr = Math.min(p.potential, p.overall + rng.int(0, 1));
      }
      const nextContract = p.contractYears - 1;
      if (nextContract <= 0 && !club.startingIds.includes(p.id) && rng.chance(0.35)) {
        updatedFreeAgents.push({
          ...p,
          age: nextAge,
          overall: nextOvr,
          contractYears: 1,
          status: 'free_agent',
          loanedOut: false,
        });
        continue;
      }
      const refreshed: SimPlayer = {
        ...p,
        age: nextAge,
        overall: nextOvr,
        contractYears: Math.max(1, nextContract),
        weeklyWage: estimateFairWeeklyWage(nextOvr, nextAge),
        goals: 0,
        assists: 0,
        appearances: 0,
        yellowCards: 0,
        redCards: 0,
        suspensionMatches: 0,
        injuredDays: Math.min(10, p.injuredDays),
        stamina: 92,
        loanedOut: false,
        status: 'active',
      };
      refreshed.marketValue = computeSimMarketValue(refreshed);
      retainedPlayers.push(refreshed);
    }

    // Refill youth academy to 5 prospects
    let nextYouth = club.youthAcademy.map((y) => ({
      ...y,
      age: y.age + 1,
      overall: Math.min(y.potential, y.overall + (rng.chance(0.6) ? 1 : 0)),
    })).filter((y) => y.age <= 20);

    let ySeq = 1;
    while (nextYouth.length < 5) {
      const pos = REGEN_POSITIONS[(nextYouth.length + ySeq) % REGEN_POSITIONS.length];
      nextYouth.push(
        buildFreshProspect(`regen-${club.id}-${nextYear}-${ySeq++}`, club.reputation, pos, rng, true)
      );
    }

    // Guarantee at least 2 GKs
    if (retainedPlayers.filter((p) => p.position === 'GK').length < 2) {
      retainedPlayers.push(
        buildFreshProspect(`regen-gk-${club.id}-${nextYear}`, club.reputation, 'GK', rng, false)
      );
    }

    const updatedClub: SimClub = {
      ...club,
      budget: nextBudget,
      players: retainedPlayers,
      youthAcademy: nextYouth,
      consecutiveWins: 0,
      consecutiveLosses: 0,
    };

    const lineup = selectOpponentLineup(updatedClub, rng);
    updatedClub.startingIds = lineup.value.startingIds;
    return updatedClub;
  });

  // Maintain 22..35 bounds across all clubs cleanly
  nextClubs = nextClubs.map((club) => {
    const res = runAiClubSquadMaintenance(club, updatedFreeAgents, nextClubs);
    updatedFreeAgents = res.value.freeAgentsRemaining;
    const finalLineup = selectOpponentLineup(res.value.club, rng);
    return {
      ...res.value.club,
      startingIds: finalLineup.value.startingIds,
    };
  });

  return {
    clubs: nextClubs,
    freeAgents: updatedFreeAgents.slice(0, 32),
  };
}
