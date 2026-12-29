import test from 'node:test';
import assert from 'node:assert/strict';
import { registerPlayerPromise } from './clubLifeEngine';
import {
  getExpiringContractsPreview,
  getLastContractRolloverReport,
  getRenewalEligibility,
  MIN_USER_SQUAD_AFTER_EXPIRY,
} from './contractsEngine';
import { migrateGameState } from './migration';
import {
  getUserClub,
  renewPlayerContract,
  renewPlayerContractCustom,
  signFreeAgent,
  startNextSeason,
} from './simulationLoop';
import { exportSaveJson, importSaveJson } from './storage';
import type { GameState, Player } from './types';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';

const base = createNewGameState({
  userClubId: 'clb-rubro',
  leagueId: 'br-serie-a-2026',
  coach: { name: 'Técnico Contratos', nationality: 'Brasil', philosophy: 'equilibrado' },
  seed: 909,
});

function closed(edit: (p: Player, i: number, isUser: boolean) => Player): GameState {
  return {
    ...base,
    currentDay: 200,
    seasonFinished: true,
    fixtures: base.fixtures.map((f) => ({ ...f, played: true, homeGoals: 1, awayGoals: 0 })),
    clubs: base.clubs.map((c) => ({
      ...c,
      players: c.players.map((p, i) => edit({ ...p, age: 26, contractYears: 3 }, i, c.id === base.userClubId)),
    })),
  };
}

const outfield = getUserClub(base).players.filter((p) => p.position !== 'GK');
const [leaving, staying, loaned] = outfield;

test('contrato vencido do usuário vai para os agentes livres, com prévia e relatório', () => {
  const state = closed((p, _i, isUser) =>
    isUser && p.id === leaving.id
      ? { ...p, contractYears: 1 }
      : isUser && p.id === staying.id
        ? { ...p, weeklyWage: 31_337 }
        : p,
  );
  const preview = getExpiringContractsPreview(state);
  assert.deepEqual(preview.departures.map((d) => d.playerId), [leaving.id]);
  assert.equal(preview.departures[0].destination, 'agente_livre');

  const next = startNextSeason(state);
  const club = getUserClub(next);
  assert.equal(club.players.some((p) => p.id === leaving.id), false);
  assert.equal(club.startingIds.includes(leaving.id), false);
  assert.equal(club.players.length, preview.squadSizeAfter);
  const free = next.freeAgents.filter((p) => p.id === leaving.id);
  assert.equal(free.length, 1);
  assert.equal(free[0].status, 'free_agent');
  assert.equal(club.players.find((p) => p.id === staying.id)!.weeklyWage, 31_337);

  const report = getLastContractRolloverReport(next)!;
  assert.deepEqual(report.departures, preview.departures);
  assert.equal(report.weeklyWageSaved, leaving.weeklyWage);
  assert.deepEqual(getLastContractRolloverReport(importSaveJson(exportSaveJson(next)).state!), report);
  assert.equal(validateGameWorld(next).valid, true);

  const resigned = signFreeAgent(next, leaving.id);
  assert.equal(resigned.error, undefined);
  assert.ok(getUserClub(resigned.state).players.find((p) => p.id === leaving.id)!.contractYears >= 2);
});

test('empréstimos e pré-contratos seguem as próprias regras', () => {
  const rival = base.clubs.find((c) => c.id !== base.userClubId)!;
  const state: GameState = {
    ...closed((p) => (p.id === loaned.id || p.id === leaving.id ? { ...p, contractYears: 1 } : p)),
    loans: [{ id: 'l1', playerId: loaned.id, playerName: loaned.name, fromClubId: rival.id, toClubId: base.userClubId, toClubShort: 'X', weeksRemaining: 10, feeReceived: 0 }],
    pendingPreContracts: [{ id: 'pc1', playerId: leaving.id, playerName: leaving.name, position: leaving.position, overall: leaving.overall, fromClubId: base.userClubId, fromClubName: 'X', toClubId: rival.id, agreedWeeklyWage: 50_000, signedDay: 100, arrivalSeasonYear: base.seasonYear + 1 }],
  };
  const preview = getExpiringContractsPreview(state);
  assert.equal(preview.departures.length, 1);
  assert.equal(preview.departures[0].destinationClubId, rival.id);
  assert.equal(getRenewalEligibility(state, loaned.id).allowed, false);

  const next = startNextSeason(state);
  assert.ok(getUserClub(next).players.some((p) => p.id === loaned.id));
  assert.ok(next.clubs.find((c) => c.id === rival.id)!.players.some((p) => p.id === leaving.id));
  assert.deepEqual(getLastContractRolloverReport(next)!.departures, preview.departures);
});

test('IA renova e mantém elencos; usuário sem renovações fica com o mínimo jogável', () => {
  const state = closed((p) => ({ ...p, contractYears: 1 }));
  const next = startNextSeason(state);
  const report = getLastContractRolloverReport(next)!;
  assert.ok(report.aiRenewals > 0);
  assert.ok(report.aiReleases > 0);
  for (const club of next.clubs) {
    assert.ok(club.players.every((p) => p.contractYears >= 1));
    if (club.id !== next.userClubId) {
      assert.equal(club.players.length, state.clubs.find((c) => c.id === club.id)!.players.length);
    }
  }
  const user = getUserClub(next);
  assert.ok(user.players.length >= MIN_USER_SQUAD_AFTER_EXPIRY);
  assert.equal(report.emergencyReinforcements.length, user.players.length);
  assert.equal(validateGameWorld(next).valid, true);
});

test('renovação não permite acumular moral', () => {
  const state = closed((p) =>
    p.id === leaving.id ? { ...p, contractYears: 1, morale: 60 } : p.id === staying.id ? { ...p, morale: 60 } : p,
  );
  const first = renewPlayerContractCustom(state, leaving.id, 1);
  assert.equal(first.error, undefined);
  const renewed = getUserClub(first.state).players.find((p) => p.id === leaving.id)!;
  assert.equal(renewed.morale, 69);
  assert.ok(renewPlayerContractCustom(first.state, leaving.id, 1).error);
  assert.ok(renewPlayerContract(first.state, leaving.id, 1).error);
  assert.ok(registerPlayerPromise(first.state, leaving.id, 'renovacao').error);

  const early = renewPlayerContractCustom(state, staying.id, 1);
  assert.equal(getUserClub(early.state).players.find((p) => p.id === staying.id)!.morale, 60);
});

test('migração dá um ano de carência a contratos zerados e é idempotente', () => {
  const legacy: GameState = {
    ...base,
    clubs: base.clubs.map((c) => ({ ...c, players: c.players.map((p, i) => (i === 0 ? { ...p, contractYears: 0 } : p)) })),
  };
  delete legacy.lastContractRolloverReport;
  const migrated = migrateGameState(legacy);
  assert.ok(migrated.clubs.every((c) => c.players[0].contractYears === 1));
  assert.equal(migrated.lastContractRolloverReport, null);
  assert.ok(migrateGameState(migrated).clubs.every((c) => c.players[0].contractYears === 1));
});
