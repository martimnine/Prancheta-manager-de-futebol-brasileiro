export interface SeededRng {
  next: () => number;
  int: (minInclusive: number, maxInclusive: number) => number;
  float: (min: number, max: number) => number;
  chance: (probability: number) => boolean;
  pick: <T>(items: readonly T[]) => T | undefined;
  weightedPick: <T>(items: readonly T[], getWeight: (item: T) => number) => T | undefined;
  fork: (salt: number | string) => SeededRng;
}

export function hashSeed(seed: number | string): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (seed >>> 0) || 1;
  }
  const text = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

export function createSeededRng(seed: number | string = 2026): SeededRng {
  let state = hashSeed(seed);

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return wrapRng(next, () => state);
}

export function wrapRng(
  rawNext: () => number,
  getState?: () => number
): SeededRng {
  const next = (): number => {
    const v = rawNext();
    if (!Number.isFinite(v)) return 0;
    return v <= 0 ? 0 : v >= 1 ? 0.99999994 : v;
  };

  const int = (minInclusive: number, maxInclusive: number): number => {
    const lo = Math.ceil(Math.min(minInclusive, maxInclusive));
    const hi = Math.floor(Math.max(minInclusive, maxInclusive));
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const float = (min: number, max: number): number => min + next() * (max - min);

  const chance = (probability: number): boolean => {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return next() < probability;
  };

  const pick = <T>(items: readonly T[]): T | undefined => {
    if (items.length === 0) return undefined;
    return items[Math.floor(next() * items.length)];
  };

  const weightedPick = <T>(
    items: readonly T[],
    getWeight: (item: T) => number
  ): T | undefined => {
    if (items.length === 0) return undefined;
    const weights = items.map((item) => Math.max(0, getWeight(item)));
    const total = weights.reduce((sum, w) => sum + w, 0);
    if (total <= 0) return pick(items);
    let roll = next() * total;
    for (let i = 0; i < items.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return items[i];
    }
    return items[items.length - 1];
  };

  const fork = (salt: number | string): SeededRng => {
    const base = getState ? getState() : Math.floor(next() * 0xffffffff);
    const combined = (base ^ hashSeed(salt)) >>> 0;
    return createSeededRng(combined);
  };

  return {
    next,
    int,
    float,
    chance,
    pick,
    weightedPick,
    fork,
  };
}
