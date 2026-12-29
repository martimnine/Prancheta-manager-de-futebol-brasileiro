import { createSeededRng, type SeededRng } from '../sim';
import type { Club, Player, PlayerAttributes, PlayerPosition } from './types';
import { buildGeneratedPlayer, pickBestLineup } from './worldGenerator';
import {
  capFreeAgents,
  marketWeeklyWage,
  MIN_USER_SQUAD_AFTER_EXPIRY,
  newContractYears,
  pickAiReplacement,
  settleClubContracts,
  signAiFreeAgent,
  toFreeAgent,
  willRetireAtRollover,
  type ContractRolloverOutcome,
  type ContractRolloverPolicy,
} from './contractsEngine';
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

function ageSeniorPlayer(player: Player): Player {
  const nextAge = player.age + 1;
  let nextOvr = player.overall;
  if (nextAge <= 23) {
    nextOvr = Math.min(player.potential, Math.min(94, player.overall + 2));
  } else if (nextAge >= 32) {
    nextOvr = Math.max(50, player.overall - 1);
  }
  const delta = nextOvr - player.overall;
  const aged: Player = {
    ...resetSeasonCounters(player),
    age: nextAge,
    overall: nextOvr,
    attributes: scaleAttributes(player.attributes, delta),
    contractYears: Math.max(0, player.contractYears - 1),
  };
  aged.marketValue = recomputeMarketValue(aged);
  // O salário combinado vale durante todo o contrato.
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

export interface CareerPlayerRolloverResult {
  clubs: Club[];
  freeAgents: Player[];
  retiredPlayerIds: string[];
  contracts: ContractRolloverOutcome;
}

/**
 * Career season rollover for players:
 * ages everyone, retires veterans, regenerates only the bodies that left,
 * replenishes each club's existing academy size (no full-world population fill),
 * and keeps free agents circulating.
 */
export function rolloverCareerPlayers(params: {
  clubs: Club[];
  freeAgents: Player[];
  nextYear: number;
  seed: number;
  contractPolicy?: ContractRolloverPolicy;
}): CareerPlayerRolloverResult {
  const rng = createSeededRng(params.seed);
  const usedNames = collectUsedNames(params.clubs, params.freeAgents);
  const retiredPlayerIds: string[] = [];

  const freeAgents: Player[] = [];
  for (const fa of params.freeAgents) {
    if (fa.age >= 36) {
      retiredPlayerIds.push(fa.id);
      continue;
    }
    const aged = ageSeniorPlayer(fa);
    // Sem clube, o pedido salarial acompanha o mercado.
    freeAgents.push({ ...aged, weeklyWage: marketWeeklyWage(aged.marketValue), status: 'free_agent' });
  }

  const policy = params.contractPolicy;
  const contracts: ContractRolloverOutcome = { userReleased: [], emergencyIds: [], aiRenewals: 0, aiReleases: 0 };
  const aiReleased: Player[] = [];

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

    let retained: Player[] = [];
    for (const player of club.players) {
      if (policy ? willRetireAtRollover(player) : shouldRetirePlayer(player, rng)) {
        retiredPlayerIds.push(player.id);
        continue;
      }
      retained.push(ageSeniorPlayer(player));
    }

    const isUser = policy?.userClubId === club.id;
    let releasedHere: Player[] = [];
    if (policy) {
      const settled = settleClubContracts(club, retained, policy);
      retained = settled.kept;
      releasedHere = settled.released;
      contracts.aiRenewals += settled.renewed;
      if (isUser) contracts.userReleased.push(...releasedHere);
      else {
        contracts.aiReleases += releasedHere.length;
        aiReleased.push(...releasedHere.map(toFreeAgent));
      }
    }
    // Saídas por fim de contrato do usuário não são repostas automaticamente.
    const userLoss = isUser ? releasedHere.length : 0;
    const squadTarget =
      userLoss > 0
        ? Math.max(previousSquadSize - userLoss, Math.min(previousSquadSize, MIN_USER_SQUAD_AFTER_EXPIRY))
        : previousSquadSize;
    const emergencyFloor = userLoss > 0 && previousSquadSize - userLoss < squadTarget;

    const academyAged = (club.youthAcademy ?? []).map(ageYouthPlayer);
    const stillYouth: Player[] = [];
    const overAgeYouth: Player[] = [];
    for (const youth of academyAged) {
      if (youth.age <= 20) stillYouth.push(youth);
      else overAgeYouth.push(youth);
    }
    overAgeYouth.sort((a, b) => b.overall - a.overall || b.potential - a.potential);
    for (const youth of overAgeYouth) {
      if (retained.length < squadTarget && retained.length < 35) {
        if (emergencyFloor) contracts.emergencyIds.push(youth.id);
        retained.push({
          ...youth,
          isYouthProspect: false,
          squadRole: 'Jovem',
          contractYears: newContractYears(youth.age),
          weeklyWage: Math.max(youth.weeklyWage, marketWeeklyWage(youth.marketValue)),
        });
      } else {
        freeAgents.push({ ...youth, isYouthProspect: false, status: 'free_agent', squadRole: 'Reserva' });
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
    const refillTarget = Math.max(squadTarget, Math.min(11, previousSquadSize === 0 ? 0 : 11));
    const gkTarget = previousGkCount >= 2 ? 2 : previousGkCount >= 1 || refillTarget >= 11 ? 1 : 0;
    const gkCount = () => retained.filter((p) => p.position === 'GK').length;
    const spawnSenior = (position: PlayerPosition, id: string) =>
      makeRegen(id, position, Math.max(52, club.reputation - 12), () => rng.next(), usedNames, false, clubIdentity);

    while (retained.length < refillTarget && retained.length < 35) {
      const lost = !isUser ? releasedHere[rSeq - 1] : undefined;
      const pos = gkCount() < gkTarget ? 'GK' : lost?.position ?? SENIOR_POSITIONS[(retained.length + rSeq) % SENIOR_POSITIONS.length];
      const id = `regen-${club.id}-${params.nextYear}-p${rSeq++}`;
      const signing = lost ? pickAiReplacement(freeAgents, club, pos) : undefined;
      if (signing) {
        freeAgents.splice(freeAgents.indexOf(signing), 1);
        retained.push(signAiFreeAgent(signing));
        continue;
      }
      if (userLoss > 0) contracts.emergencyIds.push(id);
      retained.push(spawnSenior(pos, id));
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
      const gkId = `regen-gk-${club.id}-${params.nextYear}-${weakestIdx}`;
      if (userLoss > 0) {
        contracts.emergencyIds.push(gkId);
        if (retained.length < 35) {
          retained.push(spawnSenior('GK', gkId));
          continue;
        }
      }
      retained[weakestIdx] = spawnSenior('GK', gkId);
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

  let faSeq = 1;
  const faTarget = params.freeAgents.length;
  while (freeAgents.length < faTarget) {
    const pos = SENIOR_POSITIONS[(freeAgents.length + faSeq) % SENIOR_POSITIONS.length];
    const regen = makeRegen(`regen-fa-${params.nextYear}-${faSeq++}`, pos, 70, () => rng.next(), usedNames, false);
    freeAgents.push({ ...regen, status: 'free_agent' });
  }

  const userFree = contracts.userReleased.map(toFreeAgent);
  const pool = policy
    ? capFreeAgents([...userFree, ...freeAgents, ...aiReleased], new Set(userFree.map((p) => p.id)))
    : freeAgents;
  return { clubs, freeAgents: pool, retiredPlayerIds, contracts };
}
