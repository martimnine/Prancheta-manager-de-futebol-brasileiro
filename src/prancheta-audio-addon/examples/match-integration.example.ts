import soundUniverseData from '../data/sound-universe.json';
import { createPranchetaAudioAddon } from '../runtime';
import type { SoundUniverseData } from '../runtime/PranchetaCommentaryEngine';

/**
 * Exemplo mínimo (25 linhas) mostrando como plugar o Addon no loop de partida do Prancheta.
 * Pasta instalada: prancheta-audio-addon/
 */
export const pranchetaAudio = createPranchetaAudioAddon({
  universe: soundUniverseData as unknown as SoundUniverseData,
  // Opcional: descomente se ativar server/pranchetaTtsRoute.ts para voz de estúdio Gemini TTS
  // ttsEndpoint: '/api/prancheta/tts',
  onSubtitle: (turn) => {
    console.log(`[${turn.speakerName}] ${turn.text}`);
  },
  onCrowdChange: (crowd) => {
    console.log(`[Torcida] ${crowd.estadoDominante} (${crowd.decibeisEstimados} dB)`);
  },
});

// 1. Chamar no clique do botão "Iniciar Partida"
export function onMatchStart(homeClubName: string, awayClubName: string) {
  pranchetaAudio.unlockAudio();
  pranchetaAudio.startMatch({
    homeClubName,
    awayClubName,
    importance: 'classico',
    weather: 'clear',
    attendancePct: 92,
  });
  pranchetaAudio.emitEvent({
    type: 'saida_de_bola',
    minute: 1,
    scoreHome: 0,
    scoreAway: 0,
    teamSide: 'home',
  });
}

// 2. Chamar a cada minuto simulado
export function onSimulationMinute(minute: number, scoreHome: number, scoreAway: number) {
  pranchetaAudio.updateTelemetry({ minute, scoreHome, scoreAway });
}

// 3. Chamar quando acontecer qualquer evento no motor tático (gol, defesa_dificil, bola_na_trave, falta, etc.)
export function onGoalScored(minute: number, scoreHome: number, scoreAway: number, scorer: string) {
  pranchetaAudio.emitEvent({
    type: minute >= 90 ? 'gol_acrescimos' : 'gol',
    minute,
    scoreHome,
    scoreAway,
    teamSide: 'home',
    playerName: scorer,
    ballX: 0.85,
  });
}

// 4. Chamar no apito final
export function onFullTime(scoreHome: number, scoreAway: number) {
  pranchetaAudio.endMatch({ scoreHome, scoreAway });
}
