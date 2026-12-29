import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE_SCENARIOS, CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { computeOnboardingChecklist, markOnboardingProgress } from './careerGuidance';
import {
  LIVE_SEEN_PATCH,
  SKIP_TUTORIAL_PATCH,
  computeTutorialStep,
  isFirstMatchTutorialActive,
  shouldHoldKickoff,
  startFirstMatchTutorial,
  type TutorialAction,
  type TutorialContext,
} from './firstMatchTutorial';
import { migrateGameState } from './migration';
import {
  advanceDay,
  advanceToMatchdaySmart,
  getNextUserFixture,
  simulateCurrentRound,
  startNextSeason,
} from './simulationLoop';
import { exportSaveJson, importSaveJson } from './storage';
import type { GameState } from './types';
import { createNewGameState } from './worldGenerator';

const coach = {
  name: 'Teste Técnico',
  nationality: 'Brasil',
  philosophy: 'equilibrado' as const,
  outfit: 'agasalho' as const,
};

const legacy = createNewGameState({
  userClubId: CLUB_TEMPLATES[0].id,
  leagueId: LEAGUE_TEMPLATES[0].id,
  seed: 707,
  coach,
});
const fresh = startFirstMatchTutorial(legacy);
const fixture = getNextUserFixture(fresh)!;

const clear = (s: GameState): GameState => ({
  ...s,
  pendingPress: null,
  pendingScene: null,
  conversations: [],
  boardAlertActive: false,
  ultimatumRemaining: null,
});
const press = { id: 'press-t', day: 1, question: 'Como chega o time?', options: [] };
const stepAt = (s: GameState, screen: TutorialContext['screen'], livePhase?: TutorialContext['livePhase']) =>
  computeTutorialStep(s, { screen, livePhase });
const apply = (s: GameState, action: TutorialAction | undefined): GameState => {
  assert.ok(action && (action.kind === 'mark' || action.kind === 'resume_live'));
  return markOnboardingProgress(s, action.patch);
};

const ready = markOnboardingProgress(clear(fresh), { tutorialLineupDone: true });
const matchday = clear({ ...ready, currentDay: fixture.day });
let playedCache: GameState | null = null;
const played = () => (playedCache ??= simulateCurrentRound(matchday));

test('tutorial só liga em carreira nova de clube', () => {
  assert.equal(isFirstMatchTutorialActive(fresh), true);
  assert.equal(startFirstMatchTutorial(fresh), fresh);
  assert.equal(isFirstMatchTutorialActive(startFirstMatchTutorial({ ...legacy, careerMode: 'dual' })), true);

  const national: GameState = { ...legacy, careerMode: 'national' };
  assert.equal(startFirstMatchTutorial(national), national);
  const ch = CHALLENGE_SCENARIOS[0];
  const challenge = createNewGameState({ userClubId: ch.clubId, leagueId: ch.leagueId, challengeId: ch.id, coach });
  assert.equal(isFirstMatchTutorialActive(startFirstMatchTutorial(challenge)), false);
  const started: GameState = { ...played(), onboardingProgress: undefined };
  assert.equal(startFirstMatchTutorial(started), started);
});

test('save antigo, mesmo no dia 1, não recebe tutorial', () => {
  for (const old of [legacy, migrateGameState(legacy), markOnboardingProgress(legacy, { tacticsReviewed: true })]) {
    assert.equal(isFirstMatchTutorialActive(old), false);
    assert.equal(stepAt(old, 'dashboard'), null);
    assert.equal(shouldHoldKickoff({ ...old, currentDay: fixture.day }), false);
  }
});

test('escalação reaproveita o destino e o marco do checklist', () => {
  const intro = stepAt(fresh, 'dashboard')!;
  assert.equal(intro.id, 'lineup_intro');
  const opp = fresh.clubs.find((c) => c.id === (fixture.homeClubId === fresh.userClubId ? fixture.awayClubId : fixture.homeClubId))!;
  assert.ok(intro.body.includes(opp.name));
  assert.ok(intro.primary?.kind === 'navigate' && intro.primary.screen === 'tactics');

  const skipped = apply(clear(fresh), intro.secondary);
  assert.equal(stepAt(skipped, 'dashboard')?.id, 'calendar');
  assert.equal(skipped.onboardingProgress?.tacticsReviewed, undefined);

  const board = stepAt(clear(fresh), 'tactics')!;
  assert.equal(board.id, 'lineup_board');
  const confirmed = apply(clear(fresh), board.primary);
  assert.equal(computeOnboardingChecklist(confirmed).steps.find((s) => s.id === 'w1_tactics')?.done, true);
  assert.equal(stepAt(confirmed, 'tactics')?.id, 'calendar');

  // Mexer na tática mantém a dica na prancheta e libera o calendário ao sair.
  const edited = markOnboardingProgress(clear(fresh), { tacticsReviewed: true });
  assert.equal(stepAt(edited, 'tactics')?.id, 'lineup_board');
  assert.notEqual(stepAt(edited, 'tactics')?.body, board.body);
  assert.equal(stepAt(edited, 'squad')?.id, 'calendar');
});

test('calendário avisa quando uma pendência trava o avanço rápido', () => {
  assert.equal(stepAt(ready, 'dashboard')?.primary?.kind, 'advance');

  const blocked: GameState = { ...ready, pendingPress: press };
  assert.equal(advanceToMatchdaySmart(blocked).trigger, 'coletiva');
  const step = stepAt(blocked, 'dashboard')!;
  assert.equal(step.id, 'calendar_blocked');
  assert.equal(step.primary?.kind, 'advance');

  const board: GameState = { ...ready, boardAlertActive: true };
  assert.equal(stepAt(board, 'dashboard')?.primary?.kind, 'advance_day');
});

test('dia de jogo leva à partida e explica os comandos uma vez', () => {
  const early = { ...clear(fresh), currentDay: fixture.day };
  const go = stepAt(early, 'dashboard')!;
  assert.equal(go.id, 'go_to_match');
  assert.ok(go.primary?.kind === 'navigate' && go.primary.screen === 'matchday');
  assert.ok(go.secondary?.kind === 'navigate' && go.secondary.screen === 'tactics');
  assert.equal(stepAt(matchday, 'matchday')?.id, 'kickoff');

  assert.equal(shouldHoldKickoff(matchday), true);
  const live = stepAt(matchday, 'matchday', 'first_half')!;
  assert.equal(live.id, 'live');
  const seen = apply(matchday, live.primary);
  assert.deepEqual(seen.onboardingProgress, { ...matchday.onboardingProgress, ...LIVE_SEEN_PATCH });
  assert.equal(shouldHoldKickoff(seen), false);
  assert.equal(stepAt(seen, 'matchday', 'first_half'), null);

  const half = stepAt(seen, 'matchday', 'halftime')!;
  assert.equal(half.id, 'halftime');
  assert.equal(stepAt(apply(seen, half.primary), 'matchday', 'halftime'), null);
  assert.equal(stepAt(matchday, 'matchday', 'second_half'), null);
});

test('pós-jogo encerra o tutorial de vez', () => {
  const done = played();
  const step = stepAt(done, 'matchday')!;
  assert.equal(step.id, 'fulltime');
  assert.equal(step.number, 4);
  const closed = apply(done, step.primary);
  assert.equal(closed.onboardingProgress?.tutorialStatus, 'completed');
  assert.equal(stepAt(closed, 'matchday'), null);
  assert.equal(startFirstMatchTutorial({ ...closed, lastMatchId: null }).onboardingProgress?.tutorialStatus, 'completed');

  assert.equal(isFirstMatchTutorialActive(advanceDay(done)), false);
  assert.equal(isFirstMatchTutorialActive(startNextSeason({ ...done, seasonFinished: true })), false);
});

test('pular desliga o tutorial em qualquer etapa', () => {
  for (const s of [fresh, ready, matchday, played()]) {
    const skipped = markOnboardingProgress(s, SKIP_TUTORIAL_PATCH);
    assert.equal(stepAt(skipped, 'dashboard'), null);
    assert.equal(stepAt(skipped, 'matchday', 'first_half'), null);
    assert.equal(shouldHoldKickoff(skipped), false);
  }
});

test('progresso sobrevive a recarregar e exportar, sem mexer na simulação', () => {
  const reloaded = migrateGameState(JSON.parse(JSON.stringify(ready)) as GameState);
  assert.deepEqual(reloaded.onboardingProgress, ready.onboardingProgress);
  assert.deepEqual(stepAt(reloaded, 'dashboard'), stepAt(ready, 'dashboard'));

  const imported = importSaveJson(exportSaveJson(ready)).state!;
  assert.deepEqual(imported.onboardingProgress, ready.onboardingProgress);
  assert.equal(stepAt(imported, 'dashboard')?.id, 'calendar');

  const strip = (s: GameState) => ({ ...s, onboardingProgress: undefined, updatedAt: '' });
  assert.deepEqual(strip(advanceDay(fresh)), strip(advanceDay(legacy)));
});
