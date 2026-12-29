import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import { getDismissalOffers, isCoachDismissed } from './coachEmployment';
import { acceptDismissalOffer } from './managerMarketEngine';
import { takeClubCredit } from './clubFinanceCycle';
import {
  advanceDay,
  advanceToMatchdaySmart,
  advanceToNextEventSmart,
  getUserClub,
  simulateCurrentRound,
  startNextSeason,
  upgradeClubFacility,
} from './simulationLoop';
import { listRecentUserMatches } from './recentMatchHistory';
import { listUpcomingUserMatches, projectSeasonCalendar } from './seasonCalendar';
import { conversationSceneDay, weeklyPayroll } from './seasonContinuity';
import { createNewGameState, formatCareerDate } from './worldGenerator';
import { validateGameWorld } from './worldValidator';
import { advanceYouthScoutingDay, startYouthScoutingMission } from './youthScoutingNetwork';

function makeCareer(seed = 2026) {
  return createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Técnico Encadeado', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

function playSeason(state: ReturnType<typeof makeCareer>) {
  let next = state;
  let guard = 0;
  while (!next.seasonFinished && guard < 160) {
    guard += 1;
    next = advanceToMatchdaySmart(next).state;
    if (next.seasonFinished) break;
    const rng = createSeededRng(next.seasonYear * 10000 + guard * 37);
    next = simulateCurrentRound(next, () => rng.next());
    if (isCoachDismissed(next)) {
      const hired = acceptDismissalOffer(next, getDismissalOffers(next)[0].id);
      assert.equal(hired.error, undefined);
      next = hired.state;
    }
  }
  return next;
}

test('season rollover inherits squad, construction and unpaid debt into the next year', () => {
  let state = makeCareer(2026);
  const upgraded = upgradeClubFacility(state, 'stadiumLevel');
  assert.equal(upgraded.error, undefined);
  state = upgraded.state;
  for (let day = 0; day < 14; day++) {
    state = advanceDay(state);
  }
  assert.equal(getUserClub(state).stadiumWork ?? null, null);
  const credited = takeClubCredit(state, 2_400_000);
  assert.equal(credited.error, undefined);
  state = credited.state;

  const before = getUserClub(state);
  const squadIds = before.players.filter((player) => player.contractYears > 1).map((player) => player.id);
  assert.ok(squadIds.length > 0);
  const youthIds = before.youthAcademy.map((player) => player.id);
  const debtBefore = before.debt ?? 0;
  const capBefore = before.stadiumCapacity;
  const stadiumLevelBefore = before.facilities?.stadiumLevel;
  const ticketBefore = before.ticketPrice;
  const staffIds = (before.staff ?? []).map((member) => member.id);

  state = {
    ...state,
    fixtures: state.fixtures.map((fixture, idx) => ({
      ...fixture,
      played: true,
      homeGoals: (idx % 3) + 1,
      awayGoals: idx % 2,
    })),
    seasonFinished: true,
    loanOffers: [
      {
        id: 'loan-offer-stale',
        playerId: before.players[0].id,
        playerName: before.players[0].name,
        fromClubName: 'Clube Antigo',
        fromClubShort: 'ANT',
        country: 'Brasil',
        tierLabel: 'Série A',
        wageSharePct: 50,
        loanFee: 100_000,
        weeks: 8,
        expiresDay: 210,
      },
    ],
  };

  const next = startNextSeason(state);
  const after = getUserClub(next);
  const inherited = after.players.filter((player) => squadIds.includes(player.id));
  const youthInherited = after.youthAcademy.filter((player) => youthIds.includes(player.id));

  assert.equal(next.seasonYear, 2027);
  assert.equal(next.currentDay, 1);
  assert.equal(next.seasonFinished, false);
  assert.equal(after.debt, debtBefore);
  assert.equal(after.stadiumCapacity, capBefore);
  assert.equal(after.facilities?.stadiumLevel, stadiumLevelBefore);
  assert.equal(after.ticketPrice, ticketBefore);
  assert.deepEqual(
    (after.staff ?? []).map((member) => member.id),
    staffIds,
  );
  assert.equal(inherited.length, squadIds.length);
  assert.ok(inherited.every((player) => player.age === before.players.find((old) => old.id === player.id)!.age + 1));
  assert.equal(youthInherited.length, youthIds.length);
  assert.ok(after.weeklyWageBudget >= weeklyPayroll(after.players));
  assert.equal((next.loanOffers ?? []).length, 0);
  assert.ok((next.socialFeed ?? []).length > 0);
  assert.ok((next.socialFeed ?? []).every((post) => post.day === 1));
  assert.equal(next.clubHistory?.[after.id]?.seasons.length, 1);
  assert.ok(next.news.some((item) => item.title.includes('Temporada 2027 aberta')));
  assert.ok(
    next.news.some((item) => item.body.includes('dívida') || item.title.includes('dívida') || item.title.includes(after.shortName)),
    'a abertura da temporada seguinte precisa manter notícias derivadas do clube',
  );
  const calendar = projectSeasonCalendar(next);
  assert.equal(calendar.seasonYear, 2027);
  assert.ok(calendar.months.length > 0);
  assert.ok(listUpcomingUserMatches(next).length > 0);
  assert.equal(listRecentUserMatches(next).length, 0);
  assert.equal(validateGameWorld(next).valid, true);
});

test('active youth scouting continues after the calendar resets for a new season', () => {
  let state = makeCareer(77);
  const started = startYouthScoutingMission(state, 'sudeste_metropolitano');
  assert.equal(started.error, undefined);
  state = started.state;
  state = {
    ...state,
    currentDay: 196,
    fixtures: state.fixtures.map((fixture) => ({ ...fixture, played: true, homeGoals: 1, awayGoals: 0 })),
    seasonFinished: true,
    youthScoutAssignments: (state.youthScoutAssignments ?? []).map((assignment) => ({
      ...assignment,
      lastProcessedDay: 196,
      progressDays: 1,
    })),
  };

  const next = startNextSeason(state);
  const assignment = next.youthScoutAssignments?.[0];
  assert.ok(assignment);
  assert.equal(assignment.status, 'active');
  assert.equal(assignment.lastProcessedDay, 0);

  const advanced = advanceYouthScoutingDay(advanceDay(next));
  const progressed = advanced.youthScoutAssignments?.[0];
  assert.ok(progressed);
  assert.ok(progressed.progressDays > 1, 'missão herdada precisa avançar no dia 2 da nova temporada');
});

test('two chained seasons keep debt, history and a playable calendar', () => {
  let state = makeCareer(20261228);
  state = takeClubCredit(state, 1_800_000).state;
  const openingDebt = getUserClub(state).debt ?? 0;
  assert.ok(openingDebt >= 1_800_000);

  state = playSeason(state);
  assert.equal(state.seasonFinished, true);
  assert.equal(state.seasonYear, 2026);
  const debtAfterSeason = getUserClub(state).debt ?? 0;
  assert.ok(debtAfterSeason > 0, 'dívida não amortizada precisa chegar ao fim da temporada');

  state = startNextSeason(state);
  assert.equal(state.seasonYear, 2027);
  assert.equal(getUserClub(state).debt, debtAfterSeason);
  assert.equal(state.clubHistory?.[state.userClubId]?.seasons[0]?.season, 2026);
  assert.ok(state.fixtures.some((fixture) => !fixture.played));
  assert.equal(listRecentUserMatches(state).length, 0);
  assert.equal(validateGameWorld(state).valid, true);

  state = playSeason(state);
  assert.equal(state.seasonFinished, true);
  assert.equal(state.seasonYear, 2027);
  const debtAfterSecondSeason = getUserClub(state).debt ?? 0;
  assert.ok(debtAfterSecondSeason > 0);

  state = startNextSeason(state);
  assert.equal(state.seasonYear, 2028);
  assert.equal(state.clubHistory?.[state.userClubId]?.seasons.length, 2);
  assert.equal(getUserClub(state).debt, debtAfterSecondSeason);
  assert.equal(validateGameWorld(state).valid, true);
});

test('season rollover clears inherited sacking alert so Continuar can advance', () => {
  let state = makeCareer(2027);
  const club = getUserClub(state);
  state = {
    ...state,
    fixtures: state.fixtures.map((fixture) => ({
      ...fixture,
      played: true,
      homeGoals: 0,
      awayGoals: 1,
    })),
    seasonFinished: true,
    boardConfidence: 5,
    boardAlertActive: true,
    sackedAlert: {
      clubName: club.name,
      reason: 'A diretoria comunicou rompimento de confiança e liberou você para negociar com outros clubes imediatamente.',
      day: 300,
    },
  };

  const next = startNextSeason(state);
  assert.equal(next.seasonYear, 2027);
  assert.equal(next.boardAlertActive, false);
  assert.equal(next.sackedAlert, null);
  assert.ok(next.boardConfidence >= 62);

  const advanced = advanceToNextEventSmart({
    ...next,
    pendingPress: null,
    pendingScene: null,
    conversations: [],
  });
  assert.notEqual(advanced.trigger, 'decisao_diretoria');
  assert.ok(advanced.daysAdvanced > 0 || advanced.trigger === 'jogo' || advanced.trigger === 'coletiva' || advanced.trigger === 'evento_carreira');

  const leftover = advanceToNextEventSmart({
    ...next,
    pendingPress: null,
    pendingScene: null,
    conversations: [],
    sackedAlert: {
      clubName: club.name,
      reason: 'alerta herdado',
      day: 300,
    },
  });
  assert.notEqual(leftover.trigger, 'decisao_diretoria');
  assert.equal(leftover.state.sackedAlert, null);

  const crisis = advanceToMatchdaySmart({
    ...next,
    pendingPress: null,
    pendingScene: null,
    conversations: [],
    boardConfidence: 8,
    boardAlertActive: true,
    sackedAlert: {
      clubName: club.name,
      reason: 'crise atual',
      day: next.currentDay,
    },
  });
  assert.equal(crisis.trigger, 'decisao_diretoria');
  assert.equal(crisis.daysAdvanced, 0);
});

test('season rollover releases expired contracts, decrements the rest and restamps inherited conversations', () => {
  let state = makeCareer(3030);
  const club = getUserClub(state);
  const seniors = [...club.players].sort((a, b) => a.age - b.age);
  const expiring = seniors[0];
  const longer = seniors[1];
  state = {
    ...state,
    fixtures: state.fixtures.map((fixture) => ({
      ...fixture,
      played: true,
      homeGoals: 1,
      awayGoals: 0,
    })),
    seasonFinished: true,
    currentDay: 124,
    clubs: state.clubs.map((item) =>
      item.id === club.id
        ? {
            ...item,
            players: item.players.map((player) =>
              player.id === expiring.id
                ? { ...player, contractYears: 1 }
                : player.id === longer.id
                  ? { ...player, contractYears: 3 }
                  : player,
            ),
          }
        : item,
    ),
    conversations: [
      {
        id: `conv-${longer.id}-late`,
        day: 124,
        seasonYear: 2026,
        playerId: longer.id,
        playerName: longer.name,
        topic: 'minutos',
        message: 'Preciso conversar',
        resolved: false,
      },
    ],
  };

  const next = startNextSeason(state);
  const after = getUserClub(next);
  const inheritedExpiring = after.players.find((player) => player.id === expiring.id);
  const inheritedLonger = after.players.find((player) => player.id === longer.id);
  assert.equal(inheritedExpiring, undefined, 'o atleta com contrato vencido deixa o elenco');
  assert.ok(next.freeAgents.some((player) => player.id === expiring.id));
  assert.ok(inheritedLonger, 'o atleta com contrato vigente segue no elenco');
  assert.equal(inheritedLonger!.contractYears, 2);

  const inheritedConv = (next.conversations ?? []).find((conversation) => conversation.id === `conv-${longer.id}-late`);
  assert.ok(inheritedConv);
  assert.equal(inheritedConv!.seasonYear, 2027);
  assert.equal(inheritedConv!.day, 1);
  assert.equal(conversationSceneDay(inheritedConv!, next), 1);
  assert.match(formatCareerDate(conversationSceneDay(inheritedConv!, next), next.seasonYear), /Jan 2027/);
});
