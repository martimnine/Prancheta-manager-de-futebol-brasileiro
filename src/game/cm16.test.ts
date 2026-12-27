import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { createNewGameState } from './worldGenerator';
import {
  buildOppositionScoutReport,
  computeCm16TacticalOverview,
  computePlayerStars,
  computeRoleSuitability,
  getPlayerCm16AttributeGroups,
  PLAYER_ROLES_BY_POSITION,
  runScoutingAssignment,
  searchGlobalTransferMarket,
} from './cm16Systems';
import {
  advanceLiveMatchMinutes,
  applyHalftimeLockerRoomChoices,
  applyLiveSubstitution,
  applyLiveTacticalChange,
  applyLiveTouchlineShout,
  computeLiveStandingsSnapshot,
  computeStandings,
  createLiveMatchState,
  finalizeLiveMatch,
} from './matchEngine';
import {
  getNextUserFixture,
  setPlayerIndividualTraining,
  setScoutingAssignment,
  toggleShortlistPlayer,
  updateUserTactics,
} from './simulationLoop';

function makeTestState() {
  return createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Carlos Alberto', nationality: 'Brasil', philosophy: 'equilibrado' },
  });
}

test('CM16 live match steps minute-by-minute, accepts mid-match shouts, tactical tweaks, and live subs at any minute', () => {
  const state = makeTestState();
  const fix = getNextUserFixture(state);
  assert.ok(fix, 'expected next user fixture');
  const home = state.clubs.find((c) => c.id === fix.homeClubId)!;
  const away = state.clubs.find((c) => c.id === fix.awayClubId)!;

  let live = createLiveMatchState(fix, home, away, state.userClubId, 202601);
  assert.equal(live.currentMinute, 0);
  assert.equal(live.momentum?.length, 0);

  // Step 1..20
  live = advanceLiveMatchMinutes(live, 20, 1);
  assert.equal(live.currentMinute, 20);
  assert.equal(live.momentum?.length, 20);
  assert.ok(typeof live.ballX === 'number' && live.ballX >= 0 && live.ballX <= 100);

  // Apply CM16 Touchline Shout mid-match at 20'
  live = applyLiveTouchlineShout(live, 'tudo_ou_nada');
  const userSideAfterShout = live.homeClub.id === state.userClubId ? live.homeSide : live.awaySide;
  assert.equal(userSideAfterShout.tactics.mentality, 'ofensiva');
  assert.equal(userSideAfterShout.tactics.pressing, 'alto');
  assert.equal(live.activeShoutId, 'tudo_ou_nada');

  // Execute live substitution at minute 20 (before halftime!)
  const outId = userSideAfterShout.onPitchIds[9];
  const inId = userSideAfterShout.benchIds[0];
  const subRes = applyLiveSubstitution(live, outId, inId, false);
  assert.equal(subRes.error, undefined);
  live = subRes.snapshot;
  const sideAfterSub = live.homeClub.id === state.userClubId ? live.homeSide : live.awaySide;
  assert.equal(sideAfterSub.subsUsed, 1);
  assert.equal(sideAfterSub.subStopsUsed, 1);
  assert.ok(sideAfterSub.onPitchIds.includes(inId));
  assert.ok(!sideAfterSub.onPitchIds.includes(outId));

  // Change mentality live and finish 1st half -> halftime talk -> finish 2nd half
  live = applyLiveTacticalChange(live, { mentality: 'equilibrada', tempo: 'lento' });
  live = advanceLiveMatchMinutes(live, 45, 1);
  assert.equal(live.currentMinute, 45);

  live = applyHalftimeLockerRoomChoices(live, {
    talkTone: 'motivar',
    tacticsPatch: { pressing: 'medio' },
  });
  live = advanceLiveMatchMinutes(live, 75, 1);
  assert.equal(live.currentMinute, 75);

  const finalRes = finalizeLiveMatch(live, 1);
  assert.equal(finalRes.fixture.played, true);
  assert.ok(finalRes.fixture.stats !== null);
  assert.ok(Object.keys(finalRes.playerRatings).length >= 22);
});

test('CM16 live standings table updates rank dynamically with virtual live goals', () => {
  const state = makeTestState();
  const fix = getNextUserFixture(state)!;
  const rows = computeLiveStandingsSnapshot(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions,
    fix,
    3,
    0
  );
  const homeRow = rows.find((r) => r.clubId === fix.homeClubId);
  assert.ok(homeRow);
  assert.equal(homeRow.points, 3);
  assert.equal(homeRow.goalDiff, 3);
});

test('CM16 tactical roles, duties, team instructions, and familiarity compute coherently', () => {
  let state = makeTestState();
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const stRole = PLAYER_ROLES_BY_POSITION.ST[2]; // Falso 9
  const samplePlayer = userClub.players[10];
  const suit = computeRoleSuitability(samplePlayer, stRole.id, 'ST');
  assert.ok(suit >= 35 && suit <= 100);

  state = updateUserTactics(state, {
    slotRoles: { 10: { roleId: stRole.id, duty: 'apoiar' } },
    teamInstructions: {
      passingStyle: 'curto',
      tackling: 'duro',
      attackFocus: 'pontas',
      marking: 'zona',
      offsideTrap: true,
      counterPress: true,
    },
  });
  const updatedClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const overview = computeCm16TacticalOverview(updatedClub);
  assert.ok(overview.familiarity >= 45 && overview.familiarity <= 100);
  assert.equal(overview.dutyCounts.defender + overview.dutyCounts.apoiar + overview.dutyCounts.atacar, 11);
  assert.ok(overview.summaryNotes.length >= 1);
});

test('CM16 player stars, 3-column attributes, individual training, global search, shortlist & scouting', () => {
  let state = makeTestState();
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const targetPlayer = userClub.players[5];

  const stars = computePlayerStars(targetPlayer.overall, targetPlayer.potential, 72);
  assert.ok(stars.currentStars >= 1 && stars.currentStars <= 5);
  assert.ok(stars.potentialStars >= stars.currentStars);

  state = setPlayerIndividualTraining(state, targetPlayer.id, 'finalizacao');
  const updatedPlayer = state.clubs
    .find((c) => c.id === state.userClubId)!
    .players.find((p) => p.id === targetPlayer.id)!;
  const groups = getPlayerCm16AttributeGroups(updatedPlayer);
  assert.equal(groups.tecnicos.length, 7);
  assert.equal(groups.mentais.length, 5);
  assert.equal(groups.fisicos.length, 5);
  assert.equal(groups.tecnicos.find((i) => i.key === 'sho')?.boostedByTraining, true);

  // Global transfer search + shortlist + scouting assignment
  const globalResults = searchGlobalTransferMarket(state, { maxAge: 23, sortBy: 'potential' });
  assert.ok(globalResults.length > 5);
  const prospectId = globalResults[0].player.id;

  state = toggleShortlistPlayer(state, prospectId);
  const shortlisted = searchGlobalTransferMarket(state, { shortlistOnly: true });
  assert.equal(shortlisted.length, 1);
  assert.equal(shortlisted[0].player.id, prospectId);

  state = setScoutingAssignment(state, 'promessas_sub21');
  const scoutHits = runScoutingAssignment(state, 'promessas_sub21');
  assert.ok(scoutHits.length > 0);
  assert.ok(scoutHits.every((h) => h.player.age <= 21));

  // Opposition Scout Report
  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const opp = state.clubs.find((c) => c.id !== state.userClubId)!;
  const report = buildOppositionScoutReport(userClub, opp, standings);
  assert.equal(report.opponentName, opp.name);
  assert.ok(report.strengths.length > 0 && report.weaknesses.length > 0);
  assert.ok(report.counterRecommendation.headline.length > 4);
});
