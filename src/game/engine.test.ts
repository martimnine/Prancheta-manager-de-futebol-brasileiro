import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStandings,
  evaluateClubTacticalStrength,
  simulateFirstHalf,
  simulateMatch,
  simulateSecondHalf,
} from './matchEngine';
import {
  advanceDay,
  advanceToNextEventSmart,
  answerPlayerConversation,
  answerPressConference,
  skipPlayerConversation,
  skipPressConference,
  buyPlayerFromClub,
  commitLiveUserMatchResult,
  getNextUserFixture,
  getUserClub,
  hireStaffMember,
  loanOutPlayer,
  negotiateTransferOffer,
  promoteYouthPlayer,
  renewPlayerContract,
  renewPlayerContractCustom,
  requestBoardFavor,
  resolveCareerScene,
  scoutNewYouthProspect,
  sellPlayerFromClub,
  simulateCurrentRound,
  simulateQuickFriendly,
  signFreeAgent,
  startNextSeason,
  swapClubPlayersInLineup,
  updateUserTactics,
  upgradeClubFacility,
} from './simulationLoop';
import { CLUB_TEMPLATES } from '../data/seed/clubs';
import {
  createNewGameState,
  getPlayer16Attributes,
  getPositionFitScore,
} from './worldGenerator';

function createRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('createNewGameState builds 20 Série A clubs, 23 players + 5 youth each, and 38 balanced rounds', () => {
  const state = createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Carlos', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 12345,
  });

  assert.equal(state.clubs.length, 32);
  assert.equal(state.clubs.filter((c) => c.leagueId === 'br-serie-a-2026').length, 20);
  assert.equal(state.clubs.filter((c) => c.leagueId === 'br-serie-b-2026').length, 12);
  assert.equal(state.totalRounds, 38);
  assert.equal(state.fixtures.filter((f) => f.competitionId === 'br-serie-a-2026').length, 380);
  assert.equal(state.freeAgents.length, 24);

  const userClub = getUserClub(state);
  assert.equal(userClub.players.length, 23);
  assert.equal(userClub.youthAcademy.length, 5);
  assert.equal(userClub.startingIds.length, 11);
  assert.equal(userClub.mentality, 'ofensiva');
  assert.ok(userClub.captainId);
  assert.ok(userClub.penaltyTakerId);
});

test('10-position fit rewards natural position over out-of-position and GK swaps', () => {
  const state = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    coach: { name: 'Ana', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 99,
  });
  const club = getUserClub(state);
  const gk = club.players.find((p) => p.position === 'GK')!;
  const st = club.players.find((p) => p.position === 'ST')!;

  assert.equal(getPositionFitScore(st, 'ST'), 1.0);
  assert.equal(getPositionFitScore(gk, 'ST'), 0.5);
  assert.ok(getPositionFitScore(st, 'LW') >= 0.88);
});

test('tactics update, lineup swap, and day progression work deterministically', () => {
  const initial = createNewGameState({
    userClubId: 'clb-rubro',
    coach: { name: 'Lucas', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 55,
  });

  const updatedTactics = updateUserTactics(initial, {
    formation: '3-5-2',
    mentality: 'defensiva',
    pressing: 'alto',
    tacticalStyle: 'contra-ataque',
    defensiveLine: 'baixa',
    tempo: 'rapido',
  });
  const clubAfterTactics = getUserClub(updatedTactics);
  assert.equal(clubAfterTactics.formation, '3-5-2');
  assert.equal(clubAfterTactics.tacticalStyle, 'contra-ataque');
  assert.equal(clubAfterTactics.startingIds.length, 11);

  const starterId = clubAfterTactics.startingIds[10];
  const benchPlayer = clubAfterTactics.players.find(
    (p) => !clubAfterTactics.startingIds.includes(p.id)
  )!;
  const swapped = swapClubPlayersInLineup(updatedTactics, starterId, benchPlayer.id);
  assert.equal(getUserClub(swapped).startingIds[10], benchPlayer.id);

  const day2 = advanceDay(swapped);
  assert.equal(day2.currentDay, 2);
});

test('simulateCurrentRound updates standings, recent form, MOTM, and weekly finances', () => {
  let state = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Marcos', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 777,
  });

  const nextFix = getNextUserFixture(state)!;
  while (state.currentDay < nextFix.day) {
    state = advanceDay(state);
  }

  state = simulateCurrentRound(state, createRng(88));
  assert.ok(state.lastMatchId);

  const playedMatch = state.fixtures.find((f) => f.id === state.lastMatchId)!;
  assert.equal(playedMatch.played, true);
  assert.ok(playedMatch.stats?.tacticalSummary);
  assert.ok(playedMatch.stats?.manOfTheMatch);

  const compStandings = computeStandings(
    state.clubs,
    state.fixtures,
    playedMatch.competitionId,
    state.competitions
  );
  assert.ok(compStandings.length >= 3);
  assert.ok(compStandings.some((r) => r.played === 1 && r.recentForm.length === 1));

  const serieAStandings = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  assert.equal(serieAStandings.length, 20);

  while (state.currentDay < 7) {
    state = advanceDay(state);
  }
  assert.ok(state.finances.some((f) => f.category === 'salarios'));
});

test('transfers, youth academy promotion, press conference, and quick match work cleanly', () => {
  let state = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Pedro', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 101,
  });

  // Press conference
  assert.ok(state.pendingPress);
  const skippedPress = skipPressConference(state);
  assert.equal(skippedPress.pendingPress, null);
  assert.equal(skippedPress.boardConfidence, state.boardConfidence);
  state = answerPressConference(state, state.pendingPress!.options[0].id);
  assert.equal(state.pendingPress, null);

  // Promote youth
  const youthId = getUserClub(state).youthAcademy[0].id;
  const promoted = promoteYouthPlayer(state, youthId);
  assert.equal(promoted.error, undefined);
  state = promoted.state;
  assert.equal(state.promotedYouthCount, 1);
  assert.equal(getUserClub(state).players.length, 24);

  // Sign free agent & buy with counter-offer check
  const faId = state.freeAgents[0].id;
  const signed = signFreeAgent(state, faId);
  assert.equal(signed.error, undefined);
  state = signed.state;

  const rival = state.clubs.find((c) => c.id !== state.userClubId)!;
  const target = rival.players[0];
  const lowball = buyPlayerFromClub(state, rival.id, target.id, 100);
  assert.ok(lowball.counterOffer);
  const bought = buyPlayerFromClub(state, rival.id, target.id);
  assert.equal(bought.error, undefined);
  state = bought.state;

  // Renew & sell
  const userPlayer = getUserClub(state).players[0];
  const renewed = renewPlayerContract(state, userPlayer.id, 1);
  assert.equal(renewed.error, undefined);
  const sold = sellPlayerFromClub(renewed.state, userPlayer.id);
  assert.equal(sold.error, undefined);

  // Quick friendly
  const quick = simulateQuickFriendly('clb-rubro', 'clb-alviverde');
  assert.equal(quick.fixture.played, true);
  assert.ok(quick.fixture.stats);

  // Tactical strength check
  const str = evaluateClubTacticalStrength(getUserClub(state), true);
  assert.ok(str.cohesion > 50);

  // Match stats sanity
  const home = state.clubs[0];
  const away = state.clubs[1];
  const sim = simulateMatch(state.fixtures[0], home, away, createRng(321));
  assert.equal(sim.fixture.stats!.homePossession + sim.fixture.stats!.awayPossession, 100);
});

test('16 attributes, career scene resolution, cohesion, and player conversations work', () => {
  let state = createNewGameState({
    userClubId: 'clb-rubro',
    coach: { name: 'Fábio', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 2026,
  });

  const userClub = getUserClub(state);
  assert.equal(getPlayer16Attributes(userClub.players[0]).length, 16);
  assert.equal(getPlayer16Attributes(userClub.players[16]).length, 16);

  assert.ok(state.pendingScene);
  const startCohesion = userClub.cohesion ?? 78;
  state = resolveCareerScene(state, 'sc-cohesion');
  assert.equal(state.pendingScene, null);
  assert.ok((getUserClub(state).cohesion ?? 0) >= startCohesion);

  // Simulate rounds until conversation triggers at round 4
  const rng = createRng(909);
  for (let i = 0; i < 4; i++) {
    const fix = getNextUserFixture(state)!;
    while (state.currentDay < fix.day) state = advanceDay(state);
    state = simulateCurrentRound(state, rng);
  }
  assert.ok((state.conversations ?? []).length >= 1);
  const convId = state.conversations![0].id;
  const skippedConv = (state.conversations ?? []).reduce(
    (acc, conv) => skipPlayerConversation(acc, conv.id),
    state,
  );
  assert.ok((skippedConv.conversations ?? []).every((conv) => conv.resolved));
  assert.equal(skippedConv.conversations![0].promiseMade, undefined);
  const afterSkip = advanceToNextEventSmart({
    ...skippedConv,
    pendingPress: null,
    pendingScene: null,
  });
  assert.notEqual(afterSkip.trigger, 'conversa_urgente');

  state = answerPlayerConversation(state, convId, 'accept');
  assert.equal(state.conversations![0].resolved, true);
  assert.ok(state.conversations![0].promiseMade);
});

test('2-half live simulation (simulateFirstHalf + simulateSecondHalf) and commitLiveUserMatchResult work end-to-end', () => {
  let state = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Renato', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 202601,
  });
  const nextFix = getNextUserFixture(state)!;
  while (state.currentDay < nextFix.day) {
    state = advanceDay(state);
  }
  const home = state.clubs.find((c) => c.id === nextFix.homeClubId)!;
  const away = state.clubs.find((c) => c.id === nextFix.awayClubId)!;
  const diffMult = 1.05;

  const snap = simulateFirstHalf(nextFix, home, away, state.userClubId, 7771, diffMult);
  assert.ok(snap.events.every((e) => e.minute <= 45));
  assert.equal(snap.homePossMinutes + snap.awayPossMinutes, 45);

  const isUserHome = home.id === state.userClubId;
  const userSide = isUserHome ? snap.homeSide : snap.awaySide;
  const outPlayerId = userSide.onPitchIds[userSide.onPitchIds.length - 1];
  const inPlayerId = userSide.benchIds[0];

  const finalRes = simulateSecondHalf(
    snap,
    {
      talkTone: 'cobrar',
      substitutions: [{ outPlayerId, inPlayerId }],
      tacticsPatch: { mentality: 'ofensiva' },
    },
    diffMult
  );

  assert.equal(finalRes.fixture.played, true);
  assert.ok(finalRes.fixture.stats);
  assert.equal(
    finalRes.fixture.stats!.homePossession + finalRes.fixture.stats!.awayPossession,
    100
  );
  assert.ok(finalRes.reasons.some((r) => r.includes('Intervalo')));
  assert.ok(
    finalRes.fixture.events.some(
      (e) => e.minute === 46 && e.type === 'sub' && e.clubId === state.userClubId
    )
  );
  const subInList = isUserHome ? finalRes.homeSubInIds : finalRes.awaySubInIds;
  assert.ok(subInList.includes(inPlayerId));

  const postState = commitLiveUserMatchResult(state, finalRes, 9988, diffMult);
  assert.equal(postState.lastMatchId, nextFix.id);
  const savedFix = postState.fixtures.find((f) => f.id === nextFix.id)!;
  assert.equal(savedFix.played, true);
});

test('hireStaffMember, upgradeClubFacility, and requestBoardFavor enforce rules and update state', () => {
  let state = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Tiago', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 3344,
  });

  // Hire staff member from market
  const marketTarget = state.staffMarket![0];
  const startBudget = getUserClub(state).budget;
  const hired = hireStaffMember(state, marketTarget.id);
  assert.equal(hired.error, undefined);
  state = hired.state;
  const userAfterHire = getUserClub(state);
  assert.equal(userAfterHire.budget, startBudget - marketTarget.salaryMonthly * 2);
  assert.ok(userAfterHire.staff!.some((s) => s.id === marketTarget.id));

  // Upgrade stadium facility starts a timed work; capacity waits for the deadline
  const startCap = userAfterHire.stadiumCapacity;
  const startSocio = userAfterHire.socioCount ?? 15000;
  const up1 = upgradeClubFacility(state, 'stadiumLevel');
  assert.equal(up1.error, undefined);
  state = up1.state;
  assert.equal(getUserClub(state).stadiumCapacity, startCap);
  assert.equal(getUserClub(state).socioCount, startSocio);
  assert.equal(getUserClub(state).stadiumWork?.remainingDays, 14);
  assert.equal(state.finances[0]?.category, 'obra');
  for (let day = 0; day < 14; day++) {
    state = advanceDay(state);
  }
  assert.equal(getUserClub(state).stadiumWork ?? null, null);
  assert.equal(getUserClub(state).stadiumCapacity, startCap + 4500);
  assert.equal(getUserClub(state).socioCount, startSocio + 2800);

  // Max level guard
  state = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId
        ? {
            ...c,
            facilities: { stadiumLevel: 5, ctLevel: 5, medicalLevel: 5, youthLevel: 5 },
          }
        : c
    ),
  };
  const upMax = upgradeClubFacility(state, 'ctLevel');
  assert.ok(upMax.error);

  // Board favor threshold check (rejected when low confidence, approved when high)
  const lowBoard = requestBoardFavor({ ...state, boardConfidence: 40 }, 'budget');
  assert.equal(lowBoard.approved, false);

  const highBoard = requestBoardFavor({ ...state, boardConfidence: 82 }, 'budget');
  assert.equal(highBoard.approved, true);
  assert.ok(getUserClub(highBoard.state).budget > getUserClub(state).budget);

  // Medical favor accelerates injured days
  const injuredPlayer = getUserClub(state).players[2];
  const stateWithInjury: typeof state = {
    ...state,
    boardConfidence: 75,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId
        ? {
            ...c,
            facilities: { stadiumLevel: 3, ctLevel: 3, medicalLevel: 2, youthLevel: 3 },
            players: c.players.map((p) =>
              p.id === injuredPlayer.id ? { ...p, injuredDays: 5, status: 'injured' as const } : p
            ),
          }
        : c
    ),
  };
  const medRes = requestBoardFavor(stateWithInjury, 'medical');
  assert.equal(medRes.approved, true);
  assert.equal(getUserClub(medRes.state).facilities!.medicalLevel, 3);
  assert.equal(
    getUserClub(medRes.state).players.find((p) => p.id === injuredPlayer.id)!.injuredDays,
    2
  );
});

test('multi-round transfer negotiation, custom contract renewal, loan out, youth scout, and season rollover', () => {
  let state = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Paulo', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 5566,
  });

  // 1. Multi-round transfer negotiation
  const rival = state.clubs.find((c) => c.id !== state.userClubId)!;
  const target = rival.players[2];
  const lowNeg = negotiateTransferOffer(state, {
    clubId: rival.id,
    playerId: target.id,
    offerAmount: 50_000,
    sellOnPct: 0,
    releaseClauseAmount: 0,
  });
  assert.notEqual(lowNeg.outcome, 'accepted');
  state = lowNeg.state;
  if (state.transferSession) {
    assert.ok(state.transferSession.patience < 88);
  }

  // Accepted offer paid up front with an executable sell-on clause
  const fairAmount = Math.round(target.marketValue * 1.45);
  const budgetBeforeNeg = getUserClub(state).budget;
  const okNeg = negotiateTransferOffer(state, {
    clubId: rival.id,
    playerId: target.id,
    offerAmount: fairAmount,
    sellOnPct: 15,
    releaseClauseAmount: 0,
  });
  assert.equal(okNeg.outcome, 'accepted');
  state = okNeg.state;
  assert.equal(state.transferSession, null);
  assert.ok(getUserClub(state).players.some((p) => p.id === target.id));
  assert.equal(getUserClub(state).budget, budgetBeforeNeg - fairAmount);

  // 2. Custom contract renewal (reject <96%, accept valid)
  const ownPlayer = getUserClub(state).players[1];
  const badRenew = renewPlayerContractCustom(
    state,
    ownPlayer.id,
    2,
    Math.round(ownPlayer.weeklyWage * 0.8)
  );
  assert.ok(badRenew.error);

  const goodRenew = renewPlayerContractCustom(
    state,
    ownPlayer.id,
    2,
    Math.round(ownPlayer.weeklyWage * 1.05)
  );
  assert.equal(goodRenew.error, undefined);
  state = goodRenew.state;
  assert.equal(
    getUserClub(state).players.find((p) => p.id === ownPlayer.id)!.contractYears,
    Math.min(5, ownPlayer.contractYears + 2)
  );

  // 3. Loan out player
  const loanCandidate = getUserClub(state).players.find((p) => p.id !== ownPlayer.id)!;
  const loanDest = state.clubs.find((c) => c.id !== state.userClubId && c.id !== rival.id)!;
  const budgetPreLoan = getUserClub(state).budget;
  const loaned = loanOutPlayer(state, loanCandidate.id, loanDest.id);
  assert.equal(loaned.error, undefined);
  state = loaned.state;
  assert.equal(state.loans!.length, 1);
  assert.equal(state.loans![0].toClubId, loanDest.id);
  assert.ok(getUserClub(state).budget > budgetPreLoan);
  assert.ok(!getUserClub(state).players.some((p) => p.id === loanCandidate.id));

  // 4. Youth scouting
  const prevYouthCount = getUserClub(state).youthAcademy.length;
  const scouted = scoutNewYouthProspect(state);
  assert.equal(scouted.error, undefined);
  state = scouted.state;
  assert.equal(getUserClub(state).youthAcademy.length, prevYouthCount + 1);

  // 5. Season rollover & switch club
  const nextSeasonState = startNextSeason(state, rival.id);
  assert.equal(nextSeasonState.seasonYear, state.seasonYear + 1);
  assert.equal(nextSeasonState.currentRound, 1);
  assert.equal(nextSeasonState.currentDay, 1);
  assert.equal(nextSeasonState.userClubId, rival.id);
  assert.equal(nextSeasonState.seasonFinished, false);
  assert.ok(nextSeasonState.fixtures.every((f) => !f.played));
});
