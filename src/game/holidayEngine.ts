import type { ScreenNavigationIntent } from './careerGuidance';
import {
  SEASON_TRANSFER_WINDOWS,
  getTransferWindowStatus,
  rejectIncomingTransferOffer,
} from './marketDealsEngine';
import {
  advanceDay,
  getNextUserFixture,
  getUserClub,
  isMatchDay,
  simulateCurrentRound,
  skipCareerScene,
  skipPressConference,
} from './simulationLoop';
import type { Club, GameState, MatchFixture, Player, ScreenId } from './types';
import { FORMATION_SLOTS, formatCareerDate, pickBestLineup } from './worldGenerator';

export type HolidayDurationPreset =
  | '7d'
  | '14d'
  | '30d'
  | '90d'
  | 'until_transfer_window'
  | 'until_end_of_season';

export interface HolidayConfig {
  assistantAutoLineup: boolean;
  assistantUseCurrentTactic: boolean;
  autoRejectTransferOffers: boolean;
  pauseOnTransferOffer: boolean;
  pauseOnStarterInjury: boolean;
  pauseOnDecisiveMatch: boolean;
  pauseOnJobRisk: boolean;
  pauseOnSeasonEnd: boolean;
  speedMs: number;
}

export type HolidayPauseReasonCode =
  | 'target_reached'
  | 'transfer_offer'
  | 'starter_injury'
  | 'decisive_match'
  | 'job_risk'
  | 'season_end'
  | 'squad_insufficient'
  | 'manual_stop';

export interface HolidayPauseReason {
  code: HolidayPauseReasonCode;
  title: string;
  detail: string;
  targetScreen?: ScreenId;
  targetIntent?: ScreenNavigationIntent;
}

export interface HolidayMatchLog {
  fixtureId: string;
  day: number;
  dateLabel: string;
  competitionName: string;
  stageLabel?: string;
  opponentName: string;
  opponentShortName: string;
  isHome: boolean;
  userGoals: number;
  opponentGoals: number;
  outcome: 'V' | 'E' | 'D';
  decidedByPenalties?: boolean;
  penaltyScore?: string;
  isDecisive: boolean;
}

export interface HolidayInjuryLog {
  playerId: string;
  playerName: string;
  days: number;
  isStarter: boolean;
  day: number;
}

export interface HolidayEventLog {
  id: string;
  day: number;
  dateLabel: string;
  tone: 'info' | 'positive' | 'warning' | 'danger';
  text: string;
}

export interface HolidaySummary {
  preset: HolidayDurationPreset;
  startDay: number;
  currentDay: number;
  targetDay: number;
  startSeasonYear: number;
  currentSeasonYear: number;
  daysSimulated: number;
  totalTargetDays: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  initialBudget: number;
  currentBudget: number;
  budgetDelta: number;
  injuries: HolidayInjuryLog[];
  offersReceived: number;
  offersRejected: number;
  matches: HolidayMatchLog[];
  events: HolidayEventLog[];
  pauseReason: HolidayPauseReason | null;
  completed: boolean;
}

export interface HolidayTargetDateInfo {
  preset: HolidayDurationPreset;
  targetDay: number;
  estimatedDays: number;
  targetDateLabel: string;
  description: string;
}

export interface HolidayStepResult {
  nextState: GameState;
  pauseReason: HolidayPauseReason | null;
  matchPlayed: HolidayMatchLog | null;
  events: HolidayEventLog[];
  newInjuries: HolidayInjuryLog[];
  offersReceivedDelta: number;
  offersRejectedDelta: number;
}

export const DEFAULT_HOLIDAY_CONFIG: HolidayConfig = {
  assistantAutoLineup: true,
  assistantUseCurrentTactic: true,
  autoRejectTransferOffers: false,
  pauseOnTransferOffer: true,
  pauseOnStarterInjury: true,
  pauseOnDecisiveMatch: true,
  pauseOnJobRisk: true,
  pauseOnSeasonEnd: true,
  speedMs: 180,
};

const MINIMUM_HOLIDAY_SQUAD_SIZE = 18;

export function computeHolidayTargetDate(
  state: GameState,
  preset: HolidayDurationPreset
): HolidayTargetDateInfo {
  const currentDay = state.currentDay;
  let targetDay = currentDay + 7;
  let description = 'Simula 7 dias corridos com o Auxiliar Técnico no comando.';

  switch (preset) {
    case '7d':
      targetDay = currentDay + 7;
      description = 'Avança 1 semana de calendário e partidas.';
      break;
    case '14d':
      targetDay = currentDay + 14;
      description = 'Avança 2 semanas de treinos e rodadas.';
      break;
    case '30d':
      targetDay = currentDay + 30;
      description = 'Avança 1 mês completo, incluindo fechamento financeiro.';
      break;
    case '90d':
      targetDay = currentDay + 90;
      description = 'Simulação longa de 3 meses de temporada.';
      break;
    case 'until_transfer_window': {
      const windowStatus = getTransferWindowStatus(currentDay);
      const secondWindow = SEASON_TRANSFER_WINDOWS[1];
      if (!windowStatus.isOpen && windowStatus.nextOpenDay !== null) {
        targetDay = Math.max(currentDay + 1, windowStatus.nextOpenDay);
        description = `Avança até a abertura da ${secondWindow.name}.`;
      } else if (windowStatus.isOpen && currentDay <= SEASON_TRANSFER_WINDOWS[0].endDay) {
        targetDay = Math.max(currentDay + 1, secondWindow.startDay);
        description = `Avança até a próxima janela (${secondWindow.name}).`;
      } else {
        targetDay = resolveSeasonEndDay(state);
        description = 'Janelas do ano concluídas; avança até o fechamento da temporada.';
      }
      break;
    }
    case 'until_end_of_season': {
      targetDay = resolveSeasonEndDay(state);
      description = 'Avança até o encerramento oficial da temporada atual.';
      break;
    }
  }

  const estimatedDays = Math.max(1, targetDay - currentDay);
  const targetDateLabel = formatCareerDate(targetDay, state.seasonYear);
  return {
    preset,
    targetDay,
    estimatedDays,
    targetDateLabel,
    description,
  };
}

function resolveSeasonEndDay(state: GameState): number {
  let maxDay = state.currentDay + 7;
  for (const fix of state.fixtures) {
    if (!fix.played && fix.day > maxDay) {
      maxDay = fix.day;
    }
  }
  for (const comp of state.competitions ?? []) {
    for (const fix of comp.fixtures) {
      if (!fix.played && fix.day > maxDay) {
        maxDay = fix.day;
      }
    }
  }
  return Math.min(state.currentDay + 240, maxDay + 2);
}

export function createInitialHolidaySummary(
  state: GameState,
  preset: HolidayDurationPreset,
  targetDay: number
): HolidaySummary {
  const userClub = getUserClub(state);
  const totalTargetDays = Math.max(1, targetDay - state.currentDay);
  return {
    preset,
    startDay: state.currentDay,
    currentDay: state.currentDay,
    targetDay,
    startSeasonYear: state.seasonYear,
    currentSeasonYear: state.seasonYear,
    daysSimulated: 0,
    totalTargetDays,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    initialBudget: userClub.budget,
    currentBudget: userClub.budget,
    budgetDelta: 0,
    injuries: [],
    offersReceived: 0,
    offersRejected: 0,
    matches: [],
    events: [],
    pauseReason: null,
    completed: false,
  };
}

function resolveCompetitionName(state: GameState, fixture: MatchFixture): string {
  if (fixture.competitionId) {
    const comp = (state.competitions ?? []).find((c) => c.id === fixture.competitionId);
    if (comp) return comp.shortName || comp.name;
  }
  return state.leagueName;
}

function isDecisiveUserFixture(state: GameState, fixture: MatchFixture, userClub: Club): boolean {
  const opponentId =
    fixture.homeClubId === userClub.id ? fixture.awayClubId : fixture.homeClubId;
  const opponentClub = state.clubs.find((c) => c.id === opponentId);

  // Clássico / rivalidade
  if (
    userClub.rivalries?.includes(opponentId) ||
    opponentClub?.rivalries?.includes(userClub.id)
  ) {
    return true;
  }

  // Mata-mata / finais / semifinais / quartas
  if (
    fixture.stageLabel &&
    /(final|semi|quartas|oitavas|mata-mata|decis|playoff)/i.test(fixture.stageLabel)
  ) {
    return true;
  }

  const comp = fixture.competitionId
    ? (state.competitions ?? []).find((c) => c.id === fixture.competitionId)
    : undefined;
  if (comp && (comp.type === 'cup' || comp.type === 'continental')) {
    if (fixture.stageLabel && !/fase de grupos|rodada/i.test(fixture.stageLabel)) {
      return true;
    }
  }

  // Reta final da liga (últimas 3 rodadas)
  if ((!comp || comp.type === 'league') && fixture.round >= Math.max(1, state.totalRounds - 2)) {
    return true;
  }

  // Ultimato ativo da diretoria
  if (typeof state.ultimatumRemaining === 'number' && state.ultimatumRemaining <= 2) {
    return true;
  }

  return false;
}

function buildAssistantAutoLineup(club: Club, useCurrentTactic: boolean): Club {
  const formation = club.formation;
  const customSlots = useCurrentTactic ? club.customSlots : null;
  const slots =
    Array.isArray(customSlots) && customSlots.length === 11
      ? customSlots.map((s) => s.role)
      : FORMATION_SLOTS[formation];

  const healthy = club.players.filter(
    (p) => p.injuredDays === 0 && p.suspensionMatches === 0
  );

  // Se houver elenco saudável suficiente, prioriza aptidão física + posição + overall
  let nextStartingIds: string[];
  if (healthy.length >= 11) {
    const chosen = new Set<string>();
    const lineup: string[] = [];

    for (const neededPos of slots) {
      let best: Player | null = null;
      let bestScore = -1;
      for (const p of healthy) {
        if (chosen.has(p.id)) continue;
        const posFit =
          p.position === neededPos
            ? 1.0
            : p.secondaryPositions.includes(neededPos)
              ? 0.9
              : p.position === 'GK' || neededPos === 'GK'
                ? 0.25
                : 0.72;
        const fatigueFactor = p.stamina >= 75 ? 1.0 : p.stamina >= 60 ? 0.88 : 0.7;
        const formBonus = (p.form - 60) * 0.08;
        const score = (p.overall * 0.78 + p.stamina * 0.22 + formBonus) * posFit * fatigueFactor;
        if (score > bestScore) {
          bestScore = score;
          best = p;
        }
      }
      if (best) {
        chosen.add(best.id);
        lineup.push(best.id);
      }
    }
    nextStartingIds =
      lineup.length === 11
        ? lineup
        : pickBestLineup(club.players, formation, customSlots);
  } else {
    nextStartingIds = pickBestLineup(club.players, formation, customSlots);
  }

  const starterSet = new Set(nextStartingIds);
  const starters = nextStartingIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const fallbackId = starters[0]?.id ?? null;

  const pickValid = (
    currentId: string | null | undefined,
    sorter: (a: Player, b: Player) => number
  ): string | null => {
    if (currentId && starterSet.has(currentId)) return currentId;
    const sorted = [...starters].sort(sorter);
    return sorted[0]?.id ?? fallbackId;
  };

  return {
    ...club,
    startingIds: nextStartingIds,
    captainId: pickValid(club.captainId, (a, b) => b.attributes.ldr - a.attributes.ldr),
    penaltyTakerId: pickValid(club.penaltyTakerId, (a, b) => b.attributes.sho - a.attributes.sho),
    freeKickTakerId: pickValid(
      club.freeKickTakerId,
      (a, b) => b.attributes.pas + b.attributes.sho - (a.attributes.pas + a.attributes.sho)
    ),
    cornerTakerId: pickValid(
      club.cornerTakerId,
      (a, b) => b.attributes.pas + b.attributes.vis - (a.attributes.pas + a.attributes.vis)
    ),
  };
}

function dismissNonCriticalHolidayPendings(state: GameState): GameState {
  let curr = state;
  if (curr.pendingPress) {
    curr = skipPressConference(curr);
  }
  if (
    curr.pendingScene &&
    curr.pendingScene.trigger !== 'crisis' &&
    curr.pendingScene.trigger !== 'season_end'
  ) {
    curr = skipCareerScene(curr);
  }
  if (
    curr.pendingCutscene &&
    curr.pendingCutscene.kind !== 'title' &&
    curr.pendingCutscene.kind !== 'promotion' &&
    curr.pendingCutscene.kind !== 'relegation' &&
    curr.pendingCutscene.kind !== 'board_meeting'
  ) {
    curr = {
      ...curr,
      pendingCutscene: null,
    };
  }
  return curr;
}

function buildMatchLogFromFixture(
  state: GameState,
  fixture: MatchFixture,
  userClub: Club,
  wasDecisive: boolean
): HolidayMatchLog | null {
  if (!fixture.played || fixture.homeGoals === null || fixture.awayGoals === null) {
    return null;
  }
  const isHome = fixture.homeClubId === userClub.id;
  const opponentId = isHome ? fixture.awayClubId : fixture.homeClubId;
  const opponentClub = state.clubs.find((c) => c.id === opponentId);
  const userGoals = isHome ? fixture.homeGoals : fixture.awayGoals;
  const opponentGoals = isHome ? fixture.awayGoals : fixture.homeGoals;

  let outcome: 'V' | 'E' | 'D' = 'E';
  if (userGoals > opponentGoals) {
    outcome = 'V';
  } else if (userGoals < opponentGoals) {
    outcome = 'D';
  } else if (
    fixture.decidedByPenalties &&
    fixture.penaltyHome != null &&
    fixture.penaltyAway != null
  ) {
    const userPen = isHome ? fixture.penaltyHome : fixture.penaltyAway;
    const oppPen = isHome ? fixture.penaltyAway : fixture.penaltyHome;
    outcome = userPen >= oppPen ? 'V' : 'D';
  }

  const penaltyScore =
    fixture.decidedByPenalties &&
    fixture.penaltyHome != null &&
    fixture.penaltyAway != null
      ? isHome
        ? `${fixture.penaltyHome}x${fixture.penaltyAway} pen.`
        : `${fixture.penaltyAway}x${fixture.penaltyHome} pen.`
      : undefined;

  return {
    fixtureId: fixture.id,
    day: fixture.day,
    dateLabel: formatCareerDate(fixture.day, state.seasonYear),
    competitionName: resolveCompetitionName(state, fixture),
    stageLabel: fixture.stageLabel,
    opponentName: opponentClub?.name ?? 'Adversário',
    opponentShortName: opponentClub?.shortName ?? 'ADV',
    isHome,
    userGoals,
    opponentGoals,
    outcome,
    decidedByPenalties: fixture.decidedByPenalties,
    penaltyScore,
    isDecisive: wasDecisive,
  };
}

/**
 * Avança 1 dia em Modo Férias de forma determinística, aplicando decisões do Auxiliar Técnico,
 * simulando partidas do clube quando aplicável e checando gatilhos automáticos de pausa.
 */
export function stepHolidayDay(
  state: GameState,
  config: HolidayConfig,
  options?: { targetDay?: number }
): HolidayStepResult {
  const events: HolidayEventLog[] = [];
  const newInjuries: HolidayInjuryLog[] = [];
  let offersReceivedDelta = 0;
  let offersRejectedDelta = 0;
  let matchPlayed: HolidayMatchLog | null = null;

  const initialUserClub = getUserClub(state);

  if (state.seasonFinished) {
    return {
      nextState: state,
      pauseReason: {
        code: 'season_end',
        title: 'Temporada encerrada',
        detail: `A temporada ${state.seasonYear} chegou ao fim. Revise prêmios e inicie o próximo ciclo.`,
        targetScreen: 'dashboard',
      },
      matchPlayed: null,
      events,
      newInjuries,
      offersReceivedDelta: 0,
      offersRejectedDelta: 0,
    };
  }

  if (initialUserClub.players.length < MINIMUM_HOLIDAY_SQUAD_SIZE) {
    return {
      nextState: state,
      pauseReason: {
        code: 'squad_insufficient',
        title: 'Elenco abaixo do mínimo',
        detail: 'O clube precisa de pelo menos 18 jogadores inscritos para continuar avançando.',
        targetScreen: 'squad',
      },
      matchPlayed: null,
      events,
      newInjuries,
      offersReceivedDelta: 0,
      offersRejectedDelta: 0,
    };
  }

  const prevInjuredIds = new Set(
    initialUserClub.players.filter((p) => p.injuredDays > 0).map((p) => p.id)
  );
  const prevStarterIds = new Set(initialUserClub.startingIds);
  const prevOfferIds = new Set(
    (state.incomingTransferOffers ?? [])
      .filter((o) => o.status === 'pending' || o.status === 'countered')
      .map((o) => o.id)
  );
  const prevBoardAlert = Boolean(state.boardAlertActive);
  const prevSacked = Boolean(state.sackedAlert || state.coachFired);

  let curr = dismissNonCriticalHolidayPendings(state);

  // 1) Verifica se hoje há partida do clube do usuário
  if (isMatchDay(curr)) {
    const nextFix = getNextUserFixture(curr);
    if (nextFix && nextFix.day <= curr.currentDay) {
      const clubBeforeMatch = getUserClub(curr);
      const decisive = isDecisiveUserFixture(curr, nextFix, clubBeforeMatch);

      if (config.pauseOnDecisiveMatch && decisive) {
        const oppId =
          nextFix.homeClubId === clubBeforeMatch.id
            ? nextFix.awayClubId
            : nextFix.homeClubId;
        const oppClub = curr.clubs.find((c) => c.id === oppId);
        const compName = resolveCompetitionName(curr, nextFix);
        return {
          nextState: curr,
          pauseReason: {
            code: 'decisive_match',
            title: 'Partida decisiva no calendário',
            detail: `${clubBeforeMatch.shortName} x ${oppClub?.shortName ?? 'Adversário'} (${compName}${nextFix.stageLabel ? ` · ${nextFix.stageLabel}` : ''}). Você assumiu o comando para esta decisão.`,
            targetScreen: 'matchday',
          },
          matchPlayed: null,
          events,
          newInjuries,
          offersReceivedDelta: 0,
          offersRejectedDelta: 0,
        };
      }

      // Escalação automática pelo Auxiliar Técnico respeitando suspensos, lesionados e fadiga
      if (config.assistantAutoLineup) {
        curr = {
          ...curr,
          clubs: curr.clubs.map((c) =>
            c.id === curr.userClubId
              ? buildAssistantAutoLineup(c, config.assistantUseCurrentTactic)
              : c
          ),
        };
      }

      const afterMatch = simulateCurrentRound(curr);
      curr = dismissNonCriticalHolidayPendings(afterMatch);

      const resolvedFix = curr.fixtures.find((f) => f.id === nextFix.id);
      const clubAfterMatch = getUserClub(curr);
      if (resolvedFix) {
        matchPlayed = buildMatchLogFromFixture(curr, resolvedFix, clubAfterMatch, decisive);
        if (matchPlayed) {
          const scoreStr = matchPlayed.isHome
            ? `${clubAfterMatch.shortName} ${matchPlayed.userGoals}x${matchPlayed.opponentGoals} ${matchPlayed.opponentShortName}`
            : `${matchPlayed.opponentShortName} ${matchPlayed.opponentGoals}x${matchPlayed.userGoals} ${clubAfterMatch.shortName}`;
          events.push({
            id: `hol-match-${resolvedFix.id}`,
            day: curr.currentDay,
            dateLabel: formatCareerDate(curr.currentDay, curr.seasonYear),
            tone:
              matchPlayed.outcome === 'V'
                ? 'positive'
                : matchPlayed.outcome === 'D'
                  ? 'danger'
                  : 'info',
            text: `${matchPlayed.outcome} · ${scoreStr} (${matchPlayed.competitionName})`,
          });
        }
      }
    }
  }

  // 2) Se a temporada não encerrou e ainda não atingimos o dia-alvo, avança 1 dia no calendário.
  // Se já estamos no targetDay (ex: último tick para resolver a partida do dia final), não avança além do alvo.
  const reachedTargetDay =
    typeof options?.targetDay === 'number' && curr.currentDay >= options.targetDay;
  if (!curr.seasonFinished && !reachedTargetDay) {
    const advanced = advanceDay(curr);
    curr = dismissNonCriticalHolidayPendings(advanced);
  }

  const finalUserClub = getUserClub(curr);
  const currentDateLabel = formatCareerDate(curr.currentDay, curr.seasonYear);

  // 3) Detecta lesões novas
  for (const player of finalUserClub.players) {
    if (player.injuredDays > 0 && !prevInjuredIds.has(player.id)) {
      const isStarter =
        prevStarterIds.has(player.id) || finalUserClub.startingIds.includes(player.id);
      newInjuries.push({
        playerId: player.id,
        playerName: player.shortName || player.name,
        days: player.injuredDays,
        isStarter,
        day: curr.currentDay,
      });
      events.push({
        id: `hol-inj-${curr.currentDay}-${player.id}`,
        day: curr.currentDay,
        dateLabel: currentDateLabel,
        tone: isStarter ? 'danger' : 'warning',
        text: `Lesão: ${player.shortName} (${player.injuredDays}d fora${isStarter ? ' · titular' : ''})`,
      });
    }
  }

  // 4) Detecta propostas de transferência recebidas e aplica política do Auxiliar
  const activeOffers = (curr.incomingTransferOffers ?? []).filter(
    (o) => o.status === 'pending' || o.status === 'countered'
  );
  const newlyArrivedOffers = activeOffers.filter((o) => !prevOfferIds.has(o.id));
  offersReceivedDelta = newlyArrivedOffers.length;

  if (config.autoRejectTransferOffers && activeOffers.length > 0) {
    for (const offer of activeOffers) {
      const rej = rejectIncomingTransferOffer(curr, offer.id);
      if (rej.ok) {
        curr = rej.state;
        offersRejectedDelta += 1;
        events.push({
          id: `hol-rej-${curr.currentDay}-${offer.id}`,
          day: curr.currentDay,
          dateLabel: currentDateLabel,
          tone: 'info',
          text: `Auxiliar recusou proposta do ${offer.buyerClubShortName} por ${offer.playerName}.`,
        });
      }
    }
  } else if (newlyArrivedOffers.length > 0) {
    for (const offer of newlyArrivedOffers) {
      events.push({
        id: `hol-offer-${curr.currentDay}-${offer.id}`,
        day: curr.currentDay,
        dateLabel: currentDateLabel,
        tone: 'warning',
        text: `Proposta recebida: ${offer.buyerClubShortName} quer ${offer.playerName}.`,
      });
    }
  }

  // 5) Avalia gatilhos automáticos de pausa de segurança (por ordem de prioridade)
  if (config.pauseOnSeasonEnd && curr.seasonFinished) {
    return {
      nextState: curr,
      pauseReason: {
        code: 'season_end',
        title: 'Temporada encerrada',
        detail: `Todas as rodadas de ${curr.seasonYear} foram concluídas. Confira a classificação e o balanço anual.`,
        targetScreen: 'dashboard',
      },
      matchPlayed,
      events,
      newInjuries,
      offersReceivedDelta,
      offersRejectedDelta,
    };
  }

  const jobRiskNow =
    (!prevSacked && Boolean(curr.sackedAlert || curr.coachFired)) ||
    (!prevBoardAlert && Boolean(curr.boardAlertActive)) ||
    (curr.boardConfidence <= 25 && state.boardConfidence > 25) ||
    (typeof curr.ultimatumRemaining === 'number' &&
      curr.ultimatumRemaining <= 2 &&
      curr.ultimatumRemaining !== state.ultimatumRemaining);

  if (config.pauseOnJobRisk && jobRiskNow) {
    const isSacked = Boolean(curr.sackedAlert || curr.coachFired);
    return {
      nextState: curr,
      pauseReason: {
        code: 'job_risk',
        title: isSacked ? 'Demissão confirmada pela diretoria' : 'Cargo em risco na diretoria',
        detail: isSacked
          ? `A diretoria encerrou seu ciclo no ${finalUserClub.name}. Avalie novas vagas no mercado de técnicos.`
          : `Confiança da diretoria caiu para ${curr.boardConfidence}%. Reúna-se com a cúpula antes da próxima rodada.`,
        targetScreen: 'club',
        targetIntent: { clubTab: 'overview', clubOpsTab: 'board_press' },
      },
      matchPlayed,
      events,
      newInjuries,
      offersReceivedDelta,
      offersRejectedDelta,
    };
  }

  if (config.pauseOnStarterInjury) {
    const seriousStarterInjury = newInjuries.find((inj) => inj.isStarter && inj.days >= 5);
    if (seriousStarterInjury) {
      return {
        nextState: curr,
        pauseReason: {
          code: 'starter_injury',
          title: 'Titular lesionado',
          detail: `${seriousStarterInjury.playerName} sofreu lesão e ficará ${seriousStarterInjury.days} dias no departamento médico.`,
          targetScreen: 'squad',
        },
        matchPlayed,
        events,
        newInjuries,
        offersReceivedDelta,
        offersRejectedDelta,
      };
    }
  }

  if (config.pauseOnTransferOffer && !config.autoRejectTransferOffers && newlyArrivedOffers.length > 0) {
    const topOffer = newlyArrivedOffers[0];
    return {
      nextState: curr,
      pauseReason: {
        code: 'transfer_offer',
        title: 'Proposta oficial recebida',
        detail: `${topOffer.buyerClubName} formalizou oferta por ${topOffer.playerName}. Avalie na mesa de negociações.`,
        targetScreen: 'club_ops',
        targetIntent: { clubOpsTab: 'transfers' },
      },
      matchPlayed,
      events,
      newInjuries,
      offersReceivedDelta,
      offersRejectedDelta,
    };
  }

  // Checa também se o dia seguinte já é uma partida decisiva (para parar no início do dia de jogo)
  if (config.pauseOnDecisiveMatch && isMatchDay(curr)) {
    const nextFix = getNextUserFixture(curr);
    if (nextFix && nextFix.day <= curr.currentDay && isDecisiveUserFixture(curr, nextFix, finalUserClub)) {
      const oppId =
        nextFix.homeClubId === finalUserClub.id
          ? nextFix.awayClubId
          : nextFix.homeClubId;
      const oppClub = curr.clubs.find((c) => c.id === oppId);
      const compName = resolveCompetitionName(curr, nextFix);
      return {
        nextState: curr,
        pauseReason: {
          code: 'decisive_match',
          title: 'Partida decisiva hoje',
          detail: `${finalUserClub.shortName} x ${oppClub?.shortName ?? 'Adversário'} (${compName}${nextFix.stageLabel ? ` · ${nextFix.stageLabel}` : ''}).`,
          targetScreen: 'matchday',
        },
        matchPlayed,
        events,
        newInjuries,
        offersReceivedDelta,
        offersRejectedDelta,
      };
    }
  }

  return {
    nextState: curr,
    pauseReason: null,
    matchPlayed,
    events,
    newInjuries,
    offersReceivedDelta,
    offersRejectedDelta,
  };
}

export function applyHolidayStepToSummary(
  prev: HolidaySummary,
  step: HolidayStepResult
): HolidaySummary {
  const userClub = getUserClub(step.nextState);
  const wins = prev.wins + (step.matchPlayed?.outcome === 'V' ? 1 : 0);
  const draws = prev.draws + (step.matchPlayed?.outcome === 'E' ? 1 : 0);
  const losses = prev.losses + (step.matchPlayed?.outcome === 'D' ? 1 : 0);
  const goalsFor = prev.goalsFor + (step.matchPlayed?.userGoals ?? 0);
  const goalsAgainst = prev.goalsAgainst + (step.matchPlayed?.opponentGoals ?? 0);

  const matches = step.matchPlayed
    ? [...prev.matches, step.matchPlayed].slice(-40)
    : prev.matches;
  const injuries =
    step.newInjuries.length > 0
      ? [...prev.injuries, ...step.newInjuries].slice(-30)
      : prev.injuries;
  const events =
    step.events.length > 0
      ? [...step.events, ...prev.events].slice(0, 40)
      : prev.events;

  const daysSimulated = Math.max(prev.daysSimulated, step.nextState.currentDay - prev.startDay);
  const reachedTarget = step.nextState.currentDay >= prev.targetDay;

  return {
    ...prev,
    currentDay: step.nextState.currentDay,
    currentSeasonYear: step.nextState.seasonYear,
    daysSimulated,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    currentBudget: userClub.budget,
    budgetDelta: userClub.budget - prev.initialBudget,
    injuries,
    offersReceived: prev.offersReceived + step.offersReceivedDelta,
    offersRejected: prev.offersRejected + step.offersRejectedDelta,
    matches,
    events,
    pauseReason: step.pauseReason ?? (reachedTarget
      ? {
          code: 'target_reached',
          title: 'Período de férias concluído',
          detail: `Simulação finalizada em ${formatCareerDate(step.nextState.currentDay, step.nextState.seasonYear)}.`,
          targetScreen: 'dashboard',
        }
      : prev.pauseReason),
    completed: Boolean(step.pauseReason || reachedTarget),
  };
}
