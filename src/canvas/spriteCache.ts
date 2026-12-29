import { createCanvasSurface, releaseSurface, safeCreateSurface, type CanvasContext, type CanvasSurface, type SurfaceFactory } from './surface';

export interface Sprite {
  readonly canvas: HTMLCanvasElement;
  /** CSS pixels. */
  readonly width: number;
  readonly height: number;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
}

export type SpriteDraw = (ctx: CanvasContext, width: number, height: number) => void;

export interface SpriteCacheLimits {
  maxEntries?: number;
  maxPixels?: number;
}

export interface SpriteCacheOptions extends SpriteCacheLimits {
  createSurface?: SurfaceFactory;
}

export interface SpriteCacheStats {
  entries: number;
  pixels: number;
  hits: number;
  misses: number;
  evictions: number;
}

export interface SpriteCache {
  get(key: string, width: number, height: number, pixelRatio: number, draw: SpriteDraw): Sprite | null;
  has(key: string, width: number, height: number, pixelRatio: number): boolean;
  delete(key: string, width: number, height: number, pixelRatio: number): boolean;
  setLimits(limits: SpriteCacheLimits): void;
  clear(): void;
  dispose(): void;
  getStats(): SpriteCacheStats;
}

interface Entry {
  sprite: Sprite;
  surface: CanvasSurface;
  pixels: number;
}

const limit = (value: number | undefined, fallback: number) =>
  value !== undefined && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
const valid = (value: number) => Number.isFinite(value) && value > 0;
// Dimensions go first so no user key can collide with another entry.
const idOf = (key: string, w: number, h: number, r: number) => `${w}|${h}|${r}|${key}`;

export function createSpriteCache(options: SpriteCacheOptions = {}): SpriteCache {
  const factory = options.createSurface ?? createCanvasSurface;
  let maxEntries = limit(options.maxEntries, 256);
  let maxPixels = limit(options.maxPixels, 4_000_000);
  const entries = new Map<string, Entry>(); // insertion order = least recently used first
  let pixels = 0;
  let hits = 0;
  let misses = 0;
  let evictions = 0;
  let disposed = false;

  const remove = (id: string) => {
    const entry = entries.get(id);
    if (!entry) return false;
    entries.delete(id);
    pixels -= entry.pixels;
    releaseSurface(entry.surface);
    return true;
  };

  const evictUntil = (extraEntries: number, extraPixels: number) => {
    while (entries.size > 0 && (entries.size + extraEntries > maxEntries || pixels + extraPixels > maxPixels)) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      remove(oldest);
      evictions++;
    }
  };

  const clear = () => {
    for (const entry of entries.values()) releaseSurface(entry.surface);
    entries.clear();
    pixels = 0;
  };

  return {
    get(key, width, height, pixelRatio, draw) {
      if (disposed || !valid(width) || !valid(height) || !valid(pixelRatio)) return null;
      const id = idOf(key, width, height, pixelRatio);
      const cached = entries.get(id);
      if (cached) {
        hits++;
        entries.delete(id);
        entries.set(id, cached);
        return cached.sprite;
      }
      misses++;
      const pixelWidth = Math.max(1, Math.ceil(width * pixelRatio - 1e-6));
      const pixelHeight = Math.max(1, Math.ceil(height * pixelRatio - 1e-6));
      const cost = pixelWidth * pixelHeight;
      if (maxEntries === 0 || cost > maxPixels) return null;
      const surface = safeCreateSurface(factory, pixelWidth, pixelHeight);
      if (!surface) return null;
      try {
        surface.ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
        draw(surface.ctx, width, height);
      } catch (error) {
        releaseSurface(surface);
        throw error;
      }
      if (disposed) {
        releaseSurface(surface);
        return null;
      }
      remove(id); // `draw` may have created the same sprite re-entrantly
      evictUntil(1, cost);
      const sprite: Sprite = Object.freeze({ canvas: surface.canvas, width, height, pixelWidth, pixelHeight });
      entries.set(id, { sprite, surface, pixels: cost });
      pixels += cost;
      return sprite;
    },
    has: (key, w, h, r) => entries.has(idOf(key, w, h, r)),
    delete: (key, w, h, r) => remove(idOf(key, w, h, r)),
    setLimits(limits) {
      maxEntries = limit(limits.maxEntries, maxEntries);
      maxPixels = limit(limits.maxPixels, maxPixels);
      evictUntil(0, 0);
    },
    clear,
    dispose() {
      disposed = true;
      clear();
    },
    getStats: () => ({ entries: entries.size, pixels, hits, misses, evictions }),
  };
}
