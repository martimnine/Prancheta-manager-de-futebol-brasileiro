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
import {
  computeTeamSectorRatings,
  createSeededRng,
  evaluateLiveCoachAdjustment,
  evaluateMatchMinute,
  runMatchSimulation,
  selectOpponentLineup,
  buildPreMatchOpponentTactics,
  wrapRng,
  type LiveMatchSideState,
  type SeededRng,
  type SimClub,
  type SimMatchEvent,
  type SimMatchFixture,
  type SimMatchResult,
  type SimPlayer,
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
  userClubId?: string
) {
  const sim = runMatchSimulation(
    fixture as unknown as SimMatchFixture,
    homeClub as unknown as SimClub,
    awayClub as unknown as SimClub,
    {
      rng: wrapRng(rng),
      userClubId,
    }
  );
  return mapSimResultToLegacy(sim);
}

export type HalftimeTalkTone = 'elogiar' | 'motivar' | 'cobrar';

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
}

function createSideForLiveMatch(
  club: Club & ClubExtended,
  opponent: Club & ClubExtended,
  isHome: boolean,
  isAi: boolean,
  rng: SeededRng
): LiveMatchSideState {
  const simClub = club as unknown as SimClub;
  const pMap = new Map(simClub.players.map((p) => [p.id, p]));
  let starterIds: string[] = [];
  let benchIds: string[] = [];

  if (isAi) {
    const plan = selectOpponentLineup(simClub, rng);
    starterIds = plan.value.startingIds;
    benchIds = plan.value.benchIds;
  } else {
    const used = new Set<string>();
    const available = simClub.players.filter((p) => p.injuredDays === 0 && p.suspensionMatches === 0);
    for (const id of simClub.startingIds) {
      const p = pMap.get(id);
      if (p && p.injuredDays === 0 && p.suspensionMatches === 0 && !used.has(id)) {
        starterIds.push(id);
        used.add(id);
      }
    }
    for (const p of available) {
      if (starterIds.length >= 11) break;
      if (!used.has(p.id)) {
        starterIds.push(p.id);
        used.add(p.id);
      }
    }
    benchIds = available
      .filter((p) => !used.has(p.id))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 9)
      .map((p) => p.id);
  }

  let tactics: SimTactics = {
    formation: club.formation,
    mentality: club.mentality,
    pressing: club.pressing,
    tacticalStyle: club.tacticalStyle,
    defensiveLine: club.defensiveLine,
    tempo: club.tempo,
    width: club.width ?? 'normal',
  };

  if (isAi) {
    tactics = buildPreMatchOpponentTactics(simClub, opponent as unknown as SimClub, isHome, rng).value;
  }

  const staminaById: Record<string, number> = {};
  simClub.players.forEach((p) => {
    staminaById[p.id] = p.stamina;
  });

  return {
    club: simClub,
    profile: club.coachProfile ?? 'equilibrado',
    tactics,
    onPitchIds: [...starterIds],
    benchIds,
    staminaById,
    yellowCardedIds: new Set<string>(),
    redCardedIds: new Set<string>(),
    subsUsed: 0,
    subStopsUsed: 0,
    maxSubs: 5,
    maxSubStops: 3,
  };
}

function stepLiveMinutes(
  snap: LiveHalftimeSnapshot,
  startMinute: number,
  endMinute: number,
  rng: SeededRng,
  aiDifficultyMult = 1
): void {
  const homeClub = snap.homeSide.club;
  const awayClub = snap.awaySide.club;
  const resolvedFixture = withMatchEnvironment(snap.fixture);
  snap.fixture = resolvedFixture;
  const environment = resolvedFixture.environment;
  const homePlayerMap = new Map(homeClub.players.map((p) => [p.id, p]));
  const awayPlayerMap = new Map(awayClub.players.map((p) => [p.id, p]));

  const drainStam = (side: LiveMatchSideState) => {
    const pressM = side.tactics.pressing === 'alto' ? 1.3 : side.tactics.pressing === 'baixo' ? 0.8 : 1.0;
    const tempM = side.tactics.tempo === 'rapido' ? 1.12 : side.tactics.tempo === 'lento' ? 0.88 : 1.0;
    side.onPitchIds.forEach((id, idx) => {
      if (side.redCardedIds.has(id)) return;
      const baseDrain = idx === 0 ? 0.08 : 0.3;
      const p = side.club.players.find((pl) => pl.id === id);
      const stamAttr = p?.attributes.staminaAttr ?? p?.attributes.phy ?? 72;
      const endMult = Math.max(0.76, Math.min(1.12, 1.18 - (stamAttr / 100) * 0.36));
      side.staminaById[id] = Math.max(18, (side.staminaById[id] ?? 85) - baseDrain * pressM * tempM * endMult);
    });
  };

  let homeStr = computeTeamSectorRatings(homeClub, {
    isHome: true,
    activePlayerIds: snap.homeSide.onPitchIds,
    staminaById: snap.homeSide.staminaById,
    tacticsOverride: snap.homeSide.tactics,
    redCardedIds: snap.homeSide.redCardedIds,
  });
  let awayStr = computeTeamSectorRatings(awayClub, {
    isHome: false,
    activePlayerIds: snap.awaySide.onPitchIds,
    staminaById: snap.awaySide.staminaById,
    tacticsOverride: snap.awaySide.tactics,
    redCardedIds: snap.awaySide.redCardedIds,
  });

  const homePartner = computeClubPitchPartnerships(snap.homeClub);
  const awayPartner = computeClubPitchPartnerships(snap.awayClub);
  const userIsHome = snap.homeClub.id === snap.userClubId;
  const oppInst = computeOpponentInstructionEffect(
    snap.opponentInstruction,
    userIsHome ? snap.awayClub : snap.homeClub
  );

  const applyAiScale = (str: ReturnType<typeof computeTeamSectorRatings>, isUser: boolean) => {
    const partner = isUser
      ? (userIsHome ? homePartner : awayPartner)
      : (userIsHome ? awayPartner : homePartner);
    let attack = str.attack + partner.attackBonus;
    let midfield = str.midfield + partner.midfieldBonus;
    let defense = str.defense + partner.defenseBonus;
    if (isUser) {
      defense += oppInst.userDefenseBonus;
    } else {
      attack = Math.max(30, attack - oppInst.opponentAttackPenalty);
    }
    if (isUser || aiDifficultyMult === 1) {
      return {
        ...str,
        attack: Math.round(attack),
        midfield: Math.round(midfield),
        defense: Math.round(defense),
      };
    }
    return {
      ...str,
      attack: Math.round(attack * aiDifficultyMult),
      midfield: Math.round(midfield * aiDifficultyMult),
      defense: Math.round(defense * aiDifficultyMult),
    };
  };
  homeStr = applyAiScale(homeStr, userIsHome);
  awayStr = applyAiScale(awayStr, !userIsHome);

  const applySideAdj = (
    side: LiveMatchSideState,
    isHome: boolean,
    minute: number,
    trigger: 'periodic' | 'goal' | 'red_card' | 'injury',
    injuredId?: string
  ) => {
    const isAi = side.club.id !== snap.userClubId;
    if (!isAi && trigger !== 'injury') return;
    const goalDiff = isHome ? snap.homeGoals - snap.awayGoals : snap.awayGoals - snap.homeGoals;
    const plan = evaluateLiveCoachAdjustment(side, minute, goalDiff, trigger, injuredId);
    if (isAi) {
      const prevMentality = side.tactics.mentality;
      const prevPressing = side.tactics.pressing;
      if (plan.value.nextTactics.mentality) side.tactics.mentality = plan.value.nextTactics.mentality;
      if (plan.value.nextTactics.pressing) side.tactics.pressing = plan.value.nextTactics.pressing;
      if (plan.value.nextTactics.defensiveLine) side.tactics.defensiveLine = plan.value.nextTactics.defensiveLine;
      if (plan.value.nextTactics.tempo) side.tactics.tempo = plan.value.nextTactics.tempo;

      const tacticsChanged =
        side.tactics.mentality !== prevMentality || side.tactics.pressing !== prevPressing;
      if (tacticsChanged) {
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
          plan.value.reasons[0] ??
          `${side.club.shortName} muda postura para ${mentLabel} com ${pressLabel}.`;
        snap.lastOpponentTacticalShift = {
          minute,
          clubId: side.club.id,
          clubShort: side.club.shortName,
          mentality: side.tactics.mentality,
          pressing: side.tactics.pressing,
          tempo: side.tactics.tempo,
          summary,
        };
        snap.reasons.push(summary);
        snap.events.push({
          minute,
          type: 'chance',
          clubId: side.club.id,
          playerName: `Tática Rival · ${mentLabel}`,
          text: `Ajuste tático no ${side.club.shortName}: ${mentLabel} · ${pressLabel} (${summary})`,
        });
      }
    }
    if (plan.value.substitutions.length > 0 && side.subStopsUsed < side.maxSubStops) {
      const pMap = isHome ? homePlayerMap : awayPlayerMap;
      side.subStopsUsed += 1;
      for (const sub of plan.value.substitutions) {
        if (side.subsUsed >= side.maxSubs) break;
        const outP = pMap.get(sub.outPlayerId);
        const inP = pMap.get(sub.inPlayerId);
        if (!outP || !inP) continue;
        side.onPitchIds[sub.slotIndex] = sub.inPlayerId;
        side.benchIds = side.benchIds.filter((id) => id !== sub.inPlayerId);
        side.subsUsed += 1;
        if (isHome) snap.homeSubInIds.push(inP.id);
        else snap.awaySubInIds.push(inP.id);
        snap.events.push({
          minute,
          type: 'sub',
          clubId: side.club.id,
          playerName: `${inP.name} (entra no lugar de ${outP.shortName})`,
          text: `Substituição no ${side.club.shortName}: entra ${inP.name} no lugar de ${outP.shortName} (${sub.reason}).`,
        });
      }
    }
  };

  for (let minute = startMinute; minute <= endMinute; minute++) {
    drainStam(snap.homeSide);
    drainStam(snap.awaySide);

    if (minute % 5 === 0) {
      if (minute >= 25) {
        applySideAdj(snap.homeSide, true, minute, 'periodic');
        applySideAdj(snap.awaySide, false, minute, 'periodic');
      }
      homeStr = applyAiScale(
        computeTeamSectorRatings(homeClub, {
          isHome: true,
          activePlayerIds: snap.homeSide.onPitchIds,
          staminaById: snap.homeSide.staminaById,
          tacticsOverride: snap.homeSide.tactics,
          redCardedIds: snap.homeSide.redCardedIds,
        }),
        homeClub.id === snap.userClubId
      );
      awayStr = applyAiScale(
        computeTeamSectorRatings(awayClub, {
          isHome: false,
          activePlayerIds: snap.awaySide.onPitchIds,
          staminaById: snap.awaySide.staminaById,
          tacticsOverride: snap.awaySide.tactics,
          redCardedIds: snap.awaySide.redCardedIds,
        }),
        awayClub.id === snap.userClubId
      );
    }

    const homeOnPitch = snap.homeSide.onPitchIds
      .filter((id) => !snap.homeSide.redCardedIds.has(id))
      .map((id) => homePlayerMap.get(id))
      .filter((p): p is SimPlayer => Boolean(p));
    const awayOnPitch = snap.awaySide.onPitchIds
      .filter((id) => !snap.awaySide.redCardedIds.has(id))
      .map((id) => awayPlayerMap.get(id))
      .filter((p): p is SimPlayer => Boolean(p));

    const outcome = evaluateMatchMinute({
      homeStr,
      awayStr,
      homeTactics: snap.homeSide.tactics,
      awayTactics: snap.awaySide.tactics,
      homeOnPitch,
      awayOnPitch,
      rng,
      environment,
    });

    if (outcome.attackingSide === 'home') snap.homePossMinutes++;
    else snap.awayPossMinutes++;

    // Track CM16 live momentum wave (-100..+100) and animated ball coordinates
    if (!snap.momentum) snap.momentum = [];
    const baseMom = outcome.attackingSide === 'home' ? 28 : -28;
    const shotBoost = outcome.hasShot
      ? (outcome.attackingSide === 'home' ? 1 : -1) * (outcome.isGoal ? 65 : outcome.onTarget ? 42 : 22)
      : 0;
    const cornerBoost = outcome.isCorner ? (outcome.attackingSide === 'home' ? 16 : -16) : 0;
    const prevMom = snap.momentum.length > 0 ? snap.momentum[snap.momentum.length - 1] : 0;
    const nextMom = Math.max(-100, Math.min(100, Math.round(prevMom * 0.4 + baseMom + shotBoost + cornerBoost)));
    snap.momentum.push(nextMom);

    const prevBallX = snap.ballX ?? 50;
    const prevBallY = snap.ballY ?? 50;
    const isHomeAtk = outcome.attackingSide === 'home';
    snap.ballOwnerClubId = isHomeAtk ? homeClub.id : awayClub.id;

    if (outcome.hasShot) {
      const originX = isHomeAtk
        ? Math.max(66, Math.min(86, prevBallX > 55 ? prevBallX : Math.round(68 + rng.next() * 14)))
        : Math.min(34, Math.max(14, prevBallX < 45 ? prevBallX : Math.round(18 + rng.next() * 14)));
      const originY = Math.max(22, Math.min(78, Math.round(prevBallY * 0.4 + 30 + (rng.next() - 0.5) * 28)));
      snap.ballOriginX = originX;
      snap.ballOriginY = originY;
      snap.ballX = isHomeAtk ? (outcome.isGoal ? 97 : 90) : (outcome.isGoal ? 3 : 10);
      snap.ballY = outcome.isGoal
        ? Math.round(46 + rng.next() * 8)
        : Math.round(32 + rng.next() * 36);
      snap.lastPlayType = outcome.isGoal ? 'goal' : outcome.onTarget ? 'save' : 'shot';
    } else if (outcome.isCorner) {
      const cornerY = rng.chance(0.5) ? 8 : 92;
      snap.ballOriginX = isHomeAtk ? 96 : 4;
      snap.ballOriginY = cornerY;
      snap.ballX = isHomeAtk ? 88 : 12;
      snap.ballY = Math.round(40 + rng.next() * 20);
      snap.lastPlayType = 'corner';
    } else {
      const zoneBias = isHomeAtk ? 56 : 44;
      snap.ballOriginX = prevBallX;
      snap.ballOriginY = prevBallY;
      snap.ballX = Math.max(12, Math.min(88, Math.round(zoneBias + (rng.next() - 0.5) * 42)));
      snap.ballY = Math.max(12, Math.min(88, Math.round(50 + (rng.next() - 0.5) * 64)));
      snap.lastPlayType = outcome.foulSide ? 'foul' : 'pass';
    }
    snap.currentMinute = minute;

    if (outcome.isCorner) {
      if (outcome.attackingSide === 'home') snap.homeCorners++;
      else snap.awayCorners++;
    }

    if (outcome.hasShot && outcome.shooter) {
      const isHomeAtk = outcome.attackingSide === 'home';
      const atkClub = isHomeAtk ? homeClub : awayClub;
      const defClub = isHomeAtk ? awayClub : homeClub;

      if (isHomeAtk) {
        snap.homeShots++;
        snap.homeXG += outcome.xG;
        if (outcome.onTarget) snap.homeShotsOnTarget++;
      } else {
        snap.awayShots++;
        snap.awayXG += outcome.xG;
        if (outcome.onTarget) snap.awayShotsOnTarget++;
      }

      if (outcome.isGoal) {
        if (isHomeAtk) {
          snap.homeGoals++;
          snap.homeGoalScorers.push(outcome.shooter.id);
          if (outcome.assister) snap.homeAssisters.push(outcome.assister.id);
        } else {
          snap.awayGoals++;
          snap.awayGoalScorers.push(outcome.shooter.id);
          if (outcome.assister) snap.awayAssisters.push(outcome.assister.id);
        }
        snap.events.push({
          minute,
          type: outcome.isPenalty ? 'penalty' : 'goal',
          clubId: atkClub.id,
          playerName: outcome.shooter.name,
          assistName: outcome.assister?.name,
          text: outcome.isPenalty
            ? `GOOOL DE PÊNALTI! ${outcome.shooter.name} converte para o ${atkClub.shortName}!`
            : `GOOOL! ${outcome.shooter.name} marca para o ${atkClub.shortName}${outcome.assister ? ` (assist. ${outcome.assister.shortName})` : ''}!`,
        });
        if (minute >= 30) {
          applySideAdj(snap.homeSide, true, minute, 'goal');
          applySideAdj(snap.awaySide, false, minute, 'goal');
        }
      } else if (outcome.onTarget && outcome.xG >= 0.16 && rng.chance(0.45)) {
        snap.events.push({
          minute,
          type: 'chance',
          clubId: atkClub.id,
          playerName: outcome.shooter.name,
          text: `Grande defesa! ${outcome.shooter.shortName} (${atkClub.shortName}) finaliza com perigo, mas o goleiro do ${defClub.shortName} salva.`,
        });
      }
    }

    if (outcome.foulSide) {
      const isHomeFoul = outcome.foulSide === 'home';
      if (isHomeFoul) snap.homeFouls++;
      else snap.awayFouls++;
      const offSide = isHomeFoul ? snap.homeSide : snap.awaySide;
      const offPool = isHomeFoul ? homeOnPitch : awayOnPitch;
      const offender =
        outcome.shooter && offPool.some((p) => p.id === outcome.shooter!.id)
          ? outcome.shooter
          : rng.pick(offPool.filter((p) => p.position !== 'GK'));
      if (offender) {
        if (outcome.isRedCard || (outcome.isYellowCard && offSide.yellowCardedIds.has(offender.id))) {
          offSide.redCardedIds.add(offender.id);
          snap.redCardPlayerIds.push(offender.id);
          snap.events.push({
            minute,
            type: 'red',
            clubId: offSide.club.id,
            playerName: offender.name,
            text: `EXPULSÃO! ${offender.name} (${offSide.club.shortName}) recebe cartão vermelho aos ${minute}'.`,
          });
          applySideAdj(offSide, isHomeFoul, minute, 'red_card');
        } else if (outcome.isYellowCard) {
          offSide.yellowCardedIds.add(offender.id);
          snap.yellowCardPlayerIds.push(offender.id);
          snap.events.push({
            minute,
            type: 'yellow',
            clubId: offSide.club.id,
            playerName: offender.name,
            text: `Cartão amarelo para ${offender.name} (${offSide.club.shortName}).`,
          });
        }
      }
    }

    if (snap.injuredDetails.length < 2 && rng.chance(0.0012)) {
      const injHome = rng.chance(0.5);
      const side = injHome ? snap.homeSide : snap.awaySide;
      const pool = (injHome ? homeOnPitch : awayOnPitch).filter(
        (p) => p.position !== 'GK' && !snap.injuredDetails.some((i) => i.playerId === p.id)
      );
      if (pool.length > 0) {
        const victim = rng.pick(pool);
        if (victim) {
          const days = rng.int(4, 15);
          const label = days > 10 ? 'Estiramento muscular' : 'Desconforto muscular leve';
          snap.injuredDetails.push({
            playerId: victim.id,
            severity: days > 10 ? 'media' : 'leve',
            days,
            label,
          });
          snap.events.push({
            minute,
            type: 'injury',
            clubId: side.club.id,
            playerName: victim.name,
            text: `${victim.name} (${side.club.shortName}) acusa ${label.toLowerCase()} aos ${minute}'.`,
          });
          applySideAdj(side, injHome, minute, 'injury', victim.id);
        }
      }
    }
  }
}

export function simulateFirstHalf(
  fixture: MatchFixture,
  homeClub: Club & ClubExtended,
  awayClub: Club & ClubExtended,
  userClubId: string,
  seed: number,
  aiDifficultyMult = 1
): LiveHalftimeSnapshot {
  const rng = createSeededRng(seed);
  const homeSide = createSideForLiveMatch(homeClub, awayClub, true, homeClub.id !== userClubId, rng);
  const awaySide = createSideForLiveMatch(awayClub, homeClub, false, awayClub.id !== userClubId, rng);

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
    reasons: [],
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

  stepLiveMinutes(snap, 1, 45, rng, aiDifficultyMult);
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
  const rng = createSeededRng(seed);
  const homeSide = createSideForLiveMatch(homeClub, awayClub, true, homeClub.id !== userClubId, rng);
  const awaySide = createSideForLiveMatch(awayClub, homeClub, false, awayClub.id !== userClubId, rng);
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
    reasons: [],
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
  const rng = createSeededRng(next.seed + cur * 131 + clampedTarget * 17);
  stepLiveMinutes(next, cur + 1, clampedTarget, rng, aiDifficultyMult);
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
export function applyLiveSubstitution(
  snapshot: LiveHalftimeSnapshot,
  outPlayerId: string,
  inPlayerId: string,
  isHalftime = false
): { snapshot: LiveHalftimeSnapshot; error?: string } {
  const next = cloneLiveSnapshot(snapshot);
  const isUserHome = next.homeClub.id === next.userClubId;
  const userSide = isUserHome ? next.homeSide : next.awaySide;
  const userClub = isUserHome ? next.homeClub : next.awayClub;

  if (userSide.subsUsed >= userSide.maxSubs) {
    return { snapshot, error: 'Limite de 5 substituições já atingido.' };
  }
  if (!isHalftime && userSide.subStopsUsed >= userSide.maxSubStops) {
    return { snapshot, error: 'Limite de 3 paradas para substituições já utilizado.' };
  }
  const slotIdx = userSide.onPitchIds.indexOf(outPlayerId);
  if (slotIdx === -1) {
    return { snapshot, error: 'Jogador selecionado não está em campo.' };
  }
  if (userSide.redCardedIds.has(outPlayerId)) {
    return { snapshot, error: 'Jogador expulso não pode ser substituído.' };
  }
  if (!userSide.benchIds.includes(inPlayerId)) {
    return { snapshot, error: 'Atleta selecionado não está disponível no banco.' };
  }
  const outP = userClub.players.find((p) => p.id === outPlayerId);
  const inP = userClub.players.find((p) => p.id === inPlayerId);
  if (!outP || !inP) {
    return { snapshot, error: 'Atleta não encontrado na súmula.' };
  }

  userSide.onPitchIds[slotIdx] = inPlayerId;
  userSide.benchIds = userSide.benchIds.filter((id) => id !== inPlayerId);
  userSide.subsUsed += 1;
  if (!isHalftime) {
    userSide.subStopsUsed += 1;
  }
  if (isUserHome) next.homeSubInIds.push(inP.id);
  else next.awaySubInIds.push(inP.id);

  const minute = isHalftime ? 46 : Math.max(1, next.currentMinute ?? 1);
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
  return { snapshot: next };
}

/** Applies halftime locker room recovery, team talk, subs, and tactics before resuming live 2nd half. */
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

  [next.homeSide, next.awaySide].forEach((side) => {
    side.onPitchIds.forEach((id) => {
      side.staminaById[id] = Math.min(100, (side.staminaById[id] ?? 75) + 4);
    });
  });

  if (halftimeChoices.talkTone) {
    const toneLabel =
      halftimeChoices.talkTone === 'elogiar'
        ? 'Elogiou o controle em campo (Foco e confiança no 2º tempo)'
        : halftimeChoices.talkTone === 'motivar'
          ? 'Motivou o vestiário para virar o ritmo (+energia)'
          : 'Cobrou intensidade e marcação firme';
    next.reasons.push(`Intervalo: ${toneLabel}.`);
    userSide.onPitchIds.forEach((id) => {
      const boost = halftimeChoices.talkTone === 'motivar' ? 5 : halftimeChoices.talkTone === 'elogiar' ? 3 : 2;
      userSide.staminaById[id] = Math.min(100, (userSide.staminaById[id] ?? 75) + boost);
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
  const snap: LiveHalftimeSnapshot = {
    ...snapshot,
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
  };

  const isUserHome = snap.homeClub.id === snap.userClubId;
  const userSide = isUserHome ? snap.homeSide : snap.awaySide;
  const userClub = isUserHome ? snap.homeClub : snap.awayClub;
  const userPMap = new Map(userClub.players.map((p) => [p.id, p]));

  // Halftime recovery (+4 stamina naturally in locker room)
  [snap.homeSide, snap.awaySide].forEach((side) => {
    side.onPitchIds.forEach((id) => {
      side.staminaById[id] = Math.min(100, (side.staminaById[id] ?? 75) + 4);
    });
  });

  // Apply user dressing room team talk
  if (halftimeChoices.talkTone) {
    const toneLabel =
      halftimeChoices.talkTone === 'elogiar'
        ? 'Elogiou o controle em campo (Foco e confiança no 2º tempo)'
        : halftimeChoices.talkTone === 'motivar'
          ? 'Motivou o vestiário para virar o ritmo (+energia)'
          : 'Cobrou intensidade e marcação firme';
    snap.reasons.push(`Intervalo: ${toneLabel}.`);
    userSide.onPitchIds.forEach((id) => {
      const boost = halftimeChoices.talkTone === 'motivar' ? 5 : halftimeChoices.talkTone === 'elogiar' ? 3 : 2;
      userSide.staminaById[id] = Math.min(100, (userSide.staminaById[id] ?? 75) + boost);
    });
    if (halftimeChoices.talkTone === 'cobrar') {
      userSide.tactics.pressing = 'alto';
    }
  }

  // Apply user tactical tweak
  if (halftimeChoices.tacticsPatch) {
    userSide.tactics = { ...userSide.tactics, ...halftimeChoices.tacticsPatch };
  }

  // Apply halftime substitutions (halftime stop does not consume one of the 3 in-play stops)
  const subs = halftimeChoices.substitutions ?? [];
  for (const sub of subs) {
    if (userSide.subsUsed >= userSide.maxSubs) break;
    const slotIdx = userSide.onPitchIds.indexOf(sub.outPlayerId);
    const outP = userPMap.get(sub.outPlayerId);
    const inP = userPMap.get(sub.inPlayerId);
    if (slotIdx === -1 || !outP || !inP) continue;
    userSide.onPitchIds[slotIdx] = sub.inPlayerId;
    userSide.benchIds = userSide.benchIds.filter((id) => id !== sub.inPlayerId);
    userSide.subsUsed += 1;
    if (isUserHome) snap.homeSubInIds.push(inP.id);
    else snap.awaySubInIds.push(inP.id);
    snap.events.push({
      minute: 46,
      type: 'sub',
      clubId: userClub.id,
      playerName: `${inP.name} (entra no intervalo no lugar de ${outP.shortName})`,
      text: `Mudança no intervalo (${userClub.shortName}): ${inP.name} entra na vaga de ${outP.shortName}.`,
    });
  }

  const rng = createSeededRng(snap.seed + 4545);
  stepLiveMinutes(snap, 46, 90, rng, aiDifficultyMult);

  const totalPoss = Math.max(1, snap.homePossMinutes + snap.awayPossMinutes);
  const homePossession = Math.max(30, Math.min(70, Math.round((snap.homePossMinutes / totalPoss) * 100)));
  const awayPossession = 100 - homePossession;

  const playerRatings: Record<string, number> = {};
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

  const scoreIds = (ids: string[], map: Map<string, PlayerLike>, gf: number, ga: number) => {
    const won = gf > ga;
    const lost = gf < ga;
    ids.forEach((id) => {
      const p = map.get(id);
      if (!p) return;
      const g = goalMap.get(id) ?? 0;
      const a = assistMap.get(id) ?? 0;
      const raw = 6.4 + (p.overall - 70) * 0.02 + g * 0.95 + a * 0.55 + (won ? 0.4 : lost ? -0.3 : 0);
      playerRatings[id] = Number(Math.max(4.2, Math.min(9.9, raw)).toFixed(1));
    });
  };
  type PlayerLike = { overall: number };
  const allHome = Array.from(new Set([...snap.initialHomeStarters, ...snap.homeSubInIds]));
  const allAway = Array.from(new Set([...snap.initialAwayStarters, ...snap.awaySubInIds]));
  scoreIds(allHome, homePMap, snap.homeGoals, snap.awayGoals);
  scoreIds(allAway, awayPMap, snap.awayGoals, snap.homeGoals);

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

  return {
    fixture: {
      ...snap.fixture,
      played: true,
      homeGoals: snap.homeGoals,
      awayGoals: snap.awayGoals,
      events: snap.events,
      stats,
    },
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
