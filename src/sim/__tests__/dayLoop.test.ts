import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../rng';
import { buildCalibrationClub } from './calibrate';
import {
  advanceWorldDay,
  recoverAndTrainPlayer,
  runDailySimulationCycle,
  runRecoveryAndTrainingPhase,
  type SimDayWorldInput,
} from '../world/dayLoop';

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

test('recovery and training phase is isolated from injuries and random state', () => {
  const club = buildCalibrationClub(21, 78, 'equilibrado', 20261231);
  const player = club.players[0];
  const recovered = recoverAndTrainPlayer(player, 'descanso', true);
  const phase = runRecoveryAndTrainingPhase(club, club.id, 'descanso');

  assert.equal(recovered.injuredDays, player.injuredDays);
  assert.ok(recovered.stamina >= player.stamina);
  assert.equal(phase.players.length, club.players.length);
  assert.equal(phase.youthAcademy.length, club.youthAcademy.length);
  assert.deepEqual(phase.players[0], recoverAndTrainPlayer(player, 'descanso', true));
});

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
