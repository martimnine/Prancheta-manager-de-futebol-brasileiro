export const QUALITY_LEVELS = ['high', 'medium', 'low', 'dom'] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];

export interface QualityConstraints {
  economyMode?: boolean;
  reduceMotion?: boolean;
  prefersReducedMotion?: boolean;
}

export interface QualityProfile {
  maxFps: number;
  maxPixelRatio: number;
  maxPixels: number;
  maxSprites: number;
  maxSpritePixels: number;
  shadows: boolean;
  effects: boolean;
  /** Multiplier for particle counts and similar effect density. */
  effectScale: number;
}

export interface QualitySettings extends QualityProfile {
  readonly level: QualityLevel;
  readonly decorativeMotion: boolean;
  readonly economyMode: boolean;
  readonly reducedMotion: boolean;
}

export const QUALITY_PROFILES: Readonly<Record<QualityLevel, Readonly<QualityProfile>>> = Object.freeze({
  high: Object.freeze({ maxFps: 60, maxPixelRatio: 2, maxPixels: 4_000_000, maxSprites: 256, maxSpritePixels: 4_000_000, shadows: true, effects: true, effectScale: 1 }),
  medium: Object.freeze({ maxFps: 60, maxPixelRatio: 1.5, maxPixels: 2_000_000, maxSprites: 192, maxSpritePixels: 2_000_000, shadows: false, effects: true, effectScale: 0.5 }),
  low: Object.freeze({ maxFps: 30, maxPixelRatio: 1, maxPixels: 1_000_000, maxSprites: 128, maxSpritePixels: 1_000_000, shadows: false, effects: false, effectScale: 0 }),
  dom: Object.freeze({ maxFps: 0, maxPixelRatio: 1, maxPixels: 0, maxSprites: 0, maxSpritePixels: 0, shadows: false, effects: false, effectScale: 0 }),
});

const REDUCED_MOTION_MAX_FPS = 30;
const MAX_SAMPLE_MS = 250;

const rank = (level: QualityLevel) => QUALITY_LEVELS.indexOf(level);
const lower = (a: QualityLevel, b: QualityLevel): QualityLevel => (rank(a) >= rank(b) ? a : b);
const higher = (a: QualityLevel, b: QualityLevel): QualityLevel => (rank(a) <= rank(b) ? a : b);

export function resolveQualitySettings(level: QualityLevel, constraints: QualityConstraints = {}): QualitySettings {
  const economyMode = constraints.economyMode === true;
  const reducedMotion = constraints.reduceMotion === true || constraints.prefersReducedMotion === true;
  let effective = level;
  if (economyMode) effective = lower(effective, 'low');
  if (reducedMotion) effective = lower(effective, 'medium');
  const profile = QUALITY_PROFILES[effective];
  const effects = profile.effects && !reducedMotion;
  return Object.freeze({
    ...profile,
    level: effective,
    maxFps: reducedMotion ? Math.min(profile.maxFps, REDUCED_MOTION_MAX_FPS) : profile.maxFps,
    effects,
    effectScale: effects ? profile.effectScale : 0,
    decorativeMotion: effects,
    economyMode,
    reducedMotion,
  });
}

export interface PerformanceMonitorOptions {
  initialLevel?: QualityLevel;
  /** Lowest level the monitor may reach on its own. */
  minLevel?: QualityLevel;
  constraints?: QualityConstraints;
  /** Frame rate the loop is actually capped at; defaults to the level's `maxFps`. */
  targetFps?: number;
  windowMs?: number;
  warmupMs?: number;
  slowRatio?: number;
  onChange?: (quality: QualitySettings, previous: QualitySettings) => void;
}

export interface PerformanceStats {
  level: QualityLevel;
  averageFrameMs: number;
  fps: number;
  samples: number;
  downgrades: number;
}

export interface PerformanceMonitor {
  sample(intervalMs: number): void;
  setTargetFps(fps: number | undefined): void;
  setConstraints(constraints: QualityConstraints): void;
  getQuality(): QualitySettings;
  getStats(): PerformanceStats;
  resetSampling(): void;
  reset(): void;
}

const validFps = (fps: number | undefined) => (fps !== undefined && Number.isFinite(fps) && fps > 0 ? fps : undefined);

export function createPerformanceMonitor(options: PerformanceMonitorOptions = {}): PerformanceMonitor {
  const initialLevel = options.initialLevel ?? 'high';
  const minLevel = options.minLevel ?? 'dom';
  const windowMs = options.windowMs ?? 2000;
  const warmupMs = options.warmupMs ?? 1000;
  const slowRatio = options.slowRatio ?? 1.4;

  let measured = initialLevel;
  let constraints = { ...options.constraints };
  let targetFps = validFps(options.targetFps);
  let quality = resolveQualitySettings(measured, constraints);
  let warmupLeft = warmupMs;
  let total = 0;
  let count = 0;
  let average = 0;
  let samples = 0;
  let downgrades = 0;

  const resetSampling = () => {
    warmupLeft = warmupMs;
    total = 0;
    count = 0;
    average = 0;
  };

  const refresh = () => {
    const next = resolveQualitySettings(measured, constraints);
    if (next.level === quality.level && next.economyMode === quality.economyMode && next.reducedMotion === quality.reducedMotion) return;
    const previous = quality;
    quality = next;
    resetSampling();
    options.onChange?.(next, previous);
  };

  return {
    sample(intervalMs) {
      if (quality.level === 'dom' || !Number.isFinite(intervalMs) || intervalMs <= 0) return;
      const budget = 1000 / Math.min(targetFps ?? quality.maxFps, quality.maxFps);
      const value = Math.min(intervalMs, Math.max(MAX_SAMPLE_MS, budget * 4));
      samples++;
      if (warmupLeft > 0) {
        warmupLeft -= value;
        return;
      }
      total += value;
      count++;
      if (total < windowMs) return;
      average = total / count;
      total = 0;
      count = 0;
      if (average <= budget * slowRatio) return;
      const candidate = QUALITY_LEVELS[rank(quality.level) + 1];
      const next = higher(candidate, minLevel);
      if (rank(next) <= rank(quality.level)) return;
      measured = next;
      downgrades++;
      refresh();
    },
    setTargetFps(fps) {
      const next = validFps(fps);
      if (next === targetFps) return;
      targetFps = next;
      resetSampling();
    },
    setConstraints(next) {
      constraints = { ...next };
      refresh();
    },
    getQuality: () => quality,
    getStats: () => ({
      level: quality.level,
      averageFrameMs: average,
      fps: average > 0 ? 1000 / average : 0,
      samples,
      downgrades,
    }),
    resetSampling,
    reset() {
      measured = initialLevel;
      samples = 0;
      downgrades = 0;
      resetSampling();
      refresh();
    },
  };
}
