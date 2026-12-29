import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState } from './worldGenerator';
import { startYouthScoutingMission, advanceDay } from './simulationLoop';
import {
  classifyPositionFamiliarity,
  evaluateProjectCompatibility,
  projectCalendarRows,
  projectContractPendencies,
  projectFinanceSummary,
  projectManagerMarketRows,
  projectMarketRows,
  projectOpponentComparison,
  projectScoutingRows,
  projectSquadRows,
  projectStandingsAnalytics,
  projectTacticalPitchRows,
  projectTrainingFocusMatrix,
  projectTrainingSquadRows,
} from './tableProjections';
import { buildDecisionCenterRows } from './decisionCenter';
import { sortRowsByAccessor } from '../hooks/useTableSorting';
import { filterRowsWithPredicates } from '../hooks/useTableFiltering';

function makeTestState() {
  return createNewGameState({
    userClubId: 'rnc',
    seed: 202605,
    coach: {
      name: 'Rafael Mendes',
      nationality: 'Brasil',
      philosophy: 'equilibrado',
      outfit: 'agasalho',
    },
  });
}

test('Squad, Market, and Project Compatibility projections preserve real data and explain factors', () => {
  const state = makeTestState();
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;

  const squadRows = projectSquadRows(userClub);
  assert.equal(squadRows.length, userClub.players.length);
  // Before any match played, averageRating should be null (rendered as N/D, never invented)
  assert.ok(squadRows.every((r) => r.averageRating === null));
  assert.ok(squadRows.every((r) => r.tacticCompatibilityPct >= 35 && r.tacticCompatibilityPct <= 99));

  // Sorting & filtering helpers
  const sortedByOvrDesc = sortRowsByAccessor(squadRows, (r) => r.overall, 'desc');
  assert.ok(sortedByOvrDesc[0].overall >= sortedByOvrDesc[sortedByOvrDesc.length - 1].overall);
  const filteredStrikers = filterRowsWithPredicates(
    squadRows,
    '',
    (r) => r.name,
    [(r) => r.position === 'ST']
  );
  assert.ok(filteredStrikers.every((r) => r.position === 'ST'));

  // Market rows & transparent project compatibility
  const marketRows = projectMarketRows(state, userClub);
  assert.ok(marketRows.length > 50);
  const sample = marketRows[0];
  assert.ok(sample.projectFitPct >= 15 && sample.projectFitPct <= 99);
  assert.ok(sample.projectFitFactors.length >= 6, 'Project compatibility must explain all contributing factors');

  const evalCheck = evaluateProjectCompatibility(
    sample.player,
    userClub,
    sample.modality,
    sample.estimatedPrice,
    sample.expectedWeeklyWage
  );
  assert.equal(evalCheck.score, sample.projectFitPct);
});

test('Contract pendencies, Scouting confidence masking, and Decision Center produce actionable rows', () => {
  let state = makeTestState();
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;

  // Force an expiring starter and an unhappy player to verify detection
  userClub.players[0].contractYears = 1;
  userClub.players[1].morale = 38;
  const pendencies = projectContractPendencies(state, userClub);
  assert.ok(pendencies.some((p) => p.actionKind === 'renew' && p.playerId === userClub.players[0].id));
  assert.ok(pendencies.some((p) => p.actionKind === 'conversation' && p.playerId === userClub.players[1].id));

  // Start youth scout mission & advance days to generate reports
  const started = startYouthScoutingMission(state, 'sudeste_metropolitano');
  state = started.state;
  for (let i = 0; i < 16; i++) {
    state = advanceDay(state);
  }
  // Inject a low-confidence report to assert potential masking
  const lowConfReport = {
    id: 'rep-low-conf',
    assignmentId: state.youthScoutAssignments?.[0]?.id ?? 'none',
    regionId: 'sudeste_metropolitano' as const,
    playerId: state.freeAgents[0].id,
    playerName: state.freeAgents[0].name,
    position: state.freeAgents[0].position,
    age: 19,
    nationality: 'Brasil',
    sourceClubId: null,
    sourceClubName: 'Livre',
    discoveredDay: state.currentDay,
    confidencePct: 45,
    estimatedOverallRange: [64, 72] as [number, number],
    estimatedPotentialRange: [76, 86] as [number, number],
    headline: 'Observação inicial',
  };
  const scoutRows = projectScoutingRows(
    { ...state, youthScoutReports: [lowConfReport, ...(state.youthScoutReports ?? [])] },
    state.clubs.find((c) => c.id === state.userClubId)!
  );
  const lowRow = scoutRows.find((r) => r.id === 'rep-low-conf');
  assert.ok(lowRow);
  assert.ok(lowRow.potentialDisplay.includes('?'), 'Low-confidence scout report must mask exact potential');
  assert.equal(lowRow.personalitySummary, 'Desconhecida');

  // Decision Center rows are always actionable
  const decisions = buildDecisionCenterRows(state);
  assert.ok(decisions.length >= 1);
  for (const d of decisions) {
    assert.ok(d.actionLabel.length > 0);
    assert.ok(d.targetScreen.length > 0);
  }
});

test('Opponent comparison, Tactics side table, Training, Finances, Standings, Calendar, and Manager Market projections', () => {
  const state = makeTestState();
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const oppClub = state.clubs.find((c) => c.id !== state.userClubId)!;

  // Opponent comparison shows N/D honestly before matches are played
  const oppCmp = projectOpponentComparison(userClub, oppClub, state.fixtures);
  assert.equal(oppCmp.userMatchesSample, 0);
  assert.equal(oppCmp.rows[0].userValue, 'N/D');
  assert.equal(oppCmp.evidenceRecommendation.hasEvidence, false);

  // Tactics side table classifies natural vs incompatible positions accurately
  const gk = userClub.players.find((p) => p.position === 'GK')!;
  assert.equal(classifyPositionFamiliarity(gk, 'GK').kind, 'Natural');
  assert.equal(classifyPositionFamiliarity(gk, 'ST').kind, 'Incompatível');
  const pitchRows = projectTacticalPitchRows(userClub);
  assert.equal(pitchRows.length, 11);

  // Training projections
  const focusMatrix = projectTrainingFocusMatrix();
  assert.ok(focusMatrix.length >= 6);
  const trainingRows = projectTrainingSquadRows(state, userClub);
  assert.equal(trainingRows.length, userClub.players.length);

  // Finance ledger projection
  const finance = projectFinanceSummary(state, userClub);
  assert.equal(finance.currentCash, userClub.budget);
  assert.equal(finance.monthlyComparison.length, 6);

  // Standings & calendar congestion
  const standings = projectStandingsAnalytics(state, state.leagueId);
  assert.ok(standings.length >= 12);
  const calendar = projectCalendarRows(state, userClub.id);
  assert.ok(calendar.length >= 10);

  // Manager market rows
  const managerRows = projectManagerMarketRows(state);
  assert.equal(managerRows.length, (state.managerJobOpenings ?? []).length);
});
