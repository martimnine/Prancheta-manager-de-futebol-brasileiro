import type {
  InjurySeverity,
  MatchImportance,
  SimClub,
  SimMatchEvent,
  SimMatchFixture,
  SimMatchResult,
  SimMatchStats,
  SimPlayer,
  SimTactics,
  SimTeamSectorRatings,
} from '../types';
import { createSeededRng, hashSeed, type SeededRng, wrapRng } from '../rng';
import { evaluateMatchMinute, clampNum, type MinuteChanceEvaluation } from './chances';
import { resolveMatchEnvironment, type MatchEnvironment } from './environment';
import {
  buildMatchTacticalSummary,
  formatGoalEvent,
  formatSavedChanceEvent,
  formatSubstitutionEvent,
} from './events';
import {
  computeTeamSectorRatings,
  isPlayerAvailableForMatch,
  resolveMatchImportance,
} from './ratings';
import { inferCoachProfile, selectOpponentLineup } from '../coach/lineup';
import { buildPreMatchOpponentTactics } from '../coach/tactics';
import { evaluateLiveCoachAdjustment, type LiveMatchSideState } from '../coach/substitutions';
import { mergeSetPieceSectorAdjustments } from './setPieces';

export interface SectorBonusAdjustment {
  attackBonus?: number;
  midfieldBonus?: number;
  defenseBonus?: number;
  cohesionBonus?: number;
  multiplier?: number;
}

export interface MatchSectorAdjustments {
  home?: SectorBonusAdjustment;
  away?: SectorBonusAdjustment;
}

export interface SimulateMatchOptions {
  rng?: SeededRng | (() => number);
  seed?: number;
  userClubId?: string;
  manageUserSubsByAi?: boolean;
  sectorAdjustments?: MatchSectorAdjustments;
}

export interface MatchSimulationMutableState {
  fixture: SimMatchFixture;
  environment: MatchEnvironment;
  matchImportance: MatchImportance;
  homeSide: LiveMatchSideState;
  awaySide: LiveMatchSideState;
  homePlayerMap?: Map<string, SimPlayer>;
  awayPlayerMap?: Map<string, SimPlayer>;
  homeStr: SimTeamSectorRatings;
  awayStr: SimTeamSectorRatings;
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
  homeGoalScorers: string[];
  homeAssisters: string[];
  awayGoalScorers: string[];
  awayAssisters: string[];
  homeSubInIds: string[];
  awaySubInIds: string[];
  homeSubOutIds: string[];
  awaySubOutIds: string[];
  injuredPlayerIds: Array<{ playerId: string; severity: InjurySeverity; days: number; label: string }>;
  yellowCardPlayerIds: string[];
  redCardPlayerIds: string[];
  events: SimMatchEvent[];
  reasons: string[];
  lastOpponentTacticalShift?: {
    minute: number;
    clubId: string;
    clubShort: string;
    mentality: SimTactics['mentality'];
    pressing: SimTactics['pressing'];
    tempo: SimTactics['tempo'];
    summary: string;
  } | null;
}

export interface MatchMinuteExecutionOptions {
  userClubId?: string;
  manageUserSubsByAi?: boolean;
  sectorAdjustments?: MatchSectorAdjustments;
  applyNaturalHalftimeRecovery?: boolean;
}

export function deriveFixtureMatchSeed(roundSeed: number, fixtureId: string): number {
  return ((hashSeed(roundSeed) ^ hashSeed(fixtureId)) >>> 0) || 1;
}

function normalizeRng(rng?: SeededRng | (() => number), seed = 2026): SeededRng {
  if (!rng) return createSeededRng(seed);
  if (typeof rng === 'function') return wrapRng(rng);
  return rng;
}

/**
 * Creates the deterministic RNG branch for one logical match minute.
 * A numeric seed recreates the root for every minute, matching the direct
 * simulation contract; a SeededRng preserves the caller's custom stream.
 */
export function createMatchMinuteRng(source: number | SeededRng, minute: number): SeededRng {
  return typeof source === 'number'
    ? createSeededRng(source).fork(`m-${minute}`)
    : source.fork(`m-${minute}`);
}

function pickInitialOnPitchAndBench(
  club: SimClub,
  isAiControlled: boolean,
  rng: SeededRng
): {
  starterIds: string[];
  benchIds: string[];
  reasons: string[];
} {
  const playerMap = new Map(club.players.map((p) => [p.id, p]));
  if (isAiControlled) {
    const plan = selectOpponentLineup(club, rng);
    return {
      starterIds: plan.value.startingIds,
      benchIds: plan.value.benchIds,
      reasons: plan.reasons,
    };
  }

  // Even for user club, ensure startingIds never put an injured/suspended player on pitch accidentally if valid replacement exists
  const cleanStarters: string[] = [];
  const used = new Set<string>();
  const available = club.players.filter(isPlayerAvailableForMatch);

  for (const id of club.startingIds) {
    const p = playerMap.get(id);
    if (p && isPlayerAvailableForMatch(p) && !used.has(id)) {
      cleanStarters.push(id);
      used.add(id);
    }
  }

  for (const p of available) {
    if (cleanStarters.length >= 11) break;
    if (!used.has(p.id)) {
      cleanStarters.push(p.id);
      used.add(p.id);
    }
  }

  const benchIds = available
    .filter((p) => !used.has(p.id))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 9)
    .map((p) => p.id);

  return {
    starterIds: cleanStarters.slice(0, 11),
    benchIds,
    reasons: [],
  };
}

export function buildMatchSideState(
  club: SimClub,
  opponent: SimClub,
  isHome: boolean,
  isAiControlled: boolean,
  rng: SeededRng
): { side: LiveMatchSideState; setupReasons: string[] } {
  const setupReasons: string[] = [];
  const lineup = pickInitialOnPitchAndBench(club, isAiControlled, rng);
  setupReasons.push(...lineup.reasons);

  let tactics: SimTactics = {
    formation: club.formation,
    mentality: club.mentality,
    pressing: club.pressing,
    tacticalStyle: club.tacticalStyle,
    defensiveLine: club.defensiveLine,
    tempo: club.tempo,
    width: club.width ?? 'normal',
  };

  if (isAiControlled) {
    const tacPlan = buildPreMatchOpponentTactics(club, opponent, isHome, rng);
    tactics = tacPlan.value;
    setupReasons.push(...tacPlan.reasons);
  }

  const staminaById: Record<string, number> = {};
  club.players.forEach((p) => {
    staminaById[p.id] = p.stamina;
  });

  return {
    side: {
      club,
      profile: inferCoachProfile(club),
      tactics,
      onPitchIds: [...lineup.starterIds],
      benchIds: [...lineup.benchIds],
      staminaById,
      yellowCardedIds: new Set<string>(),
      redCardedIds: new Set<string>(),
      subsUsed: 0,
      subStopsUsed: 0,
      maxSubs: 5,
      maxSubStops: 3,
    },
    setupReasons,
  };
}

export function applySectorBonusAdjustment(
  base: SimTeamSectorRatings,
  adj?: SectorBonusAdjustment
): SimTeamSectorRatings {
  if (!adj) return base;
  const mult = adj.multiplier ?? 1;
  const attack = Math.max(10, Math.min(100, Number(((base.attack + (adj.attackBonus ?? 0)) * mult).toFixed(2))));
  const midfield = Math.max(10, Math.min(100, Number(((base.midfield + (adj.midfieldBonus ?? 0)) * mult).toFixed(2))));
  const defense = Math.max(10, Math.min(100, Number(((base.defense + (adj.defenseBonus ?? 0)) * mult).toFixed(2))));
  const cohesion = Math.max(20, Math.min(100, base.cohesion + (adj.cohesionBonus ?? 0)));
  return {
    ...base,
    attack,
    midfield,
    defense,
    cohesion,
  };
}

function drainMinuteStamina(
  side: LiveMatchSideState,
  playerMap: Map<string, SimPlayer>
): void {
  const pressingMult =
    side.tactics.pressing === 'alto' ? 1.32 : side.tactics.pressing === 'baixo' ? 0.78 : 1.0;
  const tempoMult =
    side.tactics.tempo === 'rapido' ? 1.12 : side.tactics.tempo === 'lento' ? 0.88 : 1.0;

  side.onPitchIds.forEach((id) => {
    if (side.redCardedIds.has(id)) return;
    const player = playerMap.get(id);
    const isGk = player?.position === 'GK';
    const baseDrain = isGk ? 0.08 : 0.31;
    const staminaAttr = player?.attributes.staminaAttr ?? player?.attributes.phy ?? 72;
    const enduranceMult = clampNum(1.18 - (staminaAttr / 100) * 0.36, 0.76, 1.12);
    const current = side.staminaById[id] ?? 85;
    side.staminaById[id] = Math.max(18, current - baseDrain * pressingMult * tempoMult * enduranceMult);
  });
}

function rollMatchInjurySeverity(rng: SeededRng): {
  severity: InjurySeverity;
  days: number;
  label: string;
} {
  const roll = rng.next();
  if (roll < 0.65) {
    return { severity: 'leve', days: rng.int(3, 8), label: 'Desconforto muscular leve' };
  }
  if (roll < 0.92) {
    return { severity: 'media', days: rng.int(10, 22), label: 'Estiramento muscular' };
  }
  return { severity: 'grave', days: rng.int(26, 48), label: 'Lesão articular moderada/grave' };
}

export function refreshSideRatings(
  state: MatchSimulationMutableState,
  sectorAdjustments?: MatchSectorAdjustments
): void {
  state.homeStr = applySectorBonusAdjustment(
    computeTeamSectorRatings(state.homeSide.club, {
      isHome: true,
      activePlayerIds: state.homeSide.onPitchIds,
      staminaById: state.homeSide.staminaById,
      tacticsOverride: state.homeSide.tactics,
      redCardedIds: state.homeSide.redCardedIds,
      matchImportance: state.matchImportance,
      playerMap: state.homePlayerMap,
    }),
    sectorAdjustments?.home
  );
  state.awayStr = applySectorBonusAdjustment(
    computeTeamSectorRatings(state.awaySide.club, {
      isHome: false,
      activePlayerIds: state.awaySide.onPitchIds,
      staminaById: state.awaySide.staminaById,
      tacticsOverride: state.awaySide.tactics,
      redCardedIds: state.awaySide.redCardedIds,
      matchImportance: state.matchImportance,
      playerMap: state.awayPlayerMap,
    }),
    sectorAdjustments?.away
  );
}

/**
 * Executes a single minute (1..90) deterministically on mutable match state.
 * Shared across full simulation, worker, summary, highlights, and interactive live mode
 * so identical seeds & decisions always yield identical logical outcomes.
 */
export function executeMatchMinuteStep(
  state: MatchSimulationMutableState,
  minute: number,
  minuteRng: SeededRng,
  options?: MatchMinuteExecutionOptions
): MinuteChanceEvaluation {
  const homeClub = state.homeSide.club;
  const awayClub = state.awaySide.club;
  const homeAi = homeClub.id !== options?.userClubId;
  const awayAi = awayClub.id !== options?.userClubId;
  const homePlayerMap =
    state.homePlayerMap ?? new Map(homeClub.players.map((p) => [p.id, p]));
  const awayPlayerMap =
    state.awayPlayerMap ?? new Map(awayClub.players.map((p) => [p.id, p]));

  if (minute === 46 && options?.applyNaturalHalftimeRecovery !== false) {
    [state.homeSide, state.awaySide].forEach((side) => {
      side.onPitchIds.forEach((id) => {
        if (side.redCardedIds.has(id)) return;
        side.staminaById[id] = Math.min(100, (side.staminaById[id] ?? 75) + 4);
      });
    });
  }

  const applySideAdjustment = (
    side: LiveMatchSideState,
    isHome: boolean,
    trigger: 'periodic' | 'goal' | 'red_card' | 'injury',
    injuredId?: string
  ) => {
    const isSideAi = isHome ? homeAi : awayAi;
    const canSubForUser = isSideAi || Boolean(options?.manageUserSubsByAi);
    if (!canSubForUser && trigger !== 'injury') return;

    const goalDiff = isHome ? state.homeGoals - state.awayGoals : state.awayGoals - state.homeGoals;
    const plan = evaluateLiveCoachAdjustment(side, minute, goalDiff, trigger, injuredId);
    const { nextTactics, substitutions, reasons: planReasons } = plan.value;

    if (canSubForUser) {
      const prevMentality = side.tactics.mentality;
      const prevPressing = side.tactics.pressing;
      if (nextTactics.mentality) side.tactics.mentality = nextTactics.mentality;
      if (nextTactics.pressing) side.tactics.pressing = nextTactics.pressing;
      if (nextTactics.defensiveLine) side.tactics.defensiveLine = nextTactics.defensiveLine;
      if (nextTactics.tempo) side.tactics.tempo = nextTactics.tempo;

      if (isSideAi && (side.tactics.mentality !== prevMentality || side.tactics.pressing !== prevPressing)) {
        const mentLabel =
          side.tactics.mentality === 'ofensiva'
            ? 'Ofensiva'
            : side.tactics.mentality === 'defensiva'
              ? 'Defensiva'
              : 'Equilibrada';
        const pressLabel =
          side.tactics.pressing === 'alto'
            ? 'Pressão Alta'
            : side.tactics.pressing === 'baixo'
              ? 'Bloco Baixo'
              : 'Pressão Média';
        const summary =
          planReasons[0] ??
          `${side.club.shortName} muda postura para ${mentLabel} com ${pressLabel}.`;
        state.lastOpponentTacticalShift = {
          minute,
          clubId: side.club.id,
          clubShort: side.club.shortName,
          mentality: side.tactics.mentality,
          pressing: side.tactics.pressing,
          tempo: side.tactics.tempo,
          summary,
        };
      }
    }

    if (substitutions.length > 0 && side.subStopsUsed < side.maxSubStops) {
      const pMap = isHome ? homePlayerMap : awayPlayerMap;
      side.subStopsUsed += 1;
      for (const sub of substitutions) {
        if (side.subsUsed >= side.maxSubs) break;
        const outP = pMap.get(sub.outPlayerId);
        const inP = pMap.get(sub.inPlayerId);
        if (!outP || !inP) continue;
        side.onPitchIds[sub.slotIndex] = sub.inPlayerId;
        side.benchIds = side.benchIds.filter((id) => id !== sub.inPlayerId);
        side.subsUsed += 1;
        if (isHome) {
          state.homeSubInIds.push(inP.id);
          state.homeSubOutIds.push(outP.id);
        } else {
          state.awaySubInIds.push(inP.id);
          state.awaySubOutIds.push(outP.id);
        }
        state.events.push(
          formatSubstitutionEvent({
            minute,
            club: side.club,
            playerOut: outP,
            playerIn: inP,
            reason: sub.reason,
          })
        );
      }
    }

    planReasons.forEach((r) => {
      if (state.reasons.length < 14 && !state.reasons.includes(r)) {
        state.reasons.push(r);
      }
    });
  };

  drainMinuteStamina(state.homeSide, homePlayerMap);
  drainMinuteStamina(state.awaySide, awayPlayerMap);

  if (minute % 5 === 0) {
    if (minute >= 25) {
      applySideAdjustment(state.homeSide, true, 'periodic');
      applySideAdjustment(state.awaySide, false, 'periodic');
    }
    refreshSideRatings(state, options?.sectorAdjustments);
  }

  const homeOnPitch = state.homeSide.onPitchIds
    .filter((id) => !state.homeSide.redCardedIds.has(id))
    .map((id) => homePlayerMap.get(id))
    .filter((p): p is SimPlayer => Boolean(p));
  const awayOnPitch = state.awaySide.onPitchIds
    .filter((id) => !state.awaySide.redCardedIds.has(id))
    .map((id) => awayPlayerMap.get(id))
    .filter((p): p is SimPlayer => Boolean(p));

  const outcome = evaluateMatchMinute({
    homeStr: state.homeStr,
    awayStr: state.awayStr,
    homeTactics: state.homeSide.tactics,
    awayTactics: state.awaySide.tactics,
    homeOnPitch,
    awayOnPitch,
    rng: minuteRng,
    environment: state.environment,
    minute,
    matchImportance: state.matchImportance,
    homePenaltyTakerId: state.homeSide.club.penaltyTakerId,
    awayPenaltyTakerId: state.awaySide.club.penaltyTakerId,
  });

  if (outcome.attackingSide === 'home') state.homePossMinutes++;
  else state.awayPossMinutes++;

  if (outcome.isCorner) {
    if (outcome.attackingSide === 'home') state.homeCorners++;
    else state.awayCorners++;
  }

  if (outcome.hasShot && outcome.shooter) {
    const isHomeAtk = outcome.attackingSide === 'home';
    const atkClub = isHomeAtk ? homeClub : awayClub;
    const defClub = isHomeAtk ? awayClub : homeClub;

    if (isHomeAtk) {
      state.homeShots++;
      state.homeXG += outcome.xG;
      if (outcome.onTarget) state.homeShotsOnTarget++;
    } else {
      state.awayShots++;
      state.awayXG += outcome.xG;
      if (outcome.onTarget) state.awayShotsOnTarget++;
    }

    if (outcome.isGoal) {
      if (isHomeAtk) {
        state.homeGoals++;
        state.homeGoalScorers.push(outcome.shooter.id);
        if (outcome.assister) state.homeAssisters.push(outcome.assister.id);
      } else {
        state.awayGoals++;
        state.awayGoalScorers.push(outcome.shooter.id);
        if (outcome.assister) state.awayAssisters.push(outcome.assister.id);
      }

      state.events.push(
        formatGoalEvent({
          minute,
          club: atkClub,
          scorer: outcome.shooter,
          assister: outcome.assister,
          isPenalty: outcome.isPenalty,
          isCounterAttack: outcome.isCounterAttack,
        })
      );

      if (minute >= 30) {
        applySideAdjustment(state.homeSide, true, 'goal');
        applySideAdjustment(state.awaySide, false, 'goal');
      }
    } else if (outcome.onTarget && outcome.xG >= 0.16 && minuteRng.chance(0.45)) {
      state.events.push(
        formatSavedChanceEvent({
          minute,
          atkClub,
          defClub,
          shooter: outcome.shooter,
        })
      );
    }
  }

  if (outcome.foulSide) {
    const isHomeFoul = outcome.foulSide === 'home';
    if (isHomeFoul) state.homeFouls++;
    else state.awayFouls++;

    const offendingSide = isHomeFoul ? state.homeSide : state.awaySide;
    const offendingPool = isHomeFoul ? homeOnPitch : awayOnPitch;
    const offender =
      outcome.shooter && offendingPool.some((p) => p.id === outcome.shooter!.id)
        ? outcome.shooter
        : minuteRng.pick(offendingPool.filter((p) => p.position !== 'GK'));

    if (offender) {
      if (outcome.isRedCard) {
        offendingSide.redCardedIds.add(offender.id);
        state.redCardPlayerIds.push(offender.id);
        state.events.push({
          minute,
          type: 'red',
          clubId: offendingSide.club.id,
          playerName: offender.name,
          text: `CARTÃO VERMELHO! ${offender.name} (${offendingSide.club.shortName}) é expulso aos ${minute}'.`,
        });
        applySideAdjustment(offendingSide, isHomeFoul, 'red_card');
        refreshSideRatings(state, options?.sectorAdjustments);
      } else if (outcome.isYellowCard) {
        if (offendingSide.yellowCardedIds.has(offender.id)) {
          offendingSide.redCardedIds.add(offender.id);
          state.yellowCardPlayerIds.push(offender.id);
          state.redCardPlayerIds.push(offender.id);
          state.events.push({
            minute,
            type: 'red',
            clubId: offendingSide.club.id,
            playerName: offender.name,
            text: `SEGUNDO AMARELO E EXPULSÃO! ${offender.name} (${offendingSide.club.shortName}) deixa o gramado.`,
          });
          applySideAdjustment(offendingSide, isHomeFoul, 'red_card');
          refreshSideRatings(state, options?.sectorAdjustments);
        } else {
          offendingSide.yellowCardedIds.add(offender.id);
          state.yellowCardPlayerIds.push(offender.id);
          state.events.push({
            minute,
            type: 'yellow',
            clubId: offendingSide.club.id,
            playerName: offender.name,
            text: `Cartão amarelo para ${offender.name} (${offendingSide.club.shortName}).`,
          });
        }
      }
    }
  }

  // Risco por minuto calibrado para aproximadamente 2,6% em amistosos e 4,4%
  // em partidas oficiais, antes do ajuste de fadiga. O teto de uma lesão por
  // jogo evita que uma partida isolada desorganize o elenco.
  const baseInjuryChance = state.matchImportance === 'amistoso' ? 0.00045 : 0.00075;
  const activeOutfield = [...homeOnPitch, ...awayOnPitch].filter((p) => p.position !== 'GK');
  const averageStamina = activeOutfield.length
    ? activeOutfield.reduce((sum, p) => {
        const side = state.homeSide.onPitchIds.includes(p.id) ? state.homeSide : state.awaySide;
        return sum + (side.staminaById[p.id] ?? p.stamina);
      }, 0) / activeOutfield.length
    : 85;
  const fatigueMultiplier = Math.max(0.75, Math.min(1.35, 1 + (65 - averageStamina) * 0.012));
  const injuryChance = baseInjuryChance * fatigueMultiplier;
  if (state.injuredPlayerIds.length < 1 && minuteRng.chance(injuryChance)) {
    const injHome = minuteRng.chance(0.5);
    const side = injHome ? state.homeSide : state.awaySide;
    const pool = (injHome ? homeOnPitch : awayOnPitch).filter(
      (p) => p.position !== 'GK' && !state.injuredPlayerIds.some((i) => i.playerId === p.id)
    );
    if (pool.length > 0) {
      const victim =
        minuteRng.weightedPick(pool, (p) => {
          const stam = side.staminaById[p.id] ?? p.stamina;
          return stam < 60 ? 2.4 : 1.0;
        }) ?? pool[0];
      const info = rollMatchInjurySeverity(minuteRng);
      state.injuredPlayerIds.push({
        playerId: victim.id,
        severity: info.severity,
        days: info.days,
        label: info.label,
      });
      state.events.push({
        minute,
        type: 'injury',
        clubId: side.club.id,
        playerName: victim.name,
        text: `${victim.name} (${side.club.shortName}) acusa lesão (${info.label}) e preocupa o departamento médico.`,
      });
      // Lesão em campo é uma saída imediata: o atleta não pode continuar
      // influenciando posse, chances, ratings ou receber nova ação no mesmo jogo.
      side.onPitchIds = side.onPitchIds.filter((id) => id !== victim.id);
      if (!side.benchIds.includes(victim.id)) side.benchIds.push(victim.id);
      applySideAdjustment(side, injHome, 'injury', victim.id);
      refreshSideRatings(state, options?.sectorAdjustments);
    }
  }

  return outcome;
}

/**
 * Single public transition for one logical match minute.
 * Direct simulation and interactive live mode must call this function instead
 * of assembling their own RNG/execute sequence.
 */
export function advanceMatchMinute(
  state: MatchSimulationMutableState,
  minute: number,
  rngSource: number | SeededRng,
  options?: MatchMinuteExecutionOptions
): MinuteChanceEvaluation {
  return executeMatchMinuteStep(state, minute, createMatchMinuteRng(rngSource, minute), options);
}

/**
 * Full 90-minute deterministic match simulation with minute-by-minute xG,
 * live coach tactical adaptation & substitutions (5 subs / 3 stops), cards,
 * injuries, and transparent explanation reasons.
 */
export function runMatchSimulation(
  fixture: SimMatchFixture,
  homeClub: SimClub,
  awayClub: SimClub,
  options?: SimulateMatchOptions
): SimMatchResult {
  const environment = resolveMatchEnvironment(fixture);
  const matchImportance = resolveMatchImportance(fixture);
  const baseRng = normalizeRng(
    options?.rng,
    options?.seed ?? fixture.round * 1000 + fixture.day * 37
  );
  const setupRng = baseRng.fork('setup');

  const homeAi = homeClub.id !== options?.userClubId;
  const awayAi = awayClub.id !== options?.userClubId;
  const sectorAdjustments = mergeSetPieceSectorAdjustments(
    homeClub,
    awayClub,
    options?.sectorAdjustments
  );

  const homeInit = buildMatchSideState(homeClub, awayClub, true, homeAi, setupRng);
  const awayInit = buildMatchSideState(awayClub, homeClub, false, awayAi, setupRng);
  const homeSide = homeInit.side;
  const awaySide = awayInit.side;

  const initialHomeStarters = [...homeSide.onPitchIds];
  const initialAwayStarters = [...awaySide.onPitchIds];

  const homePlayerMap = new Map(homeClub.players.map((p) => [p.id, p]));
  const awayPlayerMap = new Map(awayClub.players.map((p) => [p.id, p]));

  const simState: MatchSimulationMutableState = {
    fixture,
    environment,
    matchImportance,
    homeSide,
    awaySide,
    homePlayerMap,
    awayPlayerMap,
    homeStr: applySectorBonusAdjustment(
      computeTeamSectorRatings(homeClub, {
        isHome: true,
        activePlayerIds: homeSide.onPitchIds,
        staminaById: homeSide.staminaById,
        tacticsOverride: homeSide.tactics,
        redCardedIds: homeSide.redCardedIds,
        matchImportance,
        playerMap: homePlayerMap,
      }),
      sectorAdjustments.home
    ),
    awayStr: applySectorBonusAdjustment(
      computeTeamSectorRatings(awayClub, {
        isHome: false,
        activePlayerIds: awaySide.onPitchIds,
        staminaById: awaySide.staminaById,
        tacticsOverride: awaySide.tactics,
        redCardedIds: awaySide.redCardedIds,
        matchImportance,
        playerMap: awayPlayerMap,
      }),
      sectorAdjustments.away
    ),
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
    homeGoalScorers: [],
    homeAssisters: [],
    awayGoalScorers: [],
    awayAssisters: [],
    homeSubInIds: [],
    awaySubInIds: [],
    homeSubOutIds: [],
    awaySubOutIds: [],
    injuredPlayerIds: [],
    yellowCardPlayerIds: [],
    redCardPlayerIds: [],
    events: [],
    reasons: [...homeInit.setupReasons, ...awayInit.setupReasons],
    lastOpponentTacticalShift: null,
  };

  for (let minute = 1; minute <= 90; minute++) {
    const rngSource = options?.seed !== undefined && !options?.rng ? options.seed : baseRng;
    advanceMatchMinute(simState, minute, rngSource, {
      userClubId: options?.userClubId,
      manageUserSubsByAi: options?.manageUserSubsByAi,
      sectorAdjustments,
      applyNaturalHalftimeRecovery: true,
    });
  }

  // Final possession normalized to sum cleanly to 100
  const totalPoss = Math.max(1, simState.homePossMinutes + simState.awayPossMinutes);
  const homePossession = clampNum(Math.round((simState.homePossMinutes / totalPoss) * 100), 30, 70);
  const awayPossession = 100 - homePossession;

  // Compute match player ratings & Man of the Match
  const playerRatings: Record<string, number> = {};
  const goalCounts = new Map<string, number>();
  [...simState.homeGoalScorers, ...simState.awayGoalScorers].forEach((id) =>
    goalCounts.set(id, (goalCounts.get(id) ?? 0) + 1)
  );
  const assistCounts = new Map<string, number>();
  [...simState.homeAssisters, ...simState.awayAssisters].forEach((id) =>
    assistCounts.set(id, (assistCounts.get(id) ?? 0) + 1)
  );

  const scoreParticipants = (
    ids: string[],
    playerMap: Map<string, SimPlayer>,
    goalsScored: number,
    goalsConceded: number
  ) => {
    const won = goalsScored > goalsConceded;
    const lost = goalsScored < goalsConceded;
    ids.forEach((id) => {
      const p = playerMap.get(id);
      if (!p) return;
      const g = goalCounts.get(id) ?? 0;
      const a = assistCounts.get(id) ?? 0;
      const redPenalty = simState.redCardPlayerIds.includes(id) ? -1.4 : 0;
      const cleanSheetBonus =
        goalsConceded === 0 && (p.position === 'GK' || p.position === 'CB') ? 0.5 : 0;
      const raw =
        6.4 +
        (p.overall - 70) * 0.02 +
        g * 0.95 +
        a * 0.55 +
        (won ? 0.4 : lost ? -0.3 : 0) +
        cleanSheetBonus +
        redPenalty;
      playerRatings[id] = Number(clampNum(raw, 4.2, 9.9).toFixed(1));
    });
  };

  const allHomePlayed = Array.from(new Set([...initialHomeStarters, ...simState.homeSubInIds]));
  const allAwayPlayed = Array.from(new Set([...initialAwayStarters, ...simState.awaySubInIds]));

  scoreParticipants(allHomePlayed, homePlayerMap, simState.homeGoals, simState.awayGoals);
  scoreParticipants(allAwayPlayed, awayPlayerMap, simState.awayGoals, simState.homeGoals);

  let motmId = allHomePlayed[0] ?? allAwayPlayed[0];
  let bestRating = -1;
  Object.entries(playerRatings).forEach(([id, rating]) => {
    if (rating > bestRating) {
      bestRating = rating;
      motmId = id;
    }
  });
  const motmPlayer = homePlayerMap.get(motmId) ?? awayPlayerMap.get(motmId);

  const finalHomeShots = Math.max(simState.homeShots, simState.homeGoals);
  const finalAwayShots = Math.max(simState.awayShots, simState.awayGoals);
  const finalHomeOnTarget = Math.max(simState.homeShotsOnTarget, simState.homeGoals);
  const finalAwayOnTarget = Math.max(simState.awayShotsOnTarget, simState.awayGoals);

  const summary = buildMatchTacticalSummary({
    homeClub,
    awayClub,
    homeGoals: simState.homeGoals,
    awayGoals: simState.awayGoals,
    homePossession,
    awayPossession,
    homeXG: simState.homeXG,
    awayXG: simState.awayXG,
    homeCohesion: simState.homeStr.cohesion,
    awayCohesion: simState.awayStr.cohesion,
    homeShotsOnTarget: finalHomeOnTarget,
    awayShotsOnTarget: finalAwayOnTarget,
  });

  if (simState.reasons.length === 0) {
    simState.reasons.push(summary);
  }

  simState.events.sort((a, b) => a.minute - b.minute);

  const stats: SimMatchStats = {
    homePossession,
    awayPossession,
    homeShots: finalHomeShots,
    awayShots: finalAwayShots,
    homeShotsOnTarget: finalHomeOnTarget,
    awayShotsOnTarget: finalAwayOnTarget,
    homeCorners: simState.homeCorners,
    awayCorners: simState.awayCorners,
    homeFouls: simState.homeFouls,
    awayFouls: simState.awayFouls,
    homeXG: Number(simState.homeXG.toFixed(2)),
    awayXG: Number(simState.awayXG.toFixed(2)),
    homeSubstitutions: simState.homeSubInIds.length,
    awaySubstitutions: simState.awaySubInIds.length,
    manOfTheMatch: motmPlayer ? `${motmPlayer.name} (${motmPlayer.position})` : 'Destaque Coletivo',
    tacticalSummary: summary,
    reasons: simState.reasons,
  };

  return {
    fixture: {
      ...fixture,
      environment,
      played: true,
      homeGoals: simState.homeGoals,
      awayGoals: simState.awayGoals,
      events: simState.events,
      stats,
    },
    homeGoalScorers: simState.homeGoalScorers,
    homeAssisters: simState.homeAssisters,
    awayGoalScorers: simState.awayGoalScorers,
    awayAssisters: simState.awayAssisters,
    homeStarterIds: initialHomeStarters,
    awayStarterIds: initialAwayStarters,
    homeSubInIds: simState.homeSubInIds,
    awaySubInIds: simState.awaySubInIds,
    homeSubOutIds: simState.homeSubOutIds,
    awaySubOutIds: simState.awaySubOutIds,
    injuredPlayerIds: simState.injuredPlayerIds,
    yellowCardPlayerIds: simState.yellowCardPlayerIds,
    redCardPlayerIds: simState.redCardPlayerIds,
    homeStaminaEnd: simState.homeSide.staminaById,
    awayStaminaEnd: simState.awaySide.staminaById,
    playerRatings,
    reasons: simState.reasons,
  };
}
