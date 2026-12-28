import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOpponentDossier,
  buildPostMatchXRay,
  computeClubPitchPartnerships,
  computeOpponentInstructionEffect,
  recordMatchPartnershipsForClub,
} from './pranchetaProEngine';
import {
  applyMedicalRiskDecision,
  computeDressingRoomSnapshot,
  createMentoringPair,
  holdTeamMeeting,
  INTENSIVE_TREATMENT_COST_BRL,
  processDailyClubLife,
  recordMatchPromisesProgress,
  registerPlayerPromise,
  resolvePostMatchInjectionRisks,
  setPlayerPositionRetraining,
} from './clubLifeEngine';
import {
  evaluateBiddingWarEntry,
  exerciseLoanBuyOption,
  listBosmanTargets,
  settleSeasonPreContracts,
  signBosmanPreContract,
  signLoanWithBuyOption,
} from './mercadoRaizEngine';
import { createLiveMatchState, finalizeLiveMatch } from './matchEngine';
import { getUserClub } from './simulationLoop';
import { createNewGameState } from './worldGenerator';

function createBaseState(seed = 7777) {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Tite Prancheta', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

test('Pack 1 (Prancheta Pro): pitch partnerships, opponent dossier, opponent instructions, and post-match xG X-Ray', () => {
  const state = createBaseState(1101);
  const userClub = getUserClub(state);
  const oppClub = state.clubs.find((c) => c.id !== userClub.id)!;

  // Record 10 shared starts -> builds strong partnerships
  let updatedPartnerships = userClub.playerPartnerships;
  for (let i = 0; i < 6; i += 1) {
    updatedPartnerships = recordMatchPartnershipsForClub(
      { ...userClub, playerPartnerships: updatedPartnerships },
      userClub.startingIds
    );
  }
  const bondedClub = { ...userClub, playerPartnerships: updatedPartnerships };
  const partnerMod = computeClubPitchPartnerships(bondedClub);
  assert.ok(partnerMod.links.length >= 2, 'Should form at least 2 pitch partnerships');
  assert.ok(partnerMod.strongCount >= 1, 'Should reach strong partnership level');
  assert.ok(partnerMod.cohesionBonus > 0);

  // Pre-match dossier & counter-tactic
  const nextFix = state.fixtures.find(
    (f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id
  )!;
  const dossier = buildOpponentDossier(userClub, oppClub, state.fixtures, nextFix.id);
  assert.ok(dossier.topThreat.id);
  assert.ok(dossier.analystHeadline.length > 10);
  assert.ok(dossier.counterPreset.instruction.markTargetPlayerId === dossier.topThreat.id);

  // Opponent instruction modifiers
  const effect = computeOpponentInstructionEffect(dossier.counterPreset.instruction, oppClub);
  assert.ok(effect.opponentAttackPenalty > 0);
  assert.ok(effect.userDefenseBonus > 0);
  assert.ok(effect.summary && effect.summary.length > 0);

  // Live match with opponentInstruction -> finalized fixture includes playerRatings & shotMap -> Post-Match X-Ray
  const snap = createLiveMatchState(
    nextFix,
    nextFix.homeClubId === userClub.id ? userClub : oppClub,
    nextFix.awayClubId === userClub.id ? userClub : oppClub,
    userClub.id,
    555,
    dossier.counterPreset.instruction
  );
  const finished = finalizeLiveMatch(snap);
  assert.ok(finished.fixture.playerRatings && Object.keys(finished.fixture.playerRatings).length >= 11);
  assert.ok(finished.fixture.shotMap && finished.fixture.shotMap.length >= 2);

  const xray = buildPostMatchXRay(
    finished.fixture,
    snap.homeClub,
    snap.awayClub,
    userClub.id
  );
  assert.ok(xray.shots.length >= 2);
  assert.ok(xray.motm.rating >= 6.0);
  assert.ok(xray.userTopPerformers.length === 3);
  assert.ok(xray.tacticalVerdict.length > 10);
});

test('Pack 2 (CT, DM & Vestiário): position retraining, mentoring, medical risk, promises, and team meeting', () => {
  let state = createBaseState(2202);
  const userClub = getUserClub(state);

  // 1. Position retraining completes and unlocks secondary position
  const outfield = userClub.players.find((p) => p.position === 'CM' || p.position === 'CB' || p.position === 'LW')!;
  const targetPos = outfield.position === 'CM' ? 'AM' : outfield.position === 'CB' ? 'DM' : 'ST';
  const filteredClub = {
    ...userClub,
    players: userClub.players.map((p) =>
      p.id === outfield.id
        ? { ...p, secondaryPositions: p.secondaryPositions.filter((sp) => sp !== targetPos) }
        : p
    ),
  };
  state = {
    ...state,
    clubs: state.clubs.map((c) => (c.id === userClub.id ? filteredClub : c)),
  };

  const retStart = setPlayerPositionRetraining(state, outfield.id, targetPos);
  assert.equal(retStart.error, undefined);
  state = retStart.state;
  for (let d = 0; d < 40; d += 1) {
    state = processDailyClubLife({ ...state, currentDay: state.currentDay + 1 });
  }
  const retrained = getUserClub(state).players.find((p) => p.id === outfield.id)!;
  assert.equal(retrained.positionRetraining, null);
  assert.ok(retrained.secondaryPositions.includes(targetPos), 'Should learn new secondary position');

  // 2. Veteran mentoring completes and boosts mentee
  const mentor = getUserClub(state).players.find((p) => p.age >= 26)!;
  const mentee = getUserClub(state).players.find((p) => p.age <= 23 && p.id !== mentor.id)!;
  const prevDec = mentee.attributes.dec;
  const pairRes = createMentoringPair(state, mentor.id, mentee.id);
  assert.equal(pairRes.error, undefined);
  state = pairRes.state;
  for (let d = 0; d < 32; d += 1) {
    state = processDailyClubLife({ ...state, currentDay: state.currentDay + 1 });
  }
  const mentored = getUserClub(state).players.find((p) => p.id === mentee.id)!;
  assert.ok(mentored.attributes.dec >= prevDec + 2, 'Completed mentoring should boost mentee decision');

  // 3. Medical risk: intensive treatment + sacrifice (injection) + post-match resolution
  const injuredTarget = getUserClub(state).players[0];
  const budgetBefore = getUserClub(state).budget;
  state = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === userClub.id
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === injuredTarget.id ? { ...p, injuredDays: 6, status: 'injured' as const } : p
            ),
          }
        : c
    ),
  };
  const intRes = applyMedicalRiskDecision(state, injuredTarget.id, 'intensivo');
  assert.equal(intRes.error, undefined);
  const afterIntPlayer = getUserClub(intRes.state).players.find((p) => p.id === injuredTarget.id)!;
  assert.ok(afterIntPlayer.injuredDays < 6, 'Intensive treatment should shorten injury');
  assert.equal(getUserClub(intRes.state).budget, budgetBefore - INTENSIVE_TREATMENT_COST_BRL);

  const sacRes = applyMedicalRiskDecision(intRes.state, injuredTarget.id, 'sacrificio');
  assert.equal(sacRes.error, undefined);
  const afterSacPlayer = getUserClub(sacRes.state).players.find((p) => p.id === injuredTarget.id)!;
  assert.equal(afterSacPlayer.injuredDays, 0);
  assert.equal(afterSacPlayer.playingOnInjection, true);
  assert.ok(afterSacPlayer.stamina <= 82);

  const postRisk = resolvePostMatchInjectionRisks(sacRes.state, 'fix-test-1', [injuredTarget.id]);
  const afterPostPlayer = getUserClub(postRisk).players.find((p) => p.id === injuredTarget.id)!;
  assert.equal(afterPostPlayer.playingOnInjection, false);

  // 4. Living Dressing Room: promises & team meeting cooldown
  const prmRes = registerPlayerPromise(postRisk, mentee.id, 'titularidade');
  assert.equal(prmRes.error, undefined);
  let prmState = prmRes.state;
  for (let m = 0; m < 3; m += 1) {
    prmState = recordMatchPromisesProgress(prmState, [mentee.id], [mentee.id]);
  }
  prmState = processDailyClubLife(prmState);
  assert.equal(prmState.activePromises?.[0]?.status, 'cumprida');

  const meetRes = holdTeamMeeting(prmState, 'unir_decisao');
  assert.equal(meetRes.error, undefined);
  assert.ok(meetRes.moraleDelta > 0);
  const snapAfterMeet = computeDressingRoomSnapshot(
    getUserClub(meetRes.state),
    meetRes.state.currentDay,
    meetRes.state.lastTeamMeetingDay
  );
  assert.equal(snapAfterMeet.canHoldMeeting, false);
  const secondMeet = holdTeamMeeting(meetRes.state, 'apoiar');
  assert.ok(secondMeet.error, 'Second meeting inside cooldown must be blocked');
});

test('Pack 3 (Mercado Raiz): Bosman pre-contracts, bidding wars, and loans with fixed buy option', () => {
  let state = createBaseState(3303);
  const userClub = getUserClub(state);
  // Ensure user has plenty of budget for loan + buyout tests
  state = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === userClub.id ? { ...c, budget: 35_000_000 } : c
    ),
  };

  // 1. Bosman Pre-Contract (R$ 0 fee) + rollover arrival
  const bosmanList = listBosmanTargets(state, 10);
  assert.ok(bosmanList.length >= 1, 'World should contain players in final contract year');
  const bosmanPick = bosmanList[0];
  const budgetBeforeBosman = getUserClub(state).budget;
  const bosmanRes = signBosmanPreContract(state, bosmanPick.clubId, bosmanPick.player.id);
  assert.equal(bosmanRes.error, undefined);
  assert.equal(getUserClub(bosmanRes.state).budget, budgetBeforeBosman, 'Bosman fee must be R$ 0');
  assert.equal((bosmanRes.state.pendingPreContracts ?? []).length, 1);

  const arrivedState = settleSeasonPreContracts({
    ...bosmanRes.state,
    seasonYear: bosmanRes.state.seasonYear + 1,
  });
  assert.ok(
    getUserClub(arrivedState).players.some((p) => p.id === bosmanPick.player.id),
    'Bosman player must arrive on season rollover'
  );

  // 2. Bidding War (Guerra de Propostas) triggers deterministically on coveted targets
  const rivalClub = state.clubs.find((c) => c.id !== userClub.id && c.players.length >= 18)!;
  const starTarget = [...rivalClub.players].sort((a, b) => b.overall - a.overall)[0];
  let triggeredWar = null;
  for (let day = 1; day <= 25; day += 1) {
    const war = evaluateBiddingWarEntry(
      { ...state, currentDay: day },
      rivalClub.id,
      starTarget,
      starTarget.marketValue,
      1
    );
    if (war) {
      triggeredWar = war;
      break;
    }
  }
  assert.ok(triggeredWar, 'Coveted target should trigger a rival bidding war deterministically');
  assert.ok(triggeredWar!.rivalBid > starTarget.marketValue);

  // 3. Loan with Fixed Buy Option + Exercise Buyout
  const loanCandidate = [...rivalClub.players]
    .filter((p) => p.id !== bosmanPick.player.id)
    .sort((a, b) => a.marketValue - b.marketValue)[2];
  const loanRes = signLoanWithBuyOption(state, rivalClub.id, loanCandidate.id, {
    loanFee: 300_000,
    buyOptionFee: 2_500_000,
    weeks: 26,
  });
  assert.equal(loanRes.error, undefined);
  assert.ok(getUserClub(loanRes.state).players.some((p) => p.id === loanCandidate.id));
  const createdLoan = (loanRes.state.loans ?? []).find((l) => l.playerId === loanCandidate.id)!;
  assert.equal(createdLoan.buyOptionFee, 2_500_000);

  const exerciseRes = exerciseLoanBuyOption(loanRes.state, createdLoan.id);
  assert.equal(exerciseRes.error, undefined);
  assert.equal(
    (exerciseRes.state.loans ?? []).some((l) => l.id === createdLoan.id),
    false,
    'Exercising buy option must remove loan record so player stays permanently'
  );
  const boughtPermanent = getUserClub(exerciseRes.state).players.find(
    (p) => p.id === loanCandidate.id
  )!;
  assert.equal(boughtPermanent.contractYears, 4);
});
