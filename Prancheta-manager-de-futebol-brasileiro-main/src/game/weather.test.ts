import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState } from './worldGenerator';
import { getNextUserFixture } from './simulationLoop';
import { createLiveMatchState, simulateFirstHalf } from './matchEngine';
import { handleSimWorkerRequest, resolveMatchEnvironment, runMatchSimulation } from '../sim';
import type { SimClub, SimMatchFixture } from '../sim';

test('same fixture climate is shared by full simulation, worker, live match, and saved result', () => {
  const state = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Clima Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 84021,
  });
  const fixture = getNextUserFixture(state)!;
  const home = state.clubs.find((club) => club.id === fixture.homeClubId)!;
  const away = state.clubs.find((club) => club.id === fixture.awayClubId)!;
  const simFixture = fixture as unknown as SimMatchFixture;
  const simHome = home as unknown as SimClub;
  const simAway = away as unknown as SimClub;
  const expectedEnvironment = resolveMatchEnvironment(fixture);
  const seed = 20261227;

  const full = runMatchSimulation(simFixture, simHome, simAway, { seed });
  const worker = handleSimWorkerRequest({
    id: 'weather-worker',
    type: 'SIMULATE_MATCH',
    payload: { fixture: simFixture, homeClub: simHome, awayClub: simAway, options: { seed } },
  });
  assert.equal(worker.ok, true);
  if (!worker.ok) throw new Error('Worker returned an error');
  if (worker.type !== 'SIMULATE_MATCH') throw new Error('Worker returned an unexpected response type');

  const live = createLiveMatchState(fixture, home, away, state.userClubId, seed);
  const firstHalf = simulateFirstHalf(fixture, home, away, state.userClubId, seed, 1);

  assert.deepEqual(full.fixture.environment, expectedEnvironment);
  assert.deepEqual(worker.result.fixture.environment, expectedEnvironment);
  assert.deepEqual(live.fixture.environment, expectedEnvironment);
  assert.deepEqual(firstHalf.fixture.environment, expectedEnvironment);
  assert.deepEqual(worker.result.fixture, full.fixture, 'Worker and direct engine share the same weather contract/result');

  const legacyFixture = { ...fixture };
  delete (legacyFixture as Partial<typeof legacyFixture>).environment;
  assert.equal(legacyFixture.environment, undefined, 'Old save fixtures may omit the optional environment');
  assert.deepEqual(resolveMatchEnvironment(legacyFixture), expectedEnvironment);
  const played = runMatchSimulation(legacyFixture as unknown as SimMatchFixture, simHome, simAway, { seed });
  assert.deepEqual(played.fixture.environment, expectedEnvironment);
});
