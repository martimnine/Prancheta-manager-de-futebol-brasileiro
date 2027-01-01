import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURRENT_SAVE_VERSION } from './constants';
import {
  DEFAULT_CAREER_EVENT_LOG_RETENTION,
  appendCareerEventLog,
  createCareerEventLogEntry,
  createEmptyCareerEventLog,
  queryCareerEventLog,
} from './careerEventLog';
import {
  executeCareerCommand,
  type CareerCommand,
} from './careerCommandBus';
import {
  SaveMigrationError,
  migrateGameState,
  tryMigrateGameState,
} from './migration';
import {
  CURRENT_RULE_VERSION,
  SEED_SUBSYSTEMS,
  deriveSubsystemSeed,
} from './saveMetadata';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';
import type { GameState } from './types';

function makeCareer(seed = 2026): GameState {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Arquiteto Fase 1', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

test('Phase 1.2 & 1.5: deriveSubsystemSeed is deterministic and isolates all 7 named subsystems', () => {
  const globalSeed = 20260417;
  const discriminator = 'br-serie-a-round-1';

  const firstPass = SEED_SUBSYSTEMS.map((sub) =>
    deriveSubsystemSeed(globalSeed, sub, discriminator)
  );
  const secondPass = SEED_SUBSYSTEMS.map((sub) =>
    deriveSubsystemSeed(globalSeed, sub, discriminator)
  );

  // Determinism across invocations
  assert.deepEqual(firstPass, secondPass);

  // Zero collisions across subsystems for the same globalSeed + discriminator
  const uniqueSeeds = new Set(firstPass);
  assert.equal(uniqueSeeds.size, SEED_SUBSYSTEMS.length);

  // All derived seeds are positive unsigned 32-bit integers
  for (const seed of firstPass) {
    assert.ok(Number.isInteger(seed) && seed >= 1 && seed <= 0xffffffff);
  }

  // Discriminator separation within the same subsystem
  const discA = deriveSubsystemSeed(globalSeed, 'matches', 'fix-1');
  const discB = deriveSubsystemSeed(globalSeed, 'matches', 'fix-2');
  assert.notEqual(discA, discB);

  // Global seed separation
  const otherGlobal = deriveSubsystemSeed(globalSeed + 1, 'matches', 'fix-1');
  assert.notEqual(discA, otherGlobal);
});

test('Phase 1.4: careerEventLog creates deterministic IDs, filters accurately, and compacts overflow + older seasons', () => {
  const e1 = createCareerEventLogEntry({
    day: 5,
    season: 2026,
    type: 'tactics_updated',
    entityId: 'clb-alviverde',
    origin: 'user',
    consequence: 'Formação alterada para 4-2-3-1.',
    sourceCommand: 'update_tactics',
  });
  const e1Repeat = createCareerEventLogEntry({
    day: 5,
    season: 2026,
    type: 'tactics_updated',
    entityId: 'clb-alviverde',
    origin: 'user',
    consequence: 'Formação alterada para 4-2-3-1.',
    sourceCommand: 'update_tactics',
  });

  assert.equal(e1.id, e1Repeat.id);
  assert.equal(e1.ruleVersion, CURRENT_RULE_VERSION);

  // Retention test: record 420 events across 3 seasons (default cap is 300)
  let log = createEmptyCareerEventLog();
  const batch = [];
  for (let i = 0; i < 420; i++) {
    const season = i < 140 ? 2026 : i < 280 ? 2027 : 2028;
    const day = (i % 140) + 1;
    batch.push(
      createCareerEventLogEntry({
        day,
        season,
        type: i % 3 === 0 ? 'match_simulated' : 'day_advanced',
        entityId: i % 2 === 0 ? 'clb-alviverde' : 'fix-common',
        origin: i % 3 === 0 ? 'simulation' : 'user',
        consequence: `Evento sequencial #${i + 1}`,
        sourceCommand: i % 3 === 0 ? 'simulate_round' : 'advance_day',
        sequence: i + 1,
      })
    );
  }

  log = appendCareerEventLog(log, batch);
  assert.equal(log.entries.length, DEFAULT_CAREER_EVENT_LOG_RETENTION);
  assert.equal(log.totalRecorded, 420);
  assert.ok(log.archivedSummaries.length >= 1);

  const archivedCount = log.archivedSummaries.reduce((sum, s) => sum + s.totalEvents, 0);
  assert.equal(archivedCount, 420 - DEFAULT_CAREER_EVENT_LOG_RETENTION);
  assert.equal(log.archivedSummaries[0].season, 2026);
  assert.equal(log.archivedSummaries[0].totalEvents, 120);

  // Compact all seasons older than 2028 explicitly
  const compacted = appendCareerEventLog(
    log,
    createCareerEventLogEntry({
      day: 141,
      season: 2028,
      type: 'season_started',
      entityId: 'clb-alviverde',
      origin: 'system',
      consequence: 'Temporada 2028 em andamento',
      sourceCommand: 'start_next_season',
      sequence: 421,
    }),
    { compactOlderSeasons: true }
  );

  assert.ok(compacted.entries.every((e) => e.season === 2028));
  assert.equal(compacted.entries.length, 141);
  assert.equal(compacted.archivedSummaries.length, 2); // 2026 and 2027 merged cleanly
  assert.equal(compacted.archivedSummaries.find((s) => s.season === 2026)?.totalEvents, 140);
  assert.equal(compacted.archivedSummaries.find((s) => s.season === 2027)?.totalEvents, 140);

  // Query by type, entityId, season, and limit
  const matches2028 = queryCareerEventLog(compacted, {
    type: 'match_simulated',
    entityId: 'clb-alviverde',
    season: 2028,
    limit: 5,
  });
  assert.equal(matches2028.length, 5);
  assert.ok(
    matches2028.every(
      (entry) =>
        entry.type === 'match_simulated' &&
        entry.entityId === 'clb-alviverde' &&
        entry.season === 2028
    )
  );
});

test('Phase 1.1: executeCareerCommand validates inputs before mutating, audits events, and enforces determinism', () => {
  const initial = makeCareer(5151);

  // Invalid inputs must fail without mutating state or appending log entries
  const badTicket = executeCareerCommand(initial, {
    type: 'set_ticket_price',
    payload: { price: 999 },
  });
  assert.equal(badTicket.ok, false);
  assert.equal(badTicket.state, initial);
  assert.equal(badTicket.events.length, 0);
  assert.ok(badTicket.errors.length > 0);

  const badDebt = executeCareerCommand(initial, {
    type: 'repay_debt',
    payload: { amount: -50_000 },
  });
  assert.equal(badDebt.ok, false);
  assert.equal(badDebt.state, initial);

  const badSelfBuy = executeCareerCommand(initial, {
    type: 'buy_player',
    payload: { fromClubId: initial.userClubId, playerId: initial.clubs[0].players[0].id },
  });
  assert.equal(badSelfBuy.ok, false);
  assert.equal(badSelfBuy.state, initial);

  // Valid command mutates immutably, writes CareerEventLogEntry, and passes invariant validation
  const tacticsRes = executeCareerCommand(
    initial,
    {
      type: 'update_tactics',
      payload: { formation: '4-2-3-1', mentality: 'ofensiva' },
    },
    { validateInvariants: true }
  );
  assert.equal(tacticsRes.ok, true, JSON.stringify(tacticsRes.errors));
  assert.deepEqual(tacticsRes.invariantIssues, []);
  assert.equal(tacticsRes.events.length, 1);
  assert.equal(tacticsRes.events[0].sourceCommand, 'update_tactics');
  assert.equal(tacticsRes.events[0].type, 'tactics_updated');
  assert.equal(
    tacticsRes.state.clubs.find((c) => c.id === initial.userClubId)?.formation,
    '4-2-3-1'
  );
  assert.equal(
    queryCareerEventLog(tacticsRes.state.careerEventLog, { sourceCommand: 'update_tactics' }).length,
    1
  );

  // Deterministic simulate_round via command bus
  const simRun1 = executeCareerCommand(
    tacticsRes.state,
    { type: 'simulate_round' },
    { validateInvariants: true }
  );
  const simRun2 = executeCareerCommand(
    tacticsRes.state,
    { type: 'simulate_round' },
    { validateInvariants: true }
  );
  assert.equal(simRun1.ok, true, JSON.stringify(simRun1.errors));
  assert.equal(simRun2.ok, true, JSON.stringify(simRun2.errors));
  assert.equal(simRun1.events[0].seed, simRun2.events[0].seed);
  assert.equal(simRun1.events[0].id, simRun2.events[0].id);
  assert.equal(simRun1.events[0].consequence, simRun2.events[0].consequence);

  // Extensible custom command + invariant failure detection
  const corruptCmd: CareerCommand = { type: 'ext:inject_bad_budget' };
  const corruptRes = executeCareerCommand(tacticsRes.state, corruptCmd, {
    validateInvariants: true,
    customHandlers: {
      'ext:inject_bad_budget': (state) => ({
        ok: true,
        state: {
          ...state,
          clubs: state.clubs.map((c, idx) =>
            idx === 0 ? { ...c, budget: -500_000, debt: 0 } : c
          ),
        },
        consequence: 'Injeção de saldo negativo sem dívida para teste de invariante.',
      }),
    },
  });
  assert.equal(corruptRes.ok, false);
  assert.ok(
    corruptRes.invariantIssues?.some((msg) => msg.includes('CLUB_UNAUTHORIZED_NEGATIVE_BUDGET'))
  );
});

test('Phase 1.2: migration.ts records migrationHistory on legacy saves and rejects impossible corruptions explicitly', () => {
  const fresh = makeCareer(909);

  // Simulate legacy v1.4 save without saveMetadata
  const legacyRaw = structuredClone(fresh) as unknown as Record<string, unknown>;
  legacyRaw.version = '1.4';
  legacyRaw.currentDay = 19;
  delete legacyRaw.saveMetadata;
  delete legacyRaw.careerEventLog;

  const migrated = migrateGameState(legacyRaw as unknown as GameState);
  assert.equal(migrated.version, CURRENT_SAVE_VERSION);
  assert.ok(migrated.saveMetadata);
  assert.equal(migrated.saveMetadata.saveFormatVersion, CURRENT_SAVE_VERSION);
  assert.equal(migrated.saveMetadata.ruleVersion, CURRENT_RULE_VERSION);
  assert.equal(migrated.saveMetadata.dataPackVersion, '2026.1');
  assert.equal(migrated.dataPackId, legacyRaw.dataPackId);
  assert.equal(migrated.saveMetadata.updatedDay, 19);
  assert.equal(migrated.saveMetadata.migrationHistory.length, 1);
  assert.equal(migrated.saveMetadata.migrationHistory[0].fromVersion, '1.4');
  assert.equal(migrated.saveMetadata.migrationHistory[0].toVersion, CURRENT_SAVE_VERSION);
  assert.equal(migrated.saveMetadata.migrationHistory[0].logicalDay, 19);

  // Re-migrating an already current save must preserve migrationHistory without duplicating
  const migratedAgain = migrateGameState(migrated);
  assert.equal(migratedAgain.saveMetadata?.migrationHistory.length, 1);
  assert.equal(migratedAgain.saveMetadata?.careerId, migrated.saveMetadata.careerId);
  assert.equal(migratedAgain.saveMetadata?.globalSeed, migrated.saveMetadata.globalSeed);

  // Corrupted saves must be rejected explicitly (never silently wiped)
  assert.throws(() => migrateGameState(null as unknown as GameState), SaveMigrationError);

  const emptyClubs = { ...structuredClone(fresh), clubs: [] };
  const emptyRes = tryMigrateGameState(emptyClubs);
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) {
    assert.ok(emptyRes.errors.some((err) => err.includes('clubes')));
  }

  const nanBudget = structuredClone(fresh);
  nanBudget.clubs[0].budget = Number.NaN;
  const nanRes = tryMigrateGameState(nanBudget);
  assert.equal(nanRes.ok, false);
  if (!nanRes.ok) {
    assert.ok(nanRes.errors.some((err) => err.includes('orçamento')));
  }

  const impossibleYear = { ...structuredClone(fresh), seasonYear: 9999 };
  const yearRes = tryMigrateGameState(impossibleYear);
  assert.equal(yearRes.ok, false);
  if (!yearRes.ok) {
    assert.ok(yearRes.errors.some((err) => err.includes('seasonYear')));
  }

  const missingUserClub = { ...structuredClone(fresh), userClubId: 'clb-fantasma' };
  const userRes = tryMigrateGameState(missingUserClub);
  assert.equal(userRes.ok, false);
  if (!userRes.ok) {
    assert.ok(userRes.errors.some((err) => err.includes('clb-fantasma')));
  }
});

test('Phase 1.5: worldValidator enforces all 7 Phase 1 structural, loan, lineup, finance, fixture, standings, and trophy invariants', () => {
  const clean = makeCareer(31415);
  const cleanReport = validateGameWorld(clean);
  assert.equal(cleanReport.valid, true, JSON.stringify(cleanReport.errors));

  // 1. Player belonging to two clubs / senior + youth duplication
  const dupYouth = structuredClone(clean);
  dupYouth.clubs[0].youthAcademy.push({ ...dupYouth.clubs[0].players[0] });
  assert.ok(
    validateGameWorld(dupYouth).errors.some((e) => e.code === 'PLAYER_DUPLICATE_GLOBAL')
  );

  // 2. Loan invariants: unknown owner, duplicate with owner, wrong destination holder
  const badLoans = structuredClone(clean);
  const ownerClub = badLoans.clubs[0];
  const destClub = badLoans.clubs[1];
  const loanedPlayer = ownerClub.players[15];
  badLoans.loans = [
    {
      id: 'loan-bad-1',
      playerId: loanedPlayer.id,
      playerName: loanedPlayer.name,
      fromClubId: ownerClub.id,
      toClubId: destClub.id,
      toClubShort: destClub.shortName,
      weeksRemaining: 12,
      feeReceived: 100_000,
    },
    {
      id: 'loan-bad-2',
      playerId: 'ghost-player',
      playerName: 'Fantasma',
      fromClubId: 'clb-inexistente',
      toClubId: destClub.id,
      toClubShort: destClub.shortName,
      weeksRemaining: 8,
      feeReceived: 0,
    },
  ];
  const loanCodes = new Set(validateGameWorld(badLoans).errors.map((e) => e.code));
  assert.ok(loanCodes.has('LOAN_DUPLICATE_WITH_OWNER'));
  assert.ok(loanCodes.has('LOAN_WRONG_HOLDER_CLUB'));
  assert.ok(loanCodes.has('LOAN_UNKNOWN_OWNER_CLUB'));

  // 3. Player on pitch (startingIds) must exist in club senior squad and have 11 starters
  const badLineup = structuredClone(clean);
  badLineup.clubs[0].startingIds = [
    badLineup.clubs[1].players[0].id,
    ...badLineup.clubs[0].startingIds.slice(1, 10),
  ];
  const lineupCodes = new Set(validateGameWorld(badLineup).errors.map((e) => e.code));
  assert.ok(lineupCodes.has('LINEUP_FOREIGN_PLAYER'));
  assert.ok(lineupCodes.has('LINEUP_INCOMPLETE'));

  // 4. Negative balance without authorized debt is flagged; negative balance with recorded debt is allowed
  const badFinance = structuredClone(clean);
  badFinance.clubs[0].budget = -250_000;
  badFinance.clubs[0].debt = 0;
  assert.ok(
    validateGameWorld(badFinance).errors.some((e) => e.code === 'CLUB_UNAUTHORIZED_NEGATIVE_BUDGET')
  );

  const authorizedDebt = structuredClone(clean);
  authorizedDebt.clubs[0].budget = -250_000;
  authorizedDebt.clubs[0].debt = 1_500_000;
  assert.ok(
    !validateGameWorld(authorizedDebt).errors.some(
      (e) => e.code === 'CLUB_UNAUTHORIZED_NEGATIVE_BUDGET'
    )
  );

  // 5. Fixture with invalid competitionId & competition with duplicate club
  const badFixtureComp = structuredClone(clean);
  badFixtureComp.fixtures[0].competitionId = 'comp-inexistente';
  badFixtureComp.competitions![0].clubIds.push(badFixtureComp.competitions![0].clubIds[0]);
  const compCodes = new Set(validateGameWorld(badFixtureComp).errors.map((e) => e.code));
  assert.ok(compCodes.has('FIXTURE_UNKNOWN_COMPETITION'));
  assert.ok(compCodes.has('COMPETITION_DUPLICATE_CLUB'));

  // 6. Standings without duplicate club entries
  const dupStandingClub = structuredClone(clean);
  dupStandingClub.clubs.push({ ...structuredClone(dupStandingClub.clubs[0]) });
  const standingCodes = new Set(validateGameWorld(dupStandingClub).errors.map((e) => e.code));
  assert.ok(standingCodes.has('CLUB_DUPLICATE_ID'));
  assert.ok(standingCodes.has('STANDINGS_DUPLICATE_CLUB'));

  // 7. Trophies, awards, and historical records must reference valid seasons
  const badHistory = structuredClone(clean);
  badHistory.trophies = [
    {
      id: 'trp-future',
      title: 'Título do Futuro',
      competition: 'Série A',
      year: clean.seasonYear + 5,
      clubName: clean.clubs[0].name,
      tier: 1,
    },
  ];
  badHistory.historicalRecords = [
    {
      id: 'hist-ancient',
      season: 1700,
      competitionName: 'Copa Antiga',
      winnerClubName: clean.clubs[0].name,
    },
  ];
  badHistory.awardsHistory = [
    {
      seasonYear: clean.seasonYear + 2,
      generatedDay: 300,
      bestInWorld: { id: 'bw', title: 'Melhor do Mundo', subtitle: '', winner: null, candidates: [] },
      bestInLeague: { id: 'bl', title: 'Melhor da Liga', subtitle: '', winner: null, candidates: [] },
      bestYoungPlayer: { id: 'by', title: 'Revelação', subtitle: '', winner: null, candidates: [] },
      bestGoalkeeper: { id: 'bg', title: 'Goleiro', subtitle: '', winner: null, candidates: [] },
      bestDefender: { id: 'bd', title: 'Defensor', subtitle: '', winner: null, candidates: [] },
      bestMidfielder: { id: 'bm', title: 'Meia', subtitle: '', winner: null, candidates: [] },
      bestForward: { id: 'bf', title: 'Atacante', subtitle: '', winner: null, candidates: [] },
      topScorer: { id: 'ts', title: 'Artilheiro', subtitle: '', winner: null, candidates: [] },
      topAssister: { id: 'ta', title: 'Garçom', subtitle: '', winner: null, candidates: [] },
      bestCoach: { id: 'bc', title: 'Técnico', subtitle: '', winner: null, candidates: [] },
      playerOfMonth: { id: 'pm', title: 'Craque do Mês', subtitle: '', winner: null, candidates: [] },
      coachOfMonth: { id: 'cm', title: 'Técnico do Mês', subtitle: '', winner: null, candidates: [] },
      teamOfSeason: [],
      worldXI: [],
    },
  ];
  const historyCodes = new Set(validateGameWorld(badHistory).errors.map((e) => e.code));
  assert.ok(historyCodes.has('TROPHY_INVALID_SEASON'));
  assert.ok(historyCodes.has('HISTORY_RECORD_INVALID_SEASON'));
  assert.ok(historyCodes.has('AWARD_INVALID_SEASON'));
});

test('Phase 1 Static Guard: src/game/ never imports React, DOM libraries, Capacitor, or Tauri', () => {
  const gameDir = path.dirname(fileURLToPath(import.meta.url));
  const collectTsFiles = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        out.push(...collectTsFiles(fullPath));
      } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
        out.push(fullPath);
      }
    }
    return out;
  };

  const forbiddenImportPattern =
    /\b(?:import|export)\s+(?:type\s+)?[\s\S]*?\bfrom\s+['"](?:react|react-dom|@capacitor\/|@tauri-apps\/|three)(?:[^'"]*)['"]/g;
  const dynamicForbiddenPattern =
    /\bimport\(\s*['"](?:react|react-dom|@capacitor\/|@tauri-apps\/|three)(?:[^'"]*)['"]\s*\)/g;

  const domainFiles = collectTsFiles(gameDir);
  assert.ok(domainFiles.length >= 20, 'Deve inspecionar os módulos de domínio em src/game/');

  const violations: string[] = [];
  for (const filePath of domainFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const rel = path.relative(gameDir, filePath);
    if (forbiddenImportPattern.test(content) || dynamicForbiddenPattern.test(content)) {
      violations.push(`Import proibido em ${rel}`);
    }
    forbiddenImportPattern.lastIndex = 0;
    dynamicForbiddenPattern.lastIndex = 0;
  }

  assert.deepEqual(violations, []);

  // Verify the Phase 1 core modules also have zero DOM globals, Date.now(), or Math.random() in executable code
  const stripComments = (source: string): string =>
    source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const phase1PureFiles = [
    'careerEventLog.ts',
    'saveMetadata.ts',
    'careerCommandBus.ts',
    'worldValidator.ts',
    'migration.ts',
  ];
  const forbiddenRuntimePattern = /\b(Date\.now|Math\.random|window\.|document\.|localStorage)\b/;
  for (const fileName of phase1PureFiles) {
    const content = stripComments(fs.readFileSync(path.join(gameDir, fileName), 'utf8'));
    const match = forbiddenRuntimePattern.exec(content);
    assert.equal(
      match,
      null,
      `${fileName} não pode usar ${match?.[0] ?? ''} no núcleo de domínio.`
    );
  }
});
