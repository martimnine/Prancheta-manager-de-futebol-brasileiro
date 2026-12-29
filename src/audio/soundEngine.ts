export type MatchAudioEvent =
  | 'ui_click'
  | 'ui_hover'
  | 'ui_tab'
  | 'menu_open'
  | 'menu_confirm'
  | 'substitution'
  | 'achievement'
  | 'notification'
  | 'kick'
  | 'ball_kick'
  | 'whistle_start'
  | 'whistle_foul'
  | 'whistle_end'
  | 'attack_swell'
  | 'crowd_tension_surge'
  | 'goal_roar'
  | 'card_alert'
  | 'foul_boo'
  | 'save_gasp'
  | 'crowd_ambience';

export type AudioSampleKey = 'goal' | 'whistle' | 'crowd' | 'kick' | 'click';

export type AudioVolumeChannel =
  | 'masterVolume'
  | 'crowdVolume'
  | 'sfxVolume'
  | 'uiVolume';

export interface AudioConfig {
  enabled: boolean;
  masterVolume: number; // 0..1
  crowdVolume: number; // 0..1
  sfxVolume: number; // 0..1
  uiVolume: number; // 0..1
  ambienceVolume: number; // 0..1 (mantido em sincronia com crowdVolume por compatibilidade)
  economyMode: boolean;
}

export const AUDIO_CHANNELS_STORAGE_KEY = 'prancheta.audio.channels.v1';

const SAMPLE_CANDIDATE_URLS: Record<AudioSampleKey, readonly string[]> = {
  goal: ['/assets/audio/goal.ogg', '/assets/audio/goal.mp3'],
  crowd: [
    '/assets/audio/crowd_loop.ogg',
    '/assets/audio/crowd_loop.mp3',
    '/assets/audio/crowd.ogg',
    '/assets/audio/crowd.mp3',
  ],
  whistle: ['/assets/audio/whistle.ogg', '/assets/audio/whistle.mp3'],
  kick: ['/assets/audio/kick.ogg', '/assets/audio/kick.mp3'],
  click: ['/assets/audio/click.ogg', '/assets/audio/click.mp3'],
};

const SAMPLE_KEYS = Object.keys(SAMPLE_CANDIDATE_URLS) as AudioSampleKey[];

const DEFAULT_AUDIO_CONFIG: AudioConfig = {
  enabled: true,
  masterVolume: 0.72,
  crowdVolume: 0.45,
  sfxVolume: 0.85,
  uiVolume: 0.65,
  ambienceVolume: 0.45,
  economyMode: false,
};

export type SampleStatus =
  | 'idle'
  | 'loading'
  | 'loaded'
  | 'missing'
  | 'blocked'
  | 'decode-error';

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function unrefTimerIfNode(timer: ReturnType<typeof setTimeout>): void {
  if (
    typeof timer === 'object' &&
    timer !== null &&
    'unref' in timer &&
    typeof (timer as { unref?: () => void }).unref === 'function'
  ) {
    (timer as { unref: () => void }).unref();
  }
}

export class LayeredFootballAudioEngine {
  private ctx: AudioContext | null = null;
  private masterBus: DynamicsCompressorNode | null = null;

  private ambienceGain: GainNode | null = null;
  private ambienceBodyFilter: BiquadFilterNode | null = null;
  private ambienceBodyGain: GainNode | null = null;
  private ambienceVocalFilter: BiquadFilterNode | null = null;
  private ambienceVocalGain: GainNode | null = null;
  private ambiencePresenceFilter: BiquadFilterNode | null = null;
  private ambiencePresenceGain: GainNode | null = null;
  private ambienceSources: AudioBufferSourceNode[] = [];
  private ambienceLfo: OscillatorNode | null = null;
  private ambienceLfoDepth: GainNode | null = null;
  private ambienceIntensity = 0.5;
  private crowdTension = 0;
  private tensionDecayTimer: ReturnType<typeof setTimeout> | null = null;
  private tensionCalmTimer: ReturnType<typeof setTimeout> | null = null;

  private pinkNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private sampleBuffers = new Map<AudioSampleKey, AudioBuffer>();
  private sampleStatus = new Map<AudioSampleKey, SampleStatus>();
  private lastPlayedAt = new Map<string, number>();

  private config: AudioConfig = { ...DEFAULT_AUDIO_CONFIG };

  constructor() {
    this.loadPersistedConfig();
  }

  configure(next: Partial<AudioConfig>): void {
    const prevEconomy = this.config.economyMode;
    const enabled = typeof next.enabled === 'boolean' ? next.enabled : this.config.enabled;
    const economyMode =
      typeof next.economyMode === 'boolean' ? next.economyMode : this.config.economyMode;

    const masterVolume =
      next.masterVolume !== undefined
        ? clampUnit(next.masterVolume, this.config.masterVolume)
        : this.config.masterVolume;
    const sfxVolume =
      next.sfxVolume !== undefined
        ? clampUnit(next.sfxVolume, this.config.sfxVolume)
        : this.config.sfxVolume;
    const uiVolume =
      next.uiVolume !== undefined
        ? clampUnit(next.uiVolume, this.config.uiVolume)
        : this.config.uiVolume;

    let crowdVolume = this.config.crowdVolume;
    let ambienceVolume = this.config.ambienceVolume;
    if (next.crowdVolume !== undefined && next.ambienceVolume === undefined) {
      crowdVolume = clampUnit(next.crowdVolume, this.config.crowdVolume);
      ambienceVolume = crowdVolume;
    } else if (next.ambienceVolume !== undefined && next.crowdVolume === undefined) {
      ambienceVolume = clampUnit(next.ambienceVolume, this.config.ambienceVolume);
      crowdVolume = ambienceVolume;
    } else if (next.crowdVolume !== undefined && next.ambienceVolume !== undefined) {
      crowdVolume = clampUnit(next.crowdVolume, this.config.crowdVolume);
      ambienceVolume = clampUnit(next.ambienceVolume, this.config.ambienceVolume);
    }

    this.config = {
      enabled,
      masterVolume,
      crowdVolume,
      sfxVolume,
      uiVolume,
      ambienceVolume,
      economyMode,
    };

    this.persistConfig();

    if (!this.config.enabled) {
      this.stopAmbience();
      return;
    }

    if (this.ambienceGain && this.ctx) {
      if (this.getEffectiveChannelVolume('crowd') <= 0.001) {
        this.stopAmbience();
      } else if (prevEconomy !== economyMode && this.ambienceSources.length > 0) {
        const currentIntensity = this.ambienceIntensity;
        const currentTension = this.crowdTension;
        this.stopAmbience();
        this.crowdTension = currentTension;
        this.startAmbience(currentIntensity);
      } else {
        this.applyAmbienceDynamics(0.18);
      }
    }
  }

  setChannelVolume(channel: AudioVolumeChannel, value: number): void {
    const clamped = clampUnit(value, this.config[channel]);
    this.configure({ [channel]: clamped } as Partial<AudioConfig>);
  }

  setMuted(muted: boolean): void {
    this.configure({ enabled: !muted });
  }

  setEconomyMode(economyMode: boolean): void {
    this.configure({ economyMode });
  }

  resetConfig(): void {
    this.configure({ ...DEFAULT_AUDIO_CONFIG });
  }

  getConfig(): AudioConfig {
    return { ...this.config };
  }

  getEffectiveChannelVolume(channel: 'crowd' | 'sfx' | 'ui'): number {
    if (!this.config.enabled) return 0;
    const baseChannel =
      channel === 'crowd'
        ? this.config.crowdVolume
        : channel === 'sfx'
          ? this.config.sfxVolume
          : this.config.uiVolume;
    const economyScale = this.config.economyMode ? 0.6 : 1;
    return clampUnit(this.config.masterVolume * baseChannel * economyScale, 0);
  }

  private getStorage(): Storage | null {
    if (typeof window === 'undefined') return null;
    try {
      const win = window as unknown as { localStorage?: Storage };
      if (
        win.localStorage &&
        typeof win.localStorage.getItem === 'function' &&
        typeof win.localStorage.setItem === 'function'
      ) {
        return win.localStorage;
      }
      return null;
    } catch {
      return null;
    }
  }

  persistConfig(): boolean {
    const storage = this.getStorage();
    if (!storage) return false;
    try {
      const payload = {
        enabled: this.config.enabled,
        masterVolume: this.config.masterVolume,
        crowdVolume: this.config.crowdVolume,
        sfxVolume: this.config.sfxVolume,
        uiVolume: this.config.uiVolume,
        economyMode: this.config.economyMode,
      };
      storage.setItem(AUDIO_CHANNELS_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  loadPersistedConfig(): boolean {
    const storage = this.getStorage();
    if (!storage) return false;
    try {
      const raw = storage.getItem(AUDIO_CHANNELS_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Partial<AudioConfig> | null;
      if (!parsed || typeof parsed !== 'object') return false;

      const crowdVolume = clampUnit(
        parsed.crowdVolume ?? parsed.ambienceVolume,
        this.config.crowdVolume
      );
      this.config = {
        enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : this.config.enabled,
        masterVolume: clampUnit(parsed.masterVolume, this.config.masterVolume),
        crowdVolume,
        sfxVolume: clampUnit(parsed.sfxVolume, this.config.sfxVolume),
        uiVolume: clampUnit(parsed.uiVolume, this.config.uiVolume),
        ambienceVolume: crowdVolume,
        economyMode:
          typeof parsed.economyMode === 'boolean'
            ? parsed.economyMode
            : this.config.economyMode,
      };
      return true;
    } catch {
      return false;
    }
  }

  getCrowdTension(): number {
    return this.crowdTension;
  }

  /**
   * Modula dinamicamente a camada de Estádio Vivo (0 = murmúrio estável, 1 = clímax de perigo/bola na área).
   * Abre os filtros vocais e reforça o grave da arquibancada de forma orgânica.
   */
  setCrowdTension(level: number): void {
    const clamped = clampUnit(level, 0);
    const previous = this.crowdTension;
    this.crowdTension = clamped;

    if (!this.config.enabled || !this.ctx || !this.ambienceGain) {
      return;
    }

    const timeConstant = clamped > previous ? 0.16 : 0.72;
    this.applyAmbienceDynamics(timeConstant);
  }

  getSampleStatus(key: AudioSampleKey): SampleStatus {
    return this.sampleStatus.get(key) ?? 'idle';
  }

  getSampleStatuses(): Record<AudioSampleKey, SampleStatus> {
    return SAMPLE_KEYS.reduce(
      (statuses, key) => {
        statuses[key] = this.getSampleStatus(key);
        return statuses;
      },
      {} as Record<AudioSampleKey, SampleStatus>
    );
  }

  /** Deve ser chamado por um gesto do usuário em plataformas que bloqueiam autoplay. */
  async unlockFromUserGesture(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') await ctx.resume();
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  hasSample(key: AudioSampleKey): boolean {
    return this.sampleBuffers.has(key);
  }

  async preloadSamples(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) {
      SAMPLE_KEYS.forEach((key) => {
        if (this.sampleStatus.get(key) === undefined) {
          this.sampleStatus.set(key, 'blocked');
        }
      });
      return;
    }
    await Promise.all(SAMPLE_KEYS.map((key) => this.loadSampleSilently(key, ctx)));
  }

  private ensureContext(): AudioContext | null {
    if (!this.config.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private getOutputBus(ctx: AudioContext): AudioNode {
    if (!this.masterBus) {
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.005;
        comp.release.value = 0.15;
        comp.connect(ctx.destination);
        this.masterBus = comp;
      } catch {
        return ctx.destination;
      }
    }
    return this.masterBus;
  }

  private canBrowserPlayOgg(): boolean {
    if (typeof Audio === 'undefined') return true;
    try {
      const probe = new Audio();
      const support = probe.canPlayType('audio/ogg; codecs="vorbis"');
      return support === 'probably' || support === 'maybe';
    } catch {
      return true;
    }
  }

  /**
   * Carregador silencioso e opcional para amostras reais (.ogg / .mp3) em /public/assets/audio/.
   * Nunca lança exceções, nunca loga avisos e cai suavemente na síntese avançada se ausente.
   */
  private async loadSampleSilently(key: AudioSampleKey, ctx: AudioContext): Promise<void> {
    const status = this.sampleStatus.get(key) ?? 'idle';
    if (status !== 'idle') return;
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      this.sampleStatus.set(key, 'missing');
      return;
    }

    this.sampleStatus.set(key, 'loading');
    const allowOgg = this.canBrowserPlayOgg();
    const candidates = SAMPLE_CANDIDATE_URLS[key].filter(
      (url) => allowOgg || !url.endsWith('.ogg')
    );

    let sawDecodeError = false;

    for (const url of candidates) {
      try {
        const response = await fetch(url, { cache: 'force-cache' });
        const contentType = response.headers?.get?.('content-type') ?? '';
        if (!response.ok || contentType.includes('text/html')) {
          continue;
        }
        const arrayBuffer = await response.arrayBuffer();
        if (!arrayBuffer || arrayBuffer.byteLength < 64) {
          continue;
        }
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        this.sampleBuffers.set(key, decoded);
        this.sampleStatus.set(key, 'loaded');
        return;
      } catch (error) {
        if (error instanceof DOMException) {
          sawDecodeError = true;
        }
      }
    }

    this.sampleStatus.set(key, sawDecodeError ? 'decode-error' : 'missing');
  }

  private tryPlaySample(
    ctx: AudioContext,
    key: AudioSampleKey,
    volume: number,
    playbackRate = 1
  ): boolean {
    const buffer = this.sampleBuffers.get(key);
    if (!buffer) {
      void this.loadSampleSilently(key, ctx);
      return false;
    }
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = playbackRate;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0001, volume), now);

      src.connect(gain);
      gain.connect(this.getOutputBus(ctx));
      src.start(now);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Paul Kellet's 7-stage Pink Noise (-3 dB/oct) for natural crowd formants & breath.
   */
  private getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuffer && this.pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkNoiseBuffer;
    }
    const durationSec = 4.0;
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      data[i] = Math.max(-1, Math.min(1, pink * 0.11));
    }

    const fadeSamples = Math.min(2048, Math.floor(length * 0.05));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[length - fadeSamples + i] =
        data[length - fadeSamples + i] * (1 - t) + data[i] * t;
    }

    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  /**
   * Brown/Red Noise (-6 dB/oct) for deep stadium rumble and leather ball thud.
   */
  private getBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.brownNoiseBuffer && this.brownNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.brownNoiseBuffer;
    }
    const durationSec = 4.0;
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
    }

    const fadeSamples = Math.min(2048, Math.floor(length * 0.05));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[length - fadeSamples + i] =
        data[length - fadeSamples + i] * (1 - t) + data[i] * t;
    }

    this.brownNoiseBuffer = buffer;
    return buffer;
  }

  /**
   * Short white noise buffer for tactile UI transients, claps, and air turbulence.
   */
  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.whiteNoiseBuffer && this.whiteNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.whiteNoiseBuffer;
    }
    const durationSec = 1.0;
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = buffer;
    return buffer;
  }

  private clearTensionTimers(): void {
    if (this.tensionDecayTimer !== null) {
      clearTimeout(this.tensionDecayTimer);
      this.tensionDecayTimer = null;
    }
    if (this.tensionCalmTimer !== null) {
      clearTimeout(this.tensionCalmTimer);
      this.tensionCalmTimer = null;
    }
  }

  private scheduleTensionCalmDown(holdMs = 950): void {
    this.clearTensionTimers();
    this.tensionDecayTimer = setTimeout(() => {
      this.tensionDecayTimer = null;
      if (!this.config.enabled) return;
      this.setCrowdTension(0.14);
      this.tensionCalmTimer = setTimeout(() => {
        this.tensionCalmTimer = null;
        if (!this.config.enabled) return;
        this.setCrowdTension(0);
      }, 700);
      unrefTimerIfNode(this.tensionCalmTimer);
    }, holdMs);
    unrefTimerIfNode(this.tensionDecayTimer);
  }

  private applyAmbienceDynamics(timeConstant: number): void {
    if (!this.ctx || !this.ambienceGain) return;

    const now = this.ctx.currentTime;
    const crowdEff = this.getEffectiveChannelVolume('crowd');
    const tension = this.config.economyMode
      ? this.crowdTension * 0.5
      : this.crowdTension;

    const baseGain = crowdEff * (0.10 + this.ambienceIntensity * 0.11);
    const targetGain = Math.max(0.0001, baseGain * (1 + tension * 0.85));

    try {
      this.ambienceGain.gain.setTargetAtTime(targetGain, now, timeConstant);

      if (this.ambienceBodyFilter) {
        const freq =
          this.ambienceBodyFilter.type === 'lowpass'
            ? 1450 + tension * 3750
            : 240 + this.ambienceIntensity * 90 + tension * 185;
        this.ambienceBodyFilter.frequency.setTargetAtTime(freq, now, timeConstant);
      }

      if (this.ambienceBodyGain) {
        this.ambienceBodyGain.gain.setTargetAtTime(
          0.72 + tension * 0.44,
          now,
          timeConstant
        );
      }

      if (this.ambienceVocalFilter) {
        this.ambienceVocalFilter.frequency.setTargetAtTime(
          680 + this.ambienceIntensity * 220 + tension * 640,
          now,
          timeConstant
        );
      }

      if (this.ambienceVocalGain) {
        this.ambienceVocalGain.gain.setTargetAtTime(
          0.48 + tension * 0.52,
          now,
          timeConstant
        );
      }

      if (this.ambiencePresenceFilter) {
        this.ambiencePresenceFilter.frequency.setTargetAtTime(
          1700 + tension * 860,
          now,
          timeConstant
        );
      }

      if (this.ambiencePresenceGain) {
        this.ambiencePresenceGain.gain.setTargetAtTime(
          0.08 + tension * 0.34,
          now,
          timeConstant
        );
      }

      if (this.ambienceLfoDepth) {
        this.ambienceLfoDepth.gain.setTargetAtTime(
          targetGain * (0.13 + tension * 0.08),
          now,
          timeConstant
        );
      }
    } catch {
      // Ignora parâmetros restritos em implementações parciais de WebAudio
    }
  }

  startAmbience(intensity = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || this.ambienceSources.length > 0) return;

    const crowdEff = this.getEffectiveChannelVolume('crowd');
    if (crowdEff <= 0.001) return;

    const clampedIntensity = clampUnit(intensity, 0.5);
    this.ambienceIntensity = clampedIntensity;
    const out = this.getOutputBus(ctx);

    try {
      const masterAmbience = ctx.createGain();
      const tension = this.config.economyMode
        ? this.crowdTension * 0.5
        : this.crowdTension;
      const targetGain = Math.max(
        0.0001,
        crowdEff * (0.10 + clampedIntensity * 0.11) * (1 + tension * 0.85)
      );
      masterAmbience.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterAmbience.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 0.55);
      masterAmbience.connect(out);

      const crowdSample = this.sampleBuffers.get('crowd');
      if (crowdSample) {
        const src = ctx.createBufferSource();
        src.buffer = crowdSample;
        src.loop = true;

        const dynamicTone = ctx.createBiquadFilter();
        dynamicTone.type = 'lowpass';
        dynamicTone.frequency.value = 1450 + tension * 3750;
        dynamicTone.Q.value = 0.7;

        src.connect(dynamicTone);
        dynamicTone.connect(masterAmbience);
        src.start();

        this.ambienceSources = [src];
        this.ambienceBodyFilter = dynamicTone;
        this.ambienceGain = masterAmbience;
        return;
      }

      // Verifica silenciosamente crowd_loop.ogg / crowd_loop.mp3 / crowd.mp3 para sessões futuras
      void this.loadSampleSilently('crowd', ctx);

      // Camada 1: Corpo grave da arquibancada (brown noise, ressonância de estádio)
      const bodySrc = ctx.createBufferSource();
      bodySrc.buffer = this.getBrownNoiseBuffer(ctx);
      bodySrc.loop = true;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.value = 240 + clampedIntensity * 90 + tension * 185;
      bodyFilter.Q.value = 0.68;

      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.72 + tension * 0.44;

      bodySrc.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(masterAmbience);

      // Camada 2: Murmúrio vocal da torcida (pink noise, banda vocal que abre na tensão)
      const vocalSrc = ctx.createBufferSource();
      vocalSrc.buffer = this.getPinkNoiseBuffer(ctx);
      vocalSrc.loop = true;

      const vocalFilter = ctx.createBiquadFilter();
      vocalFilter.type = 'bandpass';
      vocalFilter.frequency.value = 680 + clampedIntensity * 220 + tension * 640;
      vocalFilter.Q.value = 0.95;

      const vocalGain = ctx.createGain();
      vocalGain.gain.value = 0.48 + tension * 0.52;

      vocalSrc.connect(vocalFilter);
      vocalFilter.connect(vocalGain);
      vocalGain.connect(masterAmbience);

      const sources: AudioBufferSourceNode[] = [bodySrc, vocalSrc];
      bodySrc.start();
      vocalSrc.start(ctx.currentTime, 0.7);

      // Em modo normal (fora de economyMode), adiciona camada de presença + respiração orgânica
      if (!this.config.economyMode) {
        const presenceSrc = ctx.createBufferSource();
        presenceSrc.buffer = this.getPinkNoiseBuffer(ctx);
        presenceSrc.loop = true;

        const presenceFilter = ctx.createBiquadFilter();
        presenceFilter.type = 'bandpass';
        presenceFilter.frequency.value = 1700 + tension * 860;
        presenceFilter.Q.value = 1.3;

        const presenceGain = ctx.createGain();
        presenceGain.gain.value = 0.08 + tension * 0.34;

        presenceSrc.connect(presenceFilter);
        presenceFilter.connect(presenceGain);
        presenceGain.connect(masterAmbience);
        presenceSrc.start(ctx.currentTime, 1.45);
        sources.push(presenceSrc);

        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 0.14;
        lfoDepth.gain.value = targetGain * (0.13 + tension * 0.08);
        lfo.connect(lfoDepth);
        lfoDepth.connect(masterAmbience.gain);
        lfo.start();

        this.ambiencePresenceFilter = presenceFilter;
        this.ambiencePresenceGain = presenceGain;
        this.ambienceLfo = lfo;
        this.ambienceLfoDepth = lfoDepth;
      }

      this.ambienceSources = sources;
      this.ambienceBodyFilter = bodyFilter;
      this.ambienceBodyGain = bodyGain;
      this.ambienceVocalFilter = vocalFilter;
      this.ambienceVocalGain = vocalGain;
      this.ambienceGain = masterAmbience;
    } catch {
      // Fallback gracioso em contextos restritos
    }
  }

  stopAmbience(): void {
    this.clearTensionTimers();
    for (const src of this.ambienceSources) {
      try {
        src.stop();
      } catch {
        // Ignora fonte já encerrada
      }
    }
    try {
      this.ambienceLfo?.stop();
    } catch {
      // Ignora oscilador já encerrado
    }
    this.ambienceSources = [];
    this.ambienceLfo = null;
    this.ambienceLfoDepth = null;
    this.ambienceGain = null;
    this.ambienceBodyFilter = null;
    this.ambienceBodyGain = null;
    this.ambienceVocalFilter = null;
    this.ambienceVocalGain = null;
    this.ambiencePresenceFilter = null;
    this.ambiencePresenceGain = null;
  }

  dispose(): void {
    this.stopAmbience();
    this.crowdTension = 0;
    try {
      this.masterBus?.disconnect();
    } catch {
      // O descarte deve continuar mesmo quando o navegador já desconectou o nó.
    }
    this.masterBus = null;
    this.sampleBuffers.clear();
    this.lastPlayedAt.clear();
    for (const key of SAMPLE_KEYS) {
      this.sampleStatus.set(key, 'idle');
    }
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) void ctx.close().catch(() => undefined);
  }

  /**
   * Clique tátil ultra-suave (16-24ms): micro-transiente filtrado + sub-batida abafada (zero 8-bit).
   */
  private synthUiTactile(
    ctx: AudioContext,
    now: number,
    vol: number,
    variant: 'click' | 'hover' | 'tab'
  ): void {
    const out = this.getOutputBus(ctx);
    const dur = variant === 'hover' ? 0.016 : variant === 'tab' ? 0.023 : 0.02;
    const centerFreq = variant === 'hover' ? 2250 : variant === 'tab' ? 1420 : 1820;
    const gainScale = variant === 'hover' ? 0.028 : variant === 'tab' ? 0.052 : 0.06;

    // Camada 1: Micro-transiente orgânico em ruído filtrado
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getWhiteNoiseBuffer(ctx);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(centerFreq, now);
    bp.Q.value = 2.5;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(vol * gainScale, now + 0.002);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noiseSrc.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(out);
    noiseSrc.start(now, Math.random() * 0.4);
    noiseSrc.stop(now + dur + 0.005);

    // Camada 2: Corpo grave senoidal abafado (sem beep metálico)
    const subOsc = ctx.createOscillator();
    const subFilter = ctx.createBiquadFilter();
    const subGain = ctx.createGain();

    subOsc.type = 'sine';
    const startHz = variant === 'tab' ? 150 : 180;
    subOsc.frequency.setValueAtTime(startHz, now);
    subOsc.frequency.exponentialRampToValueAtTime(84, now + dur);

    subFilter.type = 'lowpass';
    subFilter.frequency.value = 300;

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(vol * gainScale * 0.85, now + 0.0025);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(out);
    subOsc.start(now);
    subOsc.stop(now + dur + 0.006);
  }

  /** Tons suaves de feedback em seno filtrado; sem bipes estridentes. */
  private synthFeedbackTone(
    ctx: AudioContext,
    now: number,
    vol: number,
    kind: 'achievement' | 'notification'
  ): void {
    const notes = kind === 'achievement' ? [523.25, 659.25, 783.99] : [587.33, 739.99];
    const out = this.getOutputBus(ctx);
    notes.forEach((frequency, index) => {
      const start = now + index * (kind === 'achievement' ? 0.075 : 0.045);
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol * 0.07, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  /**
   * Chute seco realista de bola de couro: impacto sub-grave + estalo de couro + queda de pressão da câmara.
   */
  private synthBallKick(ctx: AudioContext, now: number, vol: number): void {
    const out = this.getOutputBus(ctx);

    // Camada 1: Impacto grave seco (brown noise lowpass 180Hz)
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getBrownNoiseBuffer(ctx);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(180, now);
    lp.Q.value = 1.15;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(vol * 0.36, now + 0.0035);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.078);

    noiseSrc.connect(lp);
    lp.connect(noiseGain);
    noiseGain.connect(out);
    noiseSrc.start(now, Math.random() * 1.5);
    noiseSrc.stop(now + 0.09);

    // Camada 2: Estalo seco do contato da chuteira no couro (28ms)
    const slapSrc = ctx.createBufferSource();
    slapSrc.buffer = this.getPinkNoiseBuffer(ctx);
    const slapBp = ctx.createBiquadFilter();
    slapBp.type = 'bandpass';
    slapBp.frequency.value = 480;
    slapBp.Q.value = 1.5;
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.0001, now);
    slapGain.gain.linearRampToValueAtTime(vol * 0.14, now + 0.002);
    slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    slapSrc.connect(slapBp);
    slapBp.connect(slapGain);
    slapGain.connect(out);
    slapSrc.start(now, Math.random() * 1.5);
    slapSrc.stop(now + 0.036);

    // Camada 3: Ressonância da câmara de ar (148Hz -> 46Hz em 65ms)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(148, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(46, now + 0.065);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(vol * 0.40, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.082);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(out);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.092);
  }

  /**
   * Apito de árbitro realista (Fox 40 / esfera):
   * Câmara dupla (2780Hz + 2860Hz) modulada em AM/FM pela esfera (~32Hz) + sopro de ar.
   */
  private synthWhistleBlast(
    ctx: AudioContext,
    startTime: number,
    durationSec: number,
    vol: number,
    trillRateHz = 32
  ): void {
    const out = this.getOutputBus(ctx);
    const endTime = startTime + durationSec;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sine';
    oscB.type = 'sine';

    oscA.frequency.setValueAtTime(2715, startTime);
    oscA.frequency.linearRampToValueAtTime(2780, startTime + 0.02);
    oscA.frequency.setValueAtTime(2780, Math.max(startTime + 0.024, endTime - 0.035));
    oscA.frequency.linearRampToValueAtTime(2695, endTime);

    oscB.frequency.setValueAtTime(2795, startTime);
    oscB.frequency.linearRampToValueAtTime(2860, startTime + 0.02);
    oscB.frequency.setValueAtTime(2860, Math.max(startTime + 0.024, endTime - 0.035));
    oscB.frequency.linearRampToValueAtTime(2775, endTime);

    // Modulação de esfera (AM + FM)
    const trillLfo = ctx.createOscillator();
    trillLfo.type = 'sine';
    trillLfo.frequency.setValueAtTime(trillRateHz, startTime);

    const fmDepth = ctx.createGain();
    fmDepth.gain.value = 26;
    trillLfo.connect(fmDepth);
    fmDepth.connect(oscA.frequency);
    fmDepth.connect(oscB.frequency);

    const amNode = ctx.createGain();
    amNode.gain.setValueAtTime(0.66, startTime);
    const amDepth = ctx.createGain();
    amDepth.gain.value = 0.32;
    trillLfo.connect(amDepth);
    amDepth.connect(amNode.gain);

    const whistleFilter = ctx.createBiquadFilter();
    whistleFilter.type = 'bandpass';
    whistleFilter.frequency.value = 2820;
    whistleFilter.Q.value = 1.6;

    const envGain = ctx.createGain();
    const peak = vol * 0.15;
    envGain.gain.setValueAtTime(0.0001, startTime);
    envGain.gain.linearRampToValueAtTime(peak, startTime + 0.016);
    envGain.gain.setValueAtTime(peak * 0.92, Math.max(startTime + 0.02, endTime - 0.038));
    envGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    const oscAGain = ctx.createGain();
    oscAGain.gain.value = 0.56;
    const oscBGain = ctx.createGain();
    oscBGain.gain.value = 0.44;

    oscA.connect(oscAGain);
    oscB.connect(oscBGain);
    oscAGain.connect(amNode);
    oscBGain.connect(amNode);
    amNode.connect(whistleFilter);
    whistleFilter.connect(envGain);
    envGain.connect(out);

    // Sopro de ar do apito
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.getPinkNoiseBuffer(ctx);
    const airBp = ctx.createBiquadFilter();
    airBp.type = 'bandpass';
    airBp.frequency.value = 3150;
    airBp.Q.value = 3.2;

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, startTime);
    airGain.gain.linearRampToValueAtTime(vol * 0.045, startTime + 0.014);
    airGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    airSrc.connect(airBp);
    airBp.connect(airGain);
    airGain.connect(out);

    oscA.start(startTime);
    oscB.start(startTime);
    trillLfo.start(startTime);
    airSrc.start(startTime, Math.random() * 1.5);

    const stopAt = endTime + 0.02;
    oscA.stop(stopAt);
    oscB.stop(stopAt);
    trillLfo.stop(stopAt);
    airSrc.stop(stopAt);
  }

  /**
   * Explosão de Gol em múltiplas camadas:
   * 1. Onda de sub-grave de arquibancada
   * 2. Coro vocal de torcida em múltiplas bandas formantes
   * 3. Palmas e vibração metálica de arquibancada (modo completo)
   * 4. Apito longo pós-gol de confirmação do árbitro
   */
  private synthGoalRoar(
    ctx: AudioContext,
    now: number,
    crowdVol: number,
    sfxVol: number
  ): void {
    const out = this.getOutputBus(ctx);
    const dur = this.config.economyMode ? 2.1 : 3.1;

    if (crowdVol > 0.001) {
      const masterRoar = ctx.createGain();
      masterRoar.gain.setValueAtTime(0.0001, now);
      masterRoar.gain.linearRampToValueAtTime(crowdVol * 0.46, now + 0.22);
      masterRoar.gain.linearRampToValueAtTime(crowdVol * 0.38, now + 0.72);
      masterRoar.gain.linearRampToValueAtTime(crowdVol * 0.42, now + 1.15);
      masterRoar.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      masterRoar.connect(out);

      // Camada 1: Onda de sub-grave (choque acústico da multidão pulando)
      const subWaveOsc = ctx.createOscillator();
      const subWaveGain = ctx.createGain();
      subWaveOsc.type = 'sine';
      subWaveOsc.frequency.setValueAtTime(50, now);
      subWaveOsc.frequency.exponentialRampToValueAtTime(84, now + 0.18);
      subWaveOsc.frequency.exponentialRampToValueAtTime(44, now + 0.92);
      subWaveGain.gain.setValueAtTime(0.0001, now);
      subWaveGain.gain.linearRampToValueAtTime(crowdVol * 0.24, now + 0.12);
      subWaveGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.05);
      subWaveOsc.connect(subWaveGain);
      subWaveGain.connect(out);
      subWaveOsc.start(now);
      subWaveOsc.stop(now + 1.08);

      const rumbleSrc = ctx.createBufferSource();
      rumbleSrc.buffer = this.getBrownNoiseBuffer(ctx);
      rumbleSrc.loop = true;
      const rumbleLp = ctx.createBiquadFilter();
      rumbleLp.type = 'lowpass';
      rumbleLp.frequency.value = 150;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.72;
      rumbleSrc.connect(rumbleLp);
      rumbleLp.connect(rumbleGain);
      rumbleGain.connect(masterRoar);
      rumbleSrc.start(now, 0.25);
      rumbleSrc.stop(now + dur + 0.05);

      // Camada 2: Coro de torcida em bandas formantes vocais
      const formants: Array<{
        startHz: number;
        peakHz: number;
        endHz: number;
        q: number;
        gain: number;
        useBrown?: boolean;
      }> = this.config.economyMode
        ? [{ startHz: 460, peakHz: 680, endHz: 490, q: 1.2, gain: 0.95 }]
        : [
            { startHz: 290, peakHz: 355, endHz: 295, q: 1.5, gain: 0.96, useBrown: true },
            { startHz: 820, peakHz: 1020, endHz: 840, q: 2.0, gain: 0.88 },
            { startHz: 2000, peakHz: 2480, endHz: 1880, q: 2.5, gain: 0.50 },
          ];

      formants.forEach((f, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = f.useBrown
          ? this.getBrownNoiseBuffer(ctx)
          : this.getPinkNoiseBuffer(ctx);
        src.loop = true;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = f.q;
        bp.frequency.setValueAtTime(f.startHz, now);
        bp.frequency.exponentialRampToValueAtTime(f.peakHz, now + 0.45);
        bp.frequency.exponentialRampToValueAtTime(f.endHz, now + dur);

        const bandGain = ctx.createGain();
        bandGain.gain.value = f.gain;

        src.connect(bp);
        bp.connect(bandGain);
        bandGain.connect(masterRoar);
        src.start(now, idx * 0.65);
        src.stop(now + dur + 0.05);
      });

      // Camada 3: Palmas coletivas + vibração metálica de arquibancada (fora do economyMode)
      if (!this.config.economyMode) {
        const clapBurstOffsets = [0.22, 0.36, 0.52, 0.70, 0.91, 1.14, 1.38, 1.66, 1.95];
        clapBurstOffsets.forEach((offset, idx) => {
          const t = now + offset;
          const clapSrc = ctx.createBufferSource();
          clapSrc.buffer = this.getWhiteNoiseBuffer(ctx);

          const clapBp = ctx.createBiquadFilter();
          clapBp.type = 'bandpass';
          clapBp.frequency.value = 1450 + (idx % 3) * 340;
          clapBp.Q.value = 2.1;

          const clapGain = ctx.createGain();
          const burstPeak = crowdVol * (0.095 - idx * 0.006);
          clapGain.gain.setValueAtTime(0.0001, t);
          clapGain.gain.linearRampToValueAtTime(Math.max(0.001, burstPeak), t + 0.012);
          clapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

          clapSrc.connect(clapBp);
          clapBp.connect(clapGain);
          clapGain.connect(out);
          clapSrc.start(t, (idx * 0.11) % 0.7);
          clapSrc.stop(t + 0.16);
        });

        // Vibração metálica sutil das grades/arquibancada sob impacto da torcida
        const metalSrc = ctx.createBufferSource();
        metalSrc.buffer = this.getPinkNoiseBuffer(ctx);
        metalSrc.loop = true;

        const metalBp = ctx.createBiquadFilter();
        metalBp.type = 'bandpass';
        metalBp.frequency.value = 420;
        metalBp.Q.value = 5.5;

        const metalAm = ctx.createGain();
        metalAm.gain.setValueAtTime(0.55, now);

        const rattleLfo = ctx.createOscillator();
        rattleLfo.type = 'sine';
        rattleLfo.frequency.value = 15.5;
        const rattleDepth = ctx.createGain();
        rattleDepth.gain.value = 0.4;
        rattleLfo.connect(rattleDepth);
        rattleDepth.connect(metalAm.gain);

        const metalEnv = ctx.createGain();
        metalEnv.gain.setValueAtTime(0.0001, now + 0.08);
        metalEnv.gain.linearRampToValueAtTime(crowdVol * 0.07, now + 0.35);
        metalEnv.gain.exponentialRampToValueAtTime(0.0005, now + 2.2);

        metalSrc.connect(metalBp);
        metalBp.connect(metalAm);
        metalAm.connect(metalEnv);
        metalEnv.connect(out);

        metalSrc.start(now + 0.08, 0.5);
        rattleLfo.start(now + 0.08);
        metalSrc.stop(now + 2.25);
        rattleLfo.stop(now + 2.25);
      }
    }

    // Camada 4: Apito longo pós-gol confirmando o tento
    if (sfxVol > 0.001) {
      this.synthWhistleBlast(ctx, now + 0.54, 0.44, sfxVol * 0.92, 33);
    }
  }

  /**
   * Onda crescente de expectativa da arquibancada ("UHHHHH!") em lances de perigo / bola na área.
   */
  private synthCrowdTensionSurge(ctx: AudioContext, now: number, crowdVol: number): void {
    const out = this.getOutputBus(ctx);
    const dur = this.config.economyMode ? 0.95 : 1.3;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(crowdVol * 0.30, now + 0.42);
    env.gain.linearRampToValueAtTime(crowdVol * 0.26, now + 0.68);
    env.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    env.connect(out);

    const bands = this.config.economyMode
      ? [{ from: 320, peak: 580, end: 380, q: 1.5, gain: 0.9, brown: false }]
      : [
          { from: 150, peak: 250, end: 170, q: 1.2, gain: 0.85, brown: true },
          { from: 340, peak: 640, end: 400, q: 1.8, gain: 0.92, brown: false },
          { from: 860, peak: 1480, end: 900, q: 2.2, gain: 0.62, brown: false },
        ];

    bands.forEach((b, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = b.brown
        ? this.getBrownNoiseBuffer(ctx)
        : this.getPinkNoiseBuffer(ctx);
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = b.q;
      bp.frequency.setValueAtTime(b.from, now);
      bp.frequency.exponentialRampToValueAtTime(b.peak, now + 0.48);
      bp.frequency.exponentialRampToValueAtTime(b.end, now + dur);

      const g = ctx.createGain();
      g.gain.value = b.gain;

      src.connect(bp);
      bp.connect(g);
      g.connect(env);
      src.start(now, idx * 0.8);
      src.stop(now + dur + 0.05);
    });
  }

  /**
   * Vaia/murmúrio filtrado + apito duplo curto de árbitro para faltas, cartões e pênaltis.
   */
  private synthCardOrFoul(
    ctx: AudioContext,
    now: number,
    sfxVol: number,
    crowdVol: number,
    includeDoubleWhistle: boolean
  ): void {
    const out = this.getOutputBus(ctx);

    if (includeDoubleWhistle && sfxVol > 0.001) {
      // Duplo apito curto firme de falta/cartão
      this.synthWhistleBlast(ctx, now, 0.11, sfxVol * 0.88, 32);
      this.synthWhistleBlast(ctx, now + 0.16, 0.13, sfxVol * 0.92, 33);
    }

    if (crowdVol <= 0.001) return;

    const booStart = includeDoubleWhistle ? now + 0.12 : now;
    const dur = 0.85;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, booStart);
    env.gain.linearRampToValueAtTime(crowdVol * 0.26, booStart + 0.18);
    env.gain.exponentialRampToValueAtTime(0.0005, booStart + dur);
    env.connect(out);

    const booBands = [
      { from: 310, to: 245, q: 2.0, gain: 0.9, brown: true },
      { from: 740, to: 520, q: 2.5, gain: 0.72, brown: false },
    ];

    booBands.forEach((b, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = b.brown
        ? this.getBrownNoiseBuffer(ctx)
        : this.getPinkNoiseBuffer(ctx);
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = b.q;
      bp.frequency.setValueAtTime(b.from, booStart);
      bp.frequency.exponentialRampToValueAtTime(b.to, booStart + dur * 0.85);

      const g = ctx.createGain();
      g.gain.value = b.gain;

      src.connect(bp);
      bp.connect(g);
      g.connect(env);
      src.start(booStart, idx * 0.7);
      src.stop(booStart + dur + 0.04);
    });
  }

  /**
   * Defesa do goleiro: impacto abafado na luva + suspiro coletivo da arquibancada.
   */
  private synthSaveGasp(
    ctx: AudioContext,
    now: number,
    sfxVol: number,
    crowdVol: number
  ): void {
    if (sfxVol > 0.001) {
      this.synthBallKick(ctx, now, sfxVol * 0.55);
    }

    if (crowdVol <= 0.001) return;

    const out = this.getOutputBus(ctx);
    const dur = 0.68;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now + 0.03);
    env.gain.linearRampToValueAtTime(crowdVol * 0.25, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    env.connect(out);

    const src = ctx.createBufferSource();
    src.buffer = this.getPinkNoiseBuffer(ctx);
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.9;
    bp.frequency.setValueAtTime(980, now + 0.03);
    bp.frequency.exponentialRampToValueAtTime(460, now + dur);

    src.connect(bp);
    bp.connect(env);
    src.start(now + 0.03, 0.4);
    src.stop(now + dur + 0.04);
  }

  private shouldDeduplicate(group: string, windowMs: number): boolean {
    const nowMs = Date.now();
    const prev = this.lastPlayedAt.get(group) ?? 0;
    if (nowMs - prev < windowMs) {
      return true;
    }
    this.lastPlayedAt.set(group, nowMs);
    return false;
  }

  play(event: MatchAudioEvent): void {
    if (!this.config.enabled) return;

    if (event === 'crowd_ambience') {
      this.startAmbience(0.6);
      return;
    }

    // Em modo econômico, ignora micro-eventos de hover para economizar bateria/CPU
    if (this.config.economyMode && event === 'ui_hover') {
      return;
    }

    const uiVol = this.getEffectiveChannelVolume('ui');
    const sfxVol = this.getEffectiveChannelVolume('sfx');
    const crowdVol = this.getEffectiveChannelVolume('crowd');

    // Atualiza tensão de torcida mesmo se AudioContext não estiver disponível (estado consistente)
    if (event === 'crowd_tension_surge' || event === 'attack_swell') {
      if (crowdVol <= 0.001) return;
      if (this.shouldDeduplicate('crowd_tension_surge', 220)) return;
      this.setCrowdTension(this.config.economyMode ? 0.6 : 0.9);
      this.scheduleTensionCalmDown(this.config.economyMode ? 750 : 1050);

      const ctx = this.ensureContext();
      if (!ctx) return;
      try {
        this.synthCrowdTensionSurge(ctx, ctx.currentTime, crowdVol);
      } catch {
        // Nunca bloqueia o jogo por falha de áudio
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    try {
      if (
        event === 'ui_click' ||
        event === 'ui_hover' ||
        event === 'ui_tab' ||
        event === 'menu_open' ||
        event === 'menu_confirm' ||
        event === 'substitution'
      ) {
        if (uiVol <= 0.001) return;
        const variant =
          event === 'ui_hover'
            ? 'hover'
            : event === 'ui_tab' || event === 'menu_open' || event === 'substitution'
              ? 'tab'
              : 'click';

        if (variant !== 'hover') {
          const rate = variant === 'tab' ? 0.92 : 1.0;
          if (this.tryPlaySample(ctx, 'click', uiVol * 0.55, rate)) return;
        }
        this.synthUiTactile(ctx, now, uiVol, variant);
        return;
      }

      if (event === 'achievement' || event === 'notification') {
        if (uiVol <= 0.001) return;
        if (this.shouldDeduplicate(event, 220)) return;
        this.synthFeedbackTone(ctx, now, uiVol, event);
        return;
      }

      if (event === 'kick' || event === 'ball_kick') {
        if (sfxVol <= 0.001) return;
        if (this.shouldDeduplicate('kick', 45)) return;
        if (this.tryPlaySample(ctx, 'kick', sfxVol * 0.78)) return;
        this.synthBallKick(ctx, now, sfxVol);
        return;
      }

      if (event === 'whistle_start') {
        if (sfxVol <= 0.001) return;
        if (this.shouldDeduplicate('whistle_start', 110)) return;
        if (this.tryPlaySample(ctx, 'whistle', sfxVol * 0.62)) return;
        this.synthWhistleBlast(ctx, now, 0.26, sfxVol, 32);
        return;
      }

      if (event === 'whistle_foul') {
        if (sfxVol <= 0.001) return;
        if (this.shouldDeduplicate('whistle_foul', 140)) return;
        if (this.tryPlaySample(ctx, 'whistle', sfxVol * 0.62, 1.06)) return;
        this.synthWhistleBlast(ctx, now, 0.11, sfxVol * 0.9, 32);
        this.synthWhistleBlast(ctx, now + 0.16, 0.13, sfxVol * 0.95, 33);
        return;
      }

      if (event === 'whistle_end') {
        if (sfxVol <= 0.001) return;
        const nowMs = Date.now();
        const prevEnd = this.lastPlayedAt.get('whistle_end') ?? 0;
        if (nowMs - prevEnd < 180) return;
        this.lastPlayedAt.set('whistle_end', nowMs);

        if (this.tryPlaySample(ctx, 'whistle', sfxVol * 0.68)) return;

        // Trilo clássico de encerramento: curto + curto + longo trilo expressivo
        const prevStart = this.lastPlayedAt.get('whistle_start') ?? 0;
        const alreadyStarted = nowMs - prevStart < 50;
        if (!alreadyStarted) {
          this.synthWhistleBlast(ctx, now, 0.13, sfxVol, 32);
        }
        this.synthWhistleBlast(ctx, now + 0.21, 0.13, sfxVol, 32);
        this.synthWhistleBlast(ctx, now + 0.42, 0.56, sfxVol * 1.06, 34);
        return;
      }

      if (event === 'goal_roar') {
        if (crowdVol <= 0.001 && sfxVol <= 0.001) return;
        if (this.shouldDeduplicate('goal', 150)) return;
        if (crowdVol > 0.001) {
          this.setCrowdTension(1);
          this.scheduleTensionCalmDown(1800);
        }
        if (crowdVol > 0.001 && this.tryPlaySample(ctx, 'goal', crowdVol * 0.88)) {
          if (sfxVol > 0.001) {
            this.synthWhistleBlast(ctx, now + 0.54, 0.42, sfxVol * 0.85, 33);
          }
          return;
        }
        this.synthGoalRoar(ctx, now, crowdVol, sfxVol);
        return;
      }

      if (event === 'card_alert') {
        if (sfxVol <= 0.001 && crowdVol <= 0.001) return;
        if (this.shouldDeduplicate('card', 150)) return;
        this.synthCardOrFoul(ctx, now, sfxVol, crowdVol, true);
        return;
      }

      if (event === 'foul_boo') {
        if (sfxVol <= 0.001 && crowdVol <= 0.001) return;
        if (this.shouldDeduplicate('foul', 150)) return;
        this.synthCardOrFoul(ctx, now, sfxVol, crowdVol, true);
        return;
      }

      if (event === 'save_gasp') {
        if (sfxVol <= 0.001 && crowdVol <= 0.001) return;
        if (this.shouldDeduplicate('save', 150)) return;
        if (crowdVol > 0.001) {
          this.setCrowdTension(0.75);
          this.scheduleTensionCalmDown(750);
        }
        this.synthSaveGasp(ctx, now, sfxVol, crowdVol);
      }
    } catch {
      // Nunca bloqueia o gameplay em caso de falha de áudio
    }
  }
}

export const soundEngine = new LayeredFootballAudioEngine();
