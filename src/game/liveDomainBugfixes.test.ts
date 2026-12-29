import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState } from './worldGenerator';
import {
  acceptMidSeasonManagerJob,
  refreshMidSeasonJobMarket,
} from './managerMarketEngine';
import {
  advanceDay,
  advanceToMatchdaySmart,
  advanceToNextEventSmart,
  requestBoardFavor,
  requestBoardUltimatum,
} from './simulationLoop';
import { computeStandings } from './matchEngine';
import { YOUTH_SCOUTING_REGIONS } from './youthScoutingNetwork';
import type { GameState } from './types';

function makeFreshState(seed = 202601): GameState {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Carlos Alberto', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

function playRoundsDeterministically(state: GameState, rounds: number): GameState {
  const clubIndex = new Map(state.clubs.map((c, idx) => [c.id, idx]));
  return {
    ...state,
    currentRound: rounds + 1,
    currentDay: Math.max(state.currentDay, rounds * 4 + 2),
    fixtures: state.fixtures.map((f) => {
      if (f.round > rounds) return f;
      // Lower index wins consistently so top-indexed clubs fall into Z4 / 0% form
      const homeLowerIdx = (clubIndex.get(f.homeClubId) ?? 0) < (clubIndex.get(f.awayClubId) ?? 1);
      return {
        ...f,
        played: true,
        homeGoals: homeLowerIdx ? 2 : 0,
        awayGoals: homeLowerIdx ? 0 : 2,
      };
    }),
  };
}

test('Manager Market: Day 1 and pre-Round 4 without emergency crisis return 0 artificial openings', () => {
  const day1 = makeFreshState(7001);
  assert.deepEqual(refreshMidSeasonJobMarket(day1), []);

  // Even after Round 3 (roundsPlayed === 3 < 4), no artificial openings without emergency
  const afterRound3 = playRoundsDeterministically(day1, 3);
  assert.deepEqual(refreshMidSeasonJobMarket(afterRound3), []);

  // Advancing Day 1 -> Day 2 without crisis also keeps managerJobOpenings empty
  const day2 = advanceDay(day1);
  assert.equal((day2.managerJobOpenings ?? []).length, 0);
});

test('Manager Market: after Round 5+, struggling clubs open real vacancies with real table position & rounds in reason', () => {
  const base = makeFreshState(7002);
  const afterRound6 = playRoundsDeterministically(base, 6);

  const openings = refreshMidSeasonJobMarket(afterRound6);
  assert.ok(openings.length >= 2, 'Should open real vacancies after 6 rounds played');

  const posByClub = new Map<string, { pos: number; played: number; ppgPct: number }>();
  for (const lid of new Set(afterRound6.clubs.map((c) => c.leagueId))) {
    const table = computeStandings(afterRound6.clubs, afterRound6.fixtures, lid, afterRound6.competitions);
    table.forEach((row, idx) => {
      const ppgPct = row.played > 0 ? Math.round((row.points / (row.played * 3)) * 100) : 0;
      posByClub.set(row.clubId, { pos: idx + 1, played: row.played, ppgPct });
    });
  }

  for (const opening of openings) {
    const snap = posByClub.get(opening.clubId);
    assert.ok(snap, `Club ${opening.clubId} must have standings snapshot`);
    assert.equal(opening.currentPosition, snap!.pos);
    assert.ok(
      opening.reason.includes(`${snap!.pos}º`),
      `Reason should reflect real table rank (${snap!.pos}º): ${opening.reason}`
    );
    assert.ok(
      opening.reason.includes(`${snap!.played} rodadas`),
      `Reason should reflect real rounds played (${snap!.played}): ${opening.reason}`
    );
    const club = afterRound6.clubs.find((c) => c.id === opening.clubId)!;
    const isRealStruggler =
      opening.tier === 1
        ? (club.reputation >= 76 && snap!.pos > 8) || snap!.pos >= 17 || Boolean(club.inCrisis) || snap!.ppgPct < 35
        : snap!.pos > 4 || snap!.ppgPct < 35 || Boolean(club.inCrisis);
    assert.ok(isRealStruggler, `Opened club ${club.shortName} (${snap!.pos}º) must be genuinely struggling`);
  }

  // Emergency mode (dismissed manager) always guarantees 2-3 viable rescue clubs even on Day 1
  const emergencyOpenings = refreshMidSeasonJobMarket(
    { ...base, boardConfidence: 10 },
    { forceEmergency: true }
  );
  assert.ok(emergencyOpenings.length >= 2 && emergencyOpenings.length <= 5);
  assert.ok(emergencyOpenings.filter((o) => o.kind === 'resgate').length >= 2);
});

test('Board favors: refused requests enforce 14-day cooldown, never drop confidence below 35%, and never sack on Day 1', () => {
  let state: GameState = {
    ...makeFreshState(7003),
    boardConfidence: 50,
  };

  // Click "Pedir verba extra" 20 times in a row on Day 1
  const firstRefusal = requestBoardFavor(state, 'budget');
  assert.equal(firstRefusal.approved, false);
  assert.equal(firstRefusal.state.boardConfidence, 48);
  assert.equal(firstRefusal.state.lastBoardRequestDay, state.currentDay);
  state = firstRefusal.state;

  for (let i = 0; i < 19; i++) {
    const spam = requestBoardFavor(state, 'budget');
    assert.equal(spam.approved, false);
    assert.equal(spam.state.boardConfidence, 48, 'Spam on same day must not reduce confidence further');
    assert.match(spam.message, /Aguarde \d+ dias?/);
    state = spam.state;
  }

  // Even repeating refusals every 14 days can never push boardConfidence below 35%
  for (let cycle = 1; cycle <= 12; cycle++) {
    state = { ...state, currentDay: state.currentDay + 14 };
    const refused = requestBoardFavor(state, 'budget');
    assert.equal(refused.approved, false);
    assert.ok(
      refused.state.boardConfidence >= 35,
      `Confidence dropped to ${refused.state.boardConfidence}%, must never go below 35%`
    );
    state = refused.state;
  }
  assert.equal(state.boardConfidence, 35);

  // Advancing day must NEVER trigger sackedAlert from refused board requests
  const nextDay = advanceDay(state);
  assert.equal(nextDay.sackedAlert ?? null, null);

  // Approved budget request deducts at most -5 respecting 45% floor
  const approvedBudget = requestBoardFavor(
    { ...makeFreshState(7004), boardConfidence: 70 },
    'budget'
  );
  assert.equal(approvedBudget.approved, true);
  assert.equal(approvedBudget.state.boardConfidence, 65);
  assert.equal(approvedBudget.state.lastBoardRequestDay, 1);
});

test('sackedAlert provides explicit Market > Managers guidance and can be cleanly unblocked via ultimatum or job switch', () => {
  const base = makeFreshState(7005);
  const crisisState: GameState = {
    ...base,
    pendingPress: null,
    pendingScene: null,
    conversations: [],
    boardConfidence: 12,
    boardAlertActive: true,
    managerJobOpenings: [],
    sackedAlert: {
      clubName: base.clubs.find((c) => c.id === base.userClubId)!.name,
      reason: 'A diretoria comunicou rompimento de confiança. Acesse Mercado > Técnicos para aceitar uma proposta e continuar a carreira.',
      day: base.currentDay,
    },
  };

  // Smart advance stops with explicit instructions and guarantees rescue openings exist
  const smartStop = advanceToMatchdaySmart(crisisState);
  assert.equal(smartStop.trigger, 'decisao_diretoria');
  assert.equal(smartStop.daysAdvanced, 0);
  assert.ok(
    smartStop.stopReason?.includes('Acesse Mercado > Técnicos para aceitar uma proposta e continuar a carreira.'),
    `Expected explicit guidance, got: ${smartStop.stopReason}`
  );
  assert.ok((smartStop.state.managerJobOpenings ?? []).length >= 2);

  // Path A: unblock via accepting a rescue opening
  const switched = acceptMidSeasonManagerJob(
    smartStop.state,
    smartStop.state.managerJobOpenings![0].id
  );
  assert.equal(switched.error, undefined);
  assert.equal(switched.state.sackedAlert, null);
  const canContinueAfterSwitch = advanceToNextEventSmart({
    ...switched.state,
    pendingPress: null,
    pendingScene: null,
    conversations: [],
  });
  assert.notEqual(canContinueAfterSwitch.trigger, 'decisao_diretoria');

  // Path B: unblock an existing sacked save via clean requestBoardUltimatum helper
  const ultimatum = requestBoardUltimatum(crisisState);
  assert.equal(ultimatum.granted, true);
  assert.equal(ultimatum.state.sackedAlert, null);
  assert.equal(ultimatum.state.boardAlertActive, false);
  assert.equal(ultimatum.state.ultimatumRemaining, 3);
  assert.ok(ultimatum.state.boardConfidence >= 38);
});

test('Youth scouting regions no longer contain ampersand (&)', () => {
  for (const region of YOUTH_SCOUTING_REGIONS) {
    assert.equal(region.name.includes('&'), false, `Region name still contains '&': ${region.name}`);
  }
  assert.ok(YOUTH_SCOUTING_REGIONS.some((r) => r.name === 'Centro-Oeste e Interior'));
  assert.ok(YOUTH_SCOUTING_REGIONS.some((r) => r.name === 'Norte e Amazônia'));
});
