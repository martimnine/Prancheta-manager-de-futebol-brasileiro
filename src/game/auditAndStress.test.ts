import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { createSeededRng } from '../sim';
import {
  advanceToMatchdaySmart,
  simulateCurrentRound,
  startNextSeason,
} from './simulationLoop';
import { getDismissalOffers, isCoachDismissed } from './coachEmployment';
import { acceptDismissalOffer } from './managerMarketEngine';
import { createNewGameState } from './worldGenerator';
import { repairGameWorldSafe, validateGameWorld } from './worldValidator';

test('Prompt 5: Global World Validator passes clean world and detects injected corruptions', () => {
  const clean = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Auditor', nationality: 'Brasil', philosophy: 'equilibrado' },
  });

  const cleanReport = validateGameWorld(clean);
  assert.equal(cleanReport.valid, true, JSON.stringify(cleanReport.errors));
  assert.equal(cleanReport.counts.critical, 0);
  assert.equal(cleanReport.counts.high, 0);

  // Inject multiple corruptions: NaN budget, duplicate player across clubs, self-match, private Drive leak in fictional profile
  const corrupted = structuredClone(clean);
  corrupted.clubs[0].budget = Number.NaN;
  corrupted.clubs[1].players.push({ ...corrupted.clubs[0].players[0] });
  corrupted.fixtures[0].awayClubId = corrupted.fixtures[0].homeClubId;
  corrupted.dataProfile = 'fictional';
  corrupted.coach.assetOrigin = 'google-drive';

  const badReport = validateGameWorld(corrupted);
  assert.equal(badReport.valid, false);
  const codes = new Set(badReport.errors.map((e) => e.code));
  assert.ok(codes.has('CLUB_BUDGET_NAN'));
  assert.ok(codes.has('PLAYER_DUPLICATE_GLOBAL'));
  assert.ok(codes.has('FIXTURE_SELF_MATCH'));
  assert.ok(codes.has('PROFILE_PRIVATE_LEAK_COACH'));

  // Safe repair fixes safe defaults/isolation but NEVER silently fabricates NaN money or deletes duplicate players
  const repaired = repairGameWorldSafe(corrupted);
  const postRepair = validateGameWorld(repaired.state);
  const postCodes = new Set(postRepair.errors.map((e) => e.code));
  assert.ok(!postCodes.has('PROFILE_PRIVATE_LEAK_COACH'), 'safe repair clears leaked private portrait');
  assert.ok(postCodes.has('CLUB_BUDGET_NAN'), 'safe repair must NOT invent fake money');
  assert.ok(postCodes.has('PLAYER_DUPLICATE_GLOBAL'), 'safe repair must NOT silently delete players');
});

test('World Validator rejects non-finite availability and core player statistics', () => {
  const state = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Auditor', nationality: 'Brasil', philosophy: 'equilibrado' },
  });
  const corrupted = structuredClone(state);
  const player = corrupted.clubs[0].players[0];
  player.injuredDays = Number.NaN;
  player.suspensionMatches = Number.POSITIVE_INFINITY;
  player.goals = Number.NaN;
  player.assists = Number.POSITIVE_INFINITY;

  const report = validateGameWorld(corrupted);
  const codes = new Set(report.errors.map((error) => error.code));
  assert.ok(codes.has('PLAYER_NEGATIVE_UNAVAILABILITY'));
  assert.ok(codes.has('PLAYER_NEGATIVE_DEEP_STATS'));
});

test('Prompt 5: 10-season automated stress simulation preserves all world invariants every season', () => {
  let state = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Stress 10T', nationality: 'Brasil', philosophy: 'equilibrado' },
  });

  const SEASONS = 10;
  for (let s = 1; s <= SEASONS; s++) {
    let guard = 0;
    while (!state.seasonFinished && guard < 120) {
      guard++;
      state = advanceToMatchdaySmart(state).state;
      if (state.seasonFinished) break;
      const rng = createSeededRng(s * 7919 + guard * 41);
      state = simulateCurrentRound(state, () => rng.next());
      if (isCoachDismissed(state)) {
        const dismissedReport = validateGameWorld(state);
        assert.equal(dismissedReport.valid, true, JSON.stringify(dismissedReport.errors.slice(0, 5)));
        const offer = getDismissalOffers(state)[0];
        assert.ok(offer, 'A dismissed coach needs at least one offer');
        const hired = acceptDismissalOffer(state, offer.id);
        assert.equal(hired.error, undefined);
        state = hired.state;
        assert.equal(state.userClubId, offer.clubId);
      }
    }

    assert.equal(state.seasonFinished, true, `Season ${s} should finish cleanly`);
    const report = validateGameWorld(state);
    assert.equal(
      report.valid,
      true,
      `Season ${s} failed invariants: ${JSON.stringify(report.errors.slice(0, 5))}`
    );

    if (s < SEASONS) {
      state = startNextSeason(state);
      const afterRollover = validateGameWorld(state);
      assert.equal(
        afterRollover.valid,
        true,
        `Post-rollover season ${s + 1} failed invariants: ${JSON.stringify(afterRollover.errors.slice(0, 5))}`
      );
    }
  }
});
