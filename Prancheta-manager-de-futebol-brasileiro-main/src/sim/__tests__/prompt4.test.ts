import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlayerEffective,
  computeTeamSectorRatings,
  createSeededRng,
  evaluateMatchMinute,
  evaluateShotWeatherImpact,
  resolveMatchEnvironment,
  resolveMatchImportance,
  runMatchSimulation,
  type SimMatchFixture,
} from '../index';
import { buildCalibrationClub, evaluateCalibrationAnomalies } from './calibrate';
import {
  advanceLiveMatchMinutes,
  applyLiveSubstitution,
  createLiveMatchState,
  finalizeLiveMatch,
  validateLiveSubstitution,
} from '../../game/matchEngine';
import { computeClubPitchPartnerships } from '../../game/pranchetaProEngine';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../../data/seed/clubs';
import { createNewGameState } from '../../game/worldGenerator';
import type { Club, ClubExtended, MatchFixture } from '../../game/types';

test('Prompt 4 tactical & contextual variables produce measurable rating and minute impacts', () => {
  const home = buildCalibrationClub(1, 80, 'equilibrado', 9101);
  const away = buildCalibrationClub(2, 78, 'equilibrado', 9102);

  // 1. Mentality trade-offs (ofensiva vs defensiva)
  const offRatings = computeTeamSectorRatings(home, {
    isHome: true,
    tacticsOverride: { mentality: 'ofensiva' },
  });
  const defRatings = computeTeamSectorRatings(home, {
    isHome: true,
    tacticsOverride: { mentality: 'defensiva' },
  });
  assert.ok(offRatings.attack > defRatings.attack, 'Ofensiva must raise attack');
  assert.ok(defRatings.defense > offRatings.defense, 'Defensiva must raise defense');

  // 2. Pressing & Defensive Line & Tempo & Width
  const highPress = computeTeamSectorRatings(home, {
    tacticsOverride: { pressing: 'alto', defensiveLine: 'alta', tempo: 'lento', width: 'fechada' },
  });
  const lowPress = computeTeamSectorRatings(home, {
    tacticsOverride: { pressing: 'baixo', defensiveLine: 'baixa', tempo: 'rapido', width: 'aberta' },
  });
  assert.ok(highPress.midfield > lowPress.midfield, 'High press + high line + slow tempo + narrow width must boost midfield');

  // 3. Stamina / fatigue & Morale & Cohesion
  const star = home.players[10];
  const freshEff = computePlayerEffective({ ...star, stamina: 95, morale: 90 }, star.position);
  const tiredEff = computePlayerEffective({ ...star, stamina: 38, morale: 30 }, star.position);
  assert.ok(freshEff.effective > tiredEff.effective, 'Fresh/high-morale player must have higher effective rating');

  const highCohesion = computeTeamSectorRatings({ ...home, cohesion: 95 });
  const lowCohesion = computeTeamSectorRatings({ ...home, cohesion: 42 });
  assert.ok(highCohesion.attack > lowCohesion.attack, 'Higher cohesion must boost team ratings');

  // 4. Home advantage & Match importance
  const homeRat = computeTeamSectorRatings(home, { isHome: true, matchImportance: 'classico' });
  const awayRat = computeTeamSectorRatings(home, { isHome: false, matchImportance: 'normal' });
  assert.ok(homeRat.attack > awayRat.attack && homeRat.midfield > awayRat.midfield);
  assert.equal(resolveMatchImportance({ isDerby: true }), 'classico');
  assert.equal(resolveMatchImportance({ stageLabel: 'Semifinal' }), 'mata_mata');
  assert.equal(resolveMatchImportance({ competitionId: 'amistoso' }), 'amistoso');

  // 5. Red card numerical penalty
  const fullStrength = computeTeamSectorRatings(home, { isHome: true });
  const downOne = computeTeamSectorRatings(home, {
    isHome: true,
    redCardedIds: new Set([home.startingIds[9]]),
  });
  assert.ok(downOne.defense < fullStrength.defense && downOne.midfield < fullStrength.midfield);

  // 6. Weather effect (heavy rain / storm alters shot & ball physics)
  const dryFix = {
    id: 'env-dry',
    round: 2,
    day: 10,
    homeClubId: home.id,
    awayClubId: away.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };
  const resolvedEnv = resolveMatchEnvironment(dryFix);
  assert.ok(resolvedEnv.weatherLabel && resolvedEnv.pitchLabel);
  const clearWeather = evaluateShotWeatherImpact({
    distanceM: 18,
    initialSpeedMps: 26,
    launchAngleDeg: 14,
    lateralAimDeg: 2,
    attackDirection: 1,
    environment: {
      id: 'clear',
      weatherLabel: 'Céu limpo',
      pitchLabel: 'Bom',
      temperatureC: 23,
      windSpeedKph: 6,
      windDirectionDeg: 0,
      precipitationMmPerHour: 0,
      surfaceWetness: 0.12,
      rollingResistance: 0.16,
    },
  });
  const stormWeather = evaluateShotWeatherImpact({
    distanceM: 18,
    initialSpeedMps: 26,
    launchAngleDeg: 14,
    lateralAimDeg: 2,
    attackDirection: 1,
    environment: {
      id: 'moderate_rain',
      weatherLabel: 'Chuva moderada',
      pitchLabel: 'Encharcado',
      temperatureC: 17,
      windSpeedKph: 34,
      windDirectionDeg: 90,
      precipitationMmPerHour: 4.5,
      surfaceWetness: 0.96,
      rollingResistance: 0.24,
    },
  });
  assert.notEqual(clearWeather.multiplier, stormWeather.multiplier);

  // 7. Minute evaluator reacts to tempo & pressing over repeated samples
  let fastCount = 0;
  let slowCount = 0;
  const rng = createSeededRng(777);
  for (let i = 0; i < 400; i++) {
    const rFast = evaluateMatchMinute({
      homeStr: offRatings,
      awayStr: defRatings,
      homeTactics: {
        formation: '4-3-3',
        mentality: 'ofensiva',
        pressing: 'alto',
        tacticalStyle: 'pressao_alta',
        defensiveLine: 'alta',
        tempo: 'rapido',
        width: 'aberta',
      },
      awayTactics: {
        formation: '4-4-2',
        mentality: 'defensiva',
        pressing: 'baixo',
        tacticalStyle: 'bloco_baixo',
        defensiveLine: 'baixa',
        tempo: 'lento',
        width: 'fechada',
      },
      homeOnPitch: home.players.slice(0, 11),
      awayOnPitch: away.players.slice(0, 11),
      rng: rng.fork(`fast-${i}`),
      minute: 80,
      matchImportance: 'classico',
    });
    if (rFast.isDangerousAttack) fastCount++;

    const rSlow = evaluateMatchMinute({
      homeStr: defRatings,
      awayStr: offRatings,
      homeTactics: {
        formation: '5-4-1',
        mentality: 'defensiva',
        pressing: 'baixo',
        tacticalStyle: 'bloco_baixo',
        defensiveLine: 'baixa',
        tempo: 'lento',
        width: 'fechada',
      },
      awayTactics: {
        formation: '4-3-3',
        mentality: 'equilibrada',
        pressing: 'medio',
        tacticalStyle: 'equilibrado',
        defensiveLine: 'media',
        tempo: 'medio',
        width: 'normal',
      },
      homeOnPitch: home.players.slice(0, 11),
      awayOnPitch: away.players.slice(0, 11),
      rng: rng.fork(`slow-${i}`),
      minute: 10,
      matchImportance: 'amistoso',
    });
    if (rSlow.isDangerousAttack) slowCount++;
  }
  assert.ok(fastCount > slowCount, `Expected fast/urgent attacks (${fastCount}) > slow/friendly (${slowCount})`);
});

test('4-mode engine parity: un-intervened live simulation matches runMatchSimulation with same seed', () => {
  const home = buildCalibrationClub(11, 80, 'equilibrado', 1201);
  const away = buildCalibrationClub(12, 77, 'equilibrado', 1202);
  const baseFix: MatchFixture = {
    id: 'parity-fix-1',
    round: 1,
    day: 8,
    homeClubId: home.id,
    awayClubId: away.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };
  const seed = 424242;

  const homeP = computeClubPitchPartnerships(home as unknown as Club);
  const awayP = computeClubPitchPartnerships(away as unknown as Club);
  const direct = runMatchSimulation(baseFix as unknown as SimMatchFixture, home, away, {
    seed,
    userClubId: home.id,
    sectorAdjustments: {
      home: {
        attackBonus: homeP.attackBonus,
        midfieldBonus: homeP.midfieldBonus,
        defenseBonus: homeP.defenseBonus,
        cohesionBonus: homeP.cohesionBonus,
        multiplier: 1,
      },
      away: {
        attackBonus: awayP.attackBonus,
        midfieldBonus: awayP.midfieldBonus,
        defenseBonus: awayP.defenseBonus,
        cohesionBonus: awayP.cohesionBonus,
        multiplier: 1,
      },
    },
  });

  const liveStart = createLiveMatchState(
    baseFix,
    home as unknown as Club & ClubExtended,
    away as unknown as Club & ClubExtended,
    home.id,
    seed
  );
  const liveAt90 = advanceLiveMatchMinutes(liveStart, 90, 1);
  const finalized = finalizeLiveMatch(liveAt90, 1);

  assert.equal(finalized.fixture.homeGoals, direct.fixture.homeGoals);
  assert.equal(finalized.fixture.awayGoals, direct.fixture.awayGoals);
  assert.equal(finalized.fixture.stats?.homeXG, direct.fixture.stats?.homeXG);
  assert.equal(finalized.fixture.stats?.awayXG, direct.fixture.stats?.awayXG);
  assert.equal(finalized.fixture.stats?.homePossession, direct.fixture.stats?.homePossession);
  assert.ok((direct.fixture.stats?.tacticalSummary ?? '').length > 10);
  assert.ok((direct.fixture.stats?.reasons ?? []).length > 0);
});

test('live match substitution validation enforces GK protection, injured/suspended rejection, out-of-position warning, and 5 subs / 3 stops limit', () => {
  const state = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Tite Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
  });
  const home = state.clubs.find((c) => c.id === state.userClubId)!;
  const away = state.clubs.find((c) => c.id !== state.userClubId)!;

  // Inject one injured player on bench to verify validation rejects it
  const benchOutfieldId = home.players.find((p) => !home.startingIds.includes(p.id) && p.position !== 'GK')!.id;
  const benchGk = home.players.find((p) => !home.startingIds.includes(p.id) && p.position === 'GK');
  const moddedHome: Club & ClubExtended = {
    ...home,
    players: home.players.map((p) =>
      p.id === benchOutfieldId ? { ...p, injuredDays: 5, status: 'injured' } : p
    ),
  };

  const fix: MatchFixture = {
    id: 'sub-val-fix',
    round: 1,
    day: 5,
    homeClubId: moddedHome.id,
    awayClubId: away.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };

  let live = createLiveMatchState(fix, moddedHome, away, moddedHome.id, 555);
  live = advanceLiveMatchMinutes(live, 15, 1);

  // 1a. Injured player excluded from eligible bench cannot be subbed in
  const injuredBenchMissing = validateLiveSubstitution(live, live.homeSide.onPitchIds[10], benchOutfieldId, false);
  assert.equal(injuredBenchMissing.valid, false);
  assert.ok(injuredBenchMissing.error?.includes('banco'));

  // 1b. If a bench player becomes injured in snapshot state, validation also rejects as unavailable
  const benchPlayerOnList = live.homeSide.benchIds.find((id) => {
    const p = moddedHome.players.find((pl) => pl.id === id);
    return p && p.position !== 'GK';
  });
  if (benchPlayerOnList) {
    const mutatedLive = {
      ...live,
      homeClub: {
        ...live.homeClub,
        players: live.homeClub.players.map((p) =>
          p.id === benchPlayerOnList ? { ...p, injuredDays: 3, status: 'injured' as const } : p
        ),
      },
    };
    const injuredCheck = validateLiveSubstitution(mutatedLive, mutatedLive.homeSide.onPitchIds[10], benchPlayerOnList, false);
    assert.equal(injuredCheck.valid, false);
    assert.ok(injuredCheck.error?.includes('indisponível'));
  }

  // 2. GK protection if bench GK exists
  const cleanBenchOutfield = live.homeSide.benchIds.find((id) => {
    const p = moddedHome.players.find((pl) => pl.id === id);
    return p && p.position !== 'GK' && p.injuredDays === 0 && p.suspensionMatches === 0;
  });
  if (benchGk && cleanBenchOutfield) {
    const gkProt = validateLiveSubstitution(live, live.homeSide.onPitchIds[0], cleanBenchOutfield, false);
    assert.equal(gkProt.valid, false);
    assert.ok(gkProt.error?.includes('goleiro'));
  }

  // 3. Out-of-position warning on improvised sub
  const defenderOnPitch = live.homeSide.onPitchIds[2]; // CB slot
  const forwardOnBench = live.homeSide.benchIds.find((id) => {
    const p = moddedHome.players.find((pl) => pl.id === id);
    return p && p.position === 'ST' && p.injuredDays === 0 && p.suspensionMatches === 0;
  });
  if (forwardOnBench) {
    const oop = validateLiveSubstitution(live, defenderOnPitch, forwardOnBench, false);
    assert.equal(oop.valid, true);
    assert.ok(oop.warnings.some((w) => w.includes('Improvisação')));
  }

  // 4. Max 3 in-play stops enforced
  let stops = 0;
  for (let i = 1; i <= 4; i++) {
    const outId = live.homeSide.onPitchIds[10 - i];
    const inId = live.homeSide.benchIds.find((id) => {
      const p = moddedHome.players.find((pl) => pl.id === id);
      return p && p.position !== 'GK' && p.injuredDays === 0 && p.suspensionMatches === 0;
    });
    if (!inId) break;
    const res = applyLiveSubstitution(live, outId, inId, false);
    if (stops < 3) {
      assert.equal(res.error, undefined);
      live = res.snapshot;
      stops++;
    } else {
      assert.ok(res.error?.includes('3 paradas'));
    }
  }
});

test('evaluateCalibrationAnomalies flags unhealthy metrics and passes healthy baseline', () => {
  const healthy = {
    matchesSimulated: 1000,
    avgGoalsPerMatch: 2.52,
    homeWinRate: 46.5,
    drawRate: 26.5,
    awayWinRate: 27.0,
    upsetRate: 18.0,
    comebackRate: 11.0,
    routRate: 8.5,
    avgHomeShots: 13.1,
    avgAwayShots: 10.2,
    avgHomeXG: 1.42,
    avgAwayXG: 1.08,
    avgInjuriesPerMatch: 0.12,
    avgYellowsPerMatch: 3.4,
    avgRedsPerMatch: 0.14,
    avgSubsPerMatch: 6.2,
    bigClubDominancePct: 75.0,
    leagueParityStdDev: 11.2,
    seasonsSimulated: 5,
    bankruptClubsCount: 0,
    minSquadSizeObserved: 22,
    maxSquadSizeObserved: 32,
    initialAvgOverall: 74.5,
    finalAvgOverall: 74.8,
    injuredOrSuspendedStartersDetected: 0,
  };
  assert.deepEqual(evaluateCalibrationAnomalies(healthy), []);

  const broken = {
    ...healthy,
    avgGoalsPerMatch: 4.1,
    bankruptClubsCount: 2,
    injuredOrSuspendedStartersDetected: 3,
  };
  const anomalies = evaluateCalibrationAnomalies(broken);
  assert.equal(anomalies.length, 3);
});
