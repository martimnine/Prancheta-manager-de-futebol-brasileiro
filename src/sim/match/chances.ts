import type {
  SimPlayer,
  SimTactics,
  SimTeamSectorRatings,
} from '../types';
import type { SeededRng } from '../rng';
import { getSimPositionGroup } from './ratings';
import { evaluateShotWeatherImpact } from './ballPhysics';
import { NEUTRAL_MATCH_ENVIRONMENT, type MatchEnvironment } from './environment';

export interface MinuteChanceEvaluation {
  attackingSide: 'home' | 'away';
  isDangerousAttack: boolean;
  isCounterAttack: boolean;
  isTurnover: boolean;
  hasShot: boolean;
  onTarget: boolean;
  weatherShotMultiplier: number;
  xG: number;
  goalProbability: number;
  isGoal: boolean;
  isCorner: boolean;
  isPenalty: boolean;
  foulSide: 'home' | 'away' | null;
  isYellowCard: boolean;
  isRedCard: boolean;
  shooter: SimPlayer | null;
  assister: SimPlayer | null;
  goalkeeper: SimPlayer | null;
}

export function clampNum(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function pickShooter(players: SimPlayer[], rng: SeededRng): SimPlayer | null {
  const outfield = players.filter((p) => p.position !== 'GK');
  const pool = outfield.length > 0 ? outfield : players;
  if (pool.length === 0) return null;

  return (
    rng.weightedPick(pool, (p) => {
      const grp = getSimPositionGroup(p.position);
      const grpWeight = grp === 'FWD' ? 4.2 : grp === 'MID' ? 2.1 : 0.45;
      const finSkill = ((p.attributes.sho ?? p.overall) + (p.attributes.movement ?? p.overall)) / 140;
      return grpWeight * finSkill;
    }) ?? pool[0]
  );
}

function pickAssister(
  players: SimPlayer[],
  shooterId: string,
  preferWide: boolean,
  rng: SeededRng
): SimPlayer | null {
  const candidates = players.filter((p) => p.id !== shooterId && p.position !== 'GK');
  if (candidates.length === 0) return null;

  return (
    rng.weightedPick(candidates, (p) => {
      const isWide = p.position === 'LB' || p.position === 'RB' || p.position === 'LW' || p.position === 'RW';
      const grp = getSimPositionGroup(p.position);
      const base = grp === 'MID' ? 3.2 : grp === 'FWD' ? 2.4 : 0.9;
      const skill = ((p.attributes.pas ?? p.overall) + (p.attributes.vis ?? p.overall)) / 150;
      return base * skill * (preferWide && isWide ? 1.5 : 1.0);
    }) ?? null
  );
}

function pickFouler(players: SimPlayer[], rng: SeededRng): SimPlayer | null {
  const outfield = players.filter((p) => p.position !== 'GK');
  const pool = outfield.length > 0 ? outfield : players;
  if (pool.length === 0) return null;

  return (
    rng.weightedPick(pool, (p) => {
      const grp = getSimPositionGroup(p.position);
      return grp === 'DEF' ? 3.0 : grp === 'MID' ? 2.3 : 0.9;
    }) ?? pool[0]
  );
}

/**
 * Evaluates a single minute (1..90) following IA_DO_GAME.md rules:
 * 1. Possession: mid_A^2 / (mid_A^2 + mid_B^2) adjusted by mentality & pressing
 * 2. Dangerous attack: base 0.22 adjusted by tempo, width & tactics
 * 3. Shot: attack vs defense -> xG 0.03..0.45
 * 4. Goal: clamp(xG * finisher / gk, 0.01, 0.75)
 * 5. Fouls, cards & penalties
 */
export function evaluateMatchMinute(params: {
  homeStr: SimTeamSectorRatings;
  awayStr: SimTeamSectorRatings;
  homeTactics: SimTactics;
  awayTactics: SimTactics;
  homeOnPitch: SimPlayer[];
  awayOnPitch: SimPlayer[];
  rng: SeededRng;
  environment?: MatchEnvironment;
}): MinuteChanceEvaluation {
  const { homeStr, awayStr, homeTactics, awayTactics, homeOnPitch, awayOnPitch, rng } = params;
  const environment = params.environment ?? NEUTRAL_MATCH_ENVIRONMENT;

  // 1. Possession calculation
  const homeMidAdj =
    homeStr.midfield *
    (homeTactics.mentality === 'ofensiva' ? 1.03 : homeTactics.mentality === 'defensiva' ? 0.96 : 1) *
    (homeTactics.pressing === 'alto' ? 1.03 : 1);
  const awayMidAdj =
    awayStr.midfield *
    (awayTactics.mentality === 'ofensiva' ? 1.03 : awayTactics.mentality === 'defensiva' ? 0.96 : 1) *
    (awayTactics.pressing === 'alto' ? 1.03 : 1);

  const hSq = homeMidAdj * homeMidAdj;
  const aSq = awayMidAdj * awayMidAdj;
  const homePossShare = clampNum(hSq / Math.max(1, hSq + aSq), 0.28, 0.72);
  let attackingSide: 'home' | 'away' = rng.chance(homePossShare) ? 'home' : 'away';

  // High tempo turnover / high press steal chance
  const atkTacticsBefore = attackingSide === 'home' ? homeTactics : awayTactics;
  const defTacticsBefore = attackingSide === 'home' ? awayTactics : homeTactics;
  const turnoverRisk =
    (atkTacticsBefore.tempo === 'rapido' ? 0.045 : atkTacticsBefore.tempo === 'lento' ? 0.012 : 0.025) +
    (defTacticsBefore.pressing === 'alto' ? 0.03 : 0);

  let isTurnover = false;
  let isCounterAttack = false;
  if (rng.chance(turnoverRisk)) {
    isTurnover = true;
    isCounterAttack = true;
    attackingSide = attackingSide === 'home' ? 'away' : 'home';
  }

  const atkStr = attackingSide === 'home' ? homeStr : awayStr;
  const defStr = attackingSide === 'home' ? awayStr : homeStr;
  const atkTactics = attackingSide === 'home' ? homeTactics : awayTactics;
  const defTactics = attackingSide === 'home' ? awayTactics : homeTactics;
  const atkPlayers = attackingSide === 'home' ? homeOnPitch : awayOnPitch;
  const defPlayers = attackingSide === 'home' ? awayOnPitch : homeOnPitch;

  // 2. Fouls & disciplinary check in this minute
  const homeFoulBase = homeTactics.pressing === 'alto' ? 0.145 : homeTactics.pressing === 'baixo' ? 0.095 : 0.12;
  const awayFoulBase = awayTactics.pressing === 'alto' ? 0.145 : awayTactics.pressing === 'baixo' ? 0.095 : 0.12;
  let foulSide: 'home' | 'away' | null = null;
  if (rng.chance(homeFoulBase + awayFoulBase)) {
    foulSide = rng.chance(homeFoulBase / (homeFoulBase + awayFoulBase)) ? 'home' : 'away';
  }
  const isYellowCard = foulSide !== null && rng.chance(0.145);
  const isRedCard = foulSide !== null && !isYellowCard && rng.chance(0.0055);

  // 3. Dangerous attack probability (base 0.22)
  const tempoMult = atkTactics.tempo === 'rapido' ? 1.12 : atkTactics.tempo === 'lento' ? 0.9 : 1.0;
  const mentalityMult = atkTactics.mentality === 'ofensiva' ? 1.1 : atkTactics.mentality === 'defensiva' ? 0.88 : 1.0;
  const widthMult = atkTactics.width === 'aberta' ? 1.04 : atkTactics.width === 'fechada' ? 0.98 : 1.0;
  const sectorDiffMult = clampNum(1 + (atkStr.attack - defStr.defense) * 0.007, 0.72, 1.32);
  const counterMult = isCounterAttack ? 1.25 : 1.0;

  const dangerousProb = clampNum(
    0.22 * tempoMult * mentalityMult * widthMult * sectorDiffMult * counterMult,
    0.09,
    0.42
  );

  const isDangerousAttack = rng.chance(dangerousProb);
  if (!isDangerousAttack) {
    return {
      attackingSide,
      isDangerousAttack: false,
      isCounterAttack,
      isTurnover,
      hasShot: false,
      onTarget: false,
      weatherShotMultiplier: 1,
      xG: 0,
      goalProbability: 0,
      isGoal: false,
      isCorner: false,
      isPenalty: false,
      foulSide,
      isYellowCard,
      isRedCard,
      shooter: foulSide ? pickFouler(foulSide === 'home' ? homeOnPitch : awayOnPitch, rng) : null,
      assister: null,
      goalkeeper: null,
    };
  }

  // Penalty check during dangerous attack
  const penaltyChance = defTactics.pressing === 'alto' ? 0.017 : 0.012;
  const isPenalty = rng.chance(penaltyChance);

  const shooter = pickShooter(atkPlayers, rng);
  const goalkeeper = defPlayers.find((p) => p.position === 'GK') ?? defPlayers[0] ?? null;

  // Does dangerous attack become a shot?
  const hasShot = isPenalty || rng.chance(0.88);
  const isCorner = !isPenalty && !hasShot ? rng.chance(0.55) : !isPenalty && rng.chance(atkTactics.width === 'aberta' ? 0.34 : 0.25);

  if (!hasShot || !shooter) {
    return {
      attackingSide,
      isDangerousAttack: true,
      isCounterAttack,
      isTurnover,
      hasShot: false,
      onTarget: false,
      weatherShotMultiplier: 1,
      xG: 0,
      goalProbability: 0,
      isGoal: false,
      isCorner,
      isPenalty: false,
      foulSide,
      isYellowCard,
      isRedCard,
      shooter: foulSide ? pickFouler(foulSide === 'home' ? homeOnPitch : awayOnPitch, rng) : null,
      assister: null,
      goalkeeper,
    };
  }

  const preferWide = atkTactics.width === 'aberta' || atkTactics.tacticalStyle === 'pelas_laterais';
  const assister = !isPenalty ? pickAssister(atkPlayers, shooter.id, preferWide, rng) : null;

  // 4. xG calculation in [0.03, 0.45] (penalties treated at upper quality)
  let xG = 0.08;
  let qualityRoll = 0.5;
  if (isPenalty) {
    xG = 0.45;
  } else {
    qualityRoll = rng.next();
    if (qualityRoll > 0.81) {
      xG = rng.float(0.19, 0.36);
    } else if (qualityRoll > 0.38) {
      xG = rng.float(0.08, 0.18);
    } else {
      xG = rng.float(0.03, 0.08);
    }

    // Tactical adjustments on shot xG
    if (defTactics.defensiveLine === 'alta' && (isCounterAttack || atkTactics.tacticalStyle === 'contra-ataque')) {
      xG *= 1.16; // Exposed behind high line
    } else if (defTactics.defensiveLine === 'baixa' && defTactics.mentality === 'defensiva') {
      xG *= 0.90; // Tight low block reduces clear looks
    }
    if (atkTactics.width === 'aberta' && assister) {
      const crossingEdge = ((assister.attributes.crossing ?? assister.attributes.pas) - 70) * 0.002;
      const headEdge = ((shooter.attributes.heading ?? shooter.attributes.phy) - 70) * 0.002;
      xG *= clampNum(1.04 + crossingEdge + headEdge, 0.94, 1.18);
    }
    if (defTactics.width === 'aberta') {
      xG *= 1.05; // Wide shape leaves central gaps
    }
    if (defTactics.mentality === 'ofensiva') {
      xG *= 1.08; // High mentality leaves defense exposed
    }

    // Attack vs defense gap slightly tweaks shot quality
    const sectorMod = clampNum(1 + (atkStr.attack - defStr.defense) * 0.008, 0.80, 1.24);
    xG = clampNum(xG * sectorMod, 0.03, 0.45);
  }

  // On-target & finishing vs goalkeeper check
  const shooterFinisher = Math.max(
    35,
    (shooter.attributes.sho * 0.65 + (shooter.attributes.dec ?? shooter.overall) * 0.35)
  );
  const gkRating = Math.max(
    35,
    goalkeeper ? (goalkeeper.position === 'GK' ? goalkeeper.attributes.gk : goalkeeper.overall * 0.65) : defStr.goalkeeper
  );

  // Goal check: xG * finisher / gk clamped to [0.01, 0.75]
  const skillRatio = shooterFinisher / Math.max(40, gkRating);
  const baseGoalProbability = isPenalty
    ? clampNum(0.75 * (0.9 + (skillRatio - 1) * 0.2), 0.55, 0.75)
    : clampNum(xG * skillRatio * (attackingSide === 'home' ? 1.14 : 0.84), 0.01, 0.75);
  const physics = isPenalty
    ? { multiplier: 1 }
    : evaluateShotWeatherImpact({
        distanceM: 33 - ((xG - 0.03) / 0.42) * 21,
        initialSpeedMps: 20 + (shooter.attributes.sho - 50) * 0.08 + (shooter.attributes.phy - 70) * 0.025,
        launchAngleDeg: clampNum(8 + (0.45 - xG) * 11 + (qualityRoll - 0.5) * 3, 7, 15),
        lateralAimDeg: (qualityRoll - 0.5) * clampNum(6 - (shooterFinisher - 50) * 0.05, 1.2, 6),
        attackDirection: attackingSide === 'home' ? 1 : -1,
        environment,
      });
  const weatherShotMultiplier = physics.multiplier;
  const rawGoalProb = clampNum(baseGoalProbability * weatherShotMultiplier, 0.01, 0.75);
  const isGoal = rng.chance(rawGoalProb);

  // On-target stat (every goal is on target, plus saved shots on target)
  const onTargetProb = clampNum(
    (0.36 + (shooterFinisher - 72) * 0.004 + (xG > 0.2 ? 0.12 : 0)) * Math.sqrt(weatherShotMultiplier),
    0.24,
    0.72
  );
  const onTarget = isGoal || (isPenalty ? rng.chance(0.82) : rng.chance(onTargetProb));

  return {
    attackingSide,
    isDangerousAttack: true,
    isCounterAttack,
    isTurnover,
    hasShot: true,
    onTarget,
    weatherShotMultiplier,
    xG: Number(xG.toFixed(3)),
    goalProbability: Number(rawGoalProb.toFixed(3)),
    isGoal,
    isCorner,
    isPenalty,
    foulSide,
    isYellowCard,
    isRedCard,
    shooter,
    assister,
    goalkeeper,
  };
}
