import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createNewGameState } from './worldGenerator';
import { migrateGameState } from './migration';
import {
  acknowledgeHotSeatHandoff,
  getActiveHumanManager,
  getHotSeatHumanClubIds,
  getHumanManagersForFixture,
  initializeHotSeatCareer,
  isHotSeatCareer,
  isHumanVsHumanFixture,
  markActiveManagerReady,
  resetHotSeatRoundReadiness,
  switchActiveHumanManager,
} from './hotSeatEngine';
import type { CoachAppearance, CoachContract, GameState, PressPrompt } from './types';

function buildBaseSoloState(seed = 202604): GameState {
  return createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach: {
      name: 'Ricardo Mendes',
      nationality: 'Brasil',
      philosophy: 'ofensivo',
    },
    seed,
  });
}

const APPEARANCE_A: CoachAppearance = {
  skinTone: 2,
  faceShape: 'oval',
  hairStyle: 'curto',
  hairColor: '#1f1f1f',
  beardStyle: 'curta',
  eyeStyle: 'focado',
  eyeColor: '#2d3a2e',
  mouthStyle: 'confiante',
  bodyType: 'atletico',
  outfit: 'agasalho',
};

const APPEARANCE_B: CoachAppearance = {
  skinTone: 4,
  faceShape: 'quadrado',
  hairStyle: 'ondulado',
  hairColor: '#3b2416',
  beardStyle: 'cheia',
  eyeStyle: 'normal',
  eyeColor: '#3a2a1d',
  mouthStyle: 'serio',
  bodyType: 'forte',
  outfit: 'terno',
};

test('initializeHotSeatCareer supports 2, 3 and 4 human managers deterministically without breaking the universe', () => {
  const base = buildBaseSoloState(7711);
  const serieAClubs = base.clubs.filter((c) => c.leagueId === 'br-serie-a-2026');
  const serieBClub = base.clubs.find((c) => c.leagueId === 'br-serie-b-2026')!;

  const twoPlayers = initializeHotSeatCareer(base, [
    { name: 'Ana Paula', clubId: serieAClubs[0].id, philosophy: 'ofensivo', appearance: APPEARANCE_A },
    { name: 'Bruno Lima', clubId: serieAClubs[1].id, philosophy: 'contra-ataque', appearance: APPEARANCE_B },
  ]);
  const twoPlayersRepeat = initializeHotSeatCareer(base, [
    { name: 'Ana Paula', clubId: serieAClubs[0].id, philosophy: 'ofensivo', appearance: APPEARANCE_A },
    { name: 'Bruno Lima', clubId: serieAClubs[1].id, philosophy: 'contra-ataque', appearance: APPEARANCE_B },
  ]);

  assert.equal(isHotSeatCareer(twoPlayers), true);
  assert.equal(twoPlayers.humanManagers?.length, 2);
  assert.equal(twoPlayers.activeHumanManagerIndex, 0);
  assert.equal(twoPlayers.hotSeatTurnHandoffPending, false);
  assert.equal(twoPlayers.userClubId, serieAClubs[0].id);
  assert.equal(twoPlayers.coach.name, 'Ana Paula');
  assert.equal(twoPlayers.clubs.length, base.clubs.length);
  assert.equal(twoPlayers.fixtures.length, base.fixtures.length);
  assert.equal(twoPlayers.freeAgents.length, base.freeAgents.length);
  assert.deepEqual(twoPlayers.humanManagers, twoPlayersRepeat.humanManagers);

  const threePlayers = initializeHotSeatCareer(base, [
    { name: 'Ana Paula', clubId: serieAClubs[0].id, philosophy: 'ofensivo' },
    { name: 'Bruno Lima', clubId: serieAClubs[1].id, philosophy: 'equilibrado' },
    { name: 'Caio Rocha', clubId: serieBClub.id, philosophy: 'contra-ataque' },
  ]);

  assert.equal(threePlayers.humanManagers?.length, 3);
  assert.deepEqual(getHotSeatHumanClubIds(threePlayers), [
    serieAClubs[0].id,
    serieAClubs[1].id,
    serieBClub.id,
  ]);

  // Switching to manager 2 in Série B updates leagueId and totalRounds cleanly
  const onSerieBManager = switchActiveHumanManager(threePlayers, 2);
  assert.equal(onSerieBManager.userClubId, serieBClub.id);
  assert.equal(onSerieBManager.leagueId, 'br-serie-b-2026');
  assert.equal(onSerieBManager.totalRounds, 22);
  assert.equal(onSerieBManager.coach.name, 'Caio Rocha');

  const fourPlayers = initializeHotSeatCareer(base, [
    { name: 'Jogador 1', clubId: serieAClubs[0].id },
    { name: 'Jogador 2', clubId: serieAClubs[1].id },
    { name: 'Jogador 3', clubId: serieAClubs[2].id },
    { name: 'Jogador 4', clubId: serieAClubs[3].id },
  ]);

  assert.equal(fourPlayers.humanManagers?.length, 4);
  assert.equal(getHotSeatHumanClubIds(fourPlayers).length, 4);
  assert.equal(
    fourPlayers.clubs.find((c) => c.id === serieAClubs[3].id)?.managerName,
    'Jogador 4'
  );
});

test('initializeHotSeatCareer rejects duplicate clubs, out-of-range manager counts, unknown clubs, and empty names', () => {
  const base = buildBaseSoloState(8801);
  const clubs = base.clubs.filter((c) => c.leagueId === 'br-serie-a-2026');

  assert.throws(
    () =>
      initializeHotSeatCareer(base, [
        { name: 'Técnico 1', clubId: clubs[0].id },
        { name: 'Técnico 2', clubId: clubs[0].id },
      ]),
    /mesmo|outro técnico humano|distinto/i
  );

  assert.throws(
    () => initializeHotSeatCareer(base, [{ name: 'Solo', clubId: clubs[0].id }]),
    /entre 2 e 4/i
  );

  assert.throws(
    () =>
      initializeHotSeatCareer(base, [
        { name: 'T1', clubId: clubs[0].id },
        { name: 'T2', clubId: clubs[1].id },
        { name: 'T3', clubId: clubs[2].id },
        { name: 'T4', clubId: clubs[3].id },
        { name: 'T5', clubId: clubs[4].id },
      ]),
    /entre 2 e 4/i
  );

  assert.throws(
    () =>
      initializeHotSeatCareer(base, [
        { name: 'T1', clubId: clubs[0].id },
        { name: 'T2', clubId: 'clb-inexistente' },
      ]),
    /não encontrado/i
  );

  assert.throws(
    () =>
      initializeHotSeatCareer(base, [
        { name: '   ', clubId: clubs[0].id },
        { name: 'T2', clubId: clubs[1].id },
      ]),
    /nome válido/i
  );
});

test('switchActiveHumanManager perfectly isolates confidence, objectives, contract, sackedAlert, press, appearance and club', () => {
  const base = buildBaseSoloState(9902);
  const clubs = base.clubs.filter((c) => c.leagueId === 'br-serie-a-2026');

  let state = initializeHotSeatCareer(base, [
    {
      id: 'mgr-alpha',
      name: 'Helena Costa',
      nationality: 'Brasil',
      clubId: clubs[0].id,
      philosophy: 'ofensivo',
      appearance: APPEARANCE_A,
      boardConfidence: 78,
      supporterConfidence: 80,
    },
    {
      id: 'mgr-beta',
      name: 'Diego Torres',
      nationality: 'Argentina',
      clubId: clubs[1].id,
      philosophy: 'contra-ataque',
      appearance: APPEARANCE_B,
      boardConfidence: 65,
      supporterConfidence: 60,
    },
    {
      id: 'mgr-gamma',
      name: 'Marcos Silva',
      nationality: 'Uruguai',
      clubId: clubs[2].id,
      philosophy: 'equilibrado',
      boardConfidence: 72,
      supporterConfidence: 70,
    },
  ]);

  const contractAlpha: CoachContract = {
    clubId: clubs[0].id,
    clubName: clubs[0].name,
    monthlySalary: 320_000,
    durationMonths: 24,
    signedDay: 1,
    signedSeasonYear: 2026,
    targetObjective: 'Título nacional',
  };

  const pressAlpha: PressPrompt = {
    id: 'press-alpha-10',
    day: 10,
    question: 'Helena, o elenco está pronto para o clássico?',
    options: [
      {
        id: 'opt-a',
        label: 'Vamos jogar para vencer.',
        moraleDelta: 2,
        boardDelta: 1,
        supporterDelta: 3,
        headline: 'Helena demonstra confiança antes do clássico',
      },
    ],
  };

  // Mutate live fields while Manager 0 is active
  state = {
    ...state,
    boardConfidence: 91,
    supporterConfidence: 94,
    objectives: [
      {
        id: 'obj-alpha-custom',
        title: 'Conquistar o G4 com saldo positivo',
        targetRankMax: 4,
        status: 'cumprido',
      },
    ],
    coachContract: contractAlpha,
    sackedAlert: null,
    pendingPress: pressAlpha,
    coach: {
      ...state.coach,
      name: 'Helena Costa Jr.',
      appearance: { ...APPEARANCE_A, outfit: 'polo' },
    },
  };

  assert.equal(getActiveHumanManager(state)?.boardConfidence, 91);
  assert.equal(getActiveHumanManager(state)?.name, 'Helena Costa Jr.');

  // Switch by ID to Manager 1
  state = switchActiveHumanManager(state, 'mgr-beta');
  assert.equal(state.activeHumanManagerIndex, 1);
  assert.equal(state.userClubId, clubs[1].id);
  assert.equal(state.coach.name, 'Diego Torres');
  assert.equal(state.coach.nationality, 'Argentina');
  assert.equal(state.coach.appearance?.outfit, 'terno');
  assert.equal(state.boardConfidence, 65);
  assert.equal(state.supporterConfidence, 60);
  assert.equal(state.coachContract, null);
  assert.equal(state.sackedAlert, null);
  assert.notEqual(state.objectives[0].id, 'obj-alpha-custom');

  // Mutate Manager 1 live fields (including sackedAlert & different club)
  state = {
    ...state,
    boardConfidence: 22,
    supporterConfidence: 19,
    sackedAlert: {
      clubName: clubs[1].name,
      reason: 'Sequência de 6 derrotas consecutivas',
      day: 42,
    },
    pendingPress: null,
    objectives: [
      {
        id: 'obj-beta-survive',
        title: 'Evitar o rebaixamento',
        targetRankMax: 16,
        status: 'em_risco',
      },
    ],
  };

  // Switch by index to Manager 2
  state = switchActiveHumanManager(state, 2);
  assert.equal(state.activeHumanManagerIndex, 2);
  assert.equal(state.userClubId, clubs[2].id);
  assert.equal(state.boardConfidence, 72);
  assert.equal(state.sackedAlert, null);

  // Switch back to Manager 0 and confirm zero leakage
  state = switchActiveHumanManager(state, 0);
  assert.equal(state.activeHumanManagerIndex, 0);
  assert.equal(state.userClubId, clubs[0].id);
  assert.equal(state.coach.name, 'Helena Costa Jr.');
  assert.equal(state.coach.appearance?.outfit, 'polo');
  assert.equal(state.boardConfidence, 91);
  assert.equal(state.supporterConfidence, 94);
  assert.deepEqual(state.coachContract, contractAlpha);
  assert.equal(state.sackedAlert, null);
  assert.equal(state.pendingPress?.id, 'press-alpha-10');
  assert.equal(state.objectives[0].id, 'obj-alpha-custom');
  assert.equal(state.boardAlertActive, false);

  // Switch back to Manager 1 and verify sackedAlert & low confidence persisted
  state = switchActiveHumanManager(state, 'mgr-beta');
  assert.equal(state.boardConfidence, 22);
  assert.equal(state.supporterConfidence, 19);
  assert.equal(state.boardAlertActive, true);
  assert.equal(state.sackedAlert?.clubName, clubs[1].name);
  assert.equal(state.sackedAlert?.day, 42);
  assert.equal(state.pendingPress, null);
  assert.equal(state.objectives[0].id, 'obj-beta-survive');

  // Invalid target throws
  assert.throws(() => switchActiveHumanManager(state, 99), /inválido/i);
  assert.throws(() => switchActiveHumanManager(state, 'mgr-nao-existe'), /inválido/i);
});

test('markActiveManagerReady cycles through all managers until allReady and resetHotSeatRoundReadiness restores turn 0', () => {
  const base = buildBaseSoloState(4412);
  const clubs = base.clubs.filter((c) => c.leagueId === 'br-serie-a-2026');

  const initial = initializeHotSeatCareer(base, [
    { id: 'p1', name: 'P1', clubId: clubs[0].id },
    { id: 'p2', name: 'P2', clubId: clubs[1].id },
    { id: 'p3', name: 'P3', clubId: clubs[2].id },
  ]);

  // P1 makes a live confidence update and clicks Ready
  const p1Edited: GameState = { ...initial, boardConfidence: 83 };
  const step1 = markActiveManagerReady(p1Edited);
  assert.equal(step1.allReady, false);
  assert.equal(step1.nextPendingManager?.id, 'p2');
  assert.equal(step1.state.hotSeatTurnHandoffPending, true);
  assert.equal(step1.state.activeHumanManagerIndex, 1);
  assert.equal(step1.state.userClubId, clubs[1].id);
  assert.equal(step1.state.humanManagers?.[0].readyForRound, true);
  assert.equal(step1.state.humanManagers?.[0].boardConfidence, 83);
  assert.equal(step1.state.humanManagers?.[1].readyForRound, false);

  // P2 acknowledges handoff
  const p2Active = acknowledgeHotSeatHandoff(step1.state);
  assert.equal(p2Active.hotSeatTurnHandoffPending, false);
  assert.equal(p2Active.userClubId, clubs[1].id);

  // P2 clicks Ready -> moves to P3
  const step2 = markActiveManagerReady(p2Active);
  assert.equal(step2.allReady, false);
  assert.equal(step2.nextPendingManager?.id, 'p3');
  assert.equal(step2.state.hotSeatTurnHandoffPending, true);
  assert.equal(step2.state.activeHumanManagerIndex, 2);
  assert.equal(step2.state.humanManagers?.[1].readyForRound, true);

  // P3 confirms switch & edits supporterConfidence then clicks Ready -> allReady!
  const p3Active: GameState = {
    ...switchActiveHumanManager(step2.state, 'p3'),
    supporterConfidence: 88,
  };
  assert.equal(p3Active.hotSeatTurnHandoffPending, false);
  const step3 = markActiveManagerReady(p3Active);
  assert.equal(step3.allReady, true);
  assert.equal(step3.nextPendingManager, null);
  assert.equal(step3.state.hotSeatTurnHandoffPending, false);
  assert.ok(step3.state.humanManagers?.every((m) => m.readyForRound === true));

  // After round simulation, reset readiness returns to P1 while preserving P3's live edit
  const afterReset = resetHotSeatRoundReadiness(step3.state);
  assert.equal(afterReset.activeHumanManagerIndex, 0);
  assert.equal(afterReset.userClubId, clubs[0].id);
  assert.equal(afterReset.boardConfidence, 83);
  assert.equal(afterReset.hotSeatTurnHandoffPending, false);
  assert.ok(afterReset.humanManagers?.every((m) => m.readyForRound === false));
  assert.equal(afterReset.humanManagers?.[2].supporterConfidence, 88);

  // Out-of-order wrap test: start from P3, wrap to P1, then P2
  const startedAtP3 = switchActiveHumanManager(afterReset, 'p3');
  const wrap1 = markActiveManagerReady(startedAtP3);
  assert.equal(wrap1.allReady, false);
  assert.equal(wrap1.nextPendingManager?.id, 'p1');
  const wrap2 = markActiveManagerReady(wrap1.state);
  assert.equal(wrap2.allReady, false);
  assert.equal(wrap2.nextPendingManager?.id, 'p2');
  const wrap3 = markActiveManagerReady(wrap2.state);
  assert.equal(wrap3.allReady, true);
  assert.equal(wrap3.nextPendingManager, null);
});

test('isHumanVsHumanFixture and getHumanManagersForFixture detect Human vs Human derbies accurately', () => {
  const base = buildBaseSoloState(5523);
  const clubs = base.clubs.filter((c) => c.leagueId === 'br-serie-a-2026');

  const hotSeat = initializeHotSeatCareer(base, [
    { id: 'h1', name: 'Carlos', clubId: clubs[0].id },
    { id: 'h2', name: 'Fernanda', clubId: clubs[1].id },
  ]);

  const humanVsHuman = hotSeat.fixtures.find(
    (f) =>
      (f.homeClubId === clubs[0].id && f.awayClubId === clubs[1].id) ||
      (f.homeClubId === clubs[1].id && f.awayClubId === clubs[0].id)
  );
  assert.ok(humanVsHuman, 'Expected a Série A fixture between the two human clubs');
  assert.equal(isHumanVsHumanFixture(hotSeat, humanVsHuman), true);

  const participants = getHumanManagersForFixture(hotSeat, humanVsHuman);
  assert.equal(participants.isHumanDerby, true);
  assert.ok(participants.homeManager);
  assert.ok(participants.awayManager);
  assert.notEqual(participants.homeManager.id, participants.awayManager.id);

  const humanVsAi = hotSeat.fixtures.find(
    (f) =>
      (f.homeClubId === clubs[0].id && f.awayClubId === clubs[5].id) ||
      (f.homeClubId === clubs[5].id && f.awayClubId === clubs[0].id)
  );
  assert.ok(humanVsAi);
  assert.equal(isHumanVsHumanFixture(hotSeat, humanVsAi), false);

  const aiVsAi = hotSeat.fixtures.find(
    (f) => f.homeClubId === clubs[4].id && f.awayClubId === clubs[5].id
  );
  assert.ok(aiVsAi);
  assert.equal(isHumanVsHumanFixture(hotSeat, aiVsAi), false);
});

test('100% retrocompatibility with solo saves and migration preservation', () => {
  const solo = buildBaseSoloState(6634);
  const sampleFixture = solo.fixtures[0];

  assert.equal(isHotSeatCareer(solo), false);
  assert.equal(getActiveHumanManager(solo), null);
  assert.equal(switchActiveHumanManager(solo, 0), solo);
  assert.equal(resetHotSeatRoundReadiness(solo), solo);
  assert.equal(acknowledgeHotSeatHandoff(solo), solo);
  assert.equal(isHumanVsHumanFixture(solo, sampleFixture), false);
  assert.deepEqual(getHotSeatHumanClubIds(solo), [solo.userClubId]);

  const soloReady = markActiveManagerReady(solo);
  assert.equal(soloReady.allReady, true);
  assert.equal(soloReady.nextPendingManager, null);
  assert.equal(soloReady.state, solo);

  // Migration preserves solo saves without adding hot-seat fields
  const migratedSolo = migrateGameState(solo);
  assert.equal(isHotSeatCareer(migratedSolo), false);
  assert.equal(migratedSolo.humanManagers, undefined);

  // Migration preserves hot-seat saves intact
  const clubs = solo.clubs.filter((c) => c.leagueId === 'br-serie-a-2026');
  const hotSeat = initializeHotSeatCareer(solo, [
    { id: 's1', name: 'T1', clubId: clubs[0].id },
    { id: 's2', name: 'T2', clubId: clubs[1].id },
  ]);
  const migratedHotSeat = migrateGameState(hotSeat);
  assert.equal(isHotSeatCareer(migratedHotSeat), true);
  assert.equal(migratedHotSeat.humanManagers?.length, 2);
  assert.equal(migratedHotSeat.activeHumanManagerIndex, 0);
});

test('hotSeatEngine.ts static purity audit: pure TypeScript, deterministic, no forbidden imports or silent catches', () => {
  const filePath = path.resolve('src/game/hotSeatEngine.ts');
  const content = fs.readFileSync(filePath, 'utf-8');

  assert.doesNotMatch(content, /from\s+['"](react|react-dom|@capacitor|@tauri-apps)/i);
  assert.doesNotMatch(content, /\b(window|document)\./);
  assert.doesNotMatch(content, /\bMath\.random\s*\(/);
  assert.doesNotMatch(content, /\bDate\.now\s*\(/);
  assert.doesNotMatch(content, /catch\s*(\([^)]*\))?\s*\{\s*\}/);
});
