import test from 'node:test';
import assert from 'node:assert/strict';
import { CURRENT_SAVE_VERSION } from './constants';
import { migrateGameState } from './migration';
import { exportSaveJson } from './storage';
import { createNewGameState } from './worldGenerator';
import type { GameState } from './types';

test('Phase 1: new game uses save version 2.0 and initializes competitions + history containers', () => {
  const state = createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 2026,
  });

  assert.equal(state.version, CURRENT_SAVE_VERSION);
  assert.equal(state.dataProfile, 'fictional');
  assert.ok(state.competitions && state.competitions.length >= 4);
  assert.ok(state.fixtures.every((f) => Boolean(f.competitionId)));
  assert.ok(state.clubHistory && state.clubHistory['clb-alviverde']);
  assert.ok(state.coachHistory && state.coachHistory.coachName === 'Treinador Teste');
  assert.ok(state.playerHistory && Object.keys(state.playerHistory).length >= 20);
});

test('Phase 1: migrateGameState safely upgrades v1.4 saves without resetting career or duplicating records', () => {
  const base = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Rogério Silva', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 77,
  });

  // Simulate a v1.4 single-league save lacking v2.0 fields + containing duplicate entries
  const serieAClubs = base.clubs.filter((c) => c.leagueId === 'br-serie-a-2026');
  const serieAFixtures = base.fixtures.filter((f) => f.competitionId === 'br-serie-a-2026');
  const legacyClub = {
    ...serieAClubs[0],
    budget: 42_500_000,
    players: [serieAClubs[0].players[0], ...serieAClubs[0].players],
  };
  const legacyFixture = { ...serieAFixtures[0] };
  delete legacyFixture.competitionId;

  const legacySave = {
    ...base,
    version: '1.4',
    currentRound: 12,
    currentDay: 45,
    boardConfidence: 88,
    clubs: [legacyClub, ...serieAClubs],
    fixtures: [
      legacyFixture,
      ...serieAFixtures.slice(1).map((f) => ({ ...f, competitionId: undefined })),
    ],
    trophies: [
      {
        id: 'trp-1',
        title: 'Campeão Estadual',
        competition: 'Estadual',
        year: 2025,
        clubName: legacyClub.name,
        tier: 1 as const,
      },
    ],
  } as unknown as GameState;

  delete legacySave.dataProfile;
  delete legacySave.dataPackId;
  delete legacySave.dataPackName;
  delete legacySave.competitions;
  delete legacySave.clubHistory;
  delete legacySave.playerHistory;
  delete legacySave.coachHistory;
  delete legacySave.historicalRecords;

  const migrated = migrateGameState(legacySave);

  assert.equal(migrated.version, CURRENT_SAVE_VERSION);
  assert.equal(migrated.dataProfile, 'fictional');
  assert.equal(migrated.currentRound, 12);
  assert.equal(migrated.currentDay, 45);
  assert.equal(migrated.boardConfidence, 88);
  assert.equal(migrated.trophies?.length, 1);
  assert.equal(migrated.clubs.length, 20);
  assert.equal(migrated.clubs[0].budget, 42_500_000);
  assert.equal(migrated.clubs[0].players.length, 23);
  assert.equal(migrated.fixtures.length, 380);
  assert.ok(migrated.fixtures.every((f) => f.competitionId === 'br-serie-a-2026'));
  assert.equal(migrated.competitions?.length, 1);
  assert.equal(migrated.competitions?.[0].clubIds.length, 20);
  assert.equal(migrated.coachHistory?.titles, 1);
  assert.ok(migrated.clubHistory?.['clb-rubro']);

  // Idempotency check
  const twice = migrateGameState(migrated);
  assert.equal(twice.clubs.length, migrated.clubs.length);
  assert.equal(twice.fixtures.length, migrated.fixtures.length);
  assert.equal(twice.competitions?.length, migrated.competitions?.length);
});

test('Phase 1: exportSaveJson preserves v2.0 structure cleanly', () => {
  const state = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Fernanda', nationality: 'Brasil', philosophy: 'contra-ataque' },
    seed: 901,
  });

  const json = exportSaveJson(state);
  const parsed = JSON.parse(json) as GameState;
  const rehydrated = migrateGameState(parsed);

  assert.equal(rehydrated.version, CURRENT_SAVE_VERSION);
  assert.equal(rehydrated.userClubId, 'clb-celeste');
  assert.equal(rehydrated.clubs.length, 32);
  assert.ok((rehydrated.competitions?.length ?? 0) >= 4);
});
