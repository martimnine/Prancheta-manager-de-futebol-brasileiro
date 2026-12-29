import test from 'node:test';
import assert from 'node:assert/strict';
import { getBallMotionDurationMs, getPlayerMotionDurationMs } from './motionProfiles';
import { resolveMatchVisualSettings } from './matchVisualSettings';
import { resolveMatchVisualCue } from './visualEventResolver';
import type { MatchEvent } from '../types';

test('visual profiles expose distinct presentation options without changing the engine', () => {
  const compact = resolveMatchVisualSettings('compact');
  const broadcast = resolveMatchVisualSettings('broadcast');
  const cinematic = resolveMatchVisualSettings('cinematic');
  const tactical = resolveMatchVisualSettings('tactical');

  assert.equal(compact.ballTrail, false);
  assert.equal(broadcast.ballTrail, true);
  assert.equal(cinematic.cameraEmphasis, true);
  assert.equal(tactical.pressureField, true);
  assert.equal(tactical.atmosphere, false);
  assert.equal(broadcast.eventLabels, true);
});

test('economy mode always resolves to compact rendering', () => {
  const settings = resolveMatchVisualSettings('cinematic', { economyMode: true });
  assert.equal(settings.requestedProfile, 'cinematic');
  assert.equal(settings.effectiveProfile, 'compact');
  assert.equal(settings.ballTrail, false);
  assert.equal(settings.pressureField, false);
  assert.equal(settings.atmosphere, false);
});

test('reduced-motion preferences remove decorative movement and transitions', () => {
  const bySetting = resolveMatchVisualSettings('cinematic', { reduceMotion: true });
  const bySystem = resolveMatchVisualSettings('broadcast', { prefersReducedMotion: true });
  const decorativeFeatures = [
    'ballTrail',
    'pressureField',
    'atmosphere',
    'cameraEmphasis',
    'goalImpact',
    'playerMotion',
  ] as const;
  for (const feature of decorativeFeatures) {
    assert.equal(bySetting[feature], false, `local reduced motion disables ${feature}`);
    assert.equal(bySystem[feature], false, `system reduced motion disables ${feature}`);
  }
  assert.equal(bySetting.eventLabels, true);
  assert.equal(bySystem.eventLabels, true);
  assert.equal(getPlayerMotionDurationMs(bySetting, 42, '1x'), 0);
  assert.equal(getBallMotionDurationMs(bySystem, '1x'), 0);
  assert.equal(getPlayerMotionDurationMs(bySystem, 95, '8x'), 0);
  assert.equal(getBallMotionDurationMs(bySetting, 'instant'), 0);
});

test('visual movement is deterministic and depends on presentation inputs only', () => {
  const settings = resolveMatchVisualSettings('broadcast');
  const lowStamina = getPlayerMotionDurationMs(settings, 30, '1x');
  const highStamina = getPlayerMotionDurationMs(settings, 95, '1x');
  assert.ok(lowStamina > highStamina);
  assert.equal(getPlayerMotionDurationMs(settings, 30, '1x'), lowStamina);
  assert.ok(getBallMotionDurationMs(settings, '8x') < getBallMotionDurationMs(settings, '1x'));
});

test('event cues represent only the supplied current-minute event', () => {
  const chance: MatchEvent = {
    minute: 27,
    type: 'chance',
    clubId: 'home',
    playerName: 'Atacante',
    text: 'Finalização defendida',
  };
  assert.deepEqual(resolveMatchVisualCue(chance, 27), {
    kind: 'chance',
    label: 'CHANCE',
    tone: 'info',
  });
  assert.equal(resolveMatchVisualCue(chance, 28), null);
  assert.equal(
    resolveMatchVisualCue({ ...chance, playerName: 'Instrução: Pressionar Mais' }, 27)?.kind,
    'shout'
  );
});
