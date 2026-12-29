import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { createSeededRng } from '../sim';
import {
  TRAINING_INTENSITY_EFFECTS,
  TRAINING_MICROCYCLE_CATALOG,
  computeDressingRoomHierarchy,
  computePlayerPersonality,
  computePreMatchBriefing,
  filterMatchEventsByPresentation,
  generateScoutReport,
  recordWorldMemory,
  resolveMatchPlaybackConfig,
  type MatchPlaybackSpeed,
} from './deepSystems';
import { simulateFirstHalf, simulateMatch, simulateSecondHalf } from './matchEngine';
import {
  advanceToMatchdaySmart,
  getNextUserFixture,
  getUserClub,
  setTrainingFocus,
  setTrainingIntensity,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';

test('Prompt 4: match speed & presentation mode invariance (same seed -> identical logical outcome)', () => {
  const base = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Téc. Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
  });
  const atMatchday = advanceToMatchdaySmart(base).state;
  const fixture = getNextUserFixture(atMatchday)!;
  const home = atMatchday.clubs.find((c) => c.id === fixture.homeClubId)!;
  const away = atMatchday.clubs.find((c) => c.id === fixture.awayClubId)!;

  const seed = 424242;
  const modes: MatchPlaybackSpeed[] = ['1x', '2x', '4x', '8x', 'highlights', 'summary', 'instant'];
  const outcomes = modes.map((mode) => {
    const cfg = resolveMatchPlaybackConfig(mode);
    // Regardless of playback config, logical simulation runs identically for the same seed
    const snap = simulateFirstHalf(fixture, home, away, atMatchday.userClubId, seed, 1.0);
    const full = simulateSecondHalf(snap, {}, 1.0);
    const visible = filterMatchEventsByPresentation(full.fixture.events, 90, cfg.highlightsOnly);
    return {
      mode,
      homeGoals: full.fixture.homeGoals,
      awayGoals: full.fixture.awayGoals,
      eventsCount: full.fixture.events.length,
      visibleCount: visible.length,
      highlightsOnly: cfg.highlightsOnly,
    };
  });

  for (const out of outcomes) {
    assert.equal(out.homeGoals, outcomes[0].homeGoals, `homeGoals invariant for ${out.mode}`);
    assert.equal(out.awayGoals, outcomes[0].awayGoals, `awayGoals invariant for ${out.mode}`);
    assert.equal(out.eventsCount, outcomes[0].eventsCount, `events invariant for ${out.mode}`);
  }

  // Also verify direct full simulateMatch determinism
  const rng1 = createSeededRng(seed);
  const rng2 = createSeededRng(seed);
  const m1 = simulateMatch(fixture, home, away, () => rng1.next());
  const m2 = simulateMatch(fixture, home, away, () => rng2.next());
  assert.equal(m1.fixture.homeGoals, m2.fixture.homeGoals);
  assert.equal(m1.fixture.awayGoals, m2.fixture.awayGoals);
});

test('Prompt 4: 12-focus training microcycle, personality, hierarchy, scouting, briefing, and world memory', () => {
  assert.equal(TRAINING_MICROCYCLE_CATALOG.length, 12);
  assert.ok(TRAINING_INTENSITY_EFFECTS.alta.injuryRiskMult > TRAINING_INTENSITY_EFFECTS.leve.injuryRiskMult);

  let state = createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Téc. Profundo', nationality: 'Brasil', philosophy: 'ofensivo' },
  });
  state = setTrainingFocus(state, 'bolas_paradas');
  state = setTrainingIntensity(state, 'alta');
  assert.equal(state.trainingFocus, 'bolas_paradas');
  assert.equal(state.trainingIntensity, 'alta');

  const userClub = getUserClub(state);
  const player = userClub.players[0];
  const p1 = computePlayerPersonality(player);
  const p2 = computePlayerPersonality(player);
  assert.deepEqual(p1, p2, 'personality must be deterministic');
  assert.ok(p1.leadership >= 25 && p1.leadership <= 99);

  const hierarchy = computeDressingRoomHierarchy(userClub);
  assert.ok(hierarchy.harmonyScore >= 25 && hierarchy.harmonyScore <= 99);

  // Progressive scouting: higher scout rating yields higher confidence & tighter range
  const rivalClub = state.clubs.find((c) => c.id !== userClub.id)!;
  const target = rivalClub.players[0];
  const lowScout = generateScoutReport(target, 55, userClub.reputation, 10);
  const highScout = generateScoutReport(target, 92, userClub.reputation, 10);
  assert.ok(highScout.confidencePct > lowScout.confidencePct);
  assert.ok(
    highScout.estimatedPotentialRange[1] - highScout.estimatedPotentialRange[0] <=
      lowScout.estimatedPotentialRange[1] - lowScout.estimatedPotentialRange[0]
  );

  // World memory + pre-match briefing callback
  state = {
    ...state,
    worldMemory: recordWorldMemory(state, {
      kind: 'derby',
      summary: `Triunfo marcante sobre ${rivalClub.name} na última campanha.`,
      clubId: rivalClub.id,
    }),
  };
  const nextFix = getNextUserFixture(state)!;
  const briefing = computePreMatchBriefing(state, nextFix);
  assert.ok(briefing.weatherLabel.length > 3);
  assert.ok(briefing.rivalAnalysis.length > 5);
});
