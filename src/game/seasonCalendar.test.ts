import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import {
  findTransferWindowForDay,
  formatTransferWindowHeadline,
  getTransferWindowStatus,
  SEASON_TRANSFER_WINDOWS,
} from './marketDealsEngine';
import {
  careerDayToUtcDate,
  getCareerDateParts,
  listSeasonTransferWindows,
  listUpcomingUserMatches,
  projectSeasonCalendar,
  utcDateToCareerDay,
} from './seasonCalendar';
import type { GameState } from './types';
import { createNewGameState, formatCareerDate } from './worldGenerator';

function makeTestState(seed = 2026): GameState {
  return createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    seed,
    coach: {
      name: 'Teste Técnico',
      nationality: 'Brasil',
      philosophy: 'equilibrado',
      outfit: 'agasalho',
    },
  });
}

test('career day 1 maps to 10 Jan of the season year', () => {
  const parts = getCareerDateParts(1, 2026);
  assert.equal(parts.year, 2026);
  assert.equal(parts.monthIndex, 0);
  assert.equal(parts.dayOfMonth, 10);
  assert.equal(formatCareerDate(1, 2026), '10 Jan 2026');
  assert.equal(utcDateToCareerDay(careerDayToUtcDate(1, 2026), 2026), 1);
  assert.equal(utcDateToCareerDay(careerDayToUtcDate(65, 2026), 2026), 65);
});

test('deadline window headline matches the remaining days', () => {
  assert.equal(
    formatTransferWindowHeadline(getTransferWindowStatus(63)),
    '2 DIAS RESTANTES DA JANELA · Janela de Início de Temporada',
  );
  assert.equal(
    formatTransferWindowHeadline(getTransferWindowStatus(64)),
    '1 DIA RESTANTE DA JANELA · Janela de Início de Temporada',
  );
  assert.equal(
    formatTransferWindowHeadline(getTransferWindowStatus(65)),
    'ÚLTIMO DIA DA JANELA · Janela de Início de Temporada',
  );
  assert.equal(getTransferWindowStatus(63).daysRemaining, 2);
  assert.equal(getTransferWindowStatus(64).daysRemaining, 1);
  assert.equal(getTransferWindowStatus(65).daysRemaining, 0);
});

test('season transfer windows match the market window rules', () => {
  assert.equal(SEASON_TRANSFER_WINDOWS[0].endDay, 65);
  assert.equal(SEASON_TRANSFER_WINDOWS[1].startDay, 110);
  assert.equal(SEASON_TRANSFER_WINDOWS[1].endDay, 145);
  assert.equal(getTransferWindowStatus(1).isOpen, true);
  assert.equal(getTransferWindowStatus(66).isOpen, false);
  assert.equal(getTransferWindowStatus(66).nextOpenDay, 110);
  assert.equal(getTransferWindowStatus(110).windowName, 'Janela de Meio de Temporada');
  assert.equal(findTransferWindowForDay(40)?.id, 'inicio');
  assert.equal(findTransferWindowForDay(80), null);
  assert.equal(findTransferWindowForDay(145)?.id, 'meio');
  assert.equal(findTransferWindowForDay(146), null);
});

test('opening career calendar lists upcoming matches and both windows with dates', () => {
  const state = makeTestState();
  const calendar = projectSeasonCalendar(state);
  const upcoming = listUpcomingUserMatches(state, 5);
  const windows = listSeasonTransferWindows(state.seasonYear, state.currentDay);

  assert.ok(calendar.upcomingMatches.length >= 1);
  assert.equal(calendar.upcomingMatches.length, upcoming.length);
  assert.equal(calendar.upcomingMatches[0].fixtureId, upcoming[0].fixtureId);
  assert.ok(calendar.upcomingMatches.every((match) => match.day >= state.currentDay && !match.played));
  assert.ok(calendar.upcomingMatches.every((match) => match.dateLabel === formatCareerDate(match.day, state.seasonYear)));

  assert.equal(windows.length, 2);
  assert.equal(calendar.transferWindows[0].startDateLabel, '10 Jan 2026');
  assert.equal(calendar.transferWindows[0].endDateLabel, formatCareerDate(65, 2026));
  assert.equal(calendar.transferWindows[0].status, 'aberta');
  assert.equal(calendar.transferWindows[1].status, 'futura');
  assert.equal(calendar.transferWindows[1].startDateLabel, formatCareerDate(110, 2026));
  assert.equal(calendar.transferWindows[1].endDateLabel, formatCareerDate(145, 2026));
  assert.ok(calendar.months.length >= 6);
  assert.ok(calendar.months.some((month) => month.weeks.some((week) => week.some((cell) => cell.isToday))));
  assert.ok(
    calendar.months.some((month) =>
      month.weeks.some((week) => week.some((cell) => cell.matches.length > 0))
    )
  );
});

test('calendar status follows the current day through closed and mid-season windows', () => {
  const opening = listSeasonTransferWindows(2026, 1);
  assert.equal(opening[0].status, 'aberta');
  assert.equal(opening[1].daysUntilOpen, 109);

  const closed = listSeasonTransferWindows(2026, 80);
  assert.equal(closed[0].status, 'encerrada');
  assert.equal(closed[1].status, 'futura');
  assert.equal(closed[1].daysUntilOpen, 30);

  const mid = listSeasonTransferWindows(2026, 143);
  assert.equal(mid[1].status, 'reta_final');
  assert.equal(mid[1].daysRemaining, 2);

  const after = listSeasonTransferWindows(2026, 160);
  assert.equal(after[0].status, 'encerrada');
  assert.equal(after[1].status, 'encerrada');
});

test('played fixtures leave the upcoming list and remain on the month grid', () => {
  const state = makeTestState(77);
  const next = listUpcomingUserMatches(state, 1)[0];
  assert.ok(next);

  const mutated: GameState = {
    ...state,
    currentDay: next.day,
    fixtures: state.fixtures.map((fixture) =>
      fixture.id === next.fixtureId
        ? { ...fixture, played: true, homeGoals: 2, awayGoals: 1 }
        : fixture
    ),
    competitions: (state.competitions ?? []).map((competition) => ({
      ...competition,
      fixtures: competition.fixtures.map((fixture) =>
        fixture.id === next.fixtureId
          ? { ...fixture, played: true, homeGoals: 2, awayGoals: 1 }
          : fixture
      ),
    })),
  };

  const upcoming = listUpcomingUserMatches(mutated, 5);
  assert.ok(upcoming.every((match) => match.fixtureId !== next.fixtureId));

  const calendar = projectSeasonCalendar(mutated);
  const playedCell = calendar.months
    .flatMap((month) => month.weeks)
    .flatMap((week) => week)
    .find((cell) => cell.matches.some((match) => match.fixtureId === next.fixtureId));
  assert.ok(playedCell);
  assert.equal(playedCell?.matches.find((match) => match.fixtureId === next.fixtureId)?.scoreLabel, '2–1');
});
