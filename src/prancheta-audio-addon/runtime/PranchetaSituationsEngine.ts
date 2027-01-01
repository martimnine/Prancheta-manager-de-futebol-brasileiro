import studioSituationsJson from '../data/studio-situations.json';
import type { QueuedSpeechTurn } from './PranchetaVoicePlayer';

export interface StudioSituationCue {
  id: string;
  triggerCode: string;
  voiceRole: QueuedSpeechTurn['voiceRole'];
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  audioUrl: string;
  ptBrScript: string;
  cooldownSec: number;
}

export interface LiveSituationContext {
  matchId: string;
  minute: number;
  scoreHome: number;
  scoreAway: number;
  isDerby?: boolean;
  isCup?: boolean;
  isKnockout?: boolean;
  isContinental?: boolean;
  isFullTime?: boolean;
  decidedTitle?: boolean;
  weather?: 'clear' | 'rain' | 'wind';
  homeMentality?: string;
  homePressing?: string;
  avgStamina?: number;
  seasonRound?: number;
  homeTablePosition?: number;
  changedFormationAtHalftime?: boolean;
  hadVarOrPenalty?: boolean;
}

const SPEAKER_BY_ROLE: Record<QueuedSpeechTurn['voiceRole'], string> = {
  narrador_principal: 'Ricardo "Rico" Mendes',
  comentarista_tatico: 'Caio Peixoto',
  reporter_campo: 'Lucas Ferraz',
  reporter_torcida: 'Marina Costa',
  apresentador_pos_jogo: 'Eduardo Tavares',
};

const STUDIO_CUES = studioSituationsJson as StudioSituationCue[];
const CUE_BY_CODE = new Map(STUDIO_CUES.map((c) => [c.triggerCode, c]));

export class PranchetaSituationsEngine {
  private firedByMatch = new Set<string>();
  private lastFiredMinuteByMatch = new Map<string, number>();

  public resetMatch(matchId: string): void {
    for (const key of Array.from(this.firedByMatch)) {
      if (key.startsWith(`${matchId}::`)) {
        this.firedByMatch.delete(key);
      }
    }
    this.lastFiredMinuteByMatch.delete(matchId);
  }

  public evaluate(ctx: LiveSituationContext): QueuedSpeechTurn | null {
    const lastMin = this.lastFiredMinuteByMatch.get(ctx.matchId) ?? -20;
    const isUrgent = Boolean(ctx.isFullTime || ctx.hadVarOrPenalty || ctx.changedFormationAtHalftime);
    if (!isUrgent && ctx.minute - lastMin < 11) {
      return null;
    }

    const candidates: string[] = [];

    if (ctx.isFullTime) {
      if (ctx.decidedTitle) candidates.push('POST_MATCH_TITLE_WRAP');
      else if (ctx.scoreHome > ctx.scoreAway) candidates.push('POST_MATCH_DOMINANT_WIN');
      else if (ctx.scoreAway > ctx.scoreHome) candidates.push('POST_MATCH_HOME_UPSET_LOSS');
      else candidates.push('STADIUM_TABOO_BROKEN');
    } else {
      // Abertura do 1º tempo (1' - 12'): narrador principal / clima do jogo
      if (ctx.minute >= 1 && ctx.minute <= 12) {
        if (ctx.isContinental && ctx.isKnockout) candidates.push('CONTINENTAL_KNOCKOUT_NIGHT');
        if (ctx.isDerby) candidates.push('DERBY_HOT_CLIMATE');
        if ((ctx.homeTablePosition ?? 10) >= 17 && (ctx.seasonRound ?? 1) >= 25) {
          candidates.push('TEAM_RELEGATION_DRAMA');
        }
        candidates.push('TEAM_UNBEATEN_STREAK', 'STAR_SIGNING_DEBUT', 'NEW_MANAGER_DEBUT');
      }

      // Pênalti / VAR imediato
      if (ctx.hadVarOrPenalty) {
        candidates.push('VAR_CONTROVERSY_ANALYSIS', 'PENALTY_SHOOTOUT_TENSION');
      }

      // Meio do 1º tempo (14' - 30'): leitura tática do comentarista e narrador
      if (ctx.minute >= 14 && ctx.minute <= 30) {
        if (ctx.weather === 'rain') candidates.push('HEAVY_RAIN_PITCH_IMPACT');
        if (ctx.homePressing === 'alta') candidates.push('HIGH_PRESS_ANALYSIS');
        candidates.push('HIGH_PRESS_ANALYSIS', 'MIDFIELD_DISCONNECTED_CRITIQUE', 'YOUTH_ACADEMY_SPOTLIGHT');
      }

      // Reta final do 1º tempo (31' - 44')
      if (ctx.minute >= 31 && ctx.minute <= 44) {
        if (ctx.scoreAway > ctx.scoreHome) candidates.push('TEAM_CRISIS_COACH_PRESSURE');
        candidates.push('EX_PLAYER_FACING_OLD_CLUB', 'ROTATED_SQUAD_PRIORITIZING_CUP', 'MIDFIELD_DISCONNECTED_CRITIQUE');
      }

      // Volta do intervalo (46' - 56')
      if (ctx.minute >= 46 && ctx.minute <= 56) {
        if (ctx.changedFormationAtHalftime) candidates.push('TACTICAL_HALFTIME_ADJUSTMENT');
        candidates.push('TACTICAL_HALFTIME_ADJUSTMENT', 'HIGH_PRESS_ANALYSIS');
      }

      // Segundo tempo (57' - 76'): reação da torcida, desgaste e postura
      if (ctx.minute >= 57 && ctx.minute <= 76) {
        if (ctx.scoreAway - ctx.scoreHome >= 2) candidates.push('CROWD_PROTEST_BOARD');
        else if (ctx.scoreAway > ctx.scoreHome) candidates.push('CROWD_BELIEVING_COMEBACK');
        if (ctx.homeMentality === 'defensivo') candidates.push('PARK_THE_BUS_ANALYSIS');
        if ((ctx.avgStamina ?? 100) <= 72) candidates.push('LATE_FATIGUE_CRAMPS');
        candidates.push('CROWD_BELIEVING_COMEBACK', 'LATE_FATIGUE_CRAMPS', 'PARK_THE_BUS_ANALYSIS');
      }

      // Reta final dramática (77' - 89')
      if (ctx.minute >= 77 && ctx.minute <= 89) {
        if (ctx.scoreHome > ctx.scoreAway) candidates.push('TIME_WASTING_STOPPAGE', 'PARK_THE_BUS_ANALYSIS');
        else if (ctx.scoreAway > ctx.scoreHome) candidates.push('CROWD_PROTEST_BOARD', 'CROWD_BELIEVING_COMEBACK');
        else candidates.push('TEAM_PROMOTION_PUSH', 'PENALTY_SHOOTOUT_TENSION', 'EXTRA_TIME_FATIGUE');
        candidates.push('TIME_WASTING_STOPPAGE', 'LATE_FATIGUE_CRAMPS');
      }
    }

    for (const code of candidates) {
      const cue = CUE_BY_CODE.get(code);
      if (!cue) continue;
      const fireKey = `${ctx.matchId}::${cue.id}`;
      if (this.firedByMatch.has(fireKey)) continue;
      this.firedByMatch.add(fireKey);
      this.lastFiredMinuteByMatch.set(ctx.matchId, ctx.minute);

      return {
        id: `studio_${cue.id}_${Date.now()}`,
        voiceRole: cue.voiceRole,
        speakerName: SPEAKER_BY_ROLE[cue.voiceRole] ?? 'Ricardo "Rico" Mendes',
        text: cue.ptBrScript,
        priority: cue.priority,
        emotionScore: cue.priority === 'P0' ? 92 : cue.priority === 'P1' ? 78 : 62,
        wpm: 152,
        handoffGapMs: 420,
        directAudioUrl: cue.audioUrl,
      };
    }

    return null;
  }
}
