// Projeção pura do calendário visual da temporada.
// Datas derivam do relógio lógico (dia + ano) e das fixtures já persistidas.

import {
  findTransferWindowForDay,
  getTransferWindowStatus,
  SEASON_TRANSFER_WINDOWS,
  type TransferWindowDefinition,
} from './marketDealsEngine';
import type { GameState, MatchFixture } from './types';
import { formatCareerDate } from './worldGenerator';

const MONTH_LABELS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const WEEKDAY_LABELS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export interface CareerDateParts {
  day: number;
  year: number;
  monthIndex: number;
  dayOfMonth: number;
  weekdayIndex: number;
}

export interface SeasonCalendarMatch {
  fixtureId: string;
  day: number;
  dateLabel: string;
  opponentName: string;
  opponentShort: string;
  venue: 'Casa' | 'Fora';
  competitionLabel: string;
  stageLabel: string;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  isToday: boolean;
  isPast: boolean;
  scoreLabel: string | null;
}

export interface SeasonTransferWindowView {
  id: TransferWindowDefinition['id'];
  name: string;
  startDay: number;
  endDay: number;
  startDateLabel: string;
  endDateLabel: string;
  deadlineStartDay: number;
  deadlineDateLabel: string;
  status: 'aberta' | 'reta_final' | 'futura' | 'encerrada';
  statusLabel: string;
  daysRemaining: number | null;
  daysUntilOpen: number | null;
}

export interface SeasonCalendarDayCell {
  key: string;
  seasonDay: number | null;
  dayOfMonth: number | null;
  inCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  isTransferWindow: boolean;
  isDeadline: boolean;
  matches: SeasonCalendarMatch[];
}

export interface SeasonCalendarMonth {
  year: number;
  monthIndex: number;
  label: string;
  weeks: SeasonCalendarDayCell[][];
}

export interface SeasonCalendarProjection {
  seasonYear: number;
  currentDay: number;
  currentDateLabel: string;
  firstDay: number;
  lastDay: number;
  weekdayLabels: readonly string[];
  upcomingMatches: SeasonCalendarMatch[];
  transferWindows: SeasonTransferWindowView[];
  months: SeasonCalendarMonth[];
  currentMonthIndex: number;
}

export function careerDayToUtcDate(day: number, seasonYear: number): Date {
  const start = new Date(Date.UTC(seasonYear, 0, 10));
  start.setUTCDate(start.getUTCDate() + (day - 1));
  return start;
}

export function utcDateToCareerDay(date: Date, seasonYear: number): number {
  const start = Date.UTC(seasonYear, 0, 10);
  const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((target - start) / 86_400_000) + 1;
}

export function getCareerDateParts(day: number, seasonYear: number): CareerDateParts {
  const date = careerDayToUtcDate(day, seasonYear);
  return {
    day,
    year: date.getUTCFullYear(),
    monthIndex: date.getUTCMonth(),
    dayOfMonth: date.getUTCDate(),
    weekdayIndex: date.getUTCDay(),
  };
}

function collectClubFixtures(state: GameState, clubId: string): MatchFixture[] {
  const allFixtures: MatchFixture[] = [];
  const seen = new Set<string>();
  const pushFix = (fixture: MatchFixture) => {
    if (seen.has(fixture.id)) return;
    if (fixture.homeClubId !== clubId && fixture.awayClubId !== clubId) return;
    seen.add(fixture.id);
    allFixtures.push(fixture);
  };
  for (const competition of state.competitions ?? []) {
    for (const fixture of competition.fixtures) pushFix(fixture);
  }
  for (const fixture of state.fixtures) pushFix(fixture);
  allFixtures.sort((a, b) => a.day - b.day || a.round - b.round || a.id.localeCompare(b.id));
  return allFixtures;
}

function toSeasonMatch(state: GameState, fixture: MatchFixture, clubId: string): SeasonCalendarMatch {
  const clubMap = new Map(state.clubs.map((club) => [club.id, club]));
  const competition = (state.competitions ?? []).find((item) => item.id === fixture.competitionId);
  const isHome = fixture.homeClubId === clubId;
  const opponent = clubMap.get(isHome ? fixture.awayClubId : fixture.homeClubId);
  const played = Boolean(fixture.played);
  const scoreLabel =
    played && fixture.homeGoals !== null && fixture.awayGoals !== null
      ? `${fixture.homeGoals}–${fixture.awayGoals}`
      : null;

  return {
    fixtureId: fixture.id,
    day: fixture.day,
    dateLabel: formatCareerDate(fixture.day, state.seasonYear),
    opponentName: opponent?.name ?? 'Adversário',
    opponentShort: opponent?.shortName ?? 'ADV',
    venue: isHome ? 'Casa' : 'Fora',
    competitionLabel: competition?.shortName ?? competition?.name ?? state.leagueName,
    stageLabel: fixture.stageLabel ?? `Rodada ${fixture.round}`,
    played,
    homeGoals: fixture.homeGoals,
    awayGoals: fixture.awayGoals,
    isToday: fixture.day === state.currentDay,
    isPast: fixture.day < state.currentDay || played,
    scoreLabel,
  };
}

export function listUpcomingUserMatches(state: GameState, limit = 5): SeasonCalendarMatch[] {
  const fixtures = collectClubFixtures(state, state.userClubId);
  return fixtures
    .filter((fixture) => !fixture.played && fixture.day >= state.currentDay)
    .slice(0, Math.max(0, limit))
    .map((fixture) => toSeasonMatch(state, fixture, state.userClubId));
}

export function listSeasonTransferWindows(
  seasonYear: number,
  currentDay: number
): SeasonTransferWindowView[] {
  return SEASON_TRANSFER_WINDOWS.map((window) => {
    const deadlineStartDay = window.endDay - 3;
    const statusNow = getTransferWindowStatus(currentDay);
    const isThisOpen =
      statusNow.isOpen &&
      currentDay >= window.startDay &&
      currentDay <= window.endDay;
    const isPast = currentDay > window.endDay;
    const isFuture = currentDay < window.startDay;
    const daysRemaining = isThisOpen ? Math.max(0, window.endDay - currentDay) : null;
    const daysUntilOpen = isFuture ? window.startDay - currentDay : null;

    let status: SeasonTransferWindowView['status'] = 'encerrada';
    let statusLabel = 'Encerrada';
    if (isThisOpen && statusNow.isDeadlineDay) {
      status = 'reta_final';
      statusLabel = daysRemaining === 0 ? 'Último dia' : `Reta final · ${daysRemaining} dia(s)`;
    } else if (isThisOpen) {
      status = 'aberta';
      statusLabel =
        daysRemaining === 0 ? 'Último dia' : `Aberta · ${daysRemaining} dia(s) restante(s)`;
    } else if (isFuture) {
      status = 'futura';
      statusLabel = `Abre em ${daysUntilOpen} dia(s)`;
    } else if (isPast) {
      status = 'encerrada';
      statusLabel = 'Encerrada';
    }

    return {
      id: window.id,
      name: window.name,
      startDay: window.startDay,
      endDay: window.endDay,
      startDateLabel: formatCareerDate(window.startDay, seasonYear),
      endDateLabel: formatCareerDate(window.endDay, seasonYear),
      deadlineStartDay,
      deadlineDateLabel: formatCareerDate(window.endDay, seasonYear),
      status,
      statusLabel,
      daysRemaining,
      daysUntilOpen,
    };
  });
}

function resolveSeasonBounds(state: GameState, matches: SeasonCalendarMatch[]): {
  firstDay: number;
  lastDay: number;
} {
  const lastWindowDay = SEASON_TRANSFER_WINDOWS[SEASON_TRANSFER_WINDOWS.length - 1].endDay;
  let lastMatchDay = 1;
  let firstMatchDay = Number.POSITIVE_INFINITY;
  for (const match of matches) {
    if (match.day > lastMatchDay) lastMatchDay = match.day;
    if (match.day < firstMatchDay) firstMatchDay = match.day;
  }
  const firstDay = 1;
  const lastDay = Math.max(lastWindowDay, lastMatchDay, state.currentDay, firstMatchDay === Number.POSITIVE_INFINITY ? 1 : firstMatchDay);
  return { firstDay, lastDay };
}

function buildMonthGrid(
  year: number,
  monthIndex: number,
  seasonYear: number,
  currentDay: number,
  matchesByDay: Map<number, SeasonCalendarMatch[]>
): SeasonCalendarMonth {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const leadingEmpty = firstOfMonth.getUTCDay();
  const cells: SeasonCalendarDayCell[] = [];

  for (let i = 0; i < leadingEmpty; i++) {
    cells.push({
      key: `pad-start-${year}-${monthIndex}-${i}`,
      seasonDay: null,
      dayOfMonth: null,
      inCurrentMonth: false,
      isToday: false,
      isPast: false,
      isTransferWindow: false,
      isDeadline: false,
      matches: [],
    });
  }

  for (let dayOfMonth = 1; dayOfMonth <= daysInMonth; dayOfMonth++) {
    const date = new Date(Date.UTC(year, monthIndex, dayOfMonth));
    const seasonDay = utcDateToCareerDay(date, seasonYear);
    const inSeason = seasonDay >= 1;
    const window = inSeason ? findTransferWindowForDay(seasonDay) : null;
    const isDeadline = Boolean(window && seasonDay >= window.endDay - 3 && seasonDay <= window.endDay);
    cells.push({
      key: `day-${year}-${monthIndex}-${dayOfMonth}`,
      seasonDay: inSeason ? seasonDay : null,
      dayOfMonth,
      inCurrentMonth: true,
      isToday: inSeason && seasonDay === currentDay,
      isPast: inSeason ? seasonDay < currentDay : date.getTime() < careerDayToUtcDate(currentDay, seasonYear).getTime(),
      isTransferWindow: Boolean(window),
      isDeadline,
      matches: inSeason ? matchesByDay.get(seasonDay) ?? [] : [],
    });
  }

  while (cells.length % 7 !== 0) {
    const i = cells.length;
    cells.push({
      key: `pad-end-${year}-${monthIndex}-${i}`,
      seasonDay: null,
      dayOfMonth: null,
      inCurrentMonth: false,
      isToday: false,
      isPast: false,
      isTransferWindow: false,
      isDeadline: false,
      matches: [],
    });
  }

  const weeks: SeasonCalendarDayCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return {
    year,
    monthIndex,
    label: `${MONTH_LABELS_PT[monthIndex]} ${year}`,
    weeks,
  };
}

export function projectSeasonCalendar(state: GameState): SeasonCalendarProjection {
  const fixtures = collectClubFixtures(state, state.userClubId);
  const matches = fixtures.map((fixture) => toSeasonMatch(state, fixture, state.userClubId));
  const matchesByDay = new Map<number, SeasonCalendarMatch[]>();
  for (const match of matches) {
    const bucket = matchesByDay.get(match.day) ?? [];
    bucket.push(match);
    matchesByDay.set(match.day, bucket);
  }

  const { firstDay, lastDay } = resolveSeasonBounds(state, matches);
  const startParts = getCareerDateParts(firstDay, state.seasonYear);
  const endParts = getCareerDateParts(lastDay, state.seasonYear);

  const months: SeasonCalendarMonth[] = [];
  let year = startParts.year;
  let monthIndex = startParts.monthIndex;
  while (year < endParts.year || (year === endParts.year && monthIndex <= endParts.monthIndex)) {
    months.push(buildMonthGrid(year, monthIndex, state.seasonYear, state.currentDay, matchesByDay));
    monthIndex += 1;
    if (monthIndex > 11) {
      monthIndex = 0;
      year += 1;
    }
  }

  const currentParts = getCareerDateParts(Math.max(1, state.currentDay), state.seasonYear);
  const currentMonthIndex = Math.max(
    0,
    months.findIndex(
      (month) => month.year === currentParts.year && month.monthIndex === currentParts.monthIndex
    )
  );

  return {
    seasonYear: state.seasonYear,
    currentDay: state.currentDay,
    currentDateLabel: formatCareerDate(state.currentDay, state.seasonYear),
    firstDay,
    lastDay,
    weekdayLabels: WEEKDAY_LABELS_PT,
    upcomingMatches: listUpcomingUserMatches(state, 5),
    transferWindows: listSeasonTransferWindows(state.seasonYear, state.currentDay),
    months,
    currentMonthIndex: currentMonthIndex < 0 ? 0 : currentMonthIndex,
  };
}
