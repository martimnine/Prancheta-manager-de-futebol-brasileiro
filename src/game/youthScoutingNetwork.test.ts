import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState } from './worldGenerator';
import { migrateGameState } from './migration';
import {
  YOUTH_SCOUTING_REGIONS,
  advanceDay,
  advanceYouthScoutingDay,
  cancelYouthScoutingMission,
  startYouthScoutingMission,
} from './simulationLoop';
import { generateContextualMediaStory } from '../sim';
import type { GameState } from './types';

function collectAllPlayers(state: GameState) {
  const map = new Map<string, { potential: number }>();
  for (const club of state.clubs) {
    for (const p of club.players) map.set(p.id, { potential: p.potential });
    for (const y of club.youthAcademy) map.set(y.id, { potential: y.potential });
  }
  for (const fa of state.freeAgents) {
    map.set(fa.id, { potential: fa.potential });
  }
  return map;
}

test('BASE-01: regional youth scouting is deterministic, idempotent per day, and preserves existing players and potential', () => {
  const region = YOUTH_SCOUTING_REGIONS[0];
  const baseA = createNewGameState({ userClubId: 'clb-rubro', coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'equilibrado' }, seed: 202601 });
  const baseB = createNewGameState({ userClubId: 'clb-rubro', coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'equilibrado' }, seed: 202601 });
  const initialPlayers = collectAllPlayers(baseA);
  const initialUserBudget = baseA.clubs.find((c) => c.id === 'clb-rubro')!.budget;

  const startA = startYouthScoutingMission(baseA, region.id);
  const startB = startYouthScoutingMission(baseB, region.id);

  assert.equal(startA.error, undefined);
  assert.ok(startA.assignment);
  assert.deepEqual(startA.assignment, startB.assignment);

  const budgetAfterStart = startA.state.clubs.find((c) => c.id === 'clb-rubro')!.budget;
  assert.equal(budgetAfterStart, initialUserBudget - region.costBRL);

  // Idempotency guard on the same day before advancing
  const sameDayAttempt = advanceYouthScoutingDay(startA.state);
  assert.deepEqual(sameDayAttempt.youthScoutAssignments, startA.state.youthScoutAssignments);
  assert.deepEqual(sameDayAttempt.youthScoutReports, startA.state.youthScoutReports);

  let currA = startA.state;
  let currB = startB.state;
  for (let d = 0; d < region.durationDays; d++) {
    currA = advanceDay(currA);
    currB = advanceDay(currB);

    // Repeating advanceYouthScoutingDay on the same day must be a no-op
    const repeated = advanceYouthScoutingDay(currA);
    assert.deepEqual(repeated.youthScoutAssignments, currA.youthScoutAssignments);
    assert.deepEqual(repeated.youthScoutReports, currA.youthScoutReports);
  }

  assert.deepEqual(currA.youthScoutAssignments, currB.youthScoutAssignments);
  assert.deepEqual(currA.youthScoutReports, currB.youthScoutReports);

  const completedAssignment = currA.youthScoutAssignments?.[0];
  assert.ok(completedAssignment);
  assert.equal(completedAssignment.status, 'completed');
  assert.equal(completedAssignment.progressDays, region.durationDays);
  assert.ok((currA.youthScoutReports ?? []).length >= 1);

  const afterPlayers = collectAllPlayers(currA);
  // Every report points to an already-persisted playerId and never clones or mutates potential
  for (const report of currA.youthScoutReports ?? []) {
    const persisted = initialPlayers.get(report.playerId);
    assert.ok(persisted, `Reported player ${report.playerId} must exist in initial world`);
    const current = afterPlayers.get(report.playerId);
    assert.ok(current);
    assert.equal(
      current.potential,
      persisted.potential,
      'Hidden player potential must never be mutated by youth scouting'
    );
    assert.ok(report.estimatedPotentialRange[0] <= report.estimatedPotentialRange[1]);
    assert.ok(report.estimatedOverallRange[0] <= report.estimatedOverallRange[1]);
  }
});

test('BASE-01: deduplicates players across regions, enforces guards, and supports cancellation', () => {
  let state = createNewGameState({ userClubId: 'clb-rubro', coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'equilibrado' }, seed: 445566 });

  const m1 = startYouthScoutingMission(state, 'sudeste_metropolitano');
  assert.equal(m1.error, undefined);
  state = m1.state;

  // Duplicate region while active must fail
  const dup = startYouthScoutingMission(state, 'sudeste_metropolitano');
  assert.ok(dup.error);

  const m2 = startYouthScoutingMission(state, 'sul_celeiro');
  assert.equal(m2.error, undefined);
  state = m2.state;

  // Third simultaneous active mission must be blocked by max limit
  const m3 = startYouthScoutingMission(state, 'nordeste_litoral');
  assert.ok(m3.error);

  // Cancel second mission, verify status and ability to start another region
  const cancelRes = cancelYouthScoutingMission(state, m2.assignment!.id);
  assert.equal(cancelRes.error, undefined);
  state = cancelRes.state;
  assert.equal(
    state.youthScoutAssignments?.find((a) => a.id === m2.assignment!.id)?.status,
    'cancelled'
  );

  const m4 = startYouthScoutingMission(state, 'nordeste_litoral');
  assert.equal(m4.error, undefined);
  state = m4.state;

  for (let d = 0; d < 5; d++) {
    state = advanceDay(state);
  }

  const reports = state.youthScoutReports ?? [];
  const reportedIds = reports.map((r) => r.playerId);
  assert.equal(
    new Set(reportedIds).size,
    reportedIds.length,
    'Reports across multiple regions must deduplicate playerId'
  );
});

test('BASE-01: migrateGameState preserves youth scouting fields inertly for legacy saves', () => {
  const fresh = createNewGameState({ userClubId: 'clb-rubro', coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'equilibrado' }, seed: 7788 });
  const legacyRaw = { ...fresh } as GameState & {
    youthScoutAssignments?: unknown;
    youthScoutReports?: unknown;
  };
  delete legacyRaw.youthScoutAssignments;
  delete legacyRaw.youthScoutReports;

  const migrated = migrateGameState(legacyRaw);
  assert.deepEqual(migrated.youthScoutAssignments, []);
  assert.deepEqual(migrated.youthScoutReports, []);
  assert.equal(
    migrated.clubs.find((c) => c.id === 'clb-rubro')!.budget,
    fresh.clubs.find((c) => c.id === 'clb-rubro')!.budget
  );
});

test('IMR-01: contextual media story reflects tactical possession/formation deterministically', () => {
  const res = generateContextualMediaStory({
    currentDay: 14,
    coachName: 'Carlos Silva',
    clubName: 'Rubro Clube',
    clubShort: 'RUB',
    oppName: 'Alviverde FC',
    oppShort: 'ALV',
    round: 4,
    rank: 7,
    won: true,
    lost: false,
    drew: false,
    goalsFor: 2,
    goalsAgainst: 0,
    streakWins: 1,
    streakLosses: 0,
    boardConfidence: 74,
    supporterConfidence: 72,
    formation: '4-2-3-1',
    userPossession: 61,
    recentMediaHistory: [],
  });

  assert.equal(res.value.templateKey, 'tactical_control_dominance');
  assert.ok(res.value.title.includes('61%'));
  assert.ok(res.value.pressPrompt?.question.includes('4-2-3-1'));
});
