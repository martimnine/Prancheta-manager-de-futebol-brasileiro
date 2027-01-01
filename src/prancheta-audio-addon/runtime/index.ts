import { PranchetaCareerMemory } from './PranchetaCareerMemory';
import {
  PranchetaCommentaryEngine,
  type LiveMatchEventInput,
  type SoundUniverseData,
} from './PranchetaCommentaryEngine';
import { PranchetaCrowdEngine, type CrowdStateSnapshot } from './PranchetaCrowdEngine';
import {
  PranchetaSituationsEngine,
  type LiveSituationContext,
} from './PranchetaSituationsEngine';
import { PranchetaSoundMixer, type AudioBusName } from './PranchetaSoundMixer';
import { PranchetaVoicePlayer, type QueuedSpeechTurn } from './PranchetaVoicePlayer';

export interface StartMatchConfig {
  homeClubName: string;
  awayClubName: string;
  stadium?: string;
  capacity?: number;
  isRival?: boolean;
  canticos?: string[];
  competition?: string;
  importance?: 'normal' | 'classico' | 'final' | 'rebaixamento';
  weather?: 'clear' | 'rain' | 'wind';
  attendancePct?: number;
}

export interface LiveTelemetryUpdate {
  minute: number;
  scoreHome: number;
  scoreAway: number;
  homePerformance?: number;
  seasonPhase?: 'inicio' | 'meio' | 'reta_final' | 'decisao';
}

export interface PranchetaAddonOptions {
  universe: SoundUniverseData;
  /** Optional offline manifest URL for 100% offline pre-recorded broadcast clips */
  offlineManifestUrl?: string;
  /** Optional Express endpoint from server/pranchetaTtsRoute.ts for Gemini studio voices */
  ttsEndpoint?: string;
  /** Keep false to never fall back to robotic browser SpeechSynthesis */
  allowBrowserFallback?: boolean;
  onSubtitle?: (turn: QueuedSpeechTurn) => void;
  onCrowdChange?: (crowd: CrowdStateSnapshot) => void;
}

export function createPranchetaAudioAddon(options: PranchetaAddonOptions) {
  const mixer = new PranchetaSoundMixer();
  const memory = new PranchetaCareerMemory(options.universe.memory_database);
  const crowdEngine = new PranchetaCrowdEngine();
  const situationsEngine = new PranchetaSituationsEngine();
  const commentaryEngine = new PranchetaCommentaryEngine(options.universe, memory);
  const voicePlayer = new PranchetaVoicePlayer(mixer, {
    offlineManifestUrl: options.offlineManifestUrl,
    ttsEndpoint: options.ttsEndpoint,
    allowBrowserFallback: options.allowBrowserFallback ?? false,
    onTurnStart: (turn) => options.onSubtitle?.(turn),
  });

  let activeMatch = {
    homeClubName: 'Mandante',
    awayClubName: 'Visitante',
    homeNickname: 'Mandante',
    awayNickname: 'Visitante',
    stadium: 'Estádio Municipal',
    capacity: 45000,
    canticos: ['Vamos pra cima!'],
    competition: options.universe.championship_name,
    importance: 'normal' as 'normal' | 'classico' | 'final' | 'rebaixamento',
    rivalry: 55,
    crowdPressure: 62,
  };

  const findClub = (name: string) =>
    options.universe.context_database.clubs.find(
      (c) => c.nomeClube.toLowerCase() === name.toLowerCase()
    );

  return {
    /** Call once on first user click (Start Match / Enable Audio button) */
    unlockAudio(): boolean {
      return mixer.unlock();
    },

    /** Starts stadium atmosphere, anthem/walkout and match context */
    startMatch(config: StartMatchConfig): void {
      mixer.unlock();
      const home = findClub(config.homeClubName);
      const away = findClub(config.awayClubName);
      const isRival =
        typeof config.isRival === 'boolean'
          ? config.isRival
          : Boolean(
              home?.rivalidades.some((r) => r.toLowerCase() === config.awayClubName.toLowerCase())
            );

      activeMatch = {
        homeClubName: home?.nomeClube ?? config.homeClubName,
        awayClubName: away?.nomeClube ?? config.awayClubName,
        homeNickname: home?.apelido ?? config.homeClubName,
        awayNickname: away?.apelido ?? config.awayClubName,
        stadium: config.stadium ?? home?.estadio ?? `Estádio do ${config.homeClubName}`,
        capacity: config.capacity ?? home?.capacidade ?? 42000,
        canticos:
          config.canticos && config.canticos.length > 0
            ? config.canticos
            : home?.canticos ?? [`Vamos ${config.homeClubName}!`, `Pra cima deles, ${config.homeClubName}!`],
        competition: config.competition ?? options.universe.championship_name,
        importance: config.importance ?? (isRival ? 'classico' : 'normal'),
        rivalry: isRival ? 92 : 52,
        crowdPressure: (config.attendancePct ?? 85) >= 80 ? 74 : 46,
      };

      mixer.setWeather(config.weather ?? 'clear');
      mixer.resumeAmbience();
      mixer.playPreset('crowd_chant', 0);
      mixer.playPreset('crowd_drums', 0);
      mixer.updateCrowdIntensity(activeMatch.crowdPressure, 58);
    },

    /** Feed minute/score updates during simulation so crowd pressure reacts continuously */
    updateTelemetry(update: LiveTelemetryUpdate): CrowdStateSnapshot {
      const resultado =
        update.scoreHome > update.scoreAway
          ? 'vencendo'
          : update.scoreHome < update.scoreAway
            ? 'perdendo'
            : 'empatando';

      const snapshot = crowdEngine.evaluate(
        {
          resultado,
          minuto: update.minute,
          importancia: activeMatch.importance,
          rivalidade: activeMatch.rivalry,
          desempenhoTime: update.homePerformance ?? 60,
          momentoTemporada: update.seasonPhase ?? 'meio',
        },
        {
          apelido: activeMatch.homeNickname,
          capacidade: activeMatch.capacity,
          canticos: activeMatch.canticos,
        }
      );

      activeMatch.crowdPressure = snapshot.nivelPressao;
      mixer.updateCrowdIntensity(snapshot.nivelPressao, snapshot.nivelTensao);
      if (snapshot.arquibancadaGrito) {
        mixer.playPreset('player_shout', (Math.random() - 0.5) * 1.4);
      }
      options.onCrowdChange?.(snapshot);
      return snapshot;
    },

    /** Avalia e dispara automaticamente um dos 28 áudios de estúdio WAV conforme o contexto tático/temporada */
    evaluateSituations(ctx: LiveSituationContext): QueuedSpeechTurn | null {
      const turn = situationsEngine.evaluate(ctx);
      if (turn) {
        voicePlayer.enqueue([turn]);
      }
      return turn;
    },

    resetSituations(matchId: string): void {
      situationsEngine.resetMatch(matchId);
    },

    /** Emit any of the 22 match events — plays pitch SFX + stadium reaction + sequential 5-voice commentary */
    emitEvent(event: LiveMatchEventInput): QueuedSpeechTurn[] {
      const isHomeConcededGoal = event.teamSide === 'away' && (event.type === 'gol' || event.type === 'gol_acrescimos' || event.type === 'virada');
      const presets = commentaryEngine.getFoleyPresetsForEvent(event.type, isHomeConcededGoal);
      presets.forEach((preset, idx) => {
        window.setTimeout(() => mixer.playPreset(preset, event.ballX ?? 0), idx * 90);
      });

      const turns = commentaryEngine.buildTurns(event, activeMatch);
      if (turns.length > 0) {
        voicePlayer.enqueue(turns);
      }
      return turns;
    },

    /** Call on full-time whistle to play closing commentary and persist career memory */
    endMatch(result: {
      scoreHome: number;
      scoreAway: number;
      outcomeType?: 'empate' | 'classificacao' | 'eliminacao' | 'titulo' | 'rebaixamento' | 'acesso';
    }): void {
      memory.recordCompletedMatch({
        homeClub: activeMatch.homeClubName,
        awayClub: activeMatch.awayClubName,
        scoreHome: result.scoreHome,
        scoreAway: result.scoreAway,
        competition: activeMatch.competition,
      });

      if (result.outcomeType) {
        this.emitEvent({
          type: result.outcomeType,
          minute: 90,
          scoreHome: result.scoreHome,
          scoreAway: result.scoreAway,
          teamSide: result.scoreHome >= result.scoreAway ? 'home' : 'away',
        });
      } else {
        mixer.playPreset('whistle', 0);
      }
      // Corta imediatamente o som ambiente de arquibancada ao encerrar a partida
      mixer.pauseAmbience();
    },

    setMuted(muted: boolean): void {
      mixer.setMuted(muted);
      voicePlayer.setMuted(muted);
    },

    stopSpeech(): void {
      voicePlayer.interruptAll();
    },

    pauseAmbience(): void {
      mixer.pauseAmbience();
    },

    resumeAmbience(): void {
      mixer.resumeAmbience();
    },

    setBusVolume(bus: AudioBusName, volume01: number): void {
      mixer.setBusVolume(bus, volume01);
      if (bus === 'vozes') {
        voicePlayer.setVolume(volume01);
      }
    },

    destroy(): void {
      voicePlayer.interruptAll();
      mixer.destroy();
    },
  };
}
