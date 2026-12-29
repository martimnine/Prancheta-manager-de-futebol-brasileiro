export const DEFAULT_FPS = 60;
export const DEFAULT_MAX_DELTA_MS = 100;
/** Absorbs rAF timestamp jitter so a 60 fps cap on a 60 Hz screen drops no frames. */
const FRAME_TOLERANCE_MS = 1;

export interface FrameInfo {
  /** rAF timestamp in ms. */
  time: number;
  /** Elapsed time clamped to `maxDeltaMs`; 0 on the first frame after (re)starting. */
  deltaMs: number;
  /** Unclamped elapsed time; 0 on the first frame after (re)starting. */
  intervalMs: number;
  index: number;
}

export type FrameLoopState = 'idle' | 'running' | 'paused' | 'disposed';
export type PauseReason = 'manual' | 'hidden' | 'offscreen';
export type Unsubscribe = () => void;

export interface VisibilitySource {
  isHidden(): boolean;
  subscribe(listener: () => void): Unsubscribe;
}

export interface FrameLoopEnv {
  requestAnimationFrame?: (callback: (time: number) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
  visibility?: VisibilitySource | null;
  observeIntersection?: ((target: Element, listener: (visible: boolean) => void) => Unsubscribe) | null;
}

export interface FrameLoopOptions {
  onFrame: (frame: FrameInfo) => void;
  fps?: number;
  maxDeltaMs?: number;
  target?: Element | null;
  onStateChange?: (state: FrameLoopState) => void;
  env?: FrameLoopEnv;
}

export interface FrameLoop {
  start(): void;
  pause(): void;
  resume(): void;
  requestFrame(): void;
  setFps(fps: number): void;
  getFps(): number;
  getState(): FrameLoopState;
  getPauseReasons(): PauseReason[];
  dispose(): void;
}

export function assertValidFps(fps: number): void {
  if (!Number.isFinite(fps) || fps <= 0) throw new RangeError(`fps inválido: ${fps}`);
}

function documentVisibility(): VisibilitySource | null {
  if (typeof document === 'undefined') return null;
  return {
    isHidden: () => document.hidden || document.visibilityState === 'hidden',
    subscribe(listener) {
      document.addEventListener('visibilitychange', listener);
      return () => document.removeEventListener('visibilitychange', listener);
    },
  };
}

function browserIntersection(target: Element, listener: (visible: boolean) => void): Unsubscribe {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const observer = new IntersectionObserver((entries) => {
    const last = entries[entries.length - 1];
    if (last) listener(last.isIntersecting);
  });
  observer.observe(target);
  return () => observer.disconnect();
}

export function createFrameLoop(options: FrameLoopOptions): FrameLoop {
  const env = options.env ?? {};
  const request = env.requestAnimationFrame ?? ((cb) => globalThis.requestAnimationFrame(cb));
  const cancel = env.cancelAnimationFrame ?? ((handle) => globalThis.cancelAnimationFrame(handle));
  const visibility = env.visibility === undefined ? documentVisibility() : env.visibility;
  const observe = env.observeIntersection === undefined ? browserIntersection : env.observeIntersection;
  const maxDeltaMs = options.maxDeltaMs ?? DEFAULT_MAX_DELTA_MS;
  let onFrame: ((frame: FrameInfo) => void) | null = options.onFrame;
  let onStateChange = options.onStateChange ?? null;

  let fps = options.fps ?? DEFAULT_FPS;
  assertValidFps(fps);
  let interval = 1000 / fps;

  let started = false;
  let manual = false;
  let hidden = visibility?.isHidden() ?? false;
  let offscreen = false;
  let disposed = false;
  let oneShot = false;
  let handle: number | null = null;
  let lastFrame: number | null = null;
  let nextDue: number | null = null;
  let index = 0;
  let state: FrameLoopState = 'idle';

  const computeState = (): FrameLoopState => {
    if (disposed) return 'disposed';
    if (!started) return 'idle';
    return manual || hidden || offscreen ? 'paused' : 'running';
  };

  const cancelPending = () => {
    if (handle !== null) {
      cancel(handle);
      handle = null;
    }
  };

  const schedule = () => {
    if (handle !== null || disposed) return;
    const wants = state === 'running' || (oneShot && !hidden && !offscreen);
    if (wants) handle = request(tick);
  };

  const sync = () => {
    const next = computeState();
    const previous = state;
    state = next;
    if (next !== 'running') {
      lastFrame = null;
      nextDue = null;
      if (disposed || !oneShot || hidden || offscreen) cancelPending();
    }
    schedule();
    if (next !== previous) onStateChange?.(next);
  };

  const emit = (time: number, intervalMs: number) => {
    const frame: FrameInfo = { time, deltaMs: Math.min(intervalMs, maxDeltaMs), intervalMs, index: index++ };
    try {
      onFrame?.(frame);
    } catch (error) {
      oneShot = false;
      if (started) manual = true;
      sync();
      throw error;
    }
  };

  function tick(time: number) {
    handle = null;
    if (disposed || hidden || offscreen) return;
    if (state !== 'running') {
      if (oneShot) {
        oneShot = false;
        emit(time, 0);
        schedule();
      }
      return;
    }
    const tolerance = Math.min(FRAME_TOLERANCE_MS, interval * 0.1);
    if (nextDue !== null && time < nextDue - tolerance) {
      schedule();
      return;
    }
    const elapsed = lastFrame === null ? 0 : Math.max(0, time - lastFrame);
    lastFrame = time;
    // Keep a steady cadence; resynchronize after falling more than a frame behind.
    nextDue = nextDue === null || time - nextDue >= interval ? time + interval : nextDue + interval;
    oneShot = false;
    emit(time, elapsed);
    schedule();
  }

  const unsubscribers: Unsubscribe[] = [];
  if (visibility) {
    unsubscribers.push(
      visibility.subscribe(() => {
        if (disposed) return;
        hidden = visibility.isHidden();
        sync();
      }),
    );
  }
  if (options.target && observe) {
    unsubscribers.push(
      observe(options.target, (visible) => {
        if (disposed) return;
        offscreen = !visible;
        sync();
      }),
    );
  }

  return {
    start() {
      if (disposed) return;
      started = true;
      manual = false;
      sync();
    },
    pause() {
      if (disposed || !started) return;
      manual = true;
      sync();
    },
    resume() {
      if (disposed || !started) return;
      manual = false;
      sync();
    },
    requestFrame() {
      if (disposed || state === 'running') return;
      oneShot = true;
      schedule();
    },
    setFps(value) {
      if (disposed) return;
      assertValidFps(value);
      if (value === fps) return;
      fps = value;
      interval = 1000 / fps;
      if (lastFrame !== null) nextDue = lastFrame + interval;
    },
    getFps: () => fps,
    getState: () => state,
    getPauseReasons() {
      if (disposed) return [];
      const reasons: PauseReason[] = [];
      if (manual) reasons.push('manual');
      if (hidden) reasons.push('hidden');
      if (offscreen) reasons.push('offscreen');
      return reasons;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      oneShot = false;
      for (const unsubscribe of unsubscribers.splice(0)) unsubscribe();
      sync();
      cancelPending();
      onFrame = null;
      onStateChange = null;
    },
  };
}
