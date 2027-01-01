import type { PranchetaSoundMixer } from './PranchetaSoundMixer';
import type { BroadcastStateId, GeminiVoiceSeed } from '../data/voiceProfile';

export interface QueuedSpeechTurn {
  id: string;
  voiceRole:
    | 'narrador_principal'
    | 'comentarista_tatico'
    | 'reporter_campo'
    | 'reporter_torcida'
    | 'apresentador_pos_jogo';
  speakerName: string;
  text: string;
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  emotionScore: number;
  wpm: number;
  handoffGapMs: number;
  broadcastState?: BroadcastStateId;
  voiceSeed?: GeminiVoiceSeed;
  eventType?: string;
  /** Direct pre-recorded studio WAV/MP3 URL (takes highest priority, 100% offline) */
  directAudioUrl?: string;
}

export interface OfflineNarrationManifest {
  basePath?: string;
  clips?: Record<string, string[]>;
}

export interface VoicePlayerOptions {
  /** Optional offline manifest URL (e.g. '/assets/audio/narration/manifest.json') for 100% offline pre-recorded takes */
  offlineManifestUrl?: string;
  /** Optional backend endpoint (from server/pranchetaTtsRoute.ts) for studio Gemini TTS voices */
  ttsEndpoint?: string;
  /** Keep false to never fall back to robotic browser SpeechSynthesis voices */
  allowBrowserFallback?: boolean;
  onTurnStart?: (turn: QueuedSpeechTurn) => void;
  onTurnEnd?: (turn: QueuedSpeechTurn) => void;
  onStudioTtsStatus?: (available: boolean) => void;
}

/**
 * Strict sequential broadcast voice player.
 * Two voices NEVER overlap. P0 events cleanly interrupt active low-priority speech.
 * Automatically uses Gemini TTS (with in-memory audio cache) when ttsEndpoint is provided,
 * and falls back seamlessly to native browser pt-BR SpeechSynthesis zero-config.
 */
export class PranchetaVoicePlayer {
  private queue: QueuedSpeechTurn[] = [];
  private isSpeaking = false;
  private activeTurnPriority: QueuedSpeechTurn['priority'] | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private audioCache = new Map<string, string>();
  private muted = false;
  private studioTtsUnavailable = false;
  private offlineManifestLoaded = false;
  private offlineManifest: OfflineNarrationManifest | null = null;
  private lastOfflineClipByKey = new Map<string, string>();
  private mixer: PranchetaSoundMixer;
  private options: VoicePlayerOptions;

  constructor(mixer: PranchetaSoundMixer, options: VoicePlayerOptions = {}) {
    this.mixer = mixer;
    this.options = options;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.interruptAll();
    }
  }

  public setVolume(volume01: number): void {
    const clamped = Math.max(0, Math.min(1, volume01));
    if (this.activeAudio) {
      this.activeAudio.volume = clamped;
    }
  }

  public enqueue(turns: QueuedSpeechTurn[]): void {
    if (this.muted || turns.length === 0) return;
    const firstTurn = turns[0];
    const hasRealAudio = Boolean(firstTurn.directAudioUrl);
    const hasPlayingRealAudio = Boolean(this.activeAudio && !this.activeAudio.paused);

    // NUNCA corta um áudio real de estúdio no meio da frase — nem por legenda sem áudio, nem por outro evento rápido
    if (hasPlayingRealAudio) {
      if (hasRealAudio && this.queue.length === 0) {
        // Guarda no máximo 1 fala real de estúdio na fila para tocar logo que a atual terminar inteira
        this.queue.push(firstTurn);
      }
      return;
    }

    // Se for apenas legenda sem áudio (ex.: lance rápido sem WAV gravado) e já há fila, não interrompe
    if (!hasRealAudio) {
      if (!this.isSpeaking && this.queue.length === 0) {
        this.options.onTurnStart?.(firstTurn);
      }
      return;
    }

    this.queue.push(firstTurn);
    void this.flush();
  }

  private fadeOutAndInterrupt(): void {
    const audio = this.activeAudio;
    this.queue = [];
    if (audio && !audio.paused) {
      const startVol = audio.volume;
      let step = 0;
      const steps = 6;
      const iv = window.setInterval(() => {
        step += 1;
        audio.volume = Math.max(0, startVol * (1 - step / steps));
        if (step >= steps) {
          window.clearInterval(iv);
          audio.pause();
        }
      }, 28);
    }
    this.activeAudio = null;
    this.isSpeaking = false;
    this.activeTurnPriority = null;
    this.mixer.setVoiceDucking(false);
  }

  public interruptAll(): void {
    this.queue = [];
    this.isSpeaking = false;
    this.activeTurnPriority = null;
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.mixer.setVoiceDucking(false);
  }

  private async flush(): Promise<void> {
    if (this.muted || this.isSpeaking || this.queue.length === 0) return;
    const turn = this.queue.shift()!;
    this.isSpeaking = true;
    this.activeTurnPriority = turn.priority;
    this.options.onTurnStart?.(turn);
    this.mixer.setVoiceDucking(true, turn.emotionScore);

    try {
      const playedDirect = turn.directAudioUrl
        ? await this.tryPlayDirectAudioUrl(turn.directAudioUrl)
        : false;
      const playedOffline =
        !playedDirect && this.options.offlineManifestUrl
          ? await this.tryPlayOfflineClip(turn)
          : false;
      const playedStudio =
        !playedDirect && !playedOffline && this.options.ttsEndpoint && !this.studioTtsUnavailable
          ? await this.tryPlayStudioTts(turn)
          : false;
      if (!playedDirect && !playedOffline && !playedStudio && this.options.allowBrowserFallback) {
        await this.playBrowserPtBr(turn);
      } else if (!playedDirect && !playedOffline && !playedStudio) {
        // 100% offline sem voz robótica: mantém legenda editorial legível no ritmo natural da cabine
        await new Promise<void>((resolve) => window.setTimeout(resolve, 1400));
      }
    } finally {
      this.mixer.setVoiceDucking(false);
      this.options.onTurnEnd?.(turn);
      this.isSpeaking = false;
      this.activeTurnPriority = null;
      if (!this.muted && this.queue.length > 0) {
        window.setTimeout(() => {
          void this.flush();
        }, turn.handoffGapMs);
      }
    }
  }

  private tryPlayDirectAudioUrl(url: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      if (typeof window === 'undefined') {
        resolve(false);
        return;
      }
      const audio = new Audio(url);
      audio.volume = this.mixer.getBusVolume('vozes');
      this.activeAudio = audio;
      audio.onended = () => {
        if (this.activeAudio === audio) this.activeAudio = null;
        resolve(true);
      };
      audio.onerror = () => {
        if (this.activeAudio === audio) this.activeAudio = null;
        resolve(false);
      };
      void audio.play().catch(() => {
        if (this.activeAudio === audio) this.activeAudio = null;
        resolve(false);
      });
    });
  }

  private async ensureOfflineManifest(): Promise<OfflineNarrationManifest | null> {
    if (this.offlineManifestLoaded) return this.offlineManifest;
    this.offlineManifestLoaded = true;
    if (!this.options.offlineManifestUrl || typeof window === 'undefined') return null;
    try {
      const res = await fetch(this.options.offlineManifestUrl, { cache: 'no-cache' });
      if (!res.ok) return null;
      const parsed = (await res.json()) as OfflineNarrationManifest;
      this.offlineManifest = parsed;
      return parsed;
    } catch {
      return null;
    }
  }

  private async tryPlayOfflineClip(turn: QueuedSpeechTurn): Promise<boolean> {
    const manifest = await this.ensureOfflineManifest();
    const clips = manifest?.clips;
    if (!clips) return false;

    const basePath = manifest.basePath ?? '/assets/audio/narration/';
    const lookupKeys = [
      turn.eventType ? `${turn.eventType}:${turn.voiceRole}` : '',
      turn.eventType ?? '',
      turn.broadcastState ?? '',
    ].filter(Boolean);

    let candidates: string[] = [];
    let matchedKey = '';
    for (const key of lookupKeys) {
      const list = clips[key];
      if (Array.isArray(list) && list.length > 0) {
        candidates = list;
        matchedKey = key;
        break;
      }
    }
    if (candidates.length === 0) return false;

    const lastPicked = this.lastOfflineClipByKey.get(matchedKey);
    const filtered = candidates.length > 1 ? candidates.filter((c) => c !== lastPicked) : candidates;
    const chosen = filtered[Math.floor(Math.random() * filtered.length)] ?? candidates[0];
    this.lastOfflineClipByKey.set(matchedKey, chosen);

    const url = chosen.startsWith('/') || chosen.startsWith('http') ? chosen : `${basePath}${chosen}`;
    return await new Promise<boolean>((resolve) => {
      const audio = new Audio(url);
      audio.volume = this.mixer.getBusVolume('vozes');
      this.activeAudio = audio;
      audio.onended = () => {
        this.activeAudio = null;
        resolve(true);
      };
      audio.onerror = () => {
        this.activeAudio = null;
        resolve(false);
      };
      void audio.play().catch(() => resolve(false));
    });
  }

  private async tryPlayStudioTts(turn: QueuedSpeechTurn): Promise<boolean> {
    if (!this.options.ttsEndpoint) return false;
    const cacheKey = `${turn.voiceRole}::${turn.broadcastState ?? 'auto'}::${turn.voiceSeed ?? 'Charon'}::${turn.text}`;
    try {
      let dataUrl = this.audioCache.get(cacheKey);
      if (!dataUrl) {
        const res = await fetch(this.options.ttsEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: turn.text,
            voiceRole: turn.voiceRole,
            emotionScore: turn.emotionScore,
            broadcastState: turn.broadcastState,
            voiceSeed: turn.voiceSeed,
          }),
        });
        if (res.status === 503 || res.status === 404) {
          this.studioTtsUnavailable = true;
          this.options.onStudioTtsStatus?.(false);
          return false;
        }
        if (!res.ok) return false;
        this.options.onStudioTtsStatus?.(true);
        const payload = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!payload.audioBase64) return false;
        dataUrl = `data:${payload.mimeType || 'audio/wav'};base64,${payload.audioBase64}`;
        if (this.audioCache.size > 150) {
          const firstKey = this.audioCache.keys().next().value;
          if (firstKey) this.audioCache.delete(firstKey);
        }
        this.audioCache.set(cacheKey, dataUrl);
      }

      return await new Promise<boolean>((resolve) => {
        const audio = new Audio(dataUrl);
        audio.volume = this.mixer.getBusVolume('vozes');
        this.activeAudio = audio;
        audio.onended = () => {
          this.activeAudio = null;
          resolve(true);
        };
        audio.onerror = () => {
          this.activeAudio = null;
          resolve(false);
        };
        void audio.play().catch(() => resolve(false));
      });
    } catch {
      return false;
    }
  }

  private playBrowserPtBr(turn: QueuedSpeechTurn): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      const u = new SpeechSynthesisUtterance(turn.text);
      u.lang = 'pt-BR';
      u.volume = this.mixer.getBusVolume('vozes');
      const baseRate = Math.max(0.88, Math.min(1.26, turn.wpm / 150));
      u.rate = baseRate;
      u.pitch =
        turn.voiceRole === 'narrador_principal'
          ? 1.04
          : turn.voiceRole === 'comentarista_tatico'
            ? 0.9
            : turn.voiceRole === 'reporter_torcida'
              ? 1.12
              : 0.96;

      const voices = window.speechSynthesis.getVoices();
      const ptBrVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt-br'));
      if (ptBrVoice) u.voice = ptBrVoice;

      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    });
  }
}
