import type {
  Club,
  ClubExtended,
  FormResult,
  FormationId,
  MatchEvent,
  MatchFixture,
  MatchStats,
  OpponentMatchInstruction,
  StandingRow,
  TouchlineShoutId,
} from './types';
import { TOUCHLINE_SHOUTS } from './cm16Systems';
import {
  rebalanceLiveOnPitchForFormation,
  resolveRedCardReorgPlan,
  type RedCardReorgPosture,
} from './liveFormationEngine';
import {
  buildShotMapFromFixture,
  computeClubPitchPartnerships,
  computeOpponentInstructionEffect,
} from './pranchetaProEngine';
import { computeSetPieceModifiers } from './setPieceTactics';
import { mergeSetPieceSectorAdjustments } from '../sim/match/setPieces';
import {
  applySectorBonusAdjustment,
  buildMatchSideState,
  computePlayerEffective,
  computeTeamSectorRatings,
  createSeededRng,
  executeMatchMinuteStep,
  getSimPositionFit,
  getSimPositionGroup,
  isPlayerAvailableForMatch,
  refreshSideRatings,
  resolveMatchEnvironment,
  resolveMatchImportance,
  resolveTacticalSlots,
  type LiveMatchSideState,
  type MatchSectorAdjustments,
  type MatchSimulationMutableState,
  type SeededRng,
  type SimClub,
  type SimMatchFixture,
  type SimMatchResult,
  type SimPlayer,
  type SimPositionGroup,
  type SimTactics,
  withMatchEnvironment,
} from '../sim';

export interface TacticalStrength {
  attack: number;
  midfield: number;
  defense: number;
  goalkeeper: number;
  cohesion: number;
  reasons?: string[];
}

export function evaluateClubTacticalStrength(club: Club, isHome: boolean): TacticalStrength {
  const res = computeTeamSectorRatings(club as unknown as SimClub, { isHome });
  const partner = computeClubPitchPartnerships(club);
  return {
    attack: Math.round(res.attack + partner.attackBonus),
    midfield: Math.round(res.midfield + partner.midfieldBonus),
    defense: Math.round(res.defense + partner.defenseBonus),
    goalkeeper: res.goalkeeper,
    cohesion: Math.min(100, res.cohesion + partner.cohesionBonus),
    reasons: res.reasons,
  };
}

export function mapSimResultToLegacy(sim: SimMatchResult): {
  fixture: MatchFixture;
  homeGoalScorers: string[];
  homeAssisters: string[];
  awayGoalScorers: string[];
  awayAssisters: string[];
  injuredPlayerIds: string[];
  yellowCardPlayerIds: string[];
  redCardPlayerIds: string[];
  homeSubInIds: string[];
  awaySubInIds: string[];
  homeStarterIds: string[];
  awayStarterIds: string[];
  homeStaminaEnd: Record<string, number>;
  awayStaminaEnd: Record<string, number>;
  injuredDetails: SimMatchResult['injuredPlayerIds'];
  playerRatings: Record<string, number>;
  reasons: string[];
} {
  const rawFixture = sim.fixture as unknown as MatchFixture;
  return {
    fixture: {
      ...rawFixture,
      playerRatings: sim.playerRatings,
    },
    homeGoalScorers: sim.homeGoalScorers,
    homeAssisters: sim.homeAssisters,
    awayGoalScorers: sim.awayGoalScorers,
    awayAssisters: sim.awayAssisters,
    injuredPlayerIds: sim.injuredPlayerIds.map((i) => i.playerId),
    yellowCardPlayerIds: sim.yellowCardPlayerIds,
    redCardPlayerIds: sim.redCardPlayerIds,
    homeSubInIds: sim.homeSubInIds,
    awaySubInIds: sim.awaySubInIds,
    homeStarterIds: sim.homeStarterIds,
    awayStarterIds: sim.awayStarterIds,
    homeStaminaEnd: sim.homeStaminaEnd,
    awayStaminaEnd: sim.awayStaminaEnd,
    injuredDetails: sim.injuredPlayerIds,
    playerRatings: sim.playerRatings,
    reasons: sim.reasons,
  };
}

export function simulateMatch(
  fixture: MatchFixture,
  homeClub: Club,
  awayClub: Club,
  rng: () => number = Math.random,
  userClubId?: string,
  sectorAdjustments?: MatchSectorAdjustments,
  seed?: number
) {
  const effectiveSeed =
    seed !== undefined
      ? seed
      : Math.max(1, Math.floor(rng() * 0x7fffffff) || fixture.round * 1000 + fixture.day * 37);
  const snap = createLiveMatchState(
    fixture,
    homeClub as Club & ClubExtended,
    awayClub as Club & ClubExtended,
    userClubId ?? '__sim_ai_only__',
    effectiveSeed
  );
  snap.extraSectorAdjustments = sectorAdjustments;
  stepLiveMinutes(snap, 1, 90, createSeededRng(effectiveSeed), 1);
  snap.currentMinute = 90;
  return finalizeLiveMatch(snap, 1);
}

export type HalftimeTalkTone = 'manter' | 'elogiar' | 'motivar' | 'cobrar';

export interface LiveHalftimeSnapshot {
  fixture: MatchFixture;
  userClubId: string;
  homeClub: Club & ClubExtended;
  awayClub: Club & ClubExtended;
  homeSide: LiveMatchSideState;
  awaySide: LiveMatchSideState;
  initialHomeStarters: string[];
  initialAwayStarters: string[];
  events: MatchEvent[];
  reasons: string[];
  homeGoalScorers: string[];
  homeAssisters: string[];
  awayGoalScorers: string[];
  awayAssisters: string[];
  homeSubInIds: string[];
  awaySubInIds: string[];
  injuredDetails: SimMatchResult['injuredPlayerIds'];
  yellowCardPlayerIds: string[];
  redCardPlayerIds: string[];
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homeCorners: number;
  awayCorners: number;
  homeFouls: number;
  awayFouls: number;
  homeXG: number;
  awayXG: number;
  homePossMinutes: number;
  awayPossMinutes: number;
  seed: number;
  currentMinute?: number;
  momentum?: number[];
  ballX?: number;
  ballY?: number;
  ballOriginX?: number;
  ballOriginY?: number;
  lastPlayType?: 'pass' | 'shot' | 'goal' | 'corner' | 'save' | 'foul';
  ballOwnerClubId?: string;
  activeShoutId?: TouchlineShoutId | null;
  liveRatings?: Record<string, number>;
  lastOpponentTacticalShift?: {
    minute: number;
    clubId: string;
    clubShort: string;
    mentality: SimTactics['mentality'];
    pressing: SimTactics['pressing'];
    tempo: SimTactics['tempo'];
    summary: string;
  } | null;
  opponentInstruction?: OpponentMatchInstruction | null;
  /** Pre-match stamina ceiling per player so physiological halftime recovery never exceeds initial condition. */
  initialStaminaById?: Record<string, number>;
  /** Minute each player entered the pitch (0 for starters; sub minute for substitutes). */
  enteredMinuteById?: Record<string, number>;
  /** Optional external sector adjustments (e.g. round-level bonuses) merged into live ratings. */
  extraSectorAdjustments?: MatchSectorAdjustments;
}

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function buildInitialStaminaMap(homeSide: LiveMatchSideState, awaySide: LiveMatchSideState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const [id, val] of Object.entries(homeSide.staminaById)) {
    map[id] = clampVal(Number.isFinite(val) ? val : 85, 18, 100);
  }
  for (const [id, val] of Object.entries(awaySide.staminaById)) {
    map[id] = clampVal(Number.isFinite(val) ? val : 85, 18, 100);
  }
  return map;
}

function buildInitialEnteredMinuteMap(homeSide: LiveMatchSideState, awaySide: LiveMatchSideState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const id of homeSide.onPitchIds) map[id] = 0;
  for (const id of awaySide.onPitchIds) map[id] = 0;
  return map;
}

function computeCalibratedMinuteDrain(
  player: SimPlayer | undefined,
  tactics: SimTactics,
  envId: string,
  minutesPlayedOnPitch: number
): number {
  const isGk = player?.position === 'GK';
  const climateMult =
    envId === 'heat'
      ? 1.12
      : envId === 'moderate_rain'
        ? 1.06
        : envId === 'mild_wet'
          ? 0.98
          : 1.0;

  if (isGk) {
    return 0.08 * climateMult;
  }

  const baseDrain = 0.355;
  const pressingMult =
    tactics.pressing === 'alto' ? 1.22 : tactics.pressing === 'baixo' ? 0.84 : 1.0;
  const tempoMult =
    tactics.tempo === 'rapido' ? 1.07 : tactics.tempo === 'lento' ? 0.93 : 1.0;
  const staminaAttr = player?.attributes.staminaAttr ?? player?.attributes.phy ?? 72;
  const enduranceMult = clampVal(1.12 - (staminaAttr / 100) * 0.24, 0.86, 1.06);
  const age = player?.age ?? 26;
  const ageMult = age >= 33 ? 1.08 : age >= 30 ? 1.04 : age <= 22 ? 0.96 : 1.0;

  // Progressive 2nd-half physiological fatigue only hits players who have actually logged > 45 min on pitch;
  // fresh 2nd-half substitutes stay at 1.0x fresh-legs drain rate.
  const fatigueRamp =
    minutesPlayedOnPitch > 68 ? 1.72 : minutesPlayedOnPitch > 45 ? 1.52 : 1.0;

  return baseDrain * pressingMult * tempoMult * enduranceMult * ageMult * climateMult * fatigueRamp;
}

function applyPhysiologicalHalftimeRecovery(
  side: LiveMatchSideState,
  playerMap: Map<string, SimPlayer>,
  initialStaminaById: Record<string, number>,
  envId: string
): void {
  for (const id of side.onPitchIds) {
    if (side.redCardedIds.has(id)) continue;
    const player = playerMap.get(id);
    const current = Number.isFinite(side.staminaById[id]) ? side.staminaById[id] : 75;
    const initialCeiling = clampVal(
      initialStaminaById[id] ?? player?.stamina ?? 100,
      current,
      100
    );
    const staminaAttr = player?.attributes.staminaAttr ?? player?.attributes.phy ?? 72;
    const age = player?.age ?? 26;
    const ageBonus = age <= 24 ? 0.8 : age >= 32 ? -0.6 : 0;
    const heatPenalty = envId === 'heat' ? -0.5 : 0;
    const recovery = clampVal(4.4 + (staminaAttr - 65) * 0.06 + ageBonus + heatPenalty, 4, 7);
    side.staminaById[id] = Number(Math.min(initialCeiling, current + recovery).toFixed(2));
  }
}

function computeFreshSubSectorLift(
  side: LiveMatchSideState,
  oppSide: LiveMatchSideState,
  playerMap: Map<string, SimPlayer>,
  oppPlayerMap: Map<string, SimPlayer>,
  enteredMinuteById: Record<string, number>,
  minute: number
): { attackBonus: number; midfieldBonus: number; defenseBonus: number; cohesionBonus: number } {
  if (minute < 50) {
    return { attackBonus: 0, midfieldBonus: 0, defenseBonus: 0, cohesionBonus: 0 };
  }
  const oppOutfield = oppSide.onPitchIds.filter((id) => {
    if (oppSide.redCardedIds.has(id)) return false;
    return oppPlayerMap.get(id)?.position !== 'GK';
  });
  const oppAvgStamina =
    oppOutfield.length > 0
      ? oppOutfield.reduce((sum, id) => sum + (oppSide.staminaById[id] ?? 70), 0) / oppOutfield.length
      : 70;

  let attackBonus = 0;
  let midfieldBonus = 0;
  let defenseBonus = 0;
  let freshCount = 0;

  for (const id of side.onPitchIds) {
    if (side.redCardedIds.has(id)) continue;
    const enteredAt = enteredMinuteById[id] ?? 0;
    if (enteredAt < 46) continue;
    const player = playerMap.get(id);
    if (!player || player.position === 'GK') continue;
    const subStamina = side.staminaById[id] ?? player.stamina;
    if (subStamina < 74) continue;

    const staminaEdge = Math.max(0, subStamina - oppAvgStamina);
    const scale = clampVal(staminaEdge / 22, 0.35, 1.15);
    const group = getSimPositionGroup(player.position);
    freshCount += 1;
    if (group === 'FWD') {
      attackBonus += 1.65 * scale;
      midfieldBonus += 0.55 * scale;
    } else if (group === 'MID') {
      midfieldBonus += 1.75 * scale;
      attackBonus += 0.65 * scale;
      defenseBonus += 0.65 * scale;
    } else if (group === 'DEF') {
      defenseBonus += 1.65 * scale;
      midfieldBonus += 0.55 * scale;
    }
  }

  return {
    attackBonus: Number(Math.min(4.6, attackBonus).toFixed(2)),
    midfieldBonus: Number(Math.min(4.8, midfieldBonus).toFixed(2)),
    defenseBonus: Number(Math.min(4.6, defenseBonus).toFixed(2)),
    cohesionBonus: Math.min(3, freshCount),
  };
}

function pickBestFreshBenchCandidate(
  side: LiveMatchSideState,
  playerMap: Map<string, SimPlayer>,
  desiredGroups: SimPositionGroup[],
  excludeIds: ReadonlySet<string>
): SimPlayer | null {
  const candidates = side.benchIds
    .filter((id) => !excludeIds.has(id))
    .map((id) => playerMap.get(id))
    .filter((p): p is SimPlayer => Boolean(p) && isPlayerAvailableForMatch(p!));

  if (candidates.length === 0) return null;
  const nonGk = desiredGroups.includes('GK')
    ? candidates
    : candidates.filter((p) => p.position !== 'GK');
  const pool = nonGk.length > 0 ? nonGk : candidates;
  const matching = pool.filter((p) => desiredGroups.includes(getSimPositionGroup(p.position)));
  const finalPool = matching.length > 0 ? matching : pool;

  return (
    [...finalPool].sort((a, b) => {
      const effA = computePlayerEffective(a, a.position, side.staminaById[a.id] ?? a.stamina).effective;
      const effB = computePlayerEffective(b, b.position, side.staminaById[b.id] ?? b.stamina).effective;
      return effB - effA || a.id.localeCompare(b.id);
    })[0] ?? null
  );
}

function executeSmartAiSecondHalfSubs(params: {
  simState: MatchSimulationMutableState;
  side: LiveMatchSideState;
  isHome: boolean;
  minute: number;
  playerMap: Map<string, SimPlayer>;
  enteredMinuteById: Record<string, number>;
  initialStaminaById: Record<string, number>;
  lastAiSubMinute?: number;
}): boolean {
  const { simState, side, isHome, minute, playerMap, enteredMinuteById, initialStaminaById, lastAiSubMinute } = params;
  if (minute < 58 || minute > 82) return false;
  const remainingSubs = Math.max(0, side.maxSubs - side.subsUsed);
  if (remainingSubs <= 0 || side.subStopsUsed >= side.maxSubStops) return false;

  // Space out normal AI substitution windows by at least 7 minutes so stops spread realistically across 58'-82'
  if (lastAiSubMinute !== undefined && minute - lastAiSubMinute < 7) return false;

  const isWindowMinute =
    minute === 60 || minute === 67 || minute === 74 || minute === 80 || minute === 82;
  const goalDiff = isHome
    ? simState.homeGoals - simState.awayGoals
    : simState.awayGoals - simState.homeGoals;

  const outfieldIndices = side.onPitchIds
    .map((id, idx) => ({ id, idx, p: playerMap.get(id), stam: side.staminaById[id] ?? 80 }))
    .filter(
      (x): x is { id: string; idx: number; p: SimPlayer; stam: number } =>
        Boolean(x.p) && x.idx > 0 && x.p!.position !== 'GK' && !side.redCardedIds.has(x.id)
    );

  const urgentFatigue = outfieldIndices.some((x) => x.stam < 60);
  const urgentBooked =
    minute >= 62 &&
    outfieldIndices.some(
      (x) =>
        side.yellowCardedIds.has(x.id) &&
        (getSimPositionGroup(x.p.position) === 'DEF' || getSimPositionGroup(x.p.position) === 'MID')
    );

  if (!isWindowMinute && !urgentFatigue && !urgentBooked) {
    return false;
  }

  const slots = resolveTacticalSlots(side.tactics.formation, side.tactics.customSlots ?? side.club.customSlots);
  const usedBench = new Set<string>();
  const planned: Array<{ slotIdx: number; outP: SimPlayer; inP: SimPlayer; reason: string }> = [];
  let maxBatch = Math.min(2, remainingSubs);

  const tryPlan = (slotIdx: number, desiredGroups: SimPositionGroup[], reason: string): boolean => {
    if (maxBatch <= 0) return false;
    const outId = side.onPitchIds[slotIdx];
    const outP = playerMap.get(outId);
    if (!outP || side.redCardedIds.has(outId)) return false;
    if (planned.some((pl) => pl.outP.id === outId)) return false;
    // Don't pull a sub who just came on in the last 15 minutes
    if ((enteredMinuteById[outId] ?? 0) >= 46 && minute - (enteredMinuteById[outId] ?? 0) < 15) return false;

    const inP = pickBestFreshBenchCandidate(side, playerMap, desiredGroups, usedBench);
    if (!inP) return false;
    usedBench.add(inP.id);
    planned.push({ slotIdx, outP, inP, reason });
    maxBatch -= 1;
    return true;
  };

  // 1. Precautionary sub for yellow-carded defender/midfielder (avoids 2nd yellow)
  if (maxBatch > 0 && minute >= 58) {
    const booked = outfieldIndices
      .filter(
        (x) =>
          side.yellowCardedIds.has(x.id) &&
          (side.tactics.pressing !== 'baixo' || x.stam < 74)
      )
      .sort((a, b) => a.stam - b.stam)[0];
    if (booked) {
      const grp = getSimPositionGroup(slots[booked.idx] ?? booked.p.position);
      tryPlan(booked.idx, [grp], `Cautela com cartão amarelo aos ${minute}'`);
    }
  }

  // 2. Trailing -> attack injection with fresh legs
  if (maxBatch > 0 && goalDiff < 0 && minute >= 58) {
    const candidate = outfieldIndices
      .filter((x) => !planned.some((pl) => pl.outP.id === x.id))
      .filter((x) => x.stam < 78)
      .sort((a, b) => {
        const gA = getSimPositionGroup(slots[a.idx] ?? a.p.position) === 'MID' ? 0 : 1;
        const gB = getSimPositionGroup(slots[b.idx] ?? b.p.position) === 'MID' ? 0 : 1;
        return gA - gB || a.stam - b.stam;
      })[0];
    if (candidate) {
      tryPlan(candidate.idx, ['FWD', 'MID'], `Em desvantagem aos ${minute}', lança pernas frescas no ataque`);
    }
  }

  // 3. Leading late -> protect result with fresh defensive/midfield legs
  if (maxBatch > 0 && goalDiff > 0 && minute >= 72) {
    const tiredFwd = outfieldIndices
      .filter(
        (x) =>
          !planned.some((pl) => pl.outP.id === x.id) &&
          getSimPositionGroup(slots[x.idx] ?? x.p.position) === 'FWD'
      )
      .sort((a, b) => a.stam - b.stam)[0];
    if (tiredFwd) {
      tryPlan(tiredFwd.idx, ['MID', 'DEF'], `Protegendo vantagem aos ${minute}', reforça marcação`);
    }
  }

  // 4. Fatigue management (realistic threshold 65% at 58'-69', 70% at 70'-82')
  const fatigueThreshold = minute >= 70 ? 70 : 65;
  while (maxBatch > 0) {
    const mostTired = outfieldIndices
      .filter((x) => !planned.some((pl) => pl.outP.id === x.id) && x.stam < fatigueThreshold)
      .sort((a, b) => a.stam - b.stam)[0];
    if (!mostTired) break;
    const grp = getSimPositionGroup(slots[mostTired.idx] ?? mostTired.p.position);
    if (!tryPlan(mostTired.idx, [grp], `Troca física aos ${minute}' (${Math.round(mostTired.stam)}% fôlego)`)) {
      break;
    }
  }

  if (planned.length === 0) return false;

  side.subStopsUsed += 1;
  for (const sub of planned) {
    side.onPitchIds[sub.slotIdx] = sub.inP.id;
    side.benchIds = side.benchIds.filter((id) => id !== sub.inP.id);
    side.subsUsed += 1;
    enteredMinuteById[sub.inP.id] = minute;
    if (initialStaminaById[sub.inP.id] === undefined) {
      initialStaminaById[sub.inP.id] = side.staminaById[sub.inP.id] ?? sub.inP.stamina;
    }
    if (isHome) {
      simState.homeSubInIds.push(sub.inP.id);
      simState.homeSubOutIds.push(sub.outP.id);
    } else {
      simState.awaySubInIds.push(sub.inP.id);
      simState.awaySubOutIds.push(sub.outP.id);
    }
    simState.events.push({
      minute,
      type: 'sub',
      clubId: side.club.id,
      playerName: `${sub.inP.name} (no lugar de ${sub.outP.shortName})`,
      text: `Substituição no ${side.club.shortName} (${minute}'): entra ${sub.inP.name} na vaga de ${sub.outP.shortName}. ${sub.reason}.`,
    });
    if (simState.reasons.length < 16) {
      simState.reasons.push(`${side.club.shortName}: ${sub.reason}.`);
    }
  }
  return true;
}

function buildLiveSectorAdjustments(
  snap: LiveHalftimeSnapshot,
  aiDifficultyMult = 1,
  minute = snap.currentMinute ?? 0,
  homePlayerMap?: Map<string, SimPlayer>,
  awayPlayerMap?: Map<string, SimPlayer>
): MatchSectorAdjustments {
  const homePartner = computeClubPitchPartnerships(snap.homeClub);
  const awayPartner = computeClubPitchPartnerships(snap.awayClub);
  const userIsHome = snap.homeClub.id === snap.userClubId;
  const oppInst = computeOpponentInstructionEffect(
    snap.opponentInstruction,
    userIsHome ? snap.awayClub : snap.homeClub
  );
  const hMap = homePlayerMap ?? new Map((snap.homeSide.club.players ?? []).map((p) => [p.id, p]));
  const aMap = awayPlayerMap ?? new Map((snap.awaySide.club.players ?? []).map((p) => [p.id, p]));
  const entered = snap.enteredMinuteById ?? {};
  const homeFresh = computeFreshSubSectorLift(snap.homeSide, snap.awaySide, hMap, aMap, entered, minute);
  const awayFresh = computeFreshSubSectorLift(snap.awaySide, snap.homeSide, aMap, hMap, entered, minute);
  const extraHome = snap.extraSectorAdjustments?.home;
  const extraAway = snap.extraSectorAdjustments?.away;

  return mergeSetPieceSectorAdjustments(snap.homeClub as unknown as SimClub, snap.awayClub as unknown as SimClub, {
    home: {
      attackBonus:
        homePartner.attackBonus +
        homeFresh.attackBonus +
        (extraHome?.attackBonus ?? 0) -
        (!userIsHome ? oppInst.opponentAttackPenalty : 0),
      midfieldBonus: homePartner.midfieldBonus + homeFresh.midfieldBonus + (extraHome?.midfieldBonus ?? 0),
      defenseBonus:
        homePartner.defenseBonus +
        homeFresh.defenseBonus +
        (extraHome?.defenseBonus ?? 0) +
        (userIsHome ? oppInst.userDefenseBonus : 0),
      cohesionBonus: homePartner.cohesionBonus + homeFresh.cohesionBonus + (extraHome?.cohesionBonus ?? 0),
      multiplier: (!userIsHome && aiDifficultyMult !== 1 ? aiDifficultyMult : 1) * (extraHome?.multiplier ?? 1),
    },
    away: {
      attackBonus:
        awayPartner.attackBonus +
        awayFresh.attackBonus +
        (extraAway?.attackBonus ?? 0) -
        (userIsHome ? oppInst.opponentAttackPenalty : 0),
      midfieldBonus: awayPartner.midfieldBonus + awayFresh.midfieldBonus + (extraAway?.midfieldBonus ?? 0),
      defenseBonus:
        awayPartner.defenseBonus +
        awayFresh.defenseBonus +
        (extraAway?.defenseBonus ?? 0) +
        (!userIsHome ? oppInst.userDefenseBonus : 0),
      cohesionBonus: awayPartner.cohesionBonus + awayFresh.cohesionBonus + (extraAway?.cohesionBonus ?? 0),
      multiplier: (userIsHome && aiDifficultyMult !== 1 ? aiDifficultyMult : 1) * (extraAway?.multiplier ?? 1),
    },
  });
}

function stepLiveMinutes(
  snap: LiveHalftimeSnapshot,
  startMinute: number,
  endMinute: number,
  _rng: SeededRng,
  aiDifficultyMult = 1
): void {
  const resolvedFixture = withMatchEnvironment(snap.fixture);
  snap.fixture = resolvedFixture;
  const environment = resolvedFixture.environment ?? resolveMatchEnvironment(resolvedFixture as unknown as SimMatchFixture);
  const matchImportance = resolveMatchImportance(resolvedFixture as unknown as SimMatchFixture);

  if (!snap.initialStaminaById) {
    snap.initialStaminaById = buildInitialStaminaMap(snap.homeSide, snap.awaySide);
  }
  if (!snap.enteredMinuteById) {
    snap.enteredMinuteById = buildInitialEnteredMinuteMap(snap.homeSide, snap.awaySide);
  }
  const initialStaminaById = snap.initialStaminaById;
  const enteredMinuteById = snap.enteredMinuteById;
  const homePlayerMap = new Map(snap.homeSide.club.players.map((p) => [p.id, p]));
  const awayPlayerMap = new Map(snap.awaySide.club.players.map((p) => [p.id, p]));

  let sectorAdjustments = buildLiveSectorAdjustments(snap, aiDifficultyMult, startMinute, homePlayerMap, awayPlayerMap);

  const simState: MatchSimulationMutableState = {
    fixture: resolvedFixture as unknown as SimMatchFixture,
    environment,
    matchImportance,
    homeSide: snap.homeSide,
    awaySide: snap.awaySide,
    homePlayerMap,
    awayPlayerMap,
    homeStr: applySectorBonusAdjustment(
      computeTeamSectorRatings(snap.homeSide.club, {
        isHome: true,
        activePlayerIds: snap.homeSide.onPitchIds,
        staminaById: snap.homeSide.staminaById,
        tacticsOverride: snap.homeSide.tactics,
        redCardedIds: snap.homeSide.redCardedIds,
        matchImportance,
        playerMap: homePlayerMap,
      }),
      sectorAdjustments.home
    ),
    awayStr: applySectorBonusAdjustment(
      computeTeamSectorRatings(snap.awaySide.club, {
        isHome: false,
        activePlayerIds: snap.awaySide.onPitchIds,
        staminaById: snap.awaySide.staminaById,
        tacticsOverride: snap.awaySide.tactics,
        redCardedIds: snap.awaySide.redCardedIds,
        matchImportance,
        playerMap: awayPlayerMap,
      }),
      sectorAdjustments.away
    ),
    homeGoals: snap.homeGoals,
    awayGoals: snap.awayGoals,
    homeShots: snap.homeShots,
    awayShots: snap.awayShots,
    homeShotsOnTarget: snap.homeShotsOnTarget,
    awayShotsOnTarget: snap.awayShotsOnTarget,
    homeCorners: snap.homeCorners,
    awayCorners: snap.awayCorners,
    homeFouls: snap.homeFouls,
    awayFouls: snap.awayFouls,
    homeXG: snap.homeXG,
    awayXG: snap.awayXG,
    homePossMinutes: snap.homePossMinutes,
    awayPossMinutes: snap.awayPossMinutes,
    homeGoalScorers: [...snap.homeGoalScorers],
    homeAssisters: [...snap.homeAssisters],
    awayGoalScorers: [...snap.awayGoalScorers],
    awayAssisters: [...snap.awayAssisters],
    homeSubInIds: [...snap.homeSubInIds],
    awaySubInIds: [...snap.awaySubInIds],
    homeSubOutIds: [],
    awaySubOutIds: [],
    injuredPlayerIds: [...snap.injuredDetails],
    yellowCardPlayerIds: [...snap.yellowCardPlayerIds],
    redCardPlayerIds: [...snap.redCardPlayerIds],
    events: snap.events.map((e) => ({ ...e })),
    reasons: [...snap.reasons],
    lastOpponentTacticalShift: snap.lastOpponentTacticalShift ?? null,
  };

  refreshSideRatings(simState, sectorAdjustments);
  const baseSeed = createSeededRng(snap.seed);

  for (let minute = startMinute; minute <= endMinute; minute++) {
    // 1. Physiological halftime recovery (45' -> 46', +4 to +7 pts respecting each player's initial stamina ceiling)
    if (minute === 46) {
      applyPhysiologicalHalftimeRecovery(simState.homeSide, homePlayerMap, initialStaminaById, environment.id);
      applyPhysiologicalHalftimeRecovery(simState.awaySide, awayPlayerMap, initialStaminaById, environment.id);
      sectorAdjustments = buildLiveSectorAdjustments(snap, aiDifficultyMult, minute, homePlayerMap, awayPlayerMap);
      refreshSideRatings(simState, sectorAdjustments);
    }

    // Snapshot pre-minute stamina so we replace raw sim drain with calibrated age/climate/2nd-half physiology
    const preHomeStam: Record<string, number> = { ...simState.homeSide.staminaById };
    const preAwayStam: Record<string, number> = { ...simState.awaySide.staminaById };
    const prevHomeSubs = simState.homeSubInIds.length;
    const prevAwaySubs = simState.awaySubInIds.length;

    const prevEventCount = simState.events.length;
    const prevShift = simState.lastOpponentTacticalShift;
    const minuteRng = baseSeed.fork(`m-${minute}`);
    const outcome = executeMatchMinuteStep(simState, minute, minuteRng, {
      userClubId: snap.userClubId,
      sectorAdjustments,
      applyNaturalHalftimeRecovery: false,
    });

    // Track entry minute of any sub performed inside executeMatchMinuteStep (e.g. injury/red-card sub)
    for (let i = prevHomeSubs; i < simState.homeSubInIds.length; i++) {
      const subId = simState.homeSubInIds[i];
      if (enteredMinuteById[subId] === undefined) enteredMinuteById[subId] = minute;
    }
    for (let i = prevAwaySubs; i < simState.awaySubInIds.length; i++) {
      const subId = simState.awaySubInIds[i];
      if (enteredMinuteById[subId] === undefined) enteredMinuteById[subId] = minute;
    }

    // Apply calibrated minute stamina curve (age, staminaAttr, pressing, tempo, climate, minutes on pitch)
    const applyCalibratedDrain = (
      side: LiveMatchSideState,
      preStam: Record<string, number>,
      pMap: Map<string, SimPlayer>
    ) => {
      for (const id of side.onPitchIds) {
        if (side.redCardedIds.has(id)) continue;
        const player = pMap.get(id);
        const startVal = preStam[id] ?? side.staminaById[id] ?? player?.stamina ?? 85;
        const enteredAt = enteredMinuteById[id] ?? 0;
        const minsPlayed = Math.max(1, minute - enteredAt);
        const drain = computeCalibratedMinuteDrain(player, side.tactics, environment.id, minsPlayed);
        side.staminaById[id] = Number(clampVal(startVal - drain, 18, 100).toFixed(2));
      }
    };
    applyCalibratedDrain(simState.homeSide, preHomeStam, homePlayerMap);
    applyCalibratedDrain(simState.awaySide, preAwayStam, awayPlayerMap);

    // Smart rival AI substitutions in 58'-82' window (fatigue, yellow card, scoreline)
    let aiSubbed = false;
    const lastHomeAiSubMin = simState.events
      .filter((e) => e.type === 'sub' && e.clubId === simState.homeSide.club.id)
      .reduce<number | undefined>((max, e) => (max === undefined || e.minute > max ? e.minute : max), undefined);
    const lastAwayAiSubMin = simState.events
      .filter((e) => e.type === 'sub' && e.clubId === simState.awaySide.club.id)
      .reduce<number | undefined>((max, e) => (max === undefined || e.minute > max ? e.minute : max), undefined);
    if (simState.homeSide.club.id !== snap.userClubId) {
      aiSubbed =
        executeSmartAiSecondHalfSubs({
          simState,
          side: simState.homeSide,
          isHome: true,
          minute,
          playerMap: homePlayerMap,
          enteredMinuteById,
          initialStaminaById,
          lastAiSubMinute: lastHomeAiSubMin,
        }) || aiSubbed;
    }
    if (simState.awaySide.club.id !== snap.userClubId) {
      aiSubbed =
        executeSmartAiSecondHalfSubs({
          simState,
          side: simState.awaySide,
          isHome: false,
          minute,
          playerMap: awayPlayerMap,
          enteredMinuteById,
          initialStaminaById,
          lastAiSubMinute: lastAwayAiSubMin,
        }) || aiSubbed;
    }

    // Refresh sector ratings whenever fresh subs enter or every 5 minutes so fresh-legs bonus takes effect immediately
    if (
      aiSubbed ||
      minute % 5 === 0 ||
      simState.homeSubInIds.length !== prevHomeSubs ||
      simState.awaySubInIds.length !== prevAwaySubs
    ) {
      sectorAdjustments = buildLiveSectorAdjustments(snap, aiDifficultyMult, minute, homePlayerMap, awayPlayerMap);
      refreshSideRatings(simState, sectorAdjustments);
    }

    if (simState.lastOpponentTacticalShift && simState.lastOpponentTacticalShift !== prevShift) {
      const shift = simState.lastOpponentTacticalShift;
      const pressLabel =
        shift.pressing === 'alto'
          ? 'Pressão Alta'
          : shift.pressing === 'baixo'
            ? 'Bloco Baixo'
            : 'Pressão Média';
      const mentLabel =
        shift.mentality === 'ofensiva'
          ? 'Ofensiva'
          : shift.mentality === 'defensiva'
            ? 'Defensiva'
            : 'Equilibrada';
      const alreadyLogged = simState.events
        .slice(prevEventCount)
        .some((e) => e.clubId === shift.clubId && e.playerName.startsWith('Tática Rival'));
      if (!alreadyLogged) {
        simState.events.push({
          minute,
          type: 'chance',
          clubId: shift.clubId,
          playerName: `Tática Rival · ${mentLabel}`,
          text: `Ajuste tático no ${shift.clubShort}: ${mentLabel} · ${pressLabel} (${shift.summary})`,
        });
      }
    }

    // Visual momentum and pitch ball telemetry use an isolated visual RNG branch so animation never alters match RNG
    const visualRng = baseSeed.fork(`vis-${minute}`);
    if (!snap.momentum) snap.momentum = [];
    const baseMom = outcome.attackingSide === 'home' ? 28 : -28;
    const shotBoost = outcome.hasShot
      ? (outcome.attackingSide === 'home' ? 1 : -1) * (outcome.isGoal ? 65 : outcome.onTarget ? 42 : 22)
      : 0;
    const cornerBoost = outcome.isCorner ? (outcome.attackingSide === 'home' ? 16 : -16) : 0;
    const prevMom = snap.momentum.length > 0 ? snap.momentum[snap.momentum.length - 1] : 0;
    snap.momentum.push(Math.max(-100, Math.min(100, Math.round(prevMom * 0.4 + baseMom + shotBoost + cornerBoost))));

    const prevBallX = snap.ballX ?? 50;
    const prevBallY = snap.ballY ?? 50;
    const isHomeAtk = outcome.attackingSide === 'home';
    snap.ballOwnerClubId = isHomeAtk ? snap.homeClub.id : snap.awayClub.id;

    if (outcome.hasShot) {
      const originX = isHomeAtk
        ? Math.max(66, Math.min(86, prevBallX > 55 ? prevBallX : Math.round(68 + visualRng.next() * 14)))
        : Math.min(34, Math.max(14, prevBallX < 45 ? prevBallX : Math.round(18 + visualRng.next() * 14)));
      const originY = Math.max(22, Math.min(78, Math.round(prevBallY * 0.4 + 30 + (visualRng.next() - 0.5) * 28)));
      snap.ballOriginX = originX;
      snap.ballOriginY = originY;
      snap.ballX = isHomeAtk ? (outcome.isGoal ? 97 : 90) : (outcome.isGoal ? 3 : 10);
      snap.ballY = outcome.isGoal
        ? Math.round(46 + visualRng.next() * 8)
        : Math.round(32 + visualRng.next() * 36);
      snap.lastPlayType = outcome.isGoal ? 'goal' : outcome.onTarget ? 'save' : 'shot';
    } else if (outcome.isCorner) {
      const cornerY = visualRng.chance(0.5) ? 8 : 92;
      snap.ballOriginX = isHomeAtk ? 96 : 4;
      snap.ballOriginY = cornerY;
      snap.ballX = isHomeAtk ? 88 : 12;
      snap.ballY = Math.round(40 + visualRng.next() * 20);
      snap.lastPlayType = 'corner';
    } else {
      const zoneBias = isHomeAtk ? 56 : 44;
      snap.ballOriginX = prevBallX;
      snap.ballOriginY = prevBallY;
      snap.ballX = Math.max(12, Math.min(88, Math.round(zoneBias + (visualRng.next() - 0.5) * 42)));
      snap.ballY = Math.max(12, Math.min(88, Math.round(50 + (visualRng.next() - 0.5) * 64)));
      snap.lastPlayType = outcome.foulSide ? 'foul' : 'pass';
    }
    snap.currentMinute = minute;
  }

  snap.homeGoals = simState.homeGoals;
  snap.awayGoals = simState.awayGoals;
  snap.homeShots = simState.homeShots;
  snap.awayShots = simState.awayShots;
  snap.homeShotsOnTarget = simState.homeShotsOnTarget;
  snap.awayShotsOnTarget = simState.awayShotsOnTarget;
  snap.homeCorners = simState.homeCorners;
  snap.awayCorners = simState.awayCorners;
  snap.homeFouls = simState.homeFouls;
  snap.awayFouls = simState.awayFouls;
  snap.homeXG = simState.homeXG;
  snap.awayXG = simState.awayXG;
  snap.homePossMinutes = simState.homePossMinutes;
  snap.awayPossMinutes = simState.awayPossMinutes;
  snap.homeGoalScorers = simState.homeGoalScorers;
  snap.homeAssisters = simState.homeAssisters;
  snap.awayGoalScorers = simState.awayGoalScorers;
  snap.awayAssisters = simState.awayAssisters;
  snap.homeSubInIds = simState.homeSubInIds;
  snap.awaySubInIds = simState.awaySubInIds;
  snap.injuredDetails = simState.injuredPlayerIds;
  snap.yellowCardPlayerIds = simState.yellowCardPlayerIds;
  snap.redCardPlayerIds = simState.redCardPlayerIds;
  snap.events = simState.events as MatchEvent[];
  snap.reasons = simState.reasons;
  snap.lastOpponentTacticalShift = simState.lastOpponentTacticalShift ?? null;
}

export function simulateFirstHalf(
  fixture: MatchFixture,
  homeClub: Club & ClubExtended,
  awayClub: Club & ClubExtended,
  userClubId: string,
  seed: number,
  aiDifficultyMult = 1
): LiveHalftimeSnapshot {
  const setupRng = createSeededRng(seed).fork('setup');
  const homeInit = buildMatchSideState(
    homeClub as unknown as SimClub,
    awayClub as unknown as SimClub,
    true,
    homeClub.id !== userClubId,
    setupRng
  );
  const awayInit = buildMatchSideState(
    awayClub as unknown as SimClub,
    homeClub as unknown as SimClub,
    false,
    awayClub.id !== userClubId,
    setupRng
  );
  const homeSide = homeInit.side;
  const awaySide = awayInit.side;

  const snap: LiveHalftimeSnapshot = {
    fixture: withMatchEnvironment(fixture),
    userClubId,
    homeClub,
    awayClub,
    homeSide,
    awaySide,
    initialHomeStarters: [...homeSide.onPitchIds],
    initialAwayStarters: [...awaySide.onPitchIds],
    events: [],
    reasons: [...homeInit.setupReasons, ...awayInit.setupReasons],
    homeGoalScorers: [],
    homeAssisters: [],
    awayGoalScorers: [],
    awayAssisters: [],
    homeSubInIds: [],
    awaySubInIds: [],
    injuredDetails: [],
    yellowCardPlayerIds: [],
    redCardPlayerIds: [],
    homeGoals: 0,
    awayGoals: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeXG: 0,
    awayXG: 0,
    homePossMinutes: 0,
    awayPossMinutes: 0,
    seed,
    initialStaminaById: buildInitialStaminaMap(homeSide, awaySide),
    enteredMinuteById: buildInitialEnteredMinuteMap(homeSide, awaySide),
  };

  snap.currentMinute = 0;
  snap.momentum = [];
  snap.ballX = 50;
  snap.ballY = 50;
  snap.ballOriginX = 50;
  snap.ballOriginY = 50;
  snap.lastPlayType = 'pass';
  snap.ballOwnerClubId = homeClub.id;
  snap.activeShoutId = null;
  snap.liveRatings = computeLivePlayerRatings(snap);

  stepLiveMinutes(snap, 1, 45, createSeededRng(seed), aiDifficultyMult);
  snap.liveRatings = computeLivePlayerRatings(snap);
  return snap;
}

function cloneLiveSide(side: LiveMatchSideState): LiveMatchSideState {
  return {
    ...side,
    tactics: { ...side.tactics },
    onPitchIds: [...side.onPitchIds],
    benchIds: [...side.benchIds],
    staminaById: { ...side.staminaById },
    yellowCardedIds: new Set(side.yellowCardedIds),
    redCardedIds: new Set(side.redCardedIds),
  };
}

function cloneLiveSnapshot(snapshot: LiveHalftimeSnapshot): LiveHalftimeSnapshot {
  return {
    ...snapshot,
    homeSide: cloneLiveSide(snapshot.homeSide),
    awaySide: cloneLiveSide(snapshot.awaySide),
    initialHomeStarters: [...snapshot.initialHomeStarters],
    initialAwayStarters: [...snapshot.initialAwayStarters],
    events: [...snapshot.events],
    reasons: [...snapshot.reasons],
    homeGoalScorers: [...snapshot.homeGoalScorers],
    homeAssisters: [...snapshot.homeAssisters],
    awayGoalScorers: [...snapshot.awayGoalScorers],
    awayAssisters: [...snapshot.awayAssisters],
    homeSubInIds: [...snapshot.homeSubInIds],
    awaySubInIds: [...snapshot.awaySubInIds],
    injuredDetails: [...snapshot.injuredDetails],
    yellowCardPlayerIds: [...snapshot.yellowCardPlayerIds],
    redCardPlayerIds: [...snapshot.redCardPlayerIds],
    momentum: [...(snapshot.momentum ?? [])],
    liveRatings: { ...(snapshot.liveRatings ?? {}) },
    lastOpponentTacticalShift: snapshot.lastOpponentTacticalShift
      ? { ...snapshot.lastOpponentTacticalShift }
      : null,
    initialStaminaById: snapshot.initialStaminaById ? { ...snapshot.initialStaminaById } : undefined,
    enteredMinuteById: snapshot.enteredMinuteById ? { ...snapshot.enteredMinuteById } : undefined,
  };
}

export function computeLivePlayerRatings(snap: LiveHalftimeSnapshot): Record<string, number> {
  const ratings: Record<string, number> = {};
  const homePMap = new Map(snap.homeClub.players.map((p) => [p.id, p]));
  const awayPMap = new Map(snap.awayClub.players.map((p) => [p.id, p]));
  const goalMap = new Map<string, number>();
  [...snap.homeGoalScorers, ...snap.awayGoalScorers].forEach((id) =>
    goalMap.set(id, (goalMap.get(id) ?? 0) + 1)
  );
  const assistMap = new Map<string, number>();
  [...snap.homeAssisters, ...snap.awayAssisters].forEach((id) =>
    assistMap.set(id, (assistMap.get(id) ?? 0) + 1)
  );
  const yellowSet = new Set(snap.yellowCardPlayerIds);
  const redSet = new Set(snap.redCardPlayerIds);

  const scoreIds = (
    ids: string[],
    map: Map<string, { overall: number }>,
    gf: number,
    ga: number,
    staminaById: Record<string, number>
  ) => {
    const won = gf > ga;
    const lost = gf < ga;
    ids.forEach((id) => {
      const p = map.get(id);
      if (!p) return;
      const g = goalMap.get(id) ?? 0;
      const a = assistMap.get(id) ?? 0;
      const stam = staminaById[id] ?? 80;
      const cardPen = redSet.has(id) ? -1.4 : yellowSet.has(id) ? -0.2 : 0;
      const raw =
        6.4 +
        (p.overall - 70) * 0.02 +
        g * 0.95 +
        a * 0.55 +
        (won ? 0.35 : lost ? -0.28 : 0) +
        (stam < 55 ? -0.15 : 0) +
        cardPen;
      ratings[id] = Number(Math.max(4.2, Math.min(9.9, raw)).toFixed(1));
    });
  };

  const allHome = Array.from(new Set([...snap.initialHomeStarters, ...snap.homeSubInIds]));
  const allAway = Array.from(new Set([...snap.initialAwayStarters, ...snap.awaySubInIds]));
  scoreIds(allHome, homePMap, snap.homeGoals, snap.awayGoals, snap.homeSide.staminaById);
  scoreIds(allAway, awayPMap, snap.awayGoals, snap.homeGoals, snap.awaySide.staminaById);
  return ratings;
}

/** Creates an unplayed minute-0 live match snapshot for real-time CM16 interactive management. */
export function createLiveMatchState(
  fixture: MatchFixture,
  homeClub: Club & ClubExtended,
  awayClub: Club & ClubExtended,
  userClubId: string,
  seed: number,
  opponentInstruction?: OpponentMatchInstruction | null
): LiveHalftimeSnapshot {
  const setupRng = createSeededRng(seed).fork('setup');
  const homeInit = buildMatchSideState(
    homeClub as unknown as SimClub,
    awayClub as unknown as SimClub,
    true,
    homeClub.id !== userClubId,
    setupRng
  );
  const awayInit = buildMatchSideState(
    awayClub as unknown as SimClub,
    homeClub as unknown as SimClub,
    false,
    awayClub.id !== userClubId,
    setupRng
  );
  const homeSide = homeInit.side;
  const awaySide = awayInit.side;
  const snap: LiveHalftimeSnapshot = {
    fixture: withMatchEnvironment(fixture),
    userClubId,
    homeClub,
    awayClub,
    homeSide,
    awaySide,
    initialHomeStarters: [...homeSide.onPitchIds],
    initialAwayStarters: [...awaySide.onPitchIds],
    events: [],
    reasons: [...homeInit.setupReasons, ...awayInit.setupReasons],
    homeGoalScorers: [],
    homeAssisters: [],
    awayGoalScorers: [],
    awayAssisters: [],
    homeSubInIds: [],
    awaySubInIds: [],
    injuredDetails: [],
    yellowCardPlayerIds: [],
    redCardPlayerIds: [],
    homeGoals: 0,
    awayGoals: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeXG: 0,
    awayXG: 0,
    homePossMinutes: 0,
    awayPossMinutes: 0,
    seed,
    currentMinute: 0,
    momentum: [],
    ballX: 50,
    ballY: 50,
    ballOriginX: 50,
    ballOriginY: 50,
    lastPlayType: 'pass',
    ballOwnerClubId: homeClub.id,
    activeShoutId: null,
    opponentInstruction: opponentInstruction ?? null,
    initialStaminaById: buildInitialStaminaMap(homeSide, awaySide),
    enteredMinuteById: buildInitialEnteredMinuteMap(homeSide, awaySide),
  };
  snap.liveRatings = computeLivePlayerRatings(snap);
  return snap;
}

/** Advances an interactive live match from its current minute up to targetMinute (<= 90). */
export function advanceLiveMatchMinutes(
  snapshot: LiveHalftimeSnapshot,
  targetMinute: number,
  aiDifficultyMult = 1
): LiveHalftimeSnapshot {
  const cur = snapshot.currentMinute ?? 0;
  const clampedTarget = Math.max(cur, Math.min(90, Math.round(targetMinute)));
  if (clampedTarget <= cur) return snapshot;
  const next = cloneLiveSnapshot(snapshot);
  stepLiveMinutes(next, cur + 1, clampedTarget, createSeededRng(next.seed), aiDifficultyMult);
  next.currentMinute = clampedTarget;
  next.liveRatings = computeLivePlayerRatings(next);
  return next;
}

/** Applies a CM16 live touchline shout immediately during an active match. */
export function applyLiveTouchlineShout(
  snapshot: LiveHalftimeSnapshot,
  shoutId: TouchlineShoutId
): LiveHalftimeSnapshot {
  const def = TOUCHLINE_SHOUTS.find((s) => s.id === shoutId);
  if (!def) return snapshot;
  const next = cloneLiveSnapshot(snapshot);
  const isUserHome = next.homeClub.id === next.userClubId;
  const userSide = isUserHome ? next.homeSide : next.awaySide;

  if (def.mentality) userSide.tactics.mentality = def.mentality;
  if (def.pressing) userSide.tactics.pressing = def.pressing;
  if (def.tempo) userSide.tactics.tempo = def.tempo;
  if (def.width) userSide.tactics.width = def.width;

  if (def.staminaCost !== 0) {
    userSide.onPitchIds.forEach((id) => {
      userSide.staminaById[id] = Math.max(
        18,
        Math.min(100, (userSide.staminaById[id] ?? 80) - def.staminaCost)
      );
    });
  }

  next.activeShoutId = shoutId;
  next.events.push({
    minute: Math.max(1, next.currentMinute ?? 1),
    type: 'chance',
    clubId: next.userClubId,
    playerName: `Instrução: ${def.label}`,
    text: def.commentary,
  });
  next.reasons.push(`${next.currentMinute ?? 1}' Instrução: ${def.label}.`);
  return next;
}

/** Applies live tactical tweaks (formation/mentality/pressing/tempo/width) at any minute. */
export function applyLiveTacticalChange(
  snapshot: LiveHalftimeSnapshot,
  patch: Partial<SimTactics>
): LiveHalftimeSnapshot {
  const next = cloneLiveSnapshot(snapshot);
  const isUserHome = next.homeClub.id === next.userClubId;
  const userSide = isUserHome ? next.homeSide : next.awaySide;
  const userClub = isUserHome ? next.homeClub : next.awayClub;
  const prevFormation = userSide.tactics.formation;
  userSide.tactics = { ...userSide.tactics, ...patch };
  if (patch.formation && patch.formation !== prevFormation) {
    userSide.onPitchIds = rebalanceLiveOnPitchForFormation(
      userSide.onPitchIds,
      userClub,
      patch.formation as FormationId,
      userSide.redCardedIds
    );
    const minute = Math.max(1, next.currentMinute ?? 1);
    next.events.push({
      minute,
      type: 'chance',
      clubId: userClub.id,
      playerName: `Esquema: ${patch.formation}`,
      text: `Mudança tática no ${userClub.shortName} (${minute}'): altera a formação para ${patch.formation}.`,
    });
    next.reasons.push(`${minute}' Esquema alterado para ${patch.formation}.`);
  }
  return next;
}

/** Switches formation live and deterministically repositions active players to best-fit slots. */
export function applyLiveFormationChange(
  snapshot: LiveHalftimeSnapshot,
  formation: FormationId
): LiveHalftimeSnapshot {
  return applyLiveTacticalChange(snapshot, { formation });
}

/** 1-click tactical reorganization after a red card (closes defensive line or sets counter-attack shape). */
export function applyLiveRedCardReorg(
  snapshot: LiveHalftimeSnapshot,
  posture: RedCardReorgPosture
): LiveHalftimeSnapshot {
  const plan = resolveRedCardReorgPlan(posture);
  const next = cloneLiveSnapshot(snapshot);
  const isUserHome = next.homeClub.id === next.userClubId;
  const userSide = isUserHome ? next.homeSide : next.awaySide;
  const userClub = isUserHome ? next.homeClub : next.awayClub;

  userSide.tactics = {
    ...userSide.tactics,
    formation: plan.formation,
    mentality: plan.mentality,
    pressing: plan.pressing,
    defensiveLine: plan.defensiveLine,
    tempo: plan.tempo,
  };
  userSide.onPitchIds = rebalanceLiveOnPitchForFormation(
    userSide.onPitchIds,
    userClub,
    plan.formation,
    userSide.redCardedIds
  );

  const minute = Math.max(1, next.currentMinute ?? 1);
  next.events.push({
    minute,
    type: 'chance',
    clubId: userClub.id,
    playerName: `Reorg. pós-expulsão · ${plan.formation}`,
    text: `${userClub.shortName} reorganiza o time com um a menos (${minute}'): ${plan.label}.`,
  });
  next.reasons.push(`${minute}' Reorganização pós-expulsão: ${plan.label}.`);
  return next;
}

export { computeSetPieceModifiers };

/** Executes a live substitution at any minute (1'-90'), respecting FIFA 5 subs / 3 in-play stops. */
export interface LiveSubstitutionValidation {
  valid: boolean;
  error?: string;
  warnings: string[];
  fitFactor: number;
}

export function validateLiveSubstitution(
  snapshot: LiveHalftimeSnapshot,
  outPlayerId: string,
  inPlayerId: string,
  isHalftime = false
): LiveSubstitutionValidation {
  const isUserHome = snapshot.homeClub.id === snapshot.userClubId;
  const userSide = isUserHome ? snapshot.homeSide : snapshot.awaySide;
  const userClub = isUserHome ? snapshot.homeClub : snapshot.awayClub;

  if (userSide.subsUsed >= userSide.maxSubs) {
    return { valid: false, error: 'Limite de 5 substituições já atingido.', warnings: [], fitFactor: 1 };
  }
  if (!isHalftime && userSide.subStopsUsed >= userSide.maxSubStops) {
    return { valid: false, error: 'Limite de 3 paradas para substituições já utilizado.', warnings: [], fitFactor: 1 };
  }
  const slotIdx = userSide.onPitchIds.indexOf(outPlayerId);
  if (slotIdx === -1) {
    return { valid: false, error: 'Jogador selecionado não está em campo.', warnings: [], fitFactor: 1 };
  }
  if (userSide.redCardedIds.has(outPlayerId)) {
    return { valid: false, error: 'Jogador expulso não pode ser substituído.', warnings: [], fitFactor: 1 };
  }
  if (!userSide.benchIds.includes(inPlayerId)) {
    return { valid: false, error: 'Atleta selecionado não está disponível no banco.', warnings: [], fitFactor: 1 };
  }
  const outP = userClub.players.find((p) => p.id === outPlayerId);
  const inP = userClub.players.find((p) => p.id === inPlayerId);
  if (!outP || !inP) {
    return { valid: false, error: 'Atleta não encontrado na súmula.', warnings: [], fitFactor: 1 };
  }
  if (inP.injuredDays > 0 || inP.suspensionMatches > 0) {
    return {
      valid: false,
      error: `${inP.shortName} está indisponível (${inP.injuredDays > 0 ? 'lesionado' : 'suspenso'}).`,
      warnings: [],
      fitFactor: 1,
    };
  }

  const slots = resolveTacticalSlots(userSide.tactics.formation, userClub.customSlots);
  const slotPos = slots[slotIdx] ?? outP.position;
  const hasBenchGk = userSide.benchIds.some((id) => {
    const bp = userClub.players.find((p) => p.id === id);
    return bp && bp.position === 'GK' && bp.injuredDays === 0 && bp.suspensionMatches === 0;
  });

  if ((slotPos === 'GK' || (slotIdx === 0 && outP.position === 'GK')) && inP.position !== 'GK' && hasBenchGk) {
    return {
      valid: false,
      error: 'Proteção de goleiro: há um goleiro elegível no banco — escolha o goleiro reserva.',
      warnings: [],
      fitFactor: 0.5,
    };
  }

  const fitFactor = getSimPositionFit(inP as unknown as SimPlayer, slotPos);
  const warnings: string[] = [];
  if (fitFactor < 0.92) {
    warnings.push(
      `Improvisação: ${inP.shortName} (${inP.position}) atuará fora de posição na vaga de ${slotPos} (encaixe ${Math.round(fitFactor * 100)}%).`
    );
  }
  return { valid: true, warnings, fitFactor };
}

/** Executes a live substitution at any minute (1'-90'), respecting FIFA 5 subs / 3 in-play stops. */
export function applyLiveSubstitution(
  snapshot: LiveHalftimeSnapshot,
  outPlayerId: string,
  inPlayerId: string,
  isHalftime = false
): { snapshot: LiveHalftimeSnapshot; error?: string; warnings?: string[] } {
  const validation = validateLiveSubstitution(snapshot, outPlayerId, inPlayerId, isHalftime);
  if (!validation.valid) {
    return { snapshot, error: validation.error, warnings: validation.warnings };
  }

  const next = cloneLiveSnapshot(snapshot);
  const isUserHome = next.homeClub.id === next.userClubId;
  const userSide = isUserHome ? next.homeSide : next.awaySide;
  const userClub = isUserHome ? next.homeClub : next.awayClub;

  const slotIdx = userSide.onPitchIds.indexOf(outPlayerId);
  const outP = userClub.players.find((p) => p.id === outPlayerId)!;
  const inP = userClub.players.find((p) => p.id === inPlayerId)!;

  userSide.onPitchIds[slotIdx] = inPlayerId;
  userSide.benchIds = userSide.benchIds.filter((id) => id !== inPlayerId);
  userSide.subsUsed += 1;
  if (!isHalftime) {
    userSide.subStopsUsed += 1;
  }
  if (isUserHome) next.homeSubInIds.push(inP.id);
  else next.awaySubInIds.push(inP.id);

  const minute = isHalftime ? 46 : Math.max(1, next.currentMinute ?? 1);
  if (!next.enteredMinuteById) {
    next.enteredMinuteById = buildInitialEnteredMinuteMap(next.homeSide, next.awaySide);
  }
  next.enteredMinuteById[inP.id] = minute;
  if (!next.initialStaminaById) {
    next.initialStaminaById = buildInitialStaminaMap(next.homeSide, next.awaySide);
  }
  if (next.initialStaminaById[inP.id] === undefined) {
    next.initialStaminaById[inP.id] = userSide.staminaById[inP.id] ?? inP.stamina;
  }
  next.events.push({
    minute,
    type: 'sub',
    clubId: userClub.id,
    playerName: `${inP.name} (entra no lugar de ${outP.shortName})`,
    text: isHalftime
      ? `Mudança no intervalo (${userClub.shortName}): ${inP.name} entra na vaga de ${outP.shortName}.`
      : `Substituição no ${userClub.shortName} (${minute}'): entra ${inP.name} no lugar de ${outP.shortName}.`,
  });
  next.liveRatings = computeLivePlayerRatings(next);
  return { snapshot: next, warnings: validation.warnings };
}

/** Applies halftime locker room choices (team talk, subs, and tactics) before resuming live 2nd half. */
export function applyHalftimeLockerRoomChoices(
  snapshot: LiveHalftimeSnapshot,
  halftimeChoices: {
    talkTone?: HalftimeTalkTone;
    substitutions?: Array<{ outPlayerId: string; inPlayerId: string }>;
    tacticsPatch?: Partial<SimTactics>;
  }
): LiveHalftimeSnapshot {
  let next = cloneLiveSnapshot(snapshot);
  const isUserHome = next.homeClub.id === next.userClubId;
  const userSide = isUserHome ? next.homeSide : next.awaySide;

  if (halftimeChoices.talkTone && halftimeChoices.talkTone !== 'manter') {
    const toneLabel =
      halftimeChoices.talkTone === 'elogiar'
        ? 'Elogiou o controle em campo (Foco e confiança no 2º tempo)'
        : halftimeChoices.talkTone === 'motivar'
          ? 'Motivou o vestiário para virar o ritmo (+energia)'
          : 'Cobrou intensidade e marcação firme';
    next.reasons.push(`Intervalo: ${toneLabel}.`);
    userSide.onPitchIds.forEach((id) => {
      const boost = halftimeChoices.talkTone === 'motivar' ? 5 : halftimeChoices.talkTone === 'elogiar' ? 3 : 2;
      const ceiling = next.initialStaminaById?.[id] ?? 100;
      userSide.staminaById[id] = Math.min(ceiling, (userSide.staminaById[id] ?? 75) + boost);
    });
    if (halftimeChoices.talkTone === 'cobrar') {
      userSide.tactics.pressing = 'alto';
    }
  }

  if (halftimeChoices.tacticsPatch) {
    const prevFmt = userSide.tactics.formation;
    userSide.tactics = { ...userSide.tactics, ...halftimeChoices.tacticsPatch };
    if (halftimeChoices.tacticsPatch.formation && halftimeChoices.tacticsPatch.formation !== prevFmt) {
      const userClub = isUserHome ? next.homeClub : next.awayClub;
      userSide.onPitchIds = rebalanceLiveOnPitchForFormation(
        userSide.onPitchIds,
        userClub,
        halftimeChoices.tacticsPatch.formation as FormationId,
        userSide.redCardedIds
      );
      next.reasons.push(`Intervalo: esquema alterado para ${halftimeChoices.tacticsPatch.formation}.`);
    }
  }

  for (const sub of halftimeChoices.substitutions ?? []) {
    const res = applyLiveSubstitution(next, sub.outPlayerId, sub.inPlayerId, true);
    next = res.snapshot;
  }

  next.currentMinute = 45;
  next.liveRatings = computeLivePlayerRatings(next);
  return next;
}

/** Finalizes an interactive live match (stepping any remaining minutes to 90') into the commit result format. */
export function finalizeLiveMatch(
  snapshot: LiveHalftimeSnapshot,
  aiDifficultyMult = 1
): ReturnType<typeof mapSimResultToLegacy> {
  const cur = snapshot.currentMinute ?? 45;
  const snap = cur < 90 ? advanceLiveMatchMinutes(snapshot, 90, aiDifficultyMult) : cloneLiveSnapshot(snapshot);
  const totalPoss = Math.max(1, snap.homePossMinutes + snap.awayPossMinutes);
  const homePossession = Math.max(30, Math.min(70, Math.round((snap.homePossMinutes / totalPoss) * 100)));
  const awayPossession = 100 - homePossession;

  const playerRatings = computeLivePlayerRatings(snap);
  const homePMap = new Map(snap.homeClub.players.map((p) => [p.id, p]));
  const awayPMap = new Map(snap.awayClub.players.map((p) => [p.id, p]));
  const allHome = Array.from(new Set([...snap.initialHomeStarters, ...snap.homeSubInIds]));
  const allAway = Array.from(new Set([...snap.initialAwayStarters, ...snap.awaySubInIds]));

  let motmId = allHome[0] ?? allAway[0];
  let best = -1;
  Object.entries(playerRatings).forEach(([id, val]) => {
    if (val > best) {
      best = val;
      motmId = id;
    }
  });
  const motm = homePMap.get(motmId) ?? awayPMap.get(motmId);

  const finalHomeShots = Math.max(snap.homeShots, snap.homeGoals);
  const finalAwayShots = Math.max(snap.awayShots, snap.awayGoals);
  const finalHomeOnTarget = Math.max(snap.homeShotsOnTarget, snap.homeGoals);
  const finalAwayOnTarget = Math.max(snap.awayShotsOnTarget, snap.awayGoals);
  const tacticalSummary = `${snap.homeClub.shortName} ${snap.homeGoals} x ${snap.awayGoals} ${snap.awayClub.shortName} · Posse ${homePossession}%–${awayPossession}% · xG ${snap.homeXG.toFixed(2)}–${snap.awayXG.toFixed(2)}.`;
  if (snap.reasons.length === 0) snap.reasons.push(tacticalSummary);
  snap.events.sort((a, b) => a.minute - b.minute);

  const stats: MatchStats = {
    homePossession,
    awayPossession,
    homeShots: finalHomeShots,
    awayShots: finalAwayShots,
    homeShotsOnTarget: finalHomeOnTarget,
    awayShotsOnTarget: finalAwayOnTarget,
    homeCorners: snap.homeCorners,
    awayCorners: snap.awayCorners,
    homeFouls: snap.homeFouls,
    awayFouls: snap.awayFouls,
    homeXG: Number(snap.homeXG.toFixed(2)),
    awayXG: Number(snap.awayXG.toFixed(2)),
    homeSubstitutions: snap.homeSubInIds.length,
    awaySubstitutions: snap.awaySubInIds.length,
    manOfTheMatch: motm ? `${motm.name} (${motm.position})` : 'Destaque Coletivo',
    tacticalSummary,
    reasons: snap.reasons,
  };

  const finalFixtureBase: MatchFixture = {
    ...snap.fixture,
    played: true,
    homeGoals: snap.homeGoals,
    awayGoals: snap.awayGoals,
    events: snap.events,
    stats,
    playerRatings,
  };
  const finalFixture: MatchFixture = {
    ...finalFixtureBase,
    shotMap: buildShotMapFromFixture(finalFixtureBase, snap.homeClub, snap.awayClub),
  };

  return {
    fixture: finalFixture,
    homeGoalScorers: snap.homeGoalScorers,
    homeAssisters: snap.homeAssisters,
    awayGoalScorers: snap.awayGoalScorers,
    awayAssisters: snap.awayAssisters,
    injuredPlayerIds: snap.injuredDetails.map((i) => i.playerId),
    yellowCardPlayerIds: snap.yellowCardPlayerIds,
    redCardPlayerIds: snap.redCardPlayerIds,
    homeSubInIds: snap.homeSubInIds,
    awaySubInIds: snap.awaySubInIds,
    homeStarterIds: snap.initialHomeStarters,
    awayStarterIds: snap.initialAwayStarters,
    homeStaminaEnd: snap.homeSide.staminaById,
    awayStaminaEnd: snap.awaySide.staminaById,
    injuredDetails: snap.injuredDetails,
    playerRatings,
    reasons: snap.reasons,
  };
}

/** CM16 + Brasfoot Live League Table ("Tabela em Tempo Real") incorporating the user's live match AND simultaneous round scores. */
export function computeLiveStandingsSnapshot(
  clubs: Club[],
  fixtures: MatchFixture[],
  competitionId: string | undefined,
  competitions: Array<{ id: string; clubIds: string[]; type?: string }> | undefined,
  liveFixture: MatchFixture,
  liveHomeGoals: number,
  liveAwayGoals: number,
  otherLiveScores?: Record<string, { home: number; away: number }>
): Array<StandingRow & { rank: number; rankDelta: number }> {
  const activeCompId = liveFixture.competitionId ?? competitionId;
  const before = computeStandings(clubs, fixtures, activeCompId, competitions);
  const beforeRank = new Map<string, number>();
  before.forEach((row, idx) => beforeRank.set(row.clubId, idx + 1));

  const virtualFixtures = fixtures.map((f) => {
    if (f.id === liveFixture.id) {
      return { ...f, played: true, homeGoals: liveHomeGoals, awayGoals: liveAwayGoals };
    }
    const other = otherLiveScores?.[f.id];
    if (other && !f.played) {
      return { ...f, played: true, homeGoals: other.home, awayGoals: other.away };
    }
    return f;
  });
  const after = computeStandings(clubs, virtualFixtures, activeCompId, competitions);
  return after.map((row, idx) => {
    const rank = idx + 1;
    const prev = beforeRank.get(row.clubId) ?? rank;
    return {
      ...row,
      rank,
      rankDelta: prev - rank, // positive = climbed up table
    };
  });
}

export function simulateSecondHalf(
  snapshot: LiveHalftimeSnapshot,
  halftimeChoices: {
    talkTone?: HalftimeTalkTone;
    substitutions?: Array<{ outPlayerId: string; inPlayerId: string }>;
    tacticsPatch?: Partial<SimTactics>;
  },
  aiDifficultyMult = 1
): ReturnType<typeof mapSimResultToLegacy> {
  const prepared = applyHalftimeLockerRoomChoices(snapshot, halftimeChoices);
  return finalizeLiveMatch(prepared, aiDifficultyMult);
}

export function computeStandings(
  clubs: Club[],
  fixtures: MatchFixture[],
  competitionId?: string,
  competitions?: Array<{ id: string; clubIds: string[]; type?: string }>
): StandingRow[] {
  const compMeta = competitionId ? competitions?.find((c) => c.id === competitionId) : undefined;
  const scopedFixtures = competitionId
    ? fixtures.filter(
        (f) =>
          (f.competitionId ?? competitionId) === competitionId &&
          f.stageLabel !== 'Final'
      )
    : fixtures;

  let scopedClubs = clubs;
  if (competitionId) {
    if (compMeta && compMeta.clubIds.length > 0) {
      const idSet = new Set(compMeta.clubIds);
      scopedClubs = clubs.filter((c) => idSet.has(c.id));
    } else {
      const fixtureClubIds = new Set<string>();
      for (const f of scopedFixtures) {
        fixtureClubIds.add(f.homeClubId);
        fixtureClubIds.add(f.awayClubId);
      }
      const byLeague = clubs.filter((c) => c.leagueId === competitionId);
      if (byLeague.length > 0 && byLeague.length >= fixtureClubIds.size) {
        scopedClubs = byLeague;
      } else if (fixtureClubIds.size > 0) {
        scopedClubs = clubs.filter((c) => fixtureClubIds.has(c.id));
      }
    }
  }

  const map = new Map<string, StandingRow>();
  for (const c of scopedClubs) {
    map.set(c.id, {
      clubId: c.id,
      clubName: c.name,
      shortName: c.shortName,
      colors: c.colors,
      badgePattern: c.badgePattern ?? 'vertical',
      tier: c.tier ?? 'medio',
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
      recentForm: [],
    });
  }

  const playedFixtures = scopedFixtures
    .filter((f) => f.played && f.homeGoals !== null && f.awayGoals !== null)
    .sort((a, b) => a.day - b.day || a.round - b.round);

  const h2h = new Map<string, { pts: number; gd: number; gf: number }>();
  const addH2h = (aId: string, bId: string, gf: number, ga: number) => {
    const key = `${aId}|${bId}`;
    const cur = h2h.get(key) ?? { pts: 0, gd: 0, gf: 0 };
    cur.gf += gf;
    cur.gd += gf - ga;
    if (gf > ga) cur.pts += 3;
    else if (gf === ga) cur.pts += 1;
    h2h.set(key, cur);
  };

  for (const fix of playedFixtures) {
    const home = map.get(fix.homeClubId);
    const away = map.get(fix.awayClubId);
    if (!home || !away || fix.homeGoals === null || fix.awayGoals === null) continue;

    addH2h(fix.homeClubId, fix.awayClubId, fix.homeGoals, fix.awayGoals);
    addH2h(fix.awayClubId, fix.homeClubId, fix.awayGoals, fix.homeGoals);

    home.played++;
    away.played++;
    home.goalsFor += fix.homeGoals;
    home.goalsAgainst += fix.awayGoals;
    away.goalsFor += fix.awayGoals;
    away.goalsAgainst += fix.homeGoals;

    let homeRes: FormResult = 'E';
    let awayRes: FormResult = 'E';

    if (fix.homeGoals > fix.awayGoals) {
      home.won++;
      home.points += 3;
      away.lost++;
      homeRes = 'V';
      awayRes = 'D';
    } else if (fix.homeGoals < fix.awayGoals) {
      away.won++;
      away.points += 3;
      home.lost++;
      homeRes = 'D';
      awayRes = 'V';
    } else {
      home.drawn++;
      away.drawn++;
      home.points += 1;
      away.points += 1;
    }

    home.recentForm = [...home.recentForm, homeRes].slice(-5);
    away.recentForm = [...away.recentForm, awayRes].slice(-5);

    home.goalDiff = home.goalsFor - home.goalsAgainst;
    away.goalDiff = away.goalsFor - away.goalsAgainst;
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.won !== a.won) return b.won - a.won;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;

    const ab = h2h.get(`${a.clubId}|${b.clubId}`);
    const ba = h2h.get(`${b.clubId}|${a.clubId}`);
    if (ab && ba) {
      if (ba.pts !== ab.pts) return ba.pts - ab.pts;
      if (ba.gd !== ab.gd) return ba.gd - ab.gd;
      if (ba.gf !== ab.gf) return ba.gf - ab.gf;
    }
    return a.clubName.localeCompare(b.clubName);
  });
}
