import type { GameSettings } from '../types';
import type { EffectiveMatchVisualSettings } from './matchVisualSettings';

const SPEED_FACTOR: Record<GameSettings['matchSpeed'], number> = {
  '1x': 1,
  '2x': 0.88,
  '4x': 0.72,
  '8x': 0.52,
  highlights: 0.72,
  summary: 0.48,
  instant: 0,
};

const PROFILE_BASE_MS: Record<EffectiveMatchVisualSettings['effectiveProfile'], number> = {
  compact: 230,
  broadcast: 360,
  cinematic: 430,
  tactical: 300,
};

/** Affects CSS transition timing only; stamina and speed in the engine remain untouched. */
export function getPlayerMotionDurationMs(
  settings: EffectiveMatchVisualSettings,
  stamina: number,
  matchSpeed: GameSettings['matchSpeed']
): number {
  if (settings.reducedMotion || !settings.playerMotion) return 0;

  const normalizedStamina = Math.max(0, Math.min(100, stamina));
  const staminaFactor = 1 + ((100 - normalizedStamina) / 100) * 0.25;
  const duration = PROFILE_BASE_MS[settings.effectiveProfile] * SPEED_FACTOR[matchSpeed] * staminaFactor;
  return Math.round(Math.max(70, Math.min(520, duration)));
}

export function getBallMotionDurationMs(
  settings: EffectiveMatchVisualSettings,
  matchSpeed: GameSettings['matchSpeed']
): number {
  if (settings.reducedMotion) return 0;
  const base = settings.effectiveProfile === 'cinematic' ? 360 : settings.effectiveProfile === 'compact' ? 180 : 300;
  return Math.round(base * SPEED_FACTOR[matchSpeed]);
}
