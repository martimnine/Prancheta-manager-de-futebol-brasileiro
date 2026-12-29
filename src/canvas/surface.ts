export const DEFAULT_MAX_PIXEL_RATIO = 2;
export const DEFAULT_MAX_PIXELS = 4_000_000;

export type CanvasContext = CanvasRenderingContext2D;

export interface CanvasSize {
  /** CSS pixels. */
  width: number;
  height: number;
  /** Backing-store pixels. */
  pixelWidth: number;
  pixelHeight: number;
  pixelRatio: number;
  scaleX: number;
  scaleY: number;
}

export interface CanvasSizeOptions {
  devicePixelRatio?: number;
  maxPixelRatio?: number;
  maxPixels?: number;
}

export interface CanvasBuffer {
  width: number;
  height: number;
}

export interface CanvasSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasContext;
}

export type SurfaceFactory = (pixelWidth: number, pixelHeight: number) => CanvasSurface | null;

const positive = (value: number | undefined, fallback: number) =>
  value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;

export function computeCanvasSize(width: number, height: number, options: CanvasSizeOptions = {}): CanvasSize {
  const w = positive(width, 0);
  const h = positive(height, 0);
  const maxRatio = positive(options.maxPixelRatio, DEFAULT_MAX_PIXEL_RATIO);
  const maxPixels = positive(options.maxPixels, DEFAULT_MAX_PIXELS);
  let pixelRatio = Math.min(positive(options.devicePixelRatio, 1), maxRatio);
  if (w === 0 || h === 0) {
    return { width: w, height: h, pixelWidth: 0, pixelHeight: 0, pixelRatio, scaleX: 1, scaleY: 1 };
  }
  let pixelWidth = Math.max(1, Math.round(w * pixelRatio));
  let pixelHeight = Math.max(1, Math.round(h * pixelRatio));
  if (pixelWidth * pixelHeight > maxPixels) {
    pixelRatio = Math.min(pixelRatio, Math.sqrt(maxPixels / (w * h)));
    pixelWidth = Math.max(1, Math.floor(w * pixelRatio));
    pixelHeight = Math.max(1, Math.floor(h * pixelRatio));
  }
  return { width: w, height: h, pixelWidth, pixelHeight, pixelRatio, scaleX: pixelWidth / w, scaleY: pixelHeight / h };
}

export function sameCanvasSize(a: CanvasSize, b: CanvasSize): boolean {
  return a.width === b.width && a.height === b.height && a.pixelWidth === b.pixelWidth && a.pixelHeight === b.pixelHeight;
}

/** Resizes the backing store only when needed and maps drawing to CSS pixels. */
export function applyCanvasSize(
  canvas: CanvasBuffer,
  ctx: Pick<CanvasContext, 'setTransform'>,
  size: CanvasSize,
): boolean {
  let changed = false;
  if (canvas.width !== size.pixelWidth) {
    canvas.width = size.pixelWidth;
    changed = true;
  }
  if (canvas.height !== size.pixelHeight) {
    canvas.height = size.pixelHeight;
    changed = true;
  }
  ctx.setTransform(size.scaleX, 0, 0, size.scaleY, 0, 0);
  return changed;
}

export function getContext2D(canvas: HTMLCanvasElement): CanvasContext | null {
  try {
    return canvas.getContext('2d') ?? null;
  } catch {
    return null;
  }
}

export function createCanvasSurface(pixelWidth: number, pixelHeight: number): CanvasSurface | null {
  if (typeof document === 'undefined' || pixelWidth <= 0 || pixelHeight <= 0) return null;
  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = getContext2D(canvas);
  return ctx ? { canvas, ctx } : null;
}

/** Frees the backing store right away (WebKit is slow to collect detached canvases). */
export function releaseSurface(surface: CanvasSurface): void {
  surface.canvas.width = 0;
  surface.canvas.height = 0;
}

export function safeCreateSurface(factory: SurfaceFactory, pixelWidth: number, pixelHeight: number): CanvasSurface | null {
  try {
    return factory(pixelWidth, pixelHeight);
  } catch {
    return null;
  }
}

export type StaticLayerKey = string | number;

export interface StaticLayerOptions {
  draw: (ctx: CanvasContext, size: CanvasSize, key: StaticLayerKey) => void;
  createSurface?: SurfaceFactory;
}

export interface StaticLayer {
  update(size: CanvasSize, key?: StaticLayerKey): boolean;
  draw(ctx: CanvasContext): void;
  invalidate(): void;
  dispose(): void;
}

export function createStaticLayer(options: StaticLayerOptions): StaticLayer {
  const factory = options.createSurface ?? createCanvasSurface;
  let surface: CanvasSurface | null = null;
  let size: CanvasSize | null = null;
  let key: StaticLayerKey = '';
  let dirty = true;
  let disposed = false;

  const release = () => {
    if (surface) releaseSurface(surface);
    surface = null;
  };

  const paint = (ctx: CanvasContext, target: CanvasSize) => {
    ctx.save();
    try {
      options.draw(ctx, target, key);
    } finally {
      ctx.restore();
    }
  };

  return {
    update(next, nextKey = '') {
      if (disposed) return false;
      if (!dirty && size && key === nextKey && sameCanvasSize(size, next)) return false;
      size = next;
      key = nextKey;
      if (next.pixelWidth === 0 || next.pixelHeight === 0) {
        release();
        dirty = false;
        return false;
      }
      dirty = true;
      surface ??= safeCreateSurface(factory, next.pixelWidth, next.pixelHeight);
      if (surface) {
        applyCanvasSize(surface.canvas, surface.ctx, next);
        surface.ctx.clearRect(0, 0, next.width, next.height);
        paint(surface.ctx, next);
      }
      dirty = false;
      return true;
    },
    draw(ctx) {
      if (disposed || !size || size.pixelWidth === 0 || size.pixelHeight === 0) return;
      if (surface) ctx.drawImage(surface.canvas, 0, 0, size.width, size.height);
      else paint(ctx, size);
    },
    invalidate() {
      dirty = true;
    },
    dispose() {
      disposed = true;
      size = null;
      release();
    },
  };
}
