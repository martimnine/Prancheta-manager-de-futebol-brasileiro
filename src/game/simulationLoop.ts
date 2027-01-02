import {
  sanitizeCustomTacticSlots,
} from '../sim';
import { computeStandings, mapSimResultToLegacy, simulateMatch } from './matchEngine';
import {
  buildAppearanceBonusRecord,
  buildInstallmentSchedule,
  computeFreeAgentSigningBonus,
  computeRealisticMarketValue,
  evaluateInternationalSigningRealism,
  evaluateRivalryTransferFriction,
  evaluateStructuredOfferValue,
  evaluateSwapPlayerForClub,
  expireStaleIncomingOffers,
  generateIncomingTransferOffers,
  settlePendingMarketCommitments,
  transferWindowClosedError,
} from './marketDealsEngine';
import { repairUnavailableUserStarters } from './migration';
import {
  acceptMidSeasonManagerJob,
  applyForManagerJob,
  completeManagerInterview,
  declineManagerJobOffer,
  refreshMidSeasonJobMarket,
} from './managerMarketEngine';
import { evaluateBoardObjectives } from './careerGuidance';
import {
  computeClubPitchPartnerships,
  computeOpponentInstructionEffect,
  recordMatchPartnershipsForClub,
} from './pranchetaProEngine';
import {
  applyDirectCompetitorReaction,
  applyIdolSaleReaction,
  applyMedicalRiskDecision,
  createMentoringPair,
  criticizePlayerPublicly,
  holdTeamMeeting,
  praisePlayerPublicly,
  processDailyClubLife,
  recordMatchPromisesProgress,
  registerPlayerPromise,
  removeMentoringPair,
  resolvePostMatchInjectionRisks,
  setPlayerPositionRetraining,
} from './clubLifeEngine';
import {
  declineLoanBuyOption,
  exerciseLoanBuyOption,
  releaseExpiredContracts,
  settleSeasonPreContracts,
  signBosmanPreContract,
  signLoanWithBuyOption,
} from './mercadoRaizEngine';
import {
  TRAINING_INTENSITY_EFFECTS,
  TRAINING_MICROCYCLE_CATALOG,
  computePlayerPersonality,
} from './deepSystems';
import {
  advanceCompetitionStages,
  applyMatchImpactOnClubs,
  buildSimultaneousCompetitions,
  getLeagueShortNameForTier,
  getLeagueTierFromId,
  resolveKnockoutDrawOnResult,
  scheduleFriendlyMatch,
  simulateBatchAiFixtures,
} from './competitionsEngine';
import {
  appendWorldMemory,
  recordCoachDecision,
  recordPlayerInjuryHistory,
  recordPlayerTransferHistory,
  recordPlayerTransferHistoryBatch,
  runLivingWorldPulse,
  snapshotSeasonHistoryBeforeRollover,
  updateHistoryAfterMatches,
} from './historyEngine';
import {
  buildInternationalSchedule,
  evaluateNationalTeamInvites,
  simulateInternationalWindow,
} from './nationalTeamsEngine';
import {
  computeSeasonAwardsReport,
  computeWorldRankings,
} from './awardsAndRankingsEngine';
import {
  applyMonthlyFinancesToClubs,
  creditHomeGateRevenue,
  evaluateCareerClubFinances,
  repayClubDebt as repayClubDebtCycle,
  takeClubCredit as takeClubCreditCycle,
} from './clubFinanceCycle';
import {
  evaluateMidSeasonBudgetBargain,
  processStadiumNamingRightsMonthly,
} from './clubEconomyDepth';
import { applySeasonContinuity } from './seasonContinuity';
import {
  buildBuyNews,
  buildCreditNews,
  buildDebtRepayNews,
  buildDevelopmentNews,
  buildMonthlyFinanceNews,
  buildOpeningCareerNews,
  buildSaleNews,
  buildTicketPriceNews,
  buildUserMatchNews,
  buildWageDelayNews,
  collectUserMatchInjuries,
  prependCareerNews,
} from './careerNews';
import {
  applyDiminishingConfidenceDelta,
  calibrateNarrativeConfidenceImpact,
  evaluateFanReactionToTransfer,
  evaluateMonthlyBoardPressure,
  evaluateRealisticBoardMatchConfidence,
  evaluateRealisticFanMatchConfidence,
  extractConfidenceNarrativeContext,
} from './fanAndBoardCausality';
import {
  createSeededRng,
  deriveFixtureMatchSeed,
  evaluateTransferNegotiation,
  generateContextualMediaStory,
  advanceWorldDay,
  selectOpponentLineup,
  simulateRoundAsync,
  updateTeamCohesion,
  wrapRng,
  type MatchSectorAdjustments,
  type SimClub,
  type SimMatchFixture,
  type SimMatchResult,
  type SimPlayer,
  type SimTrainingFocus,
} from '../sim';
import type {
  BoardFavorKind,
  CareerScene,
  Club,
  Cm16TeamInstructions,
  CustomTacticSlot,
  DefensiveLine,
  FieldWidth,
  FormationId,
  GameState,
  IndividualTrainingFocus,
  LoanOffer,
  MatchFixture,
  MatchTempo,
  Mentality,
  NewsItem,
  Player,
  PlayerConversation,
  Pressing,
  ScoutingAssignmentId,
  SlotRoleAssignment,
  TacticalStyle,
  TrainingFocus,
  TrophyRecord,
} from './types';
import { createNewGameState, pickBestLineup, buildGeneratedPlayer } from './worldGenerator';
import {
  buildDailySocialPosts,
  buildFarewellSocialPosts,
  buildLoanSocialPost,
  buildMatchSocialPosts,
  buildPressSocialPosts,
  buildShirtSalesSocialPost,
  buildSigningSocialPosts,
  prependSocialPosts,
} from './socialNetwork';
import { reserveAllPrivateRealCatalogNames } from '../data/packs/privateRealCatalog';
import { rolloverCareerPlayers } from './playerRollover';
import {
  buildBoardMeetingPresentationEvent,
  buildCareerFactPresentationEvent,
  buildDerbyPresentationEvent,
  buildPlayerFarewellEvent,
  buildSeasonOutcomePresentationEvent,
  buildTransferPresentationEvent,
  computeClubIdentificationTier,
  type ClubIdentificationTier,
} from './presentationEvents';
import { enqueuePresentationEvent } from './presentationQueue';
import {
  DEFAULT_TRANSFER_CLAUSE_CONFIG,
  makeTransferSettlementId,
  settleSellOnTransfer,
  validReleaseClauseAmount,
} from './transferClauses';
import { processLoanCycle, withLoanSnapshot } from './loanCycle';
import {
  YOUTH_SCOUTING_REGIONS,
  academyPotentialLabel,
  academyRangeForReport,
  advanceYouthScoutingDay,
  cancelYouthScoutingMission,
  formatAcademyPotentialObservation,
  startYouthScoutingMission,
} from './youthScoutingNetwork';

export {
  YOUTH_SCOUTING_REGIONS,
  academyPotentialLabel,
  academyRangeForReport,
  advanceYouthScoutingDay,
  cancelYouthScoutingMission,
  formatAcademyPotentialObservation,
  scheduleFriendlyMatch,
  startYouthScoutingMission,
};

export const STADIUM_WORK_DURATION_DAYS = 14;
export const MAX_SQUAD_SIZE = 35;

export function getUserClub(state: GameState): Club {
  return state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
}

function hashDeterministic(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export { buildCoachSocialHandle, interactSocialPost } from './socialNetwork';

function enqueueTransferPresentation(
  state: GameState,
  player: Player,
  transferType: 'compra' | 'livre' | 'base',
  transferFee: number,
  contractYears: number,
): GameState {
  const club = getUserClub(state);
  const event = buildTransferPresentationEvent({
    // GameState ainda não possui um careerId separado; saveId é o identificador
    // estável disponível até a migração definitiva do modelo de carreira.
    careerId: state.saveId,
    season: state.seasonYear,
    day: state.currentDay,
    clubId: club.id,
    playerId: player.id,
    payload: {
      playerName: player.name,
      playerPosition: player.position,
      shirtNumber: player.shirtNumber ?? 0,
      overall: player.overall,
      clubName: club.name,
      clubShortName: club.shortName,
      clubColors: {
        primary: club.colors.primary,
        secondary: club.colors.secondary,
      },
      transferType,
      transferFee,
      contractYears,
      coachName: state.coach.name,
      playerNationality: player.nationality,
      playerId: player.id,
      presentationText:
        transferType === 'base'
          ? `${player.name} ganha espaço no elenco principal após se destacar nas categorias de base.`
          : `${player.name} chega para fortalecer o projeto do ${club.name}.`,
    },
  });

  return enqueuePresentationEvent(state, event) as GameState;
}

export function assignSigningShirtNumber(
  state: GameState,
  playerId: string,
  chosenNumber: number,
  preferredNumber?: number,
): { state: GameState; shirtSalesBonus: number; satisfiedStar: boolean } {
  const userClub = getUserClub(state);
  const targetPlayer = userClub.players.find((p) => p.id === playerId);
  if (!targetPlayer) {
    return { state, shirtSalesBonus: 0, satisfiedStar: false };
  }

  const normalizedChosen =
    typeof chosenNumber === 'number' && Number.isFinite(chosenNumber) && Math.floor(chosenNumber) > 0
      ? Math.max(1, Math.min(99, Math.floor(chosenNumber)))
      : targetPlayer.shirtNumber && targetPlayer.shirtNumber > 0
        ? targetPlayer.shirtNumber
        : 19;

  const conflictPlayer = userClub.players.find(
    (p) => p.id !== playerId && p.shirtNumber === normalizedChosen,
  );

  let reallocatedNumber: number | null = null;
  if (conflictPlayer) {
    const usedNumbers = new Set<number>([normalizedChosen]);
    for (const p of userClub.players) {
      if (p.id !== conflictPlayer.id && p.id !== playerId && typeof p.shirtNumber === 'number') {
        usedNumbers.add(p.shirtNumber);
      }
    }
    for (let n = 12; n <= 99; n++) {
      if (!usedNumbers.has(n)) {
        reallocatedNumber = n;
        break;
      }
    }
    if (reallocatedNumber === null) {
      for (let n = 1; n <= 99; n++) {
        if (!usedNumbers.has(n)) {
          reallocatedNumber = n;
          break;
        }
      }
    }
  }

  const isStar = targetPlayer.overall >= 82;
  const satisfiedStar =
    isStar &&
    typeof preferredNumber === 'number' &&
    Number.isFinite(preferredNumber) &&
    Math.floor(preferredNumber) > 0 &&
    normalizedChosen === Math.floor(preferredNumber);

  const finId = `fin-shirt-${state.seasonYear}-${state.currentDay}-${playerId}`;
  const alreadyCredited = state.finances.some((entry) => entry.id === finId);

  let shirtSalesBonus = 0;
  if (isStar && !alreadyCredited) {
    const starFactor = Math.max(1, targetPlayer.overall - 80);
    const fanFactor = 0.65 + (userClub.fanBase / 100) * 0.85;
    const rawBonus = satisfiedStar
      ? (450_000 + starFactor * 180_000) * fanFactor
      : (180_000 + starFactor * 60_000) * fanFactor;
    shirtSalesBonus = Math.round(rawBonus / 10_000) * 10_000;
  }

  const nextBudget = userClub.budget + shirtSalesBonus;
  const nextPlayers = userClub.players.map((p) => {
    if (p.id === playerId) {
      return {
        ...p,
        shirtNumber: normalizedChosen,
        morale:
          satisfiedStar && !alreadyCredited
            ? Math.min(100, p.morale + 6)
            : p.morale,
      };
    }
    if (conflictPlayer && p.id === conflictPlayer.id && reallocatedNumber !== null) {
      return {
        ...p,
        shirtNumber: reallocatedNumber,
      };
    }
    return p;
  });

  const nextClubs = state.clubs.map((c) =>
    c.id === userClub.id
      ? {
          ...c,
          budget: nextBudget,
          players: nextPlayers,
        }
      : c,
  );

  const nextFinances =
    shirtSalesBonus > 0
      ? [
          {
            id: finId,
            day: state.currentDay,
            label: satisfiedStar
              ? `Explosão de vendas: camisa #${normalizedChosen} de ${targetPlayer.shortName}`
              : `Vendas de camisas: #${normalizedChosen} de ${targetPlayer.shortName}`,
            amount: shirtSalesBonus,
            clubId: userClub.id,
            balanceAfter: nextBudget,
            sourceRef: playerId,
            category: 'patrocinio' as const,
          },
          ...state.finances,
        ].slice(0, 60)
      : state.finances;

  let nextSocialFeed = state.socialFeed;
  if (satisfiedStar && !alreadyCredited) {
    nextSocialFeed = prependSocialPosts(state.socialFeed, [
      buildShirtSalesSocialPost({
        seasonYear: state.seasonYear,
        day: state.currentDay,
        club: userClub,
        player: targetPlayer,
        shirtNumber: normalizedChosen,
        salesBonus: shirtSalesBonus,
      }),
    ]);
  }

  return {
    state: {
      ...state,
      clubs: nextClubs,
      finances: nextFinances,
      socialFeed: nextSocialFeed,
    },
    shirtSalesBonus,
    satisfiedStar,
  };
}

export interface ShirtNumberChangePreview {
  targetPlayerId: string;
  targetPlayerName: string;
  targetOvr: number;
  chosenNumber: number;
  isIconic: boolean;
  previousOwner: {
    id: string;
    name: string;
    overall: number;
    newNumber: number;
  } | null;
  targetMoraleDelta: number;
  previousOwnerMoraleDelta: number;
  tone: 'positive' | 'neutral' | 'warning' | 'danger';
  headline: string;
  detail: string;
}

const ICONIC_SHIRT_NUMBERS = new Set<number>([1, 7, 9, 10, 11]);

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function findFreeShirtNumberForReassignment(
  players: readonly Player[],
  excludeIds: ReadonlySet<string>,
  reservedNumbers: ReadonlySet<number>,
  preferredNumber?: number,
): number {
  const used = new Set<number>(reservedNumbers);
  for (const p of players) {
    if (
      !excludeIds.has(p.id) &&
      typeof p.shirtNumber === 'number' &&
      Number.isFinite(p.shirtNumber) &&
      p.shirtNumber >= 1 &&
      p.shirtNumber <= 99
    ) {
      used.add(Math.floor(p.shirtNumber));
    }
  }

  if (
    typeof preferredNumber === 'number' &&
    Number.isFinite(preferredNumber) &&
    preferredNumber >= 1 &&
    preferredNumber <= 99 &&
    !used.has(Math.floor(preferredNumber))
  ) {
    return Math.floor(preferredNumber);
  }

  for (let n = 12; n <= 99; n += 1) {
    if (!used.has(n)) return n;
  }
  for (let n = 1; n <= 99; n += 1) {
    if (!used.has(n)) return n;
  }
  return 99;
}

export function previewSquadShirtNumberChange(
  state: GameState,
  playerId: string,
  chosenNumber: number,
): ShirtNumberChangePreview | null {
  const userClub = getUserClub(state);
  const targetPlayer = userClub.players.find((p) => p.id === playerId);
  if (!targetPlayer) return null;

  if (typeof chosenNumber !== 'number' || !Number.isFinite(chosenNumber)) {
    return null;
  }
  const normalizedChosen = clampNumber(Math.floor(chosenNumber), 1, 99);
  const isIconic = ICONIC_SHIRT_NUMBERS.has(normalizedChosen);
  const targetName = targetPlayer.shortName || targetPlayer.name;
  const currentTargetNumber =
    typeof targetPlayer.shirtNumber === 'number' &&
    Number.isFinite(targetPlayer.shirtNumber) &&
    targetPlayer.shirtNumber >= 1 &&
    targetPlayer.shirtNumber <= 99
      ? Math.floor(targetPlayer.shirtNumber)
      : undefined;

  if (currentTargetNumber === normalizedChosen) {
    return {
      targetPlayerId: targetPlayer.id,
      targetPlayerName: targetName,
      targetOvr: targetPlayer.overall,
      chosenNumber: normalizedChosen,
      isIconic,
      previousOwner: null,
      targetMoraleDelta: 0,
      previousOwnerMoraleDelta: 0,
      tone: 'neutral',
      headline: `${targetName} já veste a camisa #${normalizedChosen}`,
      detail: 'Selecione outro número na grade para simular a troca e o impacto no vestiário.',
    };
  }

  const conflictPlayer =
    userClub.players.find((p) => p.id !== playerId && p.shirtNumber === normalizedChosen) ?? null;

  let previousOwner: ShirtNumberChangePreview['previousOwner'] = null;
  if (conflictPlayer) {
    const excludeIds = new Set<string>([playerId, conflictPlayer.id]);
    const reserved = new Set<number>([normalizedChosen]);
    const swapCandidate =
      currentTargetNumber !== undefined &&
      currentTargetNumber !== normalizedChosen &&
      (conflictPlayer.position === 'GK' || currentTargetNumber !== 1)
        ? currentTargetNumber
        : undefined;
    const newNumber = findFreeShirtNumberForReassignment(
      userClub.players,
      excludeIds,
      reserved,
      swapCandidate,
    );
    previousOwner = {
      id: conflictPlayer.id,
      name: conflictPlayer.shortName || conflictPlayer.name,
      overall: conflictPlayer.overall,
      newNumber,
    };
  }

  const weight = normalizedChosen === 10 ? 1.5 : isIconic ? 1.15 : 1;
  let targetMoraleDelta = 0;
  let previousOwnerMoraleDelta = 0;
  let tone: ShirtNumberChangePreview['tone'] = 'neutral';
  let headline = '';
  let detail = '';

  if (isIconic) {
    if (conflictPlayer && conflictPlayer.overall > targetPlayer.overall) {
      // Caso A: tirando número icônico de alguém com GER maior
      const diff = conflictPlayer.overall - targetPlayer.overall;
      previousOwnerMoraleDelta = -clampNumber(Math.round((8 + diff * 1.1) * weight), 8, 18);
      targetMoraleDelta = diff >= 8 ? 2 : diff >= 4 ? 3 : 5;
      tone = 'danger';
      headline = `Clima tenso: ${previousOwner!.name} perde a #${normalizedChosen}`;
      detail = `Retirar a histórica #${normalizedChosen} de ${previousOwner!.name} (GER ${conflictPlayer.overall}) para entregá-la a ${targetName} (GER ${targetPlayer.overall}) gera desconforto forte no vestiário.`;
    } else if (conflictPlayer && targetPlayer.overall > conflictPlayer.overall) {
      // Caso B: tirando número icônico de alguém com GER menor
      const diff = targetPlayer.overall - conflictPlayer.overall;
      targetMoraleDelta = clampNumber(Math.round((6 + diff * 0.7) * weight), 6, 14);
      previousOwnerMoraleDelta = diff >= 5 ? 0 : diff === 4 ? -1 : diff === 3 ? -2 : diff === 2 ? -3 : -4;
      tone = 'positive';
      headline = `Hierarquia técnica: ${targetName} assume a #${normalizedChosen}`;
      detail =
        previousOwnerMoraleDelta === 0
          ? `${targetName} (GER ${targetPlayer.overall}) ganha respaldo para vestir a #${normalizedChosen}, e ${previousOwner!.name} (GER ${conflictPlayer.overall}) aceita a hierarquia com profissionalismo.`
          : `${targetName} (GER ${targetPlayer.overall}) se motiva com a #${normalizedChosen}, enquanto ${previousOwner!.name} (GER ${conflictPlayer.overall}) sente uma leve queda de moral.`;
    } else if (conflictPlayer) {
      // Caso C: tirando número icônico de alguém com GER igual
      previousOwnerMoraleDelta = normalizedChosen === 10 ? -8 : -6;
      targetMoraleDelta = 5;
      tone = 'warning';
      headline = `Disputa de protagonismo pela #${normalizedChosen}`;
      detail = `Com GER igual (${targetPlayer.overall}), ${previousOwner!.name} se incomoda ao perder a #${normalizedChosen} para ${targetName}.`;
    } else {
      // Caso D: número icônico vago
      targetMoraleDelta = normalizedChosen === 10 ? 8 : 6;
      previousOwnerMoraleDelta = 0;
      tone = 'positive';
      headline = `${targetName} herda a camisa #${normalizedChosen}`;
      detail = `A camisa #${normalizedChosen} estava vaga e eleva a confiança de ${targetName} diante do grupo.`;
    }
  } else if (conflictPlayer && conflictPlayer.overall - targetPlayer.overall >= 5) {
    // Caso E (atrito leve em número comum ocupado por jogador muito superior)
    previousOwnerMoraleDelta = -3;
    targetMoraleDelta = 2;
    tone = 'warning';
    headline = `Atrito leve na troca pela #${normalizedChosen}`;
    detail = `${previousOwner!.name} (GER ${conflictPlayer.overall}) não gostou de ceder a #${normalizedChosen} para ${targetName} (GER ${targetPlayer.overall}).`;
  } else {
    // Caso E (número comum sem drama)
    targetMoraleDelta = 1;
    previousOwnerMoraleDelta = 0;
    tone = 'neutral';
    headline = previousOwner
      ? `Troca direta entre #${normalizedChosen} e #${previousOwner.newNumber}`
      : `${targetName} passa a vestir a #${normalizedChosen}`;
    detail = previousOwner
      ? `${targetName} e ${previousOwner.name} realizam a troca de numeração sem atritos no vestiário.`
      : `Numeração atualizada com tranquilidade para ${targetName}.`;
  }

  return {
    targetPlayerId: targetPlayer.id,
    targetPlayerName: targetName,
    targetOvr: targetPlayer.overall,
    chosenNumber: normalizedChosen,
    isIconic,
    previousOwner,
    targetMoraleDelta,
    previousOwnerMoraleDelta,
    tone,
    headline,
    detail,
  };
}

export function reassignSquadShirtNumber(
  state: GameState,
  playerId: string,
  chosenNumber: number,
): { state: GameState; preview: ShirtNumberChangePreview | null } {
  const preview = previewSquadShirtNumberChange(state, playerId, chosenNumber);
  if (!preview) {
    return { state, preview: null };
  }

  const userClub = getUserClub(state);
  const targetPlayer = userClub.players.find((p) => p.id === playerId);
  if (!targetPlayer || targetPlayer.shirtNumber === preview.chosenNumber) {
    return { state, preview };
  }

  const assignedNumbers = new Set<number>([preview.chosenNumber]);
  if (preview.previousOwner) {
    assignedNumbers.add(preview.previousOwner.newNumber);
  }

  const nextPlayers = userClub.players.map((p) => {
    if (p.id === playerId) {
      return {
        ...p,
        shirtNumber: preview.chosenNumber,
        morale: clampNumber(p.morale + preview.targetMoraleDelta, 0, 100),
      };
    }
    if (preview.previousOwner && p.id === preview.previousOwner.id) {
      return {
        ...p,
        shirtNumber: preview.previousOwner.newNumber,
        morale: clampNumber(p.morale + preview.previousOwnerMoraleDelta, 0, 100),
      };
    }
    // Garante zero números duplicados caso algum legado colida
    if (typeof p.shirtNumber === 'number' && assignedNumbers.has(p.shirtNumber)) {
      const fallback = findFreeShirtNumberForReassignment(
        userClub.players,
        new Set<string>([p.id]),
        assignedNumbers,
      );
      assignedNumbers.add(fallback);
      return {
        ...p,
        shirtNumber: fallback,
      };
    }
    if (typeof p.shirtNumber === 'number' && p.shirtNumber >= 1 && p.shirtNumber <= 99) {
      assignedNumbers.add(Math.floor(p.shirtNumber));
    }
    return p;
  });

  const nextClubs = state.clubs.map((c) =>
    c.id === userClub.id
      ? {
          ...c,
          players: nextPlayers,
        }
      : c,
  );

  const shouldLogNews =
    preview.previousOwnerMoraleDelta <= -6 || preview.targetMoraleDelta >= 7;

  const nextNews = shouldLogNews
    ? prependCareerNews(state.news, [
        {
          id: `news-shirt-${state.seasonYear}-${state.currentDay}-${playerId}-${preview.chosenNumber}`,
          day: state.currentDay,
          category: 'clube',
          title: preview.headline,
          body: preview.detail,
          read: false,
        },
      ])
    : state.news;

  return {
    state: {
      ...state,
      clubs: nextClubs,
      news: nextNews,
      updatedAt: new Date().toISOString(),
    },
    preview,
  };
}

function enqueuePlayerFarewellPresentation(
  state: GameState,
  player: Player,
  club: Club,
  destinationClubName: string,
  transferFee: number,
  identification: {
    tier: ClubIdentificationTier;
    loyalty: number;
    shouldPlayFarewellScene: boolean;
  },
): GameState {
  if (!identification.shouldPlayFarewellScene) {
    return state;
  }

  const event = buildPlayerFarewellEvent({
    careerId: state.saveId,
    season: state.seasonYear,
    day: state.currentDay,
    clubId: club.id,
    playerId: player.id,
    payload: {
      playerName: player.name,
      playerPosition: player.position,
      shirtNumber: player.shirtNumber ?? 0,
      overall: player.overall,
      clubName: club.name,
      clubShortName: club.shortName,
      clubColors: {
        primary: club.colors.primary,
        secondary: club.colors.secondary,
      },
      loyalty: identification.loyalty,
      identificationTier: identification.tier,
      appearances: player.appearances,
      goals: player.goals,
      assists: player.assists,
      isYouthProspect: Boolean(player.isYouthProspect),
      destinationClubName,
      transferFee,
      coachName: state.coach.name,
    },
  });

  return enqueuePresentationEvent(state, event) as GameState;
}

export function getNextUserFixture(state: GameState) {
  let earliest: MatchFixture | null = null;
  for (const f of state.fixtures) {
    if (f.played) continue;
    if (f.homeClubId !== state.userClubId && f.awayClubId !== state.userClubId) continue;
    if (!earliest || f.day < earliest.day || (f.day === earliest.day && f.round < earliest.round)) {
      earliest = f;
    }
  }
  return earliest;
}

export function isMatchDay(state: GameState): boolean {
  const next = getNextUserFixture(state);
  return next !== null && next.day <= state.currentDay;
}

function ensureValidSetPieceTakers(club: Club, nextStartingIds: string[]): {
  captainId: string | null;
  penaltyTakerId: string | null;
  freeKickTakerId: string | null;
  cornerTakerId: string | null;
} {
  const starterSet = new Set(nextStartingIds);
  const starters = nextStartingIds
    .map((id) => club.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const fallback = starters[0]?.id ?? null;
  const pickIfValid = (id: string | null | undefined, sorter: (a: Player, b: Player) => number): string | null => {
    if (id && starterSet.has(id)) return id;
    const sorted = [...starters].sort(sorter);
    return sorted[0]?.id ?? fallback;
  };

  return {
    captainId: pickIfValid(club.captainId, (a, b) => b.attributes.ldr - a.attributes.ldr),
    penaltyTakerId: pickIfValid(club.penaltyTakerId, (a, b) => b.attributes.sho - a.attributes.sho),
    freeKickTakerId: pickIfValid(club.freeKickTakerId, (a, b) => b.attributes.pas + b.attributes.sho - (a.attributes.pas + a.attributes.sho)),
    cornerTakerId: pickIfValid(
      club.cornerTakerId,
      (a, b) => (b.attributes.crossing ?? b.attributes.pas) - (a.attributes.crossing ?? a.attributes.pas)
    ),
  };
}

export function updateUserTactics(
  state: GameState,
  patch: {
    formation?: FormationId;
    customSlots?: CustomTacticSlot[] | null;
    mentality?: Mentality;
    pressing?: Pressing;
    tacticalStyle?: TacticalStyle;
    defensiveLine?: DefensiveLine;
    tempo?: MatchTempo;
    width?: FieldWidth;
    captainId?: string | null;
    penaltyTakerId?: string | null;
    freeKickTakerId?: string | null;
    cornerTakerId?: string | null;
    setPieceTactics?: Club['setPieceTactics'];
    slotRoles?: Record<number, SlotRoleAssignment>;
    teamInstructions?: Cm16TeamInstructions;
    autoPick?: boolean;
  }
): GameState {
  const clubs = state.clubs.map((club) => {
    if (club.id !== state.userClubId) return club;
    const nextFormation = patch.formation ?? club.formation;
    const rawCustomSlots =
      patch.customSlots !== undefined
        ? patch.customSlots
        : patch.formation && patch.formation !== club.formation
          ? null
          : club.customSlots ?? null;
    const nextCustomSlots = sanitizeCustomTacticSlots(rawCustomSlots, nextFormation);
    const startingIds =
      patch.autoPick || (patch.formation && patch.formation !== club.formation)
        ? pickBestLineup(club.players, nextFormation, nextCustomSlots)
        : club.startingIds;

    const updatedClubBase: Club = {
      ...club,
      formation: nextFormation,
      customSlots: nextCustomSlots,
      mentality: patch.mentality ?? club.mentality,
      pressing: patch.pressing ?? club.pressing,
      tacticalStyle: patch.tacticalStyle ?? club.tacticalStyle,
      defensiveLine: patch.defensiveLine ?? club.defensiveLine,
      tempo: patch.tempo ?? club.tempo,
      width: patch.width ?? club.width ?? 'normal',
      captainId: patch.captainId !== undefined ? patch.captainId : club.captainId,
      penaltyTakerId:
        patch.penaltyTakerId !== undefined ? patch.penaltyTakerId : club.penaltyTakerId,
      freeKickTakerId:
        patch.freeKickTakerId !== undefined ? patch.freeKickTakerId : club.freeKickTakerId,
      cornerTakerId:
        patch.cornerTakerId !== undefined ? patch.cornerTakerId : club.cornerTakerId,
      setPieceTactics:
        patch.setPieceTactics !== undefined ? patch.setPieceTactics : club.setPieceTactics,
      slotRoles:
        patch.slotRoles !== undefined
          ? patch.slotRoles
          : patch.formation && patch.formation !== club.formation
            ? undefined
            : club.slotRoles,
      teamInstructions:
        patch.teamInstructions !== undefined ? patch.teamInstructions : club.teamInstructions,
      startingIds,
    };

    const validTakers = ensureValidSetPieceTakers(updatedClubBase, startingIds);
    return {
      ...updatedClubBase,
      ...validTakers,
    };
  });
  return { ...state, clubs, updatedAt: new Date().toISOString() };
}

export function swapClubPlayersInLineup(
  state: GameState,
  playerIdA: string,
  playerIdB: string
): GameState {
  if (playerIdA === playerIdB) return state;
  const userClub = getUserClub(state);
  const playerA = userClub.players.find((p) => p.id === playerIdA);
  const playerB = userClub.players.find((p) => p.id === playerIdB);
  if (!playerA || !playerB) return state;

  const idxA = userClub.startingIds.indexOf(playerIdA);
  const idxB = userClub.startingIds.indexOf(playerIdB);
  const isBlocked = (p: Player) => p.injuredDays > 0 || p.suspensionMatches > 0 || Boolean(p.loanedOut);

  // Prevent promoting an injured/suspended bench player into the starting XI
  if (idxA !== -1 && idxB === -1 && isBlocked(playerB)) {
    return {
      ...state,
      lastAiReasons: [`${playerB.shortName} está indisponível (${playerB.injuredDays > 0 ? 'lesionado' : 'suspenso'}) e não pode entrar entre os titulares.`],
    };
  }
  if (idxB !== -1 && idxA === -1 && isBlocked(playerA)) {
    return {
      ...state,
      lastAiReasons: [`${playerA.shortName} está indisponível (${playerA.injuredDays > 0 ? 'lesionado' : 'suspenso'}) e não pode entrar entre os titulares.`],
    };
  }

  const clubs = state.clubs.map((club) => {
    if (club.id !== state.userClubId) return club;
    const nextStarters = [...club.startingIds];
    const sIdxA = nextStarters.indexOf(playerIdA);
    const sIdxB = nextStarters.indexOf(playerIdB);

    let rotatedStarter = false;
    if (sIdxA !== -1 && sIdxB !== -1) {
      nextStarters[sIdxA] = playerIdB;
      nextStarters[sIdxB] = playerIdA;
    } else if (sIdxA !== -1 && sIdxB === -1) {
      nextStarters[sIdxA] = playerIdB;
      rotatedStarter = true;
    } else if (sIdxA === -1 && sIdxB !== -1) {
      nextStarters[sIdxB] = playerIdA;
      rotatedStarter = true;
    }
    const nextCohesion = rotatedStarter
      ? Math.max(40, (club.cohesion ?? 78) - 1)
      : (club.cohesion ?? 78);
    const validTakers = ensureValidSetPieceTakers(club, nextStarters);
    return {
      ...club,
      startingIds: nextStarters,
      cohesion: nextCohesion,
      ...validTakers,
    };
  });

  return { ...state, clubs, updatedAt: new Date().toISOString() };
}

export function setTrainingFocus(state: GameState, focus: TrainingFocus): GameState {
  return { ...state, trainingFocus: focus, updatedAt: new Date().toISOString() };
}

export function setTrainingIntensity(
  state: GameState,
  intensity: 'leve' | 'media' | 'alta'
): GameState {
  return { ...state, trainingIntensity: intensity, updatedAt: new Date().toISOString() };
}

export function setPlayerIndividualTraining(
  state: GameState,
  playerId: string,
  focus: IndividualTrainingFocus
): GameState {
  const clubs = state.clubs.map((club) => {
    if (club.id !== state.userClubId) return club;
    return {
      ...club,
      players: club.players.map((p) =>
        p.id === playerId ? { ...p, individualTraining: focus } : p
      ),
    };
  });
  return { ...state, clubs, updatedAt: new Date().toISOString() };
}

export function toggleShortlistPlayer(state: GameState, playerId: string): GameState {
  const current = new Set(state.shortlistPlayerIds ?? []);
  if (current.has(playerId)) current.delete(playerId);
  else current.add(playerId);
  return {
    ...state,
    shortlistPlayerIds: Array.from(current),
    updatedAt: new Date().toISOString(),
  };
}

export function setScoutingAssignment(
  state: GameState,
  assignmentId: ScoutingAssignmentId
): GameState {
  return {
    ...state,
    activeScoutingAssignment: assignmentId,
    updatedAt: new Date().toISOString(),
  };
}

export function dismissPendingCutscene(state: GameState): GameState {
  if (!state.pendingCutscene) return state;
  return { ...state, pendingCutscene: null, updatedAt: new Date().toISOString() };
}

function mapToBaseSimFocus(focus: TrainingFocus): SimTrainingFocus {
  if (
    focus === 'fisico' ||
    focus === 'tecnico' ||
    focus === 'tatico' ||
    focus === 'finalizacao' ||
    focus === 'descanso' ||
    focus === 'base'
  ) {
    return focus;
  }
  if (focus === 'pressao') return 'fisico';
  if (focus === 'posse') return 'tecnico';
  return 'tatico';
}

export function repayClubDebt(state: GameState, amount: number): { state: GameState; error?: string } {
  const result = repayClubDebtCycle(state, amount);
  if (result.error) return result;
  const club = result.state.clubs.find((item) => item.id === result.state.userClubId);
  if (!club) return result;
  const payment = Math.abs(
    result.state.finances.find((entry) => entry.id.startsWith('fin-debt-pay-'))?.amount ?? 0,
  );
  return {
    state: {
      ...result.state,
      news: prependCareerNews(result.state.news, [
        buildDebtRepayNews({
          day: result.state.currentDay,
          club,
          payment,
        }),
      ]),
    },
  };
}

export function takeClubCredit(state: GameState, amount: number): { state: GameState; error?: string } {
  const result = takeClubCreditCycle(state, amount);
  if (result.error) return result;
  const club = result.state.clubs.find((item) => item.id === result.state.userClubId);
  if (!club) return result;
  const credited = Math.abs(
    result.state.finances.find((entry) => entry.id.startsWith('fin-credit-'))?.amount ?? Math.round(amount),
  );
  return {
    state: {
      ...result.state,
      news: prependCareerNews(result.state.news, [
        buildCreditNews({
          day: result.state.currentDay,
          club,
          amount: credited || Math.round(amount),
        }),
      ]),
    },
  };
}

export function setUserTicketPrice(state: GameState, price: number): GameState {
  const safePrice = Math.max(25, Math.min(180, Math.round(price)));
  const previousClub = state.clubs.find((c) => c.id === state.userClubId);
  const previousPrice = previousClub?.ticketPrice ?? 55;
  const previousBooks = previousClub ? evaluateCareerClubFinances(previousClub) : null;
  const clubs = state.clubs.map((c) =>
    c.id === state.userClubId ? { ...c, ticketPrice: safePrice } : c
  );
  const nextClub = clubs.find((c) => c.id === state.userClubId);
  const nextBooks = nextClub ? evaluateCareerClubFinances(nextClub) : null;
  const ticketNews =
    previousClub && nextClub && previousBooks && nextBooks && previousPrice !== safePrice
      ? [
          buildTicketPriceNews({
            day: state.currentDay,
            club: nextClub,
            previousPrice,
            nextPrice: safePrice,
            previousAttendance: previousBooks.expectedHomeAttendance,
            nextAttendance: nextBooks.expectedHomeAttendance,
            previousGate: previousBooks.expectedGateMonthly,
            nextGate: nextBooks.expectedGateMonthly,
          }),
        ]
      : [];
  return {
    ...state,
    clubs,
    news: prependCareerNews(state.news, ticketNews),
    lastAiReasons: [`Preço do ingresso ajustado para R$ ${safePrice}.`],
    updatedAt: new Date().toISOString(),
  };
}

function applySimulatedRoundResults(
  state: GameState,
  targetDay: number,
  nextUserFix: MatchFixture,
  resultsByFixtureId: Map<string, ReturnType<typeof mapSimResultToLegacy>>,
  rng: () => number
): GameState {
  const seeded = wrapRng(rng);
  const compMeta = state.competitions?.find((c) => c.id === nextUserFix.competitionId);
  const compShort = compMeta?.shortName ?? state.leagueName;
  const stageDesc = nextUserFix.stageLabel ?? `Rodada ${nextUserFix.round}`;

  // Apply player match stats/cards/injuries and update cohesion per simulated fixture
  const baseImpact = applyMatchImpactOnClubs(
    state.clubs,
    state.fixtures,
    resultsByFixtureId,
    state.userClubId
  );

  // Update team cohesion for clubs that played
  const clubById = new Map(baseImpact.clubs.map((c) => [c.id, c]));
  for (const [fixId, sim] of resultsByFixtureId.entries()) {
    const fix = baseImpact.fixtures.find((f) => f.id === fixId);
    if (!fix) continue;
    const h = clubById.get(fix.homeClubId);
    const a = clubById.get(fix.awayClubId);
    if (h) h.cohesion = updateTeamCohesion(h as unknown as SimClub, h.startingIds, sim.homeStarterIds).value;
    if (a) a.cohesion = updateTeamCohesion(a as unknown as SimClub, a.startingIds, sim.awayStarterIds).value;
  }

  let clubsAfterMatch = Array.from(clubById.values());
  let updatedFixtures = baseImpact.fixtures;
  const userAiReasons = [...baseImpact.userAiReasons];

  let nextFinances = [...state.finances];
  let nextNews = [...state.news];
  let nextTrophies = [...(state.trophies ?? [])];
  let nextCompetitions = state.competitions ? [...state.competitions] : [];

  // Advance Cup / State knockout brackets and distribute cup/state awards
  if (nextCompetitions.length > 0) {
    const stageAdv = advanceCompetitionStages({
      clubs: clubsAfterMatch,
      fixtures: updatedFixtures,
      competitions: nextCompetitions,
      userClubId: state.userClubId,
      currentDay: state.currentDay,
      seasonYear: state.seasonYear,
      finances: nextFinances,
      news: nextNews,
      trophies: nextTrophies,
    });
    clubsAfterMatch = stageAdv.clubs;
    updatedFixtures = stageAdv.fixtures;
    nextCompetitions = stageAdv.competitions;
    nextFinances = stageAdv.finances;
    nextNews = stageAdv.news;
    nextTrophies = stageAdv.trophies;
  }

  const userFixResult = updatedFixtures.find((f) => f.id === nextUserFix.id) ?? nextUserFix;
  const standings = computeStandings(
    clubsAfterMatch,
    updatedFixtures,
    state.leagueId,
    nextCompetitions
  );
  const userRank = Math.max(1, standings.findIndex((s) => s.clubId === state.userClubId) + 1);

  const clubMap = new Map(clubsAfterMatch.map((c) => [c.id, c]));
  const playedRoundFixtures = Array.from(resultsByFixtureId.values()).map((result) => result.fixture);
  const gatedRound = creditHomeGateRevenue({
    clubs: Array.from(clubMap.values()),
    fixtures: playedRoundFixtures,
    userClubId: state.userClubId,
    supporterConfidence: state.supporterConfidence,
    day: state.currentDay,
    finances: nextFinances,
    reasons: userAiReasons,
    rngForUser: seeded,
  });
  clubsAfterMatch = gatedRound.clubs;
  nextFinances = gatedRound.finances;
  userAiReasons.splice(0, userAiReasons.length, ...gatedRound.reasons);
  for (const club of clubsAfterMatch) {
    clubMap.set(club.id, club);
  }

  const userClub = clubMap.get(state.userClubId)!;
  const isUserHome = userFixResult.homeClubId === state.userClubId;
  const homeTeam = clubMap.get(userFixResult.homeClubId)!;
  const awayTeam = clubMap.get(userFixResult.awayClubId)!;
  const oppClub = isUserHome ? awayTeam : homeTeam;

  const uGoals = (isUserHome ? userFixResult.homeGoals : userFixResult.awayGoals) ?? 0;
  const oppGoals = (isUserHome ? userFixResult.awayGoals : userFixResult.homeGoals) ?? 0;

  const rankObj = state.objectives.find((o) => o.targetRankMax !== undefined);
  const targetRankMax = rankObj?.targetRankMax ?? 8;
  const userStandingsRow = standings.find((s) => s.clubId === state.userClubId);
  const leagueMatchesPlayedSoFar = userStandingsRow?.played ?? 0;
  const userPenGoals = isUserHome ? userFixResult.penaltyHome : userFixResult.penaltyAway;
  const oppPenGoals = isUserHome ? userFixResult.penaltyAway : userFixResult.penaltyHome;

  const hasExplicitRivalry =
    (userClub.rivalries ?? []).includes(oppClub.id) ||
    (oppClub.rivalries ?? []).includes(userClub.id);
  const isDerby =
    hasExplicitRivalry ||
    (userClub.state === oppClub.state &&
      Math.abs(userClub.reputation - oppClub.reputation) <= 10);

  const boardEval = evaluateRealisticBoardMatchConfidence({
    club: userClub,
    opponent: oppClub,
    isHome: isUserHome,
    goalsFor: uGoals,
    goalsAgainst: oppGoals,
    decidedByPenalties: Boolean(userFixResult.decidedByPenalties),
    penaltyFor: userPenGoals,
    penaltyAgainst: oppPenGoals,
    isDerby,
    currentRank: userRank,
    targetRankMax,
    matchesPlayed: leagueMatchesPlayedSoFar,
    previousConfidence: state.boardConfidence,
    ultimatumRemaining: state.ultimatumRemaining ?? null,
  });
  userAiReasons.push(...boardEval.reasons);

  const fanEval = evaluateRealisticFanMatchConfidence({
    club: userClub,
    opponent: oppClub,
    isHome: isUserHome,
    goalsFor: uGoals,
    goalsAgainst: oppGoals,
    decidedByPenalties: Boolean(userFixResult.decidedByPenalties),
    penaltyFor: userPenGoals,
    penaltyAgainst: oppPenGoals,
    isDerby,
    ticketPrice: userClub.ticketPrice ?? 55,
    consecutiveWins: userClub.consecutiveWins ?? 0,
    consecutiveLosses: userClub.consecutiveLosses ?? 0,
    recentForm: userStandingsRow?.recentForm,
    currentRank: userRank,
    targetRankMax,
    matchesPlayed: leagueMatchesPlayedSoFar,
    previousConfidence: state.supporterConfidence,
  });
  userAiReasons.push(...fanEval.reasons);

  const nextBoardConf = boardEval.confidence;
  const nextSupConf = fanEval.confidence;

  // Ensure AI clubs always update their next starting lineup excluding injured/suspended players
  const cleanedClubs = Array.from(clubMap.values()).map((c) => {
    if (c.id !== state.userClubId) {
      const lineup = selectOpponentLineup(c as unknown as SimClub, seeded);
      return { ...c, startingIds: lineup.value.startingIds };
    }
    return c;
  });

  const topUserScorerId = isUserHome
    ? resultsByFixtureId.get(nextUserFix.id)?.homeGoalScorers[0]
    : resultsByFixtureId.get(nextUserFix.id)?.awayGoalScorers[0];
  const starPlayer = topUserScorerId
    ? userClub.players.find((p) => p.id === topUserScorerId)?.name
    : undefined;

  const targetRound = nextUserFix.round;

  const mediaStory = generateContextualMediaStory(
    {
      currentDay: state.currentDay,
      coachName: state.coach.name,
      clubName: userClub.name,
      clubShort: userClub.shortName,
      oppName: oppClub.name,
      oppShort: oppClub.shortName,
      round: targetRound,
      rank: userRank,
      won:
        uGoals > oppGoals ||
        Boolean(
          userFixResult.decidedByPenalties &&
            ((isUserHome
              ? (userFixResult.penaltyHome ?? 0) > (userFixResult.penaltyAway ?? 0)
              : (userFixResult.penaltyAway ?? 0) > (userFixResult.penaltyHome ?? 0)))
        ),
      lost:
        uGoals < oppGoals ||
        Boolean(
          userFixResult.decidedByPenalties &&
            ((isUserHome
              ? (userFixResult.penaltyHome ?? 0) < (userFixResult.penaltyAway ?? 0)
              : (userFixResult.penaltyAway ?? 0) < (userFixResult.penaltyHome ?? 0)))
        ),
      drew: uGoals === oppGoals && !userFixResult.decidedByPenalties,
      goalsFor: uGoals,
      goalsAgainst: oppGoals,
      streakWins: userClub.consecutiveWins ?? 0,
      streakLosses: userClub.consecutiveLosses ?? 0,
      boardConfidence: nextBoardConf,
      supporterConfidence: nextSupConf,
      starPlayerName: starPlayer,
      formation: userClub.formation,
      tacticalStyle: userClub.tacticalStyle,
      userPossession: userFixResult.stats
        ? isUserHome
          ? userFixResult.stats.homePossession
          : userFixResult.stats.awayPossession
        : undefined,
      userShots: userFixResult.stats
        ? isUserHome
          ? userFixResult.stats.homeShots
          : userFixResult.stats.awayShots
        : undefined,
      recentMediaHistory: state.recentMediaHistory ?? [],
      recentMemorySummary: state.worldMemory?.find((m) => m.clubId === state.userClubId)?.summary,
    },
    seeded
  );

  const userMatchSim = resultsByFixtureId.get(userFixResult.id);
  const userMatchInjuries = collectUserMatchInjuries({
    fixture: userFixResult,
    userClub,
    injuredDetails: userMatchSim?.injuredDetails,
  });
  const homeGateEntry = nextFinances.find((entry) => entry.id === `fin-gate-${userFixResult.id}`);
  const competitionMeta = state.competitions?.find(
    (competition) => competition.id === (userFixResult.competitionId ?? state.leagueId),
  );
  const isLeagueMatch =
    !competitionMeta ||
    competitionMeta.type === 'league' ||
    (userFixResult.competitionId ?? state.leagueId) === state.leagueId;
  const roundNewsItems = buildUserMatchNews({
    fixture: userFixResult,
    home: homeTeam,
    away: awayTeam,
    userClub,
    opponent: oppClub,
    isUserHome,
    rank: userRank,
    competitionLabel: compShort,
    stageLabel: stageDesc,
    day: state.currentDay,
    isLeague: isLeagueMatch,
    injuries: userMatchInjuries,
    gateLabel: homeGateEntry?.label,
    gateAmount: isUserHome ? homeGateEntry?.amount : undefined,
    isDerby,
    boardConfidence: nextBoardConf,
    supporterConfidence: nextSupConf,
    ultimatumRemaining: boardEval.ultimatumRemaining,
    recentForm: standings.find((r) => r.clubId === state.userClubId)?.recentForm,
  });

  const nextRecentMedia = [
    { key: mediaStory.value.templateKey, day: state.currentDay },
    ...(state.recentMediaHistory ?? []).filter((e) => state.currentDay - e.day < 30),
  ].slice(0, 24);

  const totalUserMatchesPlayed = updatedFixtures.filter(
    (f) => f.played && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  ).length;

  const nextPress =
    totalUserMatchesPlayed % 3 === 0 && !state.pendingPress && mediaStory.value.pressPrompt
      ? {
          id: `press-d${targetDay}`,
          day: state.currentDay,
          question: mediaStory.value.pressPrompt.question,
          options: mediaStory.value.pressPrompt.options,
        }
      : state.pendingPress;

  const remainingUserMatches = updatedFixtures.some(
    (f) => !f.played && (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  );
  const remainingPrimaryLeagueMatches = updatedFixtures.some(
    (f) => !f.played && (f.competitionId ?? state.leagueId) === state.leagueId
  );
  const seasonDone = !remainingUserMatches && !remainingPrimaryLeagueMatches;

  let nextScene: CareerScene | null | undefined = state.pendingScene;
  if (!nextScene) {
    if (seasonDone) {
      nextScene = {
        id: `scene-end-${state.seasonYear}`,
        day: state.currentDay,
        trigger: 'season_end',
        speakerName: 'Dir. Roberto Macedo',
        speakerRole: `Diretoria · ${userClub.shortName}`,
        portraitSeed: 42,
        title: `Balanço da Temporada ${state.seasonYear}`,
        dialogue:
          userRank === 1
            ? `Campanha histórica! Conquistamos o título da ${state.leagueName} com autoridade.`
            : `Fechamos a ${state.leagueName} na ${userRank}ª colocação. Hora de avaliar o planejamento.`,
        choices: [
          {
            id: 'end-stay',
            label: 'Manter a base titular e mirar ainda mais alto no próximo ano.',
            effectHint: 'Diretoria +2 · Torcida +2 · Moral +4',
            moraleDelta: 4,
            boardDelta: 2,
            supporterDelta: 2,
            cohesionDelta: 4,
            headline: `${state.coach.name} projeta continuidade no ${userClub.name}.`,
          },
          {
            id: 'end-refresh',
            label: 'Renovar setores com foco em jovens da base.',
            effectHint: 'Moral +3 · Entrosamento +2 · Diretoria +1',
            moraleDelta: 3,
            boardDelta: 1,
            supporterDelta: 1,
            cohesionDelta: 2,
            headline: `${userClub.shortName} planeja reformulação gradual para ${state.seasonYear + 1}.`,
          },
        ],
      };
    } else if (boardEval.ultimatumRemaining !== null && !boardEval.fired) {
      nextScene = {
        id: `scene-ultimatum-d${targetDay}`,
        day: state.currentDay,
        trigger: 'crisis',
        speakerName: 'Dir. Roberto Macedo',
        speakerRole: 'Conselho Gestor · Ultimato',
        portraitSeed: 19,
        title: `Ultimato da Diretoria (${boardEval.ultimatumRemaining} jogos)`,
        dialogue: `A confiança caiu para ${nextBoardConf}%. Você tem ${boardEval.ultimatumRemaining} partida(s) para reverter o cenário no campeonato.`,
        choices: [
          {
            id: 'cr-fight',
            label: 'Assumir a cobrança com trabalho duro e foco total no próximo jogo.',
            effectHint: 'Diretoria +1 · Torcida +1 · Moral +2',
            moraleDelta: 2,
            boardDelta: 1,
            supporterDelta: 1,
            cohesionDelta: 2,
            headline: `${state.coach.name} aceita pressão e promete trabalho firme no ${userClub.shortName}.`,
          },
          {
            id: 'cr-compact',
            label: 'Reforçar disciplina tática e proteger o sistema defensivo.',
            effectHint: 'Entrosamento +4 · Diretoria +1',
            moraleDelta: 1,
            boardDelta: 1,
            supporterDelta: 0,
            cohesionDelta: 4,
            headline: `${state.coach.name} fecha os treinos para reagir sob ultimato.`,
          },
        ],
      };
    } else if (nextBoardConf < 35 && totalUserMatchesPlayed % 2 === 0) {
      nextScene = {
        id: `scene-crisis-d${targetDay}`,
        day: state.currentDay,
        trigger: 'crisis',
        speakerName: 'Dir. Roberto Macedo',
        speakerRole: 'Conselho Gestor · Alerta',
        portraitSeed: 19,
        title: 'Alerta Formal da Diretoria',
        dialogue: `A confiança está em ${nextBoardConf}% (< 35%). O conselho espera evolução clara nas próximas rodadas.`,
        choices: [
          {
            id: 'cr-6pts',
            label: 'Assumir a responsabilidade e responder em campo nas próximas rodadas.',
            effectHint: 'Diretoria +1 · Torcida +1 · Moral +2',
            moraleDelta: 2,
            boardDelta: 1,
            supporterDelta: 1,
            cohesionDelta: 1,
            headline: `${state.coach.name} assume a pressão e cobra resposta em campo no ${userClub.shortName}.`,
          },
          {
            id: 'cr-tactic',
            label: 'Pedir paciência para ajustar a compactação defensiva nos treinos.',
            effectHint: 'Entrosamento +4 · Diretoria +1',
            moraleDelta: 1,
            boardDelta: 1,
            supporterDelta: 0,
            cohesionDelta: 4,
            headline: `${state.coach.name} foca em ajustes táticos durante cobrança interna.`,
          },
        ],
      };
    } else if (totalUserMatchesPlayed === 4 || totalUserMatchesPlayed === 10) {
      nextScene = {
        id: `scene-derby-m${totalUserMatchesPlayed}`,
        day: state.currentDay,
        trigger: 'derby',
        speakerName: 'Aux. Téc. Marcos Ferreira',
        speakerRole: 'Comissão Técnica',
        portraitSeed: 73,
        title: 'Preparação de Jogo Grande',
        dialogue: `A semana é de confronto decisivo pela temporada. Qual ênfase damos no último treino?`,
        choices: [
          {
            id: 'db-compact',
            label: 'Compactação defensiva e bolas paradas.',
            effectHint: 'Entrosamento +3 · Moral +2 · Diretoria +1',
            moraleDelta: 2,
            boardDelta: 1,
            supporterDelta: 1,
            cohesionDelta: 3,
            headline: `${userClub.shortName} fecha treinos focando em bola parada.`,
          },
          {
            id: 'db-attack',
            label: 'Treino ofensivo em velocidade para agredir desde o início.',
            effectHint: 'Moral +4 · Torcida +2',
            moraleDelta: 4,
            boardDelta: 1,
            supporterDelta: 2,
            cohesionDelta: 1,
            headline: `${state.coach.name} prepara time agressivo para o próximo duelo.`,
          },
        ],
      };
    }
  }

  const existingConvs = state.conversations ?? [];
  const nextConversations = [...existingConvs];
  if (totalUserMatchesPlayed % 3 === 1 && totalUserMatchesPlayed > 1 && nextConversations.filter((c) => !c.resolved).length < 2) {
    const reserve = userClub.players.find(
      (p) => !userClub.startingIds.includes(p.id) && p.overall >= 70 && !p.isYouthProspect
    );
    if (reserve && !nextConversations.some((c) => c.playerId === reserve.id && !c.resolved)) {
      nextConversations.unshift({
        id: `conv-${reserve.id}-m${totalUserMatchesPlayed}`,
        day: state.currentDay,
        seasonYear: state.seasonYear,
        playerId: reserve.id,
        playerName: reserve.name,
        topic: reserve.contractYears <= 1 ? 'renovacao' : 'minutos',
        message:
          reserve.contractYears <= 1
            ? `Professor, meu vínculo termina em breve. Gostaria de conversar sobre uma renovação para seguir no projeto.`
            : `Professor, venho treinando forte e sinto que posso ajudar mais entre os titulares nas próximas rodadas.`,
        resolved: false,
      });
    }
  }

  if (seasonDone && userRank === 1 && !nextTrophies.some((t) => t.year === state.seasonYear && t.competition === state.leagueName)) {
    nextTrophies = [
      {
        id: `trp-${state.seasonYear}-${state.leagueId}`,
        title: `Campeão da ${state.leagueName}`,
        competition: state.leagueName,
        year: state.seasonYear,
        clubName: userClub.name,
        tier: state.leagueId.includes('serie-a') ? 1 : 2,
      },
      ...nextTrophies,
    ];
  }

  const leagueMatchesPlayed = updatedFixtures.filter(
    (f) =>
      f.played &&
      (f.competitionId ?? state.leagueId) === state.leagueId &&
      (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  ).length;
  const displayRound = Math.min(state.totalRounds, Math.max(1, leagueMatchesPlayed + (remainingPrimaryLeagueMatches ? 1 : 0)));

  const playedNowIds = new Set(resultsByFixtureId.keys());
  const playedNowFixtures = updatedFixtures.filter((f) => playedNowIds.has(f.id) && f.played);
  const playerLookup = new Map<string, Player>();
  for (const c of cleanedClubs) {
    for (const p of c.players) playerLookup.set(p.id, p);
  }
  const matchInjuryEvents: Array<{ player: Player; type: string; days: number }> = [];
  for (const sim of resultsByFixtureId.values()) {
    for (const inj of sim.injuredDetails) {
      const p = playerLookup.get(inj.playerId);
      if (p) matchInjuryEvents.push({ player: p, type: inj.label, days: inj.days });
    }
  }
  const histAfterRound = updateHistoryAfterMatches({
    clubs: cleanedClubs,
    playedFixtures: playedNowFixtures,
    competitions: nextCompetitions,
    userClubId: state.userClubId,
    seasonYear: state.seasonYear,
    currentDay: targetDay,
    clubHistory: state.clubHistory,
    playerHistory: state.playerHistory,
    coachHistory: state.coachHistory,
    historicalRecords: state.historicalRecords,
    worldMemory: state.worldMemory,
    coachName: state.coach.name,
    injuryEvents: matchInjuryEvents,
  });

  const matchWon =
    uGoals > oppGoals ||
    Boolean(
      userFixResult.decidedByPenalties &&
        (isUserHome
          ? (userFixResult.penaltyHome ?? 0) > (userFixResult.penaltyAway ?? 0)
          : (userFixResult.penaltyAway ?? 0) > (userFixResult.penaltyHome ?? 0))
    );
  const matchLost =
    uGoals < oppGoals ||
    Boolean(
      userFixResult.decidedByPenalties &&
        (isUserHome
          ? (userFixResult.penaltyHome ?? 0) < (userFixResult.penaltyAway ?? 0)
          : (userFixResult.penaltyAway ?? 0) < (userFixResult.penaltyHome ?? 0))
    );
  const matchSocialPosts = buildMatchSocialPosts({
    fixture: userFixResult,
    day: state.currentDay,
    club: userClub,
    opp: oppClub,
    coachName: state.coach.name,
    userGoals: uGoals,
    oppGoals,
    won: matchWon,
    lost: matchLost,
    isDerby,
    rank: userRank,
    isUserHome,
    supporterConfidence: nextSupConf,
    state: {
      ...state,
      clubs: cleanedClubs,
      fixtures: updatedFixtures,
      supporterConfidence: nextSupConf,
    },
  });

  const nextObjectives = evaluateBoardObjectives(
    {
      ...state,
      clubs: cleanedClubs,
      fixtures: updatedFixtures,
      competitions: nextCompetitions,
      seasonFinished: seasonDone,
    },
    { standingsOverride: standings, isSeasonEnd: seasonDone }
  );

  const baseFinishedState: GameState = {
    ...state,
    clubs: cleanedClubs,
    fixtures: updatedFixtures,
    competitions: nextCompetitions,
    currentRound: displayRound,
    lastMatchId: userFixResult.id,
    boardConfidence: nextBoardConf,
    supporterConfidence: nextSupConf,
    boardAlertActive: boardEval.alertActive,
    ultimatumRemaining: boardEval.ultimatumRemaining,
    coachFired: boardEval.fired,
    objectives: nextObjectives,
    finances: nextFinances.slice(0, 60),
    news: prependCareerNews(nextNews, roundNewsItems),
    socialFeed: prependSocialPosts(state.socialFeed, matchSocialPosts),
    recentMediaHistory: nextRecentMedia,
    lastAiReasons: userAiReasons.slice(0, 8),
    pendingPress: nextPress,
    pendingScene: nextScene,
    conversations: nextConversations.slice(0, 12),
    trophies: nextTrophies,
    clubHistory: histAfterRound.clubHistory,
    playerHistory: histAfterRound.playerHistory,
    coachHistory: histAfterRound.coachHistory,
    historicalRecords: histAfterRound.historicalRecords,
    worldMemory: histAfterRound.worldMemory,
    seasonFinished: seasonDone,
    updatedAt: new Date().toISOString(),
  };

  baseFinishedState.worldRankings = computeWorldRankings(baseFinishedState, state.worldRankings);

  let enrichedState: GameState = baseFinishedState;

  // A cena depende do placar e da sequência real de gols; nunca participa do resultado.
  if (uGoals > oppGoals && !userFixResult.decidedByPenalties) {
    const orderedGoals = userFixResult.events
      .filter((event) => event.type === 'goal')
      .slice()
      .sort((a, b) => a.minute - b.minute);
    let homeScore = 0;
    let awayScore = 0;
    let decisiveGoal: (typeof orderedGoals)[number] | null = null;
    for (const goal of orderedGoals) {
      const wasTied = homeScore === awayScore;
      if (goal.clubId === userFixResult.homeClubId) homeScore += 1;
      else if (goal.clubId === userFixResult.awayClubId) awayScore += 1;
      const userWasScoring = goal.clubId === userClub.id;
      const userTookLead = isUserHome ? homeScore > awayScore : awayScore > homeScore;
      if (wasTied && userWasScoring && userTookLead) decisiveGoal = goal;
    }
    if (decisiveGoal) {
      const event = buildCareerFactPresentationEvent({
        type: 'DecisiveGoal',
        factId: userFixResult.id,
        careerId: state.saveId,
        season: state.seasonYear,
        day: targetDay,
        clubId: userClub.id,
        playerId: undefined,
        opponentClubId: oppClub.id,
        priority: 'high',
        tier: 'animated',
        title: `Gol decisivo: ${decisiveGoal.playerName}`,
        context: `${compShort} · ${stageDesc}`,
        payload: {
          headline: `${userClub.shortName} vence por ${uGoals} a ${oppGoals}`,
          evidence: [
            `${decisiveGoal.playerName} marcou aos ${decisiveGoal.minute} minutos.`,
            `Placar final registrado: ${homeTeam.shortName} ${userFixResult.homeGoals} x ${userFixResult.awayGoals} ${awayTeam.shortName}.`,
          ],
          consequence: 'O resultado já foi aplicado à carreira e ao histórico da competição.',
          subjectName: decisiveGoal.playerName,
          targetScreen: 'matchday',
        },
      });
      enrichedState = enqueuePresentationEvent(enrichedState, event) as GameState;
    }
  }

  if (boardEval.ultimatumRemaining !== null && !boardEval.fired && nextBoardConf <= 38) {
    enrichedState = enqueuePresentationEvent(
      enrichedState,
      buildBoardMeetingPresentationEvent({
        careerId: state.saveId,
        season: state.seasonYear,
        day: state.currentDay,
        clubId: userClub.id,
        clubName: userClub.name,
        clubShortName: userClub.shortName,
        clubColors: userClub.colors,
        boardConfidence: nextBoardConf,
        ultimatumRemaining: boardEval.ultimatumRemaining,
      })
    ) as GameState;
  }

  if (seasonDone) {
    enrichedState.seasonAwards = computeSeasonAwardsSummary(enrichedState);
    const fullAwardsReport = computeSeasonAwardsReport(enrichedState);
    const prevAwards = (state.awardsHistory ?? []).filter((a) => a.seasonYear !== state.seasonYear);
    enrichedState.awardsHistory = [fullAwardsReport, ...prevAwards].slice(0, 15);

    const userStandingsRow = standings.find((s) => s.clubId === userClub.id);
    const userPoints = userStandingsRow?.points ?? 0;
    const clubTier = getLeagueTierFromId(state.leagueId);
    const outcomeType =
      userRank === 1
        ? 'SeasonWon'
        : clubTier >= 2 && userRank <= 4
          ? 'PromotionConfirmed'
          : clubTier <= 3 && userRank >= Math.max(17, standings.length - 3)
            ? 'RelegationConfirmed'
            : null;

    if (outcomeType) {
      enrichedState = enqueuePresentationEvent(
        enrichedState,
        buildSeasonOutcomePresentationEvent({
          type: outcomeType,
          careerId: state.saveId,
          season: state.seasonYear,
          day: state.currentDay,
          clubId: userClub.id,
          clubName: userClub.name,
          clubShortName: userClub.shortName,
          clubColors: userClub.colors,
          leagueName: state.leagueName,
          finalRank: userRank,
          points: userPoints,
        })
      ) as GameState;
    }
  }

  // Prancheta Pro + Club Life post-match progression: partnerships, promises, injection risks
  const userResForHooks = resultsByFixtureId.get(nextUserFix.id);
  if (userResForHooks) {
    const startedIds = isUserHome ? userResForHooks.homeStarterIds : userResForHooks.awayStarterIds;
    const subInIds = isUserHome ? userResForHooks.homeSubInIds : userResForHooks.awaySubInIds;
    const playedIds = Array.from(new Set([...startedIds, ...subInIds]));
    enrichedState = {
      ...enrichedState,
      clubs: enrichedState.clubs.map((c) =>
        c.id === enrichedState.userClubId
          ? { ...c, playerPartnerships: recordMatchPartnershipsForClub(c, startedIds) }
          : c
      ),
      opponentInstruction:
        enrichedState.opponentInstruction?.targetFixtureId === nextUserFix.id
          ? null
          : enrichedState.opponentInstruction ?? null,
    };
    enrichedState = recordMatchPromisesProgress(enrichedState, startedIds, playedIds);
    enrichedState = resolvePostMatchInjectionRisks(enrichedState, nextUserFix.id, playedIds);
  }

  return repairUnavailableUserStarters(enrichedState);
}

export function simulateCurrentRound(
  state: GameState,
  rng?: () => number
): GameState {
  if (getMinimumSquadAdvanceError(state)) return state;
  const nextUserFix = getNextUserFixture(state);
  if (!nextUserFix) return state;

  const targetDay = Math.max(state.currentDay, nextUserFix.day);
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const resolvedSeed = hashDeterministic(
    `${state.saveId}:${state.seasonYear}:${state.currentDay}:${state.currentRound}`
  );
  const fallbackRng = createSeededRng(resolvedSeed);
  const deterministicRng = rng ?? (() => fallbackRng.next());
  const seeded = wrapRng(deterministicRng);
  const resultsByFixtureId = new Map<string, ReturnType<typeof mapSimResultToLegacy>>();
  const roundFixtures = state.fixtures.filter((f) => !f.played && f.day <= targetDay);
  const sectorAdjustmentsByFixture = buildRoundSectorAdjustments(
    roundFixtures,
    state.clubs,
    state.userClubId,
    state.opponentInstruction
  );

  for (const fix of roundFixtures) {
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;
    const raw = rng
      ? simulateMatch(
          fix,
          home,
          away,
          deterministicRng,
          state.userClubId,
          sectorAdjustmentsByFixture[fix.id]
        )
      : simulateMatch(
          fix,
          home,
          away,
          undefined,
          state.userClubId,
          sectorAdjustmentsByFixture[fix.id],
          deriveFixtureMatchSeed(resolvedSeed, fix.id)
        );
    const resolved = resolveKnockoutDrawOnResult(
      raw,
      home,
      away,
      state.competitions,
      seeded
    );
    resultsByFixtureId.set(fix.id, resolved);
  }

  return applySimulatedRoundResults(
    { ...state, currentDay: targetDay },
    targetDay,
    nextUserFix,
    resultsByFixtureId,
    deterministicRng
  );
}

/**
 * Asynchronous round simulation executed in the Web Worker host with clean main-thread fallback.
 */
export function buildRoundSectorAdjustments(
  fixtures: MatchFixture[],
  clubs: Club[],
  userClubId: string,
  opponentInstruction: GameState['opponentInstruction']
): Record<string, MatchSectorAdjustments> {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const map: Record<string, MatchSectorAdjustments> = {};
  for (const fix of fixtures) {
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;
    const homePartner = computeClubPitchPartnerships(home);
    const awayPartner = computeClubPitchPartnerships(away);
    const userIsHome = home.id === userClubId;
    const userInMatch = userIsHome || away.id === userClubId;
    const oppInst = userInMatch
      ? computeOpponentInstructionEffect(opponentInstruction, userIsHome ? away : home)
      : { userDefenseBonus: 0, opponentAttackPenalty: 0 };

    map[fix.id] = {
      home: {
        attackBonus: homePartner.attackBonus - (userInMatch && !userIsHome ? oppInst.opponentAttackPenalty : 0),
        midfieldBonus: homePartner.midfieldBonus,
        defenseBonus: homePartner.defenseBonus + (userInMatch && userIsHome ? oppInst.userDefenseBonus : 0),
        cohesionBonus: homePartner.cohesionBonus,
      },
      away: {
        attackBonus: awayPartner.attackBonus - (userInMatch && userIsHome ? oppInst.opponentAttackPenalty : 0),
        midfieldBonus: awayPartner.midfieldBonus,
        defenseBonus: awayPartner.defenseBonus + (userInMatch && !userIsHome ? oppInst.userDefenseBonus : 0),
        cohesionBonus: awayPartner.cohesionBonus,
      },
    };
  }
  return map;
}

export async function simulateCurrentRoundAsync(
  state: GameState,
  seed?: number
): Promise<GameState> {
  const resolvedSeed =
    seed ??
    hashDeterministic(`${state.saveId}:${state.seasonYear}:${state.currentDay}:${state.currentRound}`);
  const nextUserFix = getNextUserFixture(state);
  if (!nextUserFix) return state;

  const targetDay = Math.max(state.currentDay, nextUserFix.day);
  const dayFixtures = state.fixtures.filter((f) => f.day <= targetDay && !f.played);
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const seeded = createSeededRng(resolvedSeed);
  const sectorAdjustmentsByFixtureId = buildRoundSectorAdjustments(
    dayFixtures,
    state.clubs,
    state.userClubId,
    state.opponentInstruction
  );

  const workerResults: SimMatchResult[] = await simulateRoundAsync({
    fixtures: dayFixtures as unknown as SimMatchFixture[],
    clubs: state.clubs as unknown as SimClub[],
    seed: resolvedSeed,
    userClubId: state.userClubId,
    sectorAdjustmentsByFixtureId,
  });

  const resultsByFixtureId = new Map<string, ReturnType<typeof mapSimResultToLegacy>>();
  for (const simRes of workerResults) {
    const legacy = mapSimResultToLegacy(simRes);
    const home = clubMap.get(legacy.fixture.homeClubId);
    const away = clubMap.get(legacy.fixture.awayClubId);
    if (home && away) {
      resultsByFixtureId.set(
        legacy.fixture.id,
        resolveKnockoutDrawOnResult(legacy, home, away, state.competitions, seeded)
      );
    } else {
      resultsByFixtureId.set(legacy.fixture.id, legacy);
    }
  }

  return applySimulatedRoundResults(
    { ...state, currentDay: targetDay },
    targetDay,
    nextUserFix,
    resultsByFixtureId,
    () => seeded.next()
  );
}

const MINIMUM_SQUAD_SIZE = 18;
const MINIMUM_SQUAD_ADVANCE_MESSAGE =
  'Avanço bloqueado: o elenco precisa ter pelo menos 18 jogadores.';

function getMinimumSquadAdvanceError(state: GameState): string | null {
  const userClub = state.clubs.find((club) => club.id === state.userClubId);
  return userClub && userClub.players.length < MINIMUM_SQUAD_SIZE
    ? MINIMUM_SQUAD_ADVANCE_MESSAGE
    : null;
}

export function advanceDay(
  state: GameState,
  rng?: () => number
): GameState {
  if (getMinimumSquadAdvanceError(state)) return state;
  const defaultRngObj = rng
    ? null
    : createSeededRng(state.currentDay * 977 + state.currentRound * 31);
  const resolvedRng: () => number = rng ?? (() => defaultRngObj!.next());
  const nextDay = state.currentDay + 1;
  const isWeeklyPayday = nextDay % 7 === 0;
  const nextFinances = [...state.finances];
  const nextNews = [...state.news];

  const simOut = advanceWorldDay(
    {
      currentDay: state.currentDay,
      userClubId: state.userClubId,
      trainingFocus: mapToBaseSimFocus(state.trainingFocus),
      clubs: state.clubs as unknown as SimClub[],
      fixtures: state.fixtures as unknown as SimMatchFixture[],
      freeAgents: state.freeAgents as unknown as SimPlayer[],
      hasPendingPress: false,
      hasPendingScene: false,
      hasUnresolvedUrgentConversation: false,
    },
    wrapRng(resolvedRng)
  );

  const microDef = TRAINING_MICROCYCLE_CATALOG.find((m) => m.id === state.trainingFocus);
  const intensityDef = TRAINING_INTENSITY_EFFECTS[state.trainingIntensity ?? 'media'];

  const isMonthlyPayday = nextDay % 30 === 0;
  const clubs = (simOut.value.clubs as unknown as GameState['clubs']).map((c) => {
    if (c.id !== state.userClubId) return c;
    let nextClub = { ...c };

    // Apply Staff + Facility + Microcycle/Intensity bonuses
    const preparador = nextClub.staff?.find((s) => s.role === 'preparador');
    const medLevel = nextClub.facilities?.medicalLevel ?? 2;
    const extraStamina = (preparador && preparador.rating >= 74 ? 2 : 0) + intensityDef.staminaBonus;
    const extraHeal = medLevel >= 3 && nextDay % 2 === 0 ? 1 : 0;
    const cohesionBoost = microDef && nextDay % 4 === 0 ? Math.min(1, microDef.cohesionDelta) : 0;
    if (cohesionBoost > 0) {
      nextClub.cohesion = Math.min(100, (nextClub.cohesion ?? 75) + cohesionBoost);
    }
    if (extraStamina !== 0 || extraHeal > 0) {
      nextClub.players = nextClub.players.map((p) => {
        const nextInj = p.injuredDays > 0 ? Math.max(0, p.injuredDays - extraHeal) : 0;
        return {
          ...p,
          stamina: Math.max(25, Math.min(100, p.stamina + extraStamina)),
          injuredDays: nextInj,
          status: nextInj > 0 ? 'injured' : p.suspensionMatches > 0 ? 'suspended' : p.transferListed ? 'transfer_listed' : 'active',
        };
      });
    }

    if (isWeeklyPayday) {
      const wages = nextClub.players.reduce((s, p) => s + p.weeklyWage, 0);
      const netWeekly = simOut.value.weeklyNetByClubId[nextClub.id] ?? -wages;
      const commercial = netWeekly + wages;
      nextFinances.unshift({
        id: `fin-wage-${nextDay}`,
        day: nextDay,
        label: `Folha salarial semanal (Dia ${nextDay})`,
        amount: -wages,
        category: 'salarios',
      });
      if (commercial > 0) {
        nextFinances.unshift({
          id: `fin-comm-${nextDay}`,
          day: nextDay,
          label: `Sócio-torcedor semanal (${(nextClub.socioCount ?? 0).toLocaleString('pt-BR')} sócios · ingresso R$ ${nextClub.ticketPrice ?? 55})`,
          amount: commercial,
          category: 'patrocinio',
        });
      }
      if (nextClub.budget < 0) {
        nextClub = {
          ...nextClub,
          players: nextClub.players.map((p) => {
            const traits = computePlayerPersonality(p);
            const drop = traits.loyalty < 60 ? -6 : -4;
            return {
              ...p,
              morale: Math.max(15, p.morale + drop),
              personality: {
                ...traits,
                coachRelation: Math.max(10, (traits.coachRelation ?? 68) - 4),
              },
            };
          }),
        };
        if (!nextNews.some((n) => n.id === `news-wage-delay-${nextDay}`)) {
          nextNews.unshift(buildWageDelayNews({ day: nextDay, club: nextClub }));
        }
      }
    }

    return nextClub;
  });

  let clubsAfterMonthly = clubs;
  if (isMonthlyPayday) {
    const previousUser = clubs.find((club) => club.id === state.userClubId);
    const monthly = applyMonthlyFinancesToClubs({
      clubs,
      userClubId: state.userClubId,
      day: nextDay,
      finances: nextFinances,
    });
    clubsAfterMonthly = monthly.clubs;
    nextFinances.splice(0, nextFinances.length, ...monthly.finances);
    const nextUser = clubsAfterMonthly.find((club) => club.id === state.userClubId);
    if (previousUser && nextUser) {
      const monthlyNews = buildMonthlyFinanceNews({
        day: nextDay,
        club: nextUser,
        previousCash: previousUser.budget,
        previousDebt: previousUser.debt ?? 0,
      });
      if (monthlyNews && !nextNews.some((item) => item.id === monthlyNews.id)) {
        nextNews.unshift(monthlyNews);
      }
    }
  }

  // Notify user club of new training injuries or youth development
  for (const inj of simOut.value.injuryEvents) {
    if (inj.clubId === state.userClubId) {
      nextNews.unshift({
        id: `news-inj-${nextDay}-${inj.playerId}`,
        day: nextDay,
        category: 'lesoes',
        title: `DM: ${inj.playerName} sofre ${inj.label}`,
        body: `Departamento médico estima ${inj.days} dias de recuperação.`,
        read: false,
      });
    }
  }

  for (const [index, devMsg] of simOut.value.developmentEvents.entries()) {
    nextNews.unshift(buildDevelopmentNews({ day: nextDay, index, reason: devMsg }));
  }

  const nextConvs = [...(state.conversations ?? [])];
  for (const trig of simOut.value.conversationTriggers) {
    if (!nextConvs.some((c) => c.playerId === trig.playerId && !c.resolved)) {
      nextConvs.unshift({
        id: `conv-morale-${nextDay}-${trig.playerId}`,
        day: nextDay,
        seasonYear: state.seasonYear,
        playerId: trig.playerId,
        playerName: trig.playerName,
        topic: trig.topic,
        message: `Professor, minha insatisfação vem crescendo nas últimas semanas (${trig.reason}). Precisamos definir meu espaço no elenco.`,
        resolved: false,
      });
    }
  }

  let nextClubs = clubsAfterMonthly;
  let nextFixtures = state.fixtures;
  let nextCompetitions = state.competitions ? [...state.competitions] : [];
  let nextFreeAgents = simOut.value.freeAgents as unknown as Player[];
  let finalFinances = nextFinances;
  let finalNews = nextNews;
  let finalTrophies = [...(state.trophies ?? [])];
  let nextClubHistory = state.clubHistory;
  let nextPlayerHistory = state.playerHistory;
  let nextCoachHistory = state.coachHistory;
  let nextHistoricalRecords = state.historicalRecords;
  let nextWorldMemory = state.worldMemory;

  // Record training injuries into persistent playerHistory
  for (const inj of simOut.value.injuryEvents) {
    const club = nextClubs.find((c) => c.id === inj.clubId);
    const p = club?.players.find((pl) => pl.id === inj.playerId);
    if (p) {
      nextPlayerHistory = recordPlayerInjuryHistory(nextPlayerHistory, {
        player: p,
        season: state.seasonYear,
        day: nextDay,
        type: inj.label,
        days: inj.days,
      });
    }
  }

  // Auto-simulate AI-only fixtures due on <= nextDay when nextDay is NOT a user matchday
  const userHasMatchByNextDay = nextFixtures.some(
    (f) =>
      !f.played &&
      f.day <= nextDay &&
      (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId)
  );
  if (!userHasMatchByNextDay) {
    const seededDay = wrapRng(resolvedRng);
    const dueAiFixtures = nextFixtures.filter(
      (f) =>
        !f.played &&
        f.day <= nextDay &&
        f.homeClubId !== state.userClubId &&
        f.awayClubId !== state.userClubId
    );
    if (dueAiFixtures.length > 0) {
      const batch = simulateBatchAiFixtures(
        dueAiFixtures,
        nextClubs,
        nextCompetitions,
        seededDay,
        state.userClubId
      );
      const impacted = applyMatchImpactOnClubs(
        nextClubs,
        nextFixtures,
        batch,
        state.userClubId
      );
      nextClubs = impacted.clubs.map((c) =>
        c.id !== state.userClubId
          ? { ...c, startingIds: selectOpponentLineup(c as unknown as SimClub, seededDay).value.startingIds }
          : c
      );
      nextFixtures = impacted.fixtures;

      if (nextCompetitions.length > 0) {
        const adv = advanceCompetitionStages({
          clubs: nextClubs,
          fixtures: nextFixtures,
          competitions: nextCompetitions,
          userClubId: state.userClubId,
          currentDay: nextDay,
          seasonYear: state.seasonYear,
          finances: finalFinances,
          news: finalNews,
          trophies: finalTrophies,
        });
        nextClubs = adv.clubs;
        nextFixtures = adv.fixtures;
        nextCompetitions = adv.competitions;
        finalFinances = adv.finances;
        finalNews = adv.news;
        finalTrophies = adv.trophies;
      }

      const playedAiIds = new Set(batch.keys());
      const playedAiFixes = nextFixtures.filter((f) => playedAiIds.has(f.id) && f.played);
      const gatedAi = creditHomeGateRevenue({
        clubs: nextClubs,
        fixtures: playedAiFixes,
        userClubId: state.userClubId,
        supporterConfidence: state.supporterConfidence,
        day: nextDay,
        finances: finalFinances,
      });
      nextClubs = gatedAi.clubs;
      finalFinances = gatedAi.finances;
      const histAi = updateHistoryAfterMatches({
        clubs: nextClubs,
        playedFixtures: playedAiFixes,
        competitions: nextCompetitions,
        userClubId: state.userClubId,
        seasonYear: state.seasonYear,
        currentDay: nextDay,
        clubHistory: nextClubHistory,
        playerHistory: nextPlayerHistory,
        coachHistory: nextCoachHistory,
        historicalRecords: nextHistoricalRecords,
        worldMemory: nextWorldMemory,
        coachName: state.coach.name,
      });
      nextClubHistory = histAi.clubHistory;
      nextPlayerHistory = histAi.playerHistory;
      nextCoachHistory = histAi.coachHistory;
      nextHistoricalRecords = histAi.historicalRecords;
      nextWorldMemory = histAi.worldMemory;
    }
  }

  // Living AI world pulse (AI market moves + AI manager changes)
  const pulse = runLivingWorldPulse({
    clubs: nextClubs,
    freeAgents: nextFreeAgents,
    fixtures: nextFixtures,
    competitions: nextCompetitions,
    userClubId: state.userClubId,
    currentDay: nextDay,
    seasonYear: state.seasonYear,
    news: finalNews,
    playerHistory: nextPlayerHistory,
    finances: finalFinances,
    loans: state.loans,
    aiTransferLedger: state.aiTransferLedger,
    worldMemory: nextWorldMemory,
    rng: wrapRng(resolvedRng),
  });
  nextClubs = pulse.clubs;
  nextFreeAgents = pulse.freeAgents;
  finalNews = pulse.news;
  nextPlayerHistory = pulse.playerHistory;
  finalFinances = pulse.finances;
  nextWorldMemory = pulse.worldMemory;
  const nextAiTransferLedger = pulse.aiTransferLedger;

  // Loan terms are expressed in weeks; settle only on weekly boundaries.
  // This runs after the living-world pulse so a represented destination is
  // cleaned before the player is restored to the origin club.
  const loanCycle = processLoanCycle(
    { clubs: nextClubs, loans: pulse.loans },
    isWeeklyPayday,
  );
  nextClubs = loanCycle.clubs;
  if (loanCycle.expired.length > 0) {
    for (const expired of loanCycle.expired) {
      finalNews.unshift({
        id: `news-loan-expired-${nextDay}-${expired.loan.playerId}`,
        day: nextDay,
        category: 'transferencias',
        title: `Empréstimo encerrado: ${expired.playerName}`,
        body: `${expired.playerName} retornou ao clube de origem após o fim do vínculo de empréstimo.`,
        read: false,
      });
    }
  }

  const userClubAfterDay = nextClubs.find((c) => c.id === state.userClubId) ?? nextClubs[0];
  const userInjuryToday = simOut.value.injuryEvents.find((e) => e.clubId === state.userClubId);
  const dailySocialPosts = buildDailySocialPosts({
    state: {
      ...state,
      currentDay: nextDay,
      clubs: nextClubs,
      fixtures: nextFixtures,
    },
    injuryName: userInjuryToday?.playerName,
    injuryLabel: userInjuryToday?.label,
  });

  // Prune expired loan offers & refresh offers periodically for loan-listed players
  let nextLoanOffers = (state.loanOffers ?? []).filter((o) => o.expiresDay >= nextDay);
  if (nextDay % 5 === 0) {
    const listedPlayers = userClubAfterDay.players.filter((p) => p.loanListed && !p.loanedOut);
    for (const lp of listedPlayers) {
      const activeForPlayer = nextLoanOffers.filter((o) => o.playerId === lp.id);
      if (activeForPlayer.length < 2) {
        const generated = generateRealisticLoanOffersForPlayer(
          { ...state, currentDay: nextDay, clubs: nextClubs },
          lp,
          userClubAfterDay
        );
        const existingClubNames = new Set(activeForPlayer.map((o) => o.fromClubName));
        const fresh = generated.find((g) => !existingClubNames.has(g.fromClubName));
        if (fresh) {
          nextLoanOffers = [fresh, ...nextLoanOffers];
        }
      }
    }
  }

  let advancedState: GameState = {
    ...state,
    currentDay: nextDay,
    clubs: nextClubs,
    fixtures: nextFixtures,
    competitions: nextCompetitions,
    freeAgents: nextFreeAgents,
    loans: loanCycle.loans,
    loanOffers: nextLoanOffers,
    finances: finalFinances.slice(0, 60),
    news: finalNews.slice(0, 40),
    socialFeed: prependSocialPosts(state.socialFeed, dailySocialPosts),
    trophies: finalTrophies,
    clubHistory: nextClubHistory,
    playerHistory: nextPlayerHistory,
    coachHistory: nextCoachHistory,
    historicalRecords: nextHistoricalRecords,
    worldMemory: nextWorldMemory,
    aiTransferLedger: nextAiTransferLedger,
    conversations: nextConvs.slice(0, 12),
    lastAiReasons: simOut.value.reasons.slice(0, 6),
    updatedAt: new Date().toISOString(),
  };

  // Process any FIFA International Window fixtures scheduled for <= nextDay
  const intSim = simulateInternationalWindow(advancedState, nextDay);
  if (intSim.playedCount > 0) {
    advancedState = intSim.state;
    advancedState.worldRankings = computeWorldRankings(advancedState, state.worldRankings);
  }

  // Evaluate merit-based national team invitations
  advancedState = evaluateNationalTeamInvites(advancedState);

  // Advance active regional youth scouting missions (idempotent per day)
  advancedState = advanceYouthScoutingDay(advancedState);

  // Advance stadium construction and deliver the upgrade when the deadline arrives
  advancedState = advanceStadiumWorkDay(advancedState);

  // Process daily CT position retraining, veteran mentoring pairs, and tracked player promises
  advancedState = processDailyClubLife(advancedState);

  // Settle due transfer installments & reached appearance bonuses (idempotent)
  const marketSettled = settlePendingMarketCommitments({
    clubs: advancedState.clubs,
    finances: advancedState.finances,
    news: advancedState.news,
    pendingInstallments: advancedState.pendingInstallments,
    appearanceBonuses: advancedState.appearanceBonuses,
    currentDay: advancedState.currentDay,
    seasonYear: advancedState.seasonYear,
    userClubId: advancedState.userClubId,
  });
  advancedState = {
    ...advancedState,
    clubs: marketSettled.clubs,
    finances: marketSettled.finances,
    news: marketSettled.news,
    pendingInstallments: marketSettled.pendingInstallments,
    appearanceBonuses: marketSettled.appearanceBonuses,
  };

  // Mercado Vivo: expira propostas vencidas e gera novas ofertas reais durante janela aberta
  advancedState =
    advancedState.currentDay % 3 === 0
      ? generateIncomingTransferOffers(advancedState)
      : expireStaleIncomingOffers(advancedState);

  // Monthly stadium naming rights revenue + automatic expiration & name restoration
  const hasExpiredNamingRights = advancedState.clubs.some(
    (c) => Boolean(c.stadiumNamingRights) && advancedState.currentDay > c.stadiumNamingRights!.endDay
  );
  if (isMonthlyPayday || hasExpiredNamingRights) {
    advancedState = processStadiumNamingRightsMonthly(advancedState).state;
  }

  // Monthly board review on league target (4+ rounds) & severe cash deficit
  if (isMonthlyPayday) {
    const monthlyBoard = evaluateMonthlyBoardPressure(advancedState);
    if (monthlyBoard.delta !== 0) {
      advancedState = {
        ...advancedState,
        boardConfidence: monthlyBoard.nextBoardConfidence,
        boardAlertActive: monthlyBoard.alertActive || advancedState.boardAlertActive,
        lastAiReasons: [...monthlyBoard.reasons, ...(advancedState.lastAiReasons ?? [])].slice(0, 8),
        news: [
          {
            id: `news-board-monthly-${advancedState.seasonYear}-d${advancedState.currentDay}`,
            day: advancedState.currentDay,
            category: 'diretoria' as const,
            title: `Diretoria cobra resultados e equilíbrio no balanço mensal (${monthlyBoard.delta})`,
            body: monthlyBoard.reasons.join(' '),
            read: false,
          },
          ...advancedState.news,
        ].slice(0, 40),
      };
    }
  }

  // Mid-season budget bargain evaluation on monthly cycle when none is pending
  if (isMonthlyPayday && !advancedState.pendingBudgetBargain) {
    const bargainEval = evaluateMidSeasonBudgetBargain(advancedState);
    if (bargainEval.eligible && bargainEval.proposal) {
      advancedState = {
        ...advancedState,
        pendingBudgetBargain: bargainEval.proposal,
      };
    }
  }

  advancedState = {
    ...advancedState,
    objectives: evaluateBoardObjectives(advancedState),
  };

  // Refresh mid-season managerial job market & playable sacking rescue when confidence collapses
  const criticalBoardCrisis = advancedState.boardConfidence <= 14;
  const sackedNowOrActive = criticalBoardCrisis || hasActiveSackedAlert(advancedState);
  if (
    sackedNowOrActive ||
    advancedState.currentDay % 10 === 0 ||
    !(advancedState.managerJobOpenings && advancedState.managerJobOpenings.length > 0)
  ) {
    const refreshedOpenings = refreshMidSeasonJobMarket(advancedState, {
      forceEmergency: sackedNowOrActive,
    });
    const currentUserClub = advancedState.clubs.find((c) => c.id === advancedState.userClubId);
    const nextSackedAlert =
      criticalBoardCrisis && !advancedState.sackedAlert && currentUserClub
        ? {
            clubName: currentUserClub.name,
            reason:
              'A diretoria comunicou rompimento de confiança. Acesse Clube > Diretoria e Carreira para aceitar uma proposta e continuar a carreira.',
            day: advancedState.currentDay,
          }
        : advancedState.sackedAlert ?? null;
    const sackedGuidance =
      'Acesse Clube > Diretoria e Carreira para aceitar uma proposta e continuar a carreira.';
    advancedState = {
      ...advancedState,
      managerJobOpenings: refreshedOpenings,
      sackedAlert: nextSackedAlert,
      lastAiReasons: nextSackedAlert
        ? [sackedGuidance, ...(advancedState.lastAiReasons ?? []).filter((r) => r !== sackedGuidance)].slice(0, 6)
        : advancedState.lastAiReasons,
    };
  }

  // Enqueue DerbyStarted presentation event when arriving on a rivalry matchday
  if (isMatchDay(advancedState)) {
    const nextFix = getNextUserFixture(advancedState);
    if (nextFix) {
      const userClubToday = getUserClub(advancedState);
      const oppId = nextFix.homeClubId === userClubToday.id ? nextFix.awayClubId : nextFix.homeClubId;
      const oppClubToday = advancedState.clubs.find((c) => c.id === oppId);
      const isRivalryDay =
        oppClubToday &&
        (userClubToday.state === oppClubToday.state ||
          (userClubToday.reputation >= 80 && oppClubToday.reputation >= 80));
      if (oppClubToday && isRivalryDay) {
        const compName =
          advancedState.competitions?.find((c) => c.id === nextFix.competitionId)?.name ??
          advancedState.leagueName;
        advancedState = enqueuePresentationEvent(
          advancedState,
          buildDerbyPresentationEvent({
            careerId: advancedState.saveId,
            season: advancedState.seasonYear,
            day: advancedState.currentDay,
            clubId: userClubToday.id,
            opponentClubId: oppClubToday.id,
            clubName: userClubToday.name,
            clubShortName: userClubToday.shortName,
            clubColors: userClubToday.colors,
            opponentName: oppClubToday.name,
            opponentShortName: oppClubToday.shortName,
            opponentColors: oppClubToday.colors,
            competitionName: compName,
            stageLabel: nextFix.stageLabel ?? `Rodada ${nextFix.round}`,
          })
        ) as GameState;
      }
    }
  }

  return repairUnavailableUserStarters(advancedState);
}

export type SmartAdvanceStopTrigger =
  | 'jogo'
  | 'coletiva'
  | 'conversa_urgente'
  | 'lesao_relevante'
  | 'proposta'
  | 'contrato_expirando'
  | 'decisao_diretoria'
  | 'evento_carreira';

export interface SmartAdvanceResult {
  state: GameState;
  stopReason: string | null;
  trigger: SmartAdvanceStopTrigger | null;
  daysAdvanced: number;
}

export interface SmartAdvanceOptions {
  maxDays?: number;
  stopOnTriggers?: SmartAdvanceStopTrigger[];
}

function collectInitialSignalSets(state: GameState) {
  const userClub = getUserClub(state);
  const starterSet = new Set(userClub.startingIds);
  const relevantInjuredIds = new Set(
    userClub.players
      .filter((p) => (starterSet.has(p.id) || p.overall >= 72) && p.injuredDays >= 7)
      .map((p) => p.id)
  );
  const offerIds = new Set([
    ...(state.loanOffers ?? []).map((o) => `loan:${o.id}`),
    ...(state.managerJobOpenings ?? []).map((o) => `job:${o.id}`),
    ...(state.nationalTeamInvites ?? []).map((o) => `nat:${o.id}`),
  ]);
  const expiringIds = new Set(
    userClub.players
      .filter((p) => (starterSet.has(p.id) || p.overall >= 72) && p.contractYears <= 1)
      .map((p) => p.id)
  );
  return { relevantInjuredIds, offerIds, expiringIds };
}

/** Alerta de demissão só vale enquanto a diretoria ainda está em crise. */
function hasActiveSackedAlert(state: GameState): boolean {
  if (!state.sackedAlert) return false;
  return state.boardConfidence <= 25 || Boolean(state.boardAlertActive);
}

function dropStaleSackedAlert(state: GameState): GameState {
  if (!state.sackedAlert || hasActiveSackedAlert(state)) return state;
  return { ...state, sackedAlert: null };
}

function detectSmartAdvanceTrigger(
  curr: GameState,
  daysAdvanced: number,
  baseline: ReturnType<typeof collectInitialSignalSets>,
  allowedTriggers: Set<SmartAdvanceStopTrigger> | null,
  includePeriodicContracts: boolean
): { trigger: SmartAdvanceStopTrigger; reason: string | null } | null {
  const isAllowed = (t: SmartAdvanceStopTrigger) => !allowedTriggers || allowedTriggers.has(t);

  if (isAllowed('jogo') && (isMatchDay(curr) || !getNextUserFixture(curr))) {
    return { trigger: 'jogo', reason: null };
  }

  const userClub = getUserClub(curr);
  const starterSet = new Set(userClub.startingIds);

  if (
    isAllowed('decisao_diretoria') &&
    (curr.boardAlertActive ||
      (curr.ultimatumRemaining !== null &&
        curr.ultimatumRemaining !== undefined &&
        curr.ultimatumRemaining <= 2) ||
      hasActiveSackedAlert(curr))
  ) {
    const reason = hasActiveSackedAlert(curr)
      ? 'Ciclo encerrado no clube atual. Acesse Mercado > Técnicos para aceitar uma proposta e continuar a carreira.'
      : 'Avanço pausado: decisão urgente da diretoria exige atenção.';
    return {
      trigger: 'decisao_diretoria',
      reason,
    };
  }

  if (isAllowed('evento_carreira') && curr.pendingScene) {
    return {
      trigger: 'evento_carreira',
      reason: 'Avanço pausado: decisão de carreira pendente no Painel.',
    };
  }

  if (isAllowed('coletiva') && curr.pendingPress) {
    return {
      trigger: 'coletiva',
      reason: 'Avanço pausado: coletiva de imprensa pendente.',
    };
  }

  if (isAllowed('conversa_urgente') && (curr.conversations ?? []).some((c) => !c.resolved)) {
    return {
      trigger: 'conversa_urgente',
      reason: 'Avanço pausado: atleta aguarda conversa no elenco.',
    };
  }

  if (daysAdvanced > 0 && isAllowed('lesao_relevante')) {
    const newInjury = userClub.players.find(
      (p) =>
        (starterSet.has(p.id) || p.overall >= 72) &&
        p.injuredDays >= 7 &&
        !baseline.relevantInjuredIds.has(p.id)
    );
    if (newInjury) {
      return {
        trigger: 'lesao_relevante',
        reason: `Avanço pausado: lesão relevante em ${newInjury.shortName} (${newInjury.injuredDays}d fora).`,
      };
    }
  }

  if (daysAdvanced > 0 && isAllowed('proposta')) {
    const hasNewOffer =
      (curr.loanOffers ?? []).some((o) => !baseline.offerIds.has(`loan:${o.id}`)) ||
      (curr.managerJobOpenings ?? []).some((o) => !baseline.offerIds.has(`job:${o.id}`)) ||
      (curr.nationalTeamInvites ?? []).some((o) => !baseline.offerIds.has(`nat:${o.id}`)) ||
      Boolean(curr.transferSession && curr.transferSession.status === 'open');
    if (hasNewOffer) {
      return {
        trigger: 'proposta',
        reason: 'Avanço pausado: nova proposta ou convite recebido.',
      };
    }
  }

  if (daysAdvanced > 0 && isAllowed('contrato_expirando')) {
    const expiringPlayers = userClub.players.filter(
      (p) => (starterSet.has(p.id) || p.overall >= 72) && p.contractYears <= 1
    );
    const newlyExpiring = expiringPlayers.find((p) => !baseline.expiringIds.has(p.id));
    const periodicAlert = includePeriodicContracts && curr.currentDay % 7 === 0 && expiringPlayers.length > 0;
    if (newlyExpiring || periodicAlert) {
      const target = newlyExpiring ?? expiringPlayers[0];
      return {
        trigger: 'contrato_expirando',
        reason: `Avanço pausado: contrato de ${target.shortName} (${target.overall} OVR) está vencendo.`,
      };
    }
  }

  return null;
}

/**
 * Avança o calendário dia a dia de forma determinística até o próximo evento relevante
 * (jogo, coletiva, conversa urgente, lesão relevante, proposta, contrato expirando,
 * decisão da diretoria ou evento de carreira).
 */
export function advanceToNextEventSmart(
  state: GameState,
  options?: SmartAdvanceOptions
): SmartAdvanceResult {
  const squadError = getMinimumSquadAdvanceError(state);
  if (squadError) return { state, stopReason: squadError, trigger: null, daysAdvanced: 0 };
  const maxDays = options?.maxDays ?? 30;
  const allowedSet = options?.stopOnTriggers ? new Set(options.stopOnTriggers) : null;
  const readyState = dropStaleSackedAlert(state);
  const baseline = collectInitialSignalSets(readyState);

  let curr = readyState;
  for (let i = 0; i < maxDays; i++) {
    const hit = detectSmartAdvanceTrigger(curr, i, baseline, allowedSet, true);
    if (hit) {
      const nextState =
        hasActiveSackedAlert(curr) && !(curr.managerJobOpenings && curr.managerJobOpenings.length > 0)
          ? {
              ...curr,
              managerJobOpenings: refreshMidSeasonJobMarket(curr, { forceEmergency: true }),
            }
          : curr;
      return {
        state: nextState,
        stopReason: hit.reason,
        trigger: hit.trigger,
        daysAdvanced: i,
      };
    }
    curr = advanceDay(curr);
  }

  const finalHit = detectSmartAdvanceTrigger(curr, maxDays, baseline, allowedSet, true);
  return {
    state: curr,
    stopReason: finalHit?.reason ?? null,
    trigger: finalHit?.trigger ?? null,
    daysAdvanced: curr.currentDay - state.currentDay,
  };
}

/**
 * Advances days up to the next matchday, pausing early if any urgent career decision or event arises.
 */
export function advanceToMatchdaySmart(state: GameState): SmartAdvanceResult {
  const squadError = getMinimumSquadAdvanceError(state);
  if (squadError) return { state, stopReason: squadError, trigger: null, daysAdvanced: 0 };
  const readyState = dropStaleSackedAlert(state);
  const baseline = collectInitialSignalSets(readyState);
  const matchdayTriggers = new Set<SmartAdvanceStopTrigger>([
    'jogo',
    'evento_carreira',
    'decisao_diretoria',
    'coletiva',
    'conversa_urgente',
    'lesao_relevante',
  ]);

  let curr = readyState;
  for (let i = 0; i < 30; i++) {
    const hit = detectSmartAdvanceTrigger(curr, i, baseline, matchdayTriggers, false);
    if (hit) {
      const nextState =
        hasActiveSackedAlert(curr) && !(curr.managerJobOpenings && curr.managerJobOpenings.length > 0)
          ? {
              ...curr,
              managerJobOpenings: refreshMidSeasonJobMarket(curr, { forceEmergency: true }),
            }
          : curr;
      return {
        state: nextState,
        stopReason: hit.reason,
        trigger: hit.trigger,
        daysAdvanced: i,
      };
    }
    curr = advanceDay(curr);
  }

  return {
    state: curr,
    stopReason: null,
    trigger: null,
    daysAdvanced: curr.currentDay - state.currentDay,
  };
}

const SOUTH_AMERICAN_COUNTRIES = new Set([
  'brasil',
  'argentina',
  'uruguai',
  'chile',
  'colombia',
  'paraguai',
  'equador',
  'peru',
  'bolivia',
  'venezuela',
]);

const EUROPEAN_COUNTRIES = new Set([
  'espanha',
  'inglaterra',
  'italia',
  'alemanha',
  'franca',
  'portugal',
  'holanda',
  'belgica',
  'noruega',
  'suecia',
  'dinamarca',
  'polonia',
  'croacia',
  'suica',
  'austria',
  'escocia',
  'irlanda',
  'grecia',
  'turquia',
]);

function normalizeCountryKey(value?: string): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface ClubSigningPrestigeEvaluation {
  allowed: boolean;
  prestigeScore: number;
  requiredPrestige: number;
  wageMultiplier: number;
  reasons: string[];
}

/**
 * Avalia o Prestígio Global (0–100) do clube do usuário para contratar um atleta,
 * combinando reputação base, divisão, títulos na carreira (Nacional, Copa, Continental, Mundial),
 * estrutura (Estádio + CT), receita comercial/sócios e posição atual na liga.
 *
 * Aplica regra realista de mercado Brasil/América do Sul vs Elite Europeia:
 * atletas de elite europeia/mundial (OVR >= 84, idade <= 31) exigem prestígio global
 * elevado (conquistado via títulos continentais/Mundial, estrutura top e forte receita comercial),
 * enquanto veteranos (idade >= 33) e atletas sul-americanos têm exigência reduzida.
 */
export function evaluateClubPrestigeForSigning(
  state: GameState,
  targetPlayer: Player,
  sellerClub?: Club | null
): ClubSigningPrestigeEvaluation {
  const userClub = getUserClub(state);

  // 1. Reputação base do clube
  const repComponent = Math.round(userClub.reputation * 0.62);

  // 2. Divisão / Tier (Série A / B / C / D)
  const clubLeague = state.competitions?.find((c) => c.id === userClub.leagueId);
  const leagueIdLower = (userClub.leagueId ?? '').toLowerCase();
  const tier =
    clubLeague?.tier ??
    (leagueIdLower.includes('serie-d')
      ? 4
      : leagueIdLower.includes('serie-c')
        ? 3
        : leagueIdLower.includes('serie-b')
          ? 2
          : 1);
  const tierDelta = tier === 1 ? 4 : tier === 2 ? -12 : tier === 3 ? -22 : -30;

  // 3. Títulos conquistados na carreira (Nacional, Copa, Continental/Libertadores, Mundial de Clubes)
  const careerTrophies = (state.trophies ?? []).filter(
    (t) =>
      normalizeCountryKey(t.clubName) === normalizeCountryKey(userClub.name) ||
      normalizeCountryKey(t.clubName) === normalizeCountryKey(userClub.shortName)
  );
  const historicalWins = (state.historicalRecords ?? []).filter(
    (r) =>
      r.winnerClubId === userClub.id &&
      r.season >= state.seasonYear - 25 &&
      !careerTrophies.some(
        (t) =>
          t.year === r.season &&
          normalizeCountryKey(t.competition) === normalizeCountryKey(r.competitionName)
      )
  );

  let worldTitles = 0;
  let continentalTitles = 0;
  let nationalLeagueTitles = 0;
  let cupTitles = 0;

  const classifyTitle = (labelRaw: string) => {
    const label = normalizeCountryKey(labelRaw);
    if (label.includes('mundial') || label.includes('world cup') || label.includes('intercontinental')) {
      worldTitles += 1;
    } else if (
      label.includes('libertadores') ||
      label.includes('champions') ||
      label.includes('continental') ||
      label.includes('sul-americana') ||
      label.includes('sulamericana')
    ) {
      continentalTitles += 1;
    } else if (label.includes('copa')) {
      cupTitles += 1;
    } else {
      nationalLeagueTitles += 1;
    }
  };

  for (const t of careerTrophies) classifyTitle(`${t.title} ${t.competition}`);
  for (const h of historicalWins) classifyTitle(h.competitionName);

  const recordedHistoryTitles = state.clubHistory?.[userClub.id]?.titles ?? 0;
  const classifiedCount = worldTitles + continentalTitles + nationalLeagueTitles + cupTitles;
  const extraHistoryTitles = Math.max(0, recordedHistoryTitles - classifiedCount);

  const titleBonus = Math.min(
    26,
    Math.min(24, worldTitles * 12) +
      Math.min(16, continentalTitles * 7) +
      Math.min(12, nationalLeagueTitles * 4) +
      Math.min(9, cupTitles * 3) +
      Math.min(9, extraHistoryTitles * 3)
  );

  // 4. Estrutura (Estádio + CT)
  const stadiumLevel = userClub.facilities?.stadiumLevel ?? 2;
  const ctLevel = userClub.facilities?.ctLevel ?? 2;
  const facilitiesScore = Math.round(((stadiumLevel + ctLevel) / 10) * 12);

  // 5. Receita comercial / vendas de camisas / sócios
  const sponsorMonthly = userClub.sponsor?.monthlyIncome ?? 0;
  const socioCount = userClub.socioCount ?? 0;
  const recentCommercial = state.finances
    .filter(
      (f) =>
        f.amount > 0 &&
        (f.category === 'patrocinio' ||
          f.category === 'bilheteria' ||
          /camisa|comercial|merchandising|patroc/i.test(f.label))
    )
    .slice(0, 12)
    .reduce((sum, f) => sum + f.amount, 0);
  const commercialRaw =
    Math.min(4, sponsorMonthly / 900_000) +
    Math.min(4, socioCount / 30_000 + userClub.fanBase / 50) +
    Math.min(2, recentCommercial / 4_000_000);
  const commercialScore = Math.round(Math.max(0, Math.min(10, commercialRaw)));

  // 6. Posição atual na tabela
  const standings = computeStandings(state.clubs, state.fixtures, userClub.leagueId, state.competitions);
  const userRowIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const userRow = userRowIdx >= 0 ? standings[userRowIdx] : null;
  let positionDelta = 0;
  if (userRow && userRow.played > 0) {
    const rank = userRowIdx + 1;
    if (rank === 1) positionDelta = 4;
    else if (rank <= 4) positionDelta = 2;
    else if (standings.length >= 8 && rank >= standings.length - 3) positionDelta = -4;
  }

  const prestigeScore = Math.max(
    0,
    Math.min(100, repComponent + tierDelta + titleBonus + facilitiesScore + commercialScore + positionDelta)
  );

  // Avalia contexto geográfico e nível do atleta-alvo
  const userCountryKey = normalizeCountryKey(userClub.country);
  const isUserSouthAmerican =
    userClub.continent === 'América do Sul' ||
    (userClub.continent !== 'Europa' && SOUTH_AMERICAN_COUNTRIES.has(userCountryKey));

  const sellerCountryKey = normalizeCountryKey(sellerClub?.country);
  const isSellerEuropean =
    sellerClub?.continent === 'Europa' || EUROPEAN_COUNTRIES.has(sellerCountryKey);
  const isFreeAgent = !sellerClub;

  const playerNatKey = normalizeCountryKey(targetPlayer.nationality);
  const isSouthAmericanPlayer = SOUTH_AMERICAN_COUNTRIES.has(playerNatKey);

  // Regra de mercado: Brasil/América do Sul tentando contratar estrela de elite europeia/mundial
  const isEliteTarget =
    (isSellerEuropean && targetPlayer.overall >= 84) ||
    (isFreeAgent && targetPlayer.overall >= 85) ||
    (!isSouthAmericanPlayer && targetPlayer.overall >= 85);

  if (!isUserSouthAmerican || !isEliteTarget) {
    const baselineRequired = Math.max(20, Math.min(78, targetPlayer.overall - 12));
    return {
      allowed: true,
      prestigeScore,
      requiredPrestige: baselineRequired,
      wageMultiplier: 1.0,
      reasons: [
        `Prestígio global (${prestigeScore}/100) compatível com a negociação por ${targetPlayer.name}.`,
      ],
    };
  }

  // Exigência base por faixa de OVR para estrelas de elite europeia/mundial
  let requiredPrestige =
    targetPlayer.overall >= 90 ? 94 : targetPlayer.overall >= 87 ? 88 : 82;

  // Ajuste realista: veteranos (33+) e atletas sul-americanos têm exigência reduzida
  if (targetPlayer.age >= 33) {
    requiredPrestige -= 18;
  } else if (targetPlayer.age === 32) {
    requiredPrestige -= 6;
  }

  if (isSouthAmericanPlayer) {
    requiredPrestige -= 7;
  }

  requiredPrestige = Math.max(55, Math.min(98, requiredPrestige));

  const allowed = prestigeScore >= requiredPrestige;
  const deficit = Math.max(0, requiredPrestige - prestigeScore);
  const wageMultiplier = allowed
    ? Math.round((1.06 + Math.max(0, (targetPlayer.overall - 83) * 0.025)) * 100) / 100
    : Math.round((1.28 + Math.min(0.32, deficit * 0.015)) * 100) / 100;

  if (!allowed) {
    const reasons: string[] = [
      `Prestígio global insuficiente (${prestigeScore}/${requiredPrestige}): atletas de elite europeia exigem títulos continentais/Mundial, estrutura top e forte receita comercial.`,
    ];
    if (continentalTitles === 0 && worldTitles === 0) {
      reasons.push(
        `Falta peso internacional recente: conquiste títulos continentais (Libertadores) ou o Mundial de Clubes para atrair ${targetPlayer.name} (OVR ${targetPlayer.overall}).`
      );
    }
    if (stadiumLevel < 4 || ctLevel < 4) {
      reasons.push(
        `Estrutura abaixo do padrão europeu (Estádio Nv.${stadiumLevel}, CT Nv.${ctLevel}): eleve o Estádio e o CT para ampliar o prestígio do clube.`
      );
    }
    if (commercialScore < 7) {
      reasons.push(
        `Receita comercial e base de sócios ainda limitadas (${commercialScore}/10): fortaleça patrocínios e vendas de camisas.`
      );
    }
    return {
      allowed: false,
      prestigeScore,
      requiredPrestige,
      wageMultiplier,
      reasons,
    };
  }

  return {
    allowed: true,
    prestigeScore,
    requiredPrestige,
    wageMultiplier,
    reasons: [
      `Prestígio global aprovado (${prestigeScore}/${requiredPrestige}): ${userClub.shortName} tem estatura internacional para atrair ${targetPlayer.name}.`,
    ],
  };
}

export function signFreeAgent(state: GameState, playerId: string): { state: GameState; error?: string } {
  const player = state.freeAgents.find((p) => p.id === playerId);
  if (!player) return { state, error: 'Jogador livre não encontrado.' };

  const userClub = getUserClub(state);
  if (userClub.players.length >= 35) {
    return { state, error: 'Elenco atingiu o limite máximo de 35 atletas.' };
  }

  const prestigeEval = evaluateClubPrestigeForSigning(state, player, null);
  if (!prestigeEval.allowed) {
    return {
      state: {
        ...state,
        lastAiReasons: prestigeEval.reasons,
      },
      error: prestigeEval.reasons[0],
    };
  }

  const intlRealism = evaluateInternationalSigningRealism({
    buyerClub: userClub,
    targetPlayer: player,
    sellerClub: null,
    trophies: state.trophies,
  });
  if (!intlRealism.allowed) {
    const reason = intlRealism.reason ?? `${player.name} recusou a proposta do ${userClub.shortName}.`;
    return {
      state: {
        ...state,
        lastAiReasons: [reason],
      },
      error: reason,
    };
  }

  const adjustedWage = Math.round(player.weeklyWage * prestigeEval.wageMultiplier);
  const signingBonus = computeFreeAgentSigningBonus(player, prestigeEval.wageMultiplier);
  if (userClub.budget < signingBonus) {
    return { state, error: 'Orçamento insuficiente para luvas de contratação.' };
  }

  const incomingFree: Player = {
    ...player,
    weeklyWage: adjustedWage,
    morale: 85,
    status: 'active',
  };
  let competitorAffectedNames: string[] = [];
  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    const reaction = applyDirectCompetitorReaction(c.players, incomingFree);
    competitorAffectedNames = reaction.affectedNames;
    return {
      ...c,
      budget: c.budget - signingBonus,
      players: [...reaction.players, incomingFree],
    };
  });

  const freeAgents = state.freeAgents.filter((p) => p.id !== playerId);
  const finances = [
    {
      id: `fin-sign-${state.seasonYear}-d${state.currentDay}-${player.id}-${state.finances.length + 1}`,
      day: state.currentDay,
      label: `Luvas por contratação livre: ${player.name}`,
      amount: -signingBonus,
      category: 'transferencia' as const,
    },
    ...state.finances,
  ].slice(0, 60);

  const signedClub = clubs.find((club) => club.id === state.userClubId) ?? userClub;
  const news: NewsItem[] = prependCareerNews(state.news, [
    buildBuyNews({
      day: state.currentDay,
      season: state.seasonYear,
      buyer: signedClub,
      sellerName: 'mercado de livres',
      player,
      fee: signingBonus,
      extra: 'Contratação sem taxa de transferência; o custo informado é o das luvas.',
    }),
  ]);

  const nextMemory = appendWorldMemory(state.worldMemory, {
    id: `mem-sign-${state.seasonYear}-d${state.currentDay}-${player.id}`,
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'transfer',
    clubId: userClub.id,
    playerId: player.id,
    summary: `${userClub.shortName} contratou ${player.name} (${player.position}) sem custos.`,
  });
  const nextReasons =
    competitorAffectedNames.length > 0
      ? [`Concorrência no setor afetou moral de: ${competitorAffectedNames.join(', ')}.`]
      : state.lastAiReasons;

  return {
    state: enqueueTransferPresentation({
      ...state,
      clubs,
      freeAgents,
      finances,
      news,
      socialFeed: prependSocialPosts(
        state.socialFeed,
        buildSigningSocialPosts({
          day: state.currentDay,
          club: userClub,
          player,
          kind: 'livre',
          fee: signingBonus,
          state: { ...state, clubs, freeAgents },
        })
      ),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: 'Agente Livre',
        toClub: userClub.name,
        fee: signingBonus,
        kind: 'free',
      }),
      worldMemory: nextMemory,
      lastAiReasons: nextReasons,
      updatedAt: new Date().toISOString(),
    }, player, 'livre', signingBonus, Math.max(1, player.contractYears)),
  };
}

export function renewPlayerContract(
  state: GameState,
  playerId: string,
  extraYears: number
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) return { state, error: 'Jogador não pertence ao clube.' };
  if (!Number.isFinite(extraYears) || Math.round(extraYears) < 1) {
    return { state, error: 'Informe ao menos 1 ano adicional de contrato.' };
  }
  const lockedByBosman = (state.pendingPreContracts ?? []).find(
    (pc) => pc.playerId === playerId && !pc.settled && pc.toClubId !== state.userClubId
  );
  if (lockedByBosman) {
    return {
      state,
      error: `${target.shortName} já assinou pré-contrato com outro clube e não pode renovar.`,
    };
  }

  const safeExtra = Math.max(1, Math.round(extraYears));
  const newWage = Math.round(target.weeklyWage * 1.12);
  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              contractYears: Math.min(5, Math.max(1, p.contractYears + safeExtra)),
              weeklyWage: newWage,
              morale: Math.min(99, p.morale + 8),
              moralLowDays: 0,
            }
          : p
      ),
    };
  });

  return {
    state: {
      ...state,
      clubs,
      lastAiReasons: [`Contrato de ${target.name} renovado por +${safeExtra} ano(s).`],
      updatedAt: new Date().toISOString(),
    },
  };
}

/** Diferença aceitável entre o OVR do atleta e a média do elenco comprador. */
const SALE_LEVEL_GAP = { min: -5, max: 10 };

/**
 * Escolhe quem compra o atleta: clube que paga, a no máximo uma divisão de distância e com elenco
 * de nível compatível. Sem clube ideal, a venda segue com o mais próximo que possa pagar e, em
 * último caso, com o mais rico.
 */
export function selectSaleBuyerClub(
  state: GameState,
  player: Player,
  saleAmount: number
): GameState['clubs'][number] | null {
  const sellerTier = getLeagueTierFromId(getUserClub(state).leagueId);
  const candidates = state.clubs
    .filter((club) => club.id !== state.userClubId && club.players.length < MAX_SQUAD_SIZE)
    .map((club) => {
      const avgOverall =
        club.players.reduce((sum, item) => sum + item.overall, 0) / Math.max(1, club.players.length);
      const gap = player.overall - avgOverall;
      const tierDistance = Math.abs(getLeagueTierFromId(club.leagueId) - sellerTier);
      const levelMiss = Math.max(0, SALE_LEVEL_GAP.min - gap, gap - SALE_LEVEL_GAP.max);
      const samePos = club.players.filter((item) => item.position === player.position).length;
      return {
        club,
        misfit: levelMiss * 3 + Math.max(0, tierDistance - 1) * 12,
        score:
          Math.max(0, 3 - samePos) * 8 -
          Math.abs(gap - 2) * 3 -
          tierDistance * 6 +
          Math.min(6, club.budget / 5_000_000),
      };
    });
  if (candidates.length === 0) return null;

  const affordable = candidates.filter((item) => item.club.budget >= saleAmount);
  const ideal = affordable.filter((item) => item.misfit === 0);
  if (ideal.length > 0) {
    const top = ideal
      .sort((a, b) => b.score - a.score || a.club.id.localeCompare(b.club.id))
      .slice(0, 4);
    const rng = createSeededRng(
      hashDeterministic(`${state.saveId}:${state.seasonYear}:${state.currentDay}:${player.id}:sale-buyer`)
    );
    return top[rng.int(0, top.length - 1)].club;
  }
  if (affordable.length > 0) {
    return affordable.sort(
      (a, b) => a.misfit - b.misfit || b.score - a.score || a.club.id.localeCompare(b.club.id)
    )[0].club;
  }
  return candidates.sort(
    (a, b) => b.club.budget - a.club.budget || a.club.id.localeCompare(b.club.id)
  )[0].club;
}

export function sellPlayerFromClub(
  state: GameState,
  playerId: string
): { state: GameState; error?: string; buyerClubName?: string; buyerClubId?: string } {
  const windowError = transferWindowClosedError(state.currentDay);
  if (windowError) return { state, error: windowError };
  const userClub = getUserClub(state);
  if (userClub.players.length <= MINIMUM_SQUAD_SIZE) {
    return { state, error: 'A venda não pode deixar o elenco com menos de 18 jogadores.' };
  }
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) return { state, error: 'Atleta não encontrado.' };
  const isIncomingLoan = (state.loans ?? []).some(
    (l) => l.playerId === playerId && l.toClubId === userClub.id && l.weeksRemaining > 0
  );
  if (isIncomingLoan) {
    return {
      state,
      error: `${target.shortName} está emprestado ao seu clube e pertence a outra equipe — exerça a opção de compra antes de negociá-lo.`,
    };
  }

  const saleAmount = Math.round(target.marketValue * 0.9);
  const buyer = selectSaleBuyerClub(state, target, saleAmount);
  if (!buyer) {
    return { state, error: 'Nenhum clube tem vaga no elenco para fechar esta venda agora.' };
  }
  const fanReaction = evaluateFanReactionToTransfer({
    direction: 'sale',
    player: target,
    club: userClub,
    transferFeeBrl: saleAmount,
    counterpartyClub: buyer,
    previousSupporterConfidence: state.supporterConfidence,
  });

  let idolAffected = false;
  const incoming: Player = {
    ...target,
    status: 'active',
    transferListed: false,
    loanListed: false,
  };
  const clubs = state.clubs.map((c) => {
    if (c.id === state.userClubId) {
      const remaining = c.players.filter((p) => p.id !== playerId);
      const idolReaction = applyIdolSaleReaction(remaining, target, c.captainId === playerId);
      idolAffected = idolReaction.triggered;
      const startingIds = c.startingIds.includes(playerId)
        ? pickBestLineup(idolReaction.players, c.formation)
        : c.startingIds;
      return {
        ...c,
        budget: c.budget + saleAmount,
        players: idolReaction.players,
        startingIds,
        captainId: c.captainId === playerId ? idolReaction.players[0]?.id ?? null : c.captainId,
        penaltyTakerId: c.penaltyTakerId === playerId ? idolReaction.players[0]?.id ?? null : c.penaltyTakerId,
      };
    }
    if (c.id === buyer.id) {
      const nextPlayers = c.players.some((p) => p.id === incoming.id) ? c.players : [...c.players, incoming];
      const startingIds =
        c.startingIds.length === 11 ? c.startingIds : pickBestLineup(nextPlayers, c.formation);
      return {
        ...c,
        budget: c.budget - saleAmount,
        players: nextPlayers,
        startingIds,
      };
    }
    return c;
  });

  const transferId = makeTransferSettlementId(state.currentDay, target.id, userClub.id, buyer.id);
  const settlement = settleSellOnTransfer({
    player: target,
    sellerClubId: userClub.id,
    buyerClubId: buyer.id,
    transferFee: saleAmount,
    transferId,
    day: state.currentDay,
    clubs,
    finances: state.finances,
  });

  const settledBuyerPlayer: Player = {
    ...settlement.player,
    status: 'active',
    transferListed: false,
    loanListed: false,
  };
  const clubsAfterSale = settlement.clubs.map((club) =>
    club.id === buyer.id
      ? {
          ...club,
          players: club.players.map((player) => (player.id === target.id ? settledBuyerPlayer : player)),
        }
      : club
  );

  const finances = [
    {
      id: `fin-sale-${transferId}`,
      day: state.currentDay,
      label: `Venda de ${target.name} ao ${buyer.shortName}`,
      amount: saleAmount,
      clubId: userClub.id,
      sourceRef: `sale:${transferId}`,
      category: 'transferencia' as const,
    },
    ...settlement.finances,
  ].slice(0, 60);

  const clubAfterSale = clubsAfterSale.find((club) => club.id === userClub.id) ?? userClub;
  const nextNews = prependCareerNews(state.news, [
    buildSaleNews({
      day: state.currentDay,
      season: state.seasonYear,
      club: clubAfterSale,
      player: target,
      fee: saleAmount,
      buyerName: buyer.name,
      fanReason: fanReaction.factors[0] ?? fanReaction.headline,
    }),
  ]);

  const identification = computeClubIdentificationTier(target);
  const farewellSocialPosts = buildFarewellSocialPosts({
    season: state.seasonYear,
    day: state.currentDay,
    club: userClub,
    player: target,
    identificationTier: identification.tier,
    transferFee: saleAmount,
    state,
  });

  const nextMemory =
    saleAmount >= 5_000_000 || target.importance === 'Pilar' || userClub.captainId === playerId
      ? appendWorldMemory(state.worldMemory, {
          id: `mem-sale-${state.seasonYear}-d${state.currentDay}-${target.id}`,
          day: state.currentDay,
          season: state.seasonYear,
          kind: 'big_sale',
          clubId: userClub.id,
          playerId: target.id,
          summary: `${userClub.shortName} negociou ${target.name} com o ${buyer.shortName} por ${formatCurrencyBRL(saleAmount)}.`,
        })
      : state.worldMemory;

  const nextReasons = idolAffected
    ? [`Saída de referência (${target.shortName}) abalou o clima do vestiário.`, fanReaction.headline, ...fanReaction.factors]
    : [fanReaction.headline, ...fanReaction.factors];

  const nextState: GameState = {
    ...state,
    clubs: clubsAfterSale,
    freeAgents: state.freeAgents.filter((player) => player.id !== target.id),
    supporterConfidence: fanReaction.nextSupporterConfidence,
    finances,
    news: nextNews,
    socialFeed:
      farewellSocialPosts.length > 0
        ? prependSocialPosts(state.socialFeed, farewellSocialPosts)
        : state.socialFeed,
    playerHistory: recordPlayerTransferHistory(state.playerHistory, {
      player: settledBuyerPlayer,
      season: state.seasonYear,
      day: state.currentDay,
      fromClub: userClub.name,
      toClub: buyer.name,
      fee: saleAmount,
      kind: 'transfer',
    }),
    worldMemory: nextMemory,
    lastAiReasons: nextReasons,
    updatedAt: new Date().toISOString(),
  };

  return {
    state: enqueuePlayerFarewellPresentation(
      nextState,
      target,
      userClub,
      buyer.name,
      saleAmount,
      identification,
    ),
    buyerClubName: buyer.name,
    buyerClubId: buyer.id,
  };
}

export function buyPlayerFromClub(
  state: GameState,
  fromClubId: string,
  playerId: string,
  offerOverride?: number
): { state: GameState; error?: string; counterOffer?: number; reasons?: string[] } {
  const windowError = transferWindowClosedError(state.currentDay);
  if (windowError) return { state, error: windowError };
  const userClub = getUserClub(state);
  const sellerClub = state.clubs.find((c) => c.id === fromClubId);
  if (!sellerClub) return { state, error: 'Clube vendedor não encontrado.' };
  const player = sellerClub.players.find((p) => p.id === playerId);
  if (!player) return { state, error: 'Atleta não encontrado.' };

  const prestigeEval = evaluateClubPrestigeForSigning(state, player, sellerClub);
  if (!prestigeEval.allowed) {
    return {
      state: {
        ...state,
        lastAiReasons: prestigeEval.reasons,
      },
      reasons: prestigeEval.reasons,
      error: prestigeEval.reasons[0],
    };
  }

  const rivalry = evaluateRivalryTransferFriction({
    buyerClub: userClub,
    sellerClub,
    player,
    dealKind: 'transfer',
  });

  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const buyerRank = standings.findIndex((s) => s.clubId === userClub.id) + 1 || 10;

  const prevNeg =
    state.transferNegotiation &&
    state.transferNegotiation.clubId === fromClubId &&
    state.transferNegotiation.playerId === playerId
      ? state.transferNegotiation
      : null;

  const round = prevNeg ? prevNeg.round + 1 : 1;

  // Base asking estimation when user pays asking price directly
  const importancePremium =
    player.importance === 'Pilar'
      ? 1.38
      : sellerClub.startingIds.includes(player.id)
        ? 1.22
        : player.transferListed
          ? 0.9
          : 1.08;
  const realisticBaseVal = Math.max(
    player.marketValue,
    computeRealisticMarketValue({
      overall: player.overall,
      age: player.age,
      potential: player.potential,
      isYouth: player.isYouthProspect,
    })
  );
  const effectiveVal = Math.round(realisticBaseVal * rivalry.askingMultiplier);
  const fullAsking = Math.round(effectiveVal * importancePremium);
  const offer = offerOverride ?? fullAsking;
  const releaseClauseAmount = DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release
    ? validReleaseClauseAmount(player.contractClauses?.releaseClauseAmount)
    : undefined;
  const exercisesReleaseClause = releaseClauseAmount !== undefined && offer >= releaseClauseAmount;
  const agreedFee = exercisesReleaseClause ? releaseClauseAmount : offer;

  if (!rivalry.allowed && !exercisesReleaseClause) {
    const reason = rivalry.reason ?? `${sellerClub.shortName} recusou negociar ${player.name} com rival direto.`;
    return {
      state: {
        ...state,
        lastAiReasons: [reason],
      },
      reasons: [reason],
      error: reason,
    };
  }

  if (exercisesReleaseClause && userClub.budget < agreedFee) {
    return { state, error: `Caixa insuficiente para acionar a multa de ${formatCurrencyBRL(agreedFee)}.` };
  }

  const evalRes = evaluateTransferNegotiation({
    buyerClub: userClub as unknown as SimClub,
    buyerRank,
    sellerClub: sellerClub as unknown as SimClub,
    player: { ...player, marketValue: effectiveVal } as unknown as SimPlayer,
    offerAmount: agreedFee,
    promisedRole: 'Titular',
    round: offerOverride === undefined ? 1 : round,
  });

  if (!exercisesReleaseClause && evalRes.value.outcome !== 'accepted') {
    const fallbackCounter = evalRes.value.counterOffer ?? evalRes.value.askingPrice;
    const nextNeg = {
      clubId: fromClubId,
      playerId,
      round,
      counterOffer: evalRes.value.counterOffer,
      lastReasons: evalRes.reasons,
    };
    return {
      state: {
        ...state,
        transferNegotiation: nextNeg,
        lastAiReasons: evalRes.reasons,
      },
      counterOffer: fallbackCounter,
      reasons: evalRes.reasons,
      error: evalRes.reasons[0] ?? `${sellerClub.shortName} recusou a proposta por ${player.name}.`,
    };
  }

  const reasons = exercisesReleaseClause
    ? [`Multa de liberação de ${formatCurrencyBRL(agreedFee)} acionada.`]
    : evalRes.reasons;
  const transferId = makeTransferSettlementId(state.currentDay, player.id, sellerClub.id, userClub.id);
  const settlement = settleSellOnTransfer({
    player,
    sellerClubId: sellerClub.id,
    buyerClubId: userClub.id,
    transferFee: agreedFee,
    transferId,
    day: state.currentDay,
    clubs: state.clubs,
    finances: state.finances,
  });

  const incomingBuy: Player = {
    ...settlement.player,
    weeklyWage: Math.round(evalRes.value.proposedWage * prestigeEval.wageMultiplier),
    morale: 86,
    status: 'active',
  };
  let buyAffectedNames: string[] = [];
  const clubs = settlement.clubs.map((c) => {
    if (c.id === state.userClubId) {
      const reaction = applyDirectCompetitorReaction(c.players, incomingBuy);
      buyAffectedNames = reaction.affectedNames;
      return {
        ...c,
        budget: c.budget - agreedFee,
        players: [...reaction.players, incomingBuy],
      };
    }
    if (c.id === fromClubId) {
      const remaining = c.players.filter((p) => p.id !== playerId);
      const startingIds = c.startingIds.includes(playerId)
        ? pickBestLineup(remaining, c.formation)
        : c.startingIds;
      return {
        ...c,
        budget: c.budget + agreedFee,
        players: remaining,
        startingIds,
      };
    }
    return c;
  });

  const finances = [
    {
      id: `fin-buy-${transferId}`,
      day: state.currentDay,
      label: `Contratação de ${player.name} (${sellerClub.shortName})`,
      amount: -agreedFee,
      clubId: userClub.id,
      sourceRef: transferId,
      category: 'transferencia' as const,
    },
    ...settlement.finances,
  ].slice(0, 60);

  const buyerAfterDeal = clubs.find((club) => club.id === state.userClubId) ?? userClub;
  const news: NewsItem[] = prependCareerNews(state.news, [
    buildBuyNews({
      day: state.currentDay,
      season: state.seasonYear,
      buyer: buyerAfterDeal,
      sellerName: sellerClub.shortName,
      player,
      fee: agreedFee,
      extra: reasons[0],
    }),
  ]);

  const nextMemory = appendWorldMemory(state.worldMemory, {
    id: `mem-buy-${state.seasonYear}-d${state.currentDay}-${player.id}`,
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'transfer',
    clubId: userClub.id,
    playerId: player.id,
    summary: `${userClub.shortName} contratou ${player.name} (${sellerClub.shortName}) por ${formatCurrencyBRL(agreedFee)}.`,
  });
  const combinedReasons =
    buyAffectedNames.length > 0
      ? [...reasons, `Concorrência no setor mexeu com: ${buyAffectedNames.join(', ')}.`]
      : reasons;

  return {
    reasons: combinedReasons,
    state: enqueueTransferPresentation({
      ...state,
      clubs,
      finances,
      news,
      socialFeed: prependSocialPosts(
        state.socialFeed,
        buildSigningSocialPosts({
          day: state.currentDay,
          club: userClub,
          player,
          kind: 'compra',
          fee: agreedFee,
          state: { ...state, clubs },
        })
      ),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: sellerClub.name,
        toClub: userClub.name,
        fee: agreedFee,
        kind: 'transfer',
      }),
      worldMemory: nextMemory,
      transferNegotiation: null,
      lastAiReasons: combinedReasons,
      updatedAt: new Date().toISOString(),
    }, settlement.player, 'compra', agreedFee, Math.max(1, player.contractYears)),
  };
}

export function promoteYouthPlayer(
  state: GameState,
  youthId: string
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  if (userClub.players.length >= 35) {
    return { state, error: 'Elenco atingiu o limite máximo de 35 atletas.' };
  }
  const prospect = userClub.youthAcademy.find((y) => y.id === youthId);
  if (!prospect) return { state, error: 'Jovem da base não encontrado.' };

  const potentialLabel = academyPotentialLabel(prospect, userClub);
  const promoted: Player = {
    ...prospect,
    isYouthProspect: false,
    squadRole: 'Jovem',
    morale: 88,
    status: 'active',
  };

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: [...c.players, promoted],
      youthAcademy: c.youthAcademy.filter((y) => y.id !== youthId),
    };
  });

  const nextPromotedCount = state.promotedYouthCount + 1;
  const objectives = evaluateBoardObjectives({
    ...state,
    clubs,
    promotedYouthCount: nextPromotedCount,
  });

  const news: NewsItem[] = [
    {
      id: `news-youth-${state.seasonYear}-d${state.currentDay}-${promoted.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'clube' as const,
      title: `Base em alta: ${promoted.name} sobe ao profissional`,
      body: `Revelação de ${promoted.age} anos (${promoted.position}, OVR ${promoted.overall} · POT ${potentialLabel}) passa a integrar o elenco principal do ${userClub.shortName}.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  return {
    state: enqueueTransferPresentation({
      ...state,
      clubs,
      promotedYouthCount: nextPromotedCount,
      supporterConfidence: applyDiminishingConfidenceDelta(state.supporterConfidence, 1, {
        min: 5,
        max: 99,
      }).nextConfidence,
      objectives,
      news,
      socialFeed: prependSocialPosts(
        state.socialFeed,
        buildSigningSocialPosts({
          day: state.currentDay,
          club: userClub,
          player: promoted,
          kind: 'base',
          potentialLabel,
          state: { ...state, clubs },
        })
      ),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player: promoted,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: `${userClub.shortName} Sub-20`,
        toClub: userClub.name,
        fee: 0,
        kind: 'academy',
      }),
      worldMemory: appendWorldMemory(state.worldMemory, {
        id: `mem-acad-${state.seasonYear}-d${state.currentDay}-${promoted.id}`,
        day: state.currentDay,
        season: state.seasonYear,
        kind: 'academy_graduate',
        clubId: userClub.id,
        playerId: promoted.id,
        summary: `${promoted.name} (${promoted.position}, POT ${potentialLabel}) subiu da base do ${userClub.shortName}.`,
      }),
      updatedAt: new Date().toISOString(),
    }, promoted, 'base', 0, Math.max(1, promoted.contractYears)),
  };
}

export function answerPressConference(state: GameState, optionId: string): GameState {
  if (!state.pendingPress) return state;
  const opt = state.pendingPress.options.find((o) => o.id === optionId);
  if (!opt) return state;

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) => ({
        ...p,
        morale: Math.min(99, Math.max(25, p.morale + opt.moraleDelta)),
      })),
    };
  });

  const news: NewsItem[] = [
    {
      id: `news-press-${state.seasonYear}-d${state.currentDay}-${opt.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'imprensa' as const,
      title: opt.headline,
      body: `Em entrevista coletiva, ${state.coach.name} respondeu: "${opt.label}"`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  const userClub = getUserClub(state);
  const userClubName = userClub.name;
  const narrativeContext = extractConfidenceNarrativeContext(state);
  const calibrated = calibrateNarrativeConfidenceImpact({
    rawBoardDelta: opt.boardDelta,
    rawSupporterDelta: opt.supporterDelta,
    previousBoardConfidence: state.boardConfidence,
    previousSupporterConfidence: state.supporterConfidence,
    optionId: opt.id,
    label: opt.label,
    headline: opt.headline,
    kind: 'press',
    context: narrativeContext,
  });

  return {
    ...state,
    clubs,
    boardConfidence: calibrated.nextBoardConfidence,
    supporterConfidence: calibrated.nextSupporterConfidence,
    news,
    socialFeed: prependSocialPosts(
      state.socialFeed,
      buildPressSocialPosts({
        day: state.currentDay,
        club: userClub,
        coachName: state.coach.name,
        optionId: opt.id,
        headline: opt.headline,
        supporterDelta: calibrated.supporterDelta,
        state: {
          ...state,
          clubs,
          supporterConfidence: calibrated.nextSupporterConfidence,
          boardConfidence: calibrated.nextBoardConfidence,
        },
      })
    ),
    coachHistory: recordCoachDecision(state.coachHistory, state.coach.name, userClubName, {
      day: state.currentDay,
      season: state.seasonYear,
      summary: `Coletiva: ${opt.headline}`,
    }),
    worldMemory: appendWorldMemory(state.worldMemory, {
      id: `mem-press-${state.seasonYear}-d${state.currentDay}-${opt.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'key_decision',
      clubId: userClub.id,
      summary: `Coletiva: ${opt.headline}`,
    }),
    pendingPress: null,
    updatedAt: new Date().toISOString(),
  };
}

export function markAllNewsRead(state: GameState): GameState {
  return {
    ...state,
    news: state.news.map((n) => ({ ...n, read: true })),
  };
}

export function resolveCareerScene(state: GameState, choiceId: string): GameState {
  if (!state.pendingScene) return state;
  const choice = state.pendingScene.choices.find((c) => c.id === choiceId);
  if (!choice) return { ...state, pendingScene: null };

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      cohesion: Math.min(99, Math.max(40, (c.cohesion ?? 78) + (choice.cohesionDelta ?? 0))),
      players: c.players.map((p) => ({
        ...p,
        morale: Math.min(99, Math.max(25, p.morale + choice.moraleDelta)),
      })),
    };
  });

  const news: NewsItem[] = [
    {
      id: `news-scene-${state.seasonYear}-d${state.currentDay}-${choice.id}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'diretoria' as const,
      title: choice.headline,
      body: `${state.pendingScene.title}: ${choice.label}`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  const userClubName = getUserClub(state).name;
  const narrativeContext = extractConfidenceNarrativeContext(state);
  const calibrated = calibrateNarrativeConfidenceImpact({
    rawBoardDelta: choice.boardDelta,
    rawSupporterDelta: choice.supporterDelta,
    previousBoardConfidence: state.boardConfidence,
    previousSupporterConfidence: state.supporterConfidence,
    optionId: choice.id,
    label: choice.label,
    headline: choice.headline,
    kind: 'scene',
    sceneTrigger: state.pendingScene.trigger,
    context: narrativeContext,
  });

  return {
    ...state,
    clubs,
    boardConfidence: calibrated.nextBoardConfidence,
    supporterConfidence: calibrated.nextSupporterConfidence,
    news,
    coachHistory: recordCoachDecision(state.coachHistory, state.coach.name, userClubName, {
      day: state.currentDay,
      season: state.seasonYear,
      summary: `${state.pendingScene.title}: ${choice.headline}`,
    }),
    worldMemory: appendWorldMemory(state.worldMemory, {
      id: `mem-scene-${state.seasonYear}-d${state.currentDay}-${choice.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'key_decision',
      clubId: getUserClub(state).id,
      summary: `${state.pendingScene.title}: ${choice.headline}`,
    }),
    pendingScene: null,
    updatedAt: new Date().toISOString(),
  };
}

export function skipCareerScene(state: GameState): GameState {
  return {
    ...state,
    pendingScene: null,
    updatedAt: new Date().toISOString(),
  };
}

/** Pular a coletiva encerra a pendência sem aplicar resposta, para o calendário voltar a avançar. */
export function skipPressConference(state: GameState): GameState {
  if (!state.pendingPress) return state;
  return {
    ...state,
    pendingPress: null,
    updatedAt: new Date().toISOString(),
  };
}

/** Pular a conversa do CT encerra a pendência sem aplicar resposta, no mesmo espírito da coletiva. */
export function skipPlayerConversation(state: GameState, conversationId: string): GameState {
  const convs = state.conversations ?? [];
  const target = convs.find((c) => c.id === conversationId);
  if (!target || target.resolved) return state;

  return {
    ...state,
    conversations: convs.map((c) => (c.id === conversationId ? { ...c, resolved: true } : c)),
    updatedAt: new Date().toISOString(),
  };
}

export function answerPlayerConversation(
  state: GameState,
  conversationId: string,
  decision: 'accept' | 'decline'
): GameState {
  const convs = state.conversations ?? [];
  const target = convs.find((c) => c.id === conversationId);
  if (!target || target.resolved) return state;

  const promiseText =
    decision === 'accept'
      ? target.topic === 'renovacao'
        ? 'Promessa registrada: avaliar renovação neste mês.'
        : 'Promessa registrada: dar minutos nas próximas rodadas.'
      : 'Resposta franca: precisa aguardar oportunidade nos treinos.';

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === target.playerId
          ? {
              ...p,
              morale: Math.min(99, Math.max(25, p.morale + (decision === 'accept' ? 10 : -4))),
              moralLowDays: decision === 'accept' ? 0 : p.moralLowDays,
            }
          : p
      ),
    };
  });

  const updatedConvs: PlayerConversation[] = convs.map((c) =>
    c.id === conversationId
      ? { ...c, resolved: true, promiseMade: promiseText }
      : c
  );

  return {
    ...state,
    clubs,
    conversations: updatedConvs,
    updatedAt: new Date().toISOString(),
  };
}

export function simulateQuickFriendly(
  homeClubId: string,
  awayClubId: string,
  seed?: number
): {
  homeClub: Club;
  awayClub: Club;
  fixture: MatchFixture;
} {
  const baseSeed = seed ?? hashDeterministic(`${homeClubId}:${awayClubId}`);
  const tempState = createNewGameState({
    userClubId: homeClubId,
    coach: { name: 'Amistoso Rápido', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: baseSeed,
  });
  const tempState2 =
    tempState.clubs.some((c) => c.id === awayClubId)
      ? tempState
      : createNewGameState({
          userClubId: awayClubId,
          coach: { name: 'Amistoso Rápido', nationality: 'Brasil', philosophy: 'equilibrado' },
          seed: baseSeed + 7,
        });

  const homeClub = tempState.clubs.find((c) => c.id === homeClubId) ?? tempState.clubs[0];
  const awayClub =
    tempState.clubs.find((c) => c.id === awayClubId) ??
    tempState2.clubs.find((c) => c.id === awayClubId) ??
    tempState.clubs[1];

  const fixture: MatchFixture = {
    id: `quick-${homeClub.id}-${awayClub.id}-${baseSeed}`,
    round: 1,
    day: 1,
    homeClubId: homeClub.id,
    awayClubId: awayClub.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };

  const rng = createSeededRng(baseSeed + 17);
  const sim = simulateMatch(fixture, homeClub, awayClub, () => rng.next());
  return {
    homeClub,
    awayClub,
    fixture: sim.fixture,
  };
}

export function formatCurrencyBRL(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}R$ ${(abs / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}R$ ${Math.round(abs / 1_000)} mil`;
  }
  return `${sign}R$ ${abs}`;
}

export function formatCurrencyShortBRL(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}R$ ${(abs / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  }
  if (abs >= 1_000) {
    return `${sign}R$ ${Math.round(abs / 1_000)} mil`;
  }
  return `${sign}R$ ${abs}`;
}

export function getFacilityUpgradeCost(currentLevel: number): number {
  return currentLevel * 1_800_000 + 1_200_000;
}

/** A obra pertence ao clube que pagou: segue nele mesmo se o técnico trocar de time. */
export function advanceStadiumWorkDay(state: GameState): GameState {
  if (!state.clubs.some((club) => club.stadiumWork)) return state;

  let deliveredLevel: number | null = null;
  const clubs = state.clubs.map((club) => {
    const work = club.stadiumWork;
    if (!work) return club;
    if (work.remainingDays > 1) {
      return { ...club, stadiumWork: { ...work, remainingDays: work.remainingDays - 1 } };
    }
    const fac = club.facilities ?? { stadiumLevel: 2, ctLevel: 2, medicalLevel: 2, youthLevel: 2 };
    // Soma sobre o nível atual: um favor da diretoria pode ter subido o estádio durante a obra.
    const stadiumLevel = Math.min(5, fac.stadiumLevel + 1);
    if (club.id === state.userClubId) deliveredLevel = stadiumLevel;
    return {
      ...club,
      stadiumWork: null,
      stadiumCapacity: club.stadiumCapacity + 4500,
      socioCount: (club.socioCount ?? 15000) + 2800,
      facilities: { ...fac, stadiumLevel },
    };
  });

  if (deliveredLevel === null) return { ...state, clubs };

  const news: NewsItem[] = [
    {
      id: `news-fac-done-${state.seasonYear}-d${state.currentDay}-stadium-${deliveredLevel}`,
      day: state.currentDay,
      category: 'clube' as const,
      title: `${getUserClub(state).shortName} conclui a obra do estádio`,
      body: `A ampliação entrega o nível ${deliveredLevel}/5, com +4.500 lugares e +2.800 sócios.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  return {
    ...state,
    clubs,
    news,
    lastAiReasons: [`Obra do estádio concluída: Nível ${deliveredLevel}.`],
    updatedAt: new Date().toISOString(),
  };
}

export function upgradeClubFacility(
  state: GameState,
  facilityKey: 'stadiumLevel' | 'ctLevel' | 'medicalLevel' | 'youthLevel'
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  const fac = userClub.facilities ?? {
    stadiumLevel: 2,
    ctLevel: 2,
    medicalLevel: 2,
    youthLevel: 2,
  };
  const currLevel = fac[facilityKey];
  if (currLevel >= 5) {
    return { state, error: 'Estrutura já está no nível máximo (5/5).' };
  }
  const cost = getFacilityUpgradeCost(currLevel);
  if (userClub.budget < cost) {
    return {
      state,
      error: `Saldo insuficiente. Melhoria custa ${formatCurrencyBRL(cost)}.`,
    };
  }

  const labelMap = {
    stadiumLevel: 'Estádio e Sócio-Torcedor',
    ctLevel: 'Centro de Treinamento',
    medicalLevel: 'Departamento Médico',
    youthLevel: 'Alojamento da Base',
  } as const;

  if (facilityKey === 'stadiumLevel') {
    if (userClub.stadiumWork) {
      return {
        state,
        error: `Obra do estádio em andamento. Faltam ${userClub.stadiumWork.remainingDays} dia(s).`,
      };
    }

    const clubs = state.clubs.map((c) =>
      c.id === state.userClubId
        ? {
            ...c,
            budget: c.budget - cost,
            stadiumWork: {
              startedSeason: state.seasonYear,
              startedDay: state.currentDay,
              remainingDays: STADIUM_WORK_DURATION_DAYS,
              durationDays: STADIUM_WORK_DURATION_DAYS,
              cost,
            },
          }
        : c
    );
    const finances = [
      {
        id: `fin-fac-${state.seasonYear}-d${state.currentDay}-${facilityKey}-${currLevel + 1}-${state.finances.length + 1}`,
        day: state.currentDay,
        label: `Obra do estádio: ${labelMap[facilityKey]} (Nível ${currLevel + 1})`,
        amount: -cost,
        category: 'obra' as const,
      },
      ...state.finances,
    ].slice(0, 60);
    const news: NewsItem[] = [
      {
        id: `news-fac-${state.seasonYear}-d${state.currentDay}-${facilityKey}-${currLevel + 1}-${state.news.length + 1}`,
        day: state.currentDay,
        category: 'clube' as const,
        title: `${userClub.shortName} inicia obra do estádio`,
        body: `Investimento de ${formatCurrencyBRL(cost)} abre a obra do nível ${currLevel + 1}/5, com entrega em ${STADIUM_WORK_DURATION_DAYS} dias.`,
        read: false,
      },
      ...state.news,
    ].slice(0, 40);

    return {
      state: {
        ...state,
        clubs,
        finances,
        news,
        lastAiReasons: [`Obra do estádio iniciada. Entrega em ${STADIUM_WORK_DURATION_DAYS} dias.`],
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    const nextFac = { ...(c.facilities ?? fac), [facilityKey]: currLevel + 1 };
    return {
      ...c,
      budget: c.budget - cost,
      facilities: nextFac,
    };
  });

  const finances = [
    {
      id: `fin-fac-${state.seasonYear}-d${state.currentDay}-${facilityKey}-${currLevel + 1}-${state.finances.length + 1}`,
      day: state.currentDay,
      label: `Ampliação: ${labelMap[facilityKey]} (Nível ${currLevel + 1})`,
      amount: -cost,
      category: 'base' as const,
    },
    ...state.finances,
  ].slice(0, 60);

  const news: NewsItem[] = [
    {
      id: `news-fac-${state.seasonYear}-d${state.currentDay}-${facilityKey}-${currLevel + 1}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'clube' as const,
      title: `${userClub.shortName} aprova obra em ${labelMap[facilityKey]}`,
      body: `Investimento de ${formatCurrencyBRL(cost)} eleva o setor para o nível ${currLevel + 1}/5.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  return {
    state: {
      ...state,
      clubs,
      finances,
      news,
      lastAiReasons: [`${labelMap[facilityKey]} evoluído para Nível ${currLevel + 1}.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function hireStaffMember(
  state: GameState,
  staffId: string
): { state: GameState; error?: string } {
  const candidate = (state.staffMarket ?? []).find((s) => s.id === staffId);
  if (!candidate) return { state, error: 'Profissional não encontrado no mercado.' };

  const userClub = getUserClub(state);
  const fee = candidate.salaryMonthly * 2;
  if (userClub.budget < fee) {
    return { state, error: `Caixa insuficiente para multa/luvas (${formatCurrencyBRL(fee)}).` };
  }

  const currentStaff = [...(userClub.staff ?? [])];
  const oldStaff = currentStaff.find((s) => s.role === candidate.role);
  const nextStaff = [
    ...currentStaff.filter((s) => s.role !== candidate.role),
    candidate,
  ];
  const nextMarket = [
    ...(state.staffMarket ?? []).filter((s) => s.id !== staffId),
    ...(oldStaff ? [oldStaff] : []),
  ];

  const clubs = state.clubs.map((c) =>
    c.id === state.userClubId
      ? {
          ...c,
          budget: c.budget - fee,
          staff: nextStaff,
        }
      : c
  );

  const finances = [
    {
      id: `fin-staff-${state.seasonYear}-d${state.currentDay}-${staffId}-${state.finances.length + 1}`,
      day: state.currentDay,
      label: `Contratação na comissão: ${candidate.name}`,
      amount: -fee,
      category: 'salarios' as const,
    },
    ...state.finances,
  ].slice(0, 60);

  return {
    state: {
      ...state,
      clubs,
      staffMarket: nextMarket,
      finances,
      lastAiReasons: [`${candidate.name} (${candidate.rating} OVR) assumiu como novo integrante da comissão.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

const BOARD_REQUEST_COOLDOWN_DAYS = 14;

/**
 * Allows a manager facing an active sacking alert or severe board crisis to negotiate
 * a final 3-match ultimatum with the board, unblocking career progression without forcing
 * an immediate club switch (while accepting a job opening also clears sackedAlert cleanly).
 */
export function requestBoardUltimatum(
  state: GameState
): { state: GameState; granted: boolean; message: string } {
  const userClub = getUserClub(state);
  if (!state.sackedAlert && state.boardConfidence > 25 && !state.boardAlertActive) {
    return {
      granted: false,
      message: 'A diretoria não está em crise crítica; nenhum ultimato emergencial é necessário.',
      state,
    };
  }
  if (state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined && state.ultimatumRemaining > 0 && !state.sackedAlert) {
    return {
      granted: false,
      message: `Já existe um ultimato ativo (${state.ultimatumRemaining} jogo(s) restante(s)).`,
      state,
    };
  }

  const nextConfidence = Math.max(state.boardConfidence, 38);
  const msg = `Diretoria do ${userClub.shortName} concedeu última chance sob ultimato de 3 jogos (confiança ajustada para ${nextConfidence}%).`;
  return {
    granted: true,
    message: msg,
    state: {
      ...state,
      boardConfidence: nextConfidence,
      boardAlertActive: false,
      sackedAlert: null,
      coachFired: false,
      ultimatumRemaining: 3,
      lastBoardRequestDay: state.currentDay,
      news: [
        {
          id: `news-board-ultimatum-${state.seasonYear}-d${state.currentDay}`,
          day: state.currentDay,
          category: 'diretoria' as const,
          title: `Última chance: ${userClub.shortName} impõe ultimato de 3 jogos a ${state.coach.name}`,
          body: msg,
          read: false,
        },
        ...state.news,
      ].slice(0, 40),
      lastAiReasons: [msg],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function requestBoardFavor(
  state: GameState,
  kind: BoardFavorKind
): { state: GameState; approved: boolean; message: string } {
  const userClub = getUserClub(state);
  const normalizedKind =
    kind === 'verba'
      ? 'budget'
      : kind === 'dm'
        ? 'medical'
        : kind === 'olheiros'
          ? 'scout'
          : kind;

  const lastReqDay = state.lastBoardRequestDay;
  if (
    typeof lastReqDay === 'number' &&
    state.currentDay >= lastReqDay &&
    state.currentDay - lastReqDay < BOARD_REQUEST_COOLDOWN_DAYS
  ) {
    const daysSince = state.currentDay - lastReqDay;
    const waitDays = BOARD_REQUEST_COOLDOWN_DAYS - daysSince;
    const msg =
      daysSince === 0
        ? `Você já enviou uma solicitação à diretoria hoje. Aguarde ${waitDays} dias para fazer novo pedido.`
        : `A diretoria já analisou um pedido recente (há ${daysSince} dia(s)). Aguarde ${waitDays} dia(s) para nova solicitação.`;
    return {
      approved: false,
      message: msg,
      state: {
        ...state,
        lastAiReasons: [msg],
      },
    };
  }

  const thresholdMap: Record<
    'budget' | 'medical' | 'scout' | 'folha' | 'base' | 'estadio' | 'comissao' | 'paciencia',
    number
  > = {
    budget: 68,
    medical: 58,
    scout: 58,
    folha: 62,
    base: 56,
    estadio: 65,
    comissao: 58,
    paciencia: 25,
  };
  const threshold = thresholdMap[normalizedKind];

  if (state.boardConfidence < threshold) {
    const nextConfidence =
      state.boardConfidence > 35
        ? Math.max(35, state.boardConfidence - 2)
        : state.boardConfidence;
    const msg = `Diretoria recusou o pedido (confiança atual em ${state.boardConfidence}%, mínimo ${threshold}%).`;
    return {
      approved: false,
      message: msg,
      state: {
        ...state,
        boardConfidence: nextConfidence,
        lastBoardRequestDay: state.currentDay,
        lastAiReasons: [msg],
      },
    };
  }

  let nextState = { ...state };
  let msg = '';
  const fac = userClub.facilities ?? {
    stadiumLevel: 2,
    ctLevel: 2,
    medicalLevel: 2,
    youthLevel: 2,
  };

  if (normalizedKind === 'budget') {
    const boost = Math.round(Math.max(1_200_000, userClub.weeklyWageBudget * 2.5));
    nextState = {
      ...state,
      boardConfidence: Math.max(45, state.boardConfidence - 5),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId ? { ...c, budget: c.budget + boost } : c
      ),
      finances: [
        {
          id: `fin-board-${state.currentDay}-budget`,
          day: state.currentDay,
          label: 'Aporte emergencial aprovado pela Diretoria',
          amount: boost,
          category: 'patrocinio' as const,
        },
        ...state.finances,
      ].slice(0, 60),
    };
    msg = `Diretoria liberou aporte de ${formatCurrencyBRL(boost)} para reforços.`;
  } else if (normalizedKind === 'medical') {
    const nextMed = Math.min(5, fac.medicalLevel + 1);
    nextState = {
      ...state,
      boardConfidence: Math.max(45, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              facilities: { ...fac, medicalLevel: nextMed },
              players: c.players.map((p) =>
                p.injuredDays > 0
                  ? {
                      ...p,
                      injuredDays: Math.max(0, p.injuredDays - 3),
                      status: p.injuredDays <= 3 ? 'active' : 'injured',
                    }
                  : p
              ),
            }
          : c
      ),
    };
    msg = `Departamento Médico recebeu verba extra (Nível ${nextMed}/5) e acelerou recuperações.`;
  } else if (normalizedKind === 'scout') {
    nextState = {
      ...state,
      boardConfidence: Math.max(45, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              cohesion: Math.min(99, (c.cohesion ?? 78) + 3),
              reputation: Math.min(95, c.reputation + 1),
            }
          : c
      ),
    };
    msg = 'Diretoria autorizou rede extra de observação e intercâmbio técnico.';
  } else if (normalizedKind === 'folha') {
    const extraWage = Math.round(Math.max(80_000, userClub.weeklyWageBudget * 0.15));
    nextState = {
      ...state,
      boardConfidence: Math.max(45, state.boardConfidence - 5),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? { ...c, weeklyWageBudget: c.weeklyWageBudget + extraWage }
          : c
      ),
      news: [
        {
          id: `news-board-folha-${state.currentDay}`,
          day: state.currentDay,
          category: 'diretoria' as const,
          title: `Diretoria aprova aumento no teto salarial do ${userClub.shortName}`,
          body: `Orçamento semanal de salários ampliado em +${formatCurrencyBRL(extraWage)}/sem para renovações e reforços.`,
          read: false,
        },
        ...state.news,
      ].slice(0, 40),
    };
    msg = `Teto salarial ampliado em +${formatCurrencyBRL(extraWage)}/semana.`;
  } else if (normalizedKind === 'base') {
    const nextYouthLevel = Math.min(5, fac.youthLevel + 1);
    const youthGrant = fac.youthLevel >= 5 ? 500_000 : 250_000;
    nextState = {
      ...state,
      boardConfidence: Math.max(45, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              budget: c.budget + youthGrant,
              youthStrength: Math.min(99, (c.youthStrength ?? 72) + 4),
              facilities: { ...fac, youthLevel: nextYouthLevel },
              youthAcademy: c.youthAcademy.map((y) => ({
                ...y,
                morale: Math.min(99, y.morale + 5),
                potential: Math.min(95, y.potential + 1),
              })),
            }
          : c
      ),
      finances: [
        {
          id: `fin-board-${state.currentDay}-base`,
          day: state.currentDay,
          label: 'Investimento emergencial da Diretoria nas Categorias de Base',
          amount: youthGrant,
          category: 'base' as const,
        },
        ...state.finances,
      ].slice(0, 60),
    };
    msg = `Categorias de Base fortalecidas (Nível ${nextYouthLevel}/5) com aporte de ${formatCurrencyBRL(youthGrant)}.`;
  } else if (normalizedKind === 'estadio') {
    const upgradeStadium = fac.stadiumLevel <= fac.ctLevel && fac.stadiumLevel < 5;
    const upgradeCt = !upgradeStadium && fac.ctLevel < 5;
    const nextStadium = upgradeStadium ? fac.stadiumLevel + 1 : fac.stadiumLevel;
    const nextCt = upgradeCt ? fac.ctLevel + 1 : fac.ctLevel;
    const fallbackSubsidy = !upgradeStadium && !upgradeCt ? 1_000_000 : 0;

    nextState = {
      ...state,
      boardConfidence: Math.max(45, state.boardConfidence - 5),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              budget: c.budget + fallbackSubsidy,
              stadiumCapacity: c.stadiumCapacity + (upgradeStadium ? 3000 : 0),
              socioCount: (c.socioCount ?? 15000) + (upgradeStadium ? 1800 : 0),
              facilities: { ...fac, stadiumLevel: nextStadium, ctLevel: nextCt },
            }
          : c
      ),
      finances:
        fallbackSubsidy > 0
          ? [
              {
                id: `fin-board-${state.currentDay}-estadio`,
                day: state.currentDay,
                label: 'Verba da Diretoria para modernização de Estádio e CT',
                amount: fallbackSubsidy,
                category: 'operacional' as const,
              },
              ...state.finances,
            ].slice(0, 60)
          : state.finances,
    };
    msg = upgradeStadium
      ? `Diretoria bancou expansão do Estádio (Nível ${nextStadium}/5, +3.000 lugares).`
      : upgradeCt
        ? `Diretoria financiou modernização do CT (Nível ${nextCt}/5).`
        : `Estádio e CT já estão no máximo; Diretoria liberou ${formatCurrencyBRL(fallbackSubsidy)} de manutenção.`;
  } else if (normalizedKind === 'comissao') {
    const staffFund = Math.round(Math.max(600_000, userClub.weeklyWageBudget * 1.1));
    nextState = {
      ...state,
      boardConfidence: Math.max(45, state.boardConfidence - 4),
      clubs: state.clubs.map((c) =>
        c.id === state.userClubId
          ? {
              ...c,
              budget: c.budget + staffFund,
              staff: (c.staff ?? []).map((st) => ({
                ...st,
                rating: Math.min(95, st.rating + 2),
              })),
            }
          : c
      ),
      finances: [
        {
          id: `fin-board-${state.currentDay}-comissao`,
          day: state.currentDay,
          label: 'Verba extra da Diretoria para Comissão Técnica',
          amount: staffFund,
          category: 'salarios' as const,
        },
        ...state.finances,
      ].slice(0, 60),
    };
    msg = `Comissão técnica reforçada (+2 OVR interno) e verba extra de ${formatCurrencyBRL(staffFund)} aprovada.`;
  } else {
    // 'paciencia': vote of confidence / patience in the project
    const boostedConf = Math.min(62, Math.max(state.boardConfidence + 5, 42));
    const nextUltimatum =
      state.ultimatumRemaining !== null && state.ultimatumRemaining !== undefined
        ? state.ultimatumRemaining + 2
        : null;
    nextState = {
      ...state,
      boardConfidence: boostedConf,
      boardAlertActive: false,
      sackedAlert: null,
      ultimatumRemaining: nextUltimatum,
      news: [
        {
          id: `news-board-paciencia-${state.currentDay}`,
          day: state.currentDay,
          category: 'diretoria' as const,
          title: `Diretoria do ${userClub.shortName} declara voto de confiança em ${state.coach.name}`,
          body: `Conselho gestor pediu paciência à torcida e garantiu respaldo ao projeto técnico nas próximas rodadas.`,
          read: false,
        },
        ...state.news,
      ].slice(0, 40),
    };
    msg = `Diretoria concedeu voto de confiança no projeto (confiança subiu para ${boostedConf}%).`;
  }

  return {
    approved: true,
    message: msg,
    state: {
      ...nextState,
      lastBoardRequestDay: state.currentDay,
      lastAiReasons: [msg],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function renewPlayerContractCustom(
  state: GameState,
  playerId: string,
  extraYears: number,
  weeklyWageOverride?: number
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) return { state, error: 'Atleta não pertence ao elenco.' };
  if (!Number.isFinite(extraYears) || Math.round(extraYears) < 1) {
    return { state, error: 'Informe ao menos 1 ano adicional de contrato.' };
  }
  const lockedByBosman = (state.pendingPreContracts ?? []).find(
    (pc) => pc.playerId === playerId && !pc.settled && pc.toClubId !== state.userClubId
  );
  if (lockedByBosman) {
    return {
      state,
      error: `${target.shortName} já assinou pré-contrato com outro clube e não pode renovar.`,
    };
  }

  const safeExtra = Math.max(1, Math.round(extraYears));
  const minAcceptable = Math.round(target.weeklyWage * 0.96);
  const nextWage = weeklyWageOverride ?? Math.round(target.weeklyWage * 1.12);
  if (nextWage < minAcceptable) {
    return {
      state,
      error: `${target.shortName} recusou: salário mínimo esperado de ${formatCurrencyBRL(minAcceptable)}/sem.`,
    };
  }

  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              contractYears: Math.min(5, Math.max(1, p.contractYears + safeExtra)),
              weeklyWage: nextWage,
              morale: Math.min(99, p.morale + 9),
              moralLowDays: 0,
            }
          : p
      ),
    };
  });

  return {
    state: {
      ...state,
      clubs,
      lastAiReasons: [`Contrato de ${target.name} renovado por +${safeExtra} ano(s).`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function loanOutPlayer(
  state: GameState,
  playerId: string,
  targetClubId: string
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  if (userClub.players.length <= MINIMUM_SQUAD_SIZE) {
    return { state, error: 'O empréstimo não pode deixar o elenco com menos de 18 jogadores.' };
  }
  const target = userClub.players.find((p) => p.id === playerId);
  const destClub = state.clubs.find((c) => c.id === targetClubId);
  if (!target || !destClub || destClub.id === userClub.id) {
    return { state, error: 'Clube ou atleta inválido para empréstimo.' };
  }
  const isIncomingLoan = (state.loans ?? []).some(
    (l) => l.playerId === playerId && l.toClubId === userClub.id && l.weeksRemaining > 0
  );
  if (isIncomingLoan) {
    return { state, error: `${target.shortName} já está emprestado por outro clube e não pode ser subemprestado.` };
  }

  const loanFee = Math.round(target.marketValue * 0.12);
  const clubs = state.clubs.map((c) => {
    if (c.id === userClub.id) {
      const rem = c.players.filter((p) => p.id !== playerId);
      const startingIds = c.startingIds.includes(playerId) ? pickBestLineup(rem, c.formation) : c.startingIds;
      return { ...c, budget: c.budget + loanFee, players: rem, startingIds };
    }
    if (c.id === destClub.id) {
      return {
        ...c,
        players: [...c.players, { ...target, loanedOut: true, morale: 80 }],
      };
    }
    return c;
  });

  const loanSeq = (state.loans ?? []).length + 1;
  const loanRecord = {
    id: `loan-${state.seasonYear}-d${state.currentDay}-${target.id}-${destClub.id}-${loanSeq}`,
    playerId: target.id,
    playerName: target.name,
    fromClubId: userClub.id,
    toClubId: destClub.id,
    toClubShort: destClub.shortName,
    weeksRemaining: 24,
    feeReceived: loanFee,
  };

  return {
    state: {
      ...state,
      clubs,
      loans: [loanRecord, ...(state.loans ?? [])],
      finances: [
        {
          id: `fin-loan-${state.seasonYear}-d${state.currentDay}-${target.id}-${state.finances.length + 1}`,
          day: state.currentDay,
          label: `Empréstimo de ${target.shortName} ao ${destClub.shortName}`,
          amount: loanFee,
          category: 'transferencia' as const,
        },
        ...state.finances,
      ].slice(0, 60),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player: target,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: userClub.name,
        toClub: destClub.name,
        fee: loanFee,
        kind: 'loan',
      }),
      lastAiReasons: [`${target.name} emprestado ao ${destClub.shortName} com taxa de ${formatCurrencyBRL(loanFee)}.`],
      updatedAt: new Date().toISOString(),
    },
  };
}

interface LoanCandidateClub {
  name: string;
  shortName: string;
  country: string;
  tierLabel: string;
  minOvr: number;
  maxOvr: number;
  wageCapacity: number; // 0.35 - 1.0
  feeFactor: number;    // multiplier on marketValue
}

const EXTERNAL_LOAN_CLUBS: LoanCandidateClub[] = [
  // Brasil (Série B / C)
  { name: 'Novorizontino', shortName: 'NOV', country: 'Brasil', tierLabel: 'Série B · Brasil', minOvr: 60, maxOvr: 76, wageCapacity: 0.55, feeFactor: 0.04 },
  { name: 'Ponte Preta', shortName: 'PON', country: 'Brasil', tierLabel: 'Série B · Brasil', minOvr: 58, maxOvr: 75, wageCapacity: 0.5, feeFactor: 0.03 },
  { name: 'Vila Nova', shortName: 'VIL', country: 'Brasil', tierLabel: 'Série B · Brasil', minOvr: 59, maxOvr: 75, wageCapacity: 0.52, feeFactor: 0.03 },
  { name: 'Ceará', shortName: 'CEA', country: 'Brasil', tierLabel: 'Série A/B · Brasil', minOvr: 65, maxOvr: 79, wageCapacity: 0.72, feeFactor: 0.06 },
  { name: 'Sport Recife', shortName: 'SPT', country: 'Brasil', tierLabel: 'Série A/B · Brasil', minOvr: 66, maxOvr: 79, wageCapacity: 0.7, feeFactor: 0.06 },
  { name: 'Remo', shortName: 'REM', country: 'Brasil', tierLabel: 'Série C · Brasil', minOvr: 52, maxOvr: 69, wageCapacity: 0.4, feeFactor: 0.02 },
  // Exterior
  { name: 'Famalicão', shortName: 'FAM', country: 'Portugal', tierLabel: 'Liga Portugal', minOvr: 66, maxOvr: 80, wageCapacity: 0.78, feeFactor: 0.08 },
  { name: 'Estoril Praia', shortName: 'EST', country: 'Portugal', tierLabel: 'Liga Portugal', minOvr: 65, maxOvr: 79, wageCapacity: 0.74, feeFactor: 0.07 },
  { name: 'Braga', shortName: 'BRA', country: 'Portugal', tierLabel: 'Liga Portugal · Elite', minOvr: 73, maxOvr: 86, wageCapacity: 0.92, feeFactor: 0.11 },
  { name: 'Talleres', shortName: 'TAL', country: 'Argentina', tierLabel: 'Liga Profesional · ARG', minOvr: 67, maxOvr: 80, wageCapacity: 0.72, feeFactor: 0.07 },
  { name: 'Nacional', shortName: 'NAC', country: 'Uruguai', tierLabel: 'Primera · URU', minOvr: 62, maxOvr: 77, wageCapacity: 0.6, feeFactor: 0.05 },
  { name: 'Pachuca', shortName: 'PAC', country: 'México', tierLabel: 'Liga MX', minOvr: 70, maxOvr: 84, wageCapacity: 0.9, feeFactor: 0.1 },
  { name: 'Orlando City', shortName: 'ORL', country: 'Estados Unidos', tierLabel: 'MLS', minOvr: 71, maxOvr: 85, wageCapacity: 0.95, feeFactor: 0.11 },
  { name: 'Almería', shortName: 'ALM', country: 'Espanha', tierLabel: 'LaLiga 2 · ESP', minOvr: 68, maxOvr: 82, wageCapacity: 0.85, feeFactor: 0.09 },
  { name: 'Kashima Antlers', shortName: 'KAS', country: 'Japão', tierLabel: 'J1 League · JPN', minOvr: 67, maxOvr: 81, wageCapacity: 0.88, feeFactor: 0.09 },
  { name: 'Al-Wasl', shortName: 'WAS', country: 'Emirados Árabes', tierLabel: 'UAE Pro League', minOvr: 72, maxOvr: 88, wageCapacity: 1.0, feeFactor: 0.13 },
];

function generateRealisticLoanOffersForPlayer(
  state: GameState,
  player: Player,
  userClub: Club
): LoanOffer[] {
  const seed = hashDeterministic(
    `loan-offers-${state.seasonYear}-${state.currentDay}-${player.id}`
  );
  const rng = createSeededRng(seed);
  const isStarter = userClub.startingIds.includes(player.id);
  const isProspect = player.age <= 22 && player.potential >= player.overall + 5;
  const effectiveOvr = isProspect ? Math.min(86, player.overall + 4) : player.overall;

  // Combine domestic league clubs + external clubs suited to player's level
  const domesticCandidates: LoanCandidateClub[] = state.clubs
    .filter((c) => c.id !== userClub.id)
    .map((c) => {
      const cTier = getLeagueTierFromId(c.leagueId);
      return {
        name: c.name,
        shortName: c.shortName,
        country: c.country || 'Brasil',
        tierLabel: `${getLeagueShortNameForTier(cTier)} · Brasil`,
        minOvr: Math.max(52, c.reputation - 15),
        maxOvr: Math.min(92, c.reputation + 8),
        wageCapacity: cTier === 1 ? 0.82 : cTier === 2 ? 0.58 : cTier === 3 ? 0.42 : 0.30,
        feeFactor: cTier === 1 ? 0.09 : cTier === 2 ? 0.05 : cTier === 3 ? 0.03 : 0.02,
      };
    });

  const allPool = [...domesticCandidates, ...EXTERNAL_LOAN_CLUBS];
  const matched = allPool.filter(
    (c) => effectiveOvr >= c.minOvr && effectiveOvr <= c.maxOvr
  );
  const pool = matched.length >= 3 ? matched : allPool;

  // Older players with very high wages draw fewer offers; young prospects and strong players draw 2-3
  const desiredCount =
    isProspect || (player.overall >= 72 && player.age <= 29)
      ? 2 + (rng.next() > 0.42 ? 1 : 0)
      : 1 + (rng.next() > 0.45 ? 1 : 0);

  const shuffled = [...pool].sort((a, b) => {
    const ha = hashDeterministic(`${seed}-${a.name}`);
    const hb = hashDeterministic(`${seed}-${b.name}`);
    return ha - hb;
  });

  const chosen: LoanCandidateClub[] = [];
  const usedNames = new Set<string>();
  for (const cand of shuffled) {
    if (usedNames.has(cand.name)) continue;
    usedNames.add(cand.name);
    chosen.push(cand);
    if (chosen.length >= desiredCount) break;
  }

  const weekOptions = [16, 20, 24, 32];
  return chosen.map((club, idx) => {
    // High weekly wages slightly reduce wageSharePct from smaller clubs
    const wagePressure = player.weeklyWage > 140_000 ? 0.85 : player.weeklyWage > 75_000 ? 0.93 : 1.0;
    const rawShare = club.wageCapacity * wagePressure * (0.9 + rng.next() * 0.22);
    const wageSharePct = Math.max(30, Math.min(100, Math.round((rawShare * 100) / 5) * 5));

    const starterBonus = isStarter ? 1.25 : isProspect ? 1.1 : 0.85;
    const rawFee = player.marketValue * club.feeFactor * starterBonus * (0.8 + rng.next() * 0.45);
    const loanFee =
      player.age <= 20 && player.overall < 68
        ? Math.round(rawFee / 10_000) * 10_000
        : Math.max(40_000, Math.round(rawFee / 10_000) * 10_000);

    const weeks = weekOptions[Math.floor(rng.next() * weekOptions.length)] ?? 24;
    const expiresDay = state.currentDay + 9 + Math.floor(rng.next() * 6);

    return {
      id: `loan-offer-${player.id}-d${state.currentDay}-${idx}`,
      playerId: player.id,
      playerName: player.name,
      fromClubName: club.name,
      fromClubShort: club.shortName,
      country: club.country,
      tierLabel: club.tierLabel,
      wageSharePct,
      loanFee,
      weeks,
      expiresDay,
    };
  });
}

export function togglePlayerLoanList(
  state: GameState,
  playerId: string
): { state: GameState; listed: boolean; offersGenerated: number; error?: string } {
  const userClub = getUserClub(state);
  const target = userClub.players.find((p) => p.id === playerId);
  if (!target) {
    return { state, listed: false, offersGenerated: 0, error: 'Atleta não encontrado no elenco.' };
  }
  if (target.loanedOut) {
    return { state, listed: false, offersGenerated: 0, error: 'Atleta já está emprestado.' };
  }
  const isIncomingLoan = (state.loans ?? []).some(
    (l) => l.playerId === playerId && l.toClubId === userClub.id && l.weeksRemaining > 0
  );
  if (isIncomingLoan) {
    return {
      state,
      listed: false,
      offersGenerated: 0,
      error: `${target.shortName} está emprestado por outro clube e não pode ser listado para empréstimo.`,
    };
  }

  const nextListed = !Boolean(target.loanListed);
  const clubs = state.clubs.map((c) => {
    if (c.id !== state.userClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === playerId ? { ...p, loanListed: nextListed } : p
      ),
    };
  });

  const existingOtherOffers = (state.loanOffers ?? []).filter((o) => o.playerId !== playerId);

  if (!nextListed) {
    return {
      listed: false,
      offersGenerated: 0,
      state: {
        ...state,
        clubs,
        loanOffers: existingOtherOffers,
        lastAiReasons: [`${target.shortName} removido da lista de empréstimos.`],
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const generatedOffers = generateRealisticLoanOffersForPlayer(state, target, userClub);
  const news: NewsItem[] =
    generatedOffers.length > 0
      ? [
          {
            id: `news-loanlist-${state.currentDay}-${target.id}`,
            day: state.currentDay,
            category: 'transferencias' as const,
            title: `${generatedOffers.length} proposta(s) de empréstimo por ${target.shortName}`,
            body: `Clubes interessados (${generatedOffers.map((o) => `${o.fromClubName} · ${o.country}`).join(', ')}) enviaram ofertas oficiais.`,
            read: false,
          },
          ...state.news,
        ].slice(0, 40)
      : state.news;

  return {
    listed: true,
    offersGenerated: generatedOffers.length,
    state: {
      ...state,
      clubs,
      loanOffers: [...generatedOffers, ...existingOtherOffers],
      news,
      lastAiReasons: [
        `${target.shortName} listado para empréstimo (${generatedOffers.length} proposta(s) recebida(s)).`,
      ],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function acceptLoanOffer(
  state: GameState,
  offerId: string
): { state: GameState; error?: string; message?: string } {
  const offer = (state.loanOffers ?? []).find((o) => o.id === offerId);
  if (!offer) {
    return { state, error: 'Proposta de empréstimo não encontrada ou expirada.' };
  }

  const userClub = getUserClub(state);
  if (userClub.players.length <= MINIMUM_SQUAD_SIZE) {
    return { state, error: 'O empréstimo não pode deixar o elenco com menos de 18 jogadores.' };
  }

  const target = userClub.players.find((p) => p.id === offer.playerId);
  if (!target) {
    return { state, error: 'Atleta não pertence mais ao elenco.' };
  }

  const domesticDest = state.clubs.find(
    (c) => c.id !== userClub.id && c.name === offer.fromClubName
  );
  const toClubId = domesticDest?.id ?? `ext-${offer.fromClubShort.toLowerCase()}`;

  const clubs = state.clubs.map((c) => {
    if (c.id === userClub.id) {
      const rem = c.players.filter((p) => p.id !== target.id);
      const startingIds = c.startingIds.includes(target.id)
        ? pickBestLineup(rem, c.formation, c.customSlots)
        : c.startingIds;
      const validTakers = ensureValidSetPieceTakers({ ...c, players: rem }, startingIds);
      return {
        ...c,
        budget: c.budget + offer.loanFee,
        players: rem,
        startingIds,
        ...validTakers,
      };
    }
    if (domesticDest && c.id === domesticDest.id) {
      return {
        ...c,
        players: [...c.players, { ...target, loanedOut: true, loanListed: false, morale: 82 }],
      };
    }
    return c;
  });

  const loanRecord = {
    id: `loan-${state.currentDay}-${target.id}`,
    playerId: target.id,
    playerName: target.name,
    fromClubId: userClub.id,
    toClubId,
    toClubShort: offer.fromClubShort,
    weeksRemaining: offer.weeks,
    feeReceived: offer.loanFee,
  };
  const persistedLoan = withLoanSnapshot(loanRecord, target);

  const msg = `${target.name} emprestado ao ${offer.fromClubName} (${offer.country}) por ${offer.weeks} semanas — ${offer.wageSharePct}% do salário pagos + ${formatCurrencyBRL(offer.loanFee)}.`;

  const loanPost = buildLoanSocialPost({
    day: state.currentDay,
    club: userClub,
    player: target,
    destinationName: offer.fromClubName,
    destinationShort: offer.fromClubShort,
    weeks: offer.weeks,
    tierLabel: offer.tierLabel,
    offerId: offer.id,
  });

  return {
    message: msg,
    state: {
      ...state,
      clubs,
      loans: [persistedLoan, ...(state.loans ?? [])],
      loanOffers: (state.loanOffers ?? []).filter((o) => o.playerId !== target.id),
      finances:
        offer.loanFee > 0
          ? [
              {
                id: `fin-loan-${state.currentDay}-${target.id}`,
                day: state.currentDay,
                label: `Taxa de empréstimo: ${target.shortName} → ${offer.fromClubShort}`,
                amount: offer.loanFee,
                category: 'transferencia' as const,
              },
              ...state.finances,
            ].slice(0, 60)
          : state.finances,
      news: [
        {
          id: `news-loan-acc-${state.currentDay}-${target.id}`,
          day: state.currentDay,
          category: 'transferencias' as const,
          title: `${target.shortName} emprestado ao ${offer.fromClubName}`,
          body: msg,
          read: false,
        },
        ...state.news,
      ].slice(0, 40),
      socialFeed: prependSocialPosts(state.socialFeed, [loanPost]),
      playerHistory: recordPlayerTransferHistory(state.playerHistory, {
        player: target,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: userClub.name,
        toClub: offer.fromClubName,
        fee: offer.loanFee,
        kind: 'loan',
      }),
      lastAiReasons: [msg],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function rejectLoanOffer(state: GameState, offerId: string): GameState {
  const offer = (state.loanOffers ?? []).find((o) => o.id === offerId);
  if (!offer) return state;
  return {
    ...state,
    loanOffers: (state.loanOffers ?? []).filter((o) => o.id !== offerId),
    lastAiReasons: [`Proposta do ${offer.fromClubName} por ${offer.playerName} recusada.`],
    updatedAt: new Date().toISOString(),
  };
}

export {
  acceptMidSeasonManagerJob,
  applyForManagerJob,
  completeManagerInterview,
  declineManagerJobOffer,
  refreshMidSeasonJobMarket,
};

export function negotiateTransferOffer(
  state: GameState,
  params: {
    clubId: string;
    playerId: string;
    offerAmount: number;
    /** Novo contrato em basis points; sellOnPct permanece para carregar chamadas antigas. */
    sellOnRateBps?: number;
    sellOnPct?: 0 | 10 | 15;
    releaseClauseAmount: number;
    installmentCount?: 0 | 2 | 3;
    installmentTotal?: number;
    appearanceBonusAmount?: number;
    appearanceBonusMatches?: number;
    swapPlayerId?: string | null;
  }
): { state: GameState; outcome: 'accepted' | 'counter' | 'rejected'; message: string } {
  const windowError = transferWindowClosedError(state.currentDay);
  if (windowError) {
    return { state, outcome: 'rejected', message: windowError };
  }
  const userClub = getUserClub(state);
  const sellerClub = state.clubs.find((c) => c.id === params.clubId);
  const player = sellerClub?.players.find((p) => p.id === params.playerId);
  if (!sellerClub || !player) {
    return { state, outcome: 'rejected', message: 'Atleta ou clube indisponível.' };
  }

  const prestigeEval = evaluateClubPrestigeForSigning(state, player, sellerClub);
  if (!prestigeEval.allowed) {
    const prevSession =
      state.transferSession &&
      state.transferSession.clubId === params.clubId &&
      state.transferSession.playerId === params.playerId
        ? state.transferSession
        : null;
    const msg = prestigeEval.reasons[0];
    return {
      outcome: 'rejected',
      message: msg,
      state: {
        ...state,
        transferSession: {
          clubId: params.clubId,
          playerId: params.playerId,
          round: (prevSession?.round ?? 0) + 1,
          offerAmount: params.offerAmount,
          sellOnPct: params.sellOnPct,
          sellOnRateBps: params.sellOnRateBps ?? (params.sellOnPct ?? 0) * 100,
          releaseClauseAmount: params.releaseClauseAmount,
          patience: 0,
          counterOffer: null,
          lastReasons: prestigeEval.reasons,
          status: 'rejected',
        },
        lastAiReasons: prestigeEval.reasons,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const rivalry = evaluateRivalryTransferFriction({
    buyerClub: userClub,
    sellerClub,
    player,
    dealKind: 'transfer',
  });
  if (!rivalry.allowed) {
    const prevSession =
      state.transferSession &&
      state.transferSession.clubId === params.clubId &&
      state.transferSession.playerId === params.playerId
        ? state.transferSession
        : null;
    const msg = rivalry.reason ?? `${sellerClub.shortName} recusou negociar ${player.name} com rival direto.`;
    return {
      outcome: 'rejected',
      message: msg,
      state: {
        ...state,
        transferSession: {
          clubId: params.clubId,
          playerId: params.playerId,
          round: (prevSession?.round ?? 0) + 1,
          offerAmount: params.offerAmount,
          sellOnPct: params.sellOnPct,
          sellOnRateBps: params.sellOnRateBps ?? (params.sellOnPct ?? 0) * 100,
          releaseClauseAmount: params.releaseClauseAmount,
          patience: 0,
          counterOffer: null,
          lastReasons: [msg],
          status: 'rejected',
        },
        lastAiReasons: [msg],
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const releaseClauseAmount = !DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release || params.releaseClauseAmount === 0
    ? undefined
    : validReleaseClauseAmount(params.releaseClauseAmount);
  const sellOnRateBps = params.sellOnRateBps ?? (params.sellOnPct ?? 0) * 100;
  const installmentCount = params.installmentCount ?? 0;
  const installmentTotal = installmentCount > 0 ? Math.max(0, Math.round(params.installmentTotal ?? 0)) : 0;
  const appearanceBonusAmount = Math.max(0, Math.round(params.appearanceBonusAmount ?? 0));
  const appearanceBonusMatches = appearanceBonusAmount > 0 ? Math.max(5, Math.round(params.appearanceBonusMatches ?? 15)) : 0;

  const swapEval = evaluateSwapPlayerForClub(userClub, params.swapPlayerId);
  if (swapEval.error) {
    return { state, outcome: 'rejected', message: swapEval.error };
  }

  if (
    !Number.isSafeInteger(params.offerAmount) ||
    params.offerAmount < 0 ||
    (params.offerAmount === 0 && swapEval.creditValue === 0 && installmentTotal === 0) ||
    !Number.isSafeInteger(sellOnRateBps) ||
    !DEFAULT_TRANSFER_CLAUSE_CONFIG.allowedSellOnRatesBps.includes(sellOnRateBps) ||
    !DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.sell_on ||
    (params.releaseClauseAmount !== 0 && releaseClauseAmount === undefined) ||
    (!DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release && params.releaseClauseAmount !== 0)
  ) {
    return { state, outcome: 'rejected', message: 'Os termos da proposta são inválidos.' };
  }

  const prev =
    state.transferSession &&
    state.transferSession.clubId === params.clubId &&
    state.transferSession.playerId === params.playerId &&
    state.transferSession.status === 'open'
      ? state.transferSession
      : null;

  const round = prev ? prev.round + 1 : 1;
  // A venda futura é considerada na avaliação, mas só se torna obrigação após o aceite.
  const olheiro = userClub.staff?.find((s) => s.role === 'olheiro');
  const scoutBonusMult = olheiro && olheiro.rating >= 75 ? 1.05 : 1.0;
  const sellOnMult = 1 + (sellOnRateBps / 100) * 0.008;
  const structuredEval = evaluateStructuredOfferValue({
    upfrontCash: params.offerAmount,
    installmentCount,
    installmentTotal,
    appearanceBonusAmount,
    swapCreditValue: swapEval.creditValue,
  });
  const effectiveOffer = Math.round(
    structuredEval.effectiveOfferValue * sellOnMult * scoutBonusMult
  );
  const immediateCashNeeded = structuredEval.immediateCashOutlay;

  if (userClub.budget < immediateCashNeeded) {
    const msg = `Saldo em caixa (${formatCurrencyBRL(userClub.budget)}) insuficiente para a entrada à vista de ${formatCurrencyBRL(immediateCashNeeded)}.`;
    return {
      state: { ...state, lastAiReasons: [msg] },
      outcome: 'rejected',
      message: msg,
    };
  }

  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const buyerRank = standings.findIndex((s) => s.clubId === userClub.id) + 1 || 10;

  const effectiveNegVal = Math.round(
    Math.max(
      player.marketValue,
      computeRealisticMarketValue({
        overall: player.overall,
        age: player.age,
        potential: player.potential,
        isYouth: player.isYouthProspect,
      })
    ) * rivalry.askingMultiplier
  );

  const evalRes = evaluateTransferNegotiation({
    buyerClub: { ...userClub, budget: Math.max(userClub.budget, effectiveOffer) } as unknown as SimClub,
    buyerRank,
    sellerClub: sellerClub as unknown as SimClub,
    player: { ...player, marketValue: effectiveNegVal } as unknown as SimPlayer,
    offerAmount: effectiveOffer,
    promisedRole: 'Titular',
    round,
  });

  if (evalRes.value.outcome === 'accepted') {
    const transferId = makeTransferSettlementId(state.currentDay, player.id, sellerClub.id, userClub.id);
    const totalFeeForRecords = params.offerAmount + installmentTotal + swapEval.creditValue;
    const settlement = settleSellOnTransfer({
      player,
      sellerClubId: sellerClub.id,
      buyerClubId: userClub.id,
      transferFee: params.offerAmount + installmentTotal,
      transferId,
      day: state.currentDay,
      clubs: state.clubs,
      finances: state.finances,
    });
    const sellOn = sellOnRateBps > 0 && DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.sell_on
      ? {
          beneficiaryClubId: sellerClub.id,
          baseAmount: params.offerAmount + installmentTotal,
          rateBps: sellOnRateBps,
          trigger: 'permanent_transfer' as const,
          status: 'pending' as const,
        }
      : settlement.player.contractClauses?.sellOn;
    const contractClauses = {
      version: 1 as const,
      ...(releaseClauseAmount === undefined ? {} : { releaseClauseAmount }),
      ...(sellOn === undefined ? {} : { sellOn }),
    };
    const incomingPlayer: Player = {
      ...settlement.player,
      weeklyWage: Math.round(
        evalRes.value.proposedWage * prestigeEval.wageMultiplier * rivalry.wageMultiplier
      ),
      morale: 88,
      status: 'active',
      contractClauses,
    };
    const swappedOut = swapEval.player;
    let negAffectedNames: string[] = [];
    const clubs = settlement.clubs.map((c) => {
      if (c.id === state.userClubId) {
        const basePlayers = swappedOut
          ? c.players.filter((p) => p.id !== swappedOut.id)
          : c.players;
        const reaction = applyDirectCompetitorReaction(basePlayers, incomingPlayer);
        negAffectedNames = reaction.affectedNames;
        const nextPlayers = [...reaction.players, incomingPlayer];
        const nextStarting =
          swappedOut && c.startingIds.includes(swappedOut.id)
            ? pickBestLineup(nextPlayers, c.formation)
            : c.startingIds;
        return {
          ...c,
          budget: c.budget - immediateCashNeeded,
          players: nextPlayers,
          startingIds: nextStarting,
        };
      }
      if (c.id === sellerClub.id) {
        const remaining = c.players.filter((p) => p.id !== player.id);
        const withSwap = swappedOut
          ? [...remaining, { ...swappedOut, morale: 78, status: 'active' as const }]
          : remaining;
        return {
          ...c,
          budget: c.budget + immediateCashNeeded,
          players: withSwap,
          startingIds: c.startingIds.includes(player.id)
            ? pickBestLineup(withSwap, c.formation)
            : c.startingIds,
        };
      }
      return c;
    });

    const newInstallments = buildInstallmentSchedule({
      transferId,
      playerName: player.name,
      payerClubId: userClub.id,
      receiverClubId: sellerClub.id,
      installmentCount,
      installmentTotal,
      currentDay: state.currentDay,
      seasonYear: state.seasonYear,
    });
    const newBonus = buildAppearanceBonusRecord({
      transferId,
      player: incomingPlayer,
      payerClubId: userClub.id,
      receiverClubId: sellerClub.id,
      amount: appearanceBonusAmount,
      targetMatches: appearanceBonusMatches,
    });

    const dealParts: string[] = [`${formatCurrencyBRL(immediateCashNeeded)} à vista`];
    if (installmentCount > 0 && installmentTotal > 0) {
      dealParts.push(`${installmentCount}× (${formatCurrencyBRL(installmentTotal)})`);
    }
    if (appearanceBonusAmount > 0) {
      dealParts.push(`bônus ${formatCurrencyBRL(appearanceBonusAmount)}/${appearanceBonusMatches}j`);
    }
    if (swappedOut) {
      dealParts.push(`troca por ${swappedOut.shortName}`);
    }
    const msg = `Acordo fechado! ${player.name} assina com o ${userClub.shortName} (${dealParts.join(' + ')}).`;

    let nextPlayerHistory = recordPlayerTransferHistory(state.playerHistory, {
      player,
      season: state.seasonYear,
      day: state.currentDay,
      fromClub: sellerClub.name,
      toClub: userClub.name,
      fee: totalFeeForRecords,
      kind: 'transfer',
    });
    if (swappedOut) {
      nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
        player: swappedOut,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: userClub.name,
        toClub: sellerClub.name,
        fee: swapEval.creditValue,
        kind: 'transfer',
      });
    }

    const nextMemory = appendWorldMemory(state.worldMemory, {
      id: `mem-neg-${state.seasonYear}-d${state.currentDay}-${player.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'transfer',
      clubId: userClub.id,
      playerId: player.id,
      summary: `${userClub.shortName} fechou negociação por ${player.name} (${sellerClub.shortName}).`,
    });
    const finalReasons =
      negAffectedNames.length > 0
        ? [...evalRes.reasons, `Concorrência no setor mexeu com: ${negAffectedNames.join(', ')}.`]
        : evalRes.reasons;

    return {
      outcome: 'accepted',
      message: msg,
      state: {
        ...state,
        clubs,
        transferSession: null,
        transferNegotiation: null,
        pendingInstallments: [...(state.pendingInstallments ?? []), ...newInstallments],
        appearanceBonuses: newBonus
          ? [...(state.appearanceBonuses ?? []), newBonus]
          : state.appearanceBonuses ?? [],
        finances: [
          {
            id: `fin-neg-${transferId}`,
            day: state.currentDay,
            label: swappedOut
              ? `Contratação de ${player.name} + troca ${swappedOut.shortName} (${sellerClub.shortName})`
              : `Contratação de ${player.name} (${sellerClub.shortName})`,
            amount: -immediateCashNeeded,
            clubId: userClub.id,
            sourceRef: transferId,
            category: 'transferencia' as const,
          },
          ...settlement.finances,
        ].slice(0, 60),
        news: prependCareerNews(state.news, [
          buildBuyNews({
            day: state.currentDay,
            season: state.seasonYear,
            buyer: clubs.find((club) => club.id === state.userClubId) ?? userClub,
            sellerName: sellerClub.shortName,
            player,
            fee: immediateCashNeeded,
            extra: msg,
          }),
        ]),
        socialFeed: prependSocialPosts(
          state.socialFeed,
          buildSigningSocialPosts({
            day: state.currentDay,
            club: userClub,
            player,
            kind: 'compra',
            fee: immediateCashNeeded,
            state: { ...state, clubs },
          })
        ),
        playerHistory: nextPlayerHistory,
        worldMemory: nextMemory,
        lastAiReasons: finalReasons,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const prevPatience = prev?.patience ?? 88;
  const patienceDrop = evalRes.value.outcome === 'counter' ? 24 : 45;
  const nextPatience = Math.max(0, prevPatience - patienceDrop);
  const closed = nextPatience <= 0 || round >= 3 || evalRes.value.outcome === 'rejected';
  const msg = evalRes.reasons[0] ?? `${sellerClub.shortName} apresentou contraproposta.`;

  return {
    outcome: closed ? 'rejected' : 'counter',
    message: msg,
    state: {
      ...state,
      transferSession: {
        clubId: params.clubId,
        playerId: params.playerId,
        round,
        offerAmount: params.offerAmount,
        sellOnPct: params.sellOnPct,
        sellOnRateBps,
        releaseClauseAmount: params.releaseClauseAmount,
        patience: nextPatience,
        counterOffer: evalRes.value.counterOffer,
        lastReasons: evalRes.reasons,
        status: closed ? 'rejected' : 'open',
      },
      lastAiReasons: evalRes.reasons,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function scoutNewYouthProspect(
  state: GameState
): { state: GameState; error?: string } {
  const userClub = getUserClub(state);
  if (userClub.youthAcademy.length >= 9) {
    return { state, error: 'Sub-20 atingiu capacidade máxima de 9 observados. Promova ou aguarde.' };
  }
  const cost = 280_000;
  if (userClub.budget < cost) {
    return { state, error: `Caixa insuficiente (${formatCurrencyBRL(cost)} para peneira regional).` };
  }
  const youthCoord = userClub.staff?.find((s) => s.role === 'base');
  const facYouth = userClub.facilities?.youthLevel ?? 2;
  const bonus = Math.round(((youthCoord?.rating ?? 70) - 68) * 0.22 + facYouth * 1.3);
  const rng = () => createSeededRng(state.currentDay * 131 + userClub.youthAcademy.length * 19 + 7).next();
  const positions: Array<'GK' | 'CB' | 'LB' | 'RB' | 'DM' | 'CM' | 'AM' | 'LW' | 'RW' | 'ST'> = [
    'ST', 'CM', 'CB', 'LW', 'AM', 'GK', 'RB',
  ];
  const pos = positions[Math.floor(rng() * positions.length)];
  const baseTarget = Math.min(76, (userClub.reputation - 14) + bonus);
  const usedNames = reserveAllPrivateRealCatalogNames(new Set<string>());
  for (const club of state.clubs) {
    for (const p of club.players) usedNames.add(p.name);
    for (const p of club.youthAcademy ?? []) usedNames.add(p.name);
  }
  for (const p of state.freeAgents) usedNames.add(p.name);

  const prospectSeq = userClub.youthAcademy.length + state.promotedYouthCount + 1;
  const newProspect: Player = {
    ...buildGeneratedPlayer(
      `${userClub.id}-y-${state.seasonYear}-d${state.currentDay}-${prospectSeq}`,
      pos,
      baseTarget,
      rng,
      usedNames,
      {
        isYouth: true,
        squadRole: 'Jovem',
        club: {
          id: userClub.id,
          name: userClub.name,
          shortName: userClub.shortName,
          city: userClub.city,
          state: userClub.state,
          country: userClub.country,
          reputation: userClub.reputation,
          formation: userClub.formation,
        },
      }
    ),
    contractYears: 3,
    weeklyWage: 2400,
  };

  const clubs = state.clubs.map((c) =>
    c.id === state.userClubId
      ? { ...c, budget: c.budget - cost, youthAcademy: [newProspect, ...c.youthAcademy] }
      : c
  );

  return {
    state: {
      ...state,
      clubs,
      finances: [
        {
          id: `fin-scout-youth-${state.seasonYear}-d${state.currentDay}-${prospectSeq}-${state.finances.length + 1}`,
          day: state.currentDay,
          label: `Peneira e captação Sub-20 (${newProspect.shortName})`,
          amount: -cost,
          category: 'base' as const,
        },
        ...state.finances,
      ].slice(0, 60),
      lastAiReasons: [`Novo talento encontrado: ${newProspect.name} (${newProspect.position}, POT ${academyPotentialLabel(newProspect, userClub)}).`],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function commitLiveUserMatchResult(
  state: GameState,
  userMatchResult: ReturnType<typeof mapSimResultToLegacy>,
  seed?: number,
  aiDifficultyMult = 1
): GameState {
  const resolvedSeed =
    seed ??
    hashDeterministic(`${state.saveId}:${state.seasonYear}:${state.currentDay}:${userMatchResult.fixture.id}`);
  const nextUserFix = getNextUserFixture(state);
  if (!nextUserFix) return state;

  const targetDay = Math.max(state.currentDay, nextUserFix.day);
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const seeded = createSeededRng(resolvedSeed);
  const resultsByFixtureId = new Map<string, ReturnType<typeof mapSimResultToLegacy>>();

  const liveHome = clubMap.get(userMatchResult.fixture.homeClubId);
  const liveAway = clubMap.get(userMatchResult.fixture.awayClubId);
  const resolvedUserResult =
    liveHome && liveAway
      ? resolveKnockoutDrawOnResult(
          userMatchResult,
          liveHome,
          liveAway,
          state.competitions,
          seeded
        )
      : userMatchResult;

  resultsByFixtureId.set(resolvedUserResult.fixture.id, resolvedUserResult);

  for (const fix of state.fixtures) {
    if (fix.day > targetDay || fix.played || fix.id === resolvedUserResult.fixture.id) continue;
    const home = clubMap.get(fix.homeClubId);
    const away = clubMap.get(fix.awayClubId);
    if (!home || !away) continue;
    const scaledHome =
      aiDifficultyMult > 1 ? { ...home, cohesion: Math.min(99, (home.cohesion ?? 78) + Math.round((aiDifficultyMult - 1) * 40)) } : home;
    const scaledAway =
      aiDifficultyMult > 1 ? { ...away, cohesion: Math.min(99, (away.cohesion ?? 78) + Math.round((aiDifficultyMult - 1) * 40)) } : away;
    const raw = simulateMatch(fix, scaledHome, scaledAway, () => seeded.next(), state.userClubId);
    resultsByFixtureId.set(
      fix.id,
      resolveKnockoutDrawOnResult(raw, home, away, state.competitions, seeded)
    );
  }

  return applySimulatedRoundResults(
    { ...state, currentDay: targetDay },
    targetDay,
    nextUserFix,
    resultsByFixtureId,
    () => seeded.next()
  );
}

function replaceYearSuffix(id: string, nextYear: number): string {
  return /\d{4}$/.test(id) ? id.replace(/\d{4}$/, String(nextYear)) : id;
}

function getLeaguePromotionRelegationSummary(state: GameState) {
  const comps = state.competitions ?? [];
  const leagueComps = comps
    .filter((c) => c.type === 'league')
    .sort((a, b) => (a.tier ?? getLeagueTierFromId(a.id)) - (b.tier ?? getLeagueTierFromId(b.id)));

  const clubById = new Map(state.clubs.map((c) => [c.id, c]));
  const inferLeaguePyramidKey = (lg: (typeof leagueComps)[number]): string => {
    const idLower = lg.id.toLowerCase();
    if (/^(?:real-)?br-serie-[abcd]/.test(idLower)) return 'brasil';
    const counts = new Map<string, number>();
    for (const cid of lg.clubIds) {
      const country = clubById.get(cid)?.country?.trim().toLowerCase();
      if (country) counts.set(country, (counts.get(country) ?? 0) + 1);
    }
    let dominant = '';
    let bestCount = -1;
    for (const [k, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        dominant = k;
      }
    }
    if (dominant) return dominant;
    return idLower.replace(/-\d{4}$/, '');
  };

  const leaguesByPyramid = new Map<string, typeof leagueComps>();
  for (const lg of leagueComps) {
    const key = inferLeaguePyramidKey(lg);
    const list = leaguesByPyramid.get(key) ?? [];
    list.push(lg);
    leaguesByPyramid.set(key, list);
  }
  for (const list of leaguesByPyramid.values()) {
    list.sort((a, b) => (a.tier ?? getLeagueTierFromId(a.id)) - (b.tier ?? getLeagueTierFromId(b.id)));
  }

  const userClub = clubById.get(state.userClubId);
  const userPyramidKey = userClub?.country?.trim().toLowerCase() || 'brasil';
  const primaryPyramid =
    leaguesByPyramid.get(userPyramidKey) ??
    leaguesByPyramid.get('brasil') ??
    leagueComps;
  const serieAComp = primaryPyramid.find((c) => (c.tier ?? getLeagueTierFromId(c.id)) === 1);
  const serieBComp = primaryPyramid.find((c) => (c.tier ?? getLeagueTierFromId(c.id)) === 2);

  const tableByCompId = new Map<string, ReturnType<typeof computeStandings>>();
  for (const lg of leagueComps) {
    tableByCompId.set(lg.id, computeStandings(state.clubs, state.fixtures, lg.id, comps));
  }

  const serieATable = serieAComp ? (tableByCompId.get(serieAComp.id) ?? []) : [];
  const serieBTable = serieBComp ? (tableByCompId.get(serieBComp.id) ?? []) : [];

  const promotedIds = new Set<string>();
  const relegatedIds = new Set<string>();
  const promotedToCompId = new Map<string, string>();
  const relegatedToCompId = new Map<string, string>();
  const promotedToLabel = new Map<string, string>();
  const relegatedToLabel = new Map<string, string>();

  const pairSummaries: Array<{
    upperShort: string;
    lowerShort: string;
    promotedNames: string[];
    relegatedNames: string[];
  }> = [];

  // Only swap promotion/relegation between consecutive tiers inside the SAME country pyramid
  for (const pyramidLeagues of leaguesByPyramid.values()) {
    for (let i = 0; i < pyramidLeagues.length - 1; i++) {
      const upperComp = pyramidLeagues[i];
      const lowerComp = pyramidLeagues[i + 1];
      const upperTier = upperComp.tier ?? getLeagueTierFromId(upperComp.id);
      const lowerTier = lowerComp.tier ?? getLeagueTierFromId(lowerComp.id);
      if (lowerTier !== upperTier + 1) continue;

      const upperTable = tableByCompId.get(upperComp.id) ?? [];
      const lowerTable = tableByCompId.get(lowerComp.id) ?? [];
      const configuredSwap = Math.min(
        upperComp.rules?.relegatedCount ?? 4,
        lowerComp.rules?.promotedCount ?? 4
      );
      const swap = Math.min(
        configuredSwap > 0 ? configuredSwap : 4,
        Math.floor(upperTable.length / 3),
        Math.floor(lowerTable.length / 3)
      );
      if (swap <= 0) continue;

      const upperShort = upperComp.shortName ?? getLeagueShortNameForTier(upperTier as 1 | 2 | 3 | 4);
      const lowerShort = lowerComp.shortName ?? getLeagueShortNameForTier(lowerTier as 1 | 2 | 3 | 4);
      const relRows = upperTable.slice(upperTable.length - swap);
      const promRows = lowerTable.slice(0, swap);

      for (const r of relRows) {
        relegatedIds.add(r.clubId);
        relegatedToCompId.set(r.clubId, lowerComp.id);
        relegatedToLabel.set(r.clubId, lowerShort);
      }
      for (const r of promRows) {
        promotedIds.add(r.clubId);
        promotedToCompId.set(r.clubId, upperComp.id);
        promotedToLabel.set(r.clubId, upperShort);
      }

      pairSummaries.push({
        upperShort,
        lowerShort,
        promotedNames: promRows.map((r) => r.clubName),
        relegatedNames: relRows.map((r) => r.clubName),
      });
    }
  }

  // Backward-compatible top-pair fields (Série A <-> Série B) + full pyramid maps
  const topSwap =
    serieAComp && serieBComp
      ? Math.min(4, Math.floor(serieATable.length / 4), Math.floor(serieBTable.length / 3))
      : 0;
  const topRelegatedRows = topSwap > 0 ? serieATable.slice(serieATable.length - topSwap) : [];
  const topPromotedRows = topSwap > 0 ? serieBTable.slice(0, topSwap) : [];

  return {
    leagueComps,
    tableByCompId,
    serieAComp,
    serieBComp,
    serieATable,
    serieBTable,
    swapCount: topSwap,
    promotedIds,
    relegatedIds,
    promotedToCompId,
    relegatedToCompId,
    promotedToLabel,
    relegatedToLabel,
    pairSummaries,
    relegatedClubNames: topRelegatedRows.map((r) => r.clubName),
    promotedClubNames: topPromotedRows.map((r) => r.clubName),
  };
}

export function computeSeasonAwardsSummary(state: GameState) {
  const standings = computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const userRank = Math.max(1, standings.findIndex((s) => s.clubId === state.userClubId) + 1);
  const leagueClubIds = new Set(standings.map((s) => s.clubId));
  const leagueClubs =
    leagueClubIds.size > 0
      ? state.clubs.filter((c) => leagueClubIds.has(c.id))
      : state.clubs;
  const allPlayers = leagueClubs.flatMap((c) =>
    c.players.map((p) => ({ player: p, club: c }))
  );
  const topScorer = [...allPlayers].sort((a, b) => b.player.goals - a.player.goals)[0];
  const topAssist = [...allPlayers].sort((a, b) => b.player.assists - a.player.assists)[0];
  const revelation =
    [...allPlayers]
      .filter((x) => x.player.age <= 21)
      .sort((a, b) => b.player.averageRating - a.player.averageRating)[0] ?? topScorer;

  const divSummary = getLeaguePromotionRelegationSummary(state);
  const userPromoted = divSummary.promotedIds.has(state.userClubId);
  const userRelegated = divSummary.relegatedIds.has(state.userClubId);
  const promotedDestLabel = divSummary.promotedToLabel.get(state.userClubId) ?? 'Série A';
  const relegatedDestLabel = divSummary.relegatedToLabel.get(state.userClubId) ?? 'Série B';

  const leagueTier = getLeagueTierFromId(state.leagueId);
  const basePrize =
    leagueTier === 1
      ? 18_000_000
      : leagueTier === 2
        ? 7_500_000
        : leagueTier === 3
          ? 2_800_000
          : 1_200_000;
  const rankFactor = Math.max(0.25, 1.35 - (userRank - 1) * 0.06);
  const prizeMoney = Math.round(basePrize * rankFactor);

  const statusBanner =
    userRank === 1
      ? `Campeão da ${state.leagueName}!${userPromoted ? ` Acesso garantido à ${promotedDestLabel}!` : ''}`
      : userPromoted
        ? `Acesso histórico garantido para a ${promotedDestLabel} ${state.seasonYear + 1}!`
        : userRelegated
          ? `Rebaixamento confirmado para a ${relegatedDestLabel} ${state.seasonYear + 1}. Hora de reconstruir.`
          : userRank <= 4
            ? 'Classificação histórica ao G4!'
            : 'Campanha concluída com permanência assegurada.';

  return {
    topScorerName: topScorer?.player.name ?? 'Artilheiro',
    topScorerGoals: topScorer?.player.goals ?? 0,
    topAssistName: topAssist?.player.name ?? 'Garçom',
    topAssistCount: topAssist?.player.assists ?? 0,
    revelationName: revelation?.player.name ?? 'Jovem Destaque',
    revelationClub: revelation?.club.shortName ?? '',
    prizeMoney,
    userFinalRank: userRank,
    statusBanner,
    championClubName: standings[0]?.clubName,
    promotedClubNames: divSummary.promotedClubNames,
    relegatedClubNames: divSummary.relegatedClubNames,
    userPromoted,
    userRelegated,
  };
}

export function startNextSeason(state: GameState, newClubId?: string): GameState {
  // Ensure any remaining AI league/cup matches from the closing season are completed before calculating promotion/relegation
  let closingState = state;
  const closeRng = createSeededRng(state.seasonYear * 9973 + state.currentDay);
  for (let pass = 0; pass < 4; pass++) {
    const unplayedRemaining = closingState.fixtures.filter((f) => !f.played);
    if (unplayedRemaining.length === 0) break;
    const batch = simulateBatchAiFixtures(
      unplayedRemaining,
      closingState.clubs,
      closingState.competitions,
      closeRng,
      closingState.userClubId
    );
    const impacted = applyMatchImpactOnClubs(
      closingState.clubs,
      closingState.fixtures,
      batch,
      closingState.userClubId
    );
    if (closingState.competitions && closingState.competitions.length > 0) {
      const adv = advanceCompetitionStages({
        clubs: impacted.clubs,
        fixtures: impacted.fixtures,
        competitions: closingState.competitions,
        userClubId: closingState.userClubId,
        currentDay: closingState.currentDay,
        seasonYear: closingState.seasonYear,
        finances: closingState.finances,
        news: closingState.news,
        trophies: closingState.trophies ?? [],
      });
      closingState = {
        ...closingState,
        clubs: adv.clubs,
        fixtures: adv.fixtures,
        competitions: adv.competitions,
        finances: adv.finances,
        news: adv.news,
        trophies: adv.trophies,
      };
    } else {
      closingState = {
        ...closingState,
        clubs: impacted.clubs,
        fixtures: impacted.fixtures,
      };
    }
  }

  closingState = {
    ...closingState,
    objectives: evaluateBoardObjectives(closingState, { isSeasonEnd: true }),
  };

  const awards = closingState.seasonAwards ?? computeSeasonAwardsSummary(closingState);
  const divSummary = getLeaguePromotionRelegationSummary(closingState);
  const seasonSnapshot = snapshotSeasonHistoryBeforeRollover({
    state: closingState,
    promotedIds: divSummary.promotedIds,
    relegatedIds: divSummary.relegatedIds,
  });
  const nextYear = closingState.seasonYear + 1;
  const targetClubId = newClubId ?? closingState.userClubId;

  const existingLeagues = (closingState.competitions ?? []).filter((c) => c.type === 'league');
  const nextLeagueIdMap = new Map<string, string>();
  for (const lg of existingLeagues) {
    nextLeagueIdMap.set(lg.id, replaceYearSuffix(lg.id, nextYear));
  }

  const rankByClubId = new Map<string, { rank: number; tier: 1 | 2 | 3 | 4 }>();
  for (const lg of divSummary.leagueComps) {
    const lgTier = (lg.tier ?? getLeagueTierFromId(lg.id)) as 1 | 2 | 3 | 4;
    const table = divSummary.tableByCompId.get(lg.id) ?? [];
    table.forEach((row, idx) => {
      rankByClubId.set(row.clubId, { rank: idx + 1, tier: lgTier });
    });
  }

  const clubs = closingState.clubs.map((c) => {
    const isOldUser = c.id === closingState.userClubId;
    const isPromoted = divSummary.promotedIds.has(c.id);
    const isRelegated = divSummary.relegatedIds.has(c.id);

    let nextLeagueId = nextLeagueIdMap.get(c.leagueId) ?? replaceYearSuffix(c.leagueId, nextYear);
    const promTargetOldId = divSummary.promotedToCompId.get(c.id);
    const relTargetOldId = divSummary.relegatedToCompId.get(c.id);
    if (isPromoted && promTargetOldId) {
      nextLeagueId = nextLeagueIdMap.get(promTargetOldId) ?? replaceYearSuffix(promTargetOldId, nextYear);
    } else if (isRelegated && relTargetOldId) {
      nextLeagueId = nextLeagueIdMap.get(relTargetOldId) ?? replaceYearSuffix(relTargetOldId, nextYear);
    }

    const rankInfo = rankByClubId.get(c.id);
    const clubTier = rankInfo?.tier ?? getLeagueTierFromId(c.leagueId);
    const tierBasePrize =
      clubTier === 1
        ? 18_000_000
        : clubTier === 2
          ? 7_500_000
          : clubTier === 3
            ? 2_800_000
            : 1_200_000;
    const leaguePrize = isOldUser
      ? awards.prizeMoney
      : Math.round(
          tierBasePrize *
            Math.max(0.25, 1.35 - ((rankInfo?.rank ?? 10) - 1) * 0.06)
        );

    let nextReputation = c.reputation;
    let nextFanBase = c.fanBase;
    let nextWeeklyWageBudget = c.weeklyWageBudget;
    let nextSponsor = c.sponsor ? { ...c.sponsor } : undefined;
    let nextTier = c.tier;

    if (isPromoted) {
      nextReputation = Math.min(92, c.reputation + 3);
      nextFanBase = Math.min(96, c.fanBase + 4);
      nextWeeklyWageBudget = Math.round(c.weeklyWageBudget * 1.32);
      if (nextSponsor) {
        nextSponsor.monthlyIncome = Math.round(nextSponsor.monthlyIncome * 1.45);
        nextSponsor.remainingMonths = Math.max(12, nextSponsor.remainingMonths);
      }
      nextTier = nextReputation >= 78 ? 'grande' : 'medio';
    } else if (isRelegated) {
      nextReputation = Math.max(58, c.reputation - 3);
      nextFanBase = Math.max(45, c.fanBase - 4);
      nextWeeklyWageBudget = Math.round(c.weeklyWageBudget * 0.78);
      if (nextSponsor) {
        nextSponsor.monthlyIncome = Math.round(nextSponsor.monthlyIncome * 0.68);
        nextSponsor.remainingMonths = Math.max(12, nextSponsor.remainingMonths);
      }
      nextTier = nextReputation >= 71 ? 'medio' : 'pequeno';
    } else if (nextSponsor) {
      nextSponsor.remainingMonths = Math.max(12, nextSponsor.remainingMonths);
    }

    return {
      ...c,
      leagueId: nextLeagueId,
      reputation: nextReputation,
      fanBase: nextFanBase,
      weeklyWageBudget: nextWeeklyWageBudget,
      sponsor: nextSponsor,
      tier: nextTier,
      budget: c.budget + leaguePrize,
      consecutiveWins: 0,
      consecutiveLosses: 0,
    };
  });

  const pendingPreContractPlayerIds = new Set(
    (closingState.pendingPreContracts ?? [])
      .filter((pc) => !pc.settled)
      .map((pc) => pc.playerId)
  );
  const activeLoanPlayerIds = new Set(
    (closingState.loans ?? [])
      .filter((l) => l.weeksRemaining > 0)
      .map((l) => l.playerId)
  );
  const playerRollover = rolloverCareerPlayers({
    clubs,
    freeAgents: closingState.freeAgents ?? [],
    nextYear,
    seed: nextYear * 9176 + closingState.clubs.length,
    pendingPreContractPlayerIds,
    activeLoanPlayerIds,
  });
  const clubsAfterPlayers = playerRollover.clubs;
  const retiredIds = new Set(playerRollover.retiredPlayerIds);

  // Reconcile active loans across season rollover: prune retired/missing loanees, age external snapshots,
  // and rebase buyOptionDeadlineDay because currentDay resets to 1 in the new season.
  const clubIdsAfterRollover = new Set(clubsAfterPlayers.map((c) => c.id));
  const clubPlayerOwnerAfterRollover = new Map<string, string>();
  for (const c of clubsAfterPlayers) {
    for (const p of c.players) clubPlayerOwnerAfterRollover.set(p.id, c.id);
  }
  const rolledLoans = (closingState.loans ?? []).flatMap((rawLoan) => {
    if (rawLoan.weeksRemaining <= 0) return [];
    if (retiredIds.has(rawLoan.playerId)) return [];
    if (!clubIdsAfterRollover.has(rawLoan.fromClubId)) return [];

    const isDomesticDestination = clubIdsAfterRollover.has(rawLoan.toClubId);
    if (isDomesticDestination) {
      if (clubPlayerOwnerAfterRollover.get(rawLoan.playerId) !== rawLoan.toClubId) {
        return [];
      }
    } else {
      const snapLoan = rawLoan as typeof rawLoan & { playerSnapshot?: Player };
      if (snapLoan.playerSnapshot) {
        const nextAge = snapLoan.playerSnapshot.age + 1;
        if (nextAge >= 38) return [];
        snapLoan.playerSnapshot = { ...snapLoan.playerSnapshot, age: nextAge };
      }
    }

    let buyOptionDeadlineDay = rawLoan.buyOptionDeadlineDay;
    let buyOptionStatus = rawLoan.buyOptionStatus;
    if (typeof buyOptionDeadlineDay === 'number' && Number.isFinite(buyOptionDeadlineDay)) {
      const remainingDays = buyOptionDeadlineDay - closingState.currentDay;
      if (remainingDays <= 0 && !rawLoan.buyOptionExercised && buyOptionStatus === 'available') {
        buyOptionStatus = 'expired';
        buyOptionDeadlineDay = 0;
      } else if (remainingDays > 0) {
        buyOptionDeadlineDay = Math.max(1, remainingDays);
      }
    }
    return [{ ...rawLoan, buyOptionDeadlineDay, buyOptionStatus }];
  });

  const freeAgentById = new Map(playerRollover.freeAgents.map((p) => [p.id, p]));
  const expiredTransferEntries: Array<{
    player: Pick<Player, 'id' | 'name' | 'overall'>;
    season: number;
    day: number;
    fromClub: string;
    toClub: string;
    fee: number;
    kind: 'free';
  }> = [];
  for (const dep of playerRollover.expiredDepartures) {
    const freePlayer = freeAgentById.get(dep.playerId);
    if (freePlayer) {
      expiredTransferEntries.push({
        player: freePlayer,
        season: nextYear,
        day: 1,
        fromClub: dep.clubName,
        toClub: 'Agente Livre',
        fee: 0,
        kind: 'free',
      });
    }
  }
  const rolloverPlayerHistory =
    expiredTransferEntries.length > 0
      ? recordPlayerTransferHistoryBatch(seasonSnapshot.playerHistory, expiredTransferEntries)
      : seasonSnapshot.playerHistory;

  // Build updated league definitions preserving custom DataPack leagues or Série A/B/C/D pyramid
  const leagueDefinitions =
    existingLeagues.length > 0
      ? existingLeagues.map((lg) => {
          const nextId = nextLeagueIdMap.get(lg.id) ?? replaceYearSuffix(lg.id, nextYear);
          const nextName = lg.name.replace(/\d{4}/g, String(nextYear));
          const members = clubsAfterPlayers.filter((c) => c.leagueId === nextId).map((c) => c.id);
          const lgTier = (lg.tier ?? getLeagueTierFromId(lg.id)) as 1 | 2 | 3 | 4;
          return {
            id: nextId,
            name: nextName.includes(String(nextYear)) ? nextName : `${nextName} ${nextYear}`,
            shortName: lg.shortName ?? getLeagueShortNameForTier(lgTier),
            tier: lgTier,
            clubIds: members,
            prizeTable: lg.prizeTable,
          };
        })
      : undefined;

  const rebuilt = buildSimultaneousCompetitions({
    clubs: clubsAfterPlayers,
    seasonYear: nextYear,
    leagueDefinitions: leagueDefinitions?.filter((d) => d.clubIds.length >= 2),
    includeStateCups: clubsAfterPlayers.length >= 4,
    includeNationalCup: clubsAfterPlayers.length >= 4,
    guaranteedCupClubId: targetClubId,
    seed: nextYear * 313 + clubsAfterPlayers.length,
  });

  const activeClub = clubsAfterPlayers.find((c) => c.id === targetClubId) ?? clubsAfterPlayers[0];
  const activeLeagueComp =
    rebuilt.competitions.find((c) => c.id === activeClub.leagueId) ??
    rebuilt.competitions.find((c) => c.type === 'league');
  const nextLeagueId = activeLeagueComp?.id ?? activeClub.leagueId;
  const nextLeagueName = activeLeagueComp?.name ?? `Liga Nacional ${nextYear}`;
  const nextTotalRounds =
    activeLeagueComp?.rules.rounds ??
    Math.max(1, (activeLeagueComp?.clubIds.length ?? clubs.length) * 2 - 2);
  const nextLeagueTier = (activeLeagueComp?.tier ?? getLeagueTierFromId(nextLeagueId)) as 1 | 2 | 3 | 4;
  const leagueShort = activeLeagueComp?.shortName ?? getLeagueShortNameForTier(nextLeagueTier);
  const baseTargetRank =
    nextLeagueTier === 1
      ? activeClub.reputation >= 80
        ? 4
        : activeClub.reputation >= 74
          ? 8
          : 12
      : nextLeagueTier === 2
        ? activeClub.reputation >= 70
          ? 4
          : 6
        : nextLeagueTier === 3
          ? activeClub.reputation >= 64
            ? 4
            : 6
          : activeClub.reputation >= 59
            ? 4
            : 6;
  const recentClubMemory = seasonSnapshot.worldMemory.filter(
    (m) => m.clubId === activeClub.id && m.season === closingState.seasonYear
  );
  const targetRank =
    !newClubId && recentClubMemory.some((m) => m.kind === 'promotion')
      ? Math.min(16, baseTargetRank + 2)
      : !newClubId && recentClubMemory.some((m) => m.kind === 'title') && nextLeagueTier === 1
        ? Math.max(1, baseTargetRank - 1)
        : baseTargetRank;

  const tvOpeningAdvance =
    nextLeagueTier === 1
      ? 3_200_000
      : nextLeagueTier === 2
        ? 1_200_000
        : nextLeagueTier === 3
          ? 550_000
          : 250_000;
  const clubsWithTvAdvance = clubsAfterPlayers.map((c) =>
    c.id === activeClub.id ? { ...c, budget: c.budget + tvOpeningAdvance } : c
  );
  const livingPlayerIds = new Set<string>([
    ...clubsAfterPlayers.flatMap((club) => [...club.players, ...club.youthAcademy].map((player) => player.id)),
    ...playerRollover.freeAgents.map((player) => player.id),
  ]);
  const nextNationalTeams = (closingState.nationalTeams ?? []).map((nt) => ({
    ...nt,
    calledUpPlayerIds: nt.calledUpPlayerIds.filter((id) => livingPlayerIds.has(id) && !retiredIds.has(id)),
    captainId: nt.captainId && livingPlayerIds.has(nt.captainId) ? nt.captainId : null,
  }));

  const memoryOpeningNote = recentClubMemory[0]?.summary ? ` Memória recente: ${recentClubMemory[0].summary}` : '';
  const rolloverNews: NewsItem[] = [
    {
      id: `news-newseason-${nextYear}`,
      day: 1,
      category: 'clube',
      title: `Temporada ${nextYear} aberta no ${activeClub.name}!`,
      body: `Elenco reapresentado na ${leagueShort} com premiação de ${formatCurrencyShortBRL(awards.prizeMoney)} e cota inicial de TV creditadas.${memoryOpeningNote}`,
      read: false,
    },
  ];
  if (divSummary.pairSummaries.length > 0) {
    const summaryLines = divSummary.pairSummaries.map(
      (p) => `Sobem à ${p.upperShort}: ${p.promotedNames.join(', ')}. Caem à ${p.lowerShort}: ${p.relegatedNames.join(', ')}.`
    );
    rolloverNews.push({
      id: `news-promrel-${nextYear}`,
      day: 1,
      category: 'competicoes',
      title: `Acesso e Rebaixamento definidos para ${nextYear}`,
      body: summaryLines.join(' '),
      read: false,
    });
  }
  const userExpiredDepartures = playerRollover.expiredDepartures.filter(
    (d) => d.clubId === activeClub.id
  );
  if (userExpiredDepartures.length > 0) {
    rolloverNews.push({
      id: `news-expired-free-${nextYear}-${activeClub.id}`,
      day: 1,
      category: 'transferencias',
      title: `Saída livre por fim de contrato (${userExpiredDepartures.length})`,
      body: `Sem renovação após término de vínculo, deixaram o ${activeClub.shortName} como agentes livres: ${userExpiredDepartures.map((d) => d.playerName).join(', ')}.`,
      read: false,
    });
  }

  const nextCoachHistory = {
    ...seasonSnapshot.coachHistory,
    clubsManaged: Array.from(
      new Set([...seasonSnapshot.coachHistory.clubsManaged, activeClub.name])
    ),
  };

  const closingAwardsReport = computeSeasonAwardsReport(closingState);
  const nextAwardsHistory = [
    closingAwardsReport,
    ...(closingState.awardsHistory ?? []).filter((r) => r.seasonYear !== closingState.seasonYear),
  ].slice(0, 15);
  const nextIntFixtures = buildInternationalSchedule(nextNationalTeams, nextYear);

  const rolledState: GameState = {
    ...closingState,
    seasonYear: nextYear,
    leagueId: nextLeagueId,
    leagueName: nextLeagueName,
    totalRounds: nextTotalRounds,
    currentDay: 1,
    currentRound: 1,
    userClubId: activeClub.id,
    boardConfidence: newClubId
      ? 70
      : Math.max(
          62,
          applyDiminishingConfidenceDelta(closingState.boardConfidence, 3, {
            min: 5,
            max: 82,
          }).nextConfidence
        ),
    supporterConfidence: newClubId
      ? 68
      : Math.max(
          60,
          applyDiminishingConfidenceDelta(closingState.supporterConfidence, 2, {
            min: 5,
            max: 82,
          }).nextConfidence
        ),
    coachFired: false,
    boardAlertActive: false,
    ultimatumRemaining: null,
    sackedAlert: null,
    lastBoardRequestDay: null,
    managerJobOpenings: [],
    promotedYouthCount: 0,
    clubs: clubsWithTvAdvance,
    freeAgents: playerRollover.freeAgents,
    loans: rolledLoans,
    coachContract: newClubId
      ? {
          clubId: activeClub.id,
          clubName: activeClub.name,
          monthlySalary: Math.round(activeClub.reputation * (nextLeagueTier === 1 ? 2_600 : 1_800)),
          durationMonths: 24,
          signedDay: 1,
          signedSeasonYear: nextYear,
          targetObjective: `Terminar entre os ${targetRank} primeiros da ${leagueShort} ${nextYear}`,
        }
      : closingState.coachContract,
    nationalTeams: nextNationalTeams,
    fixtures: rebuilt.fixtures,
    competitions: rebuilt.competitions,
    internationalFixtures: nextIntFixtures,
    awardsHistory: nextAwardsHistory,
    clubHistory: seasonSnapshot.clubHistory,
    playerHistory: rolloverPlayerHistory,
    coachHistory: nextCoachHistory,
    historicalRecords: seasonSnapshot.historicalRecords,
    worldMemory: seasonSnapshot.worldMemory,
    objectives: [
      {
        id: `obj-rank-${nextYear}`,
        title: `Terminar entre os ${targetRank} primeiros da ${leagueShort} ${nextYear}`,
        category: 'esportiva',
        targetRankMax: targetRank,
        status: 'em_andamento',
        deadlineSeasonYear: nextYear,
      },
      {
        id: `obj-fin-${nextYear}`,
        title: 'Manter saldo financeiro positivo no caixa do clube',
        category: 'financeira',
        keepPositiveBalance: true,
        status: activeClub.budget >= 0 ? 'cumprido' : 'em_risco',
        deadlineSeasonYear: nextYear,
      },
    ],
    finances: [
      {
        id: `fin-tv-open-${nextYear}`,
        day: 1,
        label: `Adiantamento de Direitos de TV — ${leagueShort} ${nextYear}`,
        amount: tvOpeningAdvance,
        category: 'transmissao' as const,
      },
      {
        id: `fin-prize-${nextYear}`,
        day: 1,
        label: `Premiação final da temporada ${closingState.seasonYear}`,
        amount: awards.prizeMoney,
        category: 'premiacao' as const,
      },
    ],
    news: rolloverNews,
    pendingPress: null,
    pendingScene: null,
    seasonAwards: null,
    lastMatchId: null,
    seasonFinished: false,
    updatedAt: new Date().toISOString(),
  };

  const rolledWithBosman = settleSeasonPreContracts(rolledState);
  const continued = applySeasonContinuity({
    rolledState: rolledWithBosman,
    clubs: rolledWithBosman.clubs,
  });
  continued.objectives = evaluateBoardObjectives(continued);
  const continuedClub = getUserClub(continued);
  continued.news = prependCareerNews(
    buildOpeningCareerNews({
      day: 1,
      coachName: continued.coach.name,
      club: continuedClub,
      leagueName: continued.leagueName,
      targetRank,
      fixtures: continued.fixtures,
      clubs: continued.clubs,
      seasonYear: continued.seasonYear,
      packLabel: continued.dataPackName,
    }),
    continued.news,
  );
  continued.worldRankings = computeWorldRankings(continued, closingState.worldRankings);
  return continued;
}

export function updateOpponentInstruction(
  state: GameState,
  instruction: GameState['opponentInstruction']
): GameState {
  return {
    ...state,
    opponentInstruction: instruction ?? null,
    updatedAt: new Date().toISOString(),
  };
}

export {
  applyMedicalRiskDecision,
  createMentoringPair,
  criticizePlayerPublicly,
  declineLoanBuyOption,
  exerciseLoanBuyOption,
  holdTeamMeeting,
  praisePlayerPublicly,
  registerPlayerPromise,
  releaseExpiredContracts,
  removeMentoringPair,
  setPlayerPositionRetraining,
  signBosmanPreContract,
  signLoanWithBuyOption,
};
