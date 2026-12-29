import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import {
  applyClubEdit,
  applyPlayerEdit,
  createCustomPlayerInClub,
} from './clubEditorEngine';
import {
  advanceCompetitionStages,
  getFixtureWinnerId,
  isKnockoutFixture,
  resolveKnockoutDrawOnResult,
} from './competitionsEngine';
import {
  computeLiveOtherFixtureDetail,
  rebalanceLiveOnPitchForFormation,
  resolveRedCardReorgPlan,
  summarizeUserLiveTablePosition,
} from './liveFormationEngine';
import {
  acceptMidSeasonManagerJob,
  refreshMidSeasonJobMarket,
} from './managerMarketEngine';
import {
  buildDeadlineDayOpportunities,
  getTransferWindowStatus,
} from './marketDealsEngine';
import {
  applyLiveFormationChange,
  applyLiveRedCardReorg,
  computeLiveStandingsSnapshot,
  createLiveMatchState,
  simulateMatch,
} from './matchEngine';
import { computeSetPieceModifiers } from './setPieceTactics';
import {
  advanceDay,
  getUserClub,
  negotiateTransferOffer,
  updateUserTactics,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';

function createBaseState(seed = 9090) {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Abelardo', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

test('Pillar 1: live formation switching & post-red-card reorganization preserve GK and adapt active XI', () => {
  const state = createBaseState(101);
  const home = state.clubs[0];
  const away = state.clubs[1];
  const fix = state.fixtures.find(
    (f) => f.homeClubId === home.id && f.awayClubId === away.id
  ) ?? state.fixtures[0];

  const session = createLiveMatchState(fix, home, away, home.id, 1234);
  const initialCount = session.homeSide.onPitchIds.length;
  assert.equal(initialCount, 11);

  // Switch formation live to 3-5-2
  const switched = applyLiveFormationChange(session, '3-5-2');
  assert.equal(switched.homeSide.tactics.formation, '3-5-2');
  assert.equal(switched.homeSide.onPitchIds.length, 11);

  // Simulate a red card (10 men on pitch) and run 1-click red-card reorganization
  const expelledId = switched.homeSide.onPitchIds[switched.homeSide.onPitchIds.length - 1];
  switched.homeSide.redCardedIds.add(expelledId);
  switched.homeSide.onPitchIds = switched.homeSide.onPitchIds.filter((id) => id !== expelledId);
  assert.equal(switched.homeSide.onPitchIds.length, 10);

  const plan = resolveRedCardReorgPlan('fechar_linha');
  assert.equal(plan.formation, '5-4-1');

  const reorged = applyLiveRedCardReorg(switched, 'fechar_linha');
  assert.equal(reorged.homeSide.onPitchIds.length, 10);
  assert.equal(reorged.homeSide.tactics.formation, plan.formation);
  const gkStillFirst = reorged.homeClub.players.find(
    (p) => p.id === reorged.homeSide.onPitchIds[0]
  );
  assert.equal(gkStillFirst?.position, 'GK');

  // Pure rebalance check
  const rebalanced = rebalanceLiveOnPitchForFormation(
    switched.homeSide.onPitchIds,
    home,
    '4-4-2',
    switched.homeSide.redCardedIds
  );
  assert.equal(rebalanced.length, 10);
});

test('Pillar 2: simultaneous round live scores dynamically shift live standings and user zone summary', () => {
  const state = createBaseState(202);
  const serieAFixtures = state.fixtures.filter((f) => f.competitionId === 'br-serie-a-2026');
  const round1 = serieAFixtures.filter((f) => f.round === 1);
  const userFix = round1.find(
    (f) => f.homeClubId === state.userClubId || f.awayClubId === state.userClubId
  )!;
  const otherFix = round1.find((f) => f.id !== userFix.id)!;

  // Deterministic simultaneous other fixture detail
  const detail = computeLiveOtherFixtureDetail(otherFix, 78, 202, 75, 72);
  assert.ok(detail.home >= 0 && detail.away >= 0);

  // Inject simultaneous live scores where rival wins 5-0 while user wins 1-0
  const liveTable = computeLiveStandingsSnapshot(
    state.clubs,
    state.fixtures,
    'br-serie-a-2026',
    state.competitions,
    userFix,
    userFix.homeClubId === state.userClubId ? 1 : 0,
    userFix.awayClubId === state.userClubId ? 1 : 0,
    {
      [otherFix.id]: { home: 5, away: 0 },
    }
  );

  const rivalRow = liveTable.find((r) => r.clubId === otherFix.homeClubId)!;
  assert.equal(rivalRow.points, 3);
  assert.equal(rivalRow.goalDiff, 5);
  assert.equal(liveTable[0].clubId, otherFix.homeClubId, 'Rival winning 5-0 should lead live table');

  const summary = summarizeUserLiveTablePosition(liveTable, state.userClubId);
  assert.ok(summary);
  assert.ok(summary!.rank >= 1 && summary!.rank <= 20);
  assert.ok(summary!.zoneLabel.length > 0);
});

test('Pillar 3: structured transfer offers (installments + appearance bonus + player swap) & Deadline Day', () => {
  let state = createBaseState(303);
  const userClub = getUserClub(state);
  // Give user ample cash for upfront + verify installments defer remaining cost
  state = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === userClub.id ? { ...c, budget: 45_000_000 } : c
    ),
  };

  const sellerClub = state.clubs.find((c) => c.id !== userClub.id && c.players.length >= 20)!;
  const targetPlayer = [...sellerClub.players]
    .filter((p) => p.status === 'active')
    .sort((a, b) => a.marketValue - b.marketValue)[2];
  const swapCandidate = [...getUserClub(state).players]
    .filter((p) => p.status === 'active' && p.position !== 'GK')
    .sort((a, b) => a.overall - b.overall)[0];

  const baseAsking = targetPlayer.marketValue;
  const upfront = Math.round(baseAsking * 0.75);
  const instTotal = Math.round(baseAsking * 0.65);
  const bonusAmt = Math.round(baseAsking * 0.25);

  const res = negotiateTransferOffer(state, {
    clubId: sellerClub.id,
    playerId: targetPlayer.id,
    offerAmount: upfront,
    sellOnRateBps: 0,
    releaseClauseAmount: 0,
    installmentCount: 2,
    installmentTotal: instTotal,
    appearanceBonusAmount: bonusAmt,
    appearanceBonusMatches: 15,
    swapPlayerId: swapCandidate.id,
  });

  assert.equal(res.outcome, 'accepted', `Expected accepted deal, got: ${res.message}`);
  assert.equal((res.state.pendingInstallments ?? []).length, 2, '2 installments should be scheduled');
  assert.equal((res.state.appearanceBonuses ?? []).length, 1, '1 appearance bonus should be registered');

  // Verify swap happened: target joined user, swapCandidate moved to seller
  const updatedUser = getUserClub(res.state);
  const updatedSeller = res.state.clubs.find((c) => c.id === sellerClub.id)!;
  assert.ok(updatedUser.players.some((p) => p.id === targetPlayer.id));
  assert.ok(!updatedUser.players.some((p) => p.id === swapCandidate.id));
  assert.ok(updatedSeller.players.some((p) => p.id === swapCandidate.id));

  // Fast-forward day past installment 1 dueDay and verify idempotent settlement in advanceDay
  const firstDueDay = res.state.pendingInstallments![0].dueDay;
  let settledState: typeof state = {
    ...res.state,
    currentDay: firstDueDay - 1,
  };
  settledState = advanceDay(settledState);
  assert.equal(
    (settledState.pendingInstallments ?? []).length,
    1,
    'First installment should settle on due day'
  );

  // Trigger appearance bonus after 15 games
  const with15Apps: typeof state = {
    ...settledState,
    clubs: settledState.clubs.map((c) =>
      c.id === settledState.userClubId
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === targetPlayer.id ? { ...p, appearances: p.appearances + 15 } : p
            ),
          }
        : c
    ),
  };
  const afterBonus = advanceDay(with15Apps);
  assert.equal(
    (afterBonus.appearanceBonuses ?? []).length,
    0,
    'Appearance bonus should settle once player reaches 15 appearances'
  );

  // Deadline Day status & opportunities check
  const dlStatus = getTransferWindowStatus(64);
  assert.equal(dlStatus.isOpen, true);
  assert.equal(dlStatus.isDeadlineDay, true);
  const dlDeals = buildDeadlineDayOpportunities({ ...state, currentDay: 64 });
  assert.ok(dlDeals.length >= 1 && dlDeals.length <= 3);
});

test('Pillar 4: mid-season manager market generates openings, rescue offers on low confidence, and switches clubs cleanly', () => {
  let state = createBaseState(404);
  const originalClubId = state.userClubId;

  // Day 1 before Round 4 must not invent artificial vacancies
  assert.equal(refreshMidSeasonJobMarket(state).length, 0, 'Day 1 without crisis must have 0 artificial vacancies');

  // Regular openings after 5 rounds played with realistic standings pressure
  const clubIndex = new Map(state.clubs.map((c, idx) => [c.id, idx]));
  const midSeasonState = {
    ...state,
    currentRound: 6,
    currentDay: 22,
    fixtures: state.fixtures.map((f) => {
      if (f.round > 5) return f;
      const homeStronger = (clubIndex.get(f.homeClubId) ?? 0) < (clubIndex.get(f.awayClubId) ?? 1);
      return { ...f, played: true, homeGoals: homeStronger ? 2 : 0, awayGoals: homeStronger ? 0 : 2 };
    }),
  };
  const openings = refreshMidSeasonJobMarket(midSeasonState);
  assert.ok(openings.length >= 3, 'Should generate mid-season vacancies after Round 4+');

  // Force low board confidence -> emergency rescue offers
  const crisisState = {
    ...state,
    boardConfidence: 12,
  };
  const rescueOpenings = refreshMidSeasonJobMarket(crisisState, { forceEmergency: true });
  assert.ok(
    rescueOpenings.some((o) => o.kind === 'resgate'),
    'Low confidence must generate playable rescue job offers'
  );

  const chosen = rescueOpenings[0];
  const switched = acceptMidSeasonManagerJob(
    { ...crisisState, managerJobOpenings: rescueOpenings },
    chosen.id
  );
  assert.equal(switched.error, undefined);
  assert.equal(switched.state.userClubId, chosen.clubId);
  assert.notEqual(switched.state.userClubId, originalClubId);
  assert.ok(switched.state.boardConfidence >= 65);
  assert.equal(switched.state.sackedAlert, null);
});

test('Pillar 5: Copa Continental & Copa Sul have zero same-day conflicts, advance to champion, and set pieces persist & modify ratings', () => {
  let state = createBaseState(505);
  const comps = state.competitions ?? [];
  const continental = comps.find((c) => c.id === `sa-continental-${state.seasonYear}`);
  const copaSul = comps.find((c) => c.id === `sa-sul-${state.seasonYear}`);

  assert.ok(continental, 'Copa Continental should exist');
  assert.ok(copaSul, 'Copa Sul should exist');
  assert.equal(continental!.clubIds.length, 8);
  assert.equal(copaSul!.clubIds.length, 8);
  assert.equal(continental!.fixtures.length, 4); // Quartas
  assert.equal(isKnockoutFixture(continental!.fixtures[0], comps), true);

  // Verify ZERO same-day conflicts across entire calendar including continental cups
  const seen = new Set<string>();
  for (const f of state.fixtures) {
    const kHome = `${f.day}:${f.homeClubId}`;
    const kAway = `${f.day}:${f.awayClubId}`;
    assert.equal(seen.has(kHome), false, `Conflict on day ${f.day} for ${f.homeClubId}`);
    assert.equal(seen.has(kAway), false, `Conflict on day ${f.day} for ${f.awayClubId}`);
    seen.add(kHome);
    seen.add(kAway);
  }

  // Advance Copa Continental across all 3 knockout phases (QF -> SF -> Final)
  let clubs = state.clubs;
  let fixtures = state.fixtures;
  let competitions = comps;
  let finances = state.finances;
  let news = state.news;
  let trophies = state.trophies ?? [];

  for (let phase = 1; phase <= 3; phase++) {
    const roundFixes: typeof state.fixtures = fixtures.filter(
      (f) => f.competitionId === continental!.id && !f.played
    );
    assert.equal(roundFixes.length, Math.pow(2, 3 - phase));
    const rng = createSeededRng(5000 + phase);
    const playedMap = new Map<string, typeof fixtures[number]>();
    for (const f of roundFixes) {
      const h = clubs.find((c) => c.id === f.homeClubId)!;
      const a = clubs.find((c) => c.id === f.awayClubId)!;
      const sim = simulateMatch(f, h, a, () => rng.next(), state.userClubId);
      const dec = resolveKnockoutDrawOnResult(sim, h, a, competitions, rng);
      assert.ok(getFixtureWinnerId(dec.fixture));
      playedMap.set(f.id, dec.fixture);
    }
    fixtures = fixtures.map((f) => playedMap.get(f.id) ?? f);
    const adv = advanceCompetitionStages({
      clubs,
      fixtures,
      competitions,
      userClubId: state.userClubId,
      currentDay: roundFixes[0].day,
      seasonYear: state.seasonYear,
      finances,
      news,
      trophies,
    });
    clubs = adv.clubs;
    fixtures = adv.fixtures;
    competitions = adv.competitions;
    finances = adv.finances;
    news = adv.news;
    trophies = adv.trophies;
  }

  const finishedContinental = competitions.find((c) => c.id === continental!.id)!;
  assert.equal(finishedContinental.status, 'finished');
  assert.ok(finishedContinental.championClubId);

  // Set piece tactics persistence + match modifiers
  const updated = updateUserTactics(state, {
    setPieceTactics: {
      cornerAttack: 'segundo_pau',
      freeKickAttack: 'direto',
      defensiveMarking: 'mista',
    },
  });
  const clubAfter = getUserClub(updated);
  assert.equal(clubAfter.setPieceTactics?.cornerAttack, 'segundo_pau');
  const mods = computeSetPieceModifiers(clubAfter);
  assert.ok(mods.attackBonus > 0);
  assert.ok(mods.defenseBonus > 0);
});

test('Pillar 6: Brasfoot-style in-game club & player editor mutates save cleanly and deterministically', () => {
  const state = createBaseState(606);
  const userClub = getUserClub(state);

  // Edit club name, shortName, stadium, colors
  const editedClubRes = applyClubEdit(state, userClub.id, {
    name: 'Atlético Prancheta FC',
    shortName: 'APR',
    stadium: 'Arena Tática',
    primaryColor: '#10B981',
    secondaryColor: '#0B1526',
  });
  assert.equal(editedClubRes.error, undefined);
  const clubNow = getUserClub(editedClubRes.state);
  assert.equal(clubNow.name, 'Atlético Prancheta FC');
  assert.equal(clubNow.shortName, 'APR');
  assert.equal(clubNow.stadium, 'Arena Tática');

  // Edit an existing player
  const star = clubNow.players[0];
  const editedPlayerRes = applyPlayerEdit(editedClubRes.state, clubNow.id, star.id, {
    name: 'Luan Camisa Dez',
    position: 'AM',
    age: 23,
    overall: 86,
    potential: 91,
  });
  assert.equal(editedPlayerRes.error, undefined);
  const editedStar = getUserClub(editedPlayerRes.state).players.find((p) => p.id === star.id)!;
  assert.equal(editedStar.name, 'Luan Camisa Dez');
  assert.equal(editedStar.overall, 86);
  assert.equal(editedStar.position, 'AM');

  // Create a custom player deterministically
  const createdRes = createCustomPlayerInClub(editedPlayerRes.state, clubNow.id, {
    name: 'Matheus Fenômeno',
    position: 'ST',
    age: 18,
    overall: 78,
    potential: 92,
  });
  assert.equal(createdRes.error, undefined);
  assert.ok(createdRes.createdPlayer);
  assert.equal(createdRes.createdPlayer!.id, `custom-${clubNow.id}-${state.seasonYear}-1`);
  assert.equal(
    getUserClub(createdRes.state).players.length,
    clubNow.players.length + 1
  );
});
