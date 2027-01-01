import soundUniverseData from '../prancheta-audio-addon/data/sound-universe.json';
import { createPranchetaAudioAddon } from '../prancheta-audio-addon/runtime';
import type {
  MatchEventType,
  SoundUniverseData,
} from '../prancheta-audio-addon/runtime/PranchetaCommentaryEngine';
import type { CrowdStateSnapshot } from '../prancheta-audio-addon/runtime/PranchetaCrowdEngine';
import type { QueuedSpeechTurn } from '../prancheta-audio-addon/runtime/PranchetaVoicePlayer';
import type { MatchEvent } from '../game/types';

export interface BroadcastSubtitleState {
  speakerName: string;
  voiceRole: QueuedSpeechTurn['voiceRole'];
  text: string;
  emotionScore: number;
  updatedAt: number;
}

type SubtitleListener = (subtitle: BroadcastSubtitleState | null) => void;
type CrowdListener = (crowd: CrowdStateSnapshot | null) => void;

const subtitleListeners = new Set<SubtitleListener>();
const crowdListeners = new Set<CrowdListener>();
let lastSubtitle: BroadcastSubtitleState | null = null;
let lastCrowd: CrowdStateSnapshot | null = null;

function notifySubtitle(turn: QueuedSpeechTurn | null): void {
  lastSubtitle = turn
    ? {
        speakerName: turn.speakerName,
        voiceRole: turn.voiceRole,
        text: turn.text,
        emotionScore: turn.emotionScore,
        updatedAt: Date.now(),
      }
    : null;
  subtitleListeners.forEach((listener) => listener(lastSubtitle));
}

function notifyCrowd(crowd: CrowdStateSnapshot | null): void {
  lastCrowd = crowd;
  crowdListeners.forEach((listener) => listener(lastCrowd));
}

export const pranchetaBroadcastAddon = createPranchetaAudioAddon({
  universe: soundUniverseData as unknown as SoundUniverseData,
  offlineManifestUrl: '/assets/audio/narration/manifest.json',
  allowBrowserFallback: false,
  onSubtitle: (turn) => notifySubtitle(turn),
  onCrowdChange: (crowd) => notifyCrowd(crowd),
});

export function subscribeBroadcastSubtitle(listener: SubtitleListener): () => void {
  subtitleListeners.add(listener);
  listener(lastSubtitle);
  return () => {
    subtitleListeners.delete(listener);
  };
}

export function subscribeBroadcastCrowd(listener: CrowdListener): () => void {
  crowdListeners.add(listener);
  listener(lastCrowd);
  return () => {
    crowdListeners.delete(listener);
  };
}

export function clearBroadcastDisplay(): void {
  notifySubtitle(null);
  notifyCrowd(null);
}

/**
 * Mapeia os eventos reais do motor de partida do Prancheta para os 22 tipos
 * do Prancheta Audio Addon (narração, foley e reação de torcida).
 */
export function mapPranchetaEventToAddonType(
  ev: MatchEvent,
  context: {
    scoreHome: number;
    scoreAway: number;
    prevScoreHome: number;
    prevScoreAway: number;
    isHomeSide: boolean;
    hadFirstAttack: boolean;
  }
): MatchEventType | null {
  const txt = (ev.text ?? '').toLowerCase();

  if (ev.type === 'goal') {
    if (ev.minute >= 88) return 'gol_acrescimos';
    const wasTrailing = context.isHomeSide
      ? context.prevScoreHome < context.prevScoreAway
      : context.prevScoreAway < context.prevScoreHome;
    const isNowLeading = context.isHomeSide
      ? context.scoreHome > context.scoreAway
      : context.scoreAway > context.scoreHome;
    if (wasTrailing && isNowLeading) return 'virada';
    return 'gol';
  }

  if (ev.type === 'penalty') {
    if (/gol|converte|marca|balança|rede/i.test(txt)) {
      return ev.minute >= 88 ? 'gol_acrescimos' : 'gol';
    }
    if (/defend|espalm|pega|milagre|salva/i.test(txt)) return 'defesa_dificil';
    if (/trave|poste|travessão/i.test(txt)) return 'bola_na_trave';
    return 'falta';
  }

  if (ev.type === 'red') return 'cartao_vermelho';
  if (ev.type === 'yellow') return 'cartao_amarelo';
  if (ev.type === 'injury') return 'lesao';
  if (ev.type === 'sub') return 'substituicao';

  if (ev.type === 'chance') {
    if (/trave|travessão|poste/i.test(txt)) return 'bola_na_trave';
    if (/defesa|espalm|milagre|goleiro|salva/i.test(txt)) return 'defesa_dificil';
    if (/contra-ataque|contra ataque|velocidade|transição/i.test(txt)) return 'contra_ataque';
    if (/escanteio/i.test(txt)) return 'escanteio';
    if (/falta|infração/i.test(txt)) return 'falta';
    if (!context.hadFirstAttack && ev.minute <= 12) return 'primeiro_ataque';
    if (/finaliza|chute|bomba|cabeçada|arremate/i.test(txt)) return 'finalizacao';
    return 'ataque_perigoso';
  }

  if (/escanteio/i.test(txt)) return 'escanteio';
  if (/falta/i.test(txt)) return 'falta';
  if (/trave|travessão/i.test(txt)) return 'bola_na_trave';
  if (/defesa|espalm|milagre/i.test(txt)) return 'defesa_dificil';
  if (/contra-ataque|contra ataque/i.test(txt)) return 'contra_ataque';

  return null;
}

export function resolveVoiceRoleBadge(role: QueuedSpeechTurn['voiceRole']): string {
  switch (role) {
    case 'narrador_principal':
      return 'NARRAÇÃO';
    case 'comentarista_tatico':
      return 'COMENTÁRIO';
    case 'reporter_campo':
      return 'CAMPO';
    case 'reporter_torcida':
      return 'ARQUIBANCADA';
    case 'apresentador_pos_jogo':
      return 'PÓS-JOGO';
  }
}
