import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUDIO_CHANNELS_STORAGE_KEY,
  LayeredFootballAudioEngine,
  soundEngine,
  type MatchAudioEvent,
} from '../audio/soundEngine';
import {
  resolveCrowdTensionLevel,
  resolveLiveMatchAudioCue,
} from './matchAudioEvents';

interface MockAudioParam {
  value: number;
  setValueAtTime: (value: number, time: number) => void;
  linearRampToValueAtTime: (value: number, time: number) => void;
  exponentialRampToValueAtTime: (value: number, time: number) => void;
  setTargetAtTime: (target: number, startTime: number, timeConstant: number) => void;
  targetHistory: Array<{ target: number; startTime: number; timeConstant: number }>;
}

function createMockParam(initial = 0): MockAudioParam {
  const param: MockAudioParam = {
    value: initial,
    targetHistory: [],
    setValueAtTime(v: number) {
      param.value = v;
    },
    linearRampToValueAtTime(v: number) {
      param.value = v;
    },
    exponentialRampToValueAtTime(v: number) {
      param.value = v;
    },
    setTargetAtTime(target: number, startTime: number, timeConstant: number) {
      param.value = target;
      param.targetHistory.push({ target, startTime, timeConstant });
    },
  };
  return param;
}

class MockAudioContext {
  state: AudioContextState = 'running';
  currentTime = 1.0;
  sampleRate = 44100;
  destination = { connect() {}, disconnect() {} };

  createdOscillators: Array<{ type: OscillatorType; frequency: MockAudioParam }> = [];
  createdFilters: Array<{ type: BiquadFilterType; frequency: MockAudioParam; Q: MockAudioParam }> = [];
  createdGains: Array<{ gain: MockAudioParam }> = [];
  createdBufferSources = 0;

  async resume(): Promise<void> {
    this.state = 'running';
  }

  async close(): Promise<void> {
    this.state = 'closed';
  }

  createDynamicsCompressor() {
    return {
      threshold: createMockParam(-10),
      knee: createMockParam(18),
      ratio: createMockParam(4),
      attack: createMockParam(0.005),
      release: createMockParam(0.15),
      connect() {},
      disconnect() {},
    };
  }

  createGain() {
    const node = {
      gain: createMockParam(1),
      connect() {},
      disconnect() {},
    };
    this.createdGains.push(node);
    return node;
  }

  createBiquadFilter() {
    const node = {
      type: 'lowpass' as BiquadFilterType,
      frequency: createMockParam(350),
      Q: createMockParam(1),
      connect() {},
      disconnect() {},
    };
    this.createdFilters.push(node);
    return node;
  }

  createOscillator() {
    const node = {
      type: 'sine' as OscillatorType,
      frequency: createMockParam(440),
      connect() {},
      disconnect() {},
      start() {},
      stop() {},
    };
    this.createdOscillators.push(node);
    return node;
  }

  createBuffer(_channels: number, length: number, sampleRate: number) {
    const data = new Float32Array(length);
    return {
      sampleRate,
      length,
      numberOfChannels: 1,
      getChannelData: () => data,
    };
  }

  createBufferSource() {
    this.createdBufferSources += 1;
    return {
      buffer: null,
      loop: false,
      playbackRate: createMockParam(1),
      connect() {},
      disconnect() {},
      start() {},
      stop() {},
    };
  }

  async decodeAudioData(buf: ArrayBuffer) {
    return this.createBuffer(1, Math.max(64, buf.byteLength), this.sampleRate);
  }
}

function withMockBrowserEnv<T>(
  opts: {
    withAudioContext?: boolean;
    fetchImpl?: typeof fetch;
    initialStorage?: Record<string, string>;
  },
  fn: (ctxInstances: MockAudioContext[], storage: Map<string, string>) => T | Promise<T>
): Promise<T> {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevFetch = globalThis.fetch;

  const ctxInstances: MockAudioContext[] = [];
  const storage = new Map<string, string>(Object.entries(opts.initialStorage ?? {}));

  const mockStorage: Storage = {
    get length() {
      return storage.size;
    },
    clear() {
      storage.clear();
    },
    getItem(key: string) {
      return storage.has(key) ? storage.get(key)! : null;
    },
    key(index: number) {
      return Array.from(storage.keys())[index] ?? null;
    },
    removeItem(key: string) {
      storage.delete(key);
    },
    setItem(key: string, value: string) {
      storage.set(key, String(value));
    },
  };

  class TrackedMockAudioContext extends MockAudioContext {
    constructor() {
      super();
      ctxInstances.push(this);
    }
  }

  (globalThis as { window?: unknown }).window = opts.withAudioContext
    ? { AudioContext: TrackedMockAudioContext, localStorage: mockStorage }
    : { localStorage: mockStorage };
  if (opts.fetchImpl) {
    globalThis.fetch = opts.fetchImpl;
  }

  const cleanup = () => {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
    globalThis.fetch = prevFetch;
  };

  return Promise.resolve()
    .then(() => fn(ctxInstances, storage))
    .finally(cleanup);
}

test('Audio channels: clamps master/crowd/sfx/ui volumes, syncs ambienceVolume alias, and persists cleanly', async () => {
  await withMockBrowserEnv({ withAudioContext: false }, (_ctxs, storage) => {
    const engine = new LayeredFootballAudioEngine();

    engine.configure({
      masterVolume: 1.4,
      crowdVolume: 0.62,
      sfxVolume: -0.3,
      uiVolume: 0.4,
    });

    const cfg = engine.getConfig();
    assert.equal(cfg.masterVolume, 1);
    assert.equal(cfg.crowdVolume, 0.62);
    assert.equal(cfg.ambienceVolume, 0.62);
    assert.equal(cfg.sfxVolume, 0);
    assert.equal(cfg.uiVolume, 0.4);

    // Legacy ambienceVolume still syncs crowdVolume for 100% backward compatibility
    engine.configure({ ambienceVolume: 0.25 });
    assert.equal(engine.getConfig().crowdVolume, 0.25);
    assert.equal(engine.getConfig().ambienceVolume, 0.25);

    // Channel helper updates and persists in localStorage
    engine.setChannelVolume('sfxVolume', 0.75);
    engine.setChannelVolume('uiVolume', Number.NaN);
    assert.equal(engine.getConfig().sfxVolume, 0.75);
    assert.equal(engine.getConfig().uiVolume, 0.4);

    const persistedRaw = storage.get(AUDIO_CHANNELS_STORAGE_KEY);
    assert.ok(persistedRaw, 'Channel volumes should be persisted to localStorage');

    const restoredEngine = new LayeredFootballAudioEngine();
    assert.equal(restoredEngine.getConfig().masterVolume, 1);
    assert.equal(restoredEngine.getConfig().crowdVolume, 0.25);
    assert.equal(restoredEngine.getConfig().sfxVolume, 0.75);
    assert.equal(restoredEngine.getConfig().uiVolume, 0.4);

    engine.dispose();
    restoredEngine.dispose();
  });
});

test('Audio mute & economyMode: strict mute blocks AudioContext; economyMode reduces gain and audio node count', async () => {
  await withMockBrowserEnv({ withAudioContext: true }, (ctxs) => {
    const engine = new LayeredFootballAudioEngine();
    engine.configure({
      enabled: false,
      masterVolume: 0.8,
      crowdVolume: 0.6,
      sfxVolume: 0.9,
      uiVolume: 0.7,
    });

    assert.equal(engine.getEffectiveChannelVolume('crowd'), 0);
    assert.equal(engine.getEffectiveChannelVolume('sfx'), 0);
    assert.equal(engine.getEffectiveChannelVolume('ui'), 0);

    engine.startAmbience(0.8);
    engine.play('goal_roar');
    engine.play('ui_click');
    engine.play('crowd_tension_surge');
    assert.equal(ctxs.length, 0, 'Muted engine must never instantiate AudioContext');

    // Unmute in normal mode vs economyMode
    engine.setMuted(false);
    const normalSfx = engine.getEffectiveChannelVolume('sfx');
    const normalCrowd = engine.getEffectiveChannelVolume('crowd');
    assert.ok(normalSfx > 0.7);

    engine.startAmbience(0.6);
    assert.equal(ctxs.length, 1);
    const normalAmbienceSources = ctxs[0].createdBufferSources;
    const normalOscs = ctxs[0].createdOscillators.length;
    engine.stopAmbience();

    // Enable economyMode
    engine.setEconomyMode(true);
    assert.ok(
      engine.getEffectiveChannelVolume('sfx') < normalSfx,
      'economyMode should attenuate effective SFX volume'
    );
    assert.ok(
      engine.getEffectiveChannelVolume('crowd') < normalCrowd,
      'economyMode should attenuate effective crowd volume'
    );

    const sourcesBeforeEcoAmbience = ctxs[0].createdBufferSources;
    const oscsBeforeEcoAmbience = ctxs[0].createdOscillators.length;
    engine.startAmbience(0.6);
    const ecoAmbienceSources = ctxs[0].createdBufferSources - sourcesBeforeEcoAmbience;
    const ecoAmbienceOscs = ctxs[0].createdOscillators.length - oscsBeforeEcoAmbience;
    assert.ok(
      ecoAmbienceSources < normalAmbienceSources,
      'economyMode ambience should allocate fewer noise layers'
    );
    assert.equal(ecoAmbienceOscs, 0, 'economyMode ambience should skip extra LFO oscillator');
    assert.ok(normalOscs >= 1, 'Normal mode ambience should include organic breathing LFO');

    // Hover UI clicks should be suppressed in economyMode
    const sourcesBeforeHover = ctxs[0].createdBufferSources;
    engine.play('ui_hover');
    assert.equal(
      ctxs[0].createdBufferSources,
      sourcesBeforeHover,
      'economyMode must skip non-essential ui_hover sounds'
    );

    engine.dispose();
  });
});

test('Living Stadium: setCrowdTension opens crowd filters/gain smoothly and zero 8-bit waveforms are used', async () => {
  await withMockBrowserEnv({ withAudioContext: true }, (ctxs) => {
    const engine = new LayeredFootballAudioEngine();
    engine.configure({
      enabled: true,
      masterVolume: 0.85,
      crowdVolume: 0.7,
      sfxVolume: 0.85,
      uiVolume: 0.6,
      economyMode: false,
    });

    engine.startAmbience(0.5);
    assert.equal(ctxs.length, 1);
    const ctx = ctxs[0];

    // Record baseline filter frequencies before tension surge
    const baselineFreqs = ctx.createdFilters.map((f) => f.frequency.value);
    assert.ok(baselineFreqs.length >= 2, 'Expected multi-band stadium ambience filters');

    engine.setCrowdTension(0.95);
    assert.equal(engine.getCrowdTension(), 0.95);

    const highTensionFreqs = ctx.createdFilters.map((f) => f.frequency.value);
    assert.ok(
      highTensionFreqs.every((freq, i) => freq > baselineFreqs[i]),
      'Increasing crowd tension must open every ambience filter frequency'
    );

    // Calm back down smoothly (longer timeConstant than rise)
    engine.setCrowdTension(0.1);
    assert.equal(engine.getCrowdTension(), 0.1);
    const bodyFilterTargets = ctx.createdFilters[0].frequency.targetHistory;
    assert.ok(bodyFilterTargets.length >= 2);
    assert.ok(
      bodyFilterTargets[1].timeConstant > bodyFilterTargets[0].timeConstant,
      'Calming down crowd tension should decay more gently than the danger rise'
    );

    // Exercise every match audio cue and verify ZERO square/sawtooth 8-bit oscillators
    const events: MatchAudioEvent[] = [
      'ui_click',
      'ui_tab',
      'kick',
      'whistle_start',
      'whistle_foul',
      'whistle_end',
      'crowd_tension_surge',
      'goal_roar',
      'card_alert',
      'foul_boo',
      'save_gasp',
    ];
    for (const ev of events) {
      engine.play(ev);
    }

    assert.ok(ctx.createdOscillators.length > 0, 'Expected synthesized oscillators for whistles/thuds');
    for (const osc of ctx.createdOscillators) {
      assert.notEqual(osc.type, 'square', 'Must never use 8-bit square wave');
      assert.notEqual(osc.type, 'sawtooth', 'Must never use 8-bit sawtooth wave');
    }

    engine.dispose();
  });
});

test('Sample loader: silently falls back to synthesis when .ogg/.mp3 files are absent or return HTML', async () => {
  let fetchCalls = 0;
  const mockFetch = (async () => {
    fetchCalls += 1;
    return {
      ok: true,
      headers: { get: () => 'text/html; charset=utf-8' },
      arrayBuffer: async () => new ArrayBuffer(128),
    };
  }) as unknown as typeof fetch;

  await withMockBrowserEnv({ withAudioContext: true, fetchImpl: mockFetch }, () => {
    const engine = new LayeredFootballAudioEngine();
    return engine.preloadSamples().then(() => {
      const statuses = engine.getSampleStatuses();
      assert.equal(statuses.goal, 'missing');
      assert.equal(statuses.crowd, 'missing');
      assert.equal(statuses.whistle, 'missing');
      assert.equal(statuses.kick, 'missing');
      assert.equal(statuses.click, 'missing');
      assert.ok(fetchCalls > 0);

      // Subsequent plays must not re-fetch already-missing samples
      const callsAfterPreload = fetchCalls;
      engine.play('goal_roar');
      engine.play('kick');
      engine.play('ui_click');
      assert.equal(fetchCalls, callsAfterPreload);

      engine.dispose();
    });
  });
});

test('Safe fallback without AudioContext (Node/headless environment)', async () => {
  // Confirm no window/AudioContext in Node test runner
  assert.equal(typeof (globalThis as { window?: unknown }).window, 'undefined');

  const engine = new LayeredFootballAudioEngine();
  engine.configure({
    enabled: true,
    masterVolume: 0.8,
    crowdVolume: 0.7,
    sfxVolume: 0.8,
    uiVolume: 0.7,
  });

  const unlocked = await engine.unlockFromUserGesture();
  assert.equal(unlocked, false);

  await engine.preloadSamples();
  assert.equal(engine.getSampleStatus('goal'), 'blocked');
  assert.equal(engine.getSampleStatus('click'), 'blocked');

  assert.doesNotThrow(() => {
    engine.startAmbience(0.7);
    engine.setCrowdTension(0.85);
    assert.equal(engine.getCrowdTension(), 0.85);
    engine.play('crowd_tension_surge');
    engine.play('goal_roar');
    engine.play('kick');
    engine.play('whistle_end');
    engine.play('ui_click');
    engine.stopAmbience();
    engine.dispose();
  });

  // Singleton export remains intact and safe too
  assert.doesNotThrow(() => {
    soundEngine.setCrowdTension(0.4);
    soundEngine.play('crowd_tension_surge');
    soundEngine.dispose();
  });
});

test('matchAudioEvents: maps dangerous plays, penalties, dangerous fouls, shots, goals and whistles purely', () => {
  // Penalty awarded -> crowd_tension_surge
  assert.equal(
    resolveLiveMatchAudioCue([
      {
        minute: 38,
        type: 'penalty',
        clubId: 'c1',
        playerName: 'Atacante',
        text: 'Pênalti marcado! Bola na marca da cal.',
      },
    ]),
    'crowd_tension_surge'
  );

  // Dangerous free kick -> crowd_tension_surge
  assert.equal(
    resolveLiveMatchAudioCue([
      {
        minute: 54,
        type: 'chance',
        clubId: 'c1',
        playerName: 'Meia',
        text: 'Falta perigosa na entrada da área!',
      },
    ]),
    'crowd_tension_surge'
  );

  // Dangerous chance / crossbar / ball in box -> crowd_tension_surge
  assert.equal(
    resolveLiveMatchAudioCue([
      {
        minute: 71,
        type: 'chance',
        clubId: 'c1',
        playerName: 'Centroavante',
        text: 'Explode na trave! Bola na área com muito perigo!',
      },
    ]),
    'crowd_tension_surge'
  );

  // Regular shot without save or extreme danger -> kick
  assert.equal(
    resolveLiveMatchAudioCue([
      {
        minute: 22,
        type: 'chance',
        clubId: 'c1',
        playerName: 'Volante',
        text: 'Chute forte de fora da área passa por cima.',
      },
    ]),
    'kick'
  );

  // Goal still outranks penalty, danger, card, and sub
  assert.equal(
    resolveLiveMatchAudioCue([
      { minute: 88, type: 'penalty', clubId: 'c1', playerName: 'A', text: 'Pênalti' },
      { minute: 88, type: 'goal', clubId: 'c1', playerName: 'A', text: 'GOL DE PÊNALTI!' },
    ]),
    'goal_roar'
  );

  // Tactical notes stay silent even if wording mentions danger/pressure
  assert.equal(
    resolveLiveMatchAudioCue([
      {
        minute: 60,
        type: 'chance',
        clubId: 'c1',
        playerName: 'Instrução: Pressão na área',
        text: 'Pressão na área pedida do banco.',
      },
    ]),
    null
  );

  // Pure crowd tension level resolver
  assert.equal(resolveCrowdTensionLevel([]), 0);
  assert.equal(
    resolveCrowdTensionLevel([
      { minute: 40, type: 'penalty', clubId: 'c1', playerName: 'A', text: 'Pênalti!' },
    ]),
    0.95
  );
  assert.equal(
    resolveCrowdTensionLevel([
      { minute: 41, type: 'goal', clubId: 'c1', playerName: 'A', text: 'GOL!' },
    ]),
    1
  );
});
