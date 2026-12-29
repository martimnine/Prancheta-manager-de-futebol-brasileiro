import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  QUALITY_PROFILES,
  applyCanvasSize,
  computeCanvasSize,
  createCanvasRuntime,
  createCanvasSurface,
  createFrameLoop,
  createPerformanceMonitor,
  createSpriteCache,
  createStaticLayer,
  resolveQualitySettings,
  type CanvasContext,
  type CanvasRuntimeEnv,
  type CanvasSurface,
  type FrameInfo,
  type QualityLevel,
} from '../canvas';

function fakeEnv() {
  let nextId = 1;
  let now = 1000;
  let hidden = false;
  const pending = new Map<number, (t: number) => void>();
  const visibility = new Set<() => void>();
  const intersection = new Set<(v: boolean) => void>();
  const resize = new Set<() => void>();
  const box = { width: 400, height: 300, dpr: 3 };
  const surfaces: FakeCanvas[] = [];
  const env: CanvasRuntimeEnv = {
    requestAnimationFrame: (cb) => {
      pending.set(nextId, cb);
      return nextId++;
    },
    cancelAnimationFrame: (id) => void pending.delete(id),
    visibility: {
      isHidden: () => hidden,
      subscribe: (cb) => {
        visibility.add(cb);
        return () => visibility.delete(cb);
      },
    },
    observeIntersection: (_t, cb) => {
      intersection.add(cb);
      return () => intersection.delete(cb);
    },
    observeResize: (_t, cb) => {
      resize.add(cb);
      return () => resize.delete(cb);
    },
    createSurface: (w, h) => {
      const fake = fakeCanvas(w, h);
      surfaces.push(fake);
      return { canvas: fake.canvas, ctx: fake.ctx } satisfies CanvasSurface;
    },
    getDevicePixelRatio: () => box.dpr,
    measure: () => ({ width: box.width, height: box.height }),
    prefersReducedMotion: () => false,
  };
  const tick = (ms = 1000 / 60) => {
    now += ms;
    const batch = [...pending.values()];
    pending.clear();
    for (const cb of batch) cb(now);
  };
  return {
    env,
    box,
    surfaces,
    pending,
    tick,
    run(durationMs: number, stepMs = 1000 / 60) {
      const steps = Math.round(durationMs / stepMs);
      for (let i = 0; i < steps; i++) tick(stepMs);
    },
    setHidden(v: boolean) {
      hidden = v;
      visibility.forEach((cb) => cb());
    },
    setVisible(v: boolean) {
      intersection.forEach((cb) => cb(v));
    },
    fireResize: () => resize.forEach((cb) => cb()),
    listeners: () => visibility.size + intersection.size + resize.size,
  };
}

interface FakeCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasContext;
  calls: string[];
  transforms: number[][];
}

function fakeCanvas(width = 300, height = 150, supported = true): FakeCanvas {
  const calls: string[] = [];
  const transforms: number[][] = [];
  const ctx = {
    setTransform: (...m: number[]) => void transforms.push(m),
    clearRect: () => void calls.push('clear'),
    drawImage: () => void calls.push('image'),
    save: () => void calls.push('save'),
    restore: () => void calls.push('restore'),
  } as unknown as CanvasContext;
  const canvas = { width, height, getContext: () => (supported ? ctx : null) } as unknown as HTMLCanvasElement;
  return { canvas, ctx, calls, transforms };
}

const target = {} as Element;
const noop = () => {};

test('loop mantém 60 fps em telas de 60 Hz e 120 Hz', () => {
  for (const hz of [60, 120, 144]) {
    const f = fakeEnv();
    let frames = 0;
    const loop = createFrameLoop({ env: f.env, onFrame: () => frames++ });
    assert.equal(loop.getFps(), 60);
    assert.equal(loop.getState(), 'idle');
    assert.equal(f.pending.size, 0);
    loop.start();
    loop.start();
    assert.equal(f.pending.size, 1);
    f.run(2000, 1000 / hz);
    assert.ok(Math.abs(frames - 120) <= 2, `${hz} Hz: ${frames}`);
  }
});

test('loop tolera oscilação do rAF e aceita limite de fps configurável', () => {
  const f = fakeEnv();
  let frames = 0;
  const loop = createFrameLoop({ env: f.env, onFrame: () => frames++ });
  loop.start();
  for (let i = 0; i < 60; i++) f.tick(i % 2 ? 17.1 : 16.24);
  assert.equal(frames, 60);
  loop.setFps(30);
  frames = 0;
  f.run(1000);
  assert.ok(Math.abs(frames - 30) <= 1);
  for (const bad of [0, -5, NaN, Infinity]) assert.throws(() => loop.setFps(bad), RangeError);
  assert.throws(() => createFrameLoop({ env: f.env, onFrame: noop, fps: 0 }), RangeError);
});

test('loop limita deltaMs e informa o intervalo real', () => {
  const f = fakeEnv();
  const seen: FrameInfo[] = [];
  const loop = createFrameLoop({ env: f.env, maxDeltaMs: 50, onFrame: (fr) => seen.push(fr) });
  loop.start();
  f.tick(20);
  f.tick(20);
  f.tick(400);
  assert.deepEqual(seen.map((s) => [s.deltaMs, s.intervalMs, s.index]), [[0, 0, 0], [20, 20, 1], [50, 400, 2]]);
});

test('loop pausa com aba oculta ou canvas fora da tela e retoma sem salto', () => {
  const f = fakeEnv();
  const seen: FrameInfo[] = [];
  const states: string[] = [];
  const loop = createFrameLoop({ env: f.env, target, onFrame: (fr) => seen.push(fr), onStateChange: (s) => states.push(s) });
  loop.start();
  f.tick(20);
  f.setHidden(true);
  assert.equal(loop.getState(), 'paused');
  assert.equal(f.pending.size, 0);
  f.setVisible(false);
  assert.deepEqual(loop.getPauseReasons(), ['hidden', 'offscreen']);
  f.setHidden(false);
  assert.equal(f.pending.size, 0);
  f.setVisible(true);
  f.tick(5000);
  assert.equal(seen[1].intervalMs, 0);
  loop.pause();
  f.setHidden(true);
  loop.resume();
  assert.equal(loop.getState(), 'paused');
  loop.pause();
  f.setHidden(false);
  assert.deepEqual(loop.getPauseReasons(), ['manual']);
  assert.deepEqual(states, ['running', 'paused', 'running', 'paused']);
});

test('loop criado com aba oculta não agenda quadros', () => {
  const f = fakeEnv();
  f.setHidden(true);
  const loop = createFrameLoop({ env: f.env, onFrame: noop });
  loop.start();
  assert.equal(loop.getState(), 'paused');
  assert.equal(f.pending.size, 0);
});

test('quadro avulso funciona em pausa e espera a visibilidade', () => {
  const f = fakeEnv();
  let frames = 0;
  const loop = createFrameLoop({ env: f.env, onFrame: () => frames++ });
  loop.requestFrame();
  loop.requestFrame();
  f.run(100);
  assert.equal(frames, 1);
  f.setHidden(true);
  loop.requestFrame();
  assert.equal(f.pending.size, 0);
  f.setHidden(false);
  f.run(100);
  assert.equal(frames, 2);
  assert.equal(f.pending.size, 0);
});

test('descarte do loop cancela quadros, remove ouvintes e é idempotente', () => {
  const f = fakeEnv();
  let frames = 0;
  const loop = createFrameLoop({ env: f.env, target, onFrame: () => frames++ });
  loop.start();
  const stale = [...f.pending.values()][0];
  loop.dispose();
  loop.dispose();
  assert.equal(f.pending.size, 0);
  assert.equal(f.listeners(), 0);
  stale(2000);
  loop.start();
  loop.resume();
  loop.requestFrame();
  assert.equal(frames, 0);
  assert.equal(f.pending.size, 0);
  assert.equal(loop.getState(), 'disposed');

  const self: { loop?: ReturnType<typeof createFrameLoop> } = {};
  self.loop = createFrameLoop({ env: f.env, onFrame: () => self.loop?.dispose() });
  self.loop.start();
  f.tick();
  assert.equal(f.pending.size, 0);
});

test('erro em onFrame pausa o loop', () => {
  const f = fakeEnv();
  const loop = createFrameLoop({ env: f.env, onFrame: () => { throw new Error('falha'); } });
  loop.start();
  assert.throws(() => f.tick(), /falha/);
  assert.equal(loop.getState(), 'paused');
  assert.equal(f.pending.size, 0);
});

test('tamanho limita devicePixelRatio e total de pixels', () => {
  const s = computeCanvasSize(400, 300, { devicePixelRatio: 3 });
  assert.deepEqual([s.pixelWidth, s.pixelHeight, s.pixelRatio, s.scaleX], [800, 600, 2, 2]);
  assert.equal(computeCanvasSize(400, 300, { devicePixelRatio: 3, maxPixelRatio: 1.5 }).pixelWidth, 600);
  assert.equal(computeCanvasSize(400, 300, { devicePixelRatio: NaN }).pixelRatio, 1);
  const big = computeCanvasSize(2560, 1440, { devicePixelRatio: 2, maxPixels: 1_000_000 });
  assert.ok(big.pixelWidth * big.pixelHeight <= 1_000_000);
  assert.equal(big.scaleX, big.pixelWidth / 2560);
  for (const bad of [0, -1, NaN]) assert.equal(computeCanvasSize(bad, 100).pixelWidth, 0);
});

test('applyCanvasSize só redimensiona quando necessário', () => {
  const c = fakeCanvas();
  const s = computeCanvasSize(100, 50, { devicePixelRatio: 2 });
  assert.equal(applyCanvasSize(c.canvas, c.ctx, s), true);
  assert.equal(applyCanvasSize(c.canvas, c.ctx, s), false);
  assert.equal(c.canvas.width, 200);
  assert.deepEqual(c.transforms[1], [2, 0, 0, 2, 0, 0]);
  assert.equal(createCanvasSurface(10, 10), null);
});

test('camada estática só redesenha quando invalidada', () => {
  const f = fakeEnv();
  const out = fakeCanvas();
  let paints = 0;
  const layer = createStaticLayer({ createSurface: f.env.createSurface, draw: () => paints++ });
  const s = computeCanvasSize(100, 50, { devicePixelRatio: 2 });
  assert.equal(layer.update(s, 'a'), true);
  assert.equal(layer.update({ ...s }, 'a'), false);
  layer.draw(out.ctx);
  layer.draw(out.ctx);
  assert.equal(paints, 1);
  assert.deepEqual(out.calls, ['image', 'image']);
  assert.equal(f.surfaces[0].canvas.width, 200);
  layer.update(s, 'b');
  layer.invalidate();
  layer.update(s, 'b');
  layer.update(computeCanvasSize(120, 50), 'b');
  assert.equal(paints, 4);
  layer.dispose();
  assert.equal(f.surfaces[0].canvas.width, 0);
  layer.draw(out.ctx);
  assert.equal(out.calls.length, 2);
  assert.equal(layer.update(s), false);
});

test('camada estática desenha direto quando não há superfície', () => {
  const out = fakeCanvas();
  let paints = 0;
  const layer = createStaticLayer({ createSurface: () => null, draw: () => paints++ });
  layer.update(computeCanvasSize(10, 10));
  layer.draw(out.ctx);
  assert.equal(paints, 1);
});

function feed(monitor: ReturnType<typeof createPerformanceMonitor>, ms: number, totalMs = 4000) {
  for (let t = 0; t < totalMs; t += ms) monitor.sample(ms);
}

test('monitor rebaixa um nível por vez até o fallback DOM', () => {
  const changes: QualityLevel[] = [];
  const m = createPerformanceMonitor({ onChange: (q) => changes.push(q.level) });
  feed(m, 1000 / 60, 10000);
  m.sample(5000); // pico isolado
  feed(m, 1000 / 60, 4000);
  m.sample(0);
  m.sample(NaN);
  assert.deepEqual(changes, []);
  feed(m, 80, 20000);
  assert.deepEqual(changes, ['medium', 'low', 'dom']);
  assert.equal(m.getStats().downgrades, 3);
  feed(m, 10, 10000);
  assert.equal(m.getQuality().level, 'dom');
  m.reset();
  assert.equal(m.getQuality().level, 'high');
});

test('monitor respeita aquecimento, nível mínimo e fps alvo', () => {
  const m = createPerformanceMonitor({ minLevel: 'low' });
  feed(m, 80, 1000);
  assert.equal(m.getQuality().level, 'high');
  feed(m, 80, 20000);
  assert.equal(m.getQuality().level, 'low');
  const capped = createPerformanceMonitor({ targetFps: 20 });
  feed(capped, 50, 10000);
  assert.equal(capped.getQuality().level, 'high');
  assert.equal(Math.round(capped.getStats().fps), 20);
  capped.resetSampling();
  assert.equal(capped.getStats().averageFrameMs, 0);
});

test('economyMode e reduceMotion limitam a qualidade', () => {
  const eco = resolveQualitySettings('high', { economyMode: true });
  assert.equal(eco.level, 'low');
  assert.equal(eco.maxFps, QUALITY_PROFILES.low.maxFps);
  assert.equal(eco.effects, false);
  for (const c of [{ reduceMotion: true }, { prefersReducedMotion: true }]) {
    const r = resolveQualitySettings('high', c);
    assert.equal(r.level, 'medium');
    assert.equal(r.reducedMotion, true);
    assert.equal(r.decorativeMotion, false);
    assert.equal(r.effects, false);
    assert.equal(r.effectScale, 0);
    assert.equal(r.maxFps, 30);
  }
  assert.equal(resolveQualitySettings('high').decorativeMotion, true);
  assert.equal(resolveQualitySettings('dom', { economyMode: true }).level, 'dom');

  const m = createPerformanceMonitor({ constraints: { economyMode: true } });
  feed(m, 1000 / 30, 10000);
  assert.equal(m.getQuality().level, 'low');
  m.setConstraints({});
  assert.equal(m.getQuality().level, 'high');
  m.setConstraints({ reduceMotion: true });
  feed(m, 80, 3100);
  assert.equal(m.getQuality().level, 'low');
});

test('cache de sprites reutiliza e despeja o menos usado', () => {
  const f = fakeEnv();
  let paints = 0;
  const cache = createSpriteCache({ maxEntries: 2, createSurface: f.env.createSurface });
  const get = (k: string) => cache.get(k, 10, 10, 2, () => paints++);
  const a = get('a');
  assert.equal(a?.pixelWidth, 20);
  const b = get('b');
  assert.equal(get('a'), a);
  get('c');
  assert.equal(paints, 3);
  assert.equal(cache.has('b', 10, 10, 2), false);
  assert.equal(b?.canvas.width, 0);
  assert.deepEqual(cache.getStats(), { entries: 2, pixels: 800, hits: 1, misses: 3, evictions: 1 });
  assert.equal(cache.delete('a', 10, 10, 2), true);
  cache.dispose();
  assert.equal(get('d'), null);
  assert.ok(f.surfaces.every((s) => s.canvas.width === 0));
});

test('cache de sprites respeita orçamento de pixels e falhas', () => {
  const f = fakeEnv();
  const cache = createSpriteCache({ maxPixels: 250, createSurface: f.env.createSurface });
  for (const k of ['a', 'b', 'c']) cache.get(k, 10, 10, 1, noop);
  assert.equal(cache.getStats().pixels, 200);
  assert.equal(cache.get('grande', 100, 100, 1, noop), null);
  assert.equal(cache.get('x', 0, 10, 1, noop), null);
  assert.equal(cache.getStats().entries, 2);
  assert.ok(cache.get('c', 5, 5, 2, noop));
  cache.setLimits({ maxPixels: 100 });
  assert.equal(cache.getStats().pixels, 100);
  assert.throws(() => cache.get('erro', 5, 5, 1, () => { throw new Error('x'); }));
  assert.equal(f.surfaces.at(-1)?.canvas.width, 0);
  cache.clear();
  assert.equal(cache.getStats().entries, 0);
  assert.equal(createSpriteCache().get('a', 5, 5, 1, noop), null);
});

test('runtime integra loop, camada, tamanho e descarte', () => {
  const f = fakeEnv();
  const c = fakeCanvas();
  let statics = 0;
  let renders = 0;
  const sizes: number[] = [];
  const rt = createCanvasRuntime({
    canvas: c.canvas,
    env: f.env,
    drawStatic: () => statics++,
    render: ({ sprites, size }) => {
      renders++;
      c.calls.push('render');
      sprites.get('bola', 8, 8, size.pixelRatio, noop);
    },
    onResize: (s) => sizes.push(s.width),
  });
  rt.start();
  f.tick();
  assert.deepEqual(c.calls, ['clear', 'image', 'save', 'render', 'restore']);
  assert.equal(c.canvas.width, 800);
  f.run(500);
  assert.equal(statics, 1);
  f.box.width = 500;
  f.fireResize();
  f.tick();
  assert.deepEqual(sizes, [500]);
  assert.equal(statics, 2);
  rt.pause();
  const before = renders;
  rt.setStaticKey('noite');
  f.run(200);
  assert.equal(renders, before + 1);
  assert.equal(statics, 3);
  rt.resume();
  f.setVisible(false);
  assert.equal(f.pending.size, 0);
  rt.dispose();
  assert.equal(f.listeners(), 0);
  assert.ok(f.surfaces.every((s) => s.canvas.width === 0));
});

test('runtime aplica preferências e para no fallback DOM', () => {
  const f = fakeEnv();
  const c = fakeCanvas();
  const changes: QualityLevel[] = [];
  const rt = createCanvasRuntime({
    canvas: c.canvas,
    env: { ...f.env, prefersReducedMotion: () => true },
    render: noop,
    onQualityChange: (q) => changes.push(q.level),
  });
  assert.equal(rt.getQuality().reducedMotion, true);
  assert.equal(rt.loop.getFps(), 30);
  rt.setConstraints({ prefersReducedMotion: false });
  assert.equal(rt.loop.getFps(), 60);
  rt.setConstraints({ economyMode: true, prefersReducedMotion: false });
  assert.equal(rt.getSize().pixelWidth, 400);
  rt.setFps(15);
  assert.equal(rt.loop.getFps(), 15);
  rt.setFps(60);
  rt.start();
  f.run(5000, 100);
  assert.deepEqual(changes, ['high', 'low', 'dom']);
  assert.equal(f.pending.size, 0);
  rt.requestRender();
  assert.equal(f.pending.size, 0);
  rt.monitor.reset();
  assert.equal(rt.loop.getState(), 'running');
  rt.dispose();
});

test('runtime sem contexto 2D cai direto no fallback DOM', () => {
  const f = fakeEnv();
  const rt = createCanvasRuntime({ canvas: fakeCanvas(10, 10, false).canvas, env: f.env, render: noop, monitor: { minLevel: 'low' } });
  assert.equal(rt.getQuality().level, 'dom');
  rt.start();
  rt.requestRender();
  assert.equal(f.pending.size, 0);
  rt.dispose();
});

test('runtime mede desempenho mesmo em rajadas curtas de animação', () => {
  const f = fakeEnv();
  const rt = createCanvasRuntime({ canvas: fakeCanvas().canvas, env: f.env, render: noop });
  for (let burst = 0; burst < 20; burst++) {
    rt.start();
    f.run(400, 80);
    rt.pause();
  }
  assert.ok(rt.getStats().downgrades > 0);
  rt.dispose();
});
