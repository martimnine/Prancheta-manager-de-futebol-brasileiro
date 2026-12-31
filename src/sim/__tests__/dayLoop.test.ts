import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../rng';
import { advanceWorldDay, runDailySimulationCycle, type SimDayWorldInput } from '../world/dayLoop';

const baseInput: SimDayWorldInput = {
  currentDay: 10,
  userClubId: 'club-user',
  trainingFocus: 'tatico',
  clubs: [],
  fixtures: [],
  freeAgents: [],
  hasPendingPress: false,
  hasPendingScene: false,
  hasUnresolvedUrgentConversation: false,
};

test('advanceWorldDay advances one deterministic day through the canonical phases', () => {
  const result = advanceWorldDay(baseInput, createSeededRng(20261231));

  assert.equal(result.value.nextDay, 11);
  assert.deepEqual(result.value.phasesExecuted, [
    'recuperacao',
    'treino',
    'lesoes',
    'mercado',
    'mensagens',
    'partidas',
    'financas',
    'salvar',
  ]);
  assert.equal(result.value.stoppedForDecision, false);
  assert.equal(result.value.stopReason, null);
});

test('advanceWorldDay halts before mutation when a decision is pending', () => {
  const result = advanceWorldDay(
    { ...baseInput, hasPendingScene: true },
    createSeededRng(20261231)
  );

  assert.equal(result.value.nextDay, baseInput.currentDay);
  assert.deepEqual(result.value.phasesExecuted, []);
  assert.equal(result.value.stoppedForDecision, true);
  assert.match(result.value.stopReason ?? '', /decisão em cena/);
});

test('runDailySimulationCycle remains an equivalent compatibility entry point', () => {
  const canonical = advanceWorldDay(baseInput, createSeededRng(77));
  const legacy = runDailySimulationCycle(baseInput, createSeededRng(77));

  assert.deepEqual(legacy, canonical);
});
