import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng, wrapRng } from '../rng';
import { evaluateMatchMinute } from '../match/chances';
import { computeTeamSectorRatings } from '../match/ratings';
import {
  NEUTRAL_MATCH_ENVIRONMENT,
  resolveMatchEnvironment,
  type MatchEnvironment,
} from '../match/environment';
import { evaluateShotWeatherImpact, simulateBallTrajectory } from '../match/ballPhysics';
import { buildCalibrationClub } from './calibrate';
import type { SimTactics } from '../types';

function tacticsFor(club: ReturnType<typeof buildCalibrationClub>): SimTactics {
  return {
    formation: club.formation,
    mentality: club.mentality,
    pressing: club.pressing,
    tacticalStyle: club.tacticalStyle,
    defensiveLine: club.defensiveLine,
    tempo: club.tempo,
    width: club.width ?? 'normal',
  };
}

test('environment resolver is stable, varied by fixture/day, and validates optional save snapshots', () => {
  const fixture = { id: 'weather-fixture-17', day: 22 };
  const first = resolveMatchEnvironment(fixture);
  const second = resolveMatchEnvironment(fixture);
  assert.deepEqual(first, second);
  assert.ok(first.windSpeedKph >= 0 && first.windSpeedKph <= 60);
  assert.ok(first.surfaceWetness >= 0 && first.surfaceWetness <= 1);

  const profiles = new Set(
    Array.from({ length: 80 }, (_, index) => resolveMatchEnvironment({ id: `weather-${index}`, day: index + 1 }).id)
  );
  assert.ok(profiles.size >= 4, `Expected broad profile variety; got ${[...profiles].join(', ')}`);

  const stored = { ...first, windSpeedKph: 7 };
  assert.deepEqual(resolveMatchEnvironment({ ...fixture, environment: stored }), stored);
  assert.notEqual(
    resolveMatchEnvironment({ ...fixture, environment: { ...stored, windSpeedKph: 999 } }).windSpeedKph,
    999,
    'Malformed legacy snapshots are replaced with deterministic defaults'
  );
});

test('wind changes deterministic trajectory, with direction and attack orientation applied physically', () => {
  const shot = {
    distanceM: 24,
    initialSpeedMps: 24,
    launchAngleDeg: 9,
    lateralAimDeg: 0,
    attackDirection: 1 as const,
    environment: NEUTRAL_MATCH_ENVIRONMENT,
  };
  const calm = simulateBallTrajectory(shot);
  const crosswind: MatchEnvironment = {
    ...NEUTRAL_MATCH_ENVIRONMENT,
    id: 'cloudy',
    windSpeedKph: 36,
    windDirectionDeg: 90,
  };
  const pushed = simulateBallTrajectory({ ...shot, environment: crosswind });
  assert.deepEqual(pushed, simulateBallTrajectory({ ...shot, environment: crosswind }));
  assert.ok(Math.abs(pushed.lateralAtGoalM - calm.lateralAtGoalM) > 0.1);

  const reversedAttack = simulateBallTrajectory({
    ...shot,
    attackDirection: -1,
    environment: { ...crosswind, windDirectionDeg: 0 },
  });
  const headwind = simulateBallTrajectory({
    ...shot,
    environment: { ...crosswind, windDirectionDeg: 180 },
  });
  assert.ok(reversedAttack.arrivalSpeedMps < calm.arrivalSpeedMps);
  assert.ok(headwind.arrivalSpeedMps < calm.arrivalSpeedMps);
});

test('surface resistance changes rolling speed and climate multiplier is deterministic and bounded', () => {
  const shot = {
    distanceM: 20,
    initialSpeedMps: 22,
    launchAngleDeg: 1,
    lateralAimDeg: 0.8,
    attackDirection: 1 as const,
    environment: NEUTRAL_MATCH_ENVIRONMENT,
  };
  const firm = simulateBallTrajectory(shot);
  const soaked: MatchEnvironment = {
    ...NEUTRAL_MATCH_ENVIRONMENT,
    id: 'moderate_rain',
    surfaceWetness: 0.96,
    rollingResistance: 0.34,
    precipitationMmPerHour: 7,
  };
  const wet = simulateBallTrajectory({ ...shot, environment: soaked });
  assert.notEqual(wet.arrivalSpeedMps, firm.arrivalSpeedMps);
  const hotAir = simulateBallTrajectory({
    ...shot,
    environment: {
      ...NEUTRAL_MATCH_ENVIRONMENT,
      id: 'heat',
      temperatureC: 40,
    },
  });
  const rainyAir = simulateBallTrajectory({
    ...shot,
    environment: {
      ...NEUTRAL_MATCH_ENVIRONMENT,
      id: 'moderate_rain',
      surfaceWetness: 1,
      precipitationMmPerHour: 8,
    },
  });
  assert.notEqual(hotAir.arrivalSpeedMps, firm.arrivalSpeedMps);
  assert.notEqual(rainyAir.arrivalSpeedMps, firm.arrivalSpeedMps);

  const impactA = evaluateShotWeatherImpact({ ...shot, environment: soaked });
  const impactB = evaluateShotWeatherImpact({ ...shot, environment: soaked });
  assert.deepEqual(impactA, impactB);
  assert.ok(impactA.multiplier >= 0.85 && impactA.multiplier <= 1.15);
  assert.equal(evaluateShotWeatherImpact(shot).multiplier, 1);
});

test('neutral climate preserves the prior chance result and gameplay RNG draw order', () => {
  const home = buildCalibrationClub(71, 82, 'ofensivo', 7101);
  const away = buildCalibrationClub(72, 78, 'reativo', 7201);
  const homePlayers = home.players.filter((player) => home.startingIds.includes(player.id));
  const awayPlayers = away.players.filter((player) => away.startingIds.includes(player.id));
  const common = {
    homeStr: computeTeamSectorRatings(home, { isHome: true }),
    awayStr: computeTeamSectorRatings(away, { isHome: false }),
    homeTactics: tacticsFor(home),
    awayTactics: tacticsFor(away),
    homeOnPitch: homePlayers,
    awayOnPitch: awayPlayers,
  };

  let comparedShot = false;
  for (let seed = 1; seed <= 400; seed++) {
    const withoutClimate = evaluateMatchMinute({ ...common, rng: createSeededRng(seed) });
    const explicitNeutral = evaluateMatchMinute({
      ...common,
      rng: createSeededRng(seed),
      environment: NEUTRAL_MATCH_ENVIRONMENT,
    });
    assert.deepEqual(explicitNeutral, withoutClimate);
    if (withoutClimate.hasShot && !withoutClimate.isPenalty) {
      assert.equal(withoutClimate.weatherShotMultiplier, 1);
      comparedShot = true;
      break;
    }
  }
  assert.ok(comparedShot, 'The fixed seed range should exercise a non-penalty shot');
});

test('strong wind changes conversion probability without changing base xG or adding draws to the same chance path', () => {
  const home = buildCalibrationClub(81, 84, 'ofensivo', 8101);
  const away = buildCalibrationClub(82, 75, 'reativo', 8201);
  const homePlayers = home.players.filter((player) => home.startingIds.includes(player.id));
  const awayPlayers = away.players.filter((player) => away.startingIds.includes(player.id));
  const common = {
    homeStr: computeTeamSectorRatings(home, { isHome: true }),
    awayStr: computeTeamSectorRatings(away, { isHome: false }),
    homeTactics: tacticsFor(home),
    awayTactics: tacticsFor(away),
    homeOnPitch: homePlayers,
    awayOnPitch: awayPlayers,
  };
  const storm: MatchEnvironment = {
    id: 'moderate_rain',
    weatherLabel: 'Chuva forte · vento lateral',
    pitchLabel: 'Superfície encharcada',
    temperatureC: 17,
    windSpeedKph: 48,
    windDirectionDeg: 90,
    precipitationMmPerHour: 8,
    surfaceWetness: 1,
    rollingResistance: 0.3,
  };

  let affectedShot = false;
  for (let seed = 1; seed <= 800; seed++) {
    const neutral = evaluateMatchMinute({
      ...common,
      rng: createSeededRng(seed),
      environment: NEUTRAL_MATCH_ENVIRONMENT,
    });
    const weather = evaluateMatchMinute({ ...common, rng: createSeededRng(seed), environment: storm });
    if (!neutral.hasShot || neutral.isPenalty) continue;
    assert.equal(weather.xG, neutral.xG, 'Weather changes the ball path, not the chance-generation xG');
    assert.ok(weather.weatherShotMultiplier >= 0.85 && weather.weatherShotMultiplier <= 1.15);
    if (weather.weatherShotMultiplier !== 1 && weather.goalProbability !== neutral.goalProbability) {
      affectedShot = true;
      break;
    }
  }
  assert.ok(affectedShot, 'A fixed seed should demonstrate a physical weather adjustment in goal probability');

  const fixedRolls = [0.1, 0.99, 0.99, 0.1, 0.99, 0.1, 0.1, 0.99, 0.1, 0.5, 0.5, 0.99, 0.99];
  const evaluateWithDrawCount = (environment: MatchEnvironment) => {
    let draws = 0;
    const rng = wrapRng(() => fixedRolls[draws++] ?? 0.99);
    const result = evaluateMatchMinute({ ...common, rng, environment });
    return { result, draws };
  };
  const neutralPath = evaluateWithDrawCount(NEUTRAL_MATCH_ENVIRONMENT);
  const weatherPath = evaluateWithDrawCount(storm);
  assert.ok(neutralPath.result.hasShot && !neutralPath.result.isPenalty);
  assert.ok(weatherPath.result.hasShot && !weatherPath.result.isPenalty);
  assert.equal(weatherPath.result.isGoal, neutralPath.result.isGoal, 'Fixed roll keeps later branches comparable');
  assert.equal(weatherPath.draws, neutralPath.draws, 'Physics adds no RNG draw when the chance path is identical');
});
