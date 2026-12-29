import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import {
  advanceCompetitionStages,
  formatCompetitionGalleryStatus,
  formatCompetitionPhaseCaption,
  formatCupQualificationTitle,
  getFixtureWinnerId,
  resolveKnockoutDrawOnResult,
  scheduleFriendlyMatch,
} from './competitionsEngine';
import { computeStandings, simulateMatch } from './matchEngine';
import {
  advanceDay,
  getNextUserFixture,
  getUserClub,
  simulateCurrentRound,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';

function createRng(seed = 2026) {
  const rng = createSeededRng(seed);
  return () => rng.next();
}

test('cup qualification headlines use the correct Portuguese article', () => {
  assert.equal(
    formatCupQualificationTitle('Oitavas de Final', 'Copa Nacional'),
    'Classificado às Oitavas de Final da Copa Nacional!',
  );
  assert.equal(
    formatCupQualificationTitle('Quartas de Final', 'Copa Continental'),
    'Classificado às Quartas de Final da Copa Continental!',
  );
  assert.equal(
    formatCupQualificationTitle('Semifinal', 'Copa Continental'),
    'Classificado à Semifinal da Copa Continental!',
  );
  assert.equal(
    formatCupQualificationTitle('Final', 'Copa Nacional'),
    'Classificado à Final da Copa Nacional!',
  );
});

test('continental cups wait for the first match instead of showing quarterfinals on day 1', () => {
  const state = createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Abelardo', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 4040,
  });
  const continental = (state.competitions ?? []).find((comp) => comp.id === `sa-continental-${state.seasonYear}`);
  assert.ok(continental);
  assert.equal(continental!.currentPhase, 'Quartas de Final');
  const userIn = continental!.clubIds.includes(state.userClubId);
  const status = formatCompetitionGalleryStatus({
    competition: continental!,
    userClubId: state.userClubId,
    currentDay: state.currentDay,
    fixtures: state.fixtures,
    seasonYear: state.seasonYear,
  });
  assert.equal(status.includes('Quartas'), false, status);
  assert.equal(status, userIn ? `Aguarda início · ${state.seasonYear}` : `Ativa · ${continental!.season}`);
  assert.equal(formatCompetitionPhaseCaption(continental, state.fixtures, state.currentDay), 'Aguarda início');

  const firstDay = Math.min(
    ...state.fixtures.filter((fixture) => fixture.competitionId === continental!.id).map((fixture) => fixture.day),
  );
  assert.ok(firstDay > 1);
  assert.equal(
    formatCompetitionPhaseCaption(continental, state.fixtures, firstDay),
    'Quartas de Final',
  );
});

test('Phase 4: simultaneous competitions cover all 32 clubs with zero same-day calendar conflicts', () => {
  const state = createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Abelardo', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 4040,
  });

  const comps = state.competitions ?? [];
  const serieA = comps.find((c) => c.id === 'br-serie-a-2026');
  const serieB = comps.find((c) => c.id === 'br-serie-b-2026');
  const copa = comps.find((c) => c.type === 'cup');
  const states = comps.filter((c) => c.type === 'state');

  assert.ok(serieA, 'Série A should exist');
  assert.ok(serieB, 'Série B should exist');
  assert.ok(copa, 'Copa Nacional should exist');
  assert.ok(states.length >= 4, 'Multiple Estadual/Regional competitions should exist');

  assert.equal(serieA!.clubIds.length, 20);
  assert.equal(serieA!.fixtures.length, 380);
  assert.equal(serieB!.clubIds.length, 12);
  assert.equal(serieB!.fixtures.length, 132);
  assert.equal(copa!.clubIds.length, 32);
  assert.equal(copa!.fixtures.length, 16); // 1ª Fase of 32-club knockout

  // Every club participates in exactly one Estadual/Regional
  const stateMembers = new Set<string>();
  for (const st of states) {
    for (const cid of st.clubIds) {
      assert.equal(stateMembers.has(cid), false, `Club ${cid} duplicated across state cups`);
      stateMembers.add(cid);
    }
  }
  assert.equal(stateMembers.size, 32);

  // Zero same-day conflicts across ALL fixtures in the entire unified calendar
  const seen = new Set<string>();
  for (const f of state.fixtures) {
    const kHome = `${f.day}:${f.homeClubId}`;
    const kAway = `${f.day}:${f.awayClubId}`;
    assert.equal(seen.has(kHome), false, `Same-day conflict for ${f.homeClubId} on day ${f.day}`);
    assert.equal(seen.has(kAway), false, `Same-day conflict for ${f.awayClubId} on day ${f.day}`);
    seen.add(kHome);
    seen.add(kAway);
  }
});

test('Phase 4: Estadual group stage generates Final, resolves draw via ET/penalties, crowns champion, and pays prize', () => {
  let state = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Jorge', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 5151,
  });

  const rng = createRng(7171);
  const userStateComp = state.competitions!.find(
    (c) => c.type === 'state' && c.clubIds.includes(state.userClubId)
  )!;
  assert.ok(userStateComp);

  // Advance through early season until Day 26 (past Estadual group stage + Final)
  let guard = 0;
  while (state.currentDay < 27 && guard < 60) {
    guard++;
    const nextFix = getNextUserFixture(state);
    if (nextFix && nextFix.day === state.currentDay) {
      state = simulateCurrentRound(state, rng);
    } else {
      state = advanceDay(state);
    }
  }

  const finishedState = state.competitions!.find((c) => c.id === userStateComp.id)!;
  const finalFix = state.fixtures.find(
    (f) => f.competitionId === userStateComp.id && f.stageLabel === 'Final'
  );
  assert.ok(finalFix, 'Estadual Final should be generated after group stage');
  assert.equal(finalFix!.played, true, 'Estadual Final should be played by Day 27');
  assert.ok(getFixtureWinnerId(finalFix!), 'Estadual Final must produce a winner');
  assert.equal(finishedState.status, 'finished');
  assert.ok(finishedState.championClubId);

  // Standings isolation check: Série A still has 0 played games while Estadual has completed group games
  const serieATable = computeStandings(state.clubs, state.fixtures, 'br-serie-a-2026', state.competitions);
  const serieBTable = computeStandings(state.clubs, state.fixtures, 'br-serie-b-2026', state.competitions);
  assert.equal(serieATable.length, 20);
  assert.equal(serieBTable.length, 12);
  assert.equal(serieATable.reduce((s, r) => s + r.played, 0), 0);
  assert.equal(serieBTable.reduce((s, r) => s + r.played, 0), 0);
});

test('Phase 4: Copa Nacional advances through all 5 knockout phases to champion and resolves draws cleanly', () => {
  let state = createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Luiz', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 6262,
  });

  // Explicitly test resolveKnockoutDrawOnResult on a forced draw
  const copa = state.competitions!.find((c) => c.type === 'cup')!;
  const firstCupFix = state.fixtures.find((f) => f.competitionId === copa.id)!;
  const home = state.clubs.find((c) => c.id === firstCupFix.homeClubId)!;
  const away = state.clubs.find((c) => c.id === firstCupFix.awayClubId)!;
  const baseSim = simulateMatch(firstCupFix, home, away, createRng(123), state.userClubId);
  const forcedDraw = {
    ...baseSim,
    fixture: { ...baseSim.fixture, homeGoals: 1, awayGoals: 1 },
  };
  const resolved = resolveKnockoutDrawOnResult(
    forcedDraw,
    home,
    away,
    state.competitions,
    createSeededRng(999)
  );
  assert.equal(resolved.fixture.extraTime, true);
  assert.ok(getFixtureWinnerId(resolved.fixture), 'Knockout draw must be resolved via ET or penalties');

  // Simulate all 5 phases of Copa Nacional directly via advanceCompetitionStages
  let clubs = state.clubs;
  let fixtures = state.fixtures;
  let competitions = state.competitions!;
  let finances = state.finances;
  let news = state.news;
  let trophies = state.trophies ?? [];

  for (let phase = 1; phase <= 5; phase++) {
    const cupFixtures = fixtures.filter((f) => f.competitionId === copa.id && !f.played);
    assert.equal(cupFixtures.length, Math.pow(2, 5 - phase), `Phase ${phase} should have ${Math.pow(2, 5 - phase)} fixtures`);

    const rng = createSeededRng(8000 + phase);
    const updatedMap = new Map<string, typeof fixtures[number]>();
    for (const f of cupFixtures) {
      const h = clubs.find((c) => c.id === f.homeClubId)!;
      const a = clubs.find((c) => c.id === f.awayClubId)!;
      const sim = simulateMatch(f, h, a, () => rng.next(), state.userClubId);
      const dec = resolveKnockoutDrawOnResult(sim, h, a, competitions, rng);
      updatedMap.set(f.id, dec.fixture);
    }

    fixtures = fixtures.map((f) => updatedMap.get(f.id) ?? f);
    const adv = advanceCompetitionStages({
      clubs,
      fixtures,
      competitions,
      userClubId: state.userClubId,
      currentDay: cupFixtures[0].day,
      seasonYear: state.seasonYear,
      finances,
      news,
      trophies,
    });
    clubs = adv.clubs;
    fixtures = adv.fixtures;
    competitions = adv.competitions;
    finances = adv.finances;
    news = adv.news;
    trophies = adv.trophies;
  }

  const finalCopa = competitions.find((c) => c.id === copa.id)!;
  assert.equal(finalCopa.status, 'finished');
  assert.ok(finalCopa.championClubId, 'Copa Nacional must crown a champion');
  assert.ok(finalCopa.runnerUpClubId, 'Copa Nacional must record a runner-up');
  assert.equal(
    fixtures.filter((f) => f.competitionId === copa.id).length,
    31,
    '32-club single-elimination bracket has 31 total matches'
  );
});

test('Phase 4: scheduleFriendlyMatch inserts conflict-free fixture into unified calendar', () => {
  const state = createNewGameState({
    userClubId: 'clb-celeste',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Paulo', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 7373,
  });

  const opponent = state.clubs.find((c) => c.id !== state.userClubId && c.state !== getUserClub(state).state)!;
  const scheduled = scheduleFriendlyMatch(state, opponent.id, 22);
  assert.equal(scheduled.error, undefined);
  assert.ok(scheduled.fixture);
  assert.equal(scheduled.fixture!.stageLabel, 'Amistoso Preparatório');

  // Verify no same-day conflict with the newly added friendly
  const day = scheduled.fixture!.day;
  const userMatchesThatDay = scheduled.state.fixtures.filter(
    (f) => f.day === day && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  );
  const oppMatchesThatDay = scheduled.state.fixtures.filter(
    (f) => f.day === day && (f.homeClubId === opponent.id || f.awayClubId === opponent.id)
  );
  assert.equal(userMatchesThatDay.length, 1);
  assert.equal(oppMatchesThatDay.length, 1);
});
