import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededRng,
  runMatchSimulation,
  selectOpponentLineup,
  evaluateLiveCoachAdjustment,
  evaluateTransferNegotiation,
  findTopTransferTargets,
  evaluateBoardConfidence,
  evaluateMonthlyPlayerDevelopment,
  updatePlayerMoraleAndTracker,
  generateContextualMediaStory,
  runDailySimulationCycle,
  handleSimWorkerRequest,
} from '../index';
import { buildCalibrationClub, runCalibrationSuite } from './calibrate';

test('deterministic RNG produces identical match outcomes for identical seeds and inputs', () => {
  const home = buildCalibrationClub(1, 80, 'ofensivo', 100);
  const away = buildCalibrationClub(2, 76, 'reativo', 200);
  const fix = {
    id: 'det-1',
    round: 1,
    day: 3,
    homeClubId: home.id,
    awayClubId: away.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };

  const resA = runMatchSimulation(fix, home, away, { seed: 98765 });
  const resB = runMatchSimulation(fix, home, away, { seed: 98765 });

  assert.equal(resA.fixture.homeGoals, resB.fixture.homeGoals);
  assert.equal(resA.fixture.awayGoals, resB.fixture.awayGoals);
  assert.deepEqual(resA.fixture.events, resB.fixture.events);
  assert.deepEqual(resA.reasons, resB.reasons);
  assert.ok(resA.reasons.length > 0);
});

test('selectOpponentLineup never fields injured or suspended players and rests <70 stamina when possible', () => {
  const club = buildCalibrationClub(3, 78, 'equilibrado', 333);
  const originalStarter0 = club.startingIds[1]; // outfield starter
  const originalStarter1 = club.startingIds[2];
  const originalStarter2 = club.startingIds[3];

  club.players = club.players.map((p) => {
    if (p.id === originalStarter0) return { ...p, injuredDays: 10, status: 'injured' };
    if (p.id === originalStarter1) return { ...p, suspensionMatches: 1, status: 'suspended' };
    if (p.id === originalStarter2) return { ...p, stamina: 58 };
    return p;
  });

  const plan = selectOpponentLineup(club);
  assert.equal(plan.value.startingIds.length, 11);
  assert.ok(!plan.value.startingIds.includes(originalStarter0), 'Injured player must not start');
  assert.ok(!plan.value.startingIds.includes(originalStarter1), 'Suspended player must not start');
  assert.ok(!plan.value.startingIds.includes(originalStarter2), 'Fatigued player <70 should be rested');
  assert.ok(plan.reasons.length > 0);
});

test('opponent coach reacts after 60m losing, 75m winning, and red card within sub limits', () => {
  const club = buildCalibrationClub(4, 79, 'equilibrado', 444);
  const baseSide = {
    club,
    profile: 'equilibrado' as const,
    tactics: {
      formation: club.formation,
      mentality: 'equilibrada' as const,
      pressing: 'medio' as const,
      tacticalStyle: club.tacticalStyle,
      defensiveLine: 'media' as const,
      tempo: 'medio' as const,
      width: 'normal' as const,
    },
    onPitchIds: [...club.startingIds],
    benchIds: club.players.filter((p) => !club.startingIds.includes(p.id)).map((p) => p.id),
    staminaById: Object.fromEntries(club.players.map((p, i) => [p.id, i === 6 ? 50 : 82])),
    yellowCardedIds: new Set<string>(),
    redCardedIds: new Set<string>(),
    subsUsed: 0,
    subStopsUsed: 0,
    maxSubs: 5,
    maxSubStops: 3,
  };

  // Losing at 65'
  const losingAdj = evaluateLiveCoachAdjustment(baseSide, 65, -1, 'periodic');
  assert.equal(losingAdj.value.nextTactics.mentality, 'ofensiva');
  assert.ok(losingAdj.value.substitutions.length >= 1);
  assert.ok(losingAdj.reasons.length >= 1);

  // Winning at 78'
  const winningAdj = evaluateLiveCoachAdjustment(baseSide, 78, 1, 'periodic');
  assert.equal(winningAdj.value.nextTactics.mentality, 'defensiva');
  assert.ok(winningAdj.value.substitutions.length >= 1);

  // Red card adjustment
  const redSide = {
    ...baseSide,
    redCardedIds: new Set([club.startingIds[10]]),
  };
  const redAdj = evaluateLiveCoachAdjustment(redSide, 42, 0, 'red_card');
  assert.equal(redAdj.value.nextTactics.mentality, 'defensiva');
  assert.ok(redAdj.reasons.some((r) => r.includes('um a menos') || r.includes('expulsão')));
});

test('transfer negotiation supports accept, counter-offer (80%-100% of min), reject (<80%), and 3-round cap', () => {
  const buyer = buildCalibrationClub(5, 82, 'ofensivo', 501);
  const seller = buildCalibrationClub(6, 74, 'formador', 502);
  const target = seller.players.find((p) => p.importance !== 'Pilar' && !seller.startingIds.includes(p.id)) ?? seller.players[15];

  const probe = evaluateTransferNegotiation({
    buyerClub: buyer,
    buyerRank: 2,
    sellerClub: seller,
    player: target,
    offerAmount: target.marketValue * 2,
    round: 1,
  });
  const minPrice = probe.value.sellerMinPrice;

  // Lowball < 80% rejected
  const lowball = evaluateTransferNegotiation({
    buyerClub: buyer,
    buyerRank: 2,
    sellerClub: seller,
    player: target,
    offerAmount: Math.round(minPrice * 0.65),
    round: 1,
  });
  assert.equal(lowball.value.outcome, 'rejected');

  // Counter-offer between 80% and 99%
  const mid = evaluateTransferNegotiation({
    buyerClub: buyer,
    buyerRank: 2,
    sellerClub: seller,
    player: target,
    offerAmount: Math.round(minPrice * 0.88),
    round: 1,
  });
  assert.equal(mid.value.outcome, 'counter');
  assert.ok((mid.value.counterOffer ?? 0) >= minPrice);

  // Round > 3 rejected
  const expired = evaluateTransferNegotiation({
    buyerClub: buyer,
    buyerRank: 2,
    sellerClub: seller,
    player: target,
    offerAmount: minPrice + 100_000,
    round: 4,
  });
  assert.equal(expired.value.outcome, 'rejected');

  // Valid accepted offer
  const ok = evaluateTransferNegotiation({
    buyerClub: buyer,
    buyerRank: 2,
    sellerClub: seller,
    player: target,
    offerAmount: minPrice + 50_000,
    round: 2,
  });
  assert.equal(ok.value.outcome, 'accepted');

  // Needs & targets finder ranks candidates with non-empty reasons
  const scout = findTopTransferTargets(buyer, [buyer, seller], [], 5);
  assert.ok(scout.value.length > 0);
  assert.ok(scout.value[0].reasons.length > 0);
});

test('board alerts (<35), 3-match ultimatum (<20), media 30-day dedup, morale tracker, and development work cleanly', () => {
  const club = buildCalibrationClub(7, 80, 'equilibrado', 701);
  const weakOpp = buildCalibrationClub(8, 70, 'reativo', 702);

  // Board alert & ultimatum progression
  const alertEval = evaluateBoardConfidence({
    club,
    opponent: weakOpp,
    isHome: true,
    goalsFor: 0,
    goalsAgainst: 2,
    currentRank: 15,
    targetRankMax: 4,
    previousConfidence: 39,
    ultimatumRemaining: null,
  });
  assert.equal(alertEval.value.alertActive, true);
  assert.ok(alertEval.value.confidence < 35);

  const ultStart = evaluateBoardConfidence({
    club,
    opponent: weakOpp,
    isHome: true,
    goalsFor: 0,
    goalsAgainst: 2,
    currentRank: 16,
    targetRankMax: 4,
    previousConfidence: 22,
    ultimatumRemaining: null,
  });
  assert.equal(ultStart.value.ultimatumRemaining, 3);

  const ultFail = evaluateBoardConfidence({
    club,
    opponent: weakOpp,
    isHome: true,
    goalsFor: 0,
    goalsAgainst: 1,
    currentRank: 17,
    targetRankMax: 4,
    previousConfidence: 15,
    ultimatumRemaining: 1,
  });
  assert.equal(ultFail.value.fired, true);

  // 30-day media template deduplication
  const firstStory = generateContextualMediaStory({
    currentDay: 12,
    coachName: 'Carlos',
    clubName: club.name,
    clubShort: club.shortName,
    oppName: weakOpp.name,
    oppShort: weakOpp.shortName,
    round: 3,
    rank: 2,
    won: true,
    lost: false,
    drew: false,
    goalsFor: 2,
    goalsAgainst: 0,
    streakWins: 3,
    streakLosses: 0,
    boardConfidence: 80,
    supporterConfidence: 78,
    starPlayerName: club.players[20].name,
    recentMediaHistory: [],
  });
  const secondStory = generateContextualMediaStory({
    currentDay: 20,
    coachName: 'Carlos',
    clubName: club.name,
    clubShort: club.shortName,
    oppName: weakOpp.name,
    oppShort: weakOpp.shortName,
    round: 5,
    rank: 2,
    won: true,
    lost: false,
    drew: false,
    goalsFor: 1,
    goalsAgainst: 0,
    streakWins: 4,
    streakLosses: 0,
    boardConfidence: 82,
    supporterConfidence: 80,
    starPlayerName: club.players[20].name,
    recentMediaHistory: [{ key: firstStory.value.templateKey, day: 12 }],
  });
  assert.notEqual(firstStory.value.templateKey, secondStory.value.templateKey);

  // Low morale < 35 for 21 days triggers player conversation
  let player = { ...club.players[15], morale: 28, moralLowDays: 20 };
  const moraleRes = updatePlayerMoraleAndTracker({
    player,
    matchDelta: 0,
    playedRecently: false,
    clubAvgWage: 25_000,
  });
  assert.equal(moraleRes.value.needsConversation, true);

  // Young player respects potential cap
  const rng = createSeededRng(777);
  let youngster = { ...club.players[15], age: 19, overall: 78, potential: 79, appearances: 20 };
  for (let m = 0; m < 12; m++) {
    youngster = evaluateMonthlyPlayerDevelopment(youngster, 85, 'base', rng).value;
  }
  assert.ok(youngster.overall <= youngster.potential);
  assert.ok((youngster.developmentHistory ?? []).length <= 8);
  if (youngster.overall > 78) {
    assert.ok((youngster.developmentHistory ?? []).some((entry) => entry.delta > 0));
  }

  // Day loop stops when user has pending decision & executes phases in order
  const stopped = runDailySimulationCycle(
    {
      currentDay: 5,
      userClubId: club.id,
      trainingFocus: 'tatico',
      clubs: [club, weakOpp],
      fixtures: [],
      freeAgents: [],
      hasPendingPress: true,
      hasPendingScene: false,
      hasUnresolvedUrgentConversation: false,
    },
    rng
  );
  assert.equal(stopped.value.stoppedForDecision, true);
  assert.equal(stopped.value.nextDay, 5);

  const ran = runDailySimulationCycle(
    {
      currentDay: 6,
      userClubId: club.id,
      trainingFocus: 'tatico',
      clubs: [club, weakOpp],
      fixtures: [],
      freeAgents: [],
      hasPendingPress: false,
      hasPendingScene: false,
      hasUnresolvedUrgentConversation: false,
    },
    rng
  );
  assert.equal(ran.value.nextDay, 7);
  assert.deepEqual(ran.value.phasesExecuted, [
    'recuperacao',
    'treino',
    'lesoes',
    'mercado',
    'mensagens',
    'partidas',
    'financas',
    'salvar',
  ]);

  // Worker dispatcher handles SIMULATE_MATCH deterministically
  const workerRes = handleSimWorkerRequest({
    id: 'w1',
    type: 'SIMULATE_MATCH',
    payload: {
      fixture: {
        id: 'wf1',
        round: 1,
        day: 3,
        homeClubId: club.id,
        awayClubId: weakOpp.id,
        played: false,
        homeGoals: null,
        awayGoals: null,
        events: [],
        stats: null,
      },
      homeClub: club,
      awayClub: weakOpp,
      options: { seed: 4242 },
    },
  });
  assert.equal(workerRes.ok, true);
});

test('10,000-match and 10-season calibration hits all football and economy targets', () => {
  const report = runCalibrationSuite({ matches: 10_000, seasons: 10, seed: 202607 });
  console.log('Calibration summary:', report);

  assert.ok(
    report.avgGoalsPerMatch >= 2.2 && report.avgGoalsPerMatch <= 2.7,
    `avgGoalsPerMatch=${report.avgGoalsPerMatch} outside [2.2, 2.7]`
  );
  assert.ok(
    report.homeWinRate >= 45 && report.homeWinRate <= 52,
    `homeWinRate=${report.homeWinRate}% outside [45%, 52%]`
  );
  assert.equal(report.bankruptClubsCount, 0, 'No mass bankruptcies allowed');
  assert.ok(report.minSquadSizeObserved >= 22, `Min squad ${report.minSquadSizeObserved} < 22`);
  assert.ok(report.maxSquadSizeObserved <= 35, `Max squad ${report.maxSquadSizeObserved} > 35`);
  assert.ok(
    Math.abs(report.finalAvgOverall - report.initialAvgOverall) <= 3.0,
    `OVR drift too large: ${report.initialAvgOverall} -> ${report.finalAvgOverall}`
  );
  assert.equal(
    report.injuredOrSuspendedStartersDetected,
    0,
    'Injured or suspended player started a match'
  );
});
