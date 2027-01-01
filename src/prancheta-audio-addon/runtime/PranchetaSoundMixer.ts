export type AudioBusName =
  | 'vozes'
  | 'torcida'
  | 'hinosBateria'
  | 'arquibancadaVozes'
  | 'gramado'
  | 'clima';

export type SoundPresetId =
  | 'crowd_roar'
  | 'crowd_chant'
  | 'crowd_drums'
  | 'crowd_applause'
  | 'crowd_boo'
  | 'crowd_silence'
  | 'crowd_tension'
  | 'weather_rain'
  | 'weather_wind'
  | 'kick_hard'
  | 'pass_soft'
  | 'tackle'
  | 'woodwork'
  | 'net_swish'
  | 'whistle'
  | 'player_shout';

const STUDIO_SFX_URLS: Record<SoundPresetId, string> = {
  crowd_roar: '/assets/audio/studio/sfx/estadio/amb_explosao_gol.wav',
  crowd_chant: '/assets/audio/studio/sfx/estadio/amb_torcida_cantando.wav',
  crowd_drums: '/assets/audio/studio/sfx/estadio/amb_bateria.wav',
  crowd_applause: '/assets/audio/studio/sfx/estadio/amb_palmas.wav',
  crowd_boo: '/assets/audio/studio/sfx/estadio/amb_vaias.wav',
  crowd_silence: '/assets/audio/studio/sfx/estadio/amb_silencio_gol_sofrido.wav',
  crowd_tension: '/assets/audio/studio/sfx/estadio/amb_momento_decisivo.wav',
  weather_rain: '/assets/audio/studio/sfx/estadio/amb_chuva.wav',
  weather_wind: '/assets/audio/studio/sfx/estadio/amb_vento.wav',
  kick_hard: '/assets/audio/studio/sfx/jogo/sfx_chute_bola.wav',
  pass_soft: '/assets/audio/studio/sfx/jogo/sfx_passe_curto.wav',
  tackle: '/assets/audio/studio/sfx/jogo/sfx_dividida.wav',
  woodwork: '/assets/audio/studio/sfx/jogo/sfx_trave.wav',
  net_swish: '/assets/audio/studio/sfx/jogo/sfx_rede_balancando.wav',
  whistle: '/assets/audio/studio/sfx/jogo/sfx_apito.wav',
  player_shout: '/assets/audio/studio/sfx/jogo/sfx_comunicacao_jogadores.wav',
};

/**
 * Zero-dependency Web Audio API 6-bus broadcast mixer for Prancheta.
 * Plays pre-recorded studio WAV SFX when available and falls back smoothly to procedural synthesis.
 */
export class PranchetaSoundMixer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private weatherGain: GainNode | null = null;
  private muted = false;
  private ambienceActive = false;
  private baseCrowdLevel = 0.22;
  private sfxBuffers = new Map<SoundPresetId, AudioBuffer>();
  private sfxLoading = new Set<SoundPresetId>();
  private busVolumes: Record<AudioBusName, number> = {
    vozes: 1.0,
    torcida: 0.72,
    hinosBateria: 0.65,
    arquibancadaVozes: 0.48,
    gramado: 0.8,
    clima: 0.35,
  };

  public unlock(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0.0001 : 0.35;
      this.masterGain.connect(this.ctx.destination);
      this.initContinuousCrowdBed();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.preloadStudioSfx();
    return true;
  }

  private preloadStudioSfx(): void {
    if (!this.ctx || typeof window === 'undefined') return;
    const ctx = this.ctx;
    for (const [preset, url] of Object.entries(STUDIO_SFX_URLS) as Array<[SoundPresetId, string]>) {
      if (this.sfxBuffers.has(preset) || this.sfxLoading.has(preset)) continue;
      this.sfxLoading.add(preset);
      void fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
        .then((decoded) => {
          if (decoded) this.sfxBuffers.set(preset, decoded);
        })
        .catch(() => {
          // Fallback procedural permanece ativo
        });
    }
  }

  private initContinuousCrowdBed(): void {
    if (!this.ctx || !this.masterGain) return;
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i += 1) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.04;
        b6 = w * 0.115926;
      }
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    this.crowdFilter = this.ctx.createBiquadFilter();
    this.crowdFilter.type = 'bandpass';
    this.crowdFilter.frequency.value = 520;
    this.crowdFilter.Q.value = 0.85;

    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.0001;

    src.connect(this.crowdFilter);
    this.crowdFilter.connect(this.crowdGain);
    this.crowdGain.connect(this.masterGain);
    src.start();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.35, this.ctx.currentTime, 0.06);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public pauseAmbience(): void {
    this.ambienceActive = false;
    if (this.ctx && this.crowdGain) {
      const now = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
    if (this.ctx && this.weatherGain) {
      const now = this.ctx.currentTime;
      this.weatherGain.gain.cancelScheduledValues(now);
      this.weatherGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
  }

  public resumeAmbience(): void {
    this.ambienceActive = true;
    if (this.ctx && this.crowdGain && !this.muted) {
      const now = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(
        this.baseCrowdLevel * this.busVolumes.torcida,
        now,
        0.18
      );
    }
  }

  public setBusVolume(bus: AudioBusName, volume01: number): void {
    this.busVolumes[bus] = Math.max(0, Math.min(1, volume01));
    if (bus === 'torcida' && this.ctx && this.crowdGain && this.ambienceActive && !this.muted) {
      this.crowdGain.gain.setTargetAtTime(
        this.baseCrowdLevel * this.busVolumes.torcida,
        this.ctx.currentTime,
        0.1
      );
    }
  }

  public getBusVolume(bus: AudioBusName): number {
    return this.busVolumes[bus];
  }

  public updateCrowdIntensity(pressure0to100: number, tension0to100: number): void {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter) return;
    const now = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(1, pressure0to100 / 100));
    this.baseCrowdLevel = 0.14 + norm * 0.42;
    this.crowdFilter.frequency.setTargetAtTime(420 + (tension0to100 / 100) * 620, now, 0.25);
    if (!this.ambienceActive || this.muted) return;
    this.crowdGain.gain.setTargetAtTime(this.baseCrowdLevel * this.busVolumes.torcida, now, 0.25);
  }

  /** Automatic sidechain ducking when any of the 5 broadcast voices starts/stops speaking */
  public setVoiceDucking(active: boolean, intensity0to100 = 60): void {
    if (!this.ctx || !this.crowdGain || !this.ambienceActive || this.muted) return;
    const now = this.ctx.currentTime;
    const duckRatio = intensity0to100 >= 85 ? 0.42 : 0.52; // ~-6 dB to -8 dB
    const target = this.baseCrowdLevel * this.busVolumes.torcida * (active ? duckRatio : 1.0);
    this.crowdGain.gain.setTargetAtTime(target, now, active ? 0.08 : 0.42);
  }

  /** Shock drop (-14 dB) when home team concedes */
  public triggerHomeConcededSilence(): void {
    if (!this.ctx || !this.crowdGain || !this.ambienceActive || this.muted) return;
    const now = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setTargetAtTime(0.03, now, 0.08);
    this.crowdGain.gain.setTargetAtTime(this.baseCrowdLevel * this.busVolumes.torcida, now + 2.2, 0.7);
  }

  public setWeather(weather: 'clear' | 'rain' | 'wind'): void {
    if (!this.ctx || !this.masterGain) return;
    if (weather === 'clear') {
      if (this.weatherGain) {
        this.weatherGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
      }
      return;
    }
    this.playPreset(weather === 'rain' ? 'weather_rain' : 'weather_wind', 0);
  }

  /** Play any of the 16 stadium/pitch presets with stereo pan (-1 left to +1 right) and humanization */
  public playPreset(preset: SoundPresetId, panX = 0): void {
    if (this.muted || !this.ambienceActive || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12; // +-6% pitch/gain humanization

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, panX));
    panner.connect(this.masterGain);

    const isFoley =
      preset === 'kick_hard' ||
      preset === 'pass_soft' ||
      preset === 'tackle' ||
      preset === 'woodwork' ||
      preset === 'net_swish' ||
      preset === 'whistle' ||
      preset === 'player_shout';
    const busGain = isFoley ? this.busVolumes.gramado : this.busVolumes.torcida;

    // Toca o sample WAV real de estúdio quando já estiver decodificado
    const studioBuf = this.sfxBuffers.get(preset);
    if (studioBuf && preset !== 'crowd_silence') {
      const src = this.ctx.createBufferSource();
      src.buffer = studioBuf;
      src.playbackRate.value = jitter;
      const g = this.ctx.createGain();
      const presetGain =
        preset === 'weather_rain' || preset === 'weather_wind'
          ? this.busVolumes.clima * 0.65
          : preset === 'crowd_drums'
            ? this.busVolumes.hinosBateria * 0.85
            : isFoley
              ? busGain * 0.9
              : busGain * 0.72;
      g.gain.value = Math.max(0.01, Math.min(1, presetGain));
      src.connect(g);
      g.connect(panner);
      src.start(now);
      return;
    }

    const noiseBurst = (
      duration: number,
      filterType: BiquadFilterType,
      freqStart: number,
      freqEnd: number,
      q: number,
      peak: number
    ) => {
      if (!this.ctx) return;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * duration), this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.setValueAtTime(freqStart * jitter, now);
      filt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd * jitter), now + duration);
      filt.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak * busGain, now + Math.min(0.08, duration * 0.25));
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filt);
      filt.connect(g);
      g.connect(panner);
      src.start(now);
      src.stop(now + duration + 0.03);
    };

    switch (preset) {
      case 'whistle': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2880 * jitter, now);
        osc.frequency.linearRampToValueAtTime(2720 * jitter, now + 0.24);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.24 * busGain, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(g);
        g.connect(panner);
        osc.start(now);
        osc.stop(now + 0.28);
        break;
      }
      case 'woodwork': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(218 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(112 * jitter, now + 0.34);
        g.gain.setValueAtTime(0.55 * busGain, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.connect(g);
        g.connect(panner);
        osc.start(now);
        osc.stop(now + 0.38);
        break;
      }
      case 'kick_hard':
      case 'pass_soft': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const hard = preset === 'kick_hard';
        osc.type = 'sine';
        osc.frequency.setValueAtTime((hard ? 132 : 102) * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + (hard ? 0.14 : 0.09));
        g.gain.setValueAtTime((hard ? 0.7 : 0.38) * busGain, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (hard ? 0.16 : 0.1));
        osc.connect(g);
        g.connect(panner);
        osc.start(now);
        osc.stop(now + 0.18);
        break;
      }
      case 'net_swish':
        noiseBurst(0.42, 'bandpass', 2400, 720, 1.4, 0.55);
        break;
      case 'tackle':
        noiseBurst(0.32, 'bandpass', 1400, 340, 1.0, 0.48);
        break;
      case 'crowd_drums': {
        const drumVol = this.busVolumes.hinosBateria;
        [0, 0.25, 0.5, 0.62, 0.75].forEach((offset) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(90 * jitter, now + offset);
          osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.15);
          g.gain.setValueAtTime(0.6 * drumVol, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
          osc.connect(g);
          g.connect(panner);
          osc.start(now + offset);
          osc.stop(now + offset + 0.2);
        });
        break;
      }
      case 'crowd_roar':
        noiseBurst(1.6, 'bandpass', 520, 1320, 0.8, 0.75);
        break;
      case 'crowd_boo':
        noiseBurst(1.1, 'bandpass', 360, 290, 2.2, 0.52);
        break;
      case 'crowd_tension':
        noiseBurst(1.3, 'bandpass', 320, 820, 1.8, 0.46);
        break;
      case 'crowd_chant':
      case 'crowd_applause':
        noiseBurst(1.2, 'bandpass', 1100, 920, 0.9, 0.48);
        break;
      case 'weather_rain':
        noiseBurst(1.8, 'highpass', 2200, 2600, 0.5, 0.3 * this.busVolumes.clima);
        break;
      case 'weather_wind':
        noiseBurst(1.8, 'bandpass', 240, 620, 3.0, 0.28 * this.busVolumes.clima);
        break;
      case 'crowd_silence':
        this.triggerHomeConcededSilence();
        break;
      case 'player_shout':
        noiseBurst(0.28, 'bandpass', 950, 1300, 3.2, 0.36);
        break;
    }
  }

  public destroy(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
