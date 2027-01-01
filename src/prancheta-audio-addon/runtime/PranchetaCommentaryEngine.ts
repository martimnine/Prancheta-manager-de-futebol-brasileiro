import type { PranchetaCareerMemory } from './PranchetaCareerMemory';
import type { SoundPresetId } from './PranchetaSoundMixer';
import type { QueuedSpeechTurn } from './PranchetaVoicePlayer';

export type MatchEventType =
  | 'saida_de_bola'
  | 'primeiro_ataque'
  | 'ataque_perigoso'
  | 'contra_ataque'
  | 'finalizacao'
  | 'defesa_dificil'
  | 'bola_na_trave'
  | 'escanteio'
  | 'falta'
  | 'cartao_amarelo'
  | 'cartao_vermelho'
  | 'substituicao'
  | 'lesao'
  | 'gol'
  | 'gol_acrescimos'
  | 'virada'
  | 'empate'
  | 'classificacao'
  | 'eliminacao'
  | 'titulo'
  | 'rebaixamento'
  | 'acesso';

export interface LiveMatchEventInput {
  type: MatchEventType;
  minute: number;
  scoreHome: number;
  scoreAway: number;
  teamSide: 'home' | 'away';
  playerName?: string;
  secondaryPlayerName?: string;
  ballX?: number; // -1 (left) to +1 (right)
}

export interface SoundUniverseData {
  championship_name: string;
  events_database: Array<{
    id: string;
    nome: string;
    prioridade: 'P0' | 'P1' | 'P2' | 'P3';
    intensidadeBase: number;
    vozPrincipal: QueuedSpeechTurn['voiceRole'];
    vozSecundaria: QueuedSpeechTurn['voiceRole'] | null;
    cooldownSegundos: number;
  }>;
  context_database: {
    clubs: Array<{
      id: string;
      nomeClube: string;
      apelido: string;
      estadio: string;
      capacidade: number;
      rivalidades: string[];
      canticos: string[];
      hinoResumo: string;
    }>;
  };
  phrases_database: Array<{
    phrase_id: string;
    event_id: string;
    voice_role: QueuedSpeechTurn['voiceRole'];
    club_ref: string;
    template_pt_br: string;
  }>;
  voice_configuration: Array<{
    id: QueuedSpeechTurn['voiceRole'];
    titulo: string;
    nomeFicticio: string;
    velocidadeWpm: number;
    emocaoBase: number;
  }>;
  memory_database: Array<{
    id: string;
    tipo: string;
    rotuloTipo: string;
    fato: string;
    fraseProceduralExemplo: string;
  }>;
}

const EVENT_FOLEY_MAP: Partial<Record<MatchEventType, SoundPresetId[]>> = {
  saida_de_bola: ['whistle', 'crowd_roar'],
  primeiro_ataque: ['pass_soft'],
  ataque_perigoso: ['pass_soft', 'crowd_tension'],
  contra_ataque: ['kick_hard', 'crowd_tension'],
  finalizacao: ['kick_hard'],
  defesa_dificil: ['kick_hard', 'tackle', 'crowd_applause'],
  bola_na_trave: ['kick_hard', 'woodwork', 'crowd_tension'],
  escanteio: ['crowd_applause'],
  falta: ['whistle', 'tackle', 'crowd_boo'],
  cartao_amarelo: ['whistle', 'crowd_boo'],
  cartao_vermelho: ['whistle', 'crowd_boo'],
  substituicao: ['crowd_applause'],
  lesao: ['whistle'],
  gol: ['kick_hard', 'net_swish', 'crowd_roar', 'crowd_drums'],
  gol_acrescimos: ['kick_hard', 'net_swish', 'crowd_roar', 'crowd_drums'],
  virada: ['kick_hard', 'net_swish', 'crowd_roar', 'crowd_drums'],
  empate: ['whistle', 'crowd_chant'],
  classificacao: ['whistle', 'crowd_roar', 'crowd_chant'],
  eliminacao: ['whistle', 'crowd_silence'],
  titulo: ['whistle', 'crowd_roar', 'crowd_chant', 'crowd_drums'],
  rebaixamento: ['whistle', 'crowd_silence'],
  acesso: ['whistle', 'crowd_roar', 'crowd_chant'],
};

const OPENINGS_BY_TIER: Record<'calm' | 'tense' | 'climax', string[]> = {
  calm: ['Trabalha a bola', 'Olha a movimentação', 'Acompanha comigo', 'Constrói com calma'],
  tense: ['Atenção agora!', 'Sobe o ritmo!', 'Chega com perigo!', 'A arquibancada levanta!'],
  climax: ['GOOOOL!', 'INACREDITÁVEL!', 'EXPLODE O ESTÁDIO!', 'QUE MOMENTO GIGANTE!'],
};

export class PranchetaCommentaryEngine {
  private universe: SoundUniverseData;
  private memory: PranchetaCareerMemory;
  private lastEventTimestamps = new Map<string, number>();
  private recentPhraseIds: string[] = [];
  private recentOpenings: string[] = [];

  constructor(universe: SoundUniverseData, memory: PranchetaCareerMemory) {
    this.universe = universe;
    this.memory = memory;
  }

  public getFoleyPresetsForEvent(type: MatchEventType, isHomeConcededGoal: boolean): SoundPresetId[] {
    if (isHomeConcededGoal && (type === 'gol' || type === 'gol_acrescimos' || type === 'virada')) {
      return ['kick_hard', 'net_swish', 'crowd_silence'];
    }
    return EVENT_FOLEY_MAP[type] ?? [];
  }

  public buildTurns(
    event: LiveMatchEventInput,
    matchMeta: {
      homeClubName: string;
      awayClubName: string;
      stadium: string;
      homeNickname: string;
      awayNickname: string;
      competition: string;
      crowdPressure: number;
    }
  ): QueuedSpeechTurn[] {
    const spec = this.universe.events_database.find((e) => e.id === event.type);
    if (!spec) return [];

    // Enforce cooldown for non-P0 events
    const now = Date.now();
    const lastFired = this.lastEventTimestamps.get(event.type) ?? 0;
    if (spec.prioridade !== 'P0' && now - lastFired < spec.cooldownSegundos * 1000) {
      return [];
    }
    this.lastEventTimestamps.set(event.type, now);

    const scoreDiff = Math.abs(event.scoreHome - event.scoreAway);
    const minuteBoost = event.minute >= 80 ? 14 : event.minute >= 65 ? 8 : 0;
    const closenessBoost = scoreDiff <= 1 ? 10 : 0;
    const emotionScore = Math.max(
      25,
      Math.min(100, Math.round(spec.intensidadeBase + minuteBoost + closenessBoost))
    );

    const primaryVoice =
      this.universe.voice_configuration.find((v) => v.id === spec.vozPrincipal) ??
      this.universe.voice_configuration[0];

    const activeClubName = event.teamSide === 'home' ? matchMeta.homeClubName : matchMeta.awayClubName;
    const activeNickname = event.teamSide === 'home' ? matchMeta.homeNickname : matchMeta.awayNickname;
    const player = event.playerName || 'o camisa 10';

    // Select phrase template with anti-repetition filter
    const matchingTemplates = this.universe.phrases_database.filter(
      (p) => p.event_id === event.type && !this.recentPhraseIds.includes(p.phrase_id)
    );
    const picked =
      matchingTemplates[Math.floor(Math.random() * matchingTemplates.length)] ??
      this.universe.phrases_database.find((p) => p.event_id === event.type);

    if (picked) {
      this.recentPhraseIds.push(picked.phrase_id);
      if (this.recentPhraseIds.length > 24) this.recentPhraseIds.shift();
    }

    const tier = emotionScore >= 88 ? 'climax' : emotionScore >= 64 ? 'tense' : 'calm';
    const openingPool = OPENINGS_BY_TIER[tier].filter((o) => !this.recentOpenings.includes(o));
    const opening = (openingPool[0] ?? OPENINGS_BY_TIER[tier][0]);
    this.recentOpenings.push(opening);
    if (this.recentOpenings.length > 6) this.recentOpenings.shift();

    let primaryText = picked
      ? picked.template_pt_br
          .replace(/{jogador}/g, player)
          .replace(/{minuto}/g, String(event.minute))
          .replace(/{pressao_torcida}/g, String(matchMeta.crowdPressure))
          .replace(/{moral}/g, '82')
      : `${opening} ${player} aparece pelo ${activeNickname} aos ${event.minute} minutos no ${matchMeta.stadium}! Placar: ${matchMeta.homeClubName} ${event.scoreHome} a ${event.scoreAway} ${matchMeta.awayClubName}.`;

    if (event.type === 'gol' || event.type === 'gol_acrescimos' || event.type === 'virada') {
      primaryText = `${opening} É do ${activeClubName}! ${player} balança a rede aos ${event.minute} minutos no ${matchMeta.stadium}! ${matchMeta.homeClubName} ${event.scoreHome}, ${matchMeta.awayClubName} ${event.scoreAway}!`;
    }

    const primaryBroadcastState =
      event.type === 'gol' || event.type === 'gol_acrescimos' || event.type === 'virada'
        ? 'goal'
        : event.type === 'titulo' || event.type === 'classificacao' || event.type === 'eliminacao' || event.type === 'rebaixamento' || event.type === 'acesso' || event.minute >= 82
          ? 'important_match'
          : event.type === 'ataque_perigoso' || event.type === 'contra_ataque' || event.type === 'finalizacao' || event.type === 'bola_na_trave' || event.type === 'defesa_dificil'
            ? 'dangerous_attack'
            : 'normal_play';

    const turns: QueuedSpeechTurn[] = [
      {
        id: `turn_${now}_1`,
        voiceRole: primaryVoice.id,
        speakerName: primaryVoice.nomeFicticio,
        text: primaryText,
        priority: spec.prioridade,
        emotionScore,
        wpm: Math.round(primaryVoice.velocidadeWpm * (emotionScore >= 85 ? 1.14 : 1.0)),
        handoffGapMs: 360,
        broadcastState: primaryBroadcastState,
        voiceSeed: primaryVoice.id === 'narrador_principal' ? 'Charon' : primaryVoice.id === 'comentarista_tatico' ? 'Fenrir' : 'Puck',
        eventType: event.type,
      },
    ];

    // Add non-overlapping secondary analyst/reporter turn for key moments
    if (spec.vozSecundaria) {
      const secondaryVoice = this.universe.voice_configuration.find(
        (v) => v.id === spec.vozSecundaria
      );
      if (secondaryVoice) {
        const memoryHook =
          event.type === 'saida_de_bola' || event.type === 'gol' || event.type === 'titulo'
            ? this.memory.getRelevantHook(matchMeta.homeClubName, matchMeta.awayClubName)
            : null;

        const secondaryText = memoryHook
          ? memoryHook
          : secondaryVoice.id === 'reporter_campo'
            ? `Aqui da beira do gramado no ${matchMeta.stadium}, o banco do ${activeClubName} já se movimenta imediatamente após o lance.`
            : secondaryVoice.id === 'reporter_torcida'
              ? `A arquibancada do ${matchMeta.stadium} subiu o volume de vez — pressão em ${matchMeta.crowdPressure} de 100 agora!`
              : `Leitura rápida aos ${event.minute} minutos: o ${activeNickname} aproveitou o espaço entrelinhas e muda o peso emocional da ${matchMeta.competition}.`;

        turns.push({
          id: `turn_${now}_2`,
          voiceRole: secondaryVoice.id,
          speakerName: secondaryVoice.nomeFicticio,
          text: secondaryText,
          priority: spec.prioridade === 'P0' ? 'P1' : spec.prioridade,
          emotionScore: Math.max(40, emotionScore - 18),
          wpm: secondaryVoice.velocidadeWpm,
          handoffGapMs: 320,
          broadcastState: primaryBroadcastState === 'goal' ? 'after_goal' : 'normal_play',
          voiceSeed: secondaryVoice.id === 'comentarista_tatico' ? 'Fenrir' : 'Puck',
          eventType: event.type,
        });
      }
    }

    return turns;
  }
}
