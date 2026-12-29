import type {
  Club,
  GameSettings,
  GameState,
  MatchEvent,
  MatchFixture,
  MatchPresentationMode,
  Player,
  PlayerPersonality,
  TrainingFocus,
  WorldMemoryCategory,
} from './types';
import { resolveMatchEnvironment } from '../sim/match/environment';

export type MatchPlaybackSpeed = GameSettings['matchSpeed'];

export interface TrainingMicrocycleDef {
  id: TrainingFocus;
  label: string;
  shortLabel: string;
  desc: string;
  group: 'fisico' | 'tecnico' | 'tatico' | 'recuperacao';
  staminaDelta: number;
  moraleDelta: number;
  cohesionDelta: number;
  injuryRiskMult: number;
  targetAttribute: string;
}

export const TRAINING_MICROCYCLE_CATALOG: TrainingMicrocycleDef[] = [
  {
    id: 'tatico',
    label: 'Organização Tática',
    shortLabel: 'Tático',
    desc: 'Compactação entre linhas, entrosamento coletivo (+2) e estabilidade de forma.',
    group: 'tatico',
    staminaDelta: 8,
    moraleDelta: 1,
    cohesionDelta: 2,
    injuryRiskMult: 0.9,
    targetAttribute: 'Posicionamento e Visão',
  },
  {
    id: 'tecnico',
    label: 'Fundamentos Técnicos',
    shortLabel: 'Técnico',
    desc: 'Passe curto, domínio sob pressão e evolução acelerada de atletas até 24 anos.',
    group: 'tecnico',
    staminaDelta: 8,
    moraleDelta: 1,
    cohesionDelta: 1,
    injuryRiskMult: 0.85,
    targetAttribute: 'Passe e Drible',
  },
  {
    id: 'finalizacao',
    label: 'Finalização e Último Terço',
    shortLabel: 'Finalização',
    desc: 'Refina pontaria, frieza e decisões ofensivas para atacantes e meias.',
    group: 'tecnico',
    staminaDelta: 7,
    moraleDelta: 2,
    cohesionDelta: 1,
    injuryRiskMult: 0.95,
    targetAttribute: 'Chute e Compostura',
  },
  {
    id: 'defensivo',
    label: 'Compactação Defensiva',
    shortLabel: 'Defensivo',
    desc: 'Cobertura de zagueiros, desarme limpo e proteção da entrada da área.',
    group: 'tatico',
    staminaDelta: 6,
    moraleDelta: 0,
    cohesionDelta: 2,
    injuryRiskMult: 1.05,
    targetAttribute: 'Defesa e Marcação',
  },
  {
    id: 'construcao',
    label: 'Saída de Bola e Construção',
    shortLabel: 'Construção',
    desc: 'Triangulações desde a zaga para quebrar pressão alta adversária.',
    group: 'tatico',
    staminaDelta: 8,
    moraleDelta: 1,
    cohesionDelta: 2,
    injuryRiskMult: 0.9,
    targetAttribute: 'Passe e Visão',
  },
  {
    id: 'bolas_paradas',
    label: 'Bolas Paradas (Ataque/Defesa)',
    shortLabel: 'Bolas Paradas',
    desc: 'Rotinas de escanteio, faltas laterais e proteção aérea defensiva.',
    group: 'tatico',
    staminaDelta: 10,
    moraleDelta: 1,
    cohesionDelta: 2,
    injuryRiskMult: 0.75,
    targetAttribute: 'Cruzamento e Cabeceio',
  },
  {
    id: 'transicao',
    label: 'Transição Rápida',
    shortLabel: 'Transição',
    desc: 'Verticalidade pós-roubada e recomposição em velocidade.',
    group: 'tatico',
    staminaDelta: 5,
    moraleDelta: 1,
    cohesionDelta: 1,
    injuryRiskMult: 1.1,
    targetAttribute: 'Velocidade e Decisão',
  },
  {
    id: 'pressao',
    label: 'Pressão Pós-Perda (Gegenpress)',
    shortLabel: 'Pressão',
    desc: 'Marcação agressiva no campo rival com alto custo físico.',
    group: 'fisico',
    staminaDelta: 3,
    moraleDelta: 0,
    cohesionDelta: 2,
    injuryRiskMult: 1.25,
    targetAttribute: 'Agressividade e Resistência',
  },
  {
    id: 'posse',
    label: 'Controle de Posse',
    shortLabel: 'Posse',
    desc: 'Amplitude, inversões de corredor e paciência com a bola.',
    group: 'tecnico',
    staminaDelta: 9,
    moraleDelta: 1,
    cohesionDelta: 2,
    injuryRiskMult: 0.85,
    targetAttribute: 'Passe e Controle',
  },
  {
    id: 'fisico',
    label: 'Condicionamento Físico',
    shortLabel: 'Físico',
    desc: 'Eleva fôlego e força muscular, com maior risco de sobrecarga.',
    group: 'fisico',
    staminaDelta: 4,
    moraleDelta: -1,
    cohesionDelta: 0,
    injuryRiskMult: 1.3,
    targetAttribute: 'Físico e Resistência',
  },
  {
    id: 'base',
    label: 'Integração da Base',
    shortLabel: 'Base Sub-20',
    desc: 'Integra promessas do Sub-20 aos treinos principais (+progresso juvenil).',
    group: 'tecnico',
    staminaDelta: 9,
    moraleDelta: 2,
    cohesionDelta: 1,
    injuryRiskMult: 0.8,
    targetAttribute: 'Potencial Juvenil',
  },
  {
    id: 'descanso',
    label: 'Recuperação Ativa e Regenerativo',
    shortLabel: 'Recuperação',
    desc: 'Poupa atletas desgastados (+16% condição/dia) e reduz risco de lesão.',
    group: 'recuperacao',
    staminaDelta: 16,
    moraleDelta: 2,
    cohesionDelta: 0,
    injuryRiskMult: 0.35,
    targetAttribute: 'Recuperação Muscular',
  },
];

export const TRAINING_INTENSITY_EFFECTS: Record<
  'leve' | 'media' | 'alta',
  { label: string; progressMult: number; staminaBonus: number; injuryRiskMult: number; desc: string }
> = {
  leve: {
    label: 'Leve',
    progressMult: 0.75,
    staminaBonus: 4,
    injuryRiskMult: 0.65,
    desc: 'Preserva titulares em semanas de maratona.',
  },
  media: {
    label: 'Equilibrada',
    progressMult: 1.0,
    staminaBonus: 0,
    injuryRiskMult: 1.0,
    desc: 'Balanço ideal entre evolução e fôlego.',
  },
  alta: {
    label: 'Alta Carga',
    progressMult: 1.35,
    staminaBonus: -4,
    injuryRiskMult: 1.45,
    desc: 'Evolução acelerada com risco elevado de lesão muscular.',
  },
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

/** Deterministic 14-trait player personality profile. */
export function computePlayerPersonality(player: Player): PlayerPersonality & { archetype: string } {
  const h = hashString(player.id + ':' + player.name);
  const spread = (shift: number) => ((h >>> shift) & 31) - 15; // -15..+16

  const base = player.personality;
  const leadership = base?.leadership ?? clamp(player.attributes.ldr + spread(0) * 0.4 + (player.age >= 28 ? 8 : -4), 25, 99);
  const ambition = base?.ambition ?? clamp(60 + (player.potential - 70) * 0.8 + spread(5), 30, 99);
  const professionalism = base?.professionalism ?? clamp(65 + (player.attributes.dec ?? 68) * 0.2 - 10 + spread(10), 30, 99);
  const ego = base?.ego ?? clamp(50 + (player.overall - 68) * 1.1 + spread(15), 20, 99);
  const loyalty = base?.loyalty ?? clamp(66 + (player.age >= 27 ? 6 : 0) - Math.max(0, ego - 75) * 0.5 + spread(20), 25, 99);
  const discipline = base?.discipline ?? clamp(72 - ((player.attributes.phy ?? 65) - 65) * 0.35 + spread(3), 30, 99);
  const benchTolerance = base?.benchTolerance ?? clamp(74 - Math.max(0, ego - 60) * 0.65 - (player.overall >= 78 ? 12 : 0) + spread(8), 20, 95);
  const pressureResistance =
    base?.pressureResistance ??
    clamp((player.attributes.dec ?? 68) * 0.65 + (player.age >= 25 ? 18 : 10) + spread(12) * 0.4, 25, 99);

  const patience = base?.patience ?? clamp((benchTolerance + loyalty) * 0.45 + 10 + spread(7) * 0.3, 20, 99);
  const adaptation = base?.adaptation ?? clamp(58 + (player.age <= 24 ? 8 : -2) + (professionalism - 65) * 0.35 + spread(11) * 0.4, 25, 99);
  const coachRelation = base?.coachRelation ?? clamp(68 + (professionalism - 65) * 0.2 + spread(13) * 0.25, 25, 99);
  const teammateChemistry = base?.teammateChemistry ?? clamp(66 + (loyalty - 60) * 0.25 - Math.max(0, ego - 75) * 0.3 + spread(17) * 0.3, 25, 99);
  const minutesExpectation =
    base?.minutesExpectation ??
    clamp(
      (player.importance === 'Pilar' ? 88 : player.squadRole === 'Titular' ? 76 : player.squadRole === 'Rodízio' ? 54 : 36) +
        (ambition - 60) * 0.25,
      20,
      99
    );
  const wageExpectation =
    base?.wageExpectation ??
    clamp(50 + (player.overall - 68) * 1.4 + (ego - 55) * 0.35 + (ambition - 60) * 0.2, 20, 99);

  const traits: PlayerPersonality = {
    leadership,
    ambition,
    professionalism,
    ego,
    loyalty,
    discipline,
    benchTolerance,
    pressureResistance,
    patience,
    adaptation,
    coachRelation,
    teammateChemistry,
    minutesExpectation,
    wageExpectation,
  };
  return {
    ...traits,
    archetype: describePersonalityArchetype(traits, player.age),
  };
}

function describePersonalityArchetype(p: PlayerPersonality, age: number): string {
  if (p.leadership >= 80 && p.professionalism >= 72) return 'Líder de Vestiário';
  if (p.ego >= 80 && p.ambition >= 78) return 'Estrela Ambiciosa';
  if (p.professionalism >= 80 && p.discipline >= 75) return 'Profissional Exemplar';
  if (age <= 21 && p.ambition >= 72) return 'Jovem Destemido';
  if (p.loyalty >= 80) return 'Identificado com o Clube';
  if (p.pressureResistance >= 80) return 'Decisivo em Jogos Grandes';
  return 'Operário Tático';
}

export interface DressingRoomHierarchy {
  captain: Player | null;
  leaders: Player[];
  stars: Player[];
  veterans: Player[];
  youth: Player[];
  unhappy: Player[];
  harmonyScore: number;
  warnings: string[];
}

export function computeDressingRoomHierarchy(club: Club): DressingRoomHierarchy {
  const avgOvr =
    club.players.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, club.players.length);
  const captain = club.players.find((p) => p.id === club.captainId) ?? null;

  const leaders: Player[] = [];
  const stars: Player[] = [];
  const veterans: Player[] = [];
  const youth: Player[] = [];
  const unhappy: Player[] = [];

  for (const p of club.players) {
    const pers = computePlayerPersonality(p);
    if (pers.leadership >= 76 || p.id === club.captainId) leaders.push(p);
    if (p.overall >= avgOvr + 4) stars.push(p);
    if (p.age >= 29) veterans.push(p);
    if (p.age <= 21) youth.push(p);
    if (p.morale < 54) unhappy.push(p);
  }

  const warnings: string[] = [];
  const starterSet = new Set(club.startingIds);
  for (const star of stars) {
    if (!starterSet.has(star.id) && star.injuredDays === 0 && star.suspensionMatches === 0) {
      const pers = computePlayerPersonality(star);
      if (pers.benchTolerance < 55) {
        warnings.push(`${star.shortName} (estrela) está no banco e tem baixa tolerância à reserva.`);
      }
    }
  }
  if (leaders.length === 0) {
    warnings.push('Falta liderança experiente no vestiário — jogos decisivos podem gerar oscilação.');
  }
  if (unhappy.length >= 3) {
    warnings.push(`${unhappy.length} atletas com moral baixa ameaçam contaminar a coesão do grupo.`);
  }

  const avgMorale =
    club.players.reduce((sum, p) => sum + p.morale, 0) / Math.max(1, club.players.length);
  const harmonyScore = clamp(
    avgMorale * 0.65 + (club.cohesion ?? 75) * 0.35 - warnings.length * 4,
    25,
    99
  );

  return {
    captain,
    leaders: leaders.slice(0, 5),
    stars: stars.slice(0, 5),
    veterans: veterans.slice(0, 5),
    youth: youth.slice(0, 6),
    unhappy,
    harmonyScore,
    warnings,
  };
}

export interface ScoutReport {
  playerId: string;
  confidencePct: number;
  estimatedOverallRange: [number, number];
  estimatedPotentialRange: [number, number];
  estimatedValueRange: [number, number];
  interestLevel: 'alto' | 'medio' | 'baixo';
  injuryRisk: 'baixo' | 'moderado' | 'alto';
  tacticalFit: number;
  personalityHint: string;
  recommendation: 'prioridade' | 'acompanhar' | 'cautela';
}

/** Progressive scouting report with realistic uncertainty scaled by staff olheiro rating. */
export function generateScoutReport(
  player: Player,
  scoutRating: number,
  userClubReputation: number,
  seed = 1
): ScoutReport {
  const safeScout = Math.max(45, Math.min(99, scoutRating));
  const confidencePct = clamp(42 + (safeScout - 45) * 1.0, 45, 97);
  const uncertainty = Math.max(1, Math.round((100 - confidencePct) / 10));
  const h = hashString(`${player.id}:${seed}`);
  const jitter = ((h % 5) - 2) * Math.min(1, uncertainty - 1);

  const minOvr = clamp(player.overall - Math.max(1, Math.floor(uncertainty / 2)) + jitter, 40, 99);
  const maxOvr = clamp(Math.max(minOvr + 1, player.overall + Math.ceil(uncertainty / 2) + jitter), minOvr, 99);
  const minPot = clamp(player.potential - uncertainty + jitter, minOvr, 99);
  const maxPot = clamp(Math.max(minPot + 2, player.potential + uncertainty + jitter), minPot, 99);

  const feeSpread = 0.08 + (100 - confidencePct) / 300;
  const minVal = Math.round(player.marketValue * (1 - feeSpread));
  const maxVal = Math.round(player.marketValue * (1 + feeSpread));

  const repDelta = userClubReputation - player.overall;
  const interestLevel: ScoutReport['interestLevel'] =
    repDelta >= 4 ? 'alto' : repDelta >= -5 ? 'medio' : 'baixo';

  const injuryRisk: ScoutReport['injuryRisk'] =
    player.age >= 32 || (player.attributes.staminaAttr ?? player.attributes.phy) < 62
      ? 'alto'
      : player.age >= 28 || (player.attributes.staminaAttr ?? player.attributes.phy) < 72
        ? 'moderado'
        : 'baixo';

  const pers = computePlayerPersonality(player);
  const tacticalFit = clamp(
    62 + (player.attributes.pas + (player.attributes.dec ?? 68) - 130) * 0.45 + (h % 11),
    45,
    98
  );

  const recommendation: ScoutReport['recommendation'] =
    maxPot >= 80 && interestLevel !== 'baixo' && injuryRisk !== 'alto'
      ? 'prioridade'
      : player.overall >= 72
        ? 'acompanhar'
        : 'cautela';

  return {
    playerId: player.id,
    confidencePct,
    estimatedOverallRange: [minOvr, maxOvr],
    estimatedPotentialRange: [minPot, maxPot],
    estimatedValueRange: [minVal, maxVal],
    interestLevel,
    injuryRisk,
    tacticalFit,
    personalityHint: pers.archetype,
    recommendation,
  };
}

export interface PreMatchBriefing {
  importanceLabel: string;
  weatherLabel: string;
  pitchLabel: string;
  h2hSummary: string;
  rivalAnalysis: string;
  rivalKeyPlayer: string;
  expectation: string;
  memoryCallback: string | null;
}

export function computePreMatchBriefing(state: GameState, fixture: MatchFixture): PreMatchBriefing {
  const home = state.clubs.find((c) => c.id === fixture.homeClubId);
  const away = state.clubs.find((c) => c.id === fixture.awayClubId);
  const userIsHome = fixture.homeClubId === state.userClubId;
  const rival = userIsHome ? away : home;
  const userClub = userIsHome ? home : away;

  const isKnockout = Boolean(
    fixture.stageLabel &&
      /final|semi|quartas|oitavas|mata-mata|copa/i.test(fixture.stageLabel)
  );
  const isDerby = Boolean(home && away && home.state && away.state && home.state === away.state);
  const importanceLabel = isKnockout
    ? `Mata-mata decisivo (${fixture.stageLabel ?? 'Copa'})`
    : isDerby
      ? 'Clássico Estadual — alta pressão da torcida'
      : fixture.round >= Math.max(1, state.totalRounds - 4)
        ? 'Reta final de campeonato'
        : 'Rodada de pontos corridos';

  const environment = resolveMatchEnvironment(fixture);

  const pastH2H = state.fixtures.filter(
    (f) =>
      f.played &&
      ((f.homeClubId === fixture.homeClubId && f.awayClubId === fixture.awayClubId) ||
        (f.homeClubId === fixture.awayClubId && f.awayClubId === fixture.homeClubId))
  );
  let userWins = 0;
  let draws = 0;
  let rivalWins = 0;
  for (const m of pastH2H) {
    const uHome = m.homeClubId === state.userClubId;
    const ug = (uHome ? m.homeGoals : m.awayGoals) ?? 0;
    const rg = (uHome ? m.awayGoals : m.homeGoals) ?? 0;
    if (ug > rg) userWins++;
    else if (ug === rg) draws++;
    else rivalWins++;
  }
  const h2hSummary =
    pastH2H.length > 0
      ? `Confronto direto na temporada: ${userWins}V · ${draws}E · ${rivalWins}D`
      : 'Primeiro encontro oficial entre os clubes nesta temporada.';

  const rivalBest = rival
    ? [...rival.players].sort((a, b) => b.overall - a.overall)[0]
    : undefined;

  const rivalAnalysis = rival
    ? `${rival.shortName} joga no ${rival.formation} com postura ${rival.mentality} e pressão ${rival.pressing}.`
    : 'Adversário equilibrado.';

  const ovrDiff = (userClub?.reputation ?? 70) - (rival?.reputation ?? 70);
  const expectation =
    ovrDiff >= 5
      ? 'Diretoria e torcida cobram vitória convincente.'
      : ovrDiff <= -5
        ? 'Empate fora ou vitória heroica eleva muito a moral.'
        : 'Confronto equilibrado — detalhes táticos e bola parada decidem.';

  const matchingMemory = (state.worldMemory ?? []).find(
    (m) => rival && (m.summary.includes(rival.name) || m.summary.includes(rival.shortName))
  );

  return {
    importanceLabel,
    weatherLabel: environment.weatherLabel,
    pitchLabel: environment.pitchLabel,
    h2hSummary,
    rivalAnalysis,
    rivalKeyPlayer: rivalBest ? `${rivalBest.name} (OVR ${rivalBest.overall})` : 'Coletivo',
    expectation,
    memoryCallback: matchingMemory ? matchingMemory.summary : null,
  };
}

export function recordWorldMemory(
  state: GameState,
  entry: {
    kind: WorldMemoryCategory;
    summary: string;
    clubId?: string;
    playerId?: string;
    meta?: Record<string, string | number>;
  }
): NonNullable<GameState['worldMemory']> {
  const existing = state.worldMemory ?? [];
  const nextItem = {
    id: `mem-${state.seasonYear}-${state.currentDay}-${existing.length + 1}`,
    season: state.seasonYear,
    day: state.currentDay,
    kind: entry.kind,
    clubId: entry.clubId,
    playerId: entry.playerId,
    summary: entry.summary,
    meta: entry.meta,
  };
  return [nextItem, ...existing].slice(0, 120);
}

/**
 * Cleanly separates logical match simulation from visual presentation pacing.
 * Changing MatchPresentationMode or speed NEVER changes the deterministic match result.
 */
export interface MatchPlaybackConfig {
  mode: MatchPresentationMode;
  speed: MatchPlaybackSpeed;
  tickDelayMs: number;
  minutesPerTick: number;
  highlightsOnly: boolean;
  skipAnimation: boolean;
}

export function resolveMatchPlaybackConfig(
  speed: MatchPlaybackSpeed
): MatchPlaybackConfig {
  switch (speed) {
    case '1x':
      return { mode: 'manual', speed, tickDelayMs: 220, minutesPerTick: 2, highlightsOnly: false, skipAnimation: false };
    case '2x':
      return { mode: 'accelerated', speed, tickDelayMs: 130, minutesPerTick: 3, highlightsOnly: false, skipAnimation: false };
    case '4x':
      return { mode: 'accelerated', speed, tickDelayMs: 68, minutesPerTick: 4, highlightsOnly: false, skipAnimation: false };
    case '8x':
      return { mode: 'accelerated', speed, tickDelayMs: 36, minutesPerTick: 6, highlightsOnly: false, skipAnimation: false };
    case 'highlights':
      return { mode: 'key_highlights', speed, tickDelayMs: 90, minutesPerTick: 5, highlightsOnly: true, skipAnimation: false };
    case 'summary':
      return { mode: 'summary', speed, tickDelayMs: 55, minutesPerTick: 8, highlightsOnly: true, skipAnimation: false };
    case 'instant':
    default:
      return { mode: 'instant', speed: 'instant', tickDelayMs: 0, minutesPerTick: 90, highlightsOnly: false, skipAnimation: true };
  }
}

export function normalizeMatchPresentationMode(settings: GameSettings): MatchPresentationMode {
  if (settings.matchPresentationMode) return settings.matchPresentationMode;
  return resolveMatchPlaybackConfig(settings.matchSpeed).mode;
}

export function filterMatchEventsByPresentation(
  events: MatchEvent[],
  minute: number,
  highlightsOnly: boolean
): MatchEvent[] {
  const upToMinute = events.filter((e) => e.minute <= minute);
  if (!highlightsOnly) return upToMinute;
  return upToMinute.filter(
    (e) =>
      e.type === 'goal' ||
      e.type === 'penalty' ||
      e.type === 'red' ||
      e.type === 'injury'
  );
}
