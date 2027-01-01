import { evaluateBoardObjectives } from './careerGuidance';
import {
  evaluateClubCreditPolicy,
  type CreditPolicySeverity,
} from './clubEconomyDepth';
import {
  ensureClubDebt,
  evaluateCareerClubFinances,
} from './clubFinanceCycle';
import { getDivisionEconomicProfile } from './competitionsDepth';
import { getLeagueTierFromId } from './competitionsEngine';
import { computeStandings } from './matchEngine';
import { fnv1a32 } from './saveMetadata';
import type {
  BoardObjective,
  Club,
  ClubExtended,
  FormResult,
  GameState,
  LeagueTier,
  MatchFixture,
  Player,
  PlayerPosition,
} from './types';

type CareerClub = Club & ClubExtended;

function sanitizeVisibleText(text: string): string {
  return text.replace(/\s*&\s*/g, ' e ').replace(/\s{2,}/g, ' ').trim();
}

function pickDeterministicVariant(seedKey: string, variants: readonly string[]): string {
  if (variants.length === 0) return '';
  return variants[fnv1a32(seedKey) % variants.length];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatBrl(value: number): string {
  return `R$ ${Math.round(value).toLocaleString('pt-BR')}`;
}

function deterministicHexId(prefix: string, payload: string): string {
  return `${prefix}-${fnv1a32(payload).toString(16).padStart(8, '0')}`;
}

function resolveUserClub(state: GameState): CareerClub | null {
  return state.clubs.find((club) => club.id === state.userClubId) ?? state.clubs[0] ?? null;
}

// ============================================================================
// 6.1 TORCIDA REATIVA CAUSAL
// ============================================================================

export const FAN_TRANSFER_DELTA_MIN = -14;
export const FAN_TRANSFER_DELTA_MAX = 10;
export const FAN_ATTENDANCE_IMPACT_MIN = -12;
export const FAN_ATTENDANCE_IMPACT_MAX = 8;
export const FAN_MORALE_IMPACT_MIN = -6;
export const FAN_MORALE_IMPACT_MAX = 5;
export const FAN_BOARD_PRESSURE_MIN = -8;
export const FAN_BOARD_PRESSURE_MAX = 6;

export type FanTransferDirection = 'sale' | 'signing';

export type FanTransferSentiment =
  | 'euforia'
  | 'aprovacao'
  | 'dividida'
  | 'insatisfacao'
  | 'revolta';

export interface FanReactionFactorBreakdown {
  code:
    | 'player_importance'
    | 'idol_status'
    | 'division_context'
    | 'fee_vs_market'
    | 'financial_need'
    | 'squad_replacement'
    | 'rival_transfer'
    | 'recent_form';
  label: string;
  delta: number;
  reason: string;
}

export interface FanTransferReactionParams {
  direction?: FanTransferDirection;
  player: Pick<
    Player,
    | 'id'
    | 'name'
    | 'shortName'
    | 'position'
    | 'overall'
    | 'potential'
    | 'age'
    | 'marketValue'
    | 'importance'
    | 'squadRole'
    | 'appearances'
    | 'goals'
    | 'isYouthProspect'
  > & { secondaryPositions?: PlayerPosition[] };
  club: Pick<
    Club,
    | 'id'
    | 'name'
    | 'shortName'
    | 'leagueId'
    | 'tier'
    | 'budget'
    | 'debt'
    | 'reputation'
    | 'fanBase'
    | 'rivalries'
    | 'players'
    | 'legendBusts'
    | 'consecutiveWins'
    | 'consecutiveLosses'
    | 'stadiumCapacity'
    | 'ticketPrice'
    | 'staff'
    | 'facilities'
    | 'sponsor'
    | 'socioCount'
  >;
  transferFeeBrl: number;
  counterpartyClub?: Pick<Club, 'id' | 'name' | 'shortName' | 'rivalries'> | null;
  isRivalTransfer?: boolean;
  isIdolOrLegend?: boolean;
  recentForm?: readonly FormResult[];
  financialPressure?: CreditPolicySeverity;
  hasAdequateReplacement?: boolean;
  previousSupporterConfidence?: number;
}

export interface FanTransferReactionResult {
  direction: FanTransferDirection;
  playerId: string;
  playerName: string;
  clubId: string;
  tier: LeagueTier;
  supporterConfidenceDelta: number;
  nextSupporterConfidence: number;
  attendanceImpactPct: number;
  squadMoraleDelta: number;
  boardPressureDelta: number;
  sentiment: FanTransferSentiment;
  headline: string;
  factors: string[];
  breakdown: FanReactionFactorBreakdown[];
}

function inferClubTier(club: Pick<Club, 'leagueId' | 'tier'>): LeagueTier {
  if (club.leagueId) return getLeagueTierFromId(club.leagueId);
  if (club.tier === 'grande') return 1;
  if (club.tier === 'pequeno') return 3;
  return 2;
}

function inferFinancialPressure(
  club: Pick<Club, 'budget' | 'debt'> &
    Partial<
      Pick<
        Club,
        | 'players'
        | 'stadiumCapacity'
        | 'reputation'
        | 'leagueId'
        | 'tier'
        | 'ticketPrice'
        | 'staff'
        | 'facilities'
        | 'sponsor'
        | 'socioCount'
      >
    >
): CreditPolicySeverity {
  if (
    Array.isArray(club.players) &&
    typeof club.stadiumCapacity === 'number' &&
    typeof club.reputation === 'number'
  ) {
    return evaluateClubCreditPolicy(club as CareerClub).severity;
  }
  const budget = club.budget ?? 0;
  const debt = club.debt ?? 0;
  if (budget < 0 && debt > 1_000_000) return 'corte_total';
  if (budget < 0 || debt > Math.max(2_000_000, budget * 1.5)) return 'restricao';
  if (debt > 0 && debt > budget * 0.6) return 'alerta';
  return 'normal';
}

function detectAdequateReplacement(
  club: FanTransferReactionParams['club'],
  player: FanTransferReactionParams['player']
): { hasReplacement: boolean; bestReplacementName: string | null; bestReplacementOverall: number } {
  const candidates = (club.players ?? []).filter(
    (candidate) =>
      candidate.id !== player.id &&
      !candidate.loanedOut &&
      candidate.injuredDays <= 7 &&
      (candidate.position === player.position ||
        (candidate.secondaryPositions ?? []).includes(player.position))
  );
  if (candidates.length === 0) {
    return { hasReplacement: false, bestReplacementName: null, bestReplacementOverall: 0 };
  }
  const best = [...candidates].sort(
    (a, b) => b.overall - a.overall || a.id.localeCompare(b.id)
  )[0];
  const gapThreshold = Math.max(58, player.overall - 4);
  return {
    hasReplacement: best.overall >= gapThreshold,
    bestReplacementName: best.shortName || best.name,
    bestReplacementOverall: best.overall,
  };
}

function detectIdolOrLegend(
  club: FanTransferReactionParams['club'],
  player: FanTransferReactionParams['player'],
  explicitFlag?: boolean
): { isIdol: boolean; detail: string } {
  if (explicitFlag === true) {
    return {
      isIdol: true,
      detail: `${player.shortName} tem status de ídolo/lenda reconhecido pela torcida`,
    };
  }
  if (explicitFlag === false) {
    return { isIdol: false, detail: '' };
  }

  const hasBust = (club.legendBusts ?? []).some((bust) => bust.playerId === player.id);
  if (hasBust) {
    return {
      isIdol: true,
      detail: `${player.shortName} possui busto eternizado no estádio do clube`,
    };
  }
  if (player.importance === 'Pilar' && (player.appearances >= 60 || player.overall >= 82)) {
    return {
      isIdol: true,
      detail: `${player.shortName} é pilar histórico (${player.appearances} jogos, OVR ${player.overall})`,
    };
  }
  if (player.isYouthProspect && player.potential >= 84 && player.age <= 21) {
    return {
      isIdol: true,
      detail: `${player.shortName} é grande joia da base (POT ${player.potential}) vista como futuro ídolo`,
    };
  }
  return { isIdol: false, detail: '' };
}

function detectRivalTransfer(
  club: FanTransferReactionParams['club'],
  counterparty: FanTransferReactionParams['counterpartyClub'],
  explicitFlag?: boolean
): boolean {
  if (typeof explicitFlag === 'boolean') return explicitFlag;
  if (!counterparty) return false;
  const clubRivals = new Set(club.rivalries ?? []);
  const counterRivals = new Set(counterparty.rivalries ?? []);
  return clubRivals.has(counterparty.id) || counterRivals.has(club.id);
}

function evaluateRecentFormMomentum(
  club: Pick<Club, 'consecutiveWins' | 'consecutiveLosses'>,
  recentForm?: readonly FormResult[]
): {
  score: number;
  label: string;
  winStreak: number;
  lossStreak: number;
  unbeatenStreak: number;
  winlessStreak: number;
} {
  if (recentForm && recentForm.length > 0) {
    const formWindow = recentForm.slice(-5);
    const wins = formWindow.filter((r) => r === 'V').length;
    const losses = formWindow.filter((r) => r === 'D').length;
    let winStreak = 0;
    let lossStreak = 0;
    let unbeatenStreak = 0;
    let winlessStreak = 0;
    for (let i = formWindow.length - 1; i >= 0; i -= 1) {
      if (formWindow[i] === 'V') winStreak += 1;
      else break;
    }
    for (let i = formWindow.length - 1; i >= 0; i -= 1) {
      if (formWindow[i] === 'D') lossStreak += 1;
      else break;
    }
    for (let i = formWindow.length - 1; i >= 0; i -= 1) {
      if (formWindow[i] !== 'D') unbeatenStreak += 1;
      else break;
    }
    for (let i = formWindow.length - 1; i >= 0; i -= 1) {
      if (formWindow[i] !== 'V') winlessStreak += 1;
      else break;
    }

    if (winStreak >= 3) {
      return {
        score: 2,
        label: `embalo de ${winStreak} vitórias seguidas (${formWindow.join('-')})`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    if (wins >= 4) {
      return {
        score: 2,
        label: `boa fase recente (${wins}V nos últimos ${formWindow.length} jogos)`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    if (unbeatenStreak >= 4 || (wins >= 3 && losses === 0)) {
      return {
        score: 1,
        label: `sequência invicta de ${unbeatenStreak} jogos (${formWindow.join('-')})`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    if (lossStreak >= 3) {
      return {
        score: -3,
        label: `sequência de ${lossStreak} derrotas consecutivas (${formWindow.join('-')})`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    if (losses >= 4) {
      return {
        score: -3,
        label: `crise recente (${losses}D nos últimos ${formWindow.length} jogos)`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    if (winlessStreak >= 4) {
      return {
        score: -2,
        label: `jejum de ${winlessStreak} jogos sem vencer (${formWindow.join('-')})`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    if (losses >= 3) {
      return {
        score: -2,
        label: `sequência negativa (${formWindow.join('-')})`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    if (winlessStreak === 3) {
      return {
        score: -1,
        label: `jejum de 3 jogos sem vencer (${formWindow.join('-')})`,
        winStreak,
        lossStreak,
        unbeatenStreak,
        winlessStreak,
      };
    }
    return {
      score: 0,
      label: `sequência regular (${formWindow.join('-')})`,
      winStreak,
      lossStreak,
      unbeatenStreak,
      winlessStreak,
    };
  }

  const winStreak = club.consecutiveWins ?? 0;
  const lossStreak = club.consecutiveLosses ?? 0;
  if (winStreak >= 3) {
    return {
      score: 2,
      label: `embala ${winStreak} vitórias seguidas`,
      winStreak,
      lossStreak: 0,
      unbeatenStreak: winStreak,
      winlessStreak: 0,
    };
  }
  if (lossStreak >= 3) {
    return {
      score: -2,
      label: `vem de ${lossStreak} derrotas consecutivas`,
      winStreak: 0,
      lossStreak,
      unbeatenStreak: 0,
      winlessStreak: lossStreak,
    };
  }
  return {
    score: 0,
    label: 'sequência estável nas últimas rodadas',
    winStreak,
    lossStreak,
    unbeatenStreak: winStreak,
    winlessStreak: lossStreak,
  };
}

export type PostMatchUpsetKind = 'none' | 'zebra_positiva' | 'tropeco_favorito';

export type PostMatchClimateTag =
  | 'goleada_favor'
  | 'goleada_contra'
  | 'classico_vitoria'
  | 'classico_derrota'
  | 'classico_empate'
  | 'zebra_positiva'
  | 'tropeco_favorito'
  | 'embalo'
  | 'invencibilidade'
  | 'crise'
  | 'jejum'
  | 'respiro_pressao'
  | 'equilibrado';

export interface PostMatchClimate {
  outcome: 'win' | 'draw' | 'loss';
  userGoals: number;
  oppGoals: number;
  margin: number;
  isGoleada: boolean;
  isDerby: boolean;
  upsetKind: PostMatchUpsetKind;
  decidedByPenalties: boolean;
  winStreak: number;
  lossStreak: number;
  unbeatenStreak: number;
  winlessStreak: number;
  heroName: string | null;
  heroGoals: number;
  pressureLevel: BoardPressureLevel;
  isUnderPressure: boolean;
  climateTag: PostMatchClimateTag;
}

/**
 * Classifica o clima real de uma partida encerrada (goleada, clássico, zebra,
 * sequência/jejum, pressão da diretoria/torcida e herói da partida) de forma 100% determinística.
 */
export function evaluatePostMatchClimate(params: {
  fixture: MatchFixture;
  userClub: Pick<
    Club,
    'id' | 'reputation' | 'rivalries' | 'consecutiveWins' | 'consecutiveLosses' | 'inCrisis'
  >;
  opponent: Pick<Club, 'id' | 'reputation' | 'rivalries'>;
  isUserHome: boolean;
  isDerby?: boolean;
  recentForm?: readonly FormResult[];
  boardConfidence?: number;
  supporterConfidence?: number;
  ultimatumRemaining?: number | null;
}): PostMatchClimate {
  const { fixture, userClub, opponent, isUserHome } = params;
  const homeGoals = fixture.homeGoals ?? 0;
  const awayGoals = fixture.awayGoals ?? 0;
  const userGoals = isUserHome ? homeGoals : awayGoals;
  const oppGoals = isUserHome ? awayGoals : homeGoals;
  const margin = Math.abs(userGoals - oppGoals);

  const userPens = isUserHome ? fixture.penaltyHome : fixture.penaltyAway;
  const oppPens = isUserHome ? fixture.penaltyAway : fixture.penaltyHome;
  const decidedByPenalties =
    Boolean(fixture.decidedByPenalties) && userPens != null && oppPens != null;

  let outcome: 'win' | 'draw' | 'loss' = 'draw';
  if (userGoals > oppGoals || (decidedByPenalties && (userPens ?? 0) > (oppPens ?? 0))) {
    outcome = 'win';
  } else if (userGoals < oppGoals || (decidedByPenalties && (userPens ?? 0) < (oppPens ?? 0))) {
    outcome = 'loss';
  }

  const isDerby =
    typeof params.isDerby === 'boolean'
      ? params.isDerby
      : (userClub.rivalries ?? []).includes(opponent.id) ||
        (opponent.rivalries ?? []).includes(userClub.id);
  const isGoleada = margin >= 3;

  const repGap = (opponent.reputation ?? 60) - (userClub.reputation ?? 60);
  let upsetKind: PostMatchUpsetKind = 'none';
  if (
    (outcome === 'win' && !isUserHome && repGap >= 6) ||
    (outcome === 'win' && repGap >= 10) ||
    (outcome === 'draw' && !isUserHome && repGap >= 12)
  ) {
    upsetKind = 'zebra_positiva';
  } else if (
    (outcome === 'loss' && isUserHome && -repGap >= 6) ||
    (outcome === 'loss' && -repGap >= 10) ||
    (outcome === 'draw' && isUserHome && -repGap >= 10)
  ) {
    upsetKind = 'tropeco_favorito';
  }

  const momentum = evaluateRecentFormMomentum(userClub, params.recentForm);
  const winStreak = Math.max(
    momentum.winStreak,
    outcome === 'win' ? Math.max(1, userClub.consecutiveWins ?? 0) : 0
  );
  const lossStreak = Math.max(
    momentum.lossStreak,
    outcome === 'loss' ? Math.max(1, userClub.consecutiveLosses ?? 0) : 0
  );
  const unbeatenStreak =
    outcome === 'loss' ? 0 : Math.max(momentum.unbeatenStreak, winStreak);
  const winlessStreak =
    outcome === 'win' ? 0 : Math.max(momentum.winlessStreak, lossStreak);

  const userGoalCounts = new Map<string, number>();
  for (const event of fixture.events ?? []) {
    if (event.type === 'goal' && event.clubId === userClub.id && event.playerName) {
      userGoalCounts.set(event.playerName, (userGoalCounts.get(event.playerName) ?? 0) + 1);
    }
  }
  const topScorerEntry = [...userGoalCounts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  )[0];
  const rawMotm = fixture.stats?.manOfTheMatch?.trim();
  const validMotm = rawMotm && rawMotm !== 'Destaque Coletivo' ? rawMotm : null;
  const heroName = topScorerEntry ? topScorerEntry[0] : validMotm;
  const heroGoals = topScorerEntry ? topScorerEntry[1] : 0;

  const boardConf = params.boardConfidence ?? (userClub.inCrisis ? 38 : 62);
  const supConf = params.supporterConfidence ?? (userClub.inCrisis ? 38 : 62);
  const hasUltimatum = params.ultimatumRemaining !== null && params.ultimatumRemaining !== undefined;
  let pressureLevel: BoardPressureLevel = 'moderada';
  if (hasUltimatum || supConf < 32 || boardConf < 35) {
    pressureLevel = 'critica';
  } else if (supConf < 48 || boardConf < 50 || userClub.inCrisis) {
    pressureLevel = 'alta';
  } else if (supConf >= 72 && boardConf >= 65) {
    pressureLevel = 'baixa';
  }
  const isUnderPressure = pressureLevel === 'alta' || pressureLevel === 'critica';

  let climateTag: PostMatchClimateTag = 'equilibrado';
  if (outcome === 'win') {
    if (isGoleada) climateTag = 'goleada_favor';
    else if (isDerby) climateTag = 'classico_vitoria';
    else if (upsetKind === 'zebra_positiva') climateTag = 'zebra_positiva';
    else if (winStreak >= 3) climateTag = 'embalo';
    else if (isUnderPressure) climateTag = 'respiro_pressao';
    else if (unbeatenStreak >= 4) climateTag = 'invencibilidade';
  } else if (outcome === 'loss') {
    if (isGoleada) climateTag = 'goleada_contra';
    else if (isDerby) climateTag = 'classico_derrota';
    else if (upsetKind === 'tropeco_favorito') climateTag = 'tropeco_favorito';
    else if (lossStreak >= 3 || (isUnderPressure && lossStreak >= 2)) climateTag = 'crise';
    else if (winlessStreak >= 3) climateTag = 'jejum';
  } else {
    if (isDerby) climateTag = 'classico_empate';
    else if (upsetKind === 'zebra_positiva') climateTag = 'zebra_positiva';
    else if (upsetKind === 'tropeco_favorito') climateTag = 'tropeco_favorito';
    else if (winlessStreak >= 3) climateTag = 'jejum';
    else if (unbeatenStreak >= 4) climateTag = 'invencibilidade';
  }

  return {
    outcome,
    userGoals,
    oppGoals,
    margin,
    isGoleada,
    isDerby,
    upsetKind,
    decidedByPenalties,
    winStreak,
    lossStreak,
    unbeatenStreak,
    winlessStreak,
    heroName,
    heroGoals,
    pressureLevel,
    isUnderPressure,
    climateTag,
  };
}

function resolveSentimentBand(delta: number): FanTransferSentiment {
  if (delta >= 5) return 'euforia';
  if (delta >= 1) return 'aprovacao';
  if (delta >= -2) return 'dividida';
  if (delta >= -7) return 'insatisfacao';
  return 'revolta';
}

/**
 * Calcula a reação causal e auditável da torcida a uma transferência (venda ou contratação),
 * substituindo penalidades fixas por fatores reais explicados e limites testáveis.
 */
export function evaluateFanReactionToTransfer(
  params: FanTransferReactionParams
): FanTransferReactionResult {
  const direction: FanTransferDirection = params.direction ?? 'sale';
  const { player, club, transferFeeBrl, counterpartyClub } = params;
  const tier = inferClubTier(club);
  const divisionProfile = getDivisionEconomicProfile(tier);
  const safeFee = Math.max(0, Math.round(transferFeeBrl));
  const safeMarketValue = Math.max(100_000, Math.round(player.marketValue || 100_000));
  const feeRatio = safeFee / safeMarketValue;

  const squadPlayers = club.players ?? [];
  const squadAvgOvr =
    squadPlayers.length > 0
      ? squadPlayers.reduce((sum, item) => sum + item.overall, 0) / squadPlayers.length
      : (divisionProfile.baseReputationRange[0] + divisionProfile.baseReputationRange[1]) / 2;

  const financialPressure = params.financialPressure ?? inferFinancialPressure(club);
  const idolInfo = detectIdolOrLegend(club, player, params.isIdolOrLegend);
  const isRival = detectRivalTransfer(club, counterpartyClub, params.isRivalTransfer);
  const replacementCheck = detectAdequateReplacement(club, player);
  const hasReplacement =
    typeof params.hasAdequateReplacement === 'boolean'
      ? params.hasAdequateReplacement
      : replacementCheck.hasReplacement;
  const formMomentum = evaluateRecentFormMomentum(club, params.recentForm);

  const breakdown: FanReactionFactorBreakdown[] = [];
  const addFactor = (
    code: FanReactionFactorBreakdown['code'],
    label: string,
    delta: number,
    reason: string
  ) => {
    breakdown.push({ code, label, delta, reason });
  };

  if (direction === 'sale') {
    // 1. Importância e OVR relativo ao elenco
    const ovrAboveSquad = player.overall - squadAvgOvr;
    let importanceDelta = 0;
    if (player.importance === 'Pilar' || ovrAboveSquad >= 6) {
      importanceDelta = -4;
      addFactor(
        'player_importance',
        'Peso técnico no elenco',
        importanceDelta,
        `Saída de referência técnica (${player.shortName}, OVR ${player.overall}, ${player.importance ?? player.squadRole}) acima da média do elenco (${Math.round(squadAvgOvr)}).`
      );
    } else if (player.importance === 'Titular' || player.squadRole === 'Titular' || ovrAboveSquad >= 2) {
      importanceDelta = -2;
      addFactor(
        'player_importance',
        'Peso técnico no elenco',
        importanceDelta,
        `Venda de titular habitual (${player.shortName}, OVR ${player.overall}) cobra reposição imediata.`
      );
    } else if (player.importance === 'Fora dos planos' || player.squadRole === 'Reserva') {
      importanceDelta = 1;
      addFactor(
        'player_importance',
        'Peso técnico no elenco',
        importanceDelta,
        `Saída de peça fora dos planos (${player.shortName}, OVR ${player.overall}) é vista como ajuste saudável de elenco.`
      );
    } else {
      addFactor(
        'player_importance',
        'Peso técnico no elenco',
        0,
        `${player.shortName} atuava em rodízio (${player.squadRole}, OVR ${player.overall}), com impacto esportivo moderado.`
      );
    }

    // 2. Status de ídolo/lenda
    if (idolInfo.isIdol) {
      addFactor(
        'idol_status',
        'Vínculo de ídolo',
        -4,
        `${idolInfo.detail}, elevando a cobrança emocional nas arquibancadas.`
      );
    }

    // 3. Contexto da divisão do clube
    if (tier === 1 && player.overall >= 79) {
      addFactor(
        'division_context',
        'Cobrança da divisão',
        -1,
        `Na ${divisionProfile.divisionName}, a torcida espera manter pilares para brigar por título e vaga continental.`
      );
    } else if (tier >= 3 && feeRatio >= 1.0) {
      addFactor(
        'division_context',
        'Realidade da divisão',
        1,
        `Na ${divisionProfile.divisionName}, a torcida reconhece que vendas bem estruturadas ajudam a sustentar o clube no acesso.`
      );
    }

    // 4. Preço vs valor de mercado
    if (feeRatio >= 1.4) {
      addFactor(
        'fee_vs_market',
        'Valorização na venda',
        4,
        `Negócio muito acima do mercado: ${formatBrl(safeFee)} (${Math.round(feeRatio * 100)}% do valor estimado de ${formatBrl(safeMarketValue)}).`
      );
    } else if (feeRatio >= 1.15) {
      addFactor(
        'fee_vs_market',
        'Valorização na venda',
        2,
        `Venda com ágio: ${formatBrl(safeFee)} (${Math.round(feeRatio * 100)}% do valor de mercado de ${formatBrl(safeMarketValue)}).`
      );
    } else if (feeRatio < 0.75) {
      addFactor(
        'fee_vs_market',
        'Desvalorização patrimonial',
        -4,
        `Venda muito abaixo do valor de mercado: ${formatBrl(safeFee)} contra avaliação de ${formatBrl(safeMarketValue)} (${Math.round(feeRatio * 100)}%).`
      );
    } else if (feeRatio < 0.92) {
      addFactor(
        'fee_vs_market',
        'Desconto no negócio',
        -2,
        `Valor negociado (${formatBrl(safeFee)}) ficou abaixo do preço de mercado (${formatBrl(safeMarketValue)}).`
      );
    } else {
      addFactor(
        'fee_vs_market',
        'Preço de mercado',
        0,
        `Valor recebido (${formatBrl(safeFee)}) ficou dentro da faixa justa de mercado (${formatBrl(safeMarketValue)}).`
      );
    }

    // 5. Necessidade financeira do clube
    if (financialPressure === 'corte_total' || financialPressure === 'restricao') {
      addFactor(
        'financial_need',
        'Saneamento financeiro',
        3,
        `Necessidade financeira urgente (${financialPressure === 'corte_total' ? 'corte de crédito ativo' : 'restrição de crédito'} e caixa em ${formatBrl(club.budget)}) leva parte da torcida a compreender a venda.`
      );
    } else if (financialPressure === 'alerta') {
      addFactor(
        'financial_need',
        'Equilíbrio de caixa',
        1,
        `Cenário financeiro em alerta atenua a crítica, pois o valor alivia compromissos mensais.`
      );
    }

    // 6. Existência de substituto no elenco
    if (hasReplacement) {
      const replacementLabel = replacementCheck.bestReplacementName
        ? `${replacementCheck.bestReplacementName} (OVR ${replacementCheck.bestReplacementOverall})`
        : `reposição pronta para ${player.position}`;
      addFactor(
        'squad_replacement',
        'Reposição no elenco',
        2,
        `Elenco já conta com alternativa imediata na posição (${replacementLabel}), reduzindo o temor de queda técnica.`
      );
    } else if (player.importance === 'Pilar' || player.importance === 'Titular' || player.squadRole === 'Titular') {
      addFactor(
        'squad_replacement',
        'Lacuna sem reposição',
        -2,
        `Não há substituto do mesmo nível para ${player.position} no elenco atual, abrindo cobrança por reforço.`
      );
    }

    // 7. Venda para rival direto
    if (isRival) {
      const rivalName = counterpartyClub?.shortName ?? counterpartyClub?.name ?? 'rival direto';
      addFactor(
        'rival_transfer',
        'Reforço a rival',
        -4,
        `Negociar ${player.shortName} com o rival ${rivalName} inflamou a revolta nas arquibancadas.`
      );
    }

    // 8. Sequência recente
    if (formMomentum.score !== 0) {
      addFactor(
        'recent_form',
        'Momento em campo',
        formMomentum.score > 0 ? 1 : -2,
        formMomentum.score > 0
          ? `O crédito da ${formMomentum.label} dá margem de confiança à comissão técnica.`
          : `A ${formMomentum.label} amplifica a impaciência da torcida com a saída.`
      );
    }
  } else {
    // Contratação (signing)
    const ovrAboveSquad = player.overall - squadAvgOvr;
    if (ovrAboveSquad >= 4 || player.overall >= divisionProfile.baseReputationRange[1] - 2) {
      addFactor(
        'player_importance',
        'Reforço de impacto',
        4,
        `Chegada de ${player.shortName} (OVR ${player.overall}) eleva o patamar técnico na ${divisionProfile.divisionName}.`
      );
    } else if (ovrAboveSquad >= 0) {
      addFactor(
        'player_importance',
        'Reforço útil',
        2,
        `${player.shortName} (OVR ${player.overall}) qualifica a rotação do elenco.`
      );
    } else {
      addFactor(
        'player_importance',
        'Aposta de elenco',
        0,
        `${player.shortName} (OVR ${player.overall}) chega como opção complementar para ${player.position}.`
      );
    }

    if (safeFee === 0) {
      addFactor(
        'fee_vs_market',
        'Oportunidade de mercado',
        2,
        `Contratação sem taxa de transferência (${formatBrl(0)}) agrada pela eficiência financeira.`
      );
    } else if (feeRatio > 1.45) {
      addFactor(
        'fee_vs_market',
        'Custo elevado',
        -2,
        `Investimento de ${formatBrl(safeFee)} (${Math.round(feeRatio * 100)}% do valor de mercado) eleva a cobrança por retorno imediato.`
      );
    }

    if (isRival) {
      const rivalName = counterpartyClub?.shortName ?? counterpartyClub?.name ?? 'rival';
      addFactor(
        'rival_transfer',
        'Chapéu em rival',
        3,
        `Tirar ${player.shortName} do rival ${rivalName} empolgou a torcida.`
      );
    }

    if (financialPressure === 'corte_total' && safeFee > 0) {
      addFactor(
        'financial_need',
        'Risco financeiro',
        -2,
        `Gasto de ${formatBrl(safeFee)} sob corte de crédito gera preocupação sobre o equilíbrio das contas.`
      );
    }

    if (formMomentum.score !== 0) {
      addFactor(
        'recent_form',
        'Momento em campo',
        formMomentum.score > 0 ? 1 : -1,
        `Contexto esportivo atual: ${formMomentum.label}.`
      );
    }
  }

  const rawDelta = breakdown.reduce((sum, item) => sum + item.delta, 0);
  const clampedRawDelta = clamp(
    Math.round(rawDelta),
    FAN_TRANSFER_DELTA_MIN,
    FAN_TRANSFER_DELTA_MAX
  );
  const baseConfidence = clamp(
    Math.round(params.previousSupporterConfidence ?? club.fanBase ?? 60),
    5,
    99
  );
  const applied = applyDiminishingConfidenceDelta(baseConfidence, clampedRawDelta, {
    min: 5,
    max: 99,
  });
  const supporterConfidenceDelta = applied.effectiveDelta;
  const nextSupporterConfidence = applied.nextConfidence;

  const attendanceImpactPct = clamp(
    Math.round(supporterConfidenceDelta * 0.85),
    FAN_ATTENDANCE_IMPACT_MIN,
    FAN_ATTENDANCE_IMPACT_MAX
  );
  const squadMoraleDelta = clamp(
    Math.round(
      supporterConfidenceDelta * 0.45 +
        (direction === 'sale' && idolInfo.isIdol ? -1 : 0) +
        (direction === 'sale' && hasReplacement ? 1 : 0)
    ),
    FAN_MORALE_IMPACT_MIN,
    FAN_MORALE_IMPACT_MAX
  );
  const boardPressureDelta = clamp(
    Math.round(
      supporterConfidenceDelta * 0.45 +
        (direction === 'sale' && feeRatio >= 1.2 ? 2 : 0) +
        (direction === 'sale' && (financialPressure === 'corte_total' || financialPressure === 'restricao') ? 2 : 0) +
        (direction === 'sale' && feeRatio < 0.75 ? -2 : 0)
    ),
    FAN_BOARD_PRESSURE_MIN,
    FAN_BOARD_PRESSURE_MAX
  );

  const sentiment = resolveSentimentBand(supporterConfidenceDelta);
  const factors = breakdown.map((item) => item.reason);

  const headlineBySentiment: Record<FanTransferSentiment, string> = {
    euforia:
      direction === 'signing'
        ? `Torcida do ${club.shortName} celebra chegada de ${player.shortName} (+${supporterConfidenceDelta})`
        : `Torcida aprova com folga a negociação recorde de ${player.shortName} (+${supporterConfidenceDelta})`,
    aprovacao:
      direction === 'signing'
        ? `Arquibancada vê com bons olhos o reforço ${player.shortName} (+${supporterConfidenceDelta})`
        : `Torcida entende e aprova a venda de ${player.shortName} (+${supporterConfidenceDelta})`,
    dividida:
      `Negociação envolvendo ${player.shortName} divide opiniões na torcida do ${club.shortName} (${supporterConfidenceDelta >= 0 ? `+${supporterConfidenceDelta}` : supporterConfidenceDelta})`,
    insatisfacao:
      `Torcida do ${club.shortName} cobra explicações pela saída de ${player.shortName} (${supporterConfidenceDelta})`,
    revolta:
      `Forte protesto nas arquibancadas contra a venda de ${player.shortName} (${supporterConfidenceDelta})`,
  };

  return {
    direction,
    playerId: player.id,
    playerName: player.name,
    clubId: club.id,
    tier,
    supporterConfidenceDelta,
    nextSupporterConfidence,
    attendanceImpactPct,
    squadMoraleDelta,
    boardPressureDelta,
    sentiment,
    headline: headlineBySentiment[sentiment],
    factors,
    breakdown,
  };
}

export type FanMoodBand =
  | 'em_festa'
  | 'apoiando'
  | 'expectativa'
  | 'impaciente'
  | 'em_protesto';

export type BoardPressureLevel = 'baixa' | 'moderada' | 'alta' | 'critica';

export interface FanMoodSnapshot {
  clubId: string;
  tier: LeagueTier;
  supporterConfidence: number;
  moodBand: FanMoodBand;
  moodLabel: string;
  expectedAttendanceModifierPct: number;
  moraleCarryoverDelta: number;
  boardPressureLevel: BoardPressureLevel;
  factors: string[];
  summary: string;
}

/**
 * Consolida o termômetro causal atual da torcida a partir do estado real do save
 * (posição vs meta, sequência recente, preço do ingresso na divisão, finanças e confiança).
 */
export function computeFanMoodSnapshot(state: GameState): FanMoodSnapshot {
  const userClub = resolveUserClub(state);
  if (!userClub) {
    return {
      clubId: state.userClubId,
      tier: 1,
      supporterConfidence: clamp(Math.round(state.supporterConfidence ?? 55), 5, 99),
      moodBand: 'expectativa',
      moodLabel: 'Expectativa',
      expectedAttendanceModifierPct: 0,
      moraleCarryoverDelta: 0,
      boardPressureLevel: 'moderada',
      factors: ['Clube do usuário não encontrado para leitura detalhada da arquibancada.'],
      summary: 'Humor da torcida em leitura neutra.',
    };
  }

  const tier = getLeagueTierFromId(userClub.leagueId || state.leagueId);
  const divisionProfile = getDivisionEconomicProfile(tier);
  const standings = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  const rankIdx = standings.findIndex((row) => row.clubId === userClub.id);
  const currentRank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = rankIdx >= 0 ? standings[rankIdx] : null;
  const recentForm = userRow?.recentForm ?? [];

  const factors: string[] = [];
  let attendanceModifier = Math.round((clamp(state.supporterConfidence, 5, 99) - 55) * 0.35);
  let moraleDelta = 0;

  // 1. Posição real vs meta esportiva
  const sportObjective = (state.objectives ?? []).find((obj) => obj.targetRankMax !== undefined);
  if (sportObjective && sportObjective.targetRankMax !== undefined && (userRow?.played ?? 0) > 0) {
    const gap = currentRank - sportObjective.targetRankMax;
    if (gap <= -2) {
      attendanceModifier += 5;
      moraleDelta += 2;
      factors.push(
        `Campanha acima da meta: ${currentRank}º na ${divisionProfile.divisionName} (meta: Top ${sportObjective.targetRankMax}).`
      );
    } else if (gap <= 0) {
      attendanceModifier += 2;
      moraleDelta += 1;
      factors.push(
        `Clube dentro da zona-alvo (${currentRank}º lugar para meta de Top ${sportObjective.targetRankMax}).`
      );
    } else if (gap >= 4) {
      attendanceModifier -= 6;
      moraleDelta -= 2;
      factors.push(
        `Posição atual (${currentRank}º) muito abaixo da meta de Top ${sportObjective.targetRankMax} eleva a cobrança.`
      );
    } else {
      attendanceModifier -= 2;
      moraleDelta -= 1;
      factors.push(
        `Clube em ${currentRank}º lugar precisa reagir para alcançar o Top ${sportObjective.targetRankMax}.`
      );
    }
  } else {
    factors.push(
      `Início de campanha na ${divisionProfile.divisionName} com confiança da torcida em ${Math.round(state.supporterConfidence)}%.`
    );
  }

  // 2. Sequência recente
  const formMomentum = evaluateRecentFormMomentum(userClub, recentForm);
  if (formMomentum.score > 0) {
    attendanceModifier += formMomentum.winStreak >= 3 ? 5 : 4;
    moraleDelta += 2;
    factors.push(`Embalo em campo: ${formMomentum.label}.`);
  } else if (formMomentum.score < 0) {
    attendanceModifier -= formMomentum.lossStreak >= 3 ? 6 : 5;
    moraleDelta -= 2;
    factors.push(`Desgaste esportivo: ${formMomentum.label}.`);
  }

  // 2b. Repercussão imediata da última partida disputada (clássico, goleada, zebra)
  const latestPlayedUserMatch = [...(state.fixtures ?? [])]
    .filter(
      (f) => f.played && (f.homeClubId === userClub.id || f.awayClubId === userClub.id)
    )
    .sort((a, b) => b.day - a.day || b.round - a.round)[0];

  let latestMatchPulseNote: string | null = null;
  if (latestPlayedUserMatch) {
    const isHome = latestPlayedUserMatch.homeClubId === userClub.id;
    const oppId = isHome ? latestPlayedUserMatch.awayClubId : latestPlayedUserMatch.homeClubId;
    const opponent = state.clubs.find((c) => c.id === oppId);
    if (opponent) {
      const climate = evaluatePostMatchClimate({
        fixture: latestPlayedUserMatch,
        userClub,
        opponent,
        isUserHome: isHome,
        recentForm,
        boardConfidence: state.boardConfidence,
        supporterConfidence: state.supporterConfidence,
        ultimatumRemaining: state.ultimatumRemaining,
      });
      const scoreText = `${climate.userGoals} a ${climate.oppGoals}`;
      if (climate.isDerby && climate.outcome === 'win') {
        attendanceModifier += 4;
        moraleDelta += 1;
        latestMatchPulseNote = `Vitória no clássico sobre o ${opponent.shortName} (${scoreText}) inflamou a arquibancada.`;
        factors.push(latestMatchPulseNote);
      } else if (climate.isDerby && climate.outcome === 'loss') {
        attendanceModifier -= 5;
        moraleDelta -= 2;
        latestMatchPulseNote = `Derrota no clássico para o ${opponent.shortName} (${scoreText}) elevou a cobrança nas arquibancadas.`;
        factors.push(latestMatchPulseNote);
      } else if (climate.isGoleada && climate.outcome === 'win') {
        attendanceModifier += 3;
        moraleDelta += 1;
        latestMatchPulseNote = `Goleada recente por ${scoreText} sobre o ${opponent.shortName} empolgou a torcida.`;
        factors.push(latestMatchPulseNote);
      } else if (climate.isGoleada && climate.outcome === 'loss') {
        attendanceModifier -= 4;
        moraleDelta -= 2;
        latestMatchPulseNote = `Goleada sofrida por ${scoreText} diante do ${opponent.shortName} derrubou a paciência da torcida.`;
        factors.push(latestMatchPulseNote);
      } else if (climate.upsetKind === 'zebra_positiva') {
        attendanceModifier += 3;
        moraleDelta += 1;
        latestMatchPulseNote = `Resultado de peso contra o favorito ${opponent.shortName} (${scoreText}) aumentou a confiança no trabalho.`;
        factors.push(latestMatchPulseNote);
      } else if (climate.upsetKind === 'tropeco_favorito') {
        attendanceModifier -= 4;
        moraleDelta -= 1;
        latestMatchPulseNote = `Tropeço em casa contra o ${opponent.shortName} (${scoreText}) acendeu alerta na arquibancada.`;
        factors.push(latestMatchPulseNote);
      }
    }
  }

  // 3. Preço do ingresso vs faixa da divisão
  const [minTicket, maxTicket] = divisionProfile.defaultTicketPriceRangeBrl;
  const ticketPrice = Math.round(userClub.ticketPrice ?? Math.round((minTicket + maxTicket) / 2));
  if (ticketPrice > maxTicket + 10) {
    attendanceModifier -= 5;
    factors.push(
      `Ingresso em R$ ${ticketPrice} está acima da faixa típica da ${divisionProfile.divisionName} (R$ ${minTicket}–R$ ${maxTicket}).`
    );
  } else if (ticketPrice <= minTicket) {
    attendanceModifier += 3;
    factors.push(
      `Ingresso popular (R$ ${ticketPrice}) estimula maior presença no ${userClub.stadium}.`
    );
  }

  // 4. Saúde financeira e risco de crise
  const creditPolicy = evaluateClubCreditPolicy(userClub);
  if (creditPolicy.severity === 'corte_total') {
    attendanceModifier -= 3;
    moraleDelta -= 1;
    factors.push(
      `Corte de crédito ativo (dívida de ${formatBrl(creditPolicy.debtBrl)}) gera apreensão sobre o futuro do clube.`
    );
  }

  const confidence = clamp(Math.round(state.supporterConfidence), 5, 99);
  const expectedAttendanceModifierPct = clamp(attendanceModifier, -20, 18);
  const moraleCarryoverDelta = clamp(moraleDelta, -5, 5);

  let moodBand: FanMoodBand = 'expectativa';
  let moodLabel = 'Expectativa';
  if (confidence >= 80) {
    moodBand = 'em_festa';
    moodLabel = 'Em festa';
  } else if (confidence >= 64) {
    moodBand = 'apoiando';
    moodLabel = 'Apoiando';
  } else if (confidence >= 46) {
    moodBand = 'expectativa';
    moodLabel = 'Expectativa';
  } else if (confidence >= 30) {
    moodBand = 'impaciente';
    moodLabel = 'Impaciente';
  } else {
    moodBand = 'em_protesto';
    moodLabel = 'Em protesto';
  }

  const hasUltimatum =
    state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined;
  let boardPressureLevel: BoardPressureLevel = 'moderada';
  if (hasUltimatum || confidence < 32 || state.boardConfidence < 35) {
    boardPressureLevel = 'critica';
  } else if (confidence < 48 || state.boardConfidence < 50) {
    boardPressureLevel = 'alta';
  } else if (confidence >= 72 && state.boardConfidence >= 65) {
    boardPressureLevel = 'baixa';
  }

  if (hasUltimatum) {
    factors.push(
      `Ultimato ativo da diretoria (${state.ultimatumRemaining} jogo(s) restantes) coloca a arquibancada em alerta máximo.`
    );
  }

  const attendanceSigned =
    expectedAttendanceModifierPct >= 0
      ? `+${expectedAttendanceModifierPct}`
      : `${expectedAttendanceModifierPct}`;
  const baseSummary =
    `Arquibancada em estado "${moodLabel}" (${confidence}%): impacto projetado de ` +
    `${attendanceSigned}% no público ` +
    `e pressão ${boardPressureLevel} sobre a diretoria.`;
  const summary = sanitizeVisibleText(
    latestMatchPulseNote ? `${baseSummary} ${latestMatchPulseNote}` : baseSummary
  );

  return {
    clubId: userClub.id,
    tier,
    supporterConfidence: confidence,
    moodBand,
    moodLabel,
    expectedAttendanceModifierPct,
    moraleCarryoverDelta,
    boardPressureLevel,
    factors: factors.map((item) => sanitizeVisibleText(item)),
    summary,
  };
}

// ============================================================================
// 6.2 CONSELHOS DA DIRETORIA BASEADOS NO HISTÓRICO REAL
// ============================================================================

export type BoardAdviceCategory =
  | 'decisoes_historicas'
  | 'mercado'
  | 'base_sub20'
  | 'financas_divida'
  | 'metas_desempenho';

export type BoardAdviceSeverity = 'elogio' | 'orientacao' | 'alerta' | 'urgente';

export interface PersonalizedBoardAdviceItem {
  id: string;
  category: BoardAdviceCategory;
  severity: BoardAdviceSeverity;
  title: string;
  message: string;
  observedEvidence: string;
  recommendedAction: string;
}

export interface PersonalizedBoardAdviceReport {
  clubId: string;
  clubName: string;
  seasonYear: number;
  currentDay: number;
  boardConfidence: number;
  overallTone: 'respaldo' | 'equilibrio' | 'cobranca' | 'ultimato';
  headline: string;
  items: PersonalizedBoardAdviceItem[];
  observedSignalsSummary: {
    decisionsCount: number;
    recentSigningsCount: number;
    recentSalesCount: number;
    promotedYouthCount: number;
    youthAcademyCount: number;
    debtBrl: number;
    cashBrl: number;
    objectivesAtRisk: number;
    objectivesMet: number;
  };
}

const SEVERITY_RANK: Record<BoardAdviceSeverity, number> = {
  urgente: 0,
  alerta: 1,
  orientacao: 2,
  elogio: 3,
};

function makeAdviceItem(
  state: GameState,
  clubId: string,
  params: {
    category: BoardAdviceCategory;
    severity: BoardAdviceSeverity;
    title: string;
    message: string;
    observedEvidence: string;
    recommendedAction: string;
    evidenceKey: string;
  }
): PersonalizedBoardAdviceItem {
  return {
    id: deterministicHexId(
      'board-adv',
      `${state.seasonYear}|${state.currentDay}|${clubId}|${params.category}|${params.evidenceKey}`
    ),
    category: params.category,
    severity: params.severity,
    title: params.title,
    message: params.message,
    observedEvidence: params.observedEvidence,
    recommendedAction: params.recommendedAction,
  };
}

/**
 * Gera conselhos personalizados da diretoria analisando exclusivamente o histórico real do save:
 * `coachHistory.decisionsLog`, contratações/vendas recentes, uso da base Sub-20, finanças/dívida e metas.
 * Cada conselho cita explicitamente a evidência real observada no estado (zero texto aleatório sem base).
 */
export function buildPersonalizedBoardAdvice(state: GameState): PersonalizedBoardAdviceReport {
  const rawClub = resolveUserClub(state);
  if (!rawClub) {
    return {
      clubId: state.userClubId,
      clubName: 'Clube',
      seasonYear: state.seasonYear,
      currentDay: state.currentDay,
      boardConfidence: clamp(Math.round(state.boardConfidence ?? 50), 0, 100),
      overallTone: 'equilibrio',
      headline: 'Sem clube ativo para consolidação de parecer da diretoria.',
      items: [],
      observedSignalsSummary: {
        decisionsCount: 0,
        recentSigningsCount: 0,
        recentSalesCount: 0,
        promotedYouthCount: 0,
        youthAcademyCount: 0,
        debtBrl: 0,
        cashBrl: 0,
        objectivesAtRisk: 0,
        objectivesMet: 0,
      },
    };
  }

  const club = ensureClubDebt(rawClub);
  const tier = getLeagueTierFromId(club.leagueId || state.leagueId);
  const divisionProfile = getDivisionEconomicProfile(tier);
  const creditPolicy = evaluateClubCreditPolicy(club);
  const books = evaluateCareerClubFinances(club);
  const standings = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  const rankIdx = standings.findIndex((row) => row.clubId === club.id);
  const currentRank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = rankIdx >= 0 ? standings[rankIdx] : null;
  const evaluatedObjectives: BoardObjective[] = evaluateBoardObjectives(state, {
    standingsOverride: standings,
  });

  const items: PersonalizedBoardAdviceItem[] = [];

  // --------------------------------------------------------------------------
  // 1. Análise real de coachHistory.decisionsLog
  // --------------------------------------------------------------------------
  const decisionsLog = state.coachHistory?.decisionsLog ?? [];
  const currentSeasonDecisions = decisionsLog.filter((entry) => entry.season === state.seasonYear);
  const latestDecision = decisionsLog[decisionsLog.length - 1] ?? null;

  if (latestDecision) {
    const dismissals = state.coachHistory?.dismissals ?? 0;
    const titles = state.coachHistory?.titles ?? 0;
    const recentSlice = decisionsLog.slice(-3);
    const mentionsCrisisOrRisk = recentSlice.some((entry) =>
      /falh|crise|ultimato|demiss|rebaix|romp/i.test(entry.summary)
    );
    const severity: BoardAdviceSeverity = mentionsCrisisOrRisk
      ? 'alerta'
      : titles > 0 || currentSeasonDecisions.length >= 2
        ? 'elogio'
        : 'orientacao';
    const evidence =
      `Histórico de decisões registra ${decisionsLog.length} marco(s) no save ` +
      `(${currentSeasonDecisions.length} na temporada ${state.seasonYear}); último registro (T${latestDecision.season} · Dia ${latestDecision.day}): "${latestDecision.summary}".`;

    items.push(
      makeAdviceItem(state, club.id, {
        category: 'decisoes_historicas',
        severity,
        title: mentionsCrisisOrRisk
          ? 'Revisão do histórico recente de decisões'
          : 'Coerência com sua trajetória recente',
        message: mentionsCrisisOrRisk
          ? `A diretoria acompanhou seus registros recentes e pede correção rápida de rota após "${latestDecision.summary}".`
          : `O conselho valoriza a clareza de comando demonstrada em "${latestDecision.summary}"${titles > 0 ? ` e o peso de ${titles} título(s) no currículo` : ''}${dismissals > 0 ? `, embora mantenha atenção ao histórico de ${dismissals} saída(s) anterior(es)` : ''}.`,
        observedEvidence: evidence,
        recommendedAction: mentionsCrisisOrRisk
          ? 'Priorize consistência tática e cumprimento das metas esportivas antes de assumir novos riscos no mercado.'
          : 'Mantenha o alinhamento entre suas decisões de elenco e as metas formalizadas para a temporada.',
        evidenceKey: `dec-${decisionsLog.length}-${latestDecision.day}-${latestDecision.summary.slice(0, 32)}`,
      })
    );
  } else {
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'decisoes_historicas',
        severity: 'orientacao',
        title: 'Início de avaliação de gestão',
        message: `Ainda não há decisões críticas registradas no seu histórico do ${club.shortName}; a cúpula vai julgar o projeto pelas próximas escolhas em campo e no mercado.`,
        observedEvidence: `Histórico de decisões possui 0 registro(s) na temporada ${state.seasonYear} (Dia ${state.currentDay}).`,
        recommendedAction: 'Estabeleça uma base titular estável e alinhe contratações com o teto financeiro da divisão.',
        evidenceKey: `dec-empty-${state.currentDay}`,
      })
    );
  }

  // --------------------------------------------------------------------------
  // 2. Análise real de contratações e vendas recentes
  // --------------------------------------------------------------------------
  const transferFinances = (state.finances ?? []).filter(
    (entry) =>
      entry.category === 'transferencia' &&
      (!entry.clubId || entry.clubId === club.id)
  );
  const transferOutflows = transferFinances.filter((entry) => entry.amount < 0);
  const transferInflows = transferFinances.filter((entry) => entry.amount > 0);
  const totalSpentBrl = transferOutflows.reduce((sum, entry) => sum + Math.abs(entry.amount), 0);
  const totalReceivedBrl = transferInflows.reduce((sum, entry) => sum + entry.amount, 0);

  const memoryTransfers = (state.worldMemory ?? []).filter(
    (entry) =>
      entry.season === state.seasonYear &&
      entry.clubId === club.id &&
      (entry.kind === 'transfer' || entry.kind === 'big_sale')
  );
  const logTransfers = (state.careerEventLog?.entries ?? []).filter(
    (entry) => entry.season === state.seasonYear && entry.type === 'transfer_completed'
  );

  const recentSigningsCount = Math.max(
    transferOutflows.length,
    memoryTransfers.filter((m) => m.kind === 'transfer').length
  );
  const recentSalesCount = Math.max(
    transferInflows.length,
    memoryTransfers.filter((m) => m.kind === 'big_sale').length
  );

  if (transferFinances.length > 0 || memoryTransfers.length > 0 || logTransfers.length > 0) {
    const netTransferBrl = totalReceivedBrl - totalSpentBrl;
    const latestTransferLabel =
      transferFinances[0]?.label ??
      memoryTransfers[memoryTransfers.length - 1]?.summary ??
      logTransfers[logTransfers.length - 1]?.consequence ??
      'movimentação de mercado registrada';
    const overspentUnderPressure =
      totalSpentBrl > 0 &&
      (creditPolicy.severity === 'restricao' || creditPolicy.severity === 'corte_total');
    const severity: BoardAdviceSeverity = overspentUnderPressure
      ? 'urgente'
      : netTransferBrl >= 0
        ? 'elogio'
        : totalSpentBrl > Math.max(1_000_000, books.monthlyRevenue * 3)
          ? 'alerta'
          : 'orientacao';

    items.push(
      makeAdviceItem(state, club.id, {
        category: 'mercado',
        severity,
        title: overspentUnderPressure
          ? 'Contenção imediata em novas contratações'
          : netTransferBrl >= 0
            ? 'Gestão de mercado com saldo positivo'
            : 'Retorno exigido sobre o investimento no mercado',
        message: overspentUnderPressure
          ? `Com ${formatBrl(totalSpentBrl)} aplicados em mercado enquanto o clube está em ${creditPolicy.severity === 'corte_total' ? 'corte de crédito' : 'restrição financeira'}, a diretoria veta novas compras onerosas.`
          : netTransferBrl >= 0
            ? `O balanço de transferências está positivo em ${formatBrl(netTransferBrl)} (${recentSigningsCount} compra(s), ${recentSalesCount} venda(s)), fortalecendo o caixa do ${club.shortName}.`
            : `O clube investiu ${formatBrl(totalSpentBrl)} em reforços (${recentSigningsCount} movimentação(ões)) e a diretoria espera reflexo direto na tabela da ${divisionProfile.divisionName}.`,
        observedEvidence:
          `Movimentação real observada: ${formatBrl(totalSpentBrl)} em compras, ${formatBrl(totalReceivedBrl)} em vendas (saldo ${netTransferBrl >= 0 ? '+' : '-'}${formatBrl(Math.abs(netTransferBrl))}); destaque recente: "${latestTransferLabel}".`,
        recommendedAction: overspentUnderPressure
          ? 'Priorize atletas livres, empréstimos sem taxa ou venda de ativos excedentes antes de voltar a investir.'
          : 'Monitore o rendimento em campo dos recém-chegados e evite inflar a folha acima do teto da divisão.',
        evidenceKey: `mkt-${recentSigningsCount}-${recentSalesCount}-${Math.round(totalSpentBrl)}-${Math.round(totalReceivedBrl)}`,
      })
    );
  } else {
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'mercado',
        severity: 'orientacao',
        title: 'Mercado sem movimentações financeiras registradas',
        message: `O ${club.shortName} ainda não concluiu compras ou vendas onerosas nesta temporada; o conselho recomenda agir com precisão apenas onde o elenco apresentar carência real.`,
        observedEvidence: `0 transferência(s) paga(s) registrada(s) nos registros financeiros e históricos da temporada ${state.seasonYear} (caixa disponível: ${formatBrl(books.cash)}).`,
        recommendedAction:
          tier >= 3
            ? `Na ${divisionProfile.divisionName}, foque em agentes livres, empréstimos e teto semanal próximo de ${formatBrl(divisionProfile.typicalWeeklyWageCapBrl)}.`
            : 'Mapeie posições carentes na lista de observação antes do fechamento da janela.',
        evidenceKey: `mkt-none-${state.seasonYear}-${Math.round(books.cash)}`,
      })
    );
  }

  // --------------------------------------------------------------------------
  // 3. Análise real do uso da base Sub-20
  // --------------------------------------------------------------------------
  const promotedYouthCount = Math.max(0, Math.trunc(state.promotedYouthCount ?? 0));
  const youthAcademyCount = (club.youthAcademy ?? []).length;
  const u20InSeniorSquad = (club.players ?? []).filter(
    (p) => !p.loanedOut && (p.age <= 20 || p.isYouthProspect)
  );
  const u20WithAppearances = u20InSeniorSquad.filter((p) => (p.appearances ?? 0) > 0);
  const youthObjective = evaluatedObjectives.find((obj) => obj.promoteYouthCount !== undefined);
  const youthTarget = youthObjective?.promoteYouthCount ?? (tier >= 3 ? 2 : 1);

  if (promotedYouthCount >= youthTarget) {
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'base_sub20',
        severity: 'elogio',
        title: 'Aproveitamento consistente da base Sub-20',
        message: `A diretoria elogia a integração da base: ${promotedYouthCount} promoção(ões) concluída(s) na temporada e ${u20InSeniorSquad.length} atleta(s) Sub-20 no elenco principal.`,
        observedEvidence: `promotedYouthCount=${promotedYouthCount} (meta=${youthTarget}), ${u20WithAppearances.length}/${u20InSeniorSquad.length} jovens com minutos oficiais e ${youthAcademyCount} prospecto(s) na academia.`,
        recommendedAction: 'Siga dando minutagem controlada aos jovens em jogos favoráveis para valorizar seu passe.',
        evidenceKey: `youth-ok-${promotedYouthCount}-${u20InSeniorSquad.length}`,
      })
    );
  } else {
    const severity: BoardAdviceSeverity =
      youthObjective?.status === 'em_risco' || youthObjective?.status === 'falhou'
        ? 'alerta'
        : 'orientacao';
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'base_sub20',
        severity,
        title: 'Subaproveitamento da categoria de base Sub-20',
        message: `A cúpula cobra maior uso da base: apenas ${promotedYouthCount} de ${youthTarget} jovem(ns) promovido(s) até o momento, apesar de haver ${youthAcademyCount} talento(s) no Sub-20.`,
        observedEvidence: `promotedYouthCount=${promotedYouthCount}/${youthTarget}, ${u20InSeniorSquad.length} Sub-20 no elenco principal (${u20WithAppearances.length} já utilizado(s)) e ${youthAcademyCount} atleta(s) aguardando na base.`,
        recommendedAction:
          youthAcademyCount > 0
            ? 'Promova o melhor prospecto da academia para compor rotação e reduzir o custo da folha.'
            : `Invista em peneiras da ${divisionProfile.divisionName} (${formatBrl(divisionProfile.youthTryoutCostBrl)}) para repor o Sub-20.`,
        evidenceKey: `youth-gap-${promotedYouthCount}-${youthTarget}-${youthAcademyCount}`,
      })
    );
  }

  // --------------------------------------------------------------------------
  // 4. Análise real de finanças e dívida
  // --------------------------------------------------------------------------
  const debtBrl = creditPolicy.debtBrl;
  const cashBrl = creditPolicy.cashBrl;
  const monthlyResult = Math.round(books.operatingResult);

  if (creditPolicy.severity === 'corte_total' || creditPolicy.severity === 'restricao') {
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'financas_divida',
        severity: 'urgente',
        title:
          creditPolicy.severity === 'corte_total'
            ? 'Corte de crédito ativo: saneamento obrigatório'
            : 'Restrição financeira por endividamento elevado',
        message: `A diretoria financeira impôs trava preventiva: dívida em ${formatBrl(debtBrl)} (${Math.round(creditPolicy.debtToRevenueRatio * 100)}% da receita anual) com caixa em ${formatBrl(cashBrl)}.`,
        observedEvidence: `Caixa=${formatBrl(cashBrl)}, Dívida=${formatBrl(debtBrl)}, Teto de crédito=${formatBrl(creditPolicy.creditCeilingBrl)}, Resultado mensal=${monthlyResult >= 0 ? '+' : '-'}${formatBrl(Math.abs(monthlyResult))}, Vendas sugeridas=${formatBrl(creditPolicy.requiredSalesBrl)}.`,
        recommendedAction:
          creditPolicy.recoverySteps[0] ??
          'Reduza a folha mensal e realize vendas ou amortizações antes de assumir novos gastos.',
        evidenceKey: `fin-crit-${creditPolicy.severity}-${debtBrl}-${cashBrl}`,
      })
    );
  } else if (monthlyResult < 0 || creditPolicy.severity === 'alerta') {
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'financas_divida',
        severity: 'alerta',
        title: 'Déficit operacional exige controle de custos',
        message: `O clube fecha o mês no vermelho em ${formatBrl(Math.abs(monthlyResult))} (folha semanal de ${formatBrl(books.weeklyWageBill)}). Sem ajuste, o caixa de ${formatBrl(cashBrl)} perderá fôlego.`,
        observedEvidence: `Resultado operacional mensal=${monthlyResult >= 0 ? '+' : '-'}${formatBrl(Math.abs(monthlyResult))}, Caixa=${formatBrl(cashBrl)}, Dívida=${formatBrl(debtBrl)}, Folha mensal=${formatBrl(books.monthlyWageBill)}.`,
        recommendedAction: 'Renegocie contratos pesados, ajuste o preço do ingresso à divisão ou empreste atletas sem espaço.',
        evidenceKey: `fin-warn-${monthlyResult}-${debtBrl}`,
      })
    );
  } else {
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'financas_divida',
        severity: 'elogio',
        title: 'Saúde financeira sob controle',
        message: `As contas do ${club.shortName} inspiram confiança na diretoria: caixa positivo em ${formatBrl(cashBrl)} e superávit operacional mensal de ${formatBrl(monthlyResult)}.`,
        observedEvidence: `Caixa=${formatBrl(cashBrl)}, Dívida=${formatBrl(debtBrl)} (${Math.round(creditPolicy.debtToRevenueRatio * 100)}% da receita anual), Resultado mensal=+${formatBrl(monthlyResult)}.`,
        recommendedAction:
          debtBrl > 0
            ? 'Aproveite o superávit para amortizar o saldo residual da dívida e zerar juros mensais.'
            : 'Você tem margem segura para melhorar CT/base ou renovar pilares do elenco.',
        evidenceKey: `fin-ok-${cashBrl}-${debtBrl}`,
      })
    );
  }

  // --------------------------------------------------------------------------
  // 5. Análise real das metas da diretoria e posição na tabela
  // --------------------------------------------------------------------------
  const objectivesAtRisk = evaluatedObjectives.filter(
    (obj) => obj.status === 'em_risco' || obj.status === 'falhou'
  );
  const objectivesMet = evaluatedObjectives.filter((obj) => obj.status === 'cumprido');

  if (objectivesAtRisk.length > 0) {
    const primaryRisk = objectivesAtRisk[0];
    const hasFailed = objectivesAtRisk.some((obj) => obj.status === 'falhou');
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'metas_desempenho',
        severity: hasFailed || state.boardConfidence < 40 ? 'urgente' : 'alerta',
        title: hasFailed
          ? 'Meta formal descumprida pressiona o cargo'
          : 'Meta da temporada em zona de risco',
        message: `A meta "${primaryRisk.title}" está marcada como ${primaryRisk.status === 'falhou' ? 'não cumprida' : 'em risco'} com o ${club.shortName} em ${currentRank}º na ${divisionProfile.divisionName}.`,
        observedEvidence: `${objectivesAtRisk.length} meta(s) em risco/falha: "${primaryRisk.title}" (${primaryRisk.progressLabel ?? `${currentRank}º lugar`}); jogos disputados=${userRow?.played ?? 0}, confiança da diretoria=${Math.round(state.boardConfidence)}%.`,
        recommendedAction:
          primaryRisk.targetRankMax !== undefined
            ? `Priorize força máxima na liga para recuperar posições até o Top ${primaryRisk.targetRankMax}.`
            : 'Direcione a próxima semana de gestão diretamente para recuperar os indicadores da meta em risco.',
        evidenceKey: `obj-risk-${primaryRisk.id}-${primaryRisk.status}-${currentRank}`,
      })
    );
  } else if (objectivesMet.length > 0) {
    const primaryMet = objectivesMet[0];
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'metas_desempenho',
        severity: 'elogio',
        title: 'Metas encaminhadas com respaldo da diretoria',
        message: `O desempenho atual (${currentRank}º lugar na ${divisionProfile.divisionName}) mantém "${primaryMet.title}" no caminho certo e fortalece seu respaldo interno.`,
        observedEvidence: `${objectivesMet.length}/${evaluatedObjectives.length} meta(s) em status cumprido; destaque: "${primaryMet.title}" (${primaryMet.progressLabel ?? `${currentRank}º lugar`}).`,
        recommendedAction: 'Sustente a regularidade do elenco titular e administre o desgaste físico nas próximas rodadas.',
        evidenceKey: `obj-met-${primaryMet.id}-${currentRank}`,
      })
    );
  } else {
    const firstObj = evaluatedObjectives[0];
    items.push(
      makeAdviceItem(state, club.id, {
        category: 'metas_desempenho',
        severity: 'orientacao',
        title: 'Acompanhamento das metas da temporada',
        message: firstObj
          ? `A meta principal "${firstObj.title}" segue em andamento com o clube em ${currentRank}º após ${userRow?.played ?? 0} rodada(s).`
          : `O clube ocupa o ${currentRank}º lugar na ${divisionProfile.divisionName} após ${userRow?.played ?? 0} rodada(s).`,
        observedEvidence: `Posição atual=${currentRank}º, jogos=${userRow?.played ?? 0}, metas em andamento=${evaluatedObjectives.length}.`,
        recommendedAction: 'Acumule pontos nas primeiras rodadas para construir gordura na tabela e tranquilidade com a diretoria.',
        evidenceKey: `obj-prog-${currentRank}-${userRow?.played ?? 0}`,
      })
    );
  }

  items.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.id.localeCompare(b.id));

  const boardConfidence = clamp(Math.round(state.boardConfidence ?? 55), 0, 100);
  let overallTone: PersonalizedBoardAdviceReport['overallTone'] = 'equilibrio';
  if (state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined) {
    overallTone = 'ultimato';
  } else if (boardConfidence < 42 || items.some((item) => item.severity === 'urgente')) {
    overallTone = 'cobranca';
  } else if (boardConfidence >= 70 && objectivesAtRisk.length === 0) {
    overallTone = 'respaldo';
  }

  const boardMomentum = evaluateRecentFormMomentum(club, userRow?.recentForm);
  const adviceSeed = `board-head|${state.seasonYear}|${state.currentDay}|${club.id}|${overallTone}`;
  const headlineMap: Record<PersonalizedBoardAdviceReport['overallTone'], string> = {
    respaldo: pickDeterministicVariant(adviceSeed, [
      `Diretoria do ${club.shortName} respalda o trabalho (${boardConfidence}% de confiança)${boardMomentum.winStreak >= 3 ? ` embalado pelas ${boardMomentum.winStreak} vitórias seguidas` : ' com base nos indicadores reais'}.`,
      `Cúpula do ${club.shortName} mantém confiança alta (${boardConfidence}%)${boardMomentum.unbeatenStreak >= 4 ? ` durante a invencibilidade de ${boardMomentum.unbeatenStreak} jogos` : ' e sustenta o planejamento atual'}.`,
    ]),
    equilibrio: pickDeterministicVariant(adviceSeed, [
      `Diretoria do ${club.shortName} acompanha de perto o projeto (${boardConfidence}% de confiança) e aponta ajustes pontuais.`,
      `Conselho do ${club.shortName} mantém avaliação equilibrada (${boardConfidence}% de confiança) e cobra regularidade nas próximas rodadas.`,
    ]),
    cobranca: pickDeterministicVariant(adviceSeed, [
      `Diretoria do ${club.shortName} eleva a cobrança (${boardConfidence}% de confiança) diante dos alertas observados${boardMomentum.lossStreak >= 3 ? ` e das ${boardMomentum.lossStreak} derrotas seguidas` : ' na temporada'}.`,
      `Cúpula do ${club.shortName} aumenta a pressão (${boardConfidence}% de confiança) e exige resposta rápida em campo e nas metas.`,
    ]),
    ultimato: `Ultimato ativo no ${club.shortName}: diretoria exige reação imediata em ${state.ultimatumRemaining} jogo(s).`,
  };

  return {
    clubId: club.id,
    clubName: club.name,
    seasonYear: state.seasonYear,
    currentDay: state.currentDay,
    boardConfidence,
    overallTone,
    headline: sanitizeVisibleText(headlineMap[overallTone]),
    items: items.map((item) => ({
      ...item,
      title: sanitizeVisibleText(item.title),
      message: sanitizeVisibleText(item.message),
      observedEvidence: sanitizeVisibleText(item.observedEvidence),
      recommendedAction: sanitizeVisibleText(item.recommendedAction),
    })),
    observedSignalsSummary: {
      decisionsCount: decisionsLog.length,
      recentSigningsCount,
      recentSalesCount,
      promotedYouthCount,
      youthAcademyCount,
      debtBrl,
      cashBrl,
      objectivesAtRisk: objectivesAtRisk.length,
      objectivesMet: objectivesMet.length,
    },
  };
}

// ============================================================================
// 6.3 CALIBRAÇÃO REALISTA DE EXIGÊNCIA — TORCIDA E DIRETORIA (FUTEBOL BRASILEIRO)
// ============================================================================

export const CONFIDENCE_SOFT_CAP_HIGH = 78;
export const CONFIDENCE_SOFT_CAP_ELITE = 88;
export const CONFIDENCE_DIMINISHING_RATE_HIGH = 0.5;
export const CONFIDENCE_DIMINISHING_RATE_ELITE = 0.35;
export const CONFIDENCE_HONEYMOON_THRESHOLD = 85;

export interface DiminishingConfidenceResult {
  nextConfidence: number;
  effectiveDelta: number;
  dampened: boolean;
}

/**
 * Aplica retorno decrescente no topo para ganhos positivos em confiança de torcida/diretoria:
 * - Abaixo de 78%: ganho integral (1.0x)
 * - Entre 78% e 87%: amortecido em 0.5x
 * - A partir de 88%: amortecido em 0.35x (só sequências grandes, clássicos ou títulos levam a 90%+)
 * - Penalidades negativas (rawDelta <= 0) nunca são suavizadas.
 */
export function applyDiminishingConfidenceDelta(
  currentConfidence: number,
  rawDelta: number,
  bounds: { min?: number; max?: number } = {}
): DiminishingConfidenceResult {
  const min = bounds.min ?? 5;
  const max = bounds.max ?? 99;
  const base = clamp(Math.round(currentConfidence), min, max);

  if (rawDelta === 0) {
    return { nextConfidence: base, effectiveDelta: 0, dampened: false };
  }

  if (rawDelta < 0) {
    const nextConfidence = clamp(Math.round(base + rawDelta), min, max);
    return {
      nextConfidence,
      effectiveDelta: nextConfidence - base,
      dampened: false,
    };
  }

  let remaining = rawDelta;
  let cursor = base;
  let totalGain = 0;

  if (cursor < CONFIDENCE_SOFT_CAP_HIGH && remaining > 0) {
    const room = CONFIDENCE_SOFT_CAP_HIGH - cursor;
    const step = Math.min(remaining, room);
    totalGain += step;
    cursor += step;
    remaining -= step;
  }

  if (cursor < CONFIDENCE_SOFT_CAP_ELITE && remaining > 0) {
    const room = CONFIDENCE_SOFT_CAP_ELITE - cursor;
    const maxRawInBand = room / CONFIDENCE_DIMINISHING_RATE_HIGH;
    const usedRaw = Math.min(remaining, maxRawInBand);
    const gained = usedRaw * CONFIDENCE_DIMINISHING_RATE_HIGH;
    totalGain += gained;
    cursor += gained;
    remaining -= usedRaw;
  }

  if (remaining > 0) {
    totalGain += remaining * CONFIDENCE_DIMINISHING_RATE_ELITE;
  }

  const effectiveGain = Math.floor(totalGain);
  const nextConfidence = clamp(base + effectiveGain, min, max);
  return {
    nextConfidence,
    effectiveDelta: nextConfidence - base,
    dampened: effectiveGain < rawDelta,
  };
}

function isBigExpectationClub(club: Pick<Club, 'tier' | 'reputation'>): boolean {
  return club.tier === 'grande' || (club.reputation ?? 60) >= 78;
}

function computeHoneymoonErosion(params: {
  previousConfidence: number;
  won: boolean;
  drew: boolean;
  margin: number;
  isDerby: boolean;
  isGoleada: boolean;
  isPositiveUpset: boolean;
  isBigClub: boolean;
  repDiff: number;
}): number {
  const {
    previousConfidence,
    won,
    drew,
    margin,
    isDerby,
    isGoleada,
    isPositiveUpset,
    isBigClub,
    repDiff,
  } = params;

  if (previousConfidence <= CONFIDENCE_HONEYMOON_THRESHOLD) return 0;

  if (drew && !isPositiveUpset) {
    return previousConfidence > 90 ? -3 : -2;
  }

  // Vitória magra e sem brilho (1 gol de diferença) fora de clássico/zebra puxa lua-de-mel para a faixa realista
  if (
    won &&
    margin === 1 &&
    !isDerby &&
    !isGoleada &&
    !isPositiveUpset &&
    (isBigClub || repDiff >= 0)
  ) {
    return previousConfidence > 90 ? -2 : -1;
  }

  return 0;
}

export interface RealisticFanMatchInput {
  club: Pick<
    Club,
    | 'id'
    | 'name'
    | 'shortName'
    | 'tier'
    | 'reputation'
    | 'leagueId'
    | 'ticketPrice'
    | 'consecutiveWins'
    | 'consecutiveLosses'
    | 'rivalries'
  >;
  opponent: Pick<Club, 'id' | 'name' | 'shortName' | 'tier' | 'reputation' | 'rivalries'>;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  decidedByPenalties?: boolean;
  penaltyFor?: number | null;
  penaltyAgainst?: number | null;
  isDerby: boolean;
  ticketPrice: number;
  consecutiveWins: number;
  consecutiveLosses: number;
  recentForm?: readonly FormResult[];
  currentRank?: number;
  targetRankMax?: number;
  matchesPlayed?: number;
  previousConfidence: number;
}

export interface RealisticFanMatchResult {
  confidence: number;
  rawDelta: number;
  delta: number;
  honeymoonErosion: number;
  reasons: string[];
}

/**
 * Avaliação pós-jogo realista da torcida no futebol brasileiro:
 * - Calibrada pelo peso do clube (reputation/tier) e mando de campo;
 * - Vitória esperada de gigante em casa rende pouco (+1/+2); empate contra zebra cobra caro (-3 a -5);
 * - Derrota em casa ou clássico pesa forte (-7 a -11);
 * - Retorno decrescente acima de 78% (*0.5) e 88% (*0.35) + erosão natural de lua-de-mel (>85%).
 */
export function evaluateRealisticFanMatchConfidence(
  input: RealisticFanMatchInput
): RealisticFanMatchResult {
  const {
    club,
    opponent,
    isHome,
    goalsFor,
    goalsAgainst,
    decidedByPenalties,
    penaltyFor,
    penaltyAgainst,
    isDerby,
    ticketPrice,
    consecutiveWins,
    consecutiveLosses,
    recentForm,
    currentRank,
    targetRankMax,
    matchesPlayed = 0,
    previousConfidence,
  } = input;

  const won =
    goalsFor > goalsAgainst ||
    Boolean(decidedByPenalties && (penaltyFor ?? 0) > (penaltyAgainst ?? 0));
  const lost =
    goalsFor < goalsAgainst ||
    Boolean(decidedByPenalties && (penaltyFor ?? 0) < (penaltyAgainst ?? 0));
  const drew = !won && !lost;

  const isBigClub = isBigExpectationClub(club);
  const isGiantOpp = isBigExpectationClub(opponent);
  const repDiff = (club.reputation ?? 60) - (opponent.reputation ?? 60);
  const isWeakerOpp = repDiff >= 6;
  const isMuchWeakerOpp = repDiff >= 10;
  const isStrongerOpp = repDiff <= -6;
  const margin = Math.abs(goalsFor - goalsAgainst);
  const isGoleada = !decidedByPenalties && margin >= 3;
  const isPositiveUpset =
    (won && !isHome && repDiff <= -6) ||
    (won && repDiff <= -10) ||
    (drew && !isHome && repDiff <= -12);

  const reasons: string[] = [];
  let rawDelta = 0;

  if (won) {
    if (isBigClub) {
      if (isDerby) {
        rawDelta += (isHome ? 5 : 6) + (isGoleada ? 1 : 0);
        reasons.push(`Vitória em clássico sobre o ${opponent.shortName} inflamou a arquibancada.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta += isGoleada ? 3 : margin >= 2 ? 2 : 1;
        reasons.push(
          isGoleada
            ? `Goleada em casa sobre o ${opponent.shortName} convenceu a torcida.`
            : `Vitória obrigatória em casa sobre o ${opponent.shortName} manteve a torcida exigente.`
        );
      } else if (isHome) {
        rawDelta += isGoleada ? 4 : margin >= 2 ? 3 : 2;
        reasons.push(`Vitória em casa diante do ${opponent.shortName} somou crédito na arquibancada.`);
      } else if (isWeakerOpp) {
        rawDelta += isGoleada ? 3 : 2;
        reasons.push(`Vitória fora de casa sobre o ${opponent.shortName} cumpriu o esperado.`);
      } else {
        rawDelta += isGoleada ? 5 : 4;
        reasons.push(`Grande vitória fora de casa sobre o ${opponent.shortName} empolgou o torcedor.`);
      }
    } else {
      if (isDerby) {
        rawDelta += isGoleada ? 7 : 6;
        reasons.push(`Triunfo em clássico diante do ${opponent.shortName} levou a torcida ao delírio.`);
      } else if (isStrongerOpp || isGiantOpp) {
        rawDelta += (!isHome ? 6 : 5) + (isGoleada ? 1 : 0);
        reasons.push(`Vitória histórica contra o favorito ${opponent.shortName} fez a torcida explodir.`);
      } else if (!isHome) {
        rawDelta += isGoleada ? 5 : 4;
        reasons.push(`Vitória fora de casa contra o ${opponent.shortName} elevou o moral da arquibancada.`);
      } else if (isWeakerOpp) {
        rawDelta += isGoleada ? 3 : 2;
        reasons.push(`Dever de casa cumprido diante do ${opponent.shortName}.`);
      } else {
        rawDelta += isGoleada ? 4 : 3;
        reasons.push(`Vitória sólida em casa diante do ${opponent.shortName} animou a torcida.`);
      }
    }
  } else if (drew) {
    if (isBigClub) {
      if (isHome && isMuchWeakerOpp) {
        rawDelta -= 5;
        reasons.push(`Empate em casa contra o ${opponent.shortName} gerou vaias e forte cobrança na arquibancada.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta -= 4;
        reasons.push(`Tropeço em casa diante do ${opponent.shortName} irritou a torcida.`);
      } else if (isHome && isDerby) {
        rawDelta -= 1;
        reasons.push(`Empate em casa no clássico deixou sensação de oportunidade perdida.`);
      } else if (isHome) {
        rawDelta -= 2;
        reasons.push(`Empate em casa contra o ${opponent.shortName} cobrou desgaste na arquibancada.`);
      } else if (isMuchWeakerOpp) {
        rawDelta -= 2;
        reasons.push(`Empate fora contra adversário bem inferior (${opponent.shortName}) gerou reclamação.`);
      } else if (isStrongerOpp || isDerby) {
        rawDelta += 1;
        reasons.push(`Empate fora diante do ${opponent.shortName} foi visto com respeito pela torcida.`);
      }
    } else {
      if (!isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta += 2;
        reasons.push(`Empate fora contra o gigante ${opponent.shortName} foi celebrado pela torcida.`);
      } else if (isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta += 1;
        reasons.push(`Ponto conquistado contra o favorito ${opponent.shortName} agradou a arquibancada.`);
      } else if (isHome && isMuchWeakerOpp) {
        rawDelta -= 3;
        reasons.push(`Empate em casa diante de adversário mais fraco (${opponent.shortName}) frustrou a torcida.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta -= 2;
        reasons.push(`Empate em casa contra o ${opponent.shortName} deixou a arquibancada insatisfeita.`);
      }
    }
  } else {
    // Derrota
    if (isBigClub) {
      if (isDerby) {
        rawDelta -= isHome ? 11 : 10;
        reasons.push(`Derrota em clássico para o ${opponent.shortName} detonou protestos fortes da torcida.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta -= isMuchWeakerOpp || isGoleada ? 11 : 10;
        reasons.push(`Derrota em casa para o ${opponent.shortName} gerou revolta nas arquibancadas.`);
      } else if (isHome) {
        rawDelta -= isGoleada ? 10 : 8;
        reasons.push(`Derrota em casa diante do ${opponent.shortName} derrubou o clima no estádio.`);
      } else if (isMuchWeakerOpp) {
        rawDelta -= isGoleada ? 10 : 8;
        reasons.push(`Derrota fora para adversário muito inferior (${opponent.shortName}) provocou forte cobrança.`);
      } else {
        rawDelta -= isGoleada ? 8 : 6;
        reasons.push(`Revés fora diante do ${opponent.shortName} aumentou a impaciência da torcida.`);
      }
    } else {
      if (isDerby) {
        rawDelta -= isHome ? 9 : 8;
        reasons.push(`Derrota no clássico para o ${opponent.shortName} machucou muito a torcida.`);
      } else if (!isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta -= isGoleada ? 4 : margin >= 2 ? 3 : 2;
        reasons.push(`Derrota fora diante do favorito ${opponent.shortName} foi absorvida com cobrança moderada.`);
      } else if (isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta -= isGoleada ? 6 : 4;
        reasons.push(`Derrota em casa contra o ${opponent.shortName} pesou no ambiente da torcida.`);
      } else if (isHome) {
        rawDelta -= isGoleada ? 9 : isWeakerOpp ? 8 : 7;
        reasons.push(`Derrota em casa para o ${opponent.shortName} gerou forte insatisfação nas arquibancadas.`);
      } else {
        rawDelta -= isGoleada ? 7 : 5;
        reasons.push(`Derrota fora para o ${opponent.shortName} reduziu a confiança da torcida.`);
      }
    }
  }

  // Sequências reais (vitória só recompensa sequência longa; derrota pune rápido)
  if (won) {
    if (consecutiveWins >= 6) {
      rawDelta += 2;
      reasons.push(`Campanha histórica de ${consecutiveWins} vitórias seguidas embala a arquibancada.`);
    } else if (consecutiveWins >= 4) {
      rawDelta += 1;
      reasons.push(`Sequência de ${consecutiveWins} vitórias seguidas fortalece o respaldo popular.`);
    }
  } else if (lost) {
    if (consecutiveLosses >= 5) {
      rawDelta -= 5;
      reasons.push(`Crise aguda de ${consecutiveLosses} derrotas seguidas leva a torcida ao limite.`);
    } else if (consecutiveLosses >= 3) {
      rawDelta -= 4;
      reasons.push(`Sequência de ${consecutiveLosses} derrotas seguidas dispara protestos.`);
    } else if (consecutiveLosses >= 2) {
      rawDelta -= 2;
      reasons.push(`Segunda derrota seguida acende sinal vermelho na arquibancada.`);
    }
  } else {
    const momentum = evaluateRecentFormMomentum(club, recentForm);
    if (momentum.winlessStreak >= 4) {
      rawDelta -= 2;
      reasons.push(`Jejum de ${momentum.winlessStreak} jogos sem vencer esgota a paciência da torcida.`);
    }
  }

  // Pressão por posição na tabela após 4+ rodadas
  if (matchesPlayed >= 4 && currentRank !== undefined && targetRankMax !== undefined) {
    if (currentRank >= targetRankMax + 4) {
      rawDelta -= 2;
      reasons.push(`Campanha abaixo da expectativa (${currentRank}º para meta Top ${targetRankMax}) mantém cobrança alta.`);
    } else if (currentRank > targetRankMax && !won) {
      rawDelta -= 1;
      reasons.push(`Clube fora da zona-alvo (${currentRank}º) aumenta a impaciência nas arquibancadas.`);
    }
  }

  // Preço do ingresso pela divisão (ingresso caro pune sempre; popular só ajuda a reconstruir se confiança baixa)
  const tier = inferClubTier(club);
  const [minTicket, maxTicket] = getDivisionEconomicProfile(tier).defaultTicketPriceRangeBrl;
  if (ticketPrice > maxTicket + 10) {
    rawDelta -= 2;
    reasons.push(`Ingresso caro (R$ ${Math.round(ticketPrice)}) gera reclamação constante da torcida.`);
  } else if (ticketPrice <= minTicket && isHome && won && previousConfidence < 62) {
    rawDelta += 1;
    reasons.push(`Ingresso popular (R$ ${Math.round(ticketPrice)}) ajudou a reaproximar a torcida.`);
  }

  const applied = applyDiminishingConfidenceDelta(previousConfidence, rawDelta, {
    min: 5,
    max: 99,
  });

  const honeymoonErosion = computeHoneymoonErosion({
    previousConfidence,
    won,
    drew,
    margin,
    isDerby,
    isGoleada,
    isPositiveUpset,
    isBigClub,
    repDiff,
  });

  let nextConfidence = applied.nextConfidence;
  if (honeymoonErosion < 0) {
    nextConfidence = clamp(nextConfidence + honeymoonErosion, 5, 99);
    reasons.push(
      `Com a exigência em alta (${Math.round(previousConfidence)}%), a torcida cobra atuação mais convincente (${honeymoonErosion}).`
    );
  } else if (applied.dampened && rawDelta > 0) {
    reasons.push(`No topo da confiança, manter a torcida acima de ${CONFIDENCE_SOFT_CAP_HIGH}% exige grandes resultados.`);
  }

  return {
    confidence: nextConfidence,
    rawDelta,
    delta: nextConfidence - clamp(Math.round(previousConfidence), 5, 99),
    honeymoonErosion,
    reasons,
  };
}

export interface RealisticBoardMatchInput {
  club: Pick<
    Club,
    | 'id'
    | 'name'
    | 'shortName'
    | 'tier'
    | 'reputation'
    | 'leagueId'
    | 'budget'
    | 'debt'
    | 'players'
    | 'stadiumCapacity'
    | 'ticketPrice'
    | 'staff'
    | 'facilities'
    | 'sponsor'
    | 'socioCount'
    | 'consecutiveWins'
    | 'consecutiveLosses'
    | 'clubProfile'
  >;
  opponent: Pick<Club, 'id' | 'name' | 'shortName' | 'tier' | 'reputation'>;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  decidedByPenalties?: boolean;
  penaltyFor?: number | null;
  penaltyAgainst?: number | null;
  isDerby?: boolean;
  currentRank: number;
  targetRankMax: number;
  matchesPlayed: number;
  previousConfidence: number;
  ultimatumRemaining: number | null;
}

export interface RealisticBoardMatchResult {
  confidence: number;
  rawDelta: number;
  delta: number;
  honeymoonErosion: number;
  alertActive: boolean;
  ultimatumRemaining: number | null;
  fired: boolean;
  reasons: string[];
}

/**
 * Avaliação pós-jogo realista da diretoria:
 * - Calibrada por expectativa de clube (grande vs médio/pequeno);
 * - Cobra forte quando fora da meta após 4+ rodadas ou com déficit severo de caixa;
 * - Impede recuperação fácil por vitórias isoladas quando tabela ou caixa estão no vermelho;
 * - Aplica retorno decrescente acima de 78% (*0.5) e 88% (*0.35) + erosão natural de lua-de-mel (>85%).
 */
export function evaluateRealisticBoardMatchConfidence(
  input: RealisticBoardMatchInput
): RealisticBoardMatchResult {
  const {
    club,
    opponent,
    isHome,
    goalsFor,
    goalsAgainst,
    decidedByPenalties,
    penaltyFor,
    penaltyAgainst,
    isDerby = false,
    currentRank,
    targetRankMax,
    matchesPlayed,
    previousConfidence,
    ultimatumRemaining,
  } = input;

  const won =
    goalsFor > goalsAgainst ||
    Boolean(decidedByPenalties && (penaltyFor ?? 0) > (penaltyAgainst ?? 0));
  const lost =
    goalsFor < goalsAgainst ||
    Boolean(decidedByPenalties && (penaltyFor ?? 0) < (penaltyAgainst ?? 0));
  const drew = !won && !lost;

  const isBigClub = isBigExpectationClub(club);
  const isGiantOpp = isBigExpectationClub(opponent);
  const repDiff = (club.reputation ?? 60) - (opponent.reputation ?? 60);
  const isWeakerOpp = repDiff >= 6;
  const isMuchWeakerOpp = repDiff >= 10;
  const isStrongerOpp = repDiff <= -6;
  const margin = Math.abs(goalsFor - goalsAgainst);
  const isGoleada = !decidedByPenalties && margin >= 3;
  const isPositiveUpset =
    (won && !isHome && repDiff <= -6) ||
    (won && repDiff <= -10) ||
    (drew && !isHome && repDiff <= -12);

  const reasons: string[] = [];
  let rawDelta = 0;

  if (won) {
    if (isBigClub) {
      if (isDerby) {
        rawDelta += isHome ? 3 : 4;
        reasons.push(`Vitória no clássico contra o ${opponent.shortName} fortaleceu o respaldo da diretoria.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta += isGoleada ? 2 : 1;
        reasons.push(`Diretoria considerou a vitória em casa sobre o ${opponent.shortName} obrigação cumprida.`);
      } else if (isHome) {
        rawDelta += isGoleada ? 3 : 2;
        reasons.push(`Resultado positivo em casa diante do ${opponent.shortName} manteve estabilidade no conselho.`);
      } else if (isWeakerOpp) {
        rawDelta += 2;
        reasons.push(`Vitória fora sobre o ${opponent.shortName} confirmou o planejamento da cúpula.`);
      } else {
        rawDelta += isGoleada ? 4 : 3;
        reasons.push(`Vitória de peso fora de casa sobre o ${opponent.shortName} ampliou o crédito na diretoria.`);
      }
    } else {
      if (isStrongerOpp || isGiantOpp) {
        rawDelta += !isHome ? 5 : 4;
        reasons.push(`Vitória expressiva sobre o favorito ${opponent.shortName} elevou muito o respaldo da diretoria.`);
      } else if (isDerby) {
        rawDelta += 4;
        reasons.push(`Vitória em clássico diante do ${opponent.shortName} ganhou pontos importantes no conselho.`);
      } else if (!isHome) {
        rawDelta += isGoleada ? 4 : 3;
        reasons.push(`Vitória fora de casa sobre o ${opponent.shortName} agradou à cúpula.`);
      } else if (isWeakerOpp) {
        rawDelta += 2;
        reasons.push(`Vitória esperada em casa sobre o ${opponent.shortName} cumpriu a meta da rodada.`);
      } else {
        rawDelta += 3;
        reasons.push(`Vitória sólida em casa manteve o ambiente favorável na diretoria.`);
      }
    }
  } else if (drew) {
    if (isBigClub) {
      if (isHome && isMuchWeakerOpp) {
        rawDelta -= 3;
        reasons.push(`Empate em casa contra adversário muito inferior (${opponent.shortName}) gerou cobrança no conselho.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta -= 2;
        reasons.push(`Empate em casa diante do ${opponent.shortName} ficou abaixo da expectativa da diretoria.`);
      } else if (isHome) {
        rawDelta -= 1;
        reasons.push(`Empate como mandante diante do ${opponent.shortName} rendeu leve desgaste interno.`);
      } else if (isMuchWeakerOpp) {
        rawDelta -= 2;
        reasons.push(`Empate fora contra equipe bem mais fraca (${opponent.shortName}) frustrou a diretoria.`);
      } else if (isStrongerOpp) {
        rawDelta += 1;
        reasons.push(`Empate fora contra rival forte (${opponent.shortName}) foi bem avaliado pela diretoria.`);
      }
    } else {
      if (!isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta += 2;
        reasons.push(`Empate fora contra o favorito ${opponent.shortName} somou crédito na gestão.`);
      } else if (isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta += 1;
        reasons.push(`Empate competitivo frente ao ${opponent.shortName} foi visto com bons olhos.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta -= 2;
        reasons.push(`Empate em casa contra o ${opponent.shortName} cobrou pontos junto à diretoria.`);
      }
    }
  } else {
    // Derrota
    if (isBigClub) {
      if (isDerby) {
        rawDelta -= isHome ? 8 : 7;
        reasons.push(`Derrota em clássico para o ${opponent.shortName} gerou forte pressão no conselho gestor.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta -= isMuchWeakerOpp || isGoleada ? 8 : 7;
        reasons.push(`Derrota em casa para o ${opponent.shortName} abalou seriamente a confiança da diretoria.`);
      } else if (isHome) {
        rawDelta -= isGoleada ? 7 : 6;
        reasons.push(`Derrota em casa para o ${opponent.shortName} pesou muito na avaliação da cúpula.`);
      } else if (isMuchWeakerOpp) {
        rawDelta -= 7;
        reasons.push(`Derrota inesperada fora para o ${opponent.shortName} elevou a cobrança interna.`);
      } else {
        rawDelta -= isGoleada ? 6 : 5;
        reasons.push(`Derrota diante do ${opponent.shortName} reduziu a margem de confiança da diretoria.`);
      }
    } else {
      if (!isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta -= isGoleada ? 4 : margin >= 2 ? 3 : 2;
        reasons.push(`Derrota fora contra o gigante ${opponent.shortName} teve impacto contido na diretoria.`);
      } else if (isHome && (isStrongerOpp || isGiantOpp)) {
        rawDelta -= isGoleada ? 4 : 3;
        reasons.push(`Derrota em casa frente ao ${opponent.shortName} gerou cobrança moderada.`);
      } else if (isDerby) {
        rawDelta -= 6;
        reasons.push(`Derrota em clássico para o ${opponent.shortName} pesou no conselho.`);
      } else if (isHome && isWeakerOpp) {
        rawDelta -= 6;
        reasons.push(`Derrota em casa para adversário inferior (${opponent.shortName}) gerou alerta na diretoria.`);
      } else {
        rawDelta -= isGoleada ? 6 : 5;
        reasons.push(`Derrota na rodada pesou negativamente na avaliação da cúpula.`);
      }
    }
  }

  // Cobrança real pela meta de tabela após 4+ rodadas
  const rankGap = currentRank - targetRankMax;
  const isOffTarget = matchesPlayed >= 4 && rankGap > 0;
  if (isOffTarget) {
    const rankPenalty = rankGap >= 4 ? -3 : -2;
    rawDelta += rankPenalty;
    reasons.push(
      `Posição (${currentRank}º) fora da meta da diretoria (Top ${targetRankMax}) após ${matchesPlayed} rodadas pressiona o cargo (${rankPenalty}).`
    );
  } else if (matchesPlayed >= 4 && won && rankGap <= -3) {
    rawDelta += 1;
  }

  // Disciplina financeira / déficit de caixa
  const creditSeverity = inferFinancialPressure(club);
  const severeCashDeficit = club.budget < -1_000_000 || creditSeverity === 'corte_total';
  const moderateCashDeficit = club.budget < 0 || creditSeverity === 'restricao';
  if (severeCashDeficit) {
    rawDelta -= 3;
    reasons.push(`Déficit severo de caixa (${formatBrl(club.budget)}) gera pressão direta do conselho financeiro (-3).`);
  } else if (moderateCashDeficit) {
    rawDelta -= 2;
    reasons.push(`Caixa no vermelho (${formatBrl(club.budget)}) reduz a nota de governança (-2).`);
  }

  // Se estiver fora da meta ou com caixa crítico, vitória isolada não dispara confiança
  if ((isOffTarget || severeCashDeficit) && won && rawDelta > 1) {
    rawDelta = 1;
    reasons.push(`Diretoria segura o otimismo: vitória isolada não apaga a cobrança por meta e caixa.`);
  }

  // Sequência negativa
  if (lost) {
    if ((club.consecutiveLosses ?? 0) >= 3) {
      rawDelta -= 3;
      reasons.push(`Sequência de ${club.consecutiveLosses} derrotas consecutivas esgota a paciência da diretoria (-3).`);
    } else if ((club.consecutiveLosses ?? 0) >= 2) {
      rawDelta -= 1;
      reasons.push(`Segunda derrota seguida amplia a cobrança interna da diretoria (-1).`);
    }
  }

  // Arquétipos de cultura do clube (sem bônus grátis em vitória normal)
  const archetypes = club.clubProfile?.archetypes ?? [];
  if (!won) {
    if (archetypes.includes('troca_muito_treinador')) {
      rawDelta -= 1;
      reasons.push(`Cultura imediatista do clube acelera a cobrança sobre resultados.`);
    } else if (archetypes.includes('protege_treinador') && lost) {
      rawDelta += 1;
      reasons.push(`Diretoria costuma dar respaldo de médio prazo ao trabalho técnico.`);
    }
  }
  if (isHome && lost && archetypes.includes('torcida_grande')) {
    rawDelta -= 1;
  }

  const applied = applyDiminishingConfidenceDelta(previousConfidence, rawDelta, {
    min: 5,
    max: 99,
  });

  const honeymoonErosion = computeHoneymoonErosion({
    previousConfidence,
    won,
    drew,
    margin,
    isDerby,
    isGoleada,
    isPositiveUpset,
    isBigClub,
    repDiff,
  });

  let nextConfidence = applied.nextConfidence;
  if (honeymoonErosion < 0) {
    nextConfidence = clamp(nextConfidence + honeymoonErosion, 5, 99);
    reasons.push(
      `No topo da avaliação (${Math.round(previousConfidence)}%), a diretoria cobra desempenho mais convincente (${honeymoonErosion}).`
    );
  }

  const alertActive = nextConfidence < 35;
  let nextUltimatum = ultimatumRemaining;
  let fired = false;

  if (nextConfidence >= 38 && nextUltimatum !== null) {
    nextUltimatum = null;
    reasons.push(`Reação em campo encerrou o ultimato da diretoria.`);
  } else if (nextUltimatum !== null) {
    if (won && nextConfidence >= 30) {
      nextUltimatum = null;
      reasons.push(`Vitória decisiva durante o ultimato devolveu fôlego ao comando técnico.`);
    } else {
      nextUltimatum = nextUltimatum - 1;
      if (nextUltimatum <= 0 && nextConfidence < 32) {
        fired = true;
        reasons.push(`Ultimato de 3 jogos não cumprido com confiança em ${nextConfidence}%: demissão recomendada.`);
      } else {
        reasons.push(`Ultimato ativo: restam ${Math.max(1, nextUltimatum)} partida(s) para recuperar resultados.`);
      }
    }
  } else if (nextConfidence < 20) {
    nextUltimatum = 3;
    reasons.push(`Confiança crítica (${nextConfidence}% < 20%): diretoria impôs ultimato de 3 jogos!`);
  } else if (alertActive) {
    reasons.push(`Confiança em ${nextConfidence}% (< 35%): alerta formal emitido pelo conselho.`);
  }

  return {
    confidence: nextConfidence,
    rawDelta,
    delta: nextConfidence - clamp(Math.round(previousConfidence), 5, 99),
    honeymoonErosion,
    alertActive,
    ultimatumRemaining: nextUltimatum,
    fired,
    reasons,
  };
}

export interface MonthlyBoardPressureResult {
  delta: number;
  nextBoardConfidence: number;
  alertActive: boolean;
  reasons: string[];
}

/**
 * Revisão mensal da diretoria sobre cumprimento de meta de tabela (4+ rodadas)
 * e saúde de caixa. Aplica pressão real (-2 a -4) quando o clube está fora da meta
 * ou no vermelho; não distribui bônus gratuitos em meses normais.
 */
export function evaluateMonthlyBoardPressure(state: GameState): MonthlyBoardPressureResult {
  const userClub = resolveUserClub(state);
  const baseConf = clamp(Math.round(state.boardConfidence ?? 60), 5, 99);
  if (!userClub) {
    return {
      delta: 0,
      nextBoardConfidence: baseConf,
      alertActive: baseConf < 35,
      reasons: [],
    };
  }

  const standings = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  const rankIdx = standings.findIndex((row) => row.clubId === userClub.id);
  const currentRank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const matchesPlayed = rankIdx >= 0 ? standings[rankIdx].played : 0;
  const rankObj = (state.objectives ?? []).find((obj) => obj.targetRankMax !== undefined);
  const targetRankMax = rankObj?.targetRankMax ?? 8;

  const reasons: string[] = [];
  let rawPenalty = 0;

  if (matchesPlayed >= 4 && currentRank > targetRankMax) {
    const gap = currentRank - targetRankMax;
    const rankPenalty = gap >= 4 ? -3 : -2;
    rawPenalty += rankPenalty;
    reasons.push(
      `Balanço mensal: ${userClub.shortName} em ${currentRank}º (meta Top ${targetRankMax}) elevou a pressão da diretoria (${rankPenalty}).`
    );
  }

  const creditSeverity = inferFinancialPressure(userClub);
  if (userClub.budget < -1_000_000 || creditSeverity === 'corte_total') {
    rawPenalty -= 3;
    reasons.push(
      `Balanço mensal: déficit severo de caixa (${formatBrl(userClub.budget)}) gerou cobrança financeira do conselho.`
    );
  } else if (userClub.budget < 0 || creditSeverity === 'restricao') {
    rawPenalty -= 2;
    reasons.push(
      `Balanço mensal: contas no vermelho (${formatBrl(userClub.budget)}) desgastaram a avaliação da diretoria.`
    );
  }

  const clampedPenalty = clamp(rawPenalty, -4, 0);
  const nextBoardConfidence = clamp(baseConf + clampedPenalty, 5, 99);
  return {
    delta: nextBoardConfidence - baseConf,
    nextBoardConfidence,
    alertActive: nextBoardConfidence < 35,
    reasons,
  };
}

export interface NarrativeConfidenceContext {
  lastMatchOutcome: 'win' | 'draw' | 'loss' | null;
  lossStreak: number;
  winlessStreak: number;
  isOffTarget: boolean;
  isUnderPressure: boolean;
}

/**
 * Extrai contexto esportivo real do save para calibrar coletivas de imprensa e cenas interativas.
 */
export function extractConfidenceNarrativeContext(state: GameState): NarrativeConfidenceContext {
  const userClub = resolveUserClub(state);
  if (!userClub) {
    return {
      lastMatchOutcome: null,
      lossStreak: 0,
      winlessStreak: 0,
      isOffTarget: false,
      isUnderPressure: false,
    };
  }

  const standings = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  const rankIdx = standings.findIndex((row) => row.clubId === userClub.id);
  const currentRank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = rankIdx >= 0 ? standings[rankIdx] : null;
  const matchesPlayed = userRow?.played ?? 0;
  const rankObj = (state.objectives ?? []).find((obj) => obj.targetRankMax !== undefined);
  const targetRankMax = rankObj?.targetRankMax ?? 8;
  const isOffTarget = matchesPlayed >= 4 && currentRank > targetRankMax;

  const latestMatch = [...(state.fixtures ?? [])]
    .filter((f) => f.played && (f.homeClubId === userClub.id || f.awayClubId === userClub.id))
    .sort((a, b) => b.day - a.day || b.round - a.round)[0];

  let lastMatchOutcome: 'win' | 'draw' | 'loss' | null = null;
  if (latestMatch) {
    const isHome = latestMatch.homeClubId === userClub.id;
    const oppId = isHome ? latestMatch.awayClubId : latestMatch.homeClubId;
    const opponent = state.clubs.find((c) => c.id === oppId);
    if (opponent) {
      lastMatchOutcome = evaluatePostMatchClimate({
        fixture: latestMatch,
        userClub,
        opponent,
        isUserHome: isHome,
        recentForm: userRow?.recentForm,
        boardConfidence: state.boardConfidence,
        supporterConfidence: state.supporterConfidence,
        ultimatumRemaining: state.ultimatumRemaining,
      }).outcome;
    }
  }

  const momentum = evaluateRecentFormMomentum(userClub, userRow?.recentForm);
  const isUnderPressure =
    state.boardConfidence < 50 ||
    state.supporterConfidence < 48 ||
    (state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined);

  return {
    lastMatchOutcome,
    lossStreak: Math.max(momentum.lossStreak, userClub.consecutiveLosses ?? 0),
    winlessStreak: momentum.winlessStreak,
    isOffTarget,
    isUnderPressure,
  };
}

const ARROGANT_OR_BROKEN_PROMISE_RE =
  /promet|t[ií]tulo|imbat[ií]vel|superior|f[aá]cil|calou|ningu[eé]m segura|atropel|arrog|desculp|culpa.*arbitr|critica.*torcida|vaias.*injust|mandou.*recado|provoc|ousad|banca.*virada/i;

export interface CalibrateNarrativeImpactInput {
  rawBoardDelta: number;
  rawSupporterDelta: number;
  previousBoardConfidence: number;
  previousSupporterConfidence: number;
  optionId?: string;
  label?: string;
  headline?: string;
  kind: 'press' | 'scene';
  sceneTrigger?: string;
  context: NarrativeConfidenceContext;
}

export interface CalibratedNarrativeImpactResult {
  nextBoardConfidence: number;
  nextSupporterConfidence: number;
  boardDelta: number;
  supporterDelta: number;
  backfired: boolean;
}

function capSpeechPositiveDelta(
  rawDelta: number,
  maxAllowed: number
): number {
  if (rawDelta <= 0) return rawDelta;
  if (maxAllowed <= 0) return 0;
  if (rawDelta >= 4) return Math.min(maxAllowed, 2);
  return Math.min(maxAllowed, 1);
}

/**
 * Calibra ganhos e punições de coletivas de imprensa e cenas interativas:
 * - Limita ganhos fáceis de microfone a no máximo +1/+2 (reduzindo bônus inflados de +4/+5);
 * - Sem resultado em campo (derrota, jejum ou fora da meta), falar bem rende no máximo +1;
 * - Respostas arrogantes, promessas vazias ou negativas após derrota/crise cobram forte (-3 a -6);
 * - Aplica retorno decrescente acima de 78% e 88% para torcida e diretoria.
 */
export function calibrateNarrativeConfidenceImpact(
  input: CalibrateNarrativeImpactInput
): CalibratedNarrativeImpactResult {
  const {
    rawBoardDelta,
    rawSupporterDelta,
    previousBoardConfidence,
    previousSupporterConfidence,
    optionId = '',
    label = '',
    headline = '',
    kind,
    sceneTrigger,
    context,
  } = input;

  const combinedText = `${optionId} ${label} ${headline}`;
  const isArrogantOrEmptyPromise = ARROGANT_OR_BROKEN_PROMISE_RE.test(combinedText);
  const afterDefeatOrSlump =
    context.lastMatchOutcome === 'loss' ||
    context.lossStreak >= 2 ||
    context.winlessStreak >= 3;

  const isSeasonEnd = kind === 'scene' && sceneTrigger === 'season_end';
  const maxBoardGain = isSeasonEnd
    ? 2
    : afterDefeatOrSlump || context.isOffTarget || context.isUnderPressure || sceneTrigger === 'crisis'
      ? 1
      : 2;
  const maxSupporterGain = isSeasonEnd
    ? 2
    : afterDefeatOrSlump || context.isOffTarget || context.isUnderPressure || sceneTrigger === 'crisis'
      ? 1
      : 2;

  let calibratedBoardRaw =
    rawBoardDelta > 0 ? capSpeechPositiveDelta(rawBoardDelta, maxBoardGain) : rawBoardDelta;
  let calibratedSupRaw =
    rawSupporterDelta > 0 ? capSpeechPositiveDelta(rawSupporterDelta, maxSupporterGain) : rawSupporterDelta;
  let backfired = false;

  // Respostas explicitamente negativas cobram mais caro (-3 a -6)
  if (rawBoardDelta < 0) {
    calibratedBoardRaw = clamp(
      rawBoardDelta - (afterDefeatOrSlump ? 2 : 1),
      -6,
      -3
    );
  }
  if (rawSupporterDelta < 0) {
    calibratedSupRaw = clamp(
      rawSupporterDelta - (afterDefeatOrSlump ? 2 : 1),
      -6,
      -3
    );
  }

  // Discurso arrogante ou promessa vazia após derrota/crise sai pela culatra
  if (afterDefeatOrSlump && isArrogantOrEmptyPromise) {
    backfired = true;
    const severity = context.lossStreak >= 3 || context.isUnderPressure ? -5 : -4;
    calibratedSupRaw = Math.min(calibratedSupRaw, severity);
    calibratedBoardRaw = Math.min(
      calibratedBoardRaw,
      context.lossStreak >= 3 || context.isUnderPressure ? -4 : -3
    );
  }

  const boardApplied = applyDiminishingConfidenceDelta(
    previousBoardConfidence,
    calibratedBoardRaw,
    { min: 10, max: 99 }
  );
  const supApplied = applyDiminishingConfidenceDelta(
    previousSupporterConfidence,
    calibratedSupRaw,
    { min: 10, max: 99 }
  );

  return {
    nextBoardConfidence: boardApplied.nextConfidence,
    nextSupporterConfidence: supApplied.nextConfidence,
    boardDelta: boardApplied.effectiveDelta,
    supporterDelta: supApplied.effectiveDelta,
    backfired,
  };
}
