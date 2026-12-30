import { recordHeadToHeadCoachMemory, type SeededRng, type SimClub } from '../sim';
import type {
  Club,
  ClubExtended,
  CompetitionState,
  FinanceEntry,
  GameState,
  LeagueTier,
  MatchFixture,
  NewsItem,
  Player,
  TrophyRecord,
} from './types';

export function getLeagueTierFromId(leagueId: string): LeagueTier {
  const lower = (leagueId || '').toLowerCase();
  if (lower.includes('serie-d')) return 4;
  if (lower.includes('serie-c')) return 3;
  if (lower.includes('serie-b')) return 2;
  return 1;
}

export function getLeagueShortNameForTier(tier: LeagueTier): string {
  if (tier === 4) return 'Série D';
  if (tier === 3) return 'Série C';
  if (tier === 2) return 'Série B';
  return 'Série A';
}
import { computeStandings, mapSimResultToLegacy, simulateMatch } from './matchEngine';
import { computePlayerMatchDeepStatDeltas } from './awardsAndRankingsEngine';

export const NATIONAL_FIRST_DAY = 28;
export const NATIONAL_SLOT_INTERVAL = 4;
// 43 national slots starting at Day 28 (Days 28..196): 38 league slots + 5 Copa Nacional slots
export const CUP_SLOT_INDICES = [4, 11, 18, 27, 36] as const;

export function getNationalSlotDay(slotIndex: number): number {
  return NATIONAL_FIRST_DAY + slotIndex * NATIONAL_SLOT_INTERVAL;
}

export function getCopaDays(): number[] {
  return CUP_SLOT_INDICES.map((idx) => getNationalSlotDay(idx));
}

function competitionFixtures(comp: CompetitionState, fixtures: MatchFixture[]): MatchFixture[] {
  const fromState = fixtures.filter((fixture) => fixture.competitionId === comp.id);
  return fromState.length > 0 ? fromState : comp.fixtures;
}

export function competitionHasStarted(
  comp: CompetitionState,
  fixtures: MatchFixture[],
  currentDay: number,
): boolean {
  if (comp.status === 'finished') return true;
  const related = competitionFixtures(comp, fixtures);
  if (related.some((fixture) => fixture.played)) return true;
  if (related.length === 0) return false;
  return currentDay >= Math.min(...related.map((fixture) => fixture.day));
}

export function formatCompetitionGalleryStatus(params: {
  competition: CompetitionState;
  userClubId: string;
  currentDay: number;
  fixtures: MatchFixture[];
  seasonYear: number;
  championShortName?: string | null;
}): string {
  const comp = params.competition;
  if (comp.status === 'finished') {
    return `Campeão: ${params.championShortName ?? 'Definido'}`;
  }
  const userIn = comp.clubIds.includes(params.userClubId);
  if (!competitionHasStarted(comp, params.fixtures, params.currentDay)) {
    return userIn ? `Aguarda início · ${params.seasonYear}` : `Ativa · ${comp.season}`;
  }
  if (userIn) {
    return `Em disputa · ${comp.currentPhase || params.seasonYear}`;
  }
  return `Ativa · ${comp.season}`;
}

export function formatCompetitionPhaseCaption(
  comp: CompetitionState | undefined,
  fixtures: MatchFixture[],
  currentDay: number,
): string {
  if (!comp) return 'Eliminatória';
  if (comp.status === 'finished') return comp.currentPhase ?? 'Encerrada';
  if (!competitionHasStarted(comp, fixtures, currentDay)) return 'Aguarda início';
  return comp.currentPhase ?? 'Eliminatória';
}

// Conflict-free midweek continental days (all 2 mod 4, 2 days away from every 0 mod 4 national/Copa match)
export const CONTINENTAL_A_DAYS = [62, 118, 178] as const;
export const CONTINENTAL_B_DAYS = [66, 122, 182] as const;

export function getNationalLeagueSlotDays(totalRounds: number): number[] {
  const cupSet = new Set<number>(CUP_SLOT_INDICES);
  const leagueSlots: number[] = [];
  for (let i = 0; i < 43; i++) {
    if (!cupSet.has(i)) leagueSlots.push(getNationalSlotDay(i));
  }
  if (totalRounds >= leagueSlots.length) {
    // Expand beyond 43 if custom league has > 38 rounds
    const extra: number[] = [...leagueSlots];
    let nextDay = extra[extra.length - 1] + NATIONAL_SLOT_INTERVAL;
    while (extra.length < totalRounds) {
      extra.push(nextDay);
      nextDay += NATIONAL_SLOT_INTERVAL;
    }
    return extra;
  }
  if (totalRounds <= 0) return [];
  if (totalRounds === 1) return [leagueSlots[0]];

  // Spread rounds evenly across the 38 league slots, ending near the final week
  const selected: number[] = [];
  const lastIdx = leagueSlots.length - 1;
  for (let r = 0; r < totalRounds; r++) {
    const mapped = Math.round((r * lastIdx) / (totalRounds - 1));
    selected.push(leagueSlots[mapped]);
  }
  return selected;
}

function buildBalancedRoundRobinPairings(clubIds: string[], doubleRound: boolean): Array<Array<[string, string]>> {
  const list = [...clubIds];
  if (list.length % 2 !== 0) list.push('BYE');
  const n = list.length;
  const half = n / 2;
  const rotating = list.slice(1);
  const roundsFirst: Array<Array<[string, string]>> = [];

  for (let r = 0; r < n - 1; r++) {
    const ring = [list[0], ...rotating];
    const pairings: Array<[string, string]> = [];
    for (let i = 0; i < half; i++) {
      const a = ring[i];
      const b = ring[n - 1 - i];
      if (a === 'BYE' || b === 'BYE') continue;
      pairings.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    if (pairings.length > 0) {
      roundsFirst.push(pairings);
    }
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  if (!doubleRound) return roundsFirst;
  const roundsSecond = roundsFirst.map((pairings) =>
    pairings.map(([h, a]) => [a, h] as [string, string])
  );
  return [...roundsFirst, ...roundsSecond];
}

export function isFixtureConflictFreeOnDay(
  fixtures: MatchFixture[],
  clubA: string,
  clubB: string,
  candidateDay: number,
  minGapDays = 2
): boolean {
  for (const f of fixtures) {
    if (f.homeClubId !== clubA && f.awayClubId !== clubA && f.homeClubId !== clubB && f.awayClubId !== clubB) {
      continue;
    }
    if (Math.abs(f.day - candidateDay) < minGapDays) {
      return false;
    }
  }
  return true;
}

export function findConflictFreeDay(
  fixtures: MatchFixture[],
  clubA: string,
  clubB: string,
  preferredDay: number,
  minGapDays = 3
): number {
  const start = Math.max(2, preferredDay);
  for (const gap of [minGapDays, Math.min(2, minGapDays), 1]) {
    let day = start;
    for (let step = 0; step < 120; step++) {
      if (isFixtureConflictFreeOnDay(fixtures, clubA, clubB, day, gap)) {
        return day;
      }
      day++;
    }
  }
  return start;
}

export function sortFixturesBySchedule(fixtures: MatchFixture[]): MatchFixture[] {
  return [...fixtures].sort(
    (a, b) => a.day - b.day || a.round - b.round || a.id.localeCompare(b.id)
  );
}

interface StateGroupSpec {
  id: string;
  name: string;
  shortName: string;
  stateCode: string;
  clubs: Array<Club & ClubExtended>;
  doubleRound: boolean;
  prizeChampion: number;
  prizeRunnerUp: number;
}

function buildStateGroups(clubs: Array<Club & ClubExtended>): StateGroupSpec[] {
  const byState = new Map<string, Array<Club & ClubExtended>>();
  for (const c of clubs) {
    const st = (c.state || 'BR').toUpperCase();
    const arr = byState.get(st) ?? [];
    arr.push(c);
    byState.set(st, arr);
  }

  const groups: StateGroupSpec[] = [];
  const leftovers: Array<Club & ClubExtended> = [];

  const STATE_META: Record<string, { name: string; shortName: string }> = {
    SP: { name: 'Campeonato Paulista', shortName: 'Paulistão' },
    RJ: { name: 'Campeonato Carioca', shortName: 'Carioca' },
    MG: { name: 'Campeonato Mineiro', shortName: 'Mineiro' },
    RS: { name: 'Campeonato Gaúcho', shortName: 'Gauchão' },
    PR: { name: 'Campeonato Paranaense', shortName: 'Paranaense' },
    BA: { name: 'Campeonato Baiano', shortName: 'Baiano' },
    CE: { name: 'Campeonato Cearense', shortName: 'Cearense' },
    SC: { name: 'Campeonato Catarinense', shortName: 'Catarinense' },
    GO: { name: 'Campeonato Goiano', shortName: 'Goiano' },
    PE: { name: 'Campeonato Pernambucano', shortName: 'Pernambucano' },
  };

  const pushGroupOrSplit = (
    id: string,
    name: string,
    shortName: string,
    stateCode: string,
    pool: Array<Club & ClubExtended>,
    prizeChampion: number,
    prizeRunnerUp: number
  ) => {
    if (pool.length <= 8) {
      groups.push({
        id,
        name,
        shortName,
        stateCode,
        clubs: pool,
        doubleRound: pool.length <= 4,
        prizeChampion,
        prizeRunnerUp,
      });
      return;
    }
    // Split large state/regional pools (> 8 clubs) into balanced groups of <= 8 clubs
    // so early-season state rounds always finish by Day 21 (before NATIONAL_FIRST_DAY = 28).
    const sorted = [...pool].sort((a, b) => b.reputation - a.reputation);
    const numGroups = Math.ceil(sorted.length / 8);
    const buckets: Array<Array<Club & ClubExtended>> = Array.from({ length: numGroups }, () => []);
    sorted.forEach((club, idx) => {
      buckets[idx % numGroups].push(club);
    });
    const labels = ['A', 'B', 'C', 'D'];
    buckets.forEach((bucket, bIdx) => {
      if (bucket.length < 2) return;
      const suffix = labels[bIdx] ?? String(bIdx + 1);
      groups.push({
        id: `${id}-g${suffix.toLowerCase()}`,
        name: `${name} · Chave ${suffix}`,
        shortName: `${shortName} · Gr. ${suffix}`,
        stateCode,
        clubs: bucket,
        doubleRound: bucket.length <= 4,
        prizeChampion,
        prizeRunnerUp,
      });
    });
  };

  for (const [st, list] of byState.entries()) {
    if (list.length >= 3) {
      const meta = STATE_META[st] ?? {
        name: `Campeonato ${st}`,
        shortName: `Est. ${st}`,
      };
      pushGroupOrSplit(
        `est-${st.toLowerCase()}`,
        meta.name,
        meta.shortName,
        st,
        list,
        list.length >= 6 ? 1_600_000 : 1_200_000,
        list.length >= 6 ? 800_000 : 600_000
      );
    } else {
      leftovers.push(...list);
    }
  }

  // Group smaller states into regional tournaments so every club plays early-season football
  const neStates = new Set(['BA', 'CE', 'PE', 'AL', 'RN', 'PB', 'MA', 'PI', 'SE']);
  const sulStates = new Set(['PR', 'SC']);
  const ncStates = new Set(['GO', 'DF', 'MT', 'MS', 'PA', 'AM', 'TO', 'RO', 'AC', 'AP', 'RR']);

  const neClubs = leftovers.filter((c) => neStates.has((c.state || '').toUpperCase()));
  const sulClubs = leftovers.filter((c) => sulStates.has((c.state || '').toUpperCase()));
  const ncClubs = leftovers.filter((c) => ncStates.has((c.state || '').toUpperCase()));
  const otherClubs = leftovers.filter(
    (c) =>
      !neStates.has((c.state || '').toUpperCase()) &&
      !sulStates.has((c.state || '').toUpperCase()) &&
      !ncStates.has((c.state || '').toUpperCase())
  );

  const pushRegional = (
    id: string,
    name: string,
    shortName: string,
    stateCode: string,
    pool: Array<Club & ClubExtended>
  ) => {
    if (pool.length < 2) return;
    pushGroupOrSplit(id, name, shortName, stateCode, pool, 1_300_000, 650_000);
  };

  // Merge tiny leftover buckets if needed so nobody sits alone
  const oddLeftover: Array<Club & ClubExtended> = [...otherClubs];
  if (neClubs.length === 1) oddLeftover.push(...neClubs);
  else pushRegional('est-ne', 'Copa do Nordeste', 'Nordestão', 'NE', neClubs);

  if (sulClubs.length === 1) oddLeftover.push(...sulClubs);
  else pushRegional('est-sul', 'Copa Sul-Brasileira', 'Copa Sul', 'SUL', sulClubs);

  if (ncClubs.length === 1) oddLeftover.push(...ncClubs);
  else pushRegional('est-nc', 'Copa Norte-Centro', 'Norte-Centro', 'NC', ncClubs);

  if (oddLeftover.length >= 2) {
    pushRegional('est-reg', 'Torneio Regional', 'Regional', 'BR', oddLeftover);
  } else if (oddLeftover.length === 1 && groups.length > 0) {
    // Attach single orphan to smallest existing state/regional group
    const smallest = [...groups].sort((a, b) => a.clubs.length - b.clubs.length)[0];
    smallest.clubs.push(oddLeftover[0]);
    smallest.doubleRound = smallest.clubs.length <= 4;
  }

  return groups;
}

function getCupStageLabel(participantCount: number): string {
  if (participantCount <= 2) return 'Final';
  if (participantCount <= 4) return 'Semifinal';
  if (participantCount <= 8) return 'Quartas de Final';
  if (participantCount <= 16) return 'Oitavas de Final';
  return '1ª Fase';
}

export function formatCupQualificationTitle(nextStage: string, competitionLabel: string): string {
  const article =
    nextStage === 'Oitavas de Final' || nextStage === 'Quartas de Final' ? 'às' : 'à';
  return `Classificado ${article} ${nextStage} da ${competitionLabel}!`;
}

function largestPowerOfTwoAtMost(n: number): number {
  let p = 1;
  while (p * 2 <= n) p *= 2;
  return p;
}

export function buildSimultaneousCompetitions(params: {
  clubs: Array<Club & ClubExtended>;
  seasonYear: number;
  leagueDefinitions?: Array<{
    id: string;
    name: string;
    shortName: string;
    tier: LeagueTier;
    clubIds: string[];
    prizeTable?: Record<string, number>;
  }>;
  includeStateCups?: boolean;
  includeNationalCup?: boolean;
  guaranteedCupClubId?: string;
  seed?: number;
}): {
  competitions: CompetitionState[];
  fixtures: MatchFixture[];
} {
  const {
    clubs,
    seasonYear,
    includeStateCups = true,
    includeNationalCup = clubs.length >= 4,
    guaranteedCupClubId,
    seed = seasonYear,
  } = params;

  const competitions: CompetitionState[] = [];
  const allFixtures: MatchFixture[] = [];

  // 1. Estaduais / Regionais (Early Season Days 3..21 + Final on Day 24)
  if (includeStateCups && clubs.length >= 4) {
    const stateGroups = buildStateGroups(clubs);
    for (const grp of stateGroups) {
      const compId = `${grp.id}-${seasonYear}`;
      const roundsPairings = buildBalancedRoundRobinPairings(
        grp.clubs.map((c) => c.id),
        grp.doubleRound
      );
      const compFixtures: MatchFixture[] = [];
      let matchIdx = 1;
      roundsPairings.forEach((pairings, rIdx) => {
        const round = rIdx + 1;
        const day = 3 + rIdx * 3;
        pairings.forEach(([home, away]) => {
          const fix: MatchFixture = {
            id: `fix-${compId}-${matchIdx++}`,
            competitionId: compId,
            stageLabel: `Fase de Grupos · R${round}`,
            round,
            day,
            homeClubId: home,
            awayClubId: away,
            played: false,
            homeGoals: null,
            awayGoals: null,
            events: [],
            stats: null,
          };
          compFixtures.push(fix);
          allFixtures.push(fix);
        });
      });

      competitions.push({
        id: compId,
        name: `${grp.name} ${seasonYear}`,
        shortName: grp.shortName,
        type: 'state',
        tier: 3,
        stateCode: grp.stateCode,
        season: seasonYear,
        clubIds: grp.clubs.map((c) => c.id),
        fixtures: compFixtures,
        rules: {
          rounds: roundsPairings.length + 1,
          homeAndAway: grp.doubleRound,
          extraTimeOnDraw: true,
          penaltiesOnDraw: true,
          tiebreakers: ['points', 'won', 'goalDiff', 'goalsFor', 'h2h'],
        },
        prizeTable: {
          '1': grp.prizeChampion,
          '2': grp.prizeRunnerUp,
        },
        status: 'active',
        currentPhase: 'Fase de Grupos',
      });
    }
  }

  // 2. National Leagues (Série A + Série B + Série C + Série D or DataPack leagues)
  const inferredDefs =
    params.leagueDefinitions && params.leagueDefinitions.length > 0
      ? params.leagueDefinitions
      : (() => {
          const byLeague = new Map<string, Array<Club & ClubExtended>>();
          for (const c of clubs) {
            const lid = c.leagueId || `br-serie-a-${seasonYear}`;
            const arr = byLeague.get(lid) ?? [];
            arr.push(c);
            byLeague.set(lid, arr);
          }
          return Array.from(byLeague.entries()).map(([id, list]) => {
            const tier = getLeagueTierFromId(id);
            const shortName = getLeagueShortNameForTier(tier);
            return {
              id,
              name: `Liga Nacional ${shortName} ${seasonYear}`,
              shortName,
              tier,
              clubIds: list.map((c) => c.id),
              prizeTable: undefined as Record<string, number> | undefined,
            };
          });
        })();

  const presentTiers = new Set<number>(
    inferredDefs.filter((d) => d.clubIds.length >= 2).map((d) => d.tier)
  );

  for (const lDef of inferredDefs) {
    if (lDef.clubIds.length < 2) continue;
    const roundsPairings = buildBalancedRoundRobinPairings(lDef.clubIds, true);
    const slotDays = getNationalLeagueSlotDays(roundsPairings.length);
    const compFixtures: MatchFixture[] = [];
    let matchIdx = 1;

    roundsPairings.forEach((pairings, rIdx) => {
      const round = rIdx + 1;
      const day = slotDays[rIdx] ?? getNationalSlotDay(rIdx);
      pairings.forEach(([home, away]) => {
        const fix: MatchFixture = {
          id: `fix-${lDef.id}-${matchIdx++}`,
          competitionId: lDef.id,
          stageLabel: `Rodada ${round}`,
          round,
          day,
          homeClubId: home,
          awayClubId: away,
          played: false,
          homeGoals: null,
          awayGoals: null,
          events: [],
          stats: null,
        };
        compFixtures.push(fix);
        allFixtures.push(fix);
      });
    });

    const hasHigherTier = presentTiers.has(lDef.tier - 1);
    const hasLowerTier = presentTiers.has(lDef.tier + 1);
    const defaultPrizeTable: Record<string, number> =
      lDef.tier === 1
        ? { '1': 18_000_000, '2': 14_500_000, '3': 12_000_000, '4': 10_000_000 }
        : lDef.tier === 2
          ? { '1': 7_500_000, '2': 6_000_000, '3': 5_000_000, '4': 4_200_000 }
          : lDef.tier === 3
            ? { '1': 2_800_000, '2': 2_200_000, '3': 1_750_000, '4': 1_400_000 }
            : { '1': 1_200_000, '2': 950_000, '3': 750_000, '4': 600_000 };

    competitions.push({
      id: lDef.id,
      name: lDef.name,
      shortName: lDef.shortName,
      type: 'league',
      tier: lDef.tier,
      season: seasonYear,
      clubIds: [...lDef.clubIds],
      fixtures: compFixtures,
      rules: {
        rounds: roundsPairings.length,
        homeAndAway: true,
        promotedCount: hasHigherTier ? 4 : 0,
        relegatedCount: hasLowerTier ? 4 : 0,
        tiebreakers: ['points', 'won', 'goalDiff', 'goalsFor', 'h2h'],
      },
      prizeTable: lDef.prizeTable ?? defaultPrizeTable,
      status: 'active',
      currentPhase: 'Pontos Corridos',
    });
  }

  // 3. Copa Nacional (Eliminatória nacional com até 32 clubes de todas as divisões)
  if (includeNationalCup && clubs.length >= 4) {
    const bracketSize = Math.min(32, largestPowerOfTwoAtMost(clubs.length));
    const rankedClubs = [...clubs].sort(
      (a, b) =>
        (5 - getLeagueTierFromId(a.leagueId)) * 100 -
          (5 - getLeagueTierFromId(b.leagueId)) * 100 ||
        a.reputation - b.reputation
    );
    // Keep top `bracketSize` by tier/reputation, always guaranteeing the user club participates
    let participants = rankedClubs.slice(rankedClubs.length - bracketSize);
    if (
      guaranteedCupClubId &&
      !participants.some((c) => c.id === guaranteedCupClubId)
    ) {
      const guaranteedClub = rankedClubs.find((c) => c.id === guaranteedCupClubId);
      if (guaranteedClub) {
        participants = [guaranteedClub, ...participants.slice(1)];
      }
    }
    const pot2 = participants.slice(0, bracketSize / 2); // lower tier / lower rep host 1st leg
    const pot1 = participants.slice(bracketSize / 2);

    // Deterministic rotation of pot2 by seed for variety across seasons
    const shift = seed % pot2.length;
    const rotatedPot2 = [...pot2.slice(shift), ...pot2.slice(0, shift)];

    const cupId = `br-copa-${seasonYear}`;
    const totalPhases = Math.round(Math.log2(bracketSize));
    const copaDays = getCopaDays();
    const firstPhaseDay = copaDays[Math.max(0, copaDays.length - totalPhases)];
    const stageLabel = getCupStageLabel(bracketSize);

    const cupFixtures: MatchFixture[] = [];
    for (let i = 0; i < bracketSize / 2; i++) {
      const home = rotatedPot2[i];
      const away = pot1[pot1.length - 1 - i];
      const fix: MatchFixture = {
        id: `fix-${cupId}-r1-${i + 1}`,
        competitionId: cupId,
        stageLabel,
        round: 1,
        day: firstPhaseDay,
        homeClubId: home.id,
        awayClubId: away.id,
        played: false,
        homeGoals: null,
        awayGoals: null,
        extraTime: false,
        decidedByPenalties: false,
        events: [],
        stats: null,
      };
      cupFixtures.push(fix);
      allFixtures.push(fix);
    }

    competitions.push({
      id: cupId,
      name: `Copa do Brasil ${seasonYear}`,
      shortName: 'Copa Nacional',
      type: 'cup',
      tier: 1,
      season: seasonYear,
      clubIds: participants.map((c) => c.id),
      fixtures: cupFixtures,
      rules: {
        rounds: totalPhases,
        homeAndAway: false,
        extraTimeOnDraw: true,
        penaltiesOnDraw: true,
      },
      prizeTable: {
        '32': 350_000,
        '16': 700_000,
        '8': 1_400_000,
        '4': 2_600_000,
        '2': 4_500_000,
        '1': 9_000_000,
      },
      status: 'active',
      currentPhase: stageLabel,
    });
  }

  // 4. Competições Continentais (Copa Continental para Top 8 Série A e Copa Sul para 9º–16º Série A)
  // Agendadas em datas 2 mod 4 (meio de semana livre, sem nenhum conflito com Série A/B ou Copa Nacional)
  if (includeNationalCup) {
    const serieAClubs = [...clubs]
      .filter((c) => getLeagueTierFromId(c.leagueId) === 1)
      .sort((a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id));

    const buildContinentalCup = (spec: {
      id: string;
      name: string;
      shortName: string;
      tier: 1 | 2;
      participants: Array<Club & ClubExtended>;
      firstDay: number;
      prizeTable: Record<string, number>;
    }) => {
      if (spec.participants.length < 8) return;
      const seeded = spec.participants.slice(0, 8);
      const qfFixtures: MatchFixture[] = [];
      for (let i = 0; i < 4; i++) {
        const home = seeded[i];
        const away = seeded[7 - i];
        const scheduledDay = findConflictFreeDay(allFixtures, home.id, away.id, spec.firstDay, 2);
        const fix: MatchFixture = {
          id: `fix-${spec.id}-r1-${i + 1}`,
          competitionId: spec.id,
          stageLabel: 'Quartas de Final',
          round: 1,
          day: scheduledDay,
          homeClubId: home.id,
          awayClubId: away.id,
          played: false,
          homeGoals: null,
          awayGoals: null,
          extraTime: false,
          decidedByPenalties: false,
          events: [],
          stats: null,
        };
        qfFixtures.push(fix);
        allFixtures.push(fix);
      }

      competitions.push({
        id: spec.id,
        name: spec.name,
        shortName: spec.shortName,
        type: 'continental',
        tier: spec.tier,
        season: seasonYear,
        clubIds: seeded.map((c) => c.id),
        fixtures: qfFixtures,
        rules: {
          rounds: 3,
          homeAndAway: false,
          extraTimeOnDraw: true,
          penaltiesOnDraw: true,
        },
        prizeTable: spec.prizeTable,
        status: 'active',
        currentPhase: 'Quartas de Final',
      });
    };

    if (serieAClubs.length >= 8) {
      buildContinentalCup({
        id: `sa-continental-${seasonYear}`,
        name: `Copa Continental ${seasonYear}`,
        shortName: 'Copa Continental',
        tier: 1,
        participants: serieAClubs.slice(0, 8),
        firstDay: CONTINENTAL_A_DAYS[0],
        prizeTable: {
          '8': 1_800_000,
          '4': 3_500_000,
          '2': 6_500_000,
          '1': 14_000_000,
        },
      });
    }

    if (serieAClubs.length >= 16) {
      buildContinentalCup({
        id: `sa-sul-${seasonYear}`,
        name: `Copa Sul-Americana ${seasonYear}`,
        shortName: 'Copa Sul',
        tier: 2,
        participants: serieAClubs.slice(8, 16),
        firstDay: CONTINENTAL_B_DAYS[0],
        prizeTable: {
          '8': 950_000,
          '4': 1_900_000,
          '2': 3_600_000,
          '1': 7_200_000,
        },
      });
    }
  }

  return {
    competitions,
    fixtures: sortFixturesBySchedule(allFixtures),
  };
}

export function getFixtureWinnerId(fix: MatchFixture): string | null {
  if (!fix.played || fix.homeGoals === null || fix.awayGoals === null) return null;
  if (fix.homeGoals > fix.awayGoals) return fix.homeClubId;
  if (fix.awayGoals > fix.homeGoals) return fix.awayClubId;
  if (fix.decidedByPenalties && fix.penaltyHome != null && fix.penaltyAway != null) {
    if (fix.penaltyHome > fix.penaltyAway) return fix.homeClubId;
    if (fix.penaltyAway > fix.penaltyHome) return fix.awayClubId;
  }
  return null;
}

export function isKnockoutFixture(
  fix: MatchFixture,
  competitions?: CompetitionState[]
): boolean {
  const comp = competitions?.find((c) => c.id === fix.competitionId);
  if (comp?.type === 'cup' || comp?.type === 'continental') return true;
  if (comp?.type === 'state' && fix.stageLabel === 'Final') return true;
  if (
    fix.stageLabel === 'Final' ||
    fix.stageLabel === 'Semifinal' ||
    fix.stageLabel === 'Quartas de Final' ||
    fix.stageLabel === 'Oitavas de Final' ||
    fix.stageLabel === '1ª Fase'
  ) {
    return true;
  }
  return Boolean(comp?.rules.penaltiesOnDraw && comp.type !== 'league' && comp.type !== 'state');
}

export function resolveKnockoutDrawOnResult(
  simRes: ReturnType<typeof mapSimResultToLegacy>,
  homeClub: Club,
  awayClub: Club,
  competitions: CompetitionState[] | undefined,
  rng: SeededRng
): ReturnType<typeof mapSimResultToLegacy> {
  const fix = simRes.fixture;
  if (!isKnockoutFixture(fix, competitions)) return simRes;
  if (fix.homeGoals === null || fix.awayGoals === null || fix.homeGoals !== fix.awayGoals) {
    return simRes;
  }

  // Extra time (91'..120'): slight chance of decisive goal
  let homeGoals = fix.homeGoals;
  let awayGoals = fix.awayGoals;
  const events = [...fix.events];
  const reasons = [...simRes.reasons];
  const homeGoalScorers = [...simRes.homeGoalScorers];
  const awayGoalScorers = [...simRes.awayGoalScorers];

  const homeAtt =
    homeClub.players.filter((p) => p.position === 'ST' || p.position === 'AM' || p.position === 'LW' || p.position === 'RW')[0] ??
    homeClub.players[homeClub.players.length - 1];
  const awayAtt =
    awayClub.players.filter((p) => p.position === 'ST' || p.position === 'AM' || p.position === 'LW' || p.position === 'RW')[0] ??
    awayClub.players[awayClub.players.length - 1];

  const etRoll = rng.next();
  if (etRoll < 0.24 && homeAtt) {
    homeGoals += 1;
    homeGoalScorers.push(homeAtt.id);
    events.push({
      minute: 108,
      type: 'goal',
      clubId: homeClub.id,
      playerName: homeAtt.name,
      text: `PRORROGAÇÃO! ${homeAtt.name} marca aos 108' e coloca o ${homeClub.shortName} na frente!`,
    });
  } else if (etRoll >= 0.24 && etRoll < 0.44 && awayAtt) {
    awayGoals += 1;
    awayGoalScorers.push(awayAtt.id);
    events.push({
      minute: 112,
      type: 'goal',
      clubId: awayClub.id,
      playerName: awayAtt.name,
      text: `PRORROGAÇÃO! ${awayAtt.name} desempata aos 112' para o ${awayClub.shortName}!`,
    });
  }

  let decidedByPenalties = false;
  let penaltyHome: number | null = null;
  let penaltyAway: number | null = null;

  if (homeGoals === awayGoals) {
    decidedByPenalties = true;
    const hGk = homeClub.players.find((p) => p.position === 'GK')?.attributes.gk ?? 72;
    const aGk = awayClub.players.find((p) => p.position === 'GK')?.attributes.gk ?? 72;
    const hSkill = Math.max(0.62, Math.min(0.86, 0.75 + (homeClub.reputation - aGk) * 0.002));
    const aSkill = Math.max(0.62, Math.min(0.86, 0.75 + (awayClub.reputation - hGk) * 0.002));

    let ph = 0;
    let pa = 0;
    for (let kick = 0; kick < 5; kick++) {
      if (rng.chance(hSkill)) ph++;
      if (rng.chance(aSkill)) pa++;
    }
    let suddenDeath = 0;
    while (ph === pa && suddenDeath < 30) {
      const hHit = rng.chance(hSkill);
      const aHit = rng.chance(aSkill);
      if (hHit) ph++;
      if (aHit) pa++;
      suddenDeath++;
    }
    if (ph === pa) {
      // Deterministic safety tiebreak if a degenerate RNG produced 30 consecutive ties
      if (hSkill >= aSkill) ph++;
      else pa++;
    }
    penaltyHome = ph;
    penaltyAway = pa;
    const penWinner = ph > pa ? homeClub : awayClub;
    events.push({
      minute: 120,
      type: 'penalty',
      clubId: penWinner.id,
      playerName: penWinner.shortName,
      text: `PÊNALTIS! ${homeClub.shortName} ${ph} x ${pa} ${awayClub.shortName} — ${penWinner.name} avança!`,
    });
    reasons.push(`Decisão por pênaltis: ${homeClub.shortName} ${ph} x ${pa} ${awayClub.shortName}.`);
  } else {
    const etWinner = homeGoals > awayGoals ? homeClub : awayClub;
    reasons.push(`Decisão na prorrogação: ${etWinner.name} venceu por ${homeGoals} x ${awayGoals}.`);
  }

  const nextSummary = `${homeClub.shortName} ${homeGoals} x ${awayGoals} ${awayClub.shortName}${
    decidedByPenalties ? ` (Pênaltis ${penaltyHome}x${penaltyAway})` : ' (Prorrogação)'
  }`;

  return {
    ...simRes,
    homeGoalScorers,
    awayGoalScorers,
    reasons,
    fixture: {
      ...fix,
      homeGoals,
      awayGoals,
      extraTime: true,
      decidedByPenalties,
      penaltyHome,
      penaltyAway,
      events,
      stats: fix.stats
        ? {
            ...fix.stats,
            tacticalSummary: nextSummary,
            reasons,
          }
        : null,
    },
  };
}

/**
 * Syncs CompetitionState[] with updated fixtures, advances completed group/knockout stages
 * into Finals / next Copa phases, awards cup/state trophies & prize money cleanly.
 */
export function advanceCompetitionStages(params: {
  clubs: Array<Club & ClubExtended>;
  fixtures: MatchFixture[];
  competitions: CompetitionState[];
  userClubId: string;
  currentDay: number;
  seasonYear: number;
  finances: FinanceEntry[];
  news: NewsItem[];
  trophies: TrophyRecord[];
}): {
  clubs: Array<Club & ClubExtended>;
  fixtures: MatchFixture[];
  competitions: CompetitionState[];
  finances: FinanceEntry[];
  news: NewsItem[];
  trophies: TrophyRecord[];
} {
  const clubMap = new Map(params.clubs.map((c) => [c.id, { ...c }]));
  let allFixtures = [...params.fixtures];
  const nextFinances = [...params.finances];
  const nextNews = [...params.news];
  const nextTrophies = [...params.trophies];
  const copaDays = getCopaDays();

  const nextComps: CompetitionState[] = params.competitions.map((comp) => {
    const compFixtures = allFixtures.filter((f) => f.competitionId === comp.id);
    if (comp.status === 'finished') {
      return { ...comp, fixtures: compFixtures };
    }

    // 1. State competition: once group rounds complete, create Final (1st vs 2nd); once Final finishes, crown champion
    if (comp.type === 'state') {
      const hasFinal = compFixtures.some((f) => f.stageLabel === 'Final');
      const allGroupDone =
        compFixtures.length > 0 && compFixtures.every((f) => f.played);

      if (!hasFinal && allGroupDone && comp.clubIds.length >= 2) {
        const compClubs = comp.clubIds
          .map((id) => clubMap.get(id))
          .filter((c): c is Club & ClubExtended => Boolean(c));
        const table = computeStandings(compClubs, compFixtures, comp.id);
        if (table.length >= 2) {
          const first = table[0];
          const second = table[1];
          const maxDay = Math.max(...compFixtures.map((f) => f.day));
          const maxRound = Math.max(...compFixtures.map((f) => f.round));
          const finalDay = findConflictFreeDay(allFixtures, first.clubId, second.clubId, Math.max(24, maxDay + 3), 3);
          const finalFix: MatchFixture = {
            id: `fix-${comp.id}-final`,
            competitionId: comp.id,
            stageLabel: 'Final',
            round: maxRound + 1,
            day: finalDay,
            homeClubId: first.clubId,
            awayClubId: second.clubId,
            played: false,
            homeGoals: null,
            awayGoals: null,
            extraTime: false,
            decidedByPenalties: false,
            events: [],
            stats: null,
          };
          compFixtures.push(finalFix);
          allFixtures.push(finalFix);

          if (first.clubId === params.userClubId || second.clubId === params.userClubId) {
            nextNews.unshift({
              id: `news-final-${comp.id}`,
              day: params.currentDay,
              category: 'competicoes',
              title: `Final definida no ${comp.shortName ?? comp.name}!`,
              body: `${first.clubName} e ${second.clubName} decidem o título estadual no Dia ${finalDay}.`,
              read: false,
            });
          }

          return {
            ...comp,
            fixtures: compFixtures,
            currentPhase: 'Final',
          };
        }
      }

      if (hasFinal) {
        const finalFix = compFixtures.find((f) => f.stageLabel === 'Final');
        if (finalFix?.played) {
          const winnerId = getFixtureWinnerId(finalFix);
          const runnerId =
            winnerId === finalFix.homeClubId ? finalFix.awayClubId : finalFix.homeClubId;
          const winnerClub = winnerId ? clubMap.get(winnerId) : undefined;
          const runnerClub = clubMap.get(runnerId);

          if (winnerClub) {
            const prizeChamp = comp.prizeTable['1'] ?? 1_200_000;
            winnerClub.budget += prizeChamp;
            if (winnerClub.id === params.userClubId) {
              nextFinances.unshift({
                id: `fin-champ-${comp.id}`,
                day: params.currentDay,
                label: `Premiação Campeão — ${comp.shortName ?? comp.name}`,
                amount: prizeChamp,
                category: 'premiacao',
              });
              if (!nextTrophies.some((t) => t.competition === comp.name && t.year === params.seasonYear)) {
                nextTrophies.unshift({
                  id: `trp-${params.seasonYear}-${comp.id}`,
                  title: `Campeão — ${comp.shortName ?? comp.name}`,
                  competition: comp.name,
                  year: params.seasonYear,
                  clubName: winnerClub.name,
                  tier: 2,
                });
              }
            }
          }
          if (runnerClub) {
            const prizeVice = comp.prizeTable['2'] ?? 600_000;
            runnerClub.budget += prizeVice;
            if (runnerClub.id === params.userClubId) {
              nextFinances.unshift({
                id: `fin-vice-${comp.id}`,
                day: params.currentDay,
                label: `Premiação Vice-Campeão — ${comp.shortName ?? comp.name}`,
                amount: prizeVice,
                category: 'premiacao',
              });
            }
          }

          if (winnerClub && (winnerClub.id === params.userClubId || runnerClub?.id === params.userClubId)) {
            nextNews.unshift({
              id: `news-champ-${comp.id}`,
              day: params.currentDay,
              category: 'competicoes',
              title: `${winnerClub.name} conquista o ${comp.shortName ?? comp.name}!`,
              body: `Final encerrada contra o ${runnerClub?.name ?? ''}. Premiação creditada no caixa.`,
              read: false,
            });
          }

          return {
            ...comp,
            fixtures: compFixtures,
            status: 'finished',
            championClubId: winnerId,
            runnerUpClubId: runnerId,
            currentPhase: 'Encerrada',
          };
        }
      }
      return { ...comp, fixtures: compFixtures };
    }

    // 2. Copa Nacional e Competições Continentais: avanço de mata-mata até a Final
    if ((comp.type === 'cup' || comp.type === 'continental') && compFixtures.length > 0) {
      const latestRound = Math.max(...compFixtures.map((f) => f.round));
      const latestFixes = compFixtures.filter((f) => f.round === latestRound);
      if (latestFixes.length > 0 && latestFixes.every((f) => f.played)) {
        const winners: string[] = [];
        for (const f of latestFixes) {
          const winId = getFixtureWinnerId(f) ?? f.homeClubId;
          winners.push(winId);
        }

        if (winners.length === 1) {
          const finalFix = latestFixes[0];
          const winnerId = winners[0];
          const runnerId =
            winnerId === finalFix.homeClubId ? finalFix.awayClubId : finalFix.homeClubId;
          const champ = clubMap.get(winnerId);
          const vice = clubMap.get(runnerId);

          if (champ) {
            const p1 = comp.prizeTable['1'] ?? 9_000_000;
            champ.budget += p1;
            if (champ.id === params.userClubId) {
              nextFinances.unshift({
                id: `fin-champ-${comp.id}`,
                day: params.currentDay,
                label: `Premiação Campeão — ${comp.name}`,
                amount: p1,
                category: 'premiacao',
              });
              if (!nextTrophies.some((t) => t.competition === comp.name && t.year === params.seasonYear)) {
                nextTrophies.unshift({
                  id: `trp-${params.seasonYear}-${comp.id}`,
                  title: `Campeão da ${comp.shortName ?? comp.name}`,
                  competition: comp.name,
                  year: params.seasonYear,
                  clubName: champ.name,
                  tier: 1,
                });
              }
            }
          }
          if (vice) {
            const p2 = comp.prizeTable['2'] ?? 4_500_000;
            vice.budget += p2;
            if (vice.id === params.userClubId) {
              nextFinances.unshift({
                id: `fin-vice-${comp.id}`,
                day: params.currentDay,
                label: `Premiação Vice — ${comp.name}`,
                amount: p2,
                category: 'premiacao',
              });
            }
          }

          nextNews.unshift({
            id: `news-cup-champ-${comp.id}`,
            day: params.currentDay,
            category: 'competicoes',
            title: `${champ?.name ?? 'Campeão'} levanta a ${comp.name}!`,
            body: `Vitória decisiva sobre o ${vice?.name ?? 'adversário'} encerra a competição nacional.`,
            read: false,
          });

          return {
            ...comp,
            fixtures: compFixtures,
            status: 'finished',
            championClubId: winnerId,
            runnerUpClubId: runnerId,
            currentPhase: 'Encerrada',
          };
        }

        // Advance to next knockout phase
        const nextRound = latestRound + 1;
        const nextStage = getCupStageLabel(winners.length);
        const phasePrizeKey = String(winners.length);
        const phasePrize = comp.prizeTable[phasePrizeKey] ?? 700_000;

        for (const wid of winners) {
          const wClub = clubMap.get(wid);
          if (wClub) {
            wClub.budget += phasePrize;
            if (wClub.id === params.userClubId) {
              nextFinances.unshift({
                id: `fin-cup-adv-${comp.id}-r${nextRound}`,
                day: params.currentDay,
                label: `Cota de classificação (${nextStage}) — ${comp.shortName ?? comp.name}`,
                amount: phasePrize,
                category: 'premiacao',
              });
            }
          }
        }

        const remainingPhasesAfterThis = Math.round(Math.log2(winners.length));
        const stageDays =
          comp.type === 'continental'
            ? comp.id.includes('sul')
              ? [...CONTINENTAL_B_DAYS]
              : [...CONTINENTAL_A_DAYS]
            : copaDays;
        const desiredCupDay =
          stageDays[Math.max(0, stageDays.length - remainingPhasesAfterThis)] ??
          Math.max(...latestFixes.map((f) => f.day)) + 24;
        const minGap = comp.type === 'continental' ? 2 : 3;

        for (let i = 0; i + 1 < winners.length; i += 2) {
          const homeId = nextRound % 2 === 0 ? winners[i + 1] : winners[i];
          const awayId = homeId === winners[i] ? winners[i + 1] : winners[i];
          const scheduledDay = findConflictFreeDay(
            allFixtures,
            homeId,
            awayId,
            Math.max(params.currentDay + 4, desiredCupDay),
            minGap
          );
          const nextFix: MatchFixture = {
            id: `fix-${comp.id}-r${nextRound}-${i / 2 + 1}`,
            competitionId: comp.id,
            stageLabel: nextStage,
            round: nextRound,
            day: scheduledDay,
            homeClubId: homeId,
            awayClubId: awayId,
            played: false,
            homeGoals: null,
            awayGoals: null,
            extraTime: false,
            decidedByPenalties: false,
            events: [],
            stats: null,
          };
          compFixtures.push(nextFix);
          allFixtures.push(nextFix);
        }

        if (winners.includes(params.userClubId)) {
          nextNews.unshift({
            id: `news-cup-next-${comp.id}-r${nextRound}`,
            day: params.currentDay,
            category: 'competicoes',
            title: formatCupQualificationTitle(nextStage, comp.shortName ?? comp.name),
            body: `Cota de avanço depositada no caixa. Confira a agenda para o próximo confronto eliminatório.`,
            read: false,
          });
        }

        return {
          ...comp,
          fixtures: compFixtures,
          currentPhase: nextStage,
        };
      }

      return { ...comp, fixtures: compFixtures };
    }

    // 3. League competition completion tracking
    if (comp.type === 'league' && compFixtures.length > 0 && compFixtures.every((f) => f.played)) {
      const compClubs = comp.clubIds
        .map((id) => clubMap.get(id))
        .filter((c): c is Club & ClubExtended => Boolean(c));
      const table = computeStandings(compClubs, compFixtures, comp.id);
      return {
        ...comp,
        fixtures: compFixtures,
        status: 'finished',
        championClubId: table[0]?.clubId ?? null,
        runnerUpClubId: table[1]?.clubId ?? null,
        currentPhase: 'Encerrada',
      };
    }

    return { ...comp, fixtures: compFixtures };
  });

  return {
    clubs: Array.from(clubMap.values()),
    fixtures: sortFixturesBySchedule(allFixtures),
    competitions: nextComps,
    finances: nextFinances.slice(0, 60),
    news: nextNews.slice(0, 40),
    trophies: nextTrophies,
  };
}

/**
 * Schedules a friendly fixture on an open date where neither club plays within 2 days.
 */
export function scheduleFriendlyMatch(
  state: GameState,
  opponentClubId: string,
  preferredDay?: number
): { state: GameState; error?: string; fixture?: MatchFixture } {
  if (opponentClubId === state.userClubId) {
    return { state, error: 'Escolha outro clube para disputar o amistoso.' };
  }
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const opponent = state.clubs.find((c) => c.id === opponentClubId);
  if (!userClub || !opponent) {
    return { state, error: 'Clube adversário não encontrado.' };
  }

  const startSearchDay = Math.max(state.currentDay + 1, preferredDay ?? state.currentDay + 2);
  let chosenDay: number | null = null;
  for (let d = startSearchDay; d <= state.currentDay + 45; d++) {
    if (isFixtureConflictFreeOnDay(state.fixtures, userClub.id, opponent.id, d, 2)) {
      chosenDay = d;
      break;
    }
  }
  if (chosenDay === null) {
    return { state, error: 'Agenda lotada nos próximos 45 dias. Não foi possível encaixar o amistoso.' };
  }

  const friendlyCompId = `amistosos-${state.seasonYear}`;
  const friendlyFix: MatchFixture = {
    id: `fix-amistoso-${chosenDay}-${userClub.shortName}-${opponent.shortName}`,
    competitionId: friendlyCompId,
    stageLabel: 'Amistoso Preparatório',
    round: 1,
    day: chosenDay,
    homeClubId: userClub.id,
    awayClubId: opponent.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };

  const existingComps = [...(state.competitions ?? [])];
  const existingFriendly = existingComps.find((c) => c.id === friendlyCompId);
  const nextComps = existingFriendly
    ? existingComps.map((c) =>
        c.id === friendlyCompId
          ? {
              ...c,
              clubIds: Array.from(new Set([...c.clubIds, userClub.id, opponent.id])),
              fixtures: [...c.fixtures, friendlyFix],
            }
          : c
      )
    : [
        ...existingComps,
        {
          id: friendlyCompId,
          name: `Amistosos ${state.seasonYear}`,
          shortName: 'Amistosos',
          type: 'friendly' as const,
          season: state.seasonYear,
          clubIds: [userClub.id, opponent.id],
          fixtures: [friendlyFix],
          rules: {},
          prizeTable: {},
          status: 'active' as const,
        },
      ];

  const nextNews: NewsItem[] = [
    {
      id: `news-friendly-${state.seasonYear}-d${chosenDay}-${opponent.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'competicoes' as const,
      title: `Amistoso marcado: ${userClub.shortName} x ${opponent.shortName}`,
      body: `Confronto preparatório confirmado no calendário oficial para o Dia ${chosenDay}.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  return {
    fixture: friendlyFix,
    state: {
      ...state,
      fixtures: sortFixturesBySchedule([...state.fixtures, friendlyFix]),
      competitions: nextComps,
      news: nextNews,
      lastAiReasons: [`Amistoso agendado contra ${opponent.name} para o Dia ${chosenDay}.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Helper to execute simulation for a set of AI-only fixtures (no user club involved).
 */
export function simulateBatchAiFixtures(
  fixturesToRun: MatchFixture[],
  clubs: Array<Club & ClubExtended>,
  competitions: CompetitionState[] | undefined,
  rng: SeededRng,
  userClubId: string
): Map<string, ReturnType<typeof mapSimResultToLegacy>> {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const out = new Map<string, ReturnType<typeof mapSimResultToLegacy>>();
  for (const fix of fixturesToRun) {
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;
    const raw = simulateMatch(fix, home, away, () => rng.next(), userClubId);
    const resolved = resolveKnockoutDrawOnResult(raw, home, away, competitions, rng);
    out.set(fix.id, resolved);
  }
  return out;
}

export function applyMatchImpactOnClubs(
  clubs: Array<Club & ClubExtended>,
  fixtures: MatchFixture[],
  resultsByFixtureId: Map<string, ReturnType<typeof mapSimResultToLegacy>>,
  userClubId: string
): {
  clubs: Array<Club & ClubExtended>;
  fixtures: MatchFixture[];
  userAiReasons: string[];
} {
  const clubMap = new Map<string, Club & ClubExtended>(
    clubs.map((c) => [c.id, { ...c, players: c.players.map((p) => ({ ...p })) }])
  );
  const userAiReasons: string[] = [];

  const updatedFixtures = fixtures.map((fix) => {
    const sim = resultsByFixtureId.get(fix.id);
    if (!sim || fix.played) return fix;
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) return fix;

    if (fix.homeClubId === userClubId || fix.awayClubId === userClubId) {
      userAiReasons.push(...sim.reasons);
    }

    const applySide = (
      club: Club & ClubExtended,
      starterIds: string[],
      subInIds: string[],
      staminaEnd: Record<string, number>,
      goalScorers: string[],
      assisters: string[],
      wonMatch: boolean,
      lostMatch: boolean,
      goalsConceded: number,
      isBigMatch: boolean
    ) => {
      const starterSet = new Set(starterIds);
      const participated = new Set([...starterIds, ...subInIds]);
      const goalCount = new Map<string, number>();
      goalScorers.forEach((id) => goalCount.set(id, (goalCount.get(id) ?? 0) + 1));
      const assistCount = new Map<string, number>();
      assisters.forEach((id) => assistCount.set(id, (assistCount.get(id) ?? 0) + 1));

      club.consecutiveWins = wonMatch ? (club.consecutiveWins ?? 0) + 1 : 0;
      club.consecutiveLosses = lostMatch ? (club.consecutiveLosses ?? 0) + 1 : 0;
      const onBadStreak = (club.consecutiveLosses ?? 0) >= 3;

      club.players = club.players.map((p: Player) => {
        const played = participated.has(p.id);
        const goals = goalCount.get(p.id) ?? 0;
        const assists = assistCount.get(p.id) ?? 0;
        const yellows = sim.yellowCardPlayerIds.filter((id) => id === p.id).length;
        const hasRed = sim.redCardPlayerIds.includes(p.id);
        const totalYellows = p.yellowCards + yellows;
        const hitSuspension = hasRed || (yellows > 0 && totalYellows % 3 === 0);
        const injDetail = sim.injuredDetails.find((i) => i.playerId === p.id);

        const rawRating =
          sim.playerRatings[p.id] ??
          (played
            ? Math.min(9.8, Math.max(5.4, 6.6 + goals * 0.9 + assists * 0.5 + (wonMatch ? 0.4 : lostMatch ? -0.3 : 0)))
            : p.averageRating);
        const matchRating = Number.isFinite(rawRating) ? rawRating : 6.7;
        const nextApps = p.appearances + (played ? 1 : 0);
        const baseAvg = Number.isFinite(p.averageRating) ? p.averageRating : 6.7;
        const nextAvg = played
          ? Number(((baseAvg * p.appearances + matchRating) / Math.max(1, nextApps)).toFixed(1))
          : baseAvg;

        const injDays = injDetail ? injDetail.days : p.injuredDays;
        const servingBan = !played && p.suspensionMatches > 0;
        const susp = hitSuspension
          ? Math.max(1, servingBan ? p.suspensionMatches : 1)
          : servingBan
            ? Math.max(0, p.suspensionMatches - 1)
            : Math.max(0, played ? p.suspensionMatches - 1 : p.suspensionMatches);

        const deepDeltas = computePlayerMatchDeepStatDeltas({
          player: p,
          played,
          isStarter: starterSet.has(p.id),
          goals,
          assists,
          matchRating,
          goalsConceded,
          isBigMatch,
        });

        const availableOnBench = !played && p.injuredDays === 0 && p.suspensionMatches === 0;
        const nextUnused = played ? 0 : availableOnBench ? (p.consecutiveUnusedMatches ?? 0) + 1 : (p.consecutiveUnusedMatches ?? 0);
        const wantsMinutes =
          p.importance === 'Pilar' ||
          p.importance === 'Titular' ||
          p.squadRole === 'Titular' ||
          (p.personality?.minutesExpectation ?? 60) >= 65;
        const benchMoralePenalty =
          availableOnBench && nextUnused >= 3 && wantsMinutes
            ? ((p.personality?.patience ?? 55) < 55 ? -4 : -2)
            : 0;
        const streakMoralePenalty =
          onBadStreak && lostMatch
            ? ((p.personality?.pressureResistance ?? 60) < 58 || (p.personality?.ambition ?? 60) >= 75 ? -3 : -1)
            : 0;

        const nextPersonality = p.personality
          ? {
              ...p.personality,
              coachRelation: Math.max(
                10,
                Math.min(
                  99,
                  (p.personality.coachRelation ?? 68) +
                    (wonMatch && played ? 1 : 0) +
                    (benchMoralePenalty < 0 ? -2 : 0) +
                    (streakMoralePenalty <= -3 ? -2 : 0)
                )
              ),
            }
          : p.personality;

        return {
          ...p,
          ...deepDeltas,
          personality: nextPersonality,
          consecutiveUnusedMatches: nextUnused,
          goals: p.goals + goals,
          assists: p.assists + assists,
          appearances: nextApps,
          averageRating: nextAvg,
          yellowCards: totalYellows,
          redCards: p.redCards + (hasRed ? 1 : 0),
          stamina: played
            ? Math.max(
                30,
                Math.min(
                  100,
                  Math.round(
                    Number.isFinite(staminaEnd[p.id])
                      ? staminaEnd[p.id]
                      : Math.max(40, (Number.isFinite(p.stamina) ? p.stamina : 80) - 15)
                  )
                )
              )
            : p.stamina,
          morale: Math.min(
            99,
            Math.max(
              20,
              p.morale + (wonMatch ? 3 : lostMatch ? -3 : 0) + benchMoralePenalty + streakMoralePenalty
            )
          ),
          injuredDays: injDays,
          injuryType: injDetail ? injDetail.label : p.injuryType,
          injurySeverity: injDetail ? injDetail.severity : p.injurySeverity,
          injuryHistoryCount: injDetail ? (p.injuryHistoryCount ?? 0) + 1 : p.injuryHistoryCount,
          suspensionMatches: susp,
          status:
            injDays > 0
              ? 'injured'
              : susp > 0
                ? 'suspended'
                : p.transferListed
                  ? 'transfer_listed'
                  : 'active',
          form: played
            ? Math.min(99, Math.max(42, p.form + goals * 4 + assists * 2 + (wonMatch ? 1 : 0)))
            : p.form,
        };
      });
    };

    const hg = sim.fixture.homeGoals ?? 0;
    const ag = sim.fixture.awayGoals ?? 0;
    const homeWon = hg > ag || Boolean(sim.fixture.decidedByPenalties && (sim.fixture.penaltyHome ?? 0) > (sim.fixture.penaltyAway ?? 0));
    const awayWon = ag > hg || Boolean(sim.fixture.decidedByPenalties && (sim.fixture.penaltyAway ?? 0) > (sim.fixture.penaltyHome ?? 0));
    const isBigMatch =
      home.rivalries?.includes(away.id) ||
      (home.reputation >= 80 && away.reputation >= 80) ||
      fix.stageLabel === 'Final' ||
      fix.stageLabel === 'Semifinal';

    applySide(
      home,
      sim.homeStarterIds,
      sim.homeSubInIds,
      sim.homeStaminaEnd,
      sim.homeGoalScorers,
      sim.homeAssisters,
      homeWon,
      awayWon,
      ag,
      isBigMatch
    );
    applySide(
      away,
      sim.awayStarterIds,
      sim.awaySubInIds,
      sim.awayStaminaEnd,
      sim.awayGoalScorers,
      sim.awayAssisters,
      awayWon,
      homeWon,
      hg,
      isBigMatch
    );

    home.aiCoachDetails = recordHeadToHeadCoachMemory(
      home as unknown as SimClub,
      away.id,
      hg,
      ag,
      away.tacticalStyle
    );
    away.aiCoachDetails = recordHeadToHeadCoachMemory(
      away as unknown as SimClub,
      home.id,
      ag,
      hg,
      home.tacticalStyle
    );

    return sim.fixture;
  });

  return {
    clubs: Array.from(clubMap.values()),
    fixtures: updatedFixtures,
    userAiReasons,
  };
}
