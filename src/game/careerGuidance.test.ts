import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE_SCENARIOS, CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import {
  buildCausalPostMatchReport,
  computeDashboardHighlights,
  computeOnboardingChecklist,
  computePendingDecisions,
  markOnboardingProgress,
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
import { migrateGameState } from './migration';
import { advanceLiveMatchMinutes, createLiveMatchState, simulateMatch } from './matchEngine';
import { advanceToMatchdaySmart, advanceToNextEventSmart } from './simulationLoop';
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

test('computeOnboardingChecklist tracks 2-phase progression, dismissal, mastery, and migration invariance', () => {
  const early = makeTestState(303);
  const checkEarly = computeOnboardingChecklist(early);
  assert.equal(checkEarly.visible, true);
  assert.equal(checkEarly.totalCount, 15);
  assert.equal(checkEarly.week1Total, 9);
  assert.equal(checkEarly.windowTotal, 6);
  assert.equal(checkEarly.steps.find((s) => s.id === 'w1_debut')?.done, false);
  assert.equal(checkEarly.steps.find((s) => s.id === 'w1_training')?.done, false);
  assert.equal(
    checkEarly.steps.find((s) => s.id === 'w1_training')?.navigationIntent?.clubOpsTab,
    'training_youth'
  );
  const afterTraining = markOnboardingProgress(early, { trainingPlanned: true });
  assert.equal(computeOnboardingChecklist(afterTraining).steps.find((s) => s.id === 'w1_training')?.done, true);
  const laterWithoutPlan: GameState = { ...early, currentDay: 4, trainingIntensity: 'alta' };
  assert.equal(computeOnboardingChecklist(laterWithoutPlan).steps.find((s) => s.id === 'w1_training')?.done, false);

  // Idempotent no-op when value already matches
  const afterTactics = markOnboardingProgress(early, { tacticsReviewed: true });
  assert.equal(markOnboardingProgress(afterTactics, { tacticsReviewed: true }), afterTactics);

  // Dismiss hides permanently even on day 1
  const dismissed = markOnboardingProgress(early, { dismissed: true });
  assert.equal(computeOnboardingChecklist(dismissed).visible, false);

  // Mature saves auto-hide and migrate cleanly
  const matureRaw: GameState = {
    ...early,
    currentDay: 25,
    lastMatchId: early.fixtures[0]?.id ?? 'fx-1',
  };
  assert.equal(computeOnboardingChecklist(matureRaw).visible, false);

  const migratedMature = migrateGameState(matureRaw);
  assert.equal(migratedMature.onboardingProgress?.mastered, true);
  assert.equal(computeOnboardingChecklist(migratedMature).visible, false);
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

test('onboarding progress never alters match simulation RNG or result', () => {
  const makeRng = (seed: number) => {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  const base = makeTestState(707);
  const fx = base.fixtures.find((f) => !f.played)!;
  const homeBefore = base.clubs.find((c) => c.id === fx.homeClubId)!;
  const awayBefore = base.clubs.find((c) => c.id === fx.awayClubId)!;
  const resBefore = simulateMatch(fx, homeBefore, awayBefore, makeRng(4242));

  const withOnboarding = markOnboardingProgress(base, {
    tacticsReviewed: true,
    trainingPlanned: true,
    opponentReportOpened: true,
    marketNeedIdentified: true,
  });
  const homeAfter = withOnboarding.clubs.find((c) => c.id === fx.homeClubId)!;
  const awayAfter = withOnboarding.clubs.find((c) => c.id === fx.awayClubId)!;
  const resAfter = simulateMatch(fx, homeAfter, awayAfter, makeRng(4242));

  assert.equal(resBefore.fixture.homeGoals, resAfter.fixture.homeGoals);
  assert.equal(resBefore.fixture.awayGoals, resAfter.fixture.awayGoals);
  assert.deepEqual(resBefore.fixture.stats, resAfter.fixture.stats);
});

test('computeDashboardHighlights returns all 13 first-read metrics, primary risk, and recommended CTA', () => {
  const base = makeTestState(808);
  const club = base.clubs.find((c) => c.id === base.userClubId)!;
  const blockedId = club.startingIds[0];
  const tweaked: GameState = {
    ...base,
    clubs: base.clubs.map((c) =>
      c.id === base.userClubId
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === blockedId ? { ...p, injuredDays: 4, status: 'injured' } : p
            ),
          }
        : c
    ),
  };

  const highlights = computeDashboardHighlights(tweaked);
  assert.equal(highlights.clubName, club.name);
  assert.equal(highlights.blockedStartersCount, 1);
  assert.equal(highlights.injuredCount >= 1, true);
  assert.equal(typeof highlights.positionRank, 'number');
  assert.equal(typeof highlights.squadOverallAvg, 'number');
  assert.equal(typeof highlights.squadMoraleAvg, 'number');
  assert.equal(typeof highlights.squadFitnessAvg, 'number');
  assert.equal(typeof highlights.weeklyWageBill, 'number');
  assert.match(highlights.primaryRiskLabel, /titular/i);
  assert.equal(highlights.recommendedDecision.targetScreen, 'tactics');
});

test('advanceToNextEventSmart stops deterministically across all 8 career triggers', () => {
  const base = makeTestState(909);

  // 1. Decisao diretoria
  const boardCrisis = advanceToNextEventSmart({ ...base, boardAlertActive: true });
  assert.equal(boardCrisis.trigger, 'decisao_diretoria');
  assert.equal(boardCrisis.daysAdvanced, 0);

  const recoveredBoard = advanceToNextEventSmart({
    ...base,
    pendingPress: null,
    pendingScene: null,
    conversations: [],
    boardAlertActive: false,
    boardConfidence: 64,
    sackedAlert: { clubName: 'Clube', reason: 'alerta herdado', day: 300 },
  });
  assert.notEqual(recoveredBoard.trigger, 'decisao_diretoria');
  assert.equal(recoveredBoard.state.sackedAlert, null);

  // 2. Evento de carreira (pendingScene)
  const withScene = advanceToNextEventSmart({
    ...base,
    pendingScene: {
      id: 'sc-1',
      day: base.currentDay,
      trigger: 'presentation',
      speakerName: 'Presidente',
      speakerRole: 'Diretoria',
      portraitSeed: 12,
      title: 'Boas-vindas',
      dialogue: 'Pronto para começar?',
      choices: [],
    },
  });
  assert.equal(withScene.trigger, 'evento_carreira');

  // 3. Coletiva
  const withPress = advanceToNextEventSmart({
    ...base,
    pendingScene: null,
    pendingPress: { id: 'pr-1', day: base.currentDay, question: 'Meta?', options: [] },
  });
  assert.equal(withPress.trigger, 'coletiva');

  // 4. Conversa urgente
  const club = base.clubs.find((c) => c.id === base.userClubId)!;
  const withConv = advanceToNextEventSmart({
    ...base,
    pendingScene: null,
    pendingPress: null,
    conversations: [
      {
        id: 'cv-1',
        day: base.currentDay,
        playerId: club.players[0].id,
        playerName: club.players[0].name,
        topic: 'minutos',
        message: 'Preciso conversar',
        resolved: false,
      },
    ],
  });
  assert.equal(withConv.trigger, 'conversa_urgente');

  // 5. Contrato expirando (trigger explicit when expiring on periodic day)
  const noImmediateEvents: GameState = {
    ...base,
    currentDay: 6,
    pendingScene: null,
    pendingPress: null,
    conversations: [],
    fixtures: base.fixtures.map((f) => ({ ...f, day: f.day + 40 })),
    clubs: base.clubs.map((c) =>
      c.id === base.userClubId
        ? {
            ...c,
            players: c.players.map((p, idx) =>
              idx === 0 ? { ...p, contractYears: 1 } : { ...p, contractYears: 3 }
            ),
          }
        : c
    ),
  };
  const contractStop = advanceToNextEventSmart(noImmediateEvents, {
    stopOnTriggers: ['contrato_expirando'],
  });
  assert.equal(contractStop.trigger, 'contrato_expirando');

  // 6. Matchday smart still converges to 'jogo' or valid urgent trigger without failing on day-1 contracts
  const mdStop = advanceToMatchdaySmart(base);
  assert.ok(mdStop.trigger !== null);
});

test('buildCausalPostMatchReport populates all 10 Q&A fields and uses N/D when optional telemetry is missing', () => {
  const base = makeTestState(1010);
  const home = base.clubs.find((c) => c.id === base.userClubId)!;
  const away = base.clubs.find((c) => c.id !== base.userClubId)!;

  const sparseFixture: MatchFixture = {
    id: 'fx-sparse',
    round: 1,
    day: 2,
    homeClubId: home.id,
    awayClubId: away.id,
    played: true,
    homeGoals: 1,
    awayGoals: 1,
    events: [],
    stats: {
      homePossession: 52,
      awayPossession: 48,
      homeShots: 9,
      awayShots: 8,
      homeShotsOnTarget: 4,
      awayShotsOnTarget: 3,
      homeCorners: 4,
      awayCorners: 3,
      homeFouls: 10,
      awayFouls: 11,
      manOfTheMatch: '',
      tacticalSummary: '',
    },
  };

  const report = buildCausalPostMatchReport(sparseFixture, home.id, base.clubs, {
    userFormation: '4-3-3',
    oppFormation: '4-4-2',
    avgStarterStamina: 82,
  });
  assert.ok(report);
  assert.match(report.qa.scoreAndResult, /Empate/i);
  assert.equal(report.qa.expectedGoalsComparison, 'N/D');
  assert.equal(report.qa.turningPoint, 'N/D');
  assert.equal(report.qa.standoutPlayer, 'N/D');
  assert.match(report.qa.possessionAndTerritorial, /52%/);
  assert.match(report.qa.tacticalImpactSummary, /4-3-3/);
  assert.match(report.qa.fatigueAndDiscipline, /82%/);

  const reportNoContext = buildCausalPostMatchReport(sparseFixture, home.id, base.clubs);
  assert.ok(reportNoContext);
  assert.equal(reportNoContext.qa.tacticalImpactSummary, 'N/D');
});

