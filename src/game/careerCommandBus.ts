import { createSeededRng } from '../sim';
import {
  appendCareerEventLog,
  createCareerEventLogEntry,
  type CareerEventLogEntry,
  type CareerEventLogOrigin,
  type CareerEventLogType,
} from './careerEventLog';
import {
  CURRENT_RULE_VERSION,
  deriveGlobalSeedFromSource,
  deriveSubsystemSeed,
  resolveSaveEnvelopeMetadata,
} from './saveMetadata';
import {
  advanceDay,
  advanceToMatchdaySmart,
  answerPressConference,
  buyPlayerFromClub,
  getNextUserFixture,
  hireStaffMember,
  promoteYouthPlayer,
  renewPlayerContract,
  repayClubDebt,
  resolveCareerScene,
  sellPlayerFromClub,
  setPlayerIndividualTraining,
  setTrainingFocus,
  setTrainingIntensity,
  setUserTicketPrice,
  signFreeAgent,
  simulateCurrentRound,
  startNextSeason,
  swapClubPlayersInLineup,
  takeClubCredit,
  toggleShortlistPlayer,
  updateUserTactics,
  upgradeClubFacility,
} from './simulationLoop';
import type {
  FacilityLevels,
  GameState,
  IndividualTrainingFocus,
  TrainingFocus,
} from './types';
import { validateGameWorld } from './worldValidator';

export type UpdateTacticsPayload = Parameters<typeof updateUserTactics>[1];

export type BuiltinCareerCommand =
  | { type: 'advance_day'; payload?: { days?: number; seed?: number } }
  | { type: 'advance_to_matchday'; payload?: Record<string, never> }
  | { type: 'simulate_round'; payload?: { seed?: number } }
  | { type: 'update_tactics'; payload: UpdateTacticsPayload }
  | { type: 'swap_lineup_players'; payload: { playerAId: string; playerBId: string } }
  | { type: 'set_training_focus'; payload: { focus: TrainingFocus } }
  | { type: 'set_training_intensity'; payload: { intensity: 'leve' | 'media' | 'alta' } }
  | {
      type: 'set_player_individual_training';
      payload: { playerId: string; focus: IndividualTrainingFocus };
    }
  | { type: 'set_ticket_price'; payload: { price: number } }
  | { type: 'repay_debt'; payload: { amount: number } }
  | { type: 'take_credit'; payload: { amount: number } }
  | { type: 'sign_free_agent'; payload: { playerId: string } }
  | {
      type: 'buy_player';
      payload: { fromClubId: string; playerId: string; offerOverride?: number };
    }
  | { type: 'sell_player'; payload: { playerId: string } }
  | { type: 'renew_contract'; payload: { playerId: string; extraYears: number } }
  | { type: 'promote_youth'; payload: { youthId: string } }
  | { type: 'upgrade_facility'; payload: { facilityKey: keyof FacilityLevels } }
  | { type: 'hire_staff'; payload: { staffId: string } }
  | { type: 'toggle_shortlist'; payload: { playerId: string } }
  | { type: 'answer_press'; payload: { optionId: string } }
  | { type: 'resolve_scene'; payload: { choiceId: string } }
  | { type: 'start_next_season'; payload?: { newClubId?: string } };

/**
 * Extensible custom command shape allowing future phases to plug domain commands
 * without rewriting the core command bus.
 */
export interface ExtensionCareerCommand {
  type: `ext:${string}`;
  payload?: Record<string, unknown>;
}

export type CareerCommand = BuiltinCareerCommand | ExtensionCareerCommand;

export interface CareerCommandResult {
  ok: boolean;
  state: GameState;
  events: CareerEventLogEntry[];
  errors: string[];
  invariantIssues?: string[];
}

export interface CustomCareerCommandExecution {
  ok: boolean;
  state: GameState;
  errors?: string[];
  eventType?: CareerEventLogType;
  entityId?: string;
  consequence?: string;
  seed?: number;
}

export type CustomCareerCommandHandler = (
  state: GameState,
  command: ExtensionCareerCommand,
  context: { globalSeed: number; ruleVersion: string; origin: CareerEventLogOrigin }
) => CustomCareerCommandExecution;

export interface ExecuteCareerCommandOptions {
  validateInvariants?: boolean;
  origin?: CareerEventLogOrigin;
  ruleVersion?: string;
  maxLogEntries?: number;
  compactOlderSeasons?: boolean;
  customHandlers?: Record<string, CustomCareerCommandHandler>;
}

const VALID_TRAINING_FOCUSES = new Set<TrainingFocus>([
  'fisico',
  'tecnico',
  'tatico',
  'finalizacao',
  'descanso',
  'base',
  'defensivo',
  'construcao',
  'bolas_paradas',
  'transicao',
  'pressao',
  'posse',
]);

const VALID_TRAINING_INTENSITIES = new Set(['leve', 'media', 'alta']);

const VALID_INDIVIDUAL_FOCUSES = new Set<IndividualTrainingFocus>([
  'equilibrado',
  'finalizacao',
  'passe_visao',
  'drible_velocidade',
  'defesa_marcacao',
  'fisico_folego',
  'goleiro',
]);

const VALID_FACILITY_KEYS = new Set<keyof FacilityLevels>([
  'stadiumLevel',
  'ctLevel',
  'medicalLevel',
  'youthLevel',
]);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function fail(state: GameState, errors: string[]): CareerCommandResult {
  return {
    ok: false,
    state,
    events: [],
    errors,
  };
}

function validateCommandInput(state: GameState, command: CareerCommand): string[] {
  const errors: string[] = [];
  if (!state || typeof state !== 'object' || !Array.isArray(state.clubs)) {
    return ['Estado de carreira inválido.'];
  }
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  if (!userClub) {
    return [`Clube do usuário (${String(state.userClubId)}) não encontrado no estado.`];
  }
  if (!command || typeof command !== 'object' || !isNonEmptyString(command.type)) {
    return ['Comando inválido ou sem tipo definido.'];
  }

  switch (command.type) {
    case 'advance_day': {
      const days = command.payload?.days ?? 1;
      if (
        typeof days !== 'number' ||
        !Number.isFinite(days) ||
        !Number.isInteger(days) ||
        days < 1 ||
        days > 365
      ) {
        errors.push('Quantidade de dias para avançar deve ser um inteiro entre 1 e 365.');
      }
      if (
        command.payload?.seed !== undefined &&
        (typeof command.payload.seed !== 'number' || !Number.isFinite(command.payload.seed))
      ) {
        errors.push('Seed informada para advance_day deve ser numérica finita.');
      }
      break;
    }

    case 'advance_to_matchday':
      break;

    case 'simulate_round': {
      if (
        command.payload?.seed !== undefined &&
        (typeof command.payload.seed !== 'number' || !Number.isFinite(command.payload.seed))
      ) {
        errors.push('Seed informada para simulate_round deve ser numérica finita.');
      }
      if (!getNextUserFixture(state)) {
        errors.push('Não há próxima partida pendente para o clube na temporada atual.');
      }
      if (userClub.players.length < 18) {
        errors.push('Avanço bloqueado: o elenco precisa ter pelo menos 18 jogadores.');
      }
      break;
    }

    case 'update_tactics': {
      if (!command.payload || typeof command.payload !== 'object') {
        errors.push('Patch tático inválido.');
      } else if (
        command.payload.customSlots !== undefined &&
        command.payload.customSlots !== null &&
        (!Array.isArray(command.payload.customSlots) || command.payload.customSlots.length !== 11)
      ) {
        errors.push('customSlots deve conter exatamente 11 posições ou ser nulo.');
      }
      break;
    }

    case 'swap_lineup_players': {
      const { playerAId, playerBId } = command.payload ?? ({} as never);
      if (!isNonEmptyString(playerAId) || !isNonEmptyString(playerBId)) {
        errors.push('IDs de jogadores obrigatórios para troca na escalação.');
      } else if (playerAId === playerBId) {
        errors.push('Selecione dois atletas diferentes para realizar a troca.');
      } else {
        const playerA = userClub.players.find((p) => p.id === playerAId);
        const playerB = userClub.players.find((p) => p.id === playerBId);
        if (!playerA || !playerB) {
          errors.push('Ambos os atletas precisam pertencer ao elenco principal do clube.');
        } else {
          const idxA = userClub.startingIds.indexOf(playerAId);
          const idxB = userClub.startingIds.indexOf(playerBId);
          const isBlocked = (p: typeof playerA) =>
            p.injuredDays > 0 || p.suspensionMatches > 0 || Boolean(p.loanedOut);
          if (idxA !== -1 && idxB === -1 && isBlocked(playerB)) {
            errors.push(`${playerB.shortName} está indisponível e não pode entrar entre os titulares.`);
          }
          if (idxB !== -1 && idxA === -1 && isBlocked(playerA)) {
            errors.push(`${playerA.shortName} está indisponível e não pode entrar entre os titulares.`);
          }
        }
      }
      break;
    }

    case 'set_training_focus': {
      if (!command.payload || !VALID_TRAINING_FOCUSES.has(command.payload.focus)) {
        errors.push(`Foco de treino inválido: ${String(command.payload?.focus)}.`);
      }
      break;
    }

    case 'set_training_intensity': {
      if (!command.payload || !VALID_TRAINING_INTENSITIES.has(command.payload.intensity)) {
        errors.push(`Intensidade de treino inválida: ${String(command.payload?.intensity)}.`);
      }
      break;
    }

    case 'set_player_individual_training': {
      const { playerId, focus } = command.payload ?? ({} as never);
      if (!isNonEmptyString(playerId)) {
        errors.push('ID do jogador obrigatório para treino individual.');
      } else if (!userClub.players.some((p) => p.id === playerId)) {
        errors.push(`Jogador (${playerId}) não pertence ao elenco do clube.`);
      }
      if (!VALID_INDIVIDUAL_FOCUSES.has(focus)) {
        errors.push(`Foco individual inválido: ${String(focus)}.`);
      }
      break;
    }

    case 'set_ticket_price': {
      const price = command.payload?.price;
      if (typeof price !== 'number' || !Number.isFinite(price) || price < 25 || price > 180) {
        errors.push('Preço do ingresso deve ser um número finito entre 25 e 180.');
      }
      break;
    }

    case 'repay_debt': {
      if (!isPositiveFiniteNumber(command.payload?.amount)) {
        errors.push('Valor de pagamento da dívida deve ser positivo e finito.');
      }
      break;
    }

    case 'take_credit': {
      if (!isPositiveFiniteNumber(command.payload?.amount)) {
        errors.push('Valor do crédito deve ser positivo e finito.');
      }
      break;
    }

    case 'sign_free_agent': {
      if (!isNonEmptyString(command.payload?.playerId)) {
        errors.push('ID do agente livre é obrigatório.');
      }
      break;
    }

    case 'buy_player': {
      const { fromClubId, playerId, offerOverride } = command.payload ?? ({} as never);
      if (!isNonEmptyString(fromClubId) || !isNonEmptyString(playerId)) {
        errors.push('Clube vendedor e jogador são obrigatórios na compra.');
      } else if (fromClubId === state.userClubId) {
        errors.push('Não é possível comprar jogador do próprio clube.');
      }
      if (offerOverride !== undefined && !isPositiveFiniteNumber(offerOverride)) {
        errors.push('Valor da proposta de compra deve ser positivo e finito.');
      }
      break;
    }

    case 'sell_player': {
      if (!isNonEmptyString(command.payload?.playerId)) {
        errors.push('ID do jogador é obrigatório para venda.');
      } else if (!userClub.players.some((p) => p.id === command.payload.playerId)) {
        errors.push(`Jogador (${command.payload.playerId}) não pertence ao elenco do clube.`);
      }
      break;
    }

    case 'renew_contract': {
      const { playerId, extraYears } = command.payload ?? ({} as never);
      if (!isNonEmptyString(playerId)) {
        errors.push('ID do jogador é obrigatório para renovação.');
      }
      if (
        typeof extraYears !== 'number' ||
        !Number.isInteger(extraYears) ||
        extraYears < 1 ||
        extraYears > 5
      ) {
        errors.push('Anos adicionais de contrato devem ser um inteiro entre 1 e 5.');
      }
      break;
    }

    case 'promote_youth': {
      if (!isNonEmptyString(command.payload?.youthId)) {
        errors.push('ID do atleta da base é obrigatório para promoção.');
      }
      break;
    }

    case 'upgrade_facility': {
      if (!command.payload || !VALID_FACILITY_KEYS.has(command.payload.facilityKey)) {
        errors.push(`Estrutura inválida para melhoria: ${String(command.payload?.facilityKey)}.`);
      }
      break;
    }

    case 'hire_staff': {
      if (!isNonEmptyString(command.payload?.staffId)) {
        errors.push('ID do membro de comissão técnica é obrigatório.');
      }
      break;
    }

    case 'toggle_shortlist': {
      if (!isNonEmptyString(command.payload?.playerId)) {
        errors.push('ID do jogador é obrigatório para a lista de observação.');
      }
      break;
    }

    case 'answer_press': {
      if (!state.pendingPress) {
        errors.push('Não há coletiva de imprensa pendente.');
      } else if (
        !isNonEmptyString(command.payload?.optionId) ||
        !state.pendingPress.options.some((o) => o.id === command.payload.optionId)
      ) {
        errors.push('Opção de resposta da coletiva inválida.');
      }
      break;
    }

    case 'resolve_scene': {
      if (!state.pendingScene) {
        errors.push('Não há cena de carreira pendente.');
      } else if (
        !isNonEmptyString(command.payload?.choiceId) ||
        !state.pendingScene.choices.some((c) => c.id === command.payload.choiceId)
      ) {
        errors.push('Escolha inválida para a cena de carreira pendente.');
      }
      break;
    }

    case 'start_next_season': {
      if (
        command.payload?.newClubId !== undefined &&
        (!isNonEmptyString(command.payload.newClubId) ||
          !state.clubs.some((c) => c.id === command.payload?.newClubId))
      ) {
        errors.push(`Novo clube inválido para virada de temporada: ${String(command.payload?.newClubId)}.`);
      }
      break;
    }

    default:
      break;
  }

  return errors;
}

/**
 * Single authoritative entry point for executing domain career commands.
 * Validates inputs before mutating, delegates deterministically to pure domain functions,
 * records auditable CareerEventLogEntry entries, and optionally validates world invariants.
 */
export function executeCareerCommand(
  state: GameState,
  command: CareerCommand,
  options?: ExecuteCareerCommandOptions
): CareerCommandResult {
  const inputErrors = validateCommandInput(state, command);
  if (inputErrors.length > 0) {
    return fail(state, inputErrors);
  }

  const origin: CareerEventLogOrigin = options?.origin ?? 'user';
  const ruleVersion = options?.ruleVersion ?? state.saveMetadata?.ruleVersion ?? CURRENT_RULE_VERSION;
  const globalSeed = deriveGlobalSeedFromSource(state);
  const sequenceBase = (state.careerEventLog?.totalRecorded ?? 0) + 1;

  let nextState: GameState = state;
  let eventType: CareerEventLogType = 'command_executed';
  let entityId = state.userClubId;
  let consequence = '';
  let usedSeed: number | undefined;
  let compactOlderSeasons = options?.compactOlderSeasons ?? false;

  if (command.type.startsWith('ext:')) {
    const extCommand = command as ExtensionCareerCommand;
    const handler = options?.customHandlers?.[extCommand.type];
    if (!handler) {
      return fail(state, [`Comando extensível não registrado: ${extCommand.type}.`]);
    }
    const customResult = handler(state, extCommand, { globalSeed, ruleVersion, origin });
    if (!customResult.ok) {
      return fail(state, customResult.errors && customResult.errors.length > 0 ? customResult.errors : [`Falha ao executar ${extCommand.type}.`]);
    }
    nextState = customResult.state;
    eventType = customResult.eventType ?? 'command_executed';
    entityId = customResult.entityId ?? state.userClubId;
    consequence = customResult.consequence ?? `Comando ${extCommand.type} executado.`;
    usedSeed = customResult.seed;
  } else {
    const builtin = command as BuiltinCareerCommand;
    switch (builtin.type) {
      case 'advance_day': {
        const days = builtin.payload?.days ?? 1;
        const startDay = state.currentDay;
        usedSeed =
          builtin.payload?.seed !== undefined
            ? Math.trunc(builtin.payload.seed) >>> 0
            : deriveSubsystemSeed(
                globalSeed,
                'events',
                `s${state.seasonYear}-d${startDay}-n${days}`
              );
        const rng = createSeededRng(usedSeed);
        let cur = state;
        for (let i = 0; i < days; i++) {
          cur = advanceDay(cur, () => rng.next());
        }
        nextState = cur;
        eventType = 'day_advanced';
        entityId = cur.saveMetadata?.careerId ?? cur.saveId;
        consequence = `Calendário avançou do dia ${startDay} para o dia ${cur.currentDay}.`;
        break;
      }

      case 'advance_to_matchday': {
        const startDay = state.currentDay;
        const res = advanceToMatchdaySmart(state);
        nextState = res.state;
        eventType = 'day_advanced';
        entityId = nextState.saveMetadata?.careerId ?? nextState.saveId;
        consequence = `Avanço inteligente do dia ${startDay} ao dia ${nextState.currentDay} (${res.stopReason}).`;
        break;
      }

      case 'simulate_round': {
        const nextFixture = getNextUserFixture(state)!;
        usedSeed =
          builtin.payload?.seed !== undefined
            ? Math.trunc(builtin.payload.seed) >>> 0
            : deriveSubsystemSeed(
                globalSeed,
                'matches',
                `${nextFixture.id}-s${state.seasonYear}-r${state.currentRound}`
              );
        const rng = createSeededRng(usedSeed);
        nextState = simulateCurrentRound(state, () => rng.next());
        const playedFixture = nextState.fixtures.find((f) => f.id === nextFixture.id);
        eventType = 'match_simulated';
        entityId = nextFixture.id;
        consequence = playedFixture?.played
          ? `Rodada simulada: ${playedFixture.homeClubId} ${playedFixture.homeGoals ?? 0}x${playedFixture.awayGoals ?? 0} ${playedFixture.awayClubId}.`
          : `Rodada ${state.currentRound} processada.`;
        break;
      }

      case 'update_tactics': {
        nextState = updateUserTactics(state, builtin.payload);
        eventType = 'tactics_updated';
        entityId = state.userClubId;
        const club = nextState.clubs.find((c) => c.id === state.userClubId);
        consequence = `Tática atualizada (${club?.formation ?? 'padrão'} · ${club?.mentality ?? 'equilibrada'}).`;
        break;
      }

      case 'swap_lineup_players': {
        nextState = swapClubPlayersInLineup(
          state,
          builtin.payload.playerAId,
          builtin.payload.playerBId
        );
        eventType = 'lineup_updated';
        entityId = state.userClubId;
        consequence = `Troca na escalação entre ${builtin.payload.playerAId} e ${builtin.payload.playerBId}.`;
        break;
      }

      case 'set_training_focus': {
        nextState = setTrainingFocus(state, builtin.payload.focus);
        eventType = 'training_updated';
        entityId = state.userClubId;
        consequence = `Foco semanal de treino alterado para ${builtin.payload.focus}.`;
        break;
      }

      case 'set_training_intensity': {
        nextState = setTrainingIntensity(state, builtin.payload.intensity);
        eventType = 'training_updated';
        entityId = state.userClubId;
        consequence = `Intensidade de treino ajustada para ${builtin.payload.intensity}.`;
        break;
      }

      case 'set_player_individual_training': {
        nextState = setPlayerIndividualTraining(
          state,
          builtin.payload.playerId,
          builtin.payload.focus
        );
        eventType = 'training_updated';
        entityId = builtin.payload.playerId;
        consequence = `Treino individual de ${builtin.payload.playerId} definido como ${builtin.payload.focus}.`;
        break;
      }

      case 'set_ticket_price': {
        nextState = setUserTicketPrice(state, builtin.payload.price);
        eventType = 'finance_updated';
        entityId = state.userClubId;
        const club = nextState.clubs.find((c) => c.id === state.userClubId);
        consequence = `Preço médio de ingresso definido em R$ ${club?.ticketPrice ?? builtin.payload.price}.`;
        break;
      }

      case 'repay_debt': {
        const res = repayClubDebt(state, builtin.payload.amount);
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'finance_updated';
        entityId = state.userClubId;
        consequence = `Amortização de dívida executada (R$ ${Math.round(builtin.payload.amount)}).`;
        break;
      }

      case 'take_credit': {
        const res = takeClubCredit(state, builtin.payload.amount);
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'finance_updated';
        entityId = state.userClubId;
        consequence = `Linha de crédito contratada (R$ ${Math.round(builtin.payload.amount)}).`;
        break;
      }

      case 'sign_free_agent': {
        const res = signFreeAgent(state, builtin.payload.playerId);
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'transfer_completed';
        entityId = builtin.payload.playerId;
        consequence = `Agente livre ${builtin.payload.playerId} contratado pelo clube ${state.userClubId}.`;
        break;
      }

      case 'buy_player': {
        const res = buyPlayerFromClub(
          state,
          builtin.payload.fromClubId,
          builtin.payload.playerId,
          builtin.payload.offerOverride
        );
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'transfer_completed';
        entityId = builtin.payload.playerId;
        consequence = `Compra de ${builtin.payload.playerId} junto a ${builtin.payload.fromClubId} concluída.`;
        break;
      }

      case 'sell_player': {
        const res = sellPlayerFromClub(state, builtin.payload.playerId);
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'transfer_completed';
        entityId = builtin.payload.playerId;
        consequence = `Venda de ${builtin.payload.playerId} concluída${res.buyerClubName ? ` para ${res.buyerClubName}` : ''}.`;
        break;
      }

      case 'renew_contract': {
        const res = renewPlayerContract(
          state,
          builtin.payload.playerId,
          builtin.payload.extraYears
        );
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'contract_renewed';
        entityId = builtin.payload.playerId;
        consequence = `Contrato de ${builtin.payload.playerId} renovado por +${builtin.payload.extraYears} ano(s).`;
        break;
      }

      case 'promote_youth': {
        const res = promoteYouthPlayer(state, builtin.payload.youthId);
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'youth_promoted';
        entityId = builtin.payload.youthId;
        consequence = `Atleta da base ${builtin.payload.youthId} promovido ao elenco profissional.`;
        break;
      }

      case 'upgrade_facility': {
        const res = upgradeClubFacility(state, builtin.payload.facilityKey);
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'facility_upgraded';
        entityId = `${state.userClubId}:${builtin.payload.facilityKey}`;
        consequence = `Melhoria estrutural iniciada/aplicada em ${builtin.payload.facilityKey}.`;
        break;
      }

      case 'hire_staff': {
        const res = hireStaffMember(state, builtin.payload.staffId);
        if (res.error) return fail(state, [res.error]);
        nextState = res.state;
        eventType = 'staff_hired';
        entityId = builtin.payload.staffId;
        consequence = `Profissional ${builtin.payload.staffId} contratado para a comissão técnica.`;
        break;
      }

      case 'toggle_shortlist': {
        nextState = toggleShortlistPlayer(state, builtin.payload.playerId);
        eventType = 'shortlist_updated';
        entityId = builtin.payload.playerId;
        const added = (nextState.shortlistPlayerIds ?? []).includes(builtin.payload.playerId);
        consequence = added
          ? `Jogador ${builtin.payload.playerId} adicionado à lista de observação.`
          : `Jogador ${builtin.payload.playerId} removido da lista de observação.`;
        break;
      }

      case 'answer_press': {
        nextState = answerPressConference(state, builtin.payload.optionId);
        eventType = 'press_answered';
        entityId = state.pendingPress?.id ?? state.userClubId;
        consequence = `Coletiva respondida com opção ${builtin.payload.optionId}.`;
        break;
      }

      case 'resolve_scene': {
        nextState = resolveCareerScene(state, builtin.payload.choiceId);
        eventType = 'scene_resolved';
        entityId = state.pendingScene?.id ?? state.userClubId;
        consequence = `Cena de carreira resolvida com escolha ${builtin.payload.choiceId}.`;
        break;
      }

      case 'start_next_season': {
        nextState = startNextSeason(state, builtin.payload?.newClubId);
        eventType = 'season_started';
        entityId = nextState.userClubId;
        consequence = `Nova temporada ${nextState.seasonYear} iniciada no clube ${nextState.userClubId}.`;
        compactOlderSeasons = true;
        break;
      }
    }
  }

  const eventEntry = createCareerEventLogEntry({
    day: nextState.currentDay,
    season: nextState.seasonYear,
    type: eventType,
    entityId,
    origin,
    consequence,
    ruleVersion,
    seed: usedSeed,
    sourceCommand: command.type,
    sequence: sequenceBase,
  });

  const updatedLog = appendCareerEventLog(nextState.careerEventLog, eventEntry, {
    maxDetailedEntries: options?.maxLogEntries,
    compactOlderSeasons,
  });

  const updatedMetadata = resolveSaveEnvelopeMetadata(nextState, {
    ruleVersion,
  });

  const finalState: GameState = {
    ...nextState,
    careerEventLog: updatedLog,
    saveMetadata: updatedMetadata,
  };

  if (options?.validateInvariants) {
    const report = validateGameWorld(finalState);
    const invariantIssues = report.errors
      .filter((issue) => issue.severity === 'critical' || issue.severity === 'high')
      .map((issue) => `${issue.code}: ${issue.message}`);
    return {
      ok: report.valid,
      state: finalState,
      events: [eventEntry],
      errors: report.valid ? [] : invariantIssues,
      invariantIssues,
    };
  }

  return {
    ok: true,
    state: finalState,
    events: [eventEntry],
    errors: [],
  };
}
