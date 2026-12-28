import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE_SCENARIOS, CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import {
  buildCausalPostMatchReport,
  computeOnboardingChecklist,
  computePendingDecisions,
} from './careerGuidance';
import {
  buildBoardMeetingPresentationEvent,
  buildDerbyPresentationEvent,
  buildSeasonOutcomePresentationEvent,
} from './presentationEvents';
import {
  completePresentationEvent,
  deferPresentationEvent,
  enqueuePresentationEvent,
  peekPresentationEvent,
} from './presentationQueue';
import { advanceLiveMatchMinutes, createLiveMatchState } from './matchEngine';
import type { GameState, MatchFixture } from './types';
import { createNewGameState } from './worldGenerator';

function makeTestState(seed = 101): GameState {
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

test('computePendingDecisions prioritizes blocked starters, matchday, press, and conversations', () => {
  const base = makeTestState(202);
  const club = base.clubs.find((c) => c.id === base.userClubId)!;
  const starterId = club.startingIds[0];

  const modified: GameState = {
    ...base,
    clubs: base.clubs.map((c) =>
      c.id === base.userClubId
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === starterId ? { ...p, injuredDays: 5, status: 'injured' } : p
            ),
          }
        : c
    ),
    pendingPress: {
      id: 'press-1',
      day: base.currentDay,
      question: 'Como vê o próximo jogo?',
      options: [],
    },
    conversations: [
      {
        id: 'conv-1',
        day: base.currentDay,
        playerId: club.players[1].id,
        playerName: club.players[1].name,
        topic: 'minutos',
        message: 'Quero jogar mais.',
        resolved: false,
      },
    ],
  };

  const decisions = computePendingDecisions(modified);
  assert.ok(decisions.length >= 3);
  assert.equal(decisions[0].category, 'tatica');
  assert.equal(decisions[0].priority, 'urgent');
  assert.ok(decisions.some((d) => d.category === 'imprensa' && d.actionKind === 'open_press'));
  assert.ok(decisions.some((d) => d.category === 'vestiario' && d.actionKind === 'open_conversation'));
});

test('computePendingDecisions includes navigation intents for expiring contracts and youth academy', () => {
  const base = makeTestState(255);
  const club = base.clubs.find((c) => c.id === base.userClubId)!;
  const expiringPlayerId = club.startingIds[0];

  const modified: GameState = {
    ...base,
    currentDay: 7,
    promotedYouthCount: 0,
    clubs: base.clubs.map((c) =>
      c.id === base.userClubId
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === expiringPlayerId ? { ...p, contractYears: 1, overall: 78 } : p
            ),
            youthAcademy: [
              {
                ...(c.youthAcademy[0] ?? c.players[0]),
                id: 'y-top-1',
                name: 'Lucas Base',
                shortName: 'Lucas',
                position: 'AM',
                age: 17,
                overall: 64,
                potential: 84,
                weeklyWage: 4000,
              },
            ],
          }
        : c
    ),
  };

  const decisions = computePendingDecisions(modified);
  const contractsDec = decisions.find((d) => d.category === 'contratos');
  const youthDec = decisions.find((d) => d.category === 'base');
  assert.ok(contractsDec);
  assert.equal(contractsDec.navigationIntent?.squadFilter, 'EXPIRING');
  assert.equal(contractsDec.navigationIntent?.squadTab, 'situacao');
  assert.ok(youthDec);
  assert.equal(youthDec.navigationIntent?.clubOpsTab, 'training_youth');
});

test('computeOnboardingChecklist tracks progression, adds training navigationIntent, and hides once mature', () => {
  const early = makeTestState(303);
  const checkEarly = computeOnboardingChecklist(early);
  assert.equal(checkEarly.visible, true);
  assert.equal(checkEarly.totalCount, 4);
  assert.equal(checkEarly.steps.find((s) => s.id === 'debut')?.done, false);
  assert.equal(checkEarly.steps.find((s) => s.id === 'training')?.navigationIntent?.clubOpsTab, 'training_youth');

  const mature: GameState = {
    ...early,
    currentDay: 25,
    lastMatchId: early.fixtures[0]?.id ?? 'fx-1',
  };
  const checkMature = computeOnboardingChecklist(mature);
  assert.equal(checkMature.visible, false);
});

test('buildCausalPostMatchReport explains dominant-xG defeats and emits weekly training/tactical patches', () => {
  const base = makeTestState(404);
  const home = base.clubs.find((c) => c.id === base.userClubId)!;
  const away = base.clubs.find((c) => c.id !== base.userClubId)!;

  const fixture: MatchFixture = {
    id: 'fx-causal-1',
    round: 1,
    day: 2,
    homeClubId: home.id,
    awayClubId: away.id,
    played: true,
    homeGoals: 0,
    awayGoals: 1,
    events: [
      { minute: 82, type: 'goal', clubId: away.id, playerName: away.players[9].name, text: 'Gol tardio!' },
    ],
    stats: {
      homePossession: 61,
      awayPossession: 39,
      homeShots: 16,
      awayShots: 5,
      homeShotsOnTarget: 3,
      awayShotsOnTarget: 3,
      homeCorners: 8,
      awayCorners: 2,
      homeFouls: 9,
      awayFouls: 14,
      homeXG: 2.05,
      awayXG: 0.65,
      manOfTheMatch: away.players[0].name,
      tacticalSummary: 'Domínio territorial sem efetividade.',
    },
  };

  const report = buildCausalPostMatchReport(fixture, home.id, base.clubs);
  assert.ok(report);
  assert.match(report.verdict, /finalização|chances/i);
  assert.ok(report.factors.some((f) => f.impact === 'negative'));
  assert.equal(report.suggestedAction.targetScreen, 'club_ops');
  assert.equal(report.suggestedAction.navigationIntent?.clubOpsTab, 'training_youth');
  assert.equal(report.suggestedAction.trainingPatch?.focus, 'finalizacao');

  const highOppXgLoss: MatchFixture = {
    ...fixture,
    id: 'fx-causal-2',
    homeGoals: 1,
    awayGoals: 3,
    stats: {
      ...fixture.stats!,
      homeXG: 0.9,
      awayXG: 2.15,
      awayShots: 14,
      awayShotsOnTarget: 7,
    },
  };
  const defReport = buildCausalPostMatchReport(highOppXgLoss, home.id, base.clubs);
  assert.ok(defReport);
  assert.equal(defReport.suggestedAction.targetScreen, 'tactics');
  assert.equal(defReport.suggestedAction.tacticalPatch?.defensiveLine, 'baixa');
  assert.equal(defReport.suggestedAction.trainingPatch?.focus, 'defensivo');
});

test('milestone presentation builders and deferPresentationEvent rotate queue cleanly', () => {
  const base = makeTestState(505);
  const club = base.clubs.find((c) => c.id === base.userClubId)!;
  const opp = base.clubs.find((c) => c.id !== base.userClubId)!;

  const derby = buildDerbyPresentationEvent({
    careerId: base.saveId,
    season: base.seasonYear,
    day: base.currentDay,
    clubId: club.id,
    opponentClubId: opp.id,
    clubName: club.name,
    clubShortName: club.shortName,
    clubColors: club.colors,
    opponentName: opp.name,
    opponentShortName: opp.shortName,
    opponentColors: opp.colors,
    competitionName: base.leagueName,
    stageLabel: 'Rodada 1',
  });

  const seasonWon = buildSeasonOutcomePresentationEvent({
    type: 'SeasonWon',
    careerId: base.saveId,
    season: base.seasonYear,
    day: base.currentDay,
    clubId: club.id,
    clubName: club.name,
    clubShortName: club.shortName,
    clubColors: club.colors,
    leagueName: base.leagueName,
    finalRank: 1,
    points: 78,
  });

  const board = buildBoardMeetingPresentationEvent({
    careerId: base.saveId,
    season: base.seasonYear,
    day: base.currentDay,
    clubId: club.id,
    clubName: club.name,
    clubShortName: club.shortName,
    clubColors: club.colors,
    boardConfidence: 34,
    ultimatumRemaining: 2,
  });

  let queueState = enqueuePresentationEvent(base, derby);
  queueState = enqueuePresentationEvent(queueState, seasonWon);
  queueState = enqueuePresentationEvent(queueState, board);

  // Historic priority (SeasonWon) comes first
  assert.equal(peekPresentationEvent(queueState)?.id, seasonWon.id);

  // Defer moves head to the tail without marking completed
  queueState = deferPresentationEvent(queueState, seasonWon.id);
  assert.equal(peekPresentationEvent(queueState)?.id, board.id);

  queueState = completePresentationEvent(queueState, board.id);
  assert.ok(queueState.completedPresentationEventIds?.includes(board.id));
  assert.equal(peekPresentationEvent(queueState)?.id, derby.id);
  assert.ok(CHALLENGE_SCENARIOS.length > 0);
});

test('advanceLiveMatchMinutes tracks origin-to-destination ball vectors and play types', () => {
  const base = makeTestState(606);
  const home = base.clubs[0];
  const away = base.clubs[1];
  const fx: MatchFixture = base.fixtures.find((f) => !f.played) ?? {
    id: 'fx-live-vec',
    round: 1,
    day: 2,
    homeClubId: home.id,
    awayClubId: away.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };
  let snap = createLiveMatchState(fx, home, away, home.id, 777);
  assert.equal(snap.ballOriginX, 50);
  assert.equal(snap.ballOriginY, 50);
  assert.equal(snap.lastPlayType, 'pass');

  for (let m = 1; m <= 10; m++) {
    snap = advanceLiveMatchMinutes(snap, m);
    assert.ok(typeof snap.ballOriginX === 'number' && snap.ballOriginX >= 0 && snap.ballOriginX <= 100);
    assert.ok(typeof snap.ballOriginY === 'number' && snap.ballOriginY >= 0 && snap.ballOriginY <= 100);
    assert.ok(typeof snap.ballX === 'number' && snap.ballX >= 0 && snap.ballX <= 100);
    assert.ok(typeof snap.ballY === 'number' && snap.ballY >= 0 && snap.ballY <= 100);
    assert.ok(['pass', 'shot', 'goal', 'corner', 'save', 'foul'].includes(snap.lastPlayType ?? ''));
  }
});
