import { DEFAULT_FPS, assertValidFps, createFrameLoop, type FrameInfo, type FrameLoop, type FrameLoopEnv, type Unsubscribe } from './frameLoop';
import {
  createPerformanceMonitor,
  type PerformanceMonitor,
  type PerformanceMonitorOptions,
  type PerformanceStats,
  type QualityConstraints,
  type QualitySettings,
} from './quality';
import { createSpriteCache, type SpriteCache } from './spriteCache';
import {
  applyCanvasSize,
  computeCanvasSize,
  createCanvasSurface,
  createStaticLayer,
  getContext2D,
  sameCanvasSize,
  type CanvasContext,
  type CanvasSize,
  type StaticLayerKey,
  type SurfaceFactory,
} from './surface';

export interface RenderFrame {
  ctx: CanvasContext;
  size: CanvasSize;
  frame: FrameInfo;
  quality: QualitySettings;
  sprites: SpriteCache;
}

export interface CanvasRuntimeEnv extends FrameLoopEnv {
  createSurface?: SurfaceFactory;
  getDevicePixelRatio?: () => number;
  measure?: (canvas: HTMLCanvasElement) => { width: number; height: number };
  observeResize?: ((target: Element, listener: () => void) => Unsubscribe) | null;
  prefersReducedMotion?: () => boolean;
}

export interface CanvasRuntimeOptions {
  canvas: HTMLCanvasElement;
  render: (frame: RenderFrame) => void;
  drawStatic?: (ctx: CanvasContext, size: CanvasSize, quality: QualitySettings, key: StaticLayerKey) => void;
  staticKey?: StaticLayerKey;
  constraints?: QualityConstraints;
  fps?: number;
  maxDeltaMs?: number;
  monitor?: Omit<PerformanceMonitorOptions, 'constraints' | 'onChange' | 'targetFps'>;
  onQualityChange?: (quality: QualitySettings, previous: QualitySettings) => void;
  onResize?: (size: CanvasSize) => void;
  autoResize?: boolean;
  env?: CanvasRuntimeEnv;
}

export interface CanvasRuntime {
  readonly loop: FrameLoop;
  readonly monitor: PerformanceMonitor;
  readonly sprites: SpriteCache;
  start(): void;
  pause(): void;
  resume(): void;
  requestRender(): void;
  resize(width?: number, height?: number): CanvasSize;
  setStaticKey(key: StaticLayerKey): void;
  invalidateStatic(): void;
  setConstraints(constraints: QualityConstraints): void;
  setFps(fps: number): void;
  getQuality(): QualitySettings;
  getSize(): CanvasSize;
  getStats(): PerformanceStats;
  dispose(): void;
}

function browserResize(target: Element, listener: () => void): Unsubscribe {
  if (typeof ResizeObserver === 'undefined') return () => {};
  const observer = new ResizeObserver(() => listener());
  observer.observe(target);
  return () => observer.disconnect();
}

function browserReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export function createCanvasRuntime(options: CanvasRuntimeOptions): CanvasRuntime {
  const { canvas } = options;
  const env = options.env ?? {};
  const createSurface = env.createSurface ?? createCanvasSurface;
  const getDpr = env.getDevicePixelRatio ?? (() => (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
  const measure = env.measure ?? ((el: HTMLCanvasElement) => ({ width: el.clientWidth, height: el.clientHeight }));
  const systemReducedMotion = (env.prefersReducedMotion ?? browserReducedMotion)();
  const withSystem = (c: QualityConstraints = {}): QualityConstraints => ({
    ...c,
    prefersReducedMotion: c.prefersReducedMotion ?? systemReducedMotion,
  });

  let fpsCap = options.fps ?? DEFAULT_FPS;
  assertValidFps(fpsCap);
  let staticKey: StaticLayerKey = options.staticKey ?? '';
  let disposed = false;
  let wanted = false; // whether the caller asked for continuous frames

  const ctx = getContext2D(canvas);
  const monitor = createPerformanceMonitor({
    ...options.monitor,
    ...(ctx ? {} : { initialLevel: 'dom' as const }),
    constraints: withSystem(options.constraints),
    targetFps: fpsCap,
    onChange: (next, previous) => applyQuality(next, previous),
  });

  const sprites = createSpriteCache({
    maxEntries: monitor.getQuality().maxSprites,
    maxPixels: monitor.getQuality().maxSpritePixels,
    createSurface,
  });
  const drawStatic = options.drawStatic;
  const layer = drawStatic
    ? createStaticLayer({ createSurface, draw: (c, s, key) => drawStatic(c, s, monitor.getQuality(), key) })
    : null;

  const initial = measure(canvas);
  let cssWidth = initial.width;
  let cssHeight = initial.height;
  const compute = () => {
    const q = monitor.getQuality();
    return computeCanvasSize(cssWidth, cssHeight, { devicePixelRatio: getDpr(), maxPixelRatio: q.maxPixelRatio, maxPixels: q.maxPixels });
  };
  let size = compute();

  const loop = createFrameLoop({
    fps: Math.min(fpsCap, monitor.getQuality().maxFps || DEFAULT_FPS),
    maxDeltaMs: options.maxDeltaMs,
    target: canvas,
    env,
    onFrame: draw,
    // Manual pauses keep the sampling window so short animation bursts still count.
    // The first frame after any resume has intervalMs 0 and is ignored anyway.
    onStateChange: () => {
      if (loop.getPauseReasons().some((reason) => reason !== 'manual')) monitor.resetSampling();
    },
  });

  function requestRender() {
    if (!disposed && monitor.getQuality().level !== 'dom') loop.requestFrame();
  }

  function updateSize() {
    const next = compute();
    if (sameCanvasSize(size, next)) return;
    size = next;
    options.onResize?.(size);
    requestRender();
  }

  function applyQuality(next: QualitySettings, previous: QualitySettings) {
    if (disposed) return;
    sprites.setLimits({ maxEntries: next.maxSprites, maxPixels: next.maxSpritePixels });
    layer?.invalidate();
    if (next.level === 'dom') {
      layer?.update(computeCanvasSize(0, 0)); // releases the cached buffer
      loop.pause();
    } else {
      loop.setFps(Math.min(fpsCap, next.maxFps));
      updateSize();
      if (previous.level === 'dom' && wanted) loop.start();
      requestRender();
    }
    options.onQualityChange?.(next, previous);
  }

  function draw(frame: FrameInfo) {
    if (!ctx || disposed) return;
    if (size.pixelWidth === 0 || size.pixelHeight === 0) return;
    monitor.sample(frame.intervalMs);
    const quality = monitor.getQuality();
    if (disposed || quality.level === 'dom' || size.pixelWidth === 0 || size.pixelHeight === 0) return;
    applyCanvasSize(canvas, ctx, size);
    ctx.clearRect(0, 0, size.width, size.height);
    if (layer) {
      layer.update(size, staticKey);
      layer.draw(ctx);
    }
    ctx.save();
    try {
      options.render({ ctx, size, frame, quality, sprites });
    } finally {
      ctx.restore();
    }
  }

  const observeResize = env.observeResize === undefined ? browserResize : env.observeResize;
  const stopObserving =
    options.autoResize !== false && observeResize && ctx
      ? observeResize(canvas, () => {
          if (disposed) return;
          const box = measure(canvas);
          cssWidth = box.width;
          cssHeight = box.height;
          updateSize();
        })
      : null;

  return {
    loop,
    monitor,
    sprites,
    start() {
      if (disposed) return;
      wanted = true;
      if (monitor.getQuality().level !== 'dom') loop.start();
    },
    pause() {
      wanted = false;
      loop.pause();
    },
    resume() {
      if (disposed) return;
      wanted = true;
      if (monitor.getQuality().level !== 'dom') loop.start();
    },
    requestRender,
    resize(width, height) {
      if (disposed) return size;
      const box = width === undefined || height === undefined ? measure(canvas) : { width, height };
      cssWidth = width ?? box.width;
      cssHeight = height ?? box.height;
      updateSize();
      return size;
    },
    setStaticKey(key) {
      if (disposed || key === staticKey) return;
      staticKey = key;
      requestRender();
    },
    invalidateStatic() {
      if (disposed) return;
      layer?.invalidate();
      requestRender();
    },
    setConstraints(constraints) {
      if (!disposed) monitor.setConstraints(withSystem(constraints));
    },
    setFps(fps) {
      if (disposed) return;
      assertValidFps(fps);
      fpsCap = fps;
      monitor.setTargetFps(fps);
      const q = monitor.getQuality();
      if (q.level !== 'dom') loop.setFps(Math.min(fpsCap, q.maxFps));
    },
    getQuality: () => monitor.getQuality(),
    getSize: () => size,
    getStats: () => monitor.getStats(),
    dispose() {
      if (disposed) return;
      disposed = true;
      stopObserving?.();
      loop.dispose();
      layer?.dispose();
      sprites.dispose();
    },
  };
}
