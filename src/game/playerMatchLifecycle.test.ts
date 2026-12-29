import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import { createNewGameState } from './worldGenerator';
import {
  getUserClub,
  simulateCurrentRound,
  startNextSeason,
} from './simulationLoop';
import { simulateMatch } from './matchEngine';
import { computeSetPieceModifiers } from './setPieceTactics';
import { evaluateMatchMinute } from '../sim/match/chances';
import { validateGameWorld } from './worldValidator';

function makeState(seed = 42) {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Tite', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

test('season rollover retires veterans, ages youth and regenerates only departed players', () => {
  const state = makeState(77);
  const user = getUserClub(state);
  const veteran = user.players[0];
  const forced = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id !== state.userClubId
        ? club
        : {
            ...club,
            players: club.players.map((p) => (p.id === veteran.id ? { ...p, age: 37, overall: 68 } : { ...p, contractYears: 3 })),
            youthAcademy: club.youthAcademy.map((p) => ({ ...p, age: 20 })),
          }
    ),
    fixtures: state.fixtures.map((f) => ({ ...f, played: true, homeGoals: 1, awayGoals: 0 })),
  };

  const next = startNextSeason(forced);
  const after = getUserClub(next);
  assert.equal(after.players.some((p) => p.id === veteran.id), false, 'Veteran aged 37 must retire at rollover');
  assert.ok(after.players.every((p) => p.age <= 37), 'No senior should remain older than 37 after aging/retirement');
  assert.equal(after.players.length, user.players.length, 'Regen restores the previous squad size');
  assert.equal(after.youthAcademy.length, user.youthAcademy.length, 'Academy is replenished to its previous size');
  assert.ok(after.youthAcademy.every((p) => p.age <= 20));
  assert.ok(after.youthAcademy.every((p) => p.id.startsWith('regen-')), 'Academy intake regenerates departed over-age youth');
  assert.ok(
    next.freeAgents.some((p) => user.youthAcademy.some((y) => y.id === p.id)) ||
      after.players.some((p) => user.youthAcademy.some((y) => y.id === p.id)),
    'Over-age academy players leave the Sub-20 group'
  );
  assert.ok(after.players.filter((p) => p.position === 'GK').length >= 2);
  const validIds = new Set(after.players.map((p) => p.id));
  assert.ok(after.penaltyTakerId && validIds.has(after.penaltyTakerId));
  assert.ok(after.freeKickTakerId && validIds.has(after.freeKickTakerId));
  assert.ok(after.cornerTakerId && validIds.has(after.cornerTakerId));
  const report = validateGameWorld(next);
  assert.equal(report.valid, true, JSON.stringify(report.errors.slice(0, 5)));
});

test('retiring both goalkeepers regenerates keepers without inflating the squad', () => {
  const state = makeState(88);
  const user = getUserClub(state);
  const gkIds = new Set(user.players.filter((p) => p.position === 'GK').map((p) => p.id));
  assert.ok(gkIds.size >= 2);
  const forced = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id !== state.userClubId
        ? club
        : {
            ...club,
            players: club.players.map((p) => (gkIds.has(p.id) ? { ...p, age: 38, overall: 70 } : { ...p, contractYears: 3 })),
            penaltyTakerId: [...gkIds][0],
            freeKickTakerId: [...gkIds][0],
            cornerTakerId: [...gkIds][0],
          }
    ),
    fixtures: state.fixtures.map((f) => ({ ...f, played: true, homeGoals: 1, awayGoals: 0 })),
  };

  const next = startNextSeason(forced);
  const after = getUserClub(next);
  assert.equal(after.players.length, user.players.length);
  assert.ok(after.players.filter((p) => p.position === 'GK').length >= 2);
  assert.equal(after.players.some((p) => gkIds.has(p.id)), false);
  const validIds = new Set(after.players.map((p) => p.id));
  assert.ok(after.penaltyTakerId && validIds.has(after.penaltyTakerId));
  assert.ok(after.freeKickTakerId && validIds.has(after.freeKickTakerId));
  assert.ok(after.cornerTakerId && validIds.has(after.cornerTakerId));
});

test('set-piece routines change simulated match ratings without breaking determinism', () => {
  const state = makeState(91);
  const homeBase = getUserClub(state);
  const away = state.clubs.find((c) => c.id !== homeBase.id)!;
  const fixture = state.fixtures.find((f) => f.homeClubId === homeBase.id)!;

  const areaHome = {
    ...homeBase,
    setPieceTactics: { cornerAttack: 'area' as const, freeKickAttack: 'cruzamento' as const, defensiveMarking: 'mista' as const },
  };
  const shortHome = {
    ...homeBase,
    setPieceTactics: { cornerAttack: 'curto' as const, freeKickAttack: 'direto' as const, defensiveMarking: 'zona' as const },
  };

  const modsA = computeSetPieceModifiers(areaHome, away);
  const modsB = computeSetPieceModifiers(shortHome, away);
  assert.notEqual(modsA.attackMultiplier, modsB.attackMultiplier);

  const rngA1 = createSeededRng(1234);
  const rngA2 = createSeededRng(1234);
  const first = simulateMatch(fixture, areaHome, away, () => rngA1.next());
  const second = simulateMatch(fixture, areaHome, away, () => rngA2.next());
  assert.equal(first.fixture.homeGoals, second.fixture.homeGoals);
  assert.equal(first.fixture.awayGoals, second.fixture.awayGoals);

  let different = false;
  for (let seed = 1; seed <= 24; seed++) {
    const left = simulateMatch(fixture, areaHome, away, () => createSeededRng(seed).next());
    const right = simulateMatch(fixture, shortHome, away, () => createSeededRng(seed).next());
    if (
      left.fixture.homeGoals !== right.fixture.homeGoals ||
      left.fixture.awayGoals !== right.fixture.awayGoals ||
      left.fixture.stats?.homeShots !== right.fixture.stats?.homeShots
    ) {
      different = true;
      break;
    }
  }
  assert.equal(different, true, 'Different set-piece routines must be able to change match outcomes');
});

test('designated penalty taker is used when a penalty is awarded', () => {
  const state = makeState(5);
  const club = getUserClub(state);
  const starters = club.startingIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const taker = [...starters].sort((a, b) => a.attributes.sho - b.attributes.sho)[0];
  const opponent = state.clubs.find((c) => c.id !== club.id)!;
  const awayStarters = opponent.startingIds
    .map((id) => opponent.players.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  let seen = 0;
  const rng = createSeededRng(2026);
  for (let i = 0; i < 2500 && seen < 3; i++) {
    const outcome = evaluateMatchMinute({
      homeStr: { attack: 78, midfield: 76, defense: 74, goalkeeper: 75, cohesion: 80, effectiveByPlayerId: {}, reasons: [] },
      awayStr: { attack: 70, midfield: 70, defense: 70, goalkeeper: 70, cohesion: 74, effectiveByPlayerId: {}, reasons: [] },
      homeTactics: {
        formation: '4-3-3',
        mentality: 'ofensiva',
        pressing: 'alto',
        tacticalStyle: 'posse',
        defensiveLine: 'alta',
        tempo: 'rapido',
        width: 'aberta',
      },
      awayTactics: {
        formation: '4-4-2',
        mentality: 'equilibrada',
        pressing: 'alto',
        tacticalStyle: 'equilibrado',
        defensiveLine: 'media',
        tempo: 'medio',
        width: 'normal',
      },
      homeOnPitch: starters,
      awayOnPitch: awayStarters,
      rng: rng.fork(`pen-${i}`),
      minute: 60,
      homePenaltyTakerId: taker.id,
      awayPenaltyTakerId: opponent.penaltyTakerId,
    });
    if (outcome.isPenalty && outcome.attackingSide === 'home') {
      seen++;
      assert.equal(outcome.shooter?.id, taker.id);
    }
  }
  assert.ok(seen >= 1, 'Expected at least one home penalty in the sample');
});

test('suspended players serve the ban when the club plays and then become available', () => {
  let state = makeState(7);
  const user = getUserClub(state);
  const bench = user.players.find((p) => !user.startingIds.includes(p.id))!;
  state = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id !== state.userClubId
        ? club
        : {
            ...club,
            players: club.players.map((p) =>
              p.id === bench.id ? { ...p, suspensionMatches: 1, status: 'suspended' as const } : p
            ),
          }
    ),
  };

  state = simulateCurrentRound(state);
  const after = getUserClub(state).players.find((p) => p.id === bench.id)!;
  assert.equal(after.suspensionMatches, 0);
  assert.notEqual(after.status, 'suspended');
});
