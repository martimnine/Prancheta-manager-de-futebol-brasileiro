import type {
  Club,
  FormationId,
  MatchFixture,
  Player,
  PlayerPosition,
  PositionGroup,
  StandingRow,
} from './types';
import { FORMATION_SLOTS, getPositionGroup } from './worldGenerator';

export const LIVE_FORMATION_OPTIONS: ReadonlyArray<{
  id: FormationId;
  label: string;
  tag: string;
}> = [
  { id: '4-2-3-1', label: '4-2-3-1', tag: 'Equilíbrio' },
  { id: '4-3-3', label: '4-3-3', tag: 'Ofensivo' },
  { id: '4-4-2', label: '4-4-2', tag: 'Clássico' },
  { id: '3-5-2', label: '3-5-2', tag: 'Meio forte' },
  { id: '5-4-1', label: '5-4-1', tag: 'Fechar linha' },
  { id: '4-1-4-1', label: '4-1-4-1', tag: 'Compacto' },
  { id: '3-4-3', label: '3-4-3', tag: 'Pressão' },
  { id: '4-2-2-2', label: '4-2-2-2', tag: 'Brasileiro' },
];

export type RedCardReorgPosture = 'fechar_linha' | 'contra_ataque';

function slotFitScore(player: Player, targetPos: PlayerPosition): number {
  if (player.position === targetPos) return 100 + player.overall * 0.2;
  if (targetPos === 'GK') return player.position === 'GK' ? 120 : -50;
  if (player.position === 'GK') return -50;

  const pGroup: PositionGroup = getPositionGroup(player.position);
  const tGroup: PositionGroup = getPositionGroup(targetPos);
  if (pGroup === tGroup) return 78 + player.overall * 0.2;
  if (
    (pGroup === 'DEF' && tGroup === 'MID') ||
    (pGroup === 'MID' && tGroup === 'DEF') ||
    (pGroup === 'MID' && tGroup === 'FWD') ||
    (pGroup === 'FWD' && tGroup === 'MID')
  ) {
    return 46 + player.overall * 0.15;
  }
  return 20 + player.overall * 0.1;
}

/**
 * Pure deterministic reordering of the 11 on-pitch player IDs when switching formation live
 * or after a red card. Always keeps the active GK in slot 0 and fits active outfielders
 * to the target formation's slots while preserving red-carded IDs in the array cleanly.
 */
export function rebalanceLiveOnPitchForFormation(
  onPitchIds: readonly string[],
  club: Pick<Club, 'players'>,
  targetFormation: FormationId,
  redCardedIds: ReadonlySet<string>
): string[] {
  const slots = FORMATION_SLOTS[targetFormation] ?? FORMATION_SLOTS['4-2-3-1'];
  const playerMap = new Map(club.players.map((p) => [p.id, p]));

  const activeIds = onPitchIds.filter((id) => !redCardedIds.has(id));
  const sentOffIds = onPitchIds.filter((id) => redCardedIds.has(id));

  const remaining = new Set<string>(activeIds);
  const assigned: Array<string | null> = Array.from({ length: slots.length }, () => null);

  // 1. Slot 0 is always GK if an active GK is on pitch
  if (remaining.size > 0) {
    let bestGkId: string | null = null;
    let bestGkScore = -Infinity;
    for (const id of remaining) {
      const p = playerMap.get(id);
      if (!p) continue;
      const sc = slotFitScore(p, slots[0]);
      if (sc > bestGkScore) {
        bestGkScore = sc;
        bestGkId = id;
      }
    }
    if (bestGkId) {
      assigned[0] = bestGkId;
      remaining.delete(bestGkId);
    }
  }

  // 2. When playing with 10 or fewer (after red card), leave the most advanced forward slot vacant
  //    if closing lines, or leave an outer midfield slot vacant cleanly so defenders stay populated.
  const openSlotIndices: number[] = [];
  for (let i = 1; i < slots.length; i++) {
    openSlotIndices.push(i);
  }
  // Fill defensive slots first, then midfield, then attack so a red card never leaves CBs empty
  openSlotIndices.sort((a, b) => {
    const order = (pos: PlayerPosition) => {
      const g = getPositionGroup(pos);
      if (g === 'DEF') return 0;
      if (g === 'MID') return 1;
      return 2;
    };
    return order(slots[a]) - order(slots[b]) || a - b;
  });

  for (const slotIdx of openSlotIndices) {
    if (remaining.size === 0) break;
    const targetPos = slots[slotIdx];
    let bestId: string | null = null;
    let bestScore = -Infinity;
    for (const id of remaining) {
      const p = playerMap.get(id);
      if (!p) continue;
      const sc = slotFitScore(p, targetPos);
      if (sc > bestScore) {
        bestScore = sc;
        bestId = id;
      }
    }
    if (bestId) {
      assigned[slotIdx] = bestId;
      remaining.delete(bestId);
    }
  }

  // Place sent-off IDs into any remaining empty slots (so array stays length 11 and redCardedIds remains consistent)
  const sentOffQueue = [...sentOffIds, ...Array.from(remaining)];
  for (let i = 0; i < assigned.length; i++) {
    if (assigned[i] === null && sentOffQueue.length > 0) {
      assigned[i] = sentOffQueue.shift()!;
    }
  }

  return assigned.filter((id): id is string => id !== null);
}

export interface RedCardReorgPlan {
  formation: FormationId;
  mentality: 'defensiva' | 'equilibrada';
  pressing: 'baixo' | 'medio';
  defensiveLine: 'baixa' | 'media';
  tempo: 'lento' | 'rapido';
  label: string;
}

export function resolveRedCardReorgPlan(posture: RedCardReorgPosture): RedCardReorgPlan {
  if (posture === 'fechar_linha') {
    return {
      formation: '5-4-1',
      mentality: 'defensiva',
      pressing: 'baixo',
      defensiveLine: 'baixa',
      tempo: 'lento',
      label: 'Fechar linha (5-4-1 · Bloco baixo)',
    };
  }
  return {
    formation: '4-4-2',
    mentality: 'equilibrada',
    pressing: 'medio',
    defensiveLine: 'media',
    tempo: 'rapido',
    label: 'Contra-ataque (4-4-2 · Transição rápida)',
  };
}

export interface LiveOtherFixtureScore {
  fixtureId: string;
  homeClubId: string;
  awayClubId: string;
  home: number;
  away: number;
  recentGoalSide: 'home' | 'away' | null;
  recentGoalMinute: number | null;
}

/**
 * Deterministic minute-by-minute live score generator for simultaneous round fixtures.
 * Also reports whether a goal happened within the last 3 minutes for Brasfoot-style live flashes.
 */
export function computeLiveOtherFixtureDetail(
  fix: MatchFixture,
  minute: number,
  seed: number,
  homeRep: number,
  awayRep: number
): LiveOtherFixtureScore {
  if (fix.played && fix.homeGoals !== null && fix.awayGoals !== null) {
    return {
      fixtureId: fix.id,
      homeClubId: fix.homeClubId,
      awayClubId: fix.awayClubId,
      home: fix.homeGoals,
      away: fix.awayGoals,
      recentGoalSide: null,
      recentGoalMinute: null,
    };
  }

  let hash = seed ^ (fix.round * 31);
  for (let i = 0; i < fix.id.length; i += 1) {
    hash = ((hash << 5) - hash + fix.id.charCodeAt(i)) | 0;
  }
  const absHash = Math.abs(hash);
  const homeAdvantage = Math.max(-10, Math.min(14, homeRep - awayRep + 4));
  const homeTotal = (absHash % 4) + (homeAdvantage > 8 && absHash % 3 === 0 ? 1 : 0);
  const awayTotal = ((absHash >> 3) % 3) + (homeAdvantage < -6 && (absHash >> 2) % 2 === 0 ? 1 : 0);

  let hGoals = 0;
  let latestGoalMin = -1;
  let latestGoalSide: 'home' | 'away' | null = null;

  for (let g = 0; g < Math.min(4, homeTotal); g += 1) {
    const goalMin = 9 + ((absHash + g * 29) % 78);
    if (minute >= goalMin) {
      hGoals += 1;
      if (goalMin >= latestGoalMin) {
        latestGoalMin = goalMin;
        latestGoalSide = 'home';
      }
    }
  }
  let aGoals = 0;
  for (let g = 0; g < Math.min(3, awayTotal); g += 1) {
    const goalMin = 12 + (((absHash >> 2) + g * 31) % 76);
    if (minute >= goalMin) {
      aGoals += 1;
      if (goalMin >= latestGoalMin) {
        latestGoalMin = goalMin;
        latestGoalSide = 'away';
      }
    }
  }

  const isRecent = latestGoalMin > 0 && minute - latestGoalMin <= 3;

  return {
    fixtureId: fix.id,
    homeClubId: fix.homeClubId,
    awayClubId: fix.awayClubId,
    home: hGoals,
    away: aGoals,
    recentGoalSide: isRecent ? latestGoalSide : null,
    recentGoalMinute: isRecent ? latestGoalMin : null,
  };
}

export interface LiveTableZoneSummary {
  rank: number;
  rankDelta: number;
  points: number;
  zoneLabel: string;
  zoneTone: 'g4' | 'mid' | 'z4';
}

export function summarizeUserLiveTablePosition(
  liveTable: ReadonlyArray<StandingRow & { rank: number; rankDelta: number }>,
  userClubId: string
): LiveTableZoneSummary | null {
  const row = liveTable.find((r) => r.clubId === userClubId);
  if (!row) return null;
  const total = liveTable.length;
  let zoneLabel = 'Meio de tabela';
  let zoneTone: 'g4' | 'mid' | 'z4' = 'mid';
  if (row.rank === 1) {
    zoneLabel = 'Líder';
    zoneTone = 'g4';
  } else if (row.rank <= Math.min(4, Math.max(2, Math.floor(total / 4)))) {
    zoneLabel = 'G4';
    zoneTone = 'g4';
  } else if (total >= 8 && row.rank > total - 4) {
    zoneLabel = 'Z4';
    zoneTone = 'z4';
  }
  return {
    rank: row.rank,
    rankDelta: row.rankDelta,
    points: row.points,
    zoneLabel,
    zoneTone,
  };
}
