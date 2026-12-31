import { createSeededRng, type SeededRng } from '../sim';
import type { Club, Player, PlayerAttributes, PlayerPosition } from './types';
import { buildGeneratedPlayer, pickBestLineup } from './worldGenerator';
import type { ClubSquadIdentity } from './squadPopulation';
import { reserveAllPrivateRealCatalogNames } from '../data/packs/privateRealCatalog';

const SENIOR_POSITIONS: PlayerPosition[] = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
const YOUTH_POSITIONS: PlayerPosition[] = ['GK', 'CB', 'CM', 'LW', 'ST'];

function clampAttr(n: number): number {
  return Math.max(12, Math.min(97, Math.round(n)));
}

function scaleAttributes(attrs: PlayerAttributes, delta: number): PlayerAttributes {
  if (delta === 0) return attrs;
  const next: PlayerAttributes = {
    ...attrs,
    pac: clampAttr(attrs.pac + delta),
    sho: clampAttr(attrs.sho + delta),
    pas: clampAttr(attrs.pas + delta),
    dri: clampAttr(attrs.dri + delta),
    def: clampAttr(attrs.def + delta),
    phy: clampAttr(attrs.phy + delta),
    vis: clampAttr(attrs.vis + delta),
    dec: clampAttr(attrs.dec + delta),
    ldr: clampAttr(attrs.ldr + delta),
    gk: clampAttr(attrs.gk + (attrs.gk >= 40 ? delta : 0)),
  };
  if (attrs.crossing !== undefined) next.crossing = clampAttr(attrs.crossing + delta);
  if (attrs.longShot !== undefined) next.longShot = clampAttr(attrs.longShot + delta);
  if (attrs.firstTouch !== undefined) next.firstTouch = clampAttr(attrs.firstTouch + delta);
  if (attrs.movement !== undefined) next.movement = clampAttr(attrs.movement + delta);
  if (attrs.staminaAttr !== undefined) next.staminaAttr = clampAttr(attrs.staminaAttr + delta);
  if (attrs.heading !== undefined) next.heading = clampAttr(attrs.heading + delta);
  if (attrs.marking !== undefined) next.marking = clampAttr(attrs.marking + delta);
  return next;
}

function recomputeMarketValue(player: Player): number {
  return Math.round(((Math.max(49, player.overall) - 48) ** 2.32) * 1900 * (player.age <= 23 ? 1.28 : 0.92));
}

function resetSeasonCounters(player: Player): Player {
  return {
    ...player,
    goals: 0,
    assists: 0,
    appearances: 0,
    averageRating: 6.7,
    minutesPlayed: 0,
    xg: 0,
    xa: 0,
    shots: 0,
    keyPasses: 0,
    tackles: 0,
    interceptions: 0,
    saves: 0,
    cleanSheets: 0,
    bigMatchAppearances: 0,
    yellowCards: 0,
    redCards: 0,
    stamina: 95,
    injuredDays: 0,
    suspensionMatches: 0,
    status: 'active',
  };
}

export function shouldRetirePlayer(player: Player, rng: SeededRng): boolean {
  if (player.age >= 37) return true;
  if (player.age >= 35 && player.overall <= 66 && rng.chance(0.5)) return true;
  return false;
}

export function computeSeasonOverallDelta(player: Player): number {
  const nextAge = player.age + 1;
  const appearances = Math.max(0, Math.floor(player.appearances ?? 0));
  const minutesPlayed = Math.max(0, Math.floor(player.minutesPlayed ?? 0));
  const effectiveMatches = Math.max(appearances, Math.floor(minutesPlayed / 70));
  const rating = Number.isFinite(player.averageRating) ? player.averageRating : 6.7;
  const goalContributions =
    Math.max(0, Math.floor(player.goals ?? 0)) + Math.max(0, Math.floor(player.assists ?? 0));
  const maxCeiling = Math.min(94, player.potential);
  const headroom = Math.max(0, maxCeiling - player.overall);

  if (player.age <= 21) {
    if (headroom <= 0) return 0;

    // Jovem emprestado sem estatísticas locais ainda recebe ganho moderado pela rodagem externa
    if (player.loanedOut && effectiveMatches === 0) {
      return Math.min(headroom, 2);
    }

    let rawDelta = 0;
    if (effectiveMatches >= 15) {
      rawDelta = 3;
      if (rating >= 6.85 || goalContributions >= 6) rawDelta += 1;
      if (
        (rating >= 7.15 && (effectiveMatches >= 18 || goalContributions >= 8)) ||
        rating >= 7.35
      ) {
        rawDelta += 1;
      }
    } else if (effectiveMatches >= 8) {
      rawDelta = 2;
      if (rating >= 6.85 || goalContributions >= 4) rawDelta += 1;
      if (rating >= 7.2 || goalContributions >= 7) rawDelta += 1;
    } else if (effectiveMatches >= 4) {
      rawDelta = 1;
      if (rating >= 6.95 || goalContributions >= 3) rawDelta += 1;
    } else if (effectiveMatches >= 1) {
      rawDelta = rating >= 7.1 && headroom >= 6 ? 1 : 0;
    } else {
      rawDelta = 0;
    }

    return Math.min(headroom, Math.min(5, rawDelta));
  }

  if (nextAge <= 23) {
    if (headroom <= 0) return 0;
    if (player.loanedOut && effectiveMatches === 0) {
      return Math.min(headroom, 1);
    }

    let rawDelta = 0;
    if (effectiveMatches >= 15 && rating >= 7.0) rawDelta = 3;
    else if (effectiveMatches >= 8 && rating >= 6.7) rawDelta = 2;
    else if (effectiveMatches >= 4) rawDelta = 1;

    return Math.min(headroom, rawDelta);
  }

  if (player.age <= 24 && headroom >= 2 && effectiveMatches >= 15 && rating >= 7.1) {
    return 1;
  }

  if (nextAge >= 32) {
    const decline = nextAge >= 35 && effectiveMatches < 6 ? -2 : -1;
    return Math.max(50 - player.overall, decline);
  }

  return 0;
}

function ageSeniorPlayer(player: Player): Player {
  const nextAge = player.age + 1;
  const delta = computeSeasonOverallDelta(player);
  const nextOvr = Math.max(50, Math.min(94, player.overall + delta));
  const appliedDelta = nextOvr - player.overall;
  const aged: Player = {
    ...resetSeasonCounters(player),
    age: nextAge,
    overall: nextOvr,
    attributes: scaleAttributes(player.attributes, appliedDelta),
    contractYears: Math.max(0, player.contractYears - 1),
  };
  aged.marketValue = recomputeMarketValue(aged);
  aged.weeklyWage = Math.round(aged.marketValue * 0.0052 + 4800);
  return aged;
}

function ageYouthPlayer(player: Player): Player {
  const nextAge = player.age + 1;
  const grown = player.overall < player.potential ? Math.min(player.potential, player.overall + 1) : player.overall;
  const delta = grown - player.overall;
  const aged: Player = {
    ...resetSeasonCounters(player),
    age: nextAge,
    overall: grown,
    attributes: scaleAttributes(player.attributes, delta),
    isYouthProspect: true,
    squadRole: 'Jovem',
  };
  aged.marketValue = recomputeMarketValue(aged);
  return aged;
}

function collectUsedNames(clubs: Club[], freeAgents: Player[]): Set<string> {
  const used = new Set<string>();
  for (const club of clubs) {
    for (const p of club.players) used.add(p.name);
    for (const p of club.youthAcademy ?? []) used.add(p.name);
  }
  for (const p of freeAgents) used.add(p.name);
  return reserveAllPrivateRealCatalogNames(used);
}

function makeRegen(
  id: string,
  position: PlayerPosition,
  baseTarget: number,
  rng: () => number,
  usedNames: Set<string>,
  isYouth: boolean,
  club?: ClubSquadIdentity
): Player {
  return buildGeneratedPlayer(id, position, baseTarget, rng, usedNames, {
    isYouth,
    squadRole: isYouth ? 'Jovem' : 'Reserva',
    club,
  });
}

export interface ExpiredContractDeparture {
  playerId: string;
  playerName: string;
  clubId: string;
  clubName: string;
}

export interface CareerPlayerRolloverResult {
  clubs: Club[];
  freeAgents: Player[];
  retiredPlayerIds: string[];
  expiredContractPlayerIds: string[];
  expiredDepartures: ExpiredContractDeparture[];
}

/**
 * Career season rollover for players:
 * ages everyone, retires veterans, releases players whose contracts already reached 0
 * without renewal or pending Bosman pre-contract into freeAgents, regenerates only
 * the bodies that left, replenishes each club's existing academy size, and keeps
 * free agents circulating cleanly without duplicates.
 */
export function rolloverCareerPlayers(params: {
  clubs: Club[];
  freeAgents: Player[];
  nextYear: number;
  seed: number;
  pendingPreContractPlayerIds?: ReadonlySet<string>;
  activeLoanPlayerIds?: ReadonlySet<string>;
}): CareerPlayerRolloverResult {
  const rng = createSeededRng(params.seed);
  const usedNames = collectUsedNames(params.clubs, params.freeAgents);
  const retiredPlayerIds: string[] = [];
  const expiredContractPlayerIds: string[] = [];
  const expiredDepartures: ExpiredContractDeparture[] = [];
  const protectedBosmanIds = params.pendingPreContractPlayerIds;
  const protectedLoanIds = params.activeLoanPlayerIds;

  const existingFreeAgents: Player[] = [];
  const newlyReleasedFreeAgents: Player[] = [];
  for (const fa of params.freeAgents) {
    if (fa.age >= 36) {
      retiredPlayerIds.push(fa.id);
      continue;
    }
    existingFreeAgents.push({ ...ageSeniorPlayer(fa), status: 'free_agent', contractYears: 0 });
  }

  const clubs = params.clubs.map((club) => {
    const previousSquadSize = club.players.length;
    const previousYouthSize = club.youthAcademy?.length ?? 0;
    const previousGkCount = club.players.filter((p) => p.position === 'GK').length;
    const clubIdentity: ClubSquadIdentity = {
      id: club.id,
      name: club.name,
      shortName: club.shortName,
      city: club.city,
      state: club.state,
      country: club.country,
      reputation: club.reputation,
      formation: club.formation,
    };

    const retained: Player[] = [];
    for (const player of club.players) {
      if (shouldRetirePlayer(player, rng)) {
        retiredPlayerIds.push(player.id);
        continue;
      }
      // Contract already reached 0 and was neither renewed nor bound by a Bosman pre-contract / active loan -> free exit
      if (
        player.contractYears <= 0 &&
        !protectedBosmanIds?.has(player.id) &&
        !protectedLoanIds?.has(player.id)
      ) {
        const aged = ageSeniorPlayer(player);
        newlyReleasedFreeAgents.push({
          ...aged,
          contractYears: 0,
          status: 'free_agent',
          transferListed: false,
          loanListed: false,
          loanedOut: false,
        });
        expiredContractPlayerIds.push(player.id);
        expiredDepartures.push({
          playerId: player.id,
          playerName: player.name,
          clubId: club.id,
          clubName: club.name,
        });
        continue;
      }
      retained.push(ageSeniorPlayer(player));
    }

    const academyAged = (club.youthAcademy ?? []).map(ageYouthPlayer);
    const stillYouth: Player[] = [];
    const overAgeYouth: Player[] = [];
    for (const youth of academyAged) {
      if (youth.age <= 20) stillYouth.push(youth);
      else overAgeYouth.push(youth);
    }
    overAgeYouth.sort((a, b) => b.overall - a.overall || b.potential - a.potential);
    for (const youth of overAgeYouth) {
      if (retained.length < previousSquadSize && retained.length < 35) {
        retained.push({
          ...youth,
          isYouthProspect: false,
          squadRole: 'Jovem',
        });
      } else {
        newlyReleasedFreeAgents.push({
          ...youth,
          isYouthProspect: false,
          status: 'free_agent',
          contractYears: 0,
          squadRole: 'Reserva',
        });
      }
    }

    const youthTarget = previousYouthSize;
    let ySeq = 1;
    while (stillYouth.length < youthTarget) {
      const pos = YOUTH_POSITIONS[(stillYouth.length + ySeq) % YOUTH_POSITIONS.length];
      stillYouth.push(
        makeRegen(
          `regen-${club.id}-${params.nextYear}-y${ySeq++}`,
          pos,
          Math.max(50, club.reputation - 16),
          () => rng.next(),
          usedNames,
          true,
          clubIdentity
        )
      );
    }

    let rSeq = 1;
    const refillTarget = Math.max(previousSquadSize, Math.min(11, previousSquadSize === 0 ? 0 : 11));
    const gkTarget = previousGkCount >= 2 ? 2 : previousGkCount >= 1 || refillTarget >= 11 ? 1 : 0;
    const gkCount = () => retained.filter((p) => p.position === 'GK').length;
    const spawnSenior = (position: PlayerPosition, id: string) =>
      makeRegen(id, position, Math.max(52, club.reputation - 12), () => rng.next(), usedNames, false, clubIdentity);

    while (retained.length < refillTarget && retained.length < 35) {
      const pos = gkCount() < gkTarget ? 'GK' : SENIOR_POSITIONS[(retained.length + rSeq) % SENIOR_POSITIONS.length];
      retained.push(spawnSenior(pos, `regen-${club.id}-${params.nextYear}-p${rSeq++}`));
    }

    while (gkCount() < gkTarget) {
      let weakestIdx = -1;
      let weakestOvr = Number.POSITIVE_INFINITY;
      for (let i = 0; i < retained.length; i++) {
        if (retained[i].position === 'GK') continue;
        if (retained[i].overall < weakestOvr) {
          weakestOvr = retained[i].overall;
          weakestIdx = i;
        }
      }
      if (weakestIdx < 0) break;
      retained[weakestIdx] = spawnSenior('GK', `regen-gk-${club.id}-${params.nextYear}-${weakestIdx}`);
    }

    const startingIds = pickBestLineup(retained, club.formation, club.customSlots);
    const validIds = new Set(retained.map((p) => p.id));
    const fallbackTakerId =
      startingIds.find((id) => retained.find((p) => p.id === id)?.position !== 'GK') ??
      startingIds[0] ??
      retained[0]?.id ??
      null;
    const penaltyTakerId =
      club.penaltyTakerId && validIds.has(club.penaltyTakerId) ? club.penaltyTakerId : fallbackTakerId;
    const freeKickTakerId =
      club.freeKickTakerId && validIds.has(club.freeKickTakerId) ? club.freeKickTakerId : penaltyTakerId;
    const cornerTakerId =
      club.cornerTakerId && validIds.has(club.cornerTakerId) ? club.cornerTakerId : freeKickTakerId;
    return {
      ...club,
      players: retained,
      youthAcademy: stillYouth,
      startingIds,
      captainId: club.captainId && validIds.has(club.captainId) ? club.captainId : startingIds[0] ?? retained[0]?.id ?? null,
      penaltyTakerId,
      freeKickTakerId,
      cornerTakerId,
    };
  });

  const maxFreeAgentsCap = Math.max(params.freeAgents.length, 80);
  const keptOldFreeAgents = [...existingFreeAgents]
    .sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, maxFreeAgentsCap - newlyReleasedFreeAgents.length));
  const freeAgents: Player[] = [...newlyReleasedFreeAgents, ...keptOldFreeAgents];

  let faSeq = 1;
  const faTarget = params.freeAgents.length;
  while (freeAgents.length < faTarget) {
    const pos = SENIOR_POSITIONS[(freeAgents.length + faSeq) % SENIOR_POSITIONS.length];
    const regen = makeRegen(`regen-fa-${params.nextYear}-${faSeq++}`, pos, 70, () => rng.next(), usedNames, false);
    freeAgents.push({ ...regen, status: 'free_agent', contractYears: 0 });
  }

  return {
    clubs,
    freeAgents,
    retiredPlayerIds,
    expiredContractPlayerIds,
    expiredDepartures,
  };
}
