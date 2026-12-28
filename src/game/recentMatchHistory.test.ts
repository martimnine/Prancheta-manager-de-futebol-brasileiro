import test from 'node:test';
import assert from 'node:assert/strict';
import {
  listRecentUserMatches,
  RECENT_MATCH_HISTORY_LIMIT,
} from './recentMatchHistory';
import {
  advanceDay,
  getNextUserFixture,
  simulateCurrentRound,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';
import type { Club, MatchFixture } from './types';

function createRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function club(id: string, shortName: string, name = shortName): Pick<Club, 'id' | 'name' | 'shortName'> {
  return { id, name, shortName };
}

function fixture(partial: Partial<MatchFixture> & Pick<MatchFixture, 'id' | 'homeClubId' | 'awayClubId'>): MatchFixture {
  return {
    round: 1,
    day: 1,
    played: true,
    homeGoals: 0,
    awayGoals: 0,
    events: [],
    stats: null,
    ...partial,
  };
}

function stateWith(fixtures: MatchFixture[], userClubId = 'user') {
  return {
    userClubId,
    fixtures,
    clubs: [
      club('user', 'USR', 'Clube do Usuário'),
      club('a', 'AAA'),
      club('b', 'BBB'),
      club('c', 'CCC'),
      club('d', 'DDD'),
      club('e', 'EEE'),
      club('f', 'FFF'),
      club('other', 'OUT'),
    ],
  };
}

test('listRecentUserMatches returns empty when the club has not played', () => {
  const history = listRecentUserMatches(
    stateWith([
      fixture({
        id: 'open',
        homeClubId: 'user',
        awayClubId: 'a',
        played: false,
        homeGoals: null,
        awayGoals: null,
      }),
    ])
  );
  assert.deepEqual(history, []);
});

test('listRecentUserMatches maps home and away scores from the user perspective', () => {
  const history = listRecentUserMatches(
    stateWith([
      fixture({
        id: 'home-win',
        day: 3,
        homeClubId: 'user',
        awayClubId: 'a',
        homeGoals: 2,
        awayGoals: 1,
      }),
      fixture({
        id: 'away-loss',
        day: 10,
        round: 2,
        homeClubId: 'b',
        awayClubId: 'user',
        homeGoals: 3,
        awayGoals: 0,
      }),
      fixture({
        id: 'away-draw',
        day: 17,
        round: 3,
        homeClubId: 'c',
        awayClubId: 'user',
        homeGoals: 1,
        awayGoals: 1,
      }),
    ])
  );

  assert.equal(history.length, 3);
  assert.equal(history[0].scoreLabel, '2–1');
  assert.equal(history[0].venue, 'casa');
  assert.equal(history[0].result, 'V');
  assert.equal(history[0].opponentShortName, 'AAA');

  assert.equal(history[1].scoreLabel, '0–3');
  assert.equal(history[1].venue, 'fora');
  assert.equal(history[1].result, 'D');
  assert.equal(history[1].userGoals, 0);
  assert.equal(history[1].opponentGoals, 3);

  assert.equal(history[2].scoreLabel, '1–1');
  assert.equal(history[2].result, 'E');
});

test('listRecentUserMatches keeps only the last five played user fixtures in chronological order', () => {
  const history = listRecentUserMatches(
    stateWith([
      fixture({ id: 'm6', day: 60, round: 6, homeClubId: 'user', awayClubId: 'f', homeGoals: 4, awayGoals: 0 }),
      fixture({ id: 'other', day: 8, homeClubId: 'a', awayClubId: 'b', homeGoals: 9, awayGoals: 9 }),
      fixture({ id: 'm1', day: 5, round: 1, homeClubId: 'user', awayClubId: 'a', homeGoals: 1, awayGoals: 0 }),
      fixture({ id: 'm3', day: 20, round: 3, homeClubId: 'c', awayClubId: 'user', homeGoals: 2, awayGoals: 2 }),
      fixture({ id: 'unplayed', day: 70, round: 7, homeClubId: 'user', awayClubId: 'a', played: false, homeGoals: null, awayGoals: null }),
      fixture({ id: 'm5', day: 40, round: 5, homeClubId: 'user', awayClubId: 'e', homeGoals: 0, awayGoals: 1 }),
      fixture({ id: 'm2', day: 12, round: 2, homeClubId: 'b', awayClubId: 'user', homeGoals: 1, awayGoals: 3 }),
      fixture({ id: 'm4', day: 30, round: 4, homeClubId: 'd', awayClubId: 'user', homeGoals: 0, awayGoals: 0 }),
      fixture({
        id: 'incomplete',
        day: 50,
        round: 9,
        homeClubId: 'user',
        awayClubId: 'a',
        played: true,
        homeGoals: null,
        awayGoals: 1,
      }),
    ])
  );

  assert.equal(history.length, RECENT_MATCH_HISTORY_LIMIT);
  assert.deepEqual(
    history.map((item) => item.fixtureId),
    ['m2', 'm3', 'm4', 'm5', 'm6']
  );
  assert.deepEqual(
    history.map((item) => item.scoreLabel),
    ['3–1', '2–2', '0–0', '0–1', '4–0']
  );
});

test('listRecentUserMatches includes penalty shootout scores when present', () => {
  const history = listRecentUserMatches(
    stateWith([
      fixture({
        id: 'pens',
        homeClubId: 'a',
        awayClubId: 'user',
        homeGoals: 1,
        awayGoals: 1,
        extraTime: true,
        decidedByPenalties: true,
        penaltyHome: 3,
        penaltyAway: 4,
      }),
    ])
  );

  assert.equal(history[0].result, 'E');
  assert.equal(history[0].scoreLabel, '1–1 (4–3 pen.)');
  assert.equal(history[0].penaltyUser, 4);
  assert.equal(history[0].penaltyOpponent, 3);
});

test('listRecentUserMatches reads scores already written by the match simulation', () => {
  let state = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Marcos', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 777,
  });

  assert.deepEqual(listRecentUserMatches(state), []);

  const nextFix = getNextUserFixture(state)!;
  while (state.currentDay < nextFix.day) {
    state = advanceDay(state);
  }

  state = simulateCurrentRound(state, createRng(88));
  const played = state.fixtures.find((item) => item.id === state.lastMatchId)!;
  const history = listRecentUserMatches(state);

  assert.equal(played.played, true);
  assert.equal(history.length, 1);
  assert.equal(history[0].fixtureId, played.id);
  const isHome = played.homeClubId === state.userClubId;
  assert.equal(history[0].userGoals, isHome ? played.homeGoals : played.awayGoals);
  assert.equal(history[0].opponentGoals, isHome ? played.awayGoals : played.homeGoals);
  assert.equal(
    history[0].scoreLabel.startsWith(`${history[0].userGoals}–${history[0].opponentGoals}`),
    true
  );
});
