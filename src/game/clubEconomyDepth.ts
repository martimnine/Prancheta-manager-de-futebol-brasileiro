import {
  appendCareerEventLog,
  createCareerEventLogEntry,
} from './careerEventLog';
import { ensureClubDebt, evaluateCareerClubFinances } from './clubFinanceCycle';
import { computePlayerPersonality } from './deepSystems';
import { appendWorldMemory } from './historyEngine';
import { computeStandings } from './matchEngine';
import {
  deriveGlobalSeedFromSource,
  deriveSubsystemSeed,
  fnv1a32,
  normalizeGlobalSeed,
} from './saveMetadata';
import type {
  Club,
  ClubExtended,
  FinanceEntry,
  GameState,
  MidSeasonBudgetBargain,
  NewsItem,
  Player,
  PlayerAgentPersonality,
  PlayerAgentProfile,
  StadiumNamingRightsContract,
} from './types';

export type {
  MidSeasonBudgetBargain,
  PlayerAgentPersonality,
  PlayerAgentProfile,
  StadiumNamingRightsContract,
};

type CareerClub = Club & ClubExtended;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatBrl(value: number): string {
  return `R$ ${Math.round(value).toLocaleString('pt-BR')}`;
}

function deterministicHexId(prefix: string, payload: string): string {
  return `${prefix}-${fnv1a32(payload).toString(16).padStart(8, '0')}`;
}

// ============================================================================
// 3.1 DÍVIDA & CORTE DE CRÉDITO
// ============================================================================

export type CreditPolicySeverity = 'normal' | 'alerta' | 'restricao' | 'corte_total';

export interface ClubCreditPolicyReport {
  clubId: string;
  cashBrl: number;
  debtBrl: number;
  monthlyRevenueBrl: number;
  annualRevenueBrl: number;
  debtToRevenueRatio: number;
  creditCeilingBrl: number;
  remainingCreditBrl: number;
  creditUsedPct: number;
  severity: CreditPolicySeverity;
  creditCutActive: boolean;
  isTransferBlocked: boolean;
  maxSigningBudgetBrl: number;
  requiredSalesBrl: number;
  recoverySteps: string[];
  explanation: string;
}

export interface DebtServiceResult {
  club: CareerClub;
  debtBeforeBrl: number;
  debtAfterBrl: number;
  interestChargedBrl: number;
  principalPaidBrl: number;
  installmentPaidBrl: number;
  capitalizedBrl: number;
  skippedDuplicateDay: boolean;
  financeEntry: FinanceEntry | null;
  creditPolicy: ClubCreditPolicyReport;
}

const CREDIT_CEILING_REVENUE_FACTOR = 0.75;
const SAFE_DEBT_CEILING_FACTOR = 0.65;

export function evaluateClubCreditPolicy(clubInput: CareerClub): ClubCreditPolicyReport {
  const club = ensureClubDebt(clubInput);
  const books = evaluateCareerClubFinances(club);
  const debtBrl = Math.max(0, Math.round(books.debt));
  const cashBrl = Math.round(books.cash);
  const monthlyRevenueBrl = Math.max(50_000, Math.round(books.monthlyRevenue));
  const annualRevenueBrl = monthlyRevenueBrl * 12;
  const debtToRevenueRatio = Number((debtBrl / annualRevenueBrl).toFixed(3));

  const tierBonus = club.tier === 'grande' ? 1.08 : club.tier === 'pequeno' ? 0.88 : 1.0;
  const creditCeilingBrl = Math.max(
    600_000,
    Math.round(annualRevenueBrl * CREDIT_CEILING_REVENUE_FACTOR * tierBonus)
  );
  const remainingCreditBrl = Math.max(0, creditCeilingBrl - debtBrl);
  const creditUsedPct = Math.round((debtBrl / Math.max(1, creditCeilingBrl)) * 100);

  let severity: CreditPolicySeverity = 'normal';
  if (
    debtBrl > creditCeilingBrl ||
    debtToRevenueRatio >= 0.85 ||
    (cashBrl < 0 && debtToRevenueRatio >= 0.6)
  ) {
    severity = 'corte_total';
  } else if (debtBrl > creditCeilingBrl * 0.75 || debtToRevenueRatio >= 0.55) {
    severity = 'restricao';
  } else if (debtToRevenueRatio >= 0.35 || books.operatingResult < 0) {
    severity = 'alerta';
  }

  const creditCutActive = severity === 'corte_total' || severity === 'restricao';
  const isTransferBlocked = severity === 'corte_total';

  const positiveCash = Math.max(0, cashBrl);
  const maxSigningBudgetBrl =
    severity === 'corte_total'
      ? 0
      : severity === 'restricao'
        ? Math.round(positiveCash * 0.3)
        : severity === 'alerta'
          ? Math.round(positiveCash * 0.7)
          : positiveCash;

  const targetSafeDebt = Math.round(creditCeilingBrl * SAFE_DEBT_CEILING_FACTOR);
  const debtExcess = Math.max(0, debtBrl - targetSafeDebt);
  const cashDeficit = Math.max(0, -cashBrl);
  const requiredSalesBrl =
    severity === 'corte_total' || severity === 'restricao'
      ? Math.max(0, Math.round(debtExcess + cashDeficit))
      : 0;

  const ratioPct = Math.round(debtToRevenueRatio * 100);
  const recoverySteps: string[] = [];
  let explanation = '';

  if (severity === 'corte_total') {
    recoverySteps.push(
      `Arrecadar pelo menos ${formatBrl(requiredSalesBrl)} em vendas de atletas ou receitas extraordinárias para recolocar a dívida abaixo de ${formatBrl(targetSafeDebt)}.`
    );
    recoverySteps.push(
      'Negociar atletas de alto salário ou priorizar promoções da base Sub-20 até restabelecer fluxo de caixa positivo.'
    );
    recoverySteps.push(
      'Suspender compras pagas no mercado; apenas empréstimos sem custo ou jogadores livres dentro da folha são viáveis.'
    );
    explanation =
      `Corte de crédito ativo: a dívida de ${formatBrl(debtBrl)} corresponde a ${ratioPct}% da receita anual estimada (${formatBrl(annualRevenueBrl)}), superando o teto de crédito de ${formatBrl(creditCeilingBrl)}. Contratações pagas estão bloqueadas até o clube reduzir o passivo em ${formatBrl(requiredSalesBrl)}.`;
  } else if (severity === 'restricao') {
    recoverySteps.push(
      `Gerar ${formatBrl(requiredSalesBrl)} em vendas ou amortização para recuperar margem plena de crédito.`
    );
    recoverySteps.push(
      `Respeitar o teto emergencial de ${formatBrl(maxSigningBudgetBrl)} por operação no mercado.`
    );
    explanation =
      `Restrição bancária preventiva: dívida em ${formatBrl(debtBrl)} (${ratioPct}% da receita anual, ${creditUsedPct}% do teto de ${formatBrl(creditCeilingBrl)}). Contratações caras acima de ${formatBrl(maxSigningBudgetBrl)} exigem vendas prévias de ${formatBrl(requiredSalesBrl)}.`;
  } else if (severity === 'alerta') {
    recoverySteps.push(
      'Manter a folha salarial sob controle e evitar novo endividamento sem receita garantida.'
    );
    explanation =
      `Atenção financeira: razão dívida/receita anual em ${ratioPct}% (${formatBrl(debtBrl)} sobre ${formatBrl(annualRevenueBrl)}). Teto de crédito em ${formatBrl(creditCeilingBrl)} com limite sugerido de ${formatBrl(maxSigningBudgetBrl)} para novas compras.`;
  } else {
    recoverySteps.push(
      'Situação regular: clube mantém acesso normal ao mercado dentro do caixa disponível.'
    );
    explanation =
      `Crédito saudável: dívida de ${formatBrl(debtBrl)} (${ratioPct}% da receita anual) dentro do teto de ${formatBrl(creditCeilingBrl)}. Compras liberadas até ${formatBrl(maxSigningBudgetBrl)}.`;
  }

  return {
    clubId: club.id,
    cashBrl,
    debtBrl,
    monthlyRevenueBrl,
    annualRevenueBrl,
    debtToRevenueRatio,
    creditCeilingBrl,
    remainingCreditBrl,
    creditUsedPct,
    severity,
    creditCutActive,
    isTransferBlocked,
    maxSigningBudgetBrl,
    requiredSalesBrl,
    recoverySteps,
    explanation,
  };
}

export function canClubAffordSigning(
  clubInput: CareerClub,
  feeBrl: number
): { allowed: boolean; reason: string; policy: ClubCreditPolicyReport } {
  const safeFee = Math.max(0, Math.round(feeBrl));
  const policy = evaluateClubCreditPolicy(clubInput);

  if (safeFee === 0) {
    return {
      allowed: true,
      reason: 'Operação sem taxa de transferência permitida pela política de crédito.',
      policy,
    };
  }

  if (policy.isTransferBlocked) {
    return {
      allowed: false,
      reason: `Contratação bloqueada pelo corte de crédito: ${policy.explanation}`,
      policy,
    };
  }

  if (safeFee > policy.maxSigningBudgetBrl) {
    return {
      allowed: false,
      reason: `Valor de ${formatBrl(safeFee)} excede o teto liberado de ${formatBrl(policy.maxSigningBudgetBrl)} pela política de crédito (${policy.severity}).`,
      policy,
    };
  }

  return {
    allowed: true,
    reason: `Operação de ${formatBrl(safeFee)} aprovada dentro do teto de ${formatBrl(policy.maxSigningBudgetBrl)}.`,
    policy,
  };
}

export function applyDebtInterestAndInstallment(
  clubInput: CareerClub,
  day: number
): DebtServiceResult {
  const safeDay = Math.max(1, Math.trunc(day));
  const club = ensureClubDebt(clubInput);
  const debtBeforeBrl = Math.max(0, Math.round(club.debt ?? 0));

  if (club.lastDebtServiceDay === safeDay) {
    return {
      club,
      debtBeforeBrl,
      debtAfterBrl: debtBeforeBrl,
      interestChargedBrl: 0,
      principalPaidBrl: 0,
      installmentPaidBrl: 0,
      capitalizedBrl: 0,
      skippedDuplicateDay: true,
      financeEntry: null,
      creditPolicy: evaluateClubCreditPolicy(club),
    };
  }

  if (debtBeforeBrl <= 0) {
    const updatedClub: CareerClub = { ...club, debt: 0, lastDebtServiceDay: safeDay };
    return {
      club: updatedClub,
      debtBeforeBrl: 0,
      debtAfterBrl: 0,
      interestChargedBrl: 0,
      principalPaidBrl: 0,
      installmentPaidBrl: 0,
      capitalizedBrl: 0,
      skippedDuplicateDay: false,
      financeEntry: null,
      creditPolicy: evaluateClubCreditPolicy(updatedClub),
    };
  }

  const policyBefore = evaluateClubCreditPolicy(club);
  const monthlyRate =
    policyBefore.severity === 'corte_total'
      ? 0.022
      : policyBefore.severity === 'restricao'
        ? 0.016
        : policyBefore.severity === 'alerta'
          ? 0.012
          : 0.01;

  const interestChargedBrl = Math.max(1_000, Math.round(debtBeforeBrl * monthlyRate));
  const scheduledPrincipalBrl = Math.min(
    debtBeforeBrl,
    Math.max(25_000, Math.round(debtBeforeBrl * 0.04))
  );
  const availableCash = Math.max(0, Math.round(club.budget));

  let interestPaidBrl = 0;
  let principalPaidBrl = 0;
  let capitalizedBrl = 0;

  if (availableCash >= interestChargedBrl + scheduledPrincipalBrl) {
    interestPaidBrl = interestChargedBrl;
    principalPaidBrl = scheduledPrincipalBrl;
  } else if (availableCash >= interestChargedBrl) {
    interestPaidBrl = interestChargedBrl;
    principalPaidBrl = Math.min(scheduledPrincipalBrl, availableCash - interestChargedBrl);
  } else {
    interestPaidBrl = availableCash;
    capitalizedBrl = interestChargedBrl - interestPaidBrl;
  }

  const installmentPaidBrl = interestPaidBrl + principalPaidBrl;
  const debtAfterBrl = Math.max(0, debtBeforeBrl - principalPaidBrl + capitalizedBrl);
  const nextBudget = Math.round(club.budget - installmentPaidBrl);

  const nextClub: CareerClub = {
    ...club,
    budget: nextBudget,
    debt: debtAfterBrl,
    lastDebtServiceDay: safeDay,
  };

  const financeEntry: FinanceEntry = {
    id: deterministicHexId('fin-debt-svc', `${club.id}|d${safeDay}|${debtBeforeBrl}|${debtAfterBrl}`),
    day: safeDay,
    clubId: club.id,
    label:
      capitalizedBrl > 0
        ? `Parcela da dívida parcial (juros capitalizados: ${formatBrl(capitalizedBrl)})`
        : `Juros (${formatBrl(interestPaidBrl)}) e amortização (${formatBrl(principalPaidBrl)}) da dívida`,
    amount: -installmentPaidBrl,
    balanceAfter: nextBudget,
    sourceRef: `debt-service-d${safeDay}`,
    category: 'divida',
  };

  return {
    club: nextClub,
    debtBeforeBrl,
    debtAfterBrl,
    interestChargedBrl,
    principalPaidBrl,
    installmentPaidBrl,
    capitalizedBrl,
    skippedDuplicateDay: false,
    financeEntry,
    creditPolicy: evaluateClubCreditPolicy(nextClub),
  };
}

// ============================================================================
// 3.2 BARGANHA DE ORÇAMENTO (MEIO DE TEMPORADA)
// ============================================================================

export interface MidSeasonBudgetBargainEvaluation {
  eligible: boolean;
  reason: string;
  proposal: MidSeasonBudgetBargain | null;
}

export interface ResolveBudgetBargainResult {
  state: GameState;
  resolved: MidSeasonBudgetBargain | null;
  error?: string;
}

export function evaluateMidSeasonBudgetBargain(
  state: GameState
): MidSeasonBudgetBargainEvaluation {
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  if (!userClub) {
    return { eligible: false, reason: 'Clube do usuário não encontrado.', proposal: null };
  }

  const alreadyResolvedThisSeason = (state.budgetBargainHistory ?? []).some(
    (entry) => entry.seasonYear === state.seasonYear && entry.clubId === userClub.id
  );
  if (alreadyResolvedThisSeason) {
    return {
      eligible: false,
      reason: 'A revisão orçamentária de meio de temporada já foi decidida neste ano.',
      proposal: null,
    };
  }

  if (
    state.pendingBudgetBargain &&
    state.pendingBudgetBargain.seasonYear === state.seasonYear &&
    state.pendingBudgetBargain.clubId === userClub.id &&
    state.pendingBudgetBargain.status === 'pending'
  ) {
    return {
      eligible: true,
      reason: 'Há uma proposta de barganha de orçamento aguardando decisão da comissão técnica.',
      proposal: state.pendingBudgetBargain,
    };
  }

  const totalRounds = Math.max(1, state.totalRounds || 38);
  const standings = computeStandings(
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions
  );
  const userIndex = standings.findIndex((row) => row.clubId === userClub.id);
  if (userIndex < 0) {
    return { eligible: false, reason: 'Clube sem classificação ativa na liga.', proposal: null };
  }

  const userRow = standings[userIndex];
  const currentRank = userIndex + 1;
  const roundsPlayed = Math.max(state.currentRound, userRow.played);
  const minMidRound = Math.max(4, Math.floor(totalRounds * 0.4));
  const maxMidRound = Math.ceil(totalRounds * 0.65);

  if (roundsPlayed < minMidRound || roundsPlayed > maxMidRound) {
    return {
      eligible: false,
      reason: `Fora da janela de revisão de meio de temporada (rodada ${roundsPlayed}/${totalRounds}; janela ${minMidRound}..${maxMidRound}).`,
      proposal: null,
    };
  }

  const rankObjective = state.objectives.find(
    (obj) => typeof obj.targetRankMax === 'number' && obj.targetRankMax > 0
  );
  const currentTargetRankMax =
    rankObjective?.targetRankMax ??
    (userClub.reputation >= 80 ? 4 : userClub.reputation >= 70 ? 10 : 14);

  const aboveTarget =
    currentRank <= Math.max(1, currentTargetRankMax - 2) ||
    (currentRank === 1 && currentTargetRankMax > 1);
  const belowTarget = currentRank >= Math.min(standings.length, currentTargetRankMax + 3);

  if (!aboveTarget && !belowTarget) {
    return {
      eligible: false,
      reason: `Campanha dentro da faixa esperada (${currentRank}º lugar para meta Top ${currentTargetRankMax}); sem motivo real para renegociação.`,
      proposal: null,
    };
  }

  const creditPolicy = evaluateClubCreditPolicy(userClub);
  const globalSeed = deriveGlobalSeedFromSource(state);
  const bargainSeed = deriveSubsystemSeed(
    globalSeed,
    'events',
    `budget-bargain:${userClub.id}:${state.seasonYear}`
  );
  const varianceFactor = 0.92 + ((bargainSeed % 17) / 100); // 0.92..1.08

  if (aboveTarget) {
    const proposedTargetRankMax = Math.max(
      1,
      Math.min(currentTargetRankMax - 1, Math.max(currentRank, currentTargetRankMax - 2))
    );
    const baseInjection = Math.max(
      350_000,
      Math.round(creditPolicy.monthlyRevenueBrl * 0.65 * varianceFactor)
    );
    const budgetDeltaBrl = creditPolicy.isTransferBlocked
      ? Math.round(baseInjection * 0.4)
      : baseInjection;

    const proposal: MidSeasonBudgetBargain = {
      id: deterministicHexId(
        'bargain',
        `${userClub.id}|${state.seasonYear}|acima|r${currentRank}`
      ),
      seasonYear: state.seasonYear,
      day: state.currentDay,
      clubId: userClub.id,
      trigger: 'acima_meta',
      currentRank,
      currentTargetRankMax,
      proposedTargetRankMax,
      budgetDeltaBrl,
      boardConfidenceDeltaOnAccept: 3,
      boardConfidenceDeltaOnReject: -1,
      headline: `Diretoria propõe reforço de ${formatBrl(budgetDeltaBrl)} para elevar a meta ao Top ${proposedTargetRankMax}`,
      rationale: `Com o ${userClub.shortName} em ${currentRank}º lugar (meta original: Top ${currentTargetRankMax}), a diretoria oferece ${formatBrl(budgetDeltaBrl)} extras no caixa se você assumir o compromisso de fechar o campeonato no Top ${proposedTargetRankMax}.`,
      status: 'pending',
    };

    return {
      eligible: true,
      reason: `Campanha acima da meta (${currentRank}º vs Top ${currentTargetRankMax}).`,
      proposal,
    };
  }

  // Below target: board proposes relaxing the sporting target in exchange for budget containment
  const proposedTargetRankMax = Math.min(
    Math.max(2, standings.length - 1),
    Math.max(currentTargetRankMax + 2, Math.min(standings.length - 1, currentRank))
  );
  const containmentBase = Math.max(
    150_000,
    Math.round(Math.max(0, userClub.budget) * 0.18 * varianceFactor)
  );
  const budgetDeltaBrl =
    userClub.budget > 0 ? -Math.min(Math.round(userClub.budget * 0.25), containmentBase) : 0;

  const proposal: MidSeasonBudgetBargain = {
    id: deterministicHexId(
      'bargain',
      `${userClub.id}|${state.seasonYear}|abaixo|r${currentRank}`
    ),
    seasonYear: state.seasonYear,
    day: state.currentDay,
    clubId: userClub.id,
    trigger: 'abaixo_meta',
    currentRank,
    currentTargetRankMax,
    proposedTargetRankMax,
    budgetDeltaBrl,
    boardConfidenceDeltaOnAccept: -4,
    boardConfidenceDeltaOnReject: 2,
    headline: `Revisão de meio de turno: flexibilizar meta para Top ${proposedTargetRankMax} com contenção de caixa`,
    rationale: `Em ${currentRank}º lugar (abaixo da meta Top ${currentTargetRankMax}), a diretoria aceita recalibrar o objetivo para Top ${proposedTargetRankMax} mediante bloqueio de ${formatBrl(Math.abs(budgetDeltaBrl))} do orçamento de mercado.`,
    status: 'pending',
  };

  return {
    eligible: true,
    reason: `Campanha abaixo da meta (${currentRank}º vs Top ${currentTargetRankMax}).`,
    proposal,
  };
}

export function resolveBudgetBargain(
  state: GameState,
  accept: boolean,
  proposalOverride?: MidSeasonBudgetBargain
): ResolveBudgetBargainResult {
  const proposal =
    proposalOverride ??
    state.pendingBudgetBargain ??
    evaluateMidSeasonBudgetBargain(state).proposal;

  if (!proposal) {
    return {
      state,
      resolved: null,
      error: 'Não há barganha de orçamento elegível para resolver no momento.',
    };
  }

  const userClub = state.clubs.find((c) => c.id === proposal.clubId);
  if (!userClub) {
    return { state, resolved: null, error: 'Clube da proposta não encontrado.' };
  }

  const alreadyResolved = (state.budgetBargainHistory ?? []).some(
    (entry) => entry.id === proposal.id || (entry.seasonYear === proposal.seasonYear && entry.clubId === proposal.clubId)
  );
  if (alreadyResolved) {
    return {
      state,
      resolved: null,
      error: 'Esta revisão de orçamento já foi concluída nesta temporada.',
    };
  }

  const resolved: MidSeasonBudgetBargain = {
    ...proposal,
    status: accept ? 'accepted' : 'rejected',
    resolvedDay: state.currentDay,
  };

  const budgetDelta = accept ? proposal.budgetDeltaBrl : 0;
  const boardDelta = accept
    ? proposal.boardConfidenceDeltaOnAccept
    : proposal.boardConfidenceDeltaOnReject;

  const nextClubs = state.clubs.map((club) =>
    club.id === userClub.id
      ? { ...club, budget: Math.round(club.budget + budgetDelta) }
      : club
  );

  const updatedUserClub = nextClubs.find((c) => c.id === userClub.id)!;

  let updatedObjective = false;
  const nextObjectives = accept
    ? state.objectives.map((obj) => {
        if (!updatedObjective && typeof obj.targetRankMax === 'number' && obj.targetRankMax > 0) {
          updatedObjective = true;
          return {
            ...obj,
            targetRankMax: proposal.proposedTargetRankMax,
            title: `Terminar entre os ${proposal.proposedTargetRankMax} primeiros (${state.leagueName})`,
          };
        }
        return obj;
      })
    : state.objectives;

  const nextFinances = [...state.finances];
  if (budgetDelta !== 0) {
    nextFinances.unshift({
      id: deterministicHexId('fin-bargain', `${proposal.id}|d${state.currentDay}`),
      day: state.currentDay,
      clubId: userClub.id,
      label:
        budgetDelta > 0
          ? `Aporte extraordinário de meio de temporada (nova meta: Top ${proposal.proposedTargetRankMax})`
          : `Contenção orçamentária pactuada com a diretoria (meta revisada: Top ${proposal.proposedTargetRankMax})`,
      amount: budgetDelta,
      balanceAfter: updatedUserClub.budget,
      sourceRef: proposal.id,
      category: 'operacional',
    });
  }

  const summary = accept
    ? `Barganha de orçamento aceita (${proposal.trigger}): caixa ${budgetDelta >= 0 ? '+' : ''}${formatBrl(budgetDelta)} e meta ajustada de Top ${proposal.currentTargetRankMax} para Top ${proposal.proposedTargetRankMax}.`
    : `Barganha de orçamento recusada (${proposal.trigger}): mantida a meta Top ${proposal.currentTargetRankMax} sem alteração de caixa.`;

  const globalSeed = deriveGlobalSeedFromSource(state);
  const eventSeed = deriveSubsystemSeed(globalSeed, 'events', `bargain-res:${proposal.id}:${accept ? 'y' : 'n'}`);
  const nextCareerEventLog = appendCareerEventLog(
    state.careerEventLog,
    createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: 'finance_updated',
      entityId: userClub.id,
      origin: 'user',
      consequence: summary,
      seed: eventSeed,
      sourceCommand: 'resolve_budget_bargain',
    })
  );

  const newsItem: NewsItem = {
    id: deterministicHexId('news-bargain', `${proposal.id}|${accept ? 'accept' : 'reject'}`),
    day: state.currentDay,
    category: 'diretoria',
    title: accept
      ? `Diretoria e comissão selam pacto de meio de turno no ${userClub.shortName}`
      : `Comissão técnica recusa revisão de metas no ${userClub.shortName}`,
    body: summary,
    read: false,
  };

  const nextCoachHistory = state.coachHistory
    ? {
        ...state.coachHistory,
        decisionsLog: [
          { day: state.currentDay, season: state.seasonYear, summary },
          ...state.coachHistory.decisionsLog,
        ].slice(0, 80),
      }
    : undefined;

  const nextWorldMemory = appendWorldMemory(state.worldMemory, {
    id: deterministicHexId('mem-bargain', `${proposal.id}|${accept ? 'a' : 'r'}`),
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'key_decision',
    clubId: userClub.id,
    summary,
  });

  return {
    state: {
      ...state,
      clubs: nextClubs,
      objectives: nextObjectives,
      boardConfidence: clamp(Math.round(state.boardConfidence + boardDelta), 0, 100),
      finances: nextFinances.slice(0, 80),
      news: [newsItem, ...state.news].slice(0, 80),
      pendingBudgetBargain: null,
      budgetBargainHistory: [...(state.budgetBargainHistory ?? []), resolved],
      careerEventLog: nextCareerEventLog,
      coachHistory: nextCoachHistory,
      worldMemory: nextWorldMemory,
    },
    resolved,
  };
}

// ============================================================================
// 3.3 NAMING RIGHTS DO ESTÁDIO
// ============================================================================

export interface SignNamingRightsInput {
  sponsorName: string;
  commercialName?: string;
  monthlyValueBrl: number;
  durationDays: number;
  clubId?: string;
}

export interface SignNamingRightsResult {
  state: GameState;
  contract: StadiumNamingRightsContract | null;
  error?: string;
}

export interface NamingRightsMonthlyResult {
  state: GameState;
  payments: Array<{ clubId: string; commercialName: string; amountBrl: number }>;
  expiredContracts: Array<{ clubId: string; originalName: string; commercialName: string }>;
}

export function getDisplayStadiumName(
  club: Pick<Club, 'stadium' | 'stadiumNamingRights'>,
  currentDay?: number
): string {
  const contract = club.stadiumNamingRights;
  if (!contract) return club.stadium;
  if (typeof currentDay === 'number' && Number.isFinite(currentDay) && currentDay > contract.endDay) {
    return contract.originalName || club.stadium;
  }
  return contract.commercialName || club.stadium;
}

export function signStadiumNamingRights(
  state: GameState,
  offer: SignNamingRightsInput
): SignNamingRightsResult {
  const targetClubId = offer.clubId ?? state.userClubId;
  const club = state.clubs.find((c) => c.id === targetClubId);
  if (!club) {
    return { state, contract: null, error: 'Clube não encontrado para contrato de naming rights.' };
  }

  const sponsorName = offer.sponsorName.trim();
  if (!sponsorName) {
    return { state, contract: null, error: 'Informe o nome do patrocinador de naming rights.' };
  }

  const monthlyValueBrl = Math.round(offer.monthlyValueBrl);
  if (!Number.isFinite(monthlyValueBrl) || monthlyValueBrl <= 0) {
    return { state, contract: null, error: 'Valor mensal de naming rights deve ser positivo.' };
  }

  const durationDays = Math.trunc(offer.durationDays);
  if (!Number.isFinite(durationDays) || durationDays < 30) {
    return { state, contract: null, error: 'A vigência mínima de naming rights é de 30 dias.' };
  }

  const originalName =
    club.stadiumNamingRights?.originalName ??
    club.lastExpiredNamingRights?.originalName ??
    club.stadium;

  const commercialName =
    offer.commercialName && offer.commercialName.trim().length > 0
      ? offer.commercialName.trim()
      : `${sponsorName} ${originalName}`;

  const startDay = state.currentDay;
  const endDay = startDay + durationDays;
  const contract: StadiumNamingRightsContract = {
    id: deterministicHexId(
      'nr',
      `${club.id}|${sponsorName}|${startDay}|${endDay}|${monthlyValueBrl}`
    ),
    originalName,
    commercialName,
    sponsorName,
    monthlyValueBrl,
    startDay,
    endDay,
    renewalEligible: durationDays <= 60,
  };

  const nextClubs = state.clubs.map((item) =>
    item.id === club.id
      ? {
          ...item,
          stadium: originalName,
          stadiumNamingRights: contract,
        }
      : item
  );

  const globalSeed = deriveGlobalSeedFromSource(state);
  const eventSeed = deriveSubsystemSeed(globalSeed, 'stadiums', `nr-sign:${contract.id}`);
  const summary = `Naming rights assinado com ${sponsorName}: ${originalName} passa a ser exibido como ${commercialName} por ${formatBrl(monthlyValueBrl)}/mês até o dia ${endDay}.`;

  const nextCareerEventLog = appendCareerEventLog(
    state.careerEventLog,
    createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: 'finance_updated',
      entityId: club.id,
      origin: club.id === state.userClubId ? 'user' : 'ai',
      consequence: summary,
      seed: eventSeed,
      sourceCommand: 'sign_stadium_naming_rights',
    })
  );

  const nextNews =
    club.id === state.userClubId
      ? [
          {
            id: deterministicHexId('news-nr-sign', contract.id),
            day: state.currentDay,
            category: 'clube' as const,
            title: `${originalName} fecha naming rights: ${commercialName}`,
            body: summary,
            read: false,
          },
          ...state.news,
        ].slice(0, 80)
      : state.news;

  return {
    state: {
      ...state,
      clubs: nextClubs,
      news: nextNews,
      careerEventLog: nextCareerEventLog,
    },
    contract,
  };
}

export function processStadiumNamingRightsMonthly(
  state: GameState
): NamingRightsMonthlyResult {
  const payments: Array<{ clubId: string; commercialName: string; amountBrl: number }> = [];
  const expiredContracts: Array<{ clubId: string; originalName: string; commercialName: string }> = [];
  const nextFinances = [...state.finances];
  const nextNews = [...state.news];
  let nextCareerEventLog = state.careerEventLog;
  const globalSeed = deriveGlobalSeedFromSource(state);

  const nextClubs = state.clubs.map((club) => {
    const contract = club.stadiumNamingRights;
    if (!contract) return club;

    // Automatic expiration and restoration of original stadium name
    if (state.currentDay > contract.endDay) {
      const expiredContract: StadiumNamingRightsContract = {
        ...contract,
        renewalEligible: true,
      };
      expiredContracts.push({
        clubId: club.id,
        originalName: contract.originalName,
        commercialName: contract.commercialName,
      });

      const consequence = `Contrato de naming rights (${contract.commercialName}) venceu no dia ${contract.endDay}; estádio restaurado para ${contract.originalName}.`;
      if (club.id === state.userClubId) {
        nextNews.unshift({
          id: deterministicHexId('news-nr-exp', `${contract.id}|d${state.currentDay}`),
          day: state.currentDay,
          category: 'clube',
          title: `Naming rights encerrado: estádio volta a se chamar ${contract.originalName}`,
          body: consequence,
          read: false,
        });
      }
      nextCareerEventLog = appendCareerEventLog(
        nextCareerEventLog,
        createCareerEventLogEntry({
          day: state.currentDay,
          season: state.seasonYear,
          type: 'finance_updated',
          entityId: club.id,
          origin: 'simulation',
          consequence,
          seed: deriveSubsystemSeed(globalSeed, 'stadiums', `nr-exp:${contract.id}:d${state.currentDay}`),
          sourceCommand: 'process_stadium_naming_rights_monthly',
        })
      );

      return {
        ...club,
        stadium: contract.originalName,
        stadiumNamingRights: null,
        lastExpiredNamingRights: expiredContract,
      };
    }

    const daysSinceLastPayment =
      typeof contract.lastPaidDay === 'number'
        ? state.currentDay - contract.lastPaidDay
        : 30;
    const isPaymentDue = state.currentDay >= contract.startDay && daysSinceLastPayment >= 30;
    const renewalEligible = contract.endDay - state.currentDay <= 60;

    if (!isPaymentDue) {
      return renewalEligible === contract.renewalEligible
        ? club
        : {
            ...club,
            stadiumNamingRights: { ...contract, renewalEligible },
          };
    }

    const nextBudget = Math.round(club.budget + contract.monthlyValueBrl);
    payments.push({
      clubId: club.id,
      commercialName: contract.commercialName,
      amountBrl: contract.monthlyValueBrl,
    });

    if (club.id === state.userClubId) {
      nextFinances.unshift({
        id: deterministicHexId('fin-nr', `${contract.id}|d${state.currentDay}`),
        day: state.currentDay,
        clubId: club.id,
        label: `Naming Rights: ${contract.commercialName} (${contract.sponsorName})`,
        amount: contract.monthlyValueBrl,
        balanceAfter: nextBudget,
        sourceRef: contract.id,
        category: 'patrocinio',
      });
    }

    nextCareerEventLog = appendCareerEventLog(
      nextCareerEventLog,
      createCareerEventLogEntry({
        day: state.currentDay,
        season: state.seasonYear,
        type: 'finance_updated',
        entityId: club.id,
        origin: 'simulation',
        consequence: `Receita mensal de naming rights (${contract.commercialName}): +${formatBrl(contract.monthlyValueBrl)}.`,
        seed: deriveSubsystemSeed(globalSeed, 'stadiums', `nr-pay:${contract.id}:d${state.currentDay}`),
        sourceCommand: 'process_stadium_naming_rights_monthly',
      })
    );

    return {
      ...club,
      budget: nextBudget,
      stadiumNamingRights: {
        ...contract,
        lastPaidDay: state.currentDay,
        renewalEligible,
      },
    };
  });

  return {
    state: {
      ...state,
      clubs: nextClubs,
      finances: nextFinances.slice(0, 80),
      news: nextNews.slice(0, 80),
      careerEventLog: nextCareerEventLog,
    },
    payments,
    expiredContracts,
  };
}

// ============================================================================
// 3.4 AGENTES DE JOGADORES
// ============================================================================

const AGENT_FIRST_NAMES = [
  'Marcos',
  'Henrique',
  'Fábio',
  'Rodrigo',
  'Luciano',
  'Sérgio',
  'Carlos',
  'Renato',
  'Paulo',
  'Gustavo',
  'Daniel',
  'Vitor',
  'Alexandre',
  'Ricardo',
  'Eduardo',
  'Thiago',
] as const;

const AGENT_LAST_NAMES = [
  'Valente',
  'Tavares',
  'Nogueira',
  'Siqueira',
  'Bastos',
  'Vasconcelos',
  'Peixoto',
  'Lacerda',
  'Rezende',
  'Alencar',
  'Ferraz',
  'Cavalcanti',
  'Furtado',
  'Medeiros',
  'Queiroz',
  'Coutinho',
] as const;

export interface AgentRefusalConsequence {
  playerMoraleDelta: number;
  agentRelationDelta: number;
  supporterDelta: number;
  pressLeak: boolean;
  newsHeadline: string;
  summary: string;
}

export interface AgentExternalApproach {
  id: string;
  day: number;
  playerId: string;
  playerName: string;
  clubId: string;
  agent: PlayerAgentProfile;
  interestedClubId: string | null;
  interestedClubName: string;
  approachKind: 'sondagem_venda' | 'pressao_renovacao' | 'clausula_saida';
  pressureLevel: 'baixa' | 'media' | 'alta';
  proposedFeeBrl: number;
  demandedWeeklyWage: number;
  agentCommissionBrl: number;
  pitchMessage: string;
  refusalConsequences: AgentRefusalConsequence;
}

export interface EvaluateAgentApproachResult {
  triggered: boolean;
  reason: string;
  agent: PlayerAgentProfile;
  approach: AgentExternalApproach | null;
}

export interface ResolveAgentApproachResult {
  state: GameState;
  outcomeSummary: string;
  error?: string;
}

export function resolvePlayerAgent(
  player: Player,
  globalSeed: number
): PlayerAgentProfile {
  if (player.agent && typeof player.agent.id === 'string' && player.agent.id.length > 0) {
    return {
      ...player.agent,
      commissionPct: clamp(Math.round(player.agent.commissionPct), 4, 18),
      relationWithClub: clamp(Math.round(player.agent.relationWithClub), 0, 100),
    };
  }

  const safeSeed = normalizeGlobalSeed(globalSeed);
  const seed = deriveSubsystemSeed(safeSeed, 'players', `agent:${player.id}`);
  const personalitySeed = deriveSubsystemSeed(safeSeed, 'players', `agent-pers:${player.id}`);

  const first = AGENT_FIRST_NAMES[seed % AGENT_FIRST_NAMES.length];
  const last = AGENT_LAST_NAMES[Math.floor(seed / AGENT_FIRST_NAMES.length) % AGENT_LAST_NAMES.length];
  const playerPersonality = computePlayerPersonality(player);

  const roll = personalitySeed % 100;
  let personality: PlayerAgentPersonality;
  if (playerPersonality.loyalty >= 78 && roll < 45) {
    personality = 'leal';
  } else if (playerPersonality.ego >= 74 && roll < 50) {
    personality = 'agressivo';
  } else if (playerPersonality.ambition >= 76 && roll < 60) {
    personality = 'ganancioso';
  } else if (roll < 25) {
    personality = 'agressivo';
  } else if (roll < 50) {
    personality = 'ganancioso';
  } else if (roll < 78) {
    personality = 'diplomatico';
  } else {
    personality = 'leal';
  }

  const commissionRanges: Record<PlayerAgentPersonality, [number, number]> = {
    ganancioso: [11, 15],
    agressivo: [9, 13],
    diplomatico: [6, 9],
    leal: [5, 7],
  };
  const [minComm, maxComm] = commissionRanges[personality];
  const commissionPct = minComm + (seed % (maxComm - minComm + 1));

  const baseRelation =
    personality === 'leal'
      ? 72
      : personality === 'diplomatico'
        ? 64
        : personality === 'agressivo'
          ? 52
          : 48;
  const relationWithClub = clamp(
    Math.round(baseRelation + ((playerPersonality.coachRelation ?? 65) - 65) * 0.25),
    20,
    92
  );

  return {
    id: deterministicHexId('agt', `${safeSeed}|${player.id}`),
    name: `${first} ${last}`,
    personality,
    commissionPct,
    relationWithClub,
  };
}

export function evaluateAgentExternalApproach(
  state: GameState,
  player: Player
): EvaluateAgentApproachResult {
  const globalSeed = deriveGlobalSeedFromSource(state);
  const agent = resolvePlayerAgent(player, globalSeed);
  const ownerClub =
    state.clubs.find((club) => club.players.some((p) => p.id === player.id)) ??
    state.clubs.find((club) => club.id === state.userClubId);

  if (!ownerClub) {
    return {
      triggered: false,
      reason: 'Clube proprietário do atleta não localizado.',
      agent,
      approach: null,
    };
  }

  if (player.loanedOut || player.status === 'free_agent') {
    return {
      triggered: false,
      reason: 'Atleta emprestado ou livre não gera abordagem externa de transferência.',
      agent,
      approach: null,
    };
  }

  const avgSquadOverall =
    ownerClub.players.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, ownerClub.players.length);
  const standoutPerformance =
    player.overall >= avgSquadOverall + 3 ||
    player.goals + player.assists >= 5 ||
    (player.appearances >= 6 && player.averageRating >= 7.2);
  const expiringContract = player.contractYears <= 1;
  const unhappy = player.morale <= 58 || (player.consecutiveUnusedMatches ?? 0) >= 3;
  const pushyAgent = agent.personality === 'agressivo' || agent.personality === 'ganancioso';

  const pressureScore =
    (standoutPerformance ? 35 : 0) +
    (expiringContract ? 30 : 0) +
    (unhappy ? 25 : 0) +
    (pushyAgent ? 20 : 5) +
    (player.overall >= 74 ? 15 : 0) -
    (agent.personality === 'leal' ? 20 : 0);

  if (pressureScore < 45) {
    return {
      triggered: false,
      reason: `Sem pressão externa relevante para ${player.shortName} no momento (índice ${pressureScore}/100).`,
      agent,
      approach: null,
    };
  }

  const approachSeed = deriveSubsystemSeed(
    globalSeed,
    'events',
    `agent-approach:${ownerClub.id}:${player.id}:${state.seasonYear}:${Math.floor(state.currentDay / 14)}`
  );

  const externalClubs = state.clubs
    .filter((c) => c.id !== ownerClub.id && c.reputation >= ownerClub.reputation - 4)
    .sort((a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id));

  const suitor =
    externalClubs.length > 0
      ? externalClubs[approachSeed % Math.min(5, externalClubs.length)]
      : null;
  const interestedClubId = suitor?.id ?? null;
  const interestedClubName = suitor?.name ?? 'Clube do Exterior';

  const approachKind: AgentExternalApproach['approachKind'] = expiringContract
    ? 'pressao_renovacao'
    : player.contractClauses?.releaseClauseAmount
      ? 'clausula_saida'
      : 'sondagem_venda';

  const pressureLevel: AgentExternalApproach['pressureLevel'] =
    pressureScore >= 75 || (pushyAgent && unhappy)
      ? 'alta'
      : pressureScore >= 55
        ? 'media'
        : 'baixa';

  const marketMultiplier =
    agent.personality === 'ganancioso' ? 1.15 : agent.personality === 'agressivo' ? 1.08 : 1.0;
  const proposedFeeBrl = Math.max(
    100_000,
    Math.round(player.marketValue * (0.95 + ((approachSeed % 21) / 100)))
  );
  const demandedWeeklyWage = Math.max(
    player.weeklyWage + 3_000,
    Math.round(player.weeklyWage * (1.22 * marketMultiplier))
  );
  const agentCommissionBrl = Math.max(
    25_000,
    Math.round(proposedFeeBrl * (agent.commissionPct / 100))
  );

  const playerMoraleDelta =
    agent.personality === 'agressivo'
      ? -9
      : agent.personality === 'ganancioso'
        ? -7
        : agent.personality === 'diplomatico'
          ? -4
          : -2;

  const agentRelationDelta =
    agent.personality === 'agressivo'
      ? -18
      : agent.personality === 'ganancioso'
        ? -14
        : agent.personality === 'diplomatico'
          ? -8
          : -4;

  const pressLeak =
    agent.personality === 'agressivo' ||
    agent.personality === 'ganancioso' ||
    pressureLevel === 'alta';

  const supporterDelta = pressLeak ? -2 : 0;

  const newsHeadline = pressLeak
    ? `Empresário de ${player.shortName} vaza insatisfação após recusa de proposta do ${interestedClubName}`
    : `${ownerClub.shortName} segura ${player.shortName} diante de sondagem de ${interestedClubName}`;

  const refusalSummary = pressLeak
    ? `${agent.name} levou a recusa à imprensa: moral de ${player.shortName} cai ${Math.abs(playerMoraleDelta)} pontos e relação com o agente recua ${Math.abs(agentRelationDelta)}.`
    : `${agent.name} aceitou a decisão com ressalvas: moral de ${player.shortName} oscila ${playerMoraleDelta} pontos.`;

  const pitchMessage =
    approachKind === 'pressao_renovacao'
      ? `${agent.name} (${agent.personality}) cobra renovação imediata de ${player.shortName} para ${formatBrl(demandedWeeklyWage)}/sem com comissão de ${formatBrl(agentCommissionBrl)}, citando interesse do ${interestedClubName}.`
      : `${agent.name} (${agent.personality}) apresentou sondagem do ${interestedClubName} na casa de ${formatBrl(proposedFeeBrl)} por ${player.shortName} e exige posicionamento do clube.`;

  const approach: AgentExternalApproach = {
    id: deterministicHexId('apr', `${ownerClub.id}|${player.id}|${state.seasonYear}|d${state.currentDay}`),
    day: state.currentDay,
    playerId: player.id,
    playerName: player.name,
    clubId: ownerClub.id,
    agent,
    interestedClubId,
    interestedClubName,
    approachKind,
    pressureLevel,
    proposedFeeBrl,
    demandedWeeklyWage,
    agentCommissionBrl,
    pitchMessage,
    refusalConsequences: {
      playerMoraleDelta,
      agentRelationDelta,
      supporterDelta,
      pressLeak,
      newsHeadline,
      summary: refusalSummary,
    },
  };

  return {
    triggered: true,
    reason: `Abordagem ativa (${approachKind}, pressão ${pressureLevel}) conduzida por ${agent.name}.`,
    agent,
    approach,
  };
}

export function resolveAgentExternalApproach(
  state: GameState,
  approach: AgentExternalApproach,
  decision: 'negociar' | 'recusar' | 'renovar'
): ResolveAgentApproachResult {
  const club = state.clubs.find((c) => c.id === approach.clubId);
  if (!club) {
    return { state, outcomeSummary: '', error: 'Clube do atleta não encontrado.' };
  }
  const player = club.players.find((p) => p.id === approach.playerId);
  if (!player) {
    return { state, outcomeSummary: '', error: 'Jogador não encontrado no elenco do clube.' };
  }

  const globalSeed = deriveGlobalSeedFromSource(state);
  const currentAgent = resolvePlayerAgent(player, globalSeed);
  const nextFinances = [...state.finances];
  const nextNews = [...state.news];
  let supporterConfidence = state.supporterConfidence;
  let outcomeSummary = '';
  let nextBudget = club.budget;
  let updatedPlayer: Player = { ...player, agent: currentAgent };

  if (decision === 'recusar') {
    const cons = approach.refusalConsequences;
    const nextRelation = clamp(currentAgent.relationWithClub + cons.agentRelationDelta, 0, 100);
    updatedPlayer = {
      ...player,
      morale: clamp(Math.round(player.morale + cons.playerMoraleDelta), 5, 100),
      agent: {
        ...currentAgent,
        relationWithClub: nextRelation,
      },
    };
    supporterConfidence = clamp(Math.round(supporterConfidence + cons.supporterDelta), 0, 100);
    outcomeSummary = cons.summary;

    if (cons.pressLeak) {
      nextNews.unshift({
        id: deterministicHexId('news-agt-ref', `${approach.id}|d${state.currentDay}`),
        day: state.currentDay,
        category: 'imprensa',
        title: cons.newsHeadline,
        body: `${cons.summary} O estafe pressiona por valorização ou liberação na próxima janela.`,
        read: false,
      });
    }
  } else if (decision === 'renovar') {
    const commissionCost = Math.min(approach.agentCommissionBrl, Math.round(approach.demandedWeeklyWage * 10));
    if (club.budget < commissionCost) {
      return {
        state,
        outcomeSummary: '',
        error: `Caixa insuficiente para pagar a comissão de renovação (${formatBrl(commissionCost)}) ao agente ${currentAgent.name}.`,
      };
    }
    nextBudget = Math.round(club.budget - commissionCost);
    updatedPlayer = {
      ...player,
      weeklyWage: approach.demandedWeeklyWage,
      contractYears: Math.min(5, Math.max(2, player.contractYears + 2)),
      morale: clamp(Math.round(player.morale + 10), 0, 100),
      transferListed: false,
      agent: {
        ...currentAgent,
        relationWithClub: clamp(currentAgent.relationWithClub + 12, 0, 100),
      },
    };
    outcomeSummary = `Renovação fechada com ${currentAgent.name}: ${player.shortName} passa a ganhar ${formatBrl(approach.demandedWeeklyWage)}/sem e comissão de ${formatBrl(commissionCost)} foi paga.`;
    nextFinances.unshift({
      id: deterministicHexId('fin-agt-ren', `${approach.id}|d${state.currentDay}`),
      day: state.currentDay,
      clubId: club.id,
      label: `Comissão de renovação (${player.shortName} · ag. ${currentAgent.name})`,
      amount: -commissionCost,
      balanceAfter: nextBudget,
      sourceRef: approach.id,
      category: 'salarios',
    });
    nextNews.unshift({
      id: deterministicHexId('news-agt-ren', `${approach.id}|d${state.currentDay}`),
      day: state.currentDay,
      category: 'transferencias',
      title: `${club.shortName} renova com ${player.shortName} e encerra assédio`,
      body: outcomeSummary,
      read: false,
    });
  } else {
    // 'negociar'
    updatedPlayer = {
      ...player,
      transferListed: true,
      morale: clamp(Math.round(player.morale + 3), 0, 100),
      agent: {
        ...currentAgent,
        relationWithClub: clamp(currentAgent.relationWithClub + 6, 0, 100),
      },
    };
    outcomeSummary = `${club.shortName} abriu mesa de negociação com ${currentAgent.name} e listou ${player.shortName} para propostas a partir de ${formatBrl(approach.proposedFeeBrl)}.`;
    nextNews.unshift({
      id: deterministicHexId('news-agt-neg', `${approach.id}|d${state.currentDay}`),
      day: state.currentDay,
      category: 'transferencias',
      title: `${club.shortName} aceita ouvir propostas por ${player.shortName}`,
      body: outcomeSummary,
      read: false,
    });
  }

  const nextClubs = state.clubs.map((item) =>
    item.id === club.id
      ? {
          ...item,
          budget: nextBudget,
          players: item.players.map((p) => (p.id === player.id ? updatedPlayer : p)),
        }
      : item
  );

  const nextCareerEventLog = appendCareerEventLog(
    state.careerEventLog,
    createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: decision === 'renovar' ? 'contract_renewed' : 'transfer_completed',
      entityId: player.id,
      origin: club.id === state.userClubId ? 'user' : 'ai',
      consequence: outcomeSummary,
      seed: deriveSubsystemSeed(globalSeed, 'events', `agt-res:${approach.id}:${decision}`),
      sourceCommand: `resolve_agent_approach_${decision}`,
    })
  );

  return {
    state: {
      ...state,
      clubs: nextClubs,
      supporterConfidence,
      finances: nextFinances.slice(0, 80),
      news: nextNews.slice(0, 80),
      careerEventLog: nextCareerEventLog,
    },
    outcomeSummary,
  };
}
