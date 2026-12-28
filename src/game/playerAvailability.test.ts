import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState, formatCareerDate } from './worldGenerator';
import { getUserClub } from './simulationLoop';
import {
  formatHistoryInjuryReturn,
  listUpcomingClubFixtures,
  projectInjuryReturnDay,
  projectPlayerAvailability,
  projectSuspensionReturn,
} from './playerAvailability';
import type { MatchFixture, Player } from './types';

function makeState(seed = 42) {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Tite', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

function fixture(partial: Partial<MatchFixture> & Pick<MatchFixture, 'id' | 'day' | 'homeClubId' | 'awayClubId'>): MatchFixture {
  return {
    round: 1,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
    ...partial,
  };
}

test('injury return day maps remaining days already stored by the simulation', () => {
  assert.equal(projectInjuryReturnDay(10, 5), 15);
  assert.equal(projectInjuryReturnDay(1, 1), 2);
  assert.equal(formatCareerDate(1, 2026), '10 Jan 2026');
});

test('available player has no injury or suspension projection', () => {
  const state = makeState();
  const player = getUserClub(state).players[0];
  const projection = projectPlayerAvailability(player, state, state.userClubId);
  assert.equal(projection.available, true);
  assert.equal(projection.injury, null);
  assert.equal(projection.suspension, null);
});

test('injured player sheet projection uses type, remaining days and calendar return date', () => {
  const state = makeState(7);
  const base = getUserClub(state).players[0];
  const player: Player = {
    ...base,
    injuredDays: 6,
    injuryType: 'Estiramento muscular grau II',
    injurySeverity: 'media',
    status: 'injured',
  };
  const projection = projectPlayerAvailability(player, { ...state, currentDay: 12 }, state.userClubId);

  assert.equal(projection.available, false);
  assert.ok(projection.injury);
  assert.equal(projection.injury?.type, 'Estiramento muscular grau II');
  assert.equal(projection.injury?.remainingDays, 6);
  assert.equal(projection.injury?.returnDay, 18);
  assert.equal(projection.injury?.returnDateLabel, formatCareerDate(18, state.seasonYear));
  assert.equal(projection.suspension, null);
});

test('suspension return date is the first club fixture the player can play', () => {
  const clubId = 'clb-alviverde';
  const upcoming = listUpcomingClubFixtures(
    [
      fixture({ id: 'a', day: 8, homeClubId: clubId, awayClubId: 'opp-1', round: 2 }),
      fixture({ id: 'b', day: 4, homeClubId: 'opp-2', awayClubId: clubId, round: 1 }),
      fixture({ id: 'played', day: 2, homeClubId: clubId, awayClubId: 'opp-3', played: true }),
      fixture({ id: 'other', day: 5, homeClubId: 'x', awayClubId: 'y' }),
      fixture({ id: 'c', day: 15, homeClubId: clubId, awayClubId: 'opp-4', round: 3 }),
    ],
    clubId
  );

  assert.deepEqual(
    upcoming.map((item) => item.id),
    ['b', 'a', 'c']
  );

  const oneMatch = projectSuspensionReturn(1, upcoming);
  assert.equal(oneMatch.lastMissedFixtureDay, 4);
  assert.equal(oneMatch.returnDay, 8);
  assert.equal(oneMatch.firstAvailableFixtureDay, 8);

  const twoMatches = projectSuspensionReturn(2, upcoming);
  assert.equal(twoMatches.lastMissedFixtureDay, 8);
  assert.equal(twoMatches.returnDay, 15);
});

test('suspension without a later fixture returns the day after the last remaining match', () => {
  const clubId = 'clb-alviverde';
  const upcoming = listUpcomingClubFixtures(
    [fixture({ id: 'last', day: 20, homeClubId: clubId, awayClubId: 'opp' })],
    clubId
  );
  const projected = projectSuspensionReturn(1, upcoming);
  assert.equal(projected.lastMissedFixtureDay, 20);
  assert.equal(projected.returnDay, 21);
  assert.equal(projected.firstAvailableFixtureDay, null);
});

test('player can be injured and suspended at the same time', () => {
  const state = makeState(11);
  const club = getUserClub(state);
  const upcoming = listUpcomingClubFixtures(state.fixtures, club.id);
  assert.ok(upcoming.length >= 2);

  const player: Player = {
    ...club.players[1],
    injuredDays: 4,
    injuryType: 'Sobrecarga muscular leve',
    injurySeverity: 'leve',
    suspensionMatches: 1,
    status: 'injured',
  };
  const projection = projectPlayerAvailability(
    player,
    { ...state, currentDay: 3 },
    club.id
  );

  assert.equal(projection.available, false);
  assert.equal(projection.injury?.returnDay, 7);
  assert.equal(projection.suspension?.remainingMatches, 1);
  assert.equal(projection.suspension?.returnDay, upcoming[1].day);
});

test('history injury return date is injury day plus duration', () => {
  const projected = formatHistoryInjuryReturn(10, 5, 2026);
  assert.equal(projected.returnDay, 15);
  assert.equal(projected.returnDateLabel, formatCareerDate(15, 2026));
});
