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
  | 'whistle_end'
  | 'attack_swell'
  | 'goal_roar'
  | 'card_alert'
  | 'foul_boo'
  | 'save_gasp'
  | 'crowd_ambience';

export type AudioSampleKey = 'goal' | 'whistle' | 'crowd' | 'kick';

export interface AudioConfig {
  enabled: boolean;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  ambienceVolume: number; // 0..1
}

const SAMPLE_URLS: Record<AudioSampleKey, string> = {
  goal: '/assets/audio/goal.mp3',
  whistle: '/assets/audio/whistle.mp3',
  crowd: '/assets/audio/crowd.mp3',
  kick: '/assets/audio/kick.mp3',
};

export type SampleStatus = 'idle' | 'loading' | 'loaded' | 'missing' | 'blocked' | 'decode-error';

class LayeredFootballAudioEngine {
  private ctx: AudioContext | null = null;
  private masterBus: DynamicsCompressorNode | null = null;

  private ambienceGain: GainNode | null = null;
  private ambienceSources: AudioBufferSourceNode[] = [];
  private ambienceLfo: OscillatorNode | null = null;

  private pinkNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private sampleBuffers = new Map<AudioSampleKey, AudioBuffer>();
  private sampleStatus = new Map<AudioSampleKey, SampleStatus>();
  private lastPlayedAt = new Map<string, number>();

  private config: AudioConfig = {
    enabled: true,
    masterVolume: 0.72,
    sfxVolume: 0.85,
    ambienceVolume: 0.35,
  };

  configure(next: Partial<AudioConfig>): void {
    this.config = { ...this.config, ...next };
    if (!this.config.enabled) {
      this.stopAmbience();
    } else if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(
        this.config.masterVolume * this.config.ambienceVolume * 0.16,
        this.ctx.currentTime,
        0.18
      );
    }
  }

  getConfig(): AudioConfig {
    return { ...this.config };
  }

  getSampleStatus(key: AudioSampleKey): SampleStatus {
    return this.sampleStatus.get(key) ?? 'idle';
  }

  getSampleStatuses(): Record<AudioSampleKey, SampleStatus> {
    return (Object.keys(SAMPLE_URLS) as AudioSampleKey[]).reduce(
      (statuses, key) => {
        statuses[key] = this.getSampleStatus(key);
        return statuses;
      },
      {} as Record<AudioSampleKey, SampleStatus>,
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
      (Object.keys(SAMPLE_URLS) as AudioSampleKey[]).forEach((key) => {
        if (this.sampleStatus.get(key) === undefined) this.sampleStatus.set(key, 'blocked');
      });
      return;
    }
    await Promise.all(
      (Object.keys(SAMPLE_URLS) as AudioSampleKey[]).map((key) =>
        this.loadSampleSilently(key, ctx)
      )
    );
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

  /**
   * Silent optional loader for real broadcast MP3 samples placed in /public/assets/audio/.
   * Never throws or logs warnings when files are absent or when SPA fallback returns HTML.
   */
  private async loadSampleSilently(key: AudioSampleKey, ctx: AudioContext): Promise<void> {
    const status = this.sampleStatus.get(key) ?? 'idle';
    if (status !== 'idle') return;
    if (typeof fetch !== 'function') {
      this.sampleStatus.set(key, 'missing');
      return;
    }

    this.sampleStatus.set(key, 'loading');
    try {
      const response = await fetch(SAMPLE_URLS[key], { cache: 'force-cache' });
      const contentType = response.headers.get('content-type') ?? '';
      if (!response.ok || contentType.includes('text/html')) {
        this.sampleStatus.set(key, 'missing');
        return;
      }
      const arrayBuffer = await response.arrayBuffer();
      if (!arrayBuffer || arrayBuffer.byteLength < 64) {
        this.sampleStatus.set(key, 'missing');
        return;
      }
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      this.sampleBuffers.set(key, decoded);
      this.sampleStatus.set(key, 'loaded');
    } catch (error) {
      this.sampleStatus.set(key, error instanceof DOMException ? 'decode-error' : 'missing');
    }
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

    // Smooth crossfade at loop boundaries to prevent clicks when looping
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
   * Short white noise buffer for tactile UI transients and whistle air turbulence.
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

  startAmbience(intensity = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || this.ambienceSources.length > 0) return;

    const clampedIntensity = Math.max(0, Math.min(1, intensity));
    const out = this.getOutputBus(ctx);

    try {
      const masterAmbience = ctx.createGain();
      const targetGain =
        this.config.masterVolume *
        this.config.ambienceVolume *
        (0.09 + clampedIntensity * 0.11);
      masterAmbience.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterAmbience.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 0.6);
      masterAmbience.connect(out);

      const crowdSample = this.sampleBuffers.get('crowd');
      if (crowdSample) {
        const src = ctx.createBufferSource();
        src.buffer = crowdSample;
        src.loop = true;
        src.connect(masterAmbience);
        src.start();
        this.ambienceSources = [src];
        this.ambienceGain = masterAmbience;
        return;
      }

      // Trigger background check for /assets/audio/crowd.mp3 for future sessions
      void this.loadSampleSilently('crowd', ctx);

      // Layer 1: Deep stadium bowl body (brown noise, low-mid resonance)
      const bodySrc = ctx.createBufferSource();
      bodySrc.buffer = this.getBrownNoiseBuffer(ctx);
      bodySrc.loop = true;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.value = 260 + clampedIntensity * 110;
      bodyFilter.Q.value = 0.65;

      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.72;

      bodySrc.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(masterAmbience);

      // Layer 2: Distant vocal crowd murmur (pink noise, stadium vocal band)
      const vocalSrc = ctx.createBufferSource();
      vocalSrc.buffer = this.getPinkNoiseBuffer(ctx);
      vocalSrc.loop = true;

      const vocalFilter = ctx.createBiquadFilter();
      vocalFilter.type = 'bandpass';
      vocalFilter.frequency.value = 720 + clampedIntensity * 260;
      vocalFilter.Q.value = 0.9;

      const vocalGain = ctx.createGain();
      vocalGain.gain.value = 0.48;

      vocalSrc.connect(vocalFilter);
      vocalFilter.connect(vocalGain);
      vocalGain.connect(masterAmbience);

      // Subtle slow organic breathing modulation (0.14 Hz) so the crowd feels alive
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      lfoDepth.gain.value = targetGain * 0.14;
      lfo.connect(lfoDepth);
      lfoDepth.connect(masterAmbience.gain);

      bodySrc.start();
      vocalSrc.start(ctx.currentTime, 0.7);
      lfo.start();

      this.ambienceSources = [bodySrc, vocalSrc];
      this.ambienceLfo = lfo;
      this.ambienceGain = masterAmbience;
    } catch {
      // Graceful fallback on restricted audio contexts
    }
  }

  stopAmbience(): void {
    for (const src of this.ambienceSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped
      }
    }
    try {
      this.ambienceLfo?.stop();
    } catch {
      // Ignore already stopped
    }
    this.ambienceSources = [];
    this.ambienceLfo = null;
    this.ambienceGain = null;
  }

  dispose(): void {
    this.stopAmbience();
    try {
      this.masterBus?.disconnect();
    } catch {
      // O descarte deve continuar mesmo quando o navegador já desconectou o nó.
    }
    this.masterBus = null;
    this.sampleBuffers.clear();
    this.lastPlayedAt.clear();
    for (const key of Object.keys(SAMPLE_URLS) as AudioSampleKey[]) {
      this.sampleStatus.set(key, 'idle');
    }
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) void ctx.close().catch(() => undefined);
  }

  /**
   * Ultra-short (18-25ms) tactile UI click: bandpass noise tick + muffled sub-sine thump.
   */
  private synthUiTactile(
    ctx: AudioContext,
    now: number,
    vol: number,
    variant: 'click' | 'hover' | 'tab'
  ): void {
    const out = this.getOutputBus(ctx);
    const dur = variant === 'hover' ? 0.018 : variant === 'tab' ? 0.024 : 0.021;
    const centerFreq = variant === 'hover' ? 2350 : variant === 'tab' ? 1450 : 1850;
    const gainScale = variant === 'hover' ? 0.032 : variant === 'tab' ? 0.055 : 0.062;

    // Layer 1: Bandpass filtered tactile transient
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getWhiteNoiseBuffer(ctx);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(centerFreq, now);
    bp.Q.value = 2.4;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(vol * gainScale, now + 0.002);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noiseSrc.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(out);
    noiseSrc.start(now, Math.random() * 0.4);
    noiseSrc.stop(now + dur + 0.005);

    // Layer 2: Muffled low-pass sub-sine body (zero metallic beep)
    const subOsc = ctx.createOscillator();
    const subFilter = ctx.createBiquadFilter();
    const subGain = ctx.createGain();

    subOsc.type = 'sine';
    const startHz = variant === 'tab' ? 155 : 185;
    subOsc.frequency.setValueAtTime(startHz, now);
    subOsc.frequency.exponentialRampToValueAtTime(88, now + dur);

    subFilter.type = 'lowpass';
    subFilter.frequency.value = 320;

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(vol * gainScale * 0.85, now + 0.0025);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    subOsc.connect(subFilter);
    subFilter.connect(subGain);
    subGain.connect(out);
    subOsc.start(now);
    subOsc.stop(now + dur + 0.006);
  }

  /** Short, soft synthesized feedback tones; no external or unlicensed sample. */
  private synthFeedbackTone(
    ctx: AudioContext,
    now: number,
    vol: number,
    kind: 'achievement' | 'notification',
  ): void {
    const notes = kind === 'achievement' ? [523.25, 659.25, 783.99] : [587.33, 739.99];
    const out = this.getOutputBus(ctx);
    notes.forEach((frequency, index) => {
      const start = now + index * (kind === 'achievement' ? 0.075 : 0.045);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol * 0.075, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  /**
   * Realistic leather football impact: lowpass 180Hz noise burst + 140Hz -> 48Hz pitch drop in 70ms.
   */
  private synthBallKick(ctx: AudioContext, now: number, vol: number): void {
    const out = this.getOutputBus(ctx);

    // Layer 1: Deep leather thud (lowpass 180Hz noise burst)
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getBrownNoiseBuffer(ctx);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(180, now);
    lp.Q.value = 1.1;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(vol * 0.34, now + 0.004);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    noiseSrc.connect(lp);
    lp.connect(noiseGain);
    noiseGain.connect(out);
    noiseSrc.start(now, Math.random() * 1.5);
    noiseSrc.stop(now + 0.09);

    // Subtle leather surface contact transient (short 32ms bandpass)
    const slapSrc = ctx.createBufferSource();
    slapSrc.buffer = this.getPinkNoiseBuffer(ctx);
    const slapBp = ctx.createBiquadFilter();
    slapBp.type = 'bandpass';
    slapBp.frequency.value = 460;
    slapBp.Q.value = 1.4;
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.0001, now);
    slapGain.gain.linearRampToValueAtTime(vol * 0.12, now + 0.002);
    slapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    slapSrc.connect(slapBp);
    slapBp.connect(slapGain);
    slapGain.connect(out);
    slapSrc.start(now, Math.random() * 1.5);
    slapSrc.stop(now + 0.04);

    // Layer 2: Air-filled ball cavity punch (140Hz -> 48Hz in 70ms)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(140, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(48, now + 0.07);

    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(vol * 0.38, now + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(out);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.095);
  }

  /**
   * Realistic Fox 40 / pea referee whistle:
   * Dual carrier (2780Hz + 2860Hz) AM-modulated at 32Hz (pea ball trill) + subtle FM + breath air noise.
   */
  private synthWhistleBlast(
    ctx: AudioContext,
    startTime: number,
    durationSec: number,
    vol: number
  ): void {
    const out = this.getOutputBus(ctx);
    const endTime = startTime + durationSec;

    // Dual slightly detuned sine chambers (Fox 40 dual-chamber acoustics)
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sine';
    oscB.type = 'sine';

    // Natural breath pitch scoop on attack and slight fall on release
    oscA.frequency.setValueAtTime(2720, startTime);
    oscA.frequency.linearRampToValueAtTime(2780, startTime + 0.022);
    oscA.frequency.setValueAtTime(2780, Math.max(startTime + 0.025, endTime - 0.035));
    oscA.frequency.linearRampToValueAtTime(2710, endTime);

    oscB.frequency.setValueAtTime(2800, startTime);
    oscB.frequency.linearRampToValueAtTime(2860, startTime + 0.022);
    oscB.frequency.setValueAtTime(2860, Math.max(startTime + 0.025, endTime - 0.035));
    oscB.frequency.linearRampToValueAtTime(2790, endTime);

    // 32Hz pea/ball trill LFO (AM + subtle FM)
    const trillLfo = ctx.createOscillator();
    trillLfo.type = 'sine';
    trillLfo.frequency.setValueAtTime(32, startTime);

    const fmDepth = ctx.createGain();
    fmDepth.gain.value = 24;
    trillLfo.connect(fmDepth);
    fmDepth.connect(oscA.frequency);
    fmDepth.connect(oscB.frequency);

    const amNode = ctx.createGain();
    amNode.gain.setValueAtTime(0.68, startTime);
    const amDepth = ctx.createGain();
    amDepth.gain.value = 0.30;
    trillLfo.connect(amDepth);
    amDepth.connect(amNode.gain);

    // Soft resonant bandpass around the whistle body to remove digital edge
    const whistleFilter = ctx.createBiquadFilter();
    whistleFilter.type = 'bandpass';
    whistleFilter.frequency.value = 2820;
    whistleFilter.Q.value = 1.6;

    // Breath envelope
    const envGain = ctx.createGain();
    const peak = vol * 0.145;
    envGain.gain.setValueAtTime(0.0001, startTime);
    envGain.gain.linearRampToValueAtTime(peak, startTime + 0.018);
    envGain.gain.setValueAtTime(peak * 0.92, Math.max(startTime + 0.022, endTime - 0.04));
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

    // Subtle blown air turbulence layer
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.getPinkNoiseBuffer(ctx);
    const airBp = ctx.createBiquadFilter();
    airBp.type = 'bandpass';
    airBp.frequency.value = 3100;
    airBp.Q.value = 3.2;

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, startTime);
    airGain.gain.linearRampToValueAtTime(vol * 0.045, startTime + 0.015);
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
   * Stadium Goal Explosion: multi-band Pink + Brown noise shaped by vocal formants
   * (300Hz, 850Hz, 2100Hz) + sub stadium rumble. Zero 8-bit melodies or arcade chimes.
   */
  private synthGoalRoar(ctx: AudioContext, now: number, vol: number): void {
    const out = this.getOutputBus(ctx);
    const dur = 2.6;

    const masterRoar = ctx.createGain();
    masterRoar.gain.setValueAtTime(0.0001, now);
    // Explosive stadium eruption
    masterRoar.gain.linearRampToValueAtTime(vol * 0.42, now + 0.22);
    // Sustained ecstatic roar with second wave crest
    masterRoar.gain.linearRampToValueAtTime(vol * 0.36, now + 0.65);
    masterRoar.gain.linearRampToValueAtTime(vol * 0.40, now + 1.05);
    // Natural stadium reverberant decay
    masterRoar.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    masterRoar.connect(out);

    // 3 Vocal formant bands (300Hz chest, 850Hz open-vowel shout, 2100Hz cheering brilliance)
    const formants: Array<{
      startHz: number;
      peakHz: number;
      endHz: number;
      q: number;
      gain: number;
      useBrown?: boolean;
    }> = [
      { startHz: 280, peakHz: 330, endHz: 290, q: 1.5, gain: 0.95, useBrown: true },
      { startHz: 800, peakHz: 940, endHz: 820, q: 2.1, gain: 0.85 },
      { startHz: 1950, peakHz: 2350, endHz: 1850, q: 2.6, gain: 0.48 },
    ];

    formants.forEach((f, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = f.useBrown ? this.getBrownNoiseBuffer(ctx) : this.getPinkNoiseBuffer(ctx);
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

    // Deep stadium stand rumble (lowpass 155Hz brown noise)
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = this.getBrownNoiseBuffer(ctx);
    rumbleSrc.loop = true;
    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.value = 155;
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.65;

    rumbleSrc.connect(rumbleLp);
    rumbleLp.connect(rumbleGain);
    rumbleGain.connect(masterRoar);
    rumbleSrc.start(now, 0.3);
    rumbleSrc.stop(now + dur + 0.05);
  }

  /**
   * Rising stadium anticipation swell ("Oooooh...") during dangerous attacks.
   */
  private synthAttackSwell(ctx: AudioContext, now: number, vol: number): void {
    const out = this.getOutputBus(ctx);
    const dur = 0.9;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol * 0.22, now + 0.38);
    env.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    env.connect(out);

    const bands = [
      { from: 320, to: 490, q: 1.6, gain: 0.85 },
      { from: 820, to: 1240, q: 2.2, gain: 0.65 },
    ];

    bands.forEach((b, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this.getPinkNoiseBuffer(ctx);
      src.loop = true;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = b.q;
      bp.frequency.setValueAtTime(b.from, now);
      bp.frequency.exponentialRampToValueAtTime(b.to, now + dur * 0.65);

      const g = ctx.createGain();
      g.gain.value = b.gain;

      src.connect(bp);
      bp.connect(g);
      g.connect(env);
      src.start(now, idx * 0.9);
      src.stop(now + dur + 0.04);
    });
  }

  /**
   * Filtered crowd murmur / boo + short referee whistle for cards and fouls.
   */
  private synthCardOrFoul(
    ctx: AudioContext,
    now: number,
    vol: number,
    includeWhistle: boolean
  ): void {
    const out = this.getOutputBus(ctx);

    if (includeWhistle) {
      this.synthWhistleBlast(ctx, now, 0.13, vol * 0.88);
    }

    // Filtered crowd murmur/boo (downward vocal formant contour: "Boooo / Uuuuuh")
    const booStart = includeWhistle ? now + 0.08 : now;
    const dur = 0.82;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, booStart);
    env.gain.linearRampToValueAtTime(vol * 0.25, booStart + 0.18);
    env.gain.exponentialRampToValueAtTime(0.0005, booStart + dur);
    env.connect(out);

    const booBands = [
      { from: 310, to: 245, q: 2.0, gain: 0.9, brown: true },
      { from: 740, to: 520, q: 2.5, gain: 0.72, brown: false },
    ];

    booBands.forEach((b, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = b.brown ? this.getBrownNoiseBuffer(ctx) : this.getPinkNoiseBuffer(ctx);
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
   * Goalkeeper save: muffled glove impact + collective stadium gasp.
   */
  private synthSaveGasp(ctx: AudioContext, now: number, vol: number): void {
    this.synthBallKick(ctx, now, vol * 0.55);

    const out = this.getOutputBus(ctx);
    const dur = 0.65;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now + 0.03);
    env.gain.linearRampToValueAtTime(vol * 0.24, now + 0.14);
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

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = this.config.masterVolume * this.config.sfxVolume;
    if (vol <= 0.001) return;

    try {
      if (
        event === 'ui_click' || event === 'ui_hover' || event === 'ui_tab' ||
        event === 'menu_open' || event === 'menu_confirm' || event === 'substitution'
      ) {
        const variant =
          event === 'ui_hover' ? 'hover' :
          event === 'ui_tab' || event === 'menu_open' || event === 'substitution' ? 'tab' : 'click';
        this.synthUiTactile(ctx, now, vol, variant);
        return;
      }

      if (event === 'achievement' || event === 'notification') {
        if (this.shouldDeduplicate(event, 220)) return;
        this.synthFeedbackTone(ctx, now, vol, event);
        return;
      }

      if (event === 'kick' || event === 'ball_kick') {
        if (this.shouldDeduplicate('kick', 45)) return;
        if (this.tryPlaySample(ctx, 'kick', vol * 0.75)) return;
        this.synthBallKick(ctx, now, vol);
        return;
      }

      if (event === 'whistle_start') {
        if (this.shouldDeduplicate('whistle_start', 110)) return;
        if (this.tryPlaySample(ctx, 'whistle', vol * 0.6)) return;
        this.synthWhistleBlast(ctx, now, 0.25, vol);
        return;
      }

      if (event === 'whistle_end') {
        const nowMs = Date.now();
        const prevEnd = this.lastPlayedAt.get('whistle_end') ?? 0;
        if (nowMs - prevEnd < 180) return;
        this.lastPlayedAt.set('whistle_end', nowMs);

        if (this.tryPlaySample(ctx, 'whistle', vol * 0.65)) return;

        // If whistle_start fired <50ms ago (legacy paired call), continue with blasts 2 & 3
        const prevStart = this.lastPlayedAt.get('whistle_start') ?? 0;
        const alreadyStarted = nowMs - prevStart < 50;
        if (!alreadyStarted) {
          this.synthWhistleBlast(ctx, now, 0.14, vol);
        }
        this.synthWhistleBlast(ctx, now + 0.22, 0.14, vol);
        this.synthWhistleBlast(ctx, now + 0.44, 0.40, vol * 1.05);
        return;
      }

      if (event === 'goal_roar') {
        if (this.shouldDeduplicate('goal', 150)) return;
        if (this.tryPlaySample(ctx, 'goal', vol * 0.85)) return;
        this.synthGoalRoar(ctx, now, vol);
        return;
      }

      if (event === 'attack_swell') {
        if (this.shouldDeduplicate('attack_swell', 250)) return;
        this.synthAttackSwell(ctx, now, vol);
        return;
      }

      if (event === 'card_alert') {
        if (this.shouldDeduplicate('card', 150)) return;
        this.synthCardOrFoul(ctx, now, vol, true);
        return;
      }

      if (event === 'foul_boo') {
        if (this.shouldDeduplicate('foul', 150)) return;
        this.synthCardOrFoul(ctx, now, vol, true);
        return;
      }

      if (event === 'save_gasp') {
        if (this.shouldDeduplicate('save', 150)) return;
        this.synthSaveGasp(ctx, now, vol);
      }
    } catch {
      // Never block gameplay on audio failure
    }
  }
}

export const soundEngine = new LayeredFootballAudioEngine();
