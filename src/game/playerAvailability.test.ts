import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState, formatCareerDate } from './worldGenerator';
import {
  advanceDay,
  answerPressConference,
  getNextUserFixture,
  getUserClub,
  resolveCareerScene,
  simulateCurrentRound,
} from './simulationLoop';
import {
  formatHistoryInjuryReturn,
  listUpcomingClubFixtures,
  projectInjuryReturnDay,
  projectPlayerAvailability,
  projectSuspensionReturn,
} from './playerAvailability';
import type { GameState, MatchFixture, Player } from './types';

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
  assert.equal(formatCareerDate(5, 2026), '14 Jan 2026');
});

test('medical level 3 extra heal brings a 6-day injury forward from 16 Jan to 14 Jan', () => {
  assert.equal(
    projectInjuryReturnDay(1, 6, { medicalLevel: 3, userClub: true }),
    5
  );
  assert.equal(
    formatCareerDate(projectInjuryReturnDay(1, 6, { medicalLevel: 3, userClub: true }), 2026),
    '14 Jan 2026'
  );
  assert.equal(projectInjuryReturnDay(1, 6, { medicalLevel: 2, userClub: true }), 7);
  assert.equal(
    formatCareerDate(projectInjuryReturnDay(1, 6, { medicalLevel: 2, userClub: true }), 2026),
    '16 Jan 2026'
  );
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
  assert.equal(getUserClub(state).facilities?.medicalLevel, 3);
  assert.equal(projection.injury?.returnDay, 16);
  assert.equal(projection.injury?.returnDateLabel, formatCareerDate(16, state.seasonYear));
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
  assert.equal(projection.injury?.returnDay, 6);
  assert.equal(projection.suspension?.remainingMatches, 1);
  assert.equal(projection.suspension?.returnDay, upcoming[1].day);
});

test('history injury return date is injury day plus duration', () => {
  const projected = formatHistoryInjuryReturn(10, 5, 2026);
  assert.equal(projected.returnDay, 15);
  assert.equal(projected.returnDateLabel, formatCareerDate(15, 2026));
});

function resolveCareerBlockers(state: GameState): GameState {
  let next = state;
  for (let i = 0; i < 12; i++) {
    if (next.pendingPress?.options[0]) {
      next = answerPressConference(next, next.pendingPress.options[0].id);
      continue;
    }
    if (next.pendingScene?.choices[0]) {
      next = resolveCareerScene(next, next.pendingScene.choices[0].id);
      continue;
    }
    break;
  }
  return next;
}

function injureUserPlayer(state: GameState, playerId: string, injuredDays: number): GameState {
  return {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id !== state.userClubId
        ? club
        : {
            ...club,
            players: club.players.map((player) =>
              player.id === playerId
                ? {
                    ...player,
                    injuredDays,
                    injuryType: 'Estiramento muscular grau II',
                    injurySeverity: 'media' as const,
                    status: 'injured' as const,
                  }
                : player
            ),
          }
    ),
  };
}

test('Rubro career with medicalLevel >= 3 returns on the day injuredDays reaches zero', () => {
  let state = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Tite', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 2026,
  });
  state = resolveCareerBlockers(state);

  const club = getUserClub(state);
  assert.ok((club.facilities?.medicalLevel ?? 0) >= 3, 'Rubro starts with medicalLevel >= 3');
  assert.equal(state.currentDay, 1);
  assert.equal(formatCareerDate(state.currentDay, state.seasonYear), '10 Jan 2026');

  const playerId = club.players[0].id;
  state = injureUserPlayer(state, playerId, 6);

  const injured = getUserClub(state).players.find((player) => player.id === playerId)!;
  const sheet = projectPlayerAvailability(injured, state, state.userClubId);
  assert.equal(sheet.injury?.returnDateLabel, '14 Jan 2026');
  const projectedReturnDay = sheet.injury!.returnDay;

  let recoveredDay: number | null = null;
  for (let step = 0; step < 24; step++) {
    state = resolveCareerBlockers(state);
    const nextFixture = getNextUserFixture(state);
    if (nextFixture && nextFixture.day <= state.currentDay) {
      state = simulateCurrentRound(state);
      continue;
    }
    state = advanceDay(state);
    const current = getUserClub(state).players.find((player) => player.id === playerId)!;
    if (current.injuredDays === 0) {
      recoveredDay = state.currentDay;
      break;
    }
  }

  assert.equal(recoveredDay, projectedReturnDay);
  assert.equal(formatCareerDate(recoveredDay!, state.seasonYear), '14 Jan 2026');
  assert.notEqual(formatCareerDate(recoveredDay!, state.seasonYear), '16 Jan 2026');
});
