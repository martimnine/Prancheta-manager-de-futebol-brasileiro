import type {
  InjurySeverity,
  SimClub,
  SimMatchEvent,
  SimMatchFixture,
  SimMatchResult,
  SimMatchStats,
  SimPlayer,
  SimTactics,
} from '../types';
import { createSeededRng, type SeededRng, wrapRng } from '../rng';
import { evaluateMatchMinute, clampNum } from './chances';
import { resolveMatchEnvironment } from './environment';
import {
  buildMatchTacticalSummary,
  formatGoalEvent,
  formatSavedChanceEvent,
  formatSubstitutionEvent,
} from './events';
import { computeTeamSectorRatings, isPlayerAvailableForMatch } from './ratings';
import { inferCoachProfile, selectOpponentLineup } from '../coach/lineup';
import { buildPreMatchOpponentTactics } from '../coach/tactics';
import { evaluateLiveCoachAdjustment, type LiveMatchSideState } from '../coach/substitutions';

export interface SimulateMatchOptions {
  rng?: SeededRng | (() => number);
  seed?: number;
  userClubId?: string;
  manageUserSubsByAi?: boolean;
}

function normalizeRng(rng?: SeededRng | (() => number), seed = 2026): SeededRng {
  if (!rng) return createSeededRng(seed);
  if (typeof rng === 'function') return wrapRng(rng);
  return rng;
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

function buildSideState(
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

function drainMinuteStamina(side: LiveMatchSideState): void {
  const pressingMult =
    side.tactics.pressing === 'alto' ? 1.32 : side.tactics.pressing === 'baixo' ? 0.78 : 1.0;
  const tempoMult =
    side.tactics.tempo === 'rapido' ? 1.12 : side.tactics.tempo === 'lento' ? 0.88 : 1.0;

  side.onPitchIds.forEach((id, idx) => {
    if (side.redCardedIds.has(id)) return;
    const isGk = idx === 0;
    const baseDrain = isGk ? 0.08 : 0.31;
    const p = side.club.players.find((pl) => pl.id === id);
    const staminaAttr = p?.attributes.staminaAttr ?? p?.attributes.phy ?? 72;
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
  const rng = normalizeRng(
    options?.rng,
    options?.seed ?? fixture.round * 1000 + fixture.day * 37
  );

  const homeAi = homeClub.id !== options?.userClubId;
  const awayAi = awayClub.id !== options?.userClubId;

  const homeInit = buildSideState(homeClub, awayClub, true, homeAi, rng);
  const awayInit = buildSideState(awayClub, homeClub, false, awayAi, rng);
  const homeSide = homeInit.side;
  const awaySide = awayInit.side;

  const homePlayerMap = new Map(homeClub.players.map((p) => [p.id, p]));
  const awayPlayerMap = new Map(awayClub.players.map((p) => [p.id, p]));

  const initialHomeStarters = [...homeSide.onPitchIds];
  const initialAwayStarters = [...awaySide.onPitchIds];

  const events: SimMatchEvent[] = [];
  const reasons: string[] = [...homeInit.setupReasons, ...awayInit.setupReasons];

  const homeGoalScorers: string[] = [];
  const homeAssisters: string[] = [];
  const awayGoalScorers: string[] = [];
  const awayAssisters: string[] = [];
  const homeSubInIds: string[] = [];
  const awaySubInIds: string[] = [];
  const homeSubOutIds: string[] = [];
  const awaySubOutIds: string[] = [];
  const injuredList: SimMatchResult['injuredPlayerIds'] = [];
  const yellowCardPlayerIds: string[] = [];
  const redCardPlayerIds: string[] = [];

  let homeGoals = 0;
  let awayGoals = 0;
  let homeShots = 0;
  let awayShots = 0;
  let homeShotsOnTarget = 0;
  let awayShotsOnTarget = 0;
  let homeCorners = 0;
  let awayCorners = 0;
  let homeFouls = 0;
  let awayFouls = 0;
  let homeXG = 0;
  let awayXG = 0;
  let homePossMinutes = 0;
  let awayPossMinutes = 0;

  let homeStr = computeTeamSectorRatings(homeClub, {
    isHome: true,
    activePlayerIds: homeSide.onPitchIds,
    staminaById: homeSide.staminaById,
    tacticsOverride: homeSide.tactics,
    redCardedIds: homeSide.redCardedIds,
  });
  let awayStr = computeTeamSectorRatings(awayClub, {
    isHome: false,
    activePlayerIds: awaySide.onPitchIds,
    staminaById: awaySide.staminaById,
    tacticsOverride: awaySide.tactics,
    redCardedIds: awaySide.redCardedIds,
  });

  const applySideAdjustment = (
    side: LiveMatchSideState,
    isHome: boolean,
    minute: number,
    trigger: 'periodic' | 'goal' | 'red_card' | 'injury',
    injuredId?: string
  ) => {
    const canSubForUser = !isHome ? awayAi : homeAi || Boolean(options?.manageUserSubsByAi);
    if (!canSubForUser && trigger !== 'injury') return;

    const goalDiff = isHome ? homeGoals - awayGoals : awayGoals - homeGoals;
    const plan = evaluateLiveCoachAdjustment(side, minute, goalDiff, trigger, injuredId);
    const { nextTactics, substitutions, reasons: planReasons } = plan.value;

    if (canSubForUser) {
      if (nextTactics.mentality) side.tactics.mentality = nextTactics.mentality;
      if (nextTactics.pressing) side.tactics.pressing = nextTactics.pressing;
      if (nextTactics.defensiveLine) side.tactics.defensiveLine = nextTactics.defensiveLine;
      if (nextTactics.tempo) side.tactics.tempo = nextTactics.tempo;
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
          homeSubInIds.push(inP.id);
          homeSubOutIds.push(outP.id);
        } else {
          awaySubInIds.push(inP.id);
          awaySubOutIds.push(outP.id);
        }
        events.push(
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
      if (reasons.length < 14 && !reasons.includes(r)) {
        reasons.push(r);
      }
    });
  };

  for (let minute = 1; minute <= 90; minute++) {
    drainMinuteStamina(homeSide);
    drainMinuteStamina(awaySide);

    // Re-evaluate sectors and AI coaches every 5 minutes (15, 20, ..., 85)
    if (minute % 5 === 0) {
      if (minute >= 25) {
        applySideAdjustment(homeSide, true, minute, 'periodic');
        applySideAdjustment(awaySide, false, minute, 'periodic');
      }
      homeStr = computeTeamSectorRatings(homeClub, {
        isHome: true,
        activePlayerIds: homeSide.onPitchIds,
        staminaById: homeSide.staminaById,
        tacticsOverride: homeSide.tactics,
        redCardedIds: homeSide.redCardedIds,
      });
      awayStr = computeTeamSectorRatings(awayClub, {
        isHome: false,
        activePlayerIds: awaySide.onPitchIds,
        staminaById: awaySide.staminaById,
        tacticsOverride: awaySide.tactics,
        redCardedIds: awaySide.redCardedIds,
      });
    }

    const homeOnPitch = homeSide.onPitchIds
      .filter((id) => !homeSide.redCardedIds.has(id))
      .map((id) => homePlayerMap.get(id))
      .filter((p): p is SimPlayer => Boolean(p));
    const awayOnPitch = awaySide.onPitchIds
      .filter((id) => !awaySide.redCardedIds.has(id))
      .map((id) => awayPlayerMap.get(id))
      .filter((p): p is SimPlayer => Boolean(p));

    const outcome = evaluateMatchMinute({
      homeStr,
      awayStr,
      homeTactics: homeSide.tactics,
      awayTactics: awaySide.tactics,
      homeOnPitch,
      awayOnPitch,
      rng,
      environment,
    });

    if (outcome.attackingSide === 'home') homePossMinutes++;
    else awayPossMinutes++;

    if (outcome.isCorner) {
      if (outcome.attackingSide === 'home') homeCorners++;
      else awayCorners++;
    }

    // Handle shots & goals
    if (outcome.hasShot && outcome.shooter) {
      const isHomeAtk = outcome.attackingSide === 'home';
      const atkClub = isHomeAtk ? homeClub : awayClub;
      const defClub = isHomeAtk ? awayClub : homeClub;

      if (isHomeAtk) {
        homeShots++;
        homeXG += outcome.xG;
        if (outcome.onTarget) homeShotsOnTarget++;
      } else {
        awayShots++;
        awayXG += outcome.xG;
        if (outcome.onTarget) awayShotsOnTarget++;
      }

      if (outcome.isGoal) {
        if (isHomeAtk) {
          homeGoals++;
          homeGoalScorers.push(outcome.shooter.id);
          if (outcome.assister) homeAssisters.push(outcome.assister.id);
        } else {
          awayGoals++;
          awayGoalScorers.push(outcome.shooter.id);
          if (outcome.assister) awayAssisters.push(outcome.assister.id);
        }

        events.push(
          formatGoalEvent({
            minute,
            club: atkClub,
            scorer: outcome.shooter,
            assister: outcome.assister,
            isPenalty: outcome.isPenalty,
            isCounterAttack: outcome.isCounterAttack,
          })
        );

        // Immediately react after goal
        if (minute >= 30) {
          applySideAdjustment(homeSide, true, minute, 'goal');
          applySideAdjustment(awaySide, false, minute, 'goal');
        }
      } else if (outcome.onTarget && outcome.xG >= 0.16 && rng.chance(0.45)) {
        events.push(
          formatSavedChanceEvent({
            minute,
            atkClub,
            defClub,
            shooter: outcome.shooter,
          })
        );
      }
    }

    // Handle fouls, yellow & red cards
    if (outcome.foulSide) {
      const isHomeFoul = outcome.foulSide === 'home';
      if (isHomeFoul) homeFouls++;
      else awayFouls++;

      const offendingSide = isHomeFoul ? homeSide : awaySide;
      const offendingPool = isHomeFoul ? homeOnPitch : awayOnPitch;
      const offender = outcome.shooter && offendingPool.some((p) => p.id === outcome.shooter!.id)
        ? outcome.shooter
        : rng.pick(offendingPool.filter((p) => p.position !== 'GK'));

      if (offender) {
        if (outcome.isRedCard) {
          offendingSide.redCardedIds.add(offender.id);
          redCardPlayerIds.push(offender.id);
          events.push({
            minute,
            type: 'red',
            clubId: offendingSide.club.id,
            playerName: offender.name,
            text: `CARTÃO VERMELHO! ${offender.name} (${offendingSide.club.shortName}) é expulso aos ${minute}'.`,
          });
          applySideAdjustment(offendingSide, isHomeFoul, minute, 'red_card');
        } else if (outcome.isYellowCard) {
          if (offendingSide.yellowCardedIds.has(offender.id)) {
            // Second yellow => Red card
            offendingSide.redCardedIds.add(offender.id);
            yellowCardPlayerIds.push(offender.id);
            redCardPlayerIds.push(offender.id);
            events.push({
              minute,
              type: 'red',
              clubId: offendingSide.club.id,
              playerName: offender.name,
              text: `SEGUNDO AMARELO E EXPULSÃO! ${offender.name} (${offendingSide.club.shortName}) deixa o gramado.`,
            });
            applySideAdjustment(offendingSide, isHomeFoul, minute, 'red_card');
          } else {
            offendingSide.yellowCardedIds.add(offender.id);
            yellowCardPlayerIds.push(offender.id);
            events.push({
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

    // Small in-match injury probability (rises when fatigued < 58%)
    if (injuredList.length < 2 && rng.chance(0.0014)) {
      const injHome = rng.chance(0.5);
      const side = injHome ? homeSide : awaySide;
      const pool = (injHome ? homeOnPitch : awayOnPitch).filter(
        (p) => p.position !== 'GK' && !injuredList.some((i) => i.playerId === p.id)
      );
      if (pool.length > 0) {
        const victim =
          rng.weightedPick(pool, (p) => {
            const stam = side.staminaById[p.id] ?? p.stamina;
            return stam < 60 ? 2.4 : 1.0;
          }) ?? pool[0];
        const info = rollMatchInjurySeverity(rng);
        injuredList.push({
          playerId: victim.id,
          severity: info.severity,
          days: info.days,
          label: info.label,
        });
        events.push({
          minute,
          type: 'injury',
          clubId: side.club.id,
          playerName: victim.name,
          text: `${victim.name} (${side.club.shortName}) acusa lesão (${info.label}) e preocupa o departamento médico.`,
        });
        applySideAdjustment(side, injHome, minute, 'injury', victim.id);
      }
    }
  }

  // Final possession normalized to sum cleanly to 100
  const totalPoss = Math.max(1, homePossMinutes + awayPossMinutes);
  const homePossession = clampNum(Math.round((homePossMinutes / totalPoss) * 100), 30, 70);
  const awayPossession = 100 - homePossession;

  // Compute match player ratings & Man of the Match
  const playerRatings: Record<string, number> = {};
  const goalCounts = new Map<string, number>();
  [...homeGoalScorers, ...awayGoalScorers].forEach((id) =>
    goalCounts.set(id, (goalCounts.get(id) ?? 0) + 1)
  );
  const assistCounts = new Map<string, number>();
  [...homeAssisters, ...awayAssisters].forEach((id) =>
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
      const redPenalty = redCardPlayerIds.includes(id) ? -1.4 : 0;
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

  const allHomePlayed = Array.from(new Set([...initialHomeStarters, ...homeSubInIds]));
  const allAwayPlayed = Array.from(new Set([...initialAwayStarters, ...awaySubInIds]));

  scoreParticipants(allHomePlayed, homePlayerMap, homeGoals, awayGoals);
  scoreParticipants(allAwayPlayed, awayPlayerMap, awayGoals, homeGoals);

  let motmId = allHomePlayed[0] ?? allAwayPlayed[0];
  let bestRating = -1;
  Object.entries(playerRatings).forEach(([id, rating]) => {
    if (rating > bestRating) {
      bestRating = rating;
      motmId = id;
    }
  });
  const motmPlayer = homePlayerMap.get(motmId) ?? awayPlayerMap.get(motmId);

  const finalHomeShots = Math.max(homeShots, homeGoals);
  const finalAwayShots = Math.max(awayShots, awayGoals);
  const finalHomeOnTarget = Math.max(homeShotsOnTarget, homeGoals);
  const finalAwayOnTarget = Math.max(awayShotsOnTarget, awayGoals);

  const summary = buildMatchTacticalSummary({
    homeClub,
    awayClub,
    homeGoals,
    awayGoals,
    homePossession,
    awayPossession,
    homeXG,
    awayXG,
    homeCohesion: homeStr.cohesion,
    awayCohesion: awayStr.cohesion,
    homeShotsOnTarget: finalHomeOnTarget,
    awayShotsOnTarget: finalAwayOnTarget,
  });

  if (reasons.length === 0) {
    reasons.push(summary);
  }

  events.sort((a, b) => a.minute - b.minute);

  const stats: SimMatchStats = {
    homePossession,
    awayPossession,
    homeShots: finalHomeShots,
    awayShots: finalAwayShots,
    homeShotsOnTarget: finalHomeOnTarget,
    awayShotsOnTarget: finalAwayOnTarget,
    homeCorners,
    awayCorners,
    homeFouls,
    awayFouls,
    homeXG: Number(homeXG.toFixed(2)),
    awayXG: Number(awayXG.toFixed(2)),
    homeSubstitutions: homeSubInIds.length,
    awaySubstitutions: awaySubInIds.length,
    manOfTheMatch: motmPlayer ? `${motmPlayer.name} (${motmPlayer.position})` : 'Destaque Coletivo',
    tacticalSummary: summary,
    reasons,
  };

  return {
    fixture: {
      ...fixture,
      environment,
      played: true,
      homeGoals,
      awayGoals,
      events,
      stats,
    },
    homeGoalScorers,
    homeAssisters,
    awayGoalScorers,
    awayAssisters,
    homeStarterIds: initialHomeStarters,
    awayStarterIds: initialAwayStarters,
    homeSubInIds,
    awaySubInIds,
    homeSubOutIds,
    awaySubOutIds,
    injuredPlayerIds: injuredList,
    yellowCardPlayerIds,
    redCardPlayerIds,
    homeStaminaEnd: homeSide.staminaById,
    awayStaminaEnd: awaySide.staminaById,
    playerRatings,
    reasons,
  };
}
