import type {
  DayCyclePhase,
  DecisionResult,
  SimClub,
  SimMatchFixture,
  SimPlayer,
  SimTrainingFocus,
} from '../types';
import type { SeededRng } from '../rng';
import { applyDailyFitnessAndTraining } from '../player/fitness';
import { evaluateDailyInjury } from '../player/injuries';
import { evaluateMonthlyPlayerDevelopment } from '../player/development';
import { updatePlayerMoraleAndTracker } from '../player/morale';
import { runAiClubSquadMaintenance } from '../market/needs';
import { computeWeeklyClubFinances } from '../club/finance';
import { selectOpponentLineup } from '../coach/lineup';

export interface SimDayWorldInput {
  currentDay: number;
  userClubId: string;
  trainingFocus: SimTrainingFocus;
  clubs: SimClub[];
  fixtures: SimMatchFixture[];
  freeAgents: SimPlayer[];
  hasPendingPress: boolean;
  hasPendingScene: boolean;
  hasUnresolvedUrgentConversation: boolean;
}

export interface SimDayCycleOutput {
  nextDay: number;
  clubs: SimClub[];
  freeAgents: SimPlayer[];
  phasesExecuted: DayCyclePhase[];
  stoppedForDecision: boolean;
  stopReason: string | null;
  weeklyNetByClubId: Record<string, number>;
  conversationTriggers: Array<{ playerId: string; playerName: string; topic: 'minutos' | 'renovacao' | 'saida'; reason: string }>;
  injuryEvents: Array<{ clubId: string; playerId: string; playerName: string; label: string; days: number }>;
  marketEvents: string[];
  developmentEvents: string[];
  reasons: string[];
}

export interface RecoveryAndTrainingPhaseOutput {
  players: SimPlayer[];
  youthAcademy: SimPlayer[];
}

/** Applies only the deterministic recovery/training transition to one player. */
export function recoverAndTrainPlayer(
  player: SimPlayer,
  trainingFocus: SimTrainingFocus,
  isUserClub: boolean
): SimPlayer {
  return applyDailyFitnessAndTraining(player, trainingFocus, isUserClub).value;
}

/**
 * Runs the recovery/training phase for one club without touching injuries,
 * development, morale, lineups, finances, or the random stream.
 */
export function runRecoveryAndTrainingPhase(
  club: SimClub,
  userClubId: string,
  userTrainingFocus: SimTrainingFocus
): RecoveryAndTrainingPhaseOutput {
  const isUser = club.id === userClubId;
  const focus: SimTrainingFocus = isUser ? userTrainingFocus : 'tatico';

  return {
    players: club.players.map((player) => recoverAndTrainPlayer(player, focus, isUser)),
    youthAcademy: (club.youthAcademy ?? []).map((player) =>
      recoverAndTrainPlayer(player, isUser ? 'base' : 'tatico', false)
    ),
  };
}

/**
 * Canonical deterministic world-day pipeline:
 * recuperação -> treino -> lesões -> mercado -> mensagens -> partidas -> finanças -> salvar.
 *
 * Every caller that advances the simulation by one calendar day should use
 * this transition. The game layer may still translate the returned simulation
 * state to its richer UI state, but it must not reimplement these phases.
 * Multi-day auto-advance halts immediately whenever a user decision is pending.
 */
export function advanceWorldDay(
  input: SimDayWorldInput,
  rng: SeededRng
): DecisionResult<SimDayCycleOutput> {
  const phasesExecuted: DayCyclePhase[] = [];
  const reasons: string[] = [];
  const conversationTriggers: SimDayCycleOutput['conversationTriggers'] = [];
  const injuryEvents: SimDayCycleOutput['injuryEvents'] = [];
  const marketEvents: string[] = [];
  const developmentEvents: string[] = [];
  const weeklyNetByClubId: Record<string, number> = {};

  // Check if already halted on pending player decision
  if (input.hasPendingPress || input.hasPendingScene || input.hasUnresolvedUrgentConversation) {
    const reason = input.hasPendingScene
      ? 'Aguardando decisão em cena de carreira.'
      : input.hasPendingPress
        ? 'Aguardando resposta na coletiva de imprensa.'
        : 'Aguardando conversa pendente com atleta.';
    return {
      value: {
        nextDay: input.currentDay,
        clubs: input.clubs,
        freeAgents: input.freeAgents,
        phasesExecuted: [],
        stoppedForDecision: true,
        stopReason: reason,
        weeklyNetByClubId,
        conversationTriggers,
        injuryEvents,
        marketEvents,
        developmentEvents,
        reasons: [reason],
      },
      reasons: [reason],
    };
  }

  const nextDay = input.currentDay + 1;
  // Um save pode ser reaberto já no dia do compromisso. Não reaplique treino,
  // lesões, mercado ou finanças antes de pedir a escalação desse fixture.
  const fixtureDueNow = input.fixtures.some(
    (f) =>
      !f.played &&
      f.day <= input.currentDay &&
      (f.homeClubId === input.userClubId || f.awayClubId === input.userClubId)
  );
  if (fixtureDueNow) {
    const reason = 'Dia de jogo pendente: defina a equipe antes de avançar o calendário.';
    return {
      value: {
        nextDay: input.currentDay,
        clubs: input.clubs,
        freeAgents: input.freeAgents,
        phasesExecuted: [],
        stoppedForDecision: true,
        stopReason: reason,
        weeklyNetByClubId,
        conversationTriggers,
        injuryEvents,
        marketEvents,
        developmentEvents,
        reasons: [reason],
      },
      reasons: [reason],
    };
  }
  const isMonthBoundary = nextDay % 30 === 0;
  const isWeeklyPayday = nextDay % 7 === 0;

  let freeAgents = [...input.freeAgents];

  // Phase 1 & 2 & 3: recuperação -> treino -> lesões
  phasesExecuted.push('recuperacao', 'treino', 'lesoes');

  let clubs: SimClub[] = input.clubs.map((club) => {
    const isUser = club.id === input.userClubId;
    const focus: SimTrainingFocus = isUser ? input.trainingFocus : 'tatico';
    const avgWage =
      club.players.reduce((s, p) => s + p.weeklyWage, 0) / Math.max(1, club.players.length);
    const recoveryTraining = runRecoveryAndTrainingPhase(
      club,
      input.userClubId,
      input.trainingFocus
    );

    const updatedPlayers = recoveryTraining.players.map((recoveredPlayer) => {
      let current = recoveredPlayer;

      // 3: Injury healing & daily injury risk
      const injRes = evaluateDailyInjury(current, focus, rng);
      current = injRes.value.player;
      if (injRes.value.newInjury) {
        injuryEvents.push({
          clubId: club.id,
          playerId: current.id,
          playerName: current.name,
          label: injRes.value.newInjury.label,
          days: injRes.value.newInjury.days,
        });
        if (isUser) reasons.push(...injRes.reasons);
      }

      // Monthly player evolution (every 30 days)
      if (isMonthBoundary) {
        const devRes = evaluateMonthlyPlayerDevelopment(current, club.reputation, focus, rng);
        current = devRes.value;
        if (isUser && devRes.reasons.length > 0) {
          developmentEvents.push(...devRes.reasons);
        }
      }

      // Morale tracker (weekly check for low morale -> conversation)
      if (isWeeklyPayday) {
        const moraleRes = updatePlayerMoraleAndTracker({
          player: current,
          matchDelta: 0,
          playedRecently: current.appearances > 0 || club.startingIds.includes(current.id),
          clubAvgWage: avgWage,
        });
        current = moraleRes.value.player;
        if (isUser && moraleRes.value.needsConversation) {
          conversationTriggers.push({
            playerId: current.id,
            playerName: current.name,
            topic: moraleRes.value.topic,
            reason: moraleRes.value.reason ?? 'Moral baixa prolongada.',
          });
        }
      }

      return current;
    });

    // Ensure AI clubs never keep injured/suspended players in startingIds
    let nextStartingIds = club.startingIds;
    if (!isUser) {
      const lineup = selectOpponentLineup({ ...club, players: updatedPlayers }, rng);
      nextStartingIds = lineup.value.startingIds;
    }

    const updatedYouth = recoveryTraining.youthAcademy.map((recoveredYouth) => {
      let currentYouth = recoveredYouth;
      const injRes = evaluateDailyInjury(currentYouth, isUser ? 'base' : 'tatico', rng);
      currentYouth = injRes.value.player;
      if (isMonthBoundary) {
        currentYouth = evaluateMonthlyPlayerDevelopment(
          currentYouth,
          club.reputation,
          'base',
          rng
        ).value;
      }
      return currentYouth;
    });

    return {
      ...club,
      players: updatedPlayers,
      youthAcademy: updatedYouth,
      startingIds: nextStartingIds,
    };
  });

  // Phase 4: mercado (AI clubs maintain squads cleanly every 7 days)
  phasesExecuted.push('mercado');
  if (isWeeklyPayday) {
    clubs = clubs.map((club) => {
      if (club.id === input.userClubId) return club;
      const maint = runAiClubSquadMaintenance(club, freeAgents, clubs);
      freeAgents = maint.value.freeAgentsRemaining;
      if (maint.value.events.length > 0) {
        marketEvents.push(...maint.value.events);
      }
      return maint.value.club;
    });
  }

  // Phase 5: mensagens
  phasesExecuted.push('mensagens');

  // Phase 6: check if nextDay is user matchday (pauses auto-advance)
  phasesExecuted.push('partidas');
  const matchDue = input.fixtures.some(
    (f) =>
      !f.played &&
      f.day <= nextDay &&
      (f.homeClubId === input.userClubId || f.awayClubId === input.userClubId)
  );

  // Phase 7: finanças
  phasesExecuted.push('financas');
  if (isWeeklyPayday) {
    clubs = clubs.map((club) => {
      const fin = computeWeeklyClubFinances(club).value;
      weeklyNetByClubId[club.id] = fin.netWeekly;
      return {
        ...club,
        budget: club.budget + fin.netWeekly,
      };
    });
    reasons.push(`Dia ${nextDay}: balanço financeiro semanal processado (salários vs cotas comerciais).`);
  }

  // Phase 8: salvar signal
  phasesExecuted.push('salvar');

  const stoppedForDecision = matchDue || conversationTriggers.length > 0;
  const stopReason = matchDue
    ? 'Dia de jogo! Defina a equipe e avance para a partida.'
    : conversationTriggers.length > 0
      ? `Atleta solicitou conversa (${conversationTriggers[0].playerName}).`
      : null;

  if (stopReason) reasons.push(stopReason);

  return {
    value: {
      nextDay,
      clubs,
      freeAgents,
      phasesExecuted,
      stoppedForDecision,
      stopReason,
      weeklyNetByClubId,
      conversationTriggers,
      injuryEvents,
      marketEvents,
      developmentEvents,
      reasons,
    },
    reasons,
  };
}

/**
 * Backwards-compatible name used by the existing career loop.
 * Keep this wrapper while callers migrate to advanceWorldDay.
 */
export function runDailySimulationCycle(
  input: SimDayWorldInput,
  rng: SeededRng
): DecisionResult<SimDayCycleOutput> {
  return advanceWorldDay(input, rng);
}
