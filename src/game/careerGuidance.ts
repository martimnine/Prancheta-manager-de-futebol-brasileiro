import type {
  BoardObjective,
  Club,
  DefensiveLine,
  FieldWidth,
  GameState,
  MatchFixture,
  Mentality,
  OnboardingProgressState,
  Pressing,
  ScreenId,
  StandingRow,
  TacticalStyle,
  TrainingFocus,
} from './types';
import { computeStandings } from './matchEngine';
import { formatCareerDate } from './worldGenerator';
import { formatAcademyPotentialObservation, observeAcademyPotentialRange } from './youthScoutingNetwork';

export type DecisionPriority = 'urgent' | 'important' | 'info';

export type DecisionCategory =
  | 'partida'
  | 'tatica'
  | 'imprensa'
  | 'vestiario'
  | 'diretoria'
  | 'contratos'
  | 'base';

export type DecisionActionKind =
  | 'navigate'
  | 'open_press'
  | 'open_scene'
  | 'open_conversation'
  | 'open_season_end';

export interface ScreenNavigationIntent {
  squadFilter?: 'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD' | 'AVAILABLE' | 'INJURED' | 'EXPIRING' | 'YOUTH';
  squadTab?: 'atributos' | 'situacao' | 'desempenho' | 'historico' | 'conversas';
  squadSortBy?: 'position' | 'overall' | 'age' | 'stamina' | 'goals';
  clubOpsTab?: 'news' | 'transfers' | 'training_youth' | 'staff' | 'finance' | 'board_press';
  clubOpsMarketTab?: 'global' | 'shortlist' | 'scouting' | 'free' | 'clubs';
  worldTab?: 'standings' | 'calendar' | 'awards' | 'trophies' | 'national_team';
  pressTab?: 'news' | 'social' | 'press_room';
  clubTab?: 'overview' | 'finance' | 'training_youth' | 'infrastructure';
}

export interface PendingDecisionItem {
  id: string;
  priority: DecisionPriority;
  category: DecisionCategory;
  title: string;
  detail: string;
  ctaLabel: string;
  targetScreen: ScreenId;
  actionKind: DecisionActionKind;
  navigationIntent?: ScreenNavigationIntent;
}

export type OnboardingPhase = 'week_1' | 'transfer_window';

export interface OnboardingStep {
  id: string;
  phase: OnboardingPhase;
  label: string;
  hint: string;
  done: boolean;
  targetScreen: ScreenId;
  ctaLabel: string;
  navigationIntent?: ScreenNavigationIntent;
}

export interface OnboardingChecklist {
  visible: boolean;
  dismissed: boolean;
  mastered: boolean;
  completedCount: number;
  totalCount: number;
  week1Completed: number;
  week1Total: number;
  windowCompleted: number;
  windowTotal: number;
  steps: OnboardingStep[];
}

export interface DashboardHighlights {
  clubName: string;
  clubShortName: string;
  coachName: string;
  currentDateLabel: string;
  positionRank: number;
  points: number;
  zoneLabel: string;
  boardConfidence: number;
  supporterConfidence: number;
  mainObjectiveTitle: string;
  mainObjectiveStatus: string;
  budget: number;
  weeklyWageBill: number;
  weeklyWageBudget: number;
  nextMatchLabel: string;
  nextMatchDaysLeft: number | null;
  restDaysUntilNextMatch: number;
  isMatchDay: boolean;
  squadOverallAvg: number;
  squadMoraleAvg: number;
  squadFitnessAvg: number;
  injuredCount: number;
  suspendedCount: number;
  blockedStartersCount: number;
  expiringContractsCount: number;
  unreadInboxCount: number;
  openConversationsCount: number;
  pendingPressCount: number;
  pendingSceneCount: number;
  recommendedDecision: {
    label: string;
    reason: string;
    ctaLabel: string;
    targetScreen: ScreenId;
    actionKind: DecisionActionKind;
    navigationIntent?: ScreenNavigationIntent;
  };
  primaryRiskLabel: string;
  primaryRiskDetail: string;
}

export interface CausalPostMatchFactor {
  label: string;
  impact: 'positive' | 'negative' | 'neutral';
  detail: string;
}

export interface PostMatchReportQA {
  scoreAndResult: string;
  expectedGoalsComparison: string;
  possessionAndTerritorial: string;
  shotEfficiency: string;
  defensiveSolidity: string;
  turningPoint: string;
  standoutPlayer: string;
  fatigueAndDiscipline: string;
  tacticalImpactSummary: string;
  nextWeekFocus: string;
}

export interface CausalPostMatchContext {
  userFormation?: string;
  oppFormation?: string;
  avgStarterStamina?: number | null;
}

export interface CausalPostMatchPoint {
  key:
    | 'superiority'
    | 'vulnerability'
    | 'chance_creation'
    | 'opponent_response'
    | 'tactical_adjustment'
    | 'fatigue_impact'
    | 'decisive_player';
  title: string;
  detail: string;
}

export interface CausalPostMatchReport {
  verdict: string;
  factors: CausalPostMatchFactor[];
  sevenPoints: CausalPostMatchPoint[];
  qa: PostMatchReportQA;
  suggestedAction: {
    label: string;
    reason: string;
    targetScreen: ScreenId;
    navigationIntent?: ScreenNavigationIntent;
    applyLabel?: string;
    appliedConfirmation?: string;
    tacticalPatch?: {
      tacticalStyle?: TacticalStyle;
      mentality?: Mentality;
      pressing?: Pressing;
      defensiveLine?: DefensiveLine;
      width?: FieldWidth;
    };
    trainingPatch?: {
      focus?: TrainingFocus;
      intensity?: 'leve' | 'media' | 'alta';
    };
  };
}

function findUserClub(state: GameState): Club {
  return state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
}

function getNextUserFixtureSafe(state: GameState): MatchFixture | null {
  let next: MatchFixture | null = null;
  for (const fix of state.fixtures) {
    if (fix.played) continue;
    if (fix.homeClubId !== state.userClubId && fix.awayClubId !== state.userClubId) continue;
    if (!next || fix.day < next.day) {
      next = fix;
    }
  }
  return next;
}

function hasMatchTodaySafe(state: GameState): boolean {
  const next = getNextUserFixtureSafe(state);
  return Boolean(next && next.day <= state.currentDay && !state.seasonFinished);
}

/**
 * Registra marco de onboarding sem interferir no motor de simulação ou RNG.
 */
export function markOnboardingProgress(
  state: GameState,
  patch: Partial<OnboardingProgressState>
): GameState {
  const curr = state.onboardingProgress ?? {};
  let changed = false;
  for (const key of Object.keys(patch) as Array<keyof OnboardingProgressState>) {
    if (patch[key] !== undefined && curr[key] !== patch[key]) {
      changed = true;
      break;
    }
  }
  if (!changed) return state;

  const merged: OnboardingProgressState = { ...curr, ...patch };
  const tempState: GameState = { ...state, onboardingProgress: merged };
  const check = computeOnboardingChecklist(tempState);
  if (check.completedCount === check.totalCount && Boolean(state.lastMatchId) && !merged.mastered) {
    merged.mastered = true;
  }

  return {
    ...state,
    onboardingProgress: merged,
  };
}

/**
 * Avalia todas as metas e desafios da diretoria de forma pura e determinística,
 * produzindo progresso observável (progressPct + progressLabel) e resolvendo
 * sucesso ('cumprido') ou falha/expiração ('falhou') no encerramento da temporada.
 */
export function evaluateBoardObjectives(
  state: GameState,
  options?: {
    standingsOverride?: StandingRow[];
    isSeasonEnd?: boolean;
  }
): BoardObjective[] {
  const userClub = findUserClub(state);
  const standings =
    options?.standingsOverride ??
    computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const rankIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const userRank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = rankIdx >= 0 ? standings[rankIdx] : standings[0];
  const leaguePlayed = userRow?.played ?? 0;
  const totalRounds = Math.max(1, state.totalRounds || (standings.length > 1 ? (standings.length - 1) * 2 : 1));
  const seasonProgressRatio = Math.min(1, leaguePlayed / totalRounds);
  const isSeasonEnd = Boolean(options?.isSeasonEnd ?? state.seasonFinished);

  return (state.objectives ?? []).map((obj) => {
    const deadlineSeasonYear = obj.deadlineSeasonYear ?? state.seasonYear;

    if (obj.targetRankMax !== undefined) {
      const target = Math.max(1, obj.targetRankMax);
      const maxRank = Math.max(target + 1, standings.length);
      const progressPct =
        leaguePlayed === 0
          ? 0
          : userRank <= target
            ? 100
            : Math.max(0, Math.min(95, Math.round(100 - ((userRank - target) / (maxRank - target)) * 100)));
      const progressLabel =
        leaguePlayed === 0
          ? `Pré-estreia (meta: Top ${target})`
          : `${userRank}º lugar · ${userRow?.points ?? 0} pts (meta: Top ${target})`;

      let status: BoardObjective['status'];
      if (isSeasonEnd) {
        status = userRank <= target ? 'cumprido' : 'falhou';
      } else if (leaguePlayed === 0) {
        status = 'em_andamento';
      } else if (userRank <= target) {
        status = 'cumprido';
      } else if (userRank <= target + 3) {
        status = 'em_andamento';
      } else {
        status = 'em_risco';
      }

      return {
        ...obj,
        category: obj.category ?? 'esportiva',
        status,
        progressPct,
        progressLabel,
        deadlineSeasonYear,
        resolvedSeasonYear: isSeasonEnd ? state.seasonYear : obj.resolvedSeasonYear,
      };
    }

    if (obj.keepPositiveBalance) {
      const positive = userClub.budget >= 0;
      const budgetM = (Math.abs(userClub.budget) / 1_000_000).toFixed(2);
      const refFloor = Math.max(1_000_000, userClub.weeklyWageBudget * 12);
      const progressPct = positive
        ? 100
        : Math.max(0, Math.min(90, Math.round(50 + (userClub.budget / refFloor) * 50)));
      const progressLabel = positive
        ? `Caixa positivo (R$ ${budgetM}M)`
        : `Caixa negativo (-R$ ${budgetM}M)`;
      const status: BoardObjective['status'] = isSeasonEnd
        ? positive
          ? 'cumprido'
          : 'falhou'
        : positive
          ? 'cumprido'
          : 'em_risco';

      return {
        ...obj,
        category: obj.category ?? 'financeira',
        status,
        progressPct,
        progressLabel,
        deadlineSeasonYear,
        resolvedSeasonYear: isSeasonEnd ? state.seasonYear : obj.resolvedSeasonYear,
      };
    }

    if (obj.promoteYouthCount !== undefined) {
      const target = Math.max(1, obj.promoteYouthCount);
      const current = Math.max(0, state.promotedYouthCount ?? 0);
      const progressPct = Math.min(100, Math.round((current / target) * 100));
      const progressLabel = `${current}/${target} jovem(ns) promovido(s)`;

      let status: BoardObjective['status'];
      if (current >= target) {
        status = 'cumprido';
      } else if (isSeasonEnd) {
        status = 'falhou';
      } else if (seasonProgressRatio >= 0.65) {
        status = 'em_risco';
      } else {
        status = 'em_andamento';
      }

      return {
        ...obj,
        category: obj.category ?? 'base',
        status,
        progressPct,
        progressLabel,
        deadlineSeasonYear,
        resolvedSeasonYear:
          isSeasonEnd || current >= target ? state.seasonYear : obj.resolvedSeasonYear,
      };
    }

    const fallbackStatus: BoardObjective['status'] =
      isSeasonEnd && obj.status !== 'cumprido' ? 'falhou' : obj.status;
    return {
      ...obj,
      status: fallbackStatus,
      progressPct: fallbackStatus === 'cumprido' ? 100 : obj.progressPct ?? 0,
      progressLabel:
        obj.progressLabel ??
        (fallbackStatus === 'cumprido'
          ? 'Meta concluída'
          : fallbackStatus === 'falhou'
            ? 'Meta não cumprida no prazo'
            : 'Em acompanhamento'),
      deadlineSeasonYear,
      resolvedSeasonYear: isSeasonEnd ? state.seasonYear : obj.resolvedSeasonYear,
    };
  });
}

/**
 * Consolida os 13 indicadores de primeira leitura do Painel do Técnico + risco e recomendação.
 */
export function computeDashboardHighlights(
  state: GameState,
  standingsOverride?: StandingRow[]
): DashboardHighlights {
  const userClub = findUserClub(state);
  const standings =
    standingsOverride ??
    computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions);
  const rankIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const positionRank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = standings[rankIdx] ?? standings[0];
  const played = userRow?.played ?? 0;

  let zoneLabel = 'Pré-estreia';
  if (played > 0) {
    if (standings.length >= 18) {
      if (positionRank <= 4) zoneLabel = 'Libertadores (G4)';
      else if (positionRank <= 6) zoneLabel = 'Pré-Libertadores';
      else if (positionRank <= 12) zoneLabel = 'Sul-Americana';
      else if (positionRank >= 17) zoneLabel = 'Rebaixamento (Z4)';
      else zoneLabel = 'Zona Neutra';
    } else if (positionRank <= 4) {
      zoneLabel = 'Acesso (G4)';
    } else if (positionRank >= Math.max(10, standings.length - 1)) {
      zoneLabel = 'Zona de Risco';
    } else {
      zoneLabel = 'Zona Neutra';
    }
  }

  const nextFix = getNextUserFixtureSafe(state);
  const matchToday = hasMatchTodaySafe(state);
  const daysLeft = nextFix ? Math.max(0, nextFix.day - state.currentDay) : null;
  const oppClub = nextFix
    ? state.clubs.find(
        (c) => c.id === (nextFix.homeClubId === userClub.id ? nextFix.awayClubId : nextFix.homeClubId)
      )
    : null;
  const nextMatchLabel = state.seasonFinished
    ? `Temporada ${state.seasonYear} encerrada`
    : nextFix && oppClub
      ? `${nextFix.homeClubId === userClub.id ? 'Casa' : 'Fora'} vs ${oppClub.shortName} · ${nextFix.stageLabel ?? `R${nextFix.round}`}`
      : 'Calendário livre';

  const players = userClub.players;
  const playerCount = Math.max(1, players.length);
  const squadOverallAvg = Math.round(
    players.reduce((sum, p) => sum + p.overall, 0) / playerCount
  );
  const squadMoraleAvg = Math.round(
    players.reduce((sum, p) => sum + p.morale, 0) / playerCount
  );
  const squadFitnessAvg = Math.round(
    players.reduce((sum, p) => sum + p.stamina, 0) / playerCount
  );

  const injuredCount = players.filter((p) => p.injuredDays > 0).length;
  const suspendedCount = players.filter((p) => p.suspensionMatches > 0).length;
  const blockedStartersCount = userClub.startingIds.filter((id) => {
    const p = players.find((pl) => pl.id === id);
    return p ? p.injuredDays > 0 || p.suspensionMatches > 0 : false;
  }).length;
  const expiringContractsCount = players.filter((p) => p.contractYears <= 1).length;
  const weeklyWageBill = players.reduce((sum, p) => sum + p.weeklyWage, 0);

  const unreadInboxCount = state.news.filter((n) => !n.read).length;
  const openConversationsCount = (state.conversations ?? []).filter((c) => !c.resolved).length;
  const pendingPressCount = state.pendingPress ? 1 : 0;
  const pendingSceneCount = state.pendingScene ? 1 : 0;

  const evaluatedObjectives = evaluateBoardObjectives(state, {
    standingsOverride: standings,
    isSeasonEnd: state.seasonFinished,
  });
  const mainObj = evaluatedObjectives[0];
  const mainObjectiveTitle = mainObj?.title ?? 'Consolidar campanha na liga';
  const mainObjectiveStatus =
    mainObj?.status === 'cumprido'
      ? 'Cumprida'
      : mainObj?.status === 'falhou'
        ? 'Falhou'
        : mainObj?.status === 'em_risco'
          ? 'Em risco'
          : 'Em disputa';

  const decisions = computePendingDecisions(state);
  const topDecision = decisions[0];
  const recommendedDecision = topDecision
    ? {
        label: topDecision.title,
        reason: topDecision.detail,
        ctaLabel: topDecision.ctaLabel,
        targetScreen: topDecision.targetScreen,
        actionKind: topDecision.actionKind,
        navigationIntent: topDecision.navigationIntent,
      }
    : {
        label: nextFix ? 'Preparar próximo confronto' : 'Gerir elenco e mercado',
        reason: nextFix
          ? `Revise treino e plano tático para ${nextMatchLabel}.`
          : 'Sem jogo pendente: aproveite para renovar contratos e observar o mercado.',
        ctaLabel: nextFix ? 'Abrir Prancheta' : 'Abrir Mercado',
        targetScreen: (nextFix ? 'tactics' : 'club_ops') as ScreenId,
        actionKind: 'navigate' as DecisionActionKind,
        navigationIntent: nextFix ? undefined : { clubOpsTab: 'transfers' as const },
      };

  let primaryRiskLabel = 'Estável';
  let primaryRiskDetail = 'Elenco e caixa sem alertas críticos imediatos.';
  if (blockedStartersCount > 0) {
    primaryRiskLabel = `${blockedStartersCount} titular(es) fora`;
    primaryRiskDetail = 'Escalação inicial possui atleta lesionado ou suspenso.';
  } else if (userClub.budget < 0) {
    primaryRiskLabel = 'Caixa negativo';
    primaryRiskDetail = 'Ajuste folha salarial ou negocie atletas para equilibrar finanças.';
  } else if (state.boardConfidence < 45) {
    primaryRiskLabel = `Diretoria alerta (${state.boardConfidence}%)`;
    primaryRiskDetail = 'Resultados e postura em coletivas precisam reagir rápido.';
  } else if (squadFitnessAvg < 72 && daysLeft !== null && daysLeft <= 2) {
    primaryRiskLabel = `Fadiga alta (${squadFitnessAvg}%)`;
    primaryRiskDetail = 'Reduza intensidade de treino ou faça rodízio antes do jogo.';
  } else if (expiringContractsCount > 0) {
    primaryRiskLabel = `${expiringContractsCount} contrato(s) em vencimento`;
    primaryRiskDetail = 'Atletas no último ano podem assinar pré-contrato com rivais.';
  }

  return {
    clubName: userClub.name,
    clubShortName: userClub.shortName,
    coachName: state.coach.name,
    currentDateLabel: formatCareerDate(state.currentDay, state.seasonYear),
    positionRank,
    points: userRow?.points ?? 0,
    zoneLabel,
    boardConfidence: state.boardConfidence,
    supporterConfidence: state.supporterConfidence,
    mainObjectiveTitle,
    mainObjectiveStatus,
    budget: userClub.budget,
    weeklyWageBill,
    weeklyWageBudget: userClub.weeklyWageBudget,
    nextMatchLabel,
    nextMatchDaysLeft: daysLeft,
    restDaysUntilNextMatch: daysLeft ?? 0,
    isMatchDay: matchToday,
    squadOverallAvg,
    squadMoraleAvg,
    squadFitnessAvg,
    injuredCount,
    suspendedCount,
    blockedStartersCount,
    expiringContractsCount,
    unreadInboxCount,
    openConversationsCount,
    pendingPressCount,
    pendingSceneCount,
    recommendedDecision,
    primaryRiskLabel,
    primaryRiskDetail,
  };
}

/**
 * Consolida pendências reais da carreira em uma fila priorizada para a Central de Decisões.
 * Pura e determinística — zero dependência de UI ou relógio externo.
 */
export function computePendingDecisions(state: GameState): PendingDecisionItem[] {
  const userClub = findUserClub(state);
  const items: PendingDecisionItem[] = [];

  if (state.seasonFinished) {
    items.push({
      id: `dec-season-end-${state.seasonYear}`,
      priority: 'urgent',
      category: 'diretoria',
      title: `Encerramento da Temporada ${state.seasonYear}`,
      detail: 'Confira premiação, balanço do clube e inicie o próximo ciclo.',
      ctaLabel: 'Abrir Balanço',
      targetScreen: 'awards',
      actionKind: 'open_season_end',
    });
  }

  const blockedStarters = userClub.startingIds.filter((id) => {
    const p = userClub.players.find((pl) => pl.id === id);
    return p ? p.injuredDays > 0 || p.suspensionMatches > 0 : false;
  });
  if (blockedStarters.length > 0) {
    items.push({
      id: `dec-blocked-starters-${blockedStarters.length}`,
      priority: 'urgent',
      category: 'tatica',
      title: `${blockedStarters.length} titular(es) indisponível(eis)`,
      detail: 'Há atletas lesionados ou suspensos na escalação inicial.',
      ctaLabel: 'Ajustar 11 Inicial',
      targetScreen: 'tactics',
      actionKind: 'navigate',
    });
  }

  const nextFix = getNextUserFixtureSafe(state);
  if (hasMatchTodaySafe(state) && nextFix) {
    const oppId = nextFix.homeClubId === userClub.id ? nextFix.awayClubId : nextFix.homeClubId;
    const opp = state.clubs.find((c) => c.id === oppId);
    items.push({
      id: `dec-matchday-${nextFix.id}`,
      priority: 'urgent',
      category: 'partida',
      title: `Dia de Jogo vs ${opp?.shortName ?? 'Adversário'}`,
      detail: `${nextFix.stageLabel ?? `Rodada ${nextFix.round}`} pronta para iniciar.`,
      ctaLabel: 'Ir para Partida',
      targetScreen: 'matchday',
      actionKind: 'navigate',
    });
  }

  if (state.pendingScene) {
    items.push({
      id: `dec-scene-${state.pendingScene.id}`,
      priority: state.pendingScene.trigger === 'crisis' ? 'urgent' : 'important',
      category: 'diretoria',
      title: state.pendingScene.title,
      detail: `${state.pendingScene.speakerName} aguarda seu posicionamento.`,
      ctaLabel: 'Responder Cena',
      targetScreen: 'dashboard',
      actionKind: 'open_scene',
    });
  }

  if (state.pendingPress) {
    items.push({
      id: `dec-press-${state.pendingPress.id}`,
      priority: 'important',
      category: 'imprensa',
      title: 'Coletiva de Imprensa pendente',
      detail: 'Suas declarações influenciam moral do elenco, torcida e diretoria.',
      ctaLabel: 'Atender Imprensa',
      targetScreen: 'club_ops',
      actionKind: 'open_press',
      navigationIntent: { clubOpsTab: 'board_press' },
    });
  }

  const openConversations = (state.conversations ?? []).filter((c) => !c.resolved);
  if (openConversations.length > 0) {
    const first = openConversations[0];
    items.push({
      id: `dec-conv-${first.id}`,
      priority: 'important',
      category: 'vestiario',
      title: `Conversa com ${first.playerName}`,
      detail:
        openConversations.length > 1
          ? `+${openConversations.length - 1} atleta(s) também aguardam retorno no vestiário.`
          : 'Atleta pede definição sobre espaço ou contrato.',
      ctaLabel: 'Abrir Vestiário',
      targetScreen: 'squad',
      actionKind: 'open_conversation',
      navigationIntent: { squadTab: 'conversas' },
    });
  }

  const expiredZero = userClub.players.filter((p) => p.contractYears <= 0);
  const expiringImportant = userClub.players.filter(
    (p) => p.contractYears === 1 && (userClub.startingIds.includes(p.id) || p.overall >= 72)
  );
  if (expiredZero.length > 0) {
    items.push({
      id: `dec-contracts-expired-${expiredZero.length}`,
      priority: 'important',
      category: 'contratos',
      title: `${expiredZero.length} contrato(s) vencido(s)`,
      detail: `${expiredZero[0].shortName} (${expiredZero[0].overall} OVR) está com contrato encerrado e sairá livre sem renovação.`,
      ctaLabel: 'Definir Vínculo',
      targetScreen: 'squad',
      actionKind: 'navigate',
      navigationIntent: { squadFilter: 'EXPIRING', squadTab: 'situacao', squadSortBy: 'overall' },
    });
  } else if (expiringImportant.length > 0) {
    items.push({
      id: `dec-contracts-${expiringImportant.length}`,
      priority: 'info',
      category: 'contratos',
      title: `${expiringImportant.length} contrato(s) vencendo`,
      detail: `Inclui ${expiringImportant[0].shortName} (${expiringImportant[0].overall} OVR) no último ano de vínculo.`,
      ctaLabel: 'Renovar Elenco',
      targetScreen: 'squad',
      actionKind: 'navigate',
      navigationIntent: { squadFilter: 'EXPIRING', squadTab: 'situacao', squadSortBy: 'overall' },
    });
  }

  // A escolha também usa a faixa: ordenar pelo valor exato indicaria qual jovem é o melhor.
  const topYouth = userClub.youthAcademy
    .map((player) => {
      const range = observeAcademyPotentialRange(player, userClub);
      return { player, range, midpoint: (range[0] + range[1]) / 2 };
    })
    .sort((a, b) => b.midpoint - a.midpoint)[0];
  if (topYouth && topYouth.midpoint >= 76 && state.promotedYouthCount === 0 && state.currentDay >= 5) {
    items.push({
      id: `dec-youth-${topYouth.player.id}`,
      priority: 'info',
      category: 'base',
      title: `Promessa na Base: ${topYouth.player.shortName}`,
      detail: `Potencial estimado em ${formatAcademyPotentialObservation(topYouth.range)}, disponível no Sub-20.`,
      ctaLabel: 'Ver Base',
      targetScreen: 'club_ops',
      actionKind: 'navigate',
      navigationIntent: { clubOpsTab: 'training_youth' },
    });
  }

  const weight: Record<DecisionPriority, number> = { urgent: 0, important: 1, info: 2 };
  return items.sort((a, b) => weight[a.priority] - weight[b.priority]);
}

/**
 * Checklist jogável em 2 fases:
 * - 1ª Semana (9 passos): analisar clube -> treino & tática -> olheiro rival -> estreia -> diagnóstico -> correção -> avançar
 * - 1ª Janela (6 passos): carência -> busca -> custo/salário -> proposta/empréstimo -> contratos/rodízio -> calendário
 */
export function computeOnboardingChecklist(state: GameState): OnboardingChecklist {
  const userClub = findUserClub(state);
  const progress = state.onboardingProgress ?? {};
  const blockedCount = userClub.startingIds.filter((id) => {
    const p = userClub.players.find((pl) => pl.id === id);
    return p ? p.injuredDays > 0 || p.suspensionMatches > 0 : false;
  }).length;

  const lineupReady = userClub.startingIds.length >= 11 && blockedCount === 0;
  const tacticsDone = Boolean(progress.tacticsReviewed || state.currentDay >= 2);
  const trainingDefined = Boolean(progress.trainingPlanned);
  const opponentPrepared = Boolean(
    progress.opponentReportOpened || state.opponentInstruction || state.lastMatchId
  );
  const matchReached = hasMatchTodaySafe(state) || Boolean(state.lastMatchId);
  const firstMatchPlayed = Boolean(state.lastMatchId);
  const reportViewed = Boolean(
    progress.postMatchReportViewed || progress.postMatchAdjustmentApplied
  );
  const adjustmentApplied = Boolean(progress.postMatchAdjustmentApplied);
  const calendarAfterPlan = Boolean(progress.calendarAdvancedAfterPlan && state.lastMatchId);

  const hasTransferFinance = state.finances.some((f) => f.category === 'transferencia');
  const marketNeedDone = Boolean(
    progress.marketNeedIdentified || (state.shortlistPlayerIds?.length ?? 0) > 0
  );
  const marketSearchDone = Boolean(
    progress.marketSearched ||
      (state.activeScoutingAssignment && state.activeScoutingAssignment !== 'promessas_sub21') ||
      (state.youthScoutAssignments?.length ?? 0) > 0
  );
  const costChecked = Boolean(
    progress.costAnalyzed || state.transferSession || state.transferNegotiation
  );
  const dealSent = Boolean(
    progress.proposalOrLoanSent ||
      (state.loans?.length ?? 0) > 0 ||
      (state.pendingPreContracts?.length ?? 0) > 0 ||
      hasTransferFinance
  );
  const contractsReviewed = Boolean(
    progress.contractsOrRotationReviewed ||
      (state.currentDay > 1 && userClub.players.some((p) => p.contractYears >= 2))
  );
  const windowAdvanced = Boolean(
    progress.calendarAdvancedAfterPlan && (Boolean(state.lastMatchId) || state.currentDay >= 7)
  );

  const steps: OnboardingStep[] = [
    // Fase 1 — 1ª Semana (9 passos)
    {
      id: 'w1_lineup',
      phase: 'week_1',
      label: 'Conferir 11 titulares',
      hint: 'Garanta que nenhum titular está suspenso ou lesionado antes da estreia.',
      done: lineupReady,
      targetScreen: 'tactics',
      ctaLabel: 'Escalação',
    },
    {
      id: 'w1_tactics',
      phase: 'week_1',
      label: 'Revisar estilo e tática',
      hint: 'Ajuste formação, mentalidade ou funções na Prancheta.',
      done: tacticsDone,
      targetScreen: 'tactics',
      ctaLabel: 'Tática',
    },
    {
      id: 'w1_training',
      phase: 'week_1',
      label: 'Planejar treino semanal',
      hint: 'Defina foco e intensidade física compatíveis com o calendário.',
      done: trainingDefined,
      targetScreen: 'club_ops',
      ctaLabel: 'Treino',
      navigationIntent: { clubOpsTab: 'training_youth' },
    },
    {
      id: 'w1_opponent',
      phase: 'week_1',
      label: 'Ler dossiê do adversário',
      hint: 'Abra a tela de Partida para analisar forças e contramedidas do rival.',
      done: opponentPrepared,
      targetScreen: 'matchday',
      ctaLabel: 'Adversário',
    },
    {
      id: 'w1_calendar',
      phase: 'week_1',
      label: 'Avançar até o dia de jogo',
      hint: 'Use Avançar / Até o jogo lidando com coletivas e vestiário.',
      done: matchReached,
      targetScreen: 'matchday',
      ctaLabel: 'Calendário',
    },
    {
      id: 'w1_debut',
      phase: 'week_1',
      label: 'Disputar a 1ª partida',
      hint: 'Acompanhe ao vivo, nos lances ou simule sua estreia oficial.',
      done: firstMatchPlayed,
      targetScreen: 'matchday',
      ctaLabel: 'Jogar',
    },
    {
      id: 'w1_report',
      phase: 'week_1',
      label: 'Interpretar relatório pós-jogo',
      hint: 'Confira o diagnóstico causal e os números da partida após o apito final.',
      done: reportViewed,
      targetScreen: 'matchday',
      ctaLabel: 'Relatório',
    },
    {
      id: 'w1_adjust',
      phase: 'week_1',
      label: 'Aplicar correção do plano',
      hint: 'Ative o ajuste tático ou de treino sugerido após a partida.',
      done: adjustmentApplied,
      targetScreen: 'matchday',
      ctaLabel: 'Corrigir',
    },
    {
      id: 'w1_advance',
      phase: 'week_1',
      label: 'Seguir após ajuste',
      hint: 'Avance o calendário com o novo plano em vigor para a rodada seguinte.',
      done: calendarAfterPlan,
      targetScreen: 'dashboard',
      ctaLabel: 'Avançar',
    },
    // Fase 2 — 1ª Janela de Mercado (6 passos)
    {
      id: 'w2_need',
      phase: 'transfer_window',
      label: 'Mapear carência do elenco',
      hint: 'Compare setores ou salve um alvo prioritário na lista de observação.',
      done: marketNeedDone,
      targetScreen: 'club_ops',
      ctaLabel: 'Alvos',
      navigationIntent: { clubOpsTab: 'transfers', clubOpsMarketTab: 'global' },
    },
    {
      id: 'w2_search',
      phase: 'transfer_window',
      label: 'Buscar no mercado e olheiros',
      hint: 'Use filtros do mercado global ou envie missão de observação.',
      done: marketSearchDone,
      targetScreen: 'club_ops',
      ctaLabel: 'Olheiros',
      navigationIntent: { clubOpsTab: 'transfers', clubOpsMarketTab: 'scouting' },
    },
    {
      id: 'w2_cost',
      phase: 'transfer_window',
      label: 'Analisar custo e salário',
      hint: 'Abra dossiê ou mesa de negociação para checar impacto na folha.',
      done: costChecked,
      targetScreen: 'club_ops',
      ctaLabel: 'Custos',
      navigationIntent: { clubOpsTab: 'transfers', clubOpsMarketTab: 'global' },
    },
    {
      id: 'w2_deal',
      phase: 'transfer_window',
      label: 'Enviar proposta ou empréstimo',
      hint: 'Feche contratação livre, compra, empréstimo ou pré-contrato.',
      done: dealSent,
      targetScreen: 'club_ops',
      ctaLabel: 'Negociar',
      navigationIntent: { clubOpsTab: 'transfers', clubOpsMarketTab: 'free' },
    },
    {
      id: 'w2_contracts',
      phase: 'transfer_window',
      label: 'Revisar contratos e rodízio',
      hint: 'Renove vínculos importantes ou ajuste minutos no elenco.',
      done: contractsReviewed,
      targetScreen: 'squad',
      ctaLabel: 'Contratos',
      navigationIntent: { squadFilter: 'EXPIRING', squadTab: 'situacao' },
    },
    {
      id: 'w2_advance',
      phase: 'transfer_window',
      label: 'Avançar com plano de janela',
      hint: 'Dê sequência à carreira após movimentar o clube na janela.',
      done: windowAdvanced,
      targetScreen: 'dashboard',
      ctaLabel: 'Continuar',
    },
  ];

  const week1Steps = steps.filter((s) => s.phase === 'week_1');
  const windowSteps = steps.filter((s) => s.phase === 'transfer_window');
  const week1Completed = week1Steps.filter((s) => s.done).length;
  const windowCompleted = windowSteps.filter((s) => s.done).length;
  const completedCount = week1Completed + windowCompleted;

  const dismissed = Boolean(progress.dismissed);
  const mastered = Boolean(
    progress.mastered || (completedCount === steps.length && Boolean(state.lastMatchId))
  );
  const isMatureSave = state.currentDay > 21 && Boolean(state.lastMatchId);
  const visible = !state.seasonFinished && !dismissed && !mastered && !isMatureSave;

  return {
    visible,
    dismissed,
    mastered,
    completedCount,
    totalCount: steps.length,
    week1Completed,
    week1Total: week1Steps.length,
    windowCompleted,
    windowTotal: windowSteps.length,
    steps,
  };
}

/**
 * Gera diagnóstico tático causal pós-jogo baseado exclusivamente em estatísticas e eventos reais da partida.
 * Campos sem telemetria confiável retornam 'N/D'.
 */
export function buildCausalPostMatchReport(
  fixture: MatchFixture,
  userClubId: string,
  clubs: Club[],
  context?: CausalPostMatchContext
): CausalPostMatchReport | null {
  if (!fixture.played || !fixture.stats) return null;

  const isUserHome = fixture.homeClubId === userClubId;
  if (!isUserHome && fixture.awayClubId !== userClubId) return null;

  const userGoals = (isUserHome ? fixture.homeGoals : fixture.awayGoals) ?? 0;
  const oppGoals = (isUserHome ? fixture.awayGoals : fixture.homeGoals) ?? 0;
  const stats = fixture.stats;

  const userPoss = isUserHome ? stats.homePossession : stats.awayPossession;
  const oppPoss = isUserHome ? stats.awayPossession : stats.homePossession;
  const userShots = isUserHome ? stats.homeShots : stats.awayShots;
  const oppShots = isUserHome ? stats.awayShots : stats.homeShots;
  const userOnTarget = isUserHome ? stats.homeShotsOnTarget : stats.awayShotsOnTarget;
  const oppOnTarget = isUserHome ? stats.awayShotsOnTarget : stats.homeShotsOnTarget;
  const hasRealXG = typeof stats.homeXG === 'number' && typeof stats.awayXG === 'number';
  const userXG = isUserHome ? (stats.homeXG ?? userShots * 0.1) : (stats.awayXG ?? userShots * 0.1);
  const oppXG = isUserHome ? (stats.awayXG ?? oppShots * 0.1) : (stats.homeXG ?? oppShots * 0.1);

  const oppId = isUserHome ? fixture.awayClubId : fixture.homeClubId;
  const oppClub = clubs.find((c) => c.id === oppId);
  const userClub = clubs.find((c) => c.id === userClubId);
  const oppLabel = oppClub?.shortName ?? 'adversário';

  const userRedCards = fixture.events.filter((e) => e.type === 'red' && e.clubId === userClubId).length;
  const oppRedCards = fixture.events.filter((e) => e.type === 'red' && e.clubId === oppId).length;
  const userYellowCards = fixture.events.filter((e) => e.type === 'yellow' && e.clubId === userClubId).length;
  const lateUserGoals = fixture.events.filter(
    (e) => (e.type === 'goal' || e.type === 'penalty') && e.clubId === userClubId && e.minute >= 75
  ).length;
  const lateOppGoals = fixture.events.filter(
    (e) => (e.type === 'goal' || e.type === 'penalty') && e.clubId === oppId && e.minute >= 75
  ).length;

  const won =
    userGoals > oppGoals ||
    Boolean(
      fixture.decidedByPenalties &&
        (isUserHome
          ? (fixture.penaltyHome ?? 0) > (fixture.penaltyAway ?? 0)
          : (fixture.penaltyAway ?? 0) > (fixture.penaltyHome ?? 0))
    );
  const lost =
    userGoals < oppGoals ||
    Boolean(
      fixture.decidedByPenalties &&
        (isUserHome
          ? (fixture.penaltyHome ?? 0) < (fixture.penaltyAway ?? 0)
          : (fixture.penaltyAway ?? 0) < (fixture.penaltyHome ?? 0))
    );

  const xgDiff = userXG - oppXG;
  const accuracyPct = userShots > 0 ? Math.round((userOnTarget / userShots) * 100) : 0;

  let verdict: string;
  if (won) {
    if (xgDiff >= 0.45) {
      verdict = `Vitória merecida: sua equipe produziu mais perigo real (xG ${userXG.toFixed(2)} vs ${oppXG.toFixed(2)}) contra o ${oppLabel}.`;
    } else if (userPoss < 45) {
      verdict = `Vitória cirúrgica em transição: menos posse (${userPoss}%), mas eficiência máxima nas chances criadas.`;
    } else {
      verdict = `Triunfo equilibrado decidido pela efetividade nos momentos-chave da partida.`;
    }
  } else if (lost) {
    if (xgDiff >= 0.35) {
      verdict = `Derrota amarga: você criou mais chances claras (xG ${userXG.toFixed(2)} vs ${oppXG.toFixed(2)}), mas faltou capricho na finalização.`;
    } else if (oppShots - userShots >= 5) {
      verdict = `O ${oppLabel} controlou o ritmo e finalizou bem mais (${oppShots} x ${userShots}), expondo seu bloco defensivo.`;
    } else {
      verdict = `Jogo parelho definido nos detalhes em favor do ${oppLabel}.`;
    }
  } else {
    verdict =
      xgDiff >= 0.4
        ? `Empate com gosto de vitória escapada: domínio nas chances (${userXG.toFixed(2)} xG), sem transformar volume em gol.`
        : `Empate coerente com o equilíbrio em posse (${userPoss}% x ${oppPoss}%) e criação.`;
  }

  const factors: CausalPostMatchFactor[] = [];

  if (userShots >= 4) {
    if (accuracyPct >= 45 && userGoals >= Math.max(1, Math.floor(userXG))) {
      factors.push({
        label: 'Pontaria afiada',
        impact: 'positive',
        detail: `${userOnTarget} de ${userShots} chutes no alvo (${accuracyPct}% de precisão).`,
      });
    } else if (accuracyPct <= 28 || (userXG >= 1.2 && userGoals === 0)) {
      factors.push({
        label: 'Desperdício ofensivo',
        impact: 'negative',
        detail: `Apenas ${userOnTarget}/${userShots} chutes no alvo para ${userXG.toFixed(2)} xG acumulados.`,
      });
    }
  }

  if (oppOnTarget >= 6 && oppXG >= 1.4 && oppGoals >= 2) {
    factors.push({
      label: 'Vulnerabilidade na área',
      impact: 'negative',
      detail: `${oppLabel} acertou ${oppOnTarget} finalizações no gol (${oppXG.toFixed(2)} xG sofridos).`,
    });
  } else if (oppOnTarget <= 2 && oppGoals === 0) {
    factors.push({
      label: 'Solidez sem bola',
      impact: 'positive',
      detail: `Bloqueou o ataque rival: apenas ${oppOnTarget} chute(s) certo(s) cedido(s).`,
    });
  }

  if (userRedCards > 0) {
    factors.push({
      label: 'Disciplina custou caro',
      impact: 'negative',
      detail: `${userRedCards} expulsão(ões) comprometeram a compactação nos minutos seguintes.`,
    });
  } else if (oppRedCards > 0) {
    factors.push({
      label: 'Vantagem numérica',
      impact: 'positive',
      detail: `Expulsão no ${oppLabel} abriu espaços importantes para sua equipe.`,
    });
  }

  if (lateOppGoals > 0) {
    factors.push({
      label: 'Queda nos minutos finais',
      impact: 'negative',
      detail: `${lateOppGoals} gol(s) sofrido(s) após os 75' indicam desgaste físico ou demora nas trocas.`,
    });
  } else if (lateUserGoals > 0) {
    factors.push({
      label: 'Fôlego decisivo no fim',
      impact: 'positive',
      detail: `${lateUserGoals} gol(s) marcado(s) a partir dos 75' premiaram o banco e a postura final.`,
    });
  }

  if (fixture.environment && fixture.environment.surfaceWetness >= 0.45 && factors.length < 3) {
    factors.push({
      label: 'Gramado pesado e clima',
      impact: 'neutral',
      detail: `Umidade alta (${Math.round(fixture.environment.surfaceWetness * 100)}%) reduziu velocidade de passe e favoreceu disputas físicas.`,
    });
  }

  if (factors.length === 0) {
    factors.push({
      label: 'Equilíbrio setorial',
      impact: 'neutral',
      detail: `Posse de ${userPoss}% e ${userShots} finalizações mantiveram a disputa aberta.`,
    });
  }

  let suggestedAction: CausalPostMatchReport['suggestedAction'];
  if (lost && oppXG >= 1.5) {
    suggestedAction = {
      label: 'Abrir Prancheta',
      reason: 'Baixar a linha defensiva ou fortalecer o volante protege melhor a entrada da área.',
      targetScreen: 'tactics',
      applyLabel: 'Aplicar bloco médio + treino defensivo',
      appliedConfirmation: 'Linha baixa, pressão média e treino Defensivo aplicados para a semana.',
      tacticalPatch: {
        defensiveLine: 'baixa',
        mentality: 'equilibrada',
        pressing: 'medio',
      },
      trainingPatch: {
        focus: 'defensivo',
      },
    };
  } else if ((lost || !won) && userXG >= 1.1 && userGoals <= 1) {
    suggestedAction = {
      label: 'Abrir Treino e Base',
      reason: 'Seu time cria volume ofensivo, mas precisa converter mais chances claras em gols.',
      targetScreen: 'club_ops',
      navigationIntent: { clubOpsTab: 'training_youth' },
      applyLabel: 'Ativar treino de Finalização',
      appliedConfirmation: 'Microciclo semanal ajustado para Finalização.',
      trainingPatch: {
        focus: 'finalizacao',
      },
    };
  } else if (lateOppGoals > 0 || userRedCards > 0) {
    suggestedAction = {
      label: 'Revisar Elenco',
      reason: 'Monitorar desgaste e reduzir a carga física reduz gols sofridos no último quarto de jogo.',
      targetScreen: 'squad',
      navigationIntent: { squadFilter: 'ALL', squadSortBy: 'stamina', squadTab: 'situacao' },
      applyLabel: lateOppGoals > 0 ? 'Reduzir carga semanal (Leve)' : 'Ajustar foco Tático + carga Leve',
      appliedConfirmation: 'Intensidade semanal reduzida para Leve para recuperar o grupo.',
      trainingPatch: {
        intensity: 'leve',
        focus: lateOppGoals > 0 ? 'descanso' : 'tatico',
      },
    };
  } else {
    suggestedAction = {
      label: 'Abrir Prancheta',
      reason: 'Ajustes pontuais de largura e foco tático já preparam a equipe para a próxima rodada.',
      targetScreen: 'tactics',
      applyLabel: 'Ajustar largura normal + treino Tático',
      appliedConfirmation: 'Largura normal, pressão equilibrada e microciclo Tático ativados.',
      tacticalPatch: {
        width: 'normal',
        pressing: 'medio',
      },
      trainingPatch: {
        focus: 'tatico',
      },
    };
  }

  // 10 perguntas do relatório pós-jogo (Prompt 2) — estritamente com telemetria real ou 'N/D'
  const outcomeWord = won ? 'Vitória' : lost ? 'Derrota' : 'Empate';
  const scoreAndResult = fixture.decidedByPenalties
    ? `${userGoals} x ${oppGoals} (Pên. ${isUserHome ? fixture.penaltyHome : fixture.penaltyAway}x${isUserHome ? fixture.penaltyAway : fixture.penaltyHome}) · ${outcomeWord}`
    : `${userGoals} x ${oppGoals} vs ${oppLabel} · ${outcomeWord}`;

  const expectedGoalsComparison = hasRealXG
    ? `${userXG.toFixed(2)} xG a favor vs ${oppXG.toFixed(2)} xG contra`
    : 'N/D';

  const possessionAndTerritorial = `${userPoss}% x ${oppPoss}% de posse · ${userShots} x ${oppShots} finalizações`;

  const shotEfficiency =
    userShots > 0
      ? `${userOnTarget}/${userShots} no alvo (${accuracyPct}%) · ${userGoals} gol(s)`
      : '0 finalizações registradas';

  const defensiveSolidity = `${oppOnTarget} chute(s) certo(s) cedido(s)${hasRealXG ? ` · ${oppXG.toFixed(2)} xG sofridos` : ''}`;

  const keyEvent =
    fixture.events.find((e) => e.type === 'red') ??
    [...fixture.events].reverse().find((e) => e.type === 'goal' || e.type === 'penalty') ??
    fixture.events[0];
  const turningPoint = keyEvent
    ? `${keyEvent.minute}' — ${keyEvent.text}`
    : 'N/D';

  let standoutPlayer = stats.manOfTheMatch?.trim() ? stats.manOfTheMatch : 'N/D';
  if (fixture.playerRatings) {
    const entries = Object.entries(fixture.playerRatings);
    if (entries.length > 0) {
      let bestId = entries[0][0];
      let bestRating = entries[0][1];
      for (const [pid, rating] of entries) {
        if (rating > bestRating) {
          bestId = pid;
          bestRating = rating;
        }
      }
      const matched =
        userClub?.players.find((p) => p.id === bestId) ??
        oppClub?.players.find((p) => p.id === bestId);
      if (matched) {
        standoutPlayer = `${matched.shortName} (${bestRating.toFixed(1)})`;
      } else if (standoutPlayer !== 'N/D') {
        standoutPlayer = `${standoutPlayer} (${bestRating.toFixed(1)})`;
      }
    }
  }

  const staminaPart =
    typeof context?.avgStarterStamina === 'number'
      ? `Fôlego médio ${Math.round(context.avgStarterStamina)}% · `
      : '';
  const fatigueAndDiscipline = `${staminaPart}${userYellowCards} amarelo(s), ${userRedCards} vermelho(s)`;

  const tacticalSummaryTrimmed = stats.tacticalSummary?.trim() ?? '';
  const tacticalImpactSummary =
    context?.userFormation && context?.oppFormation && tacticalSummaryTrimmed
      ? `${context.userFormation} vs ${context.oppFormation} — ${tacticalSummaryTrimmed}`
      : tacticalSummaryTrimmed
        ? tacticalSummaryTrimmed
        : context?.userFormation && context?.oppFormation
          ? `${context.userFormation} vs ${context.oppFormation}`
          : 'N/D';

  const qa: PostMatchReportQA = {
    scoreAndResult,
    expectedGoalsComparison,
    possessionAndTerritorial,
    shotEfficiency,
    defensiveSolidity,
    turningPoint,
    standoutPlayer,
    fatigueAndDiscipline,
    tacticalImpactSummary,
    nextWeekFocus: suggestedAction.reason,
  };

  const oppShiftEvent = [...fixture.events]
    .reverse()
    .find((e) => e.clubId === oppId && e.playerName.startsWith('Tática Rival'));
  const userSubEvents = fixture.events.filter((e) => e.type === 'sub' && e.clubId === userClubId);
  const userTacticEvents = fixture.events.filter(
    (e) =>
      e.clubId === userClubId &&
      (e.playerName.startsWith('Esquema:') ||
        e.playerName.startsWith('Instrução:') ||
        e.playerName.startsWith('Reorg.'))
  );

  const sevenPoints: CausalPostMatchPoint[] = [
    {
      key: 'superiority',
      title: 'Onde houve superioridade',
      detail:
        userPoss >= 55 && xgDiff >= 0.25
          ? `Controle de bola (${userPoss}%) convertido em perigo real (${userXG.toFixed(2)} xG).`
          : xgDiff >= 0.35
            ? `Verticalidade eficiente: mais perigo criado (${userXG.toFixed(2)} xG) mesmo com ${userPoss}% de posse.`
            : oppPoss >= 55 && won
              ? `Compactação defensiva neutralizou a posse rival (${oppPoss}%) e decidiu nos contra-ataques.`
              : `Disputa equilibrada no meio-campo (${userPoss}% x ${oppPoss}% de posse).`,
    },
    {
      key: 'vulnerability',
      title: 'Onde houve vulnerabilidade',
      detail:
        oppXG >= 1.4 || oppGoals >= 2
          ? `Bloco cedeu ${oppShots} chutes (${oppOnTarget} no alvo · ${oppXG.toFixed(2)} xG sofridos).`
          : userRedCards > 0
            ? `${userRedCards} expulsão(ões) abriram espaços no setor defensivo.`
            : `Setor bem protegido: apenas ${oppOnTarget} chute(s) certo(s) e ${oppXG.toFixed(2)} xG cedidos.`,
    },
    {
      key: 'chance_creation',
      title: 'Criação e qualidade das chances',
      detail:
        userShots > 0
          ? `${userShots} finalizações (${userOnTarget} no alvo · média ${(userXG / Math.max(1, userShots)).toFixed(2)} xG/chute) para ${userGoals} gol(s).`
          : `Nenhuma finalização registrada na partida (${userXG.toFixed(2)} xG).`,
    },
    {
      key: 'opponent_response',
      title: 'Resposta do adversário',
      detail: oppShiftEvent
        ? `${oppShiftEvent.minute}' — ${oppShiftEvent.text}`
        : `${oppLabel} manteve o plano tático sem virada brusca (${stats.awaySubstitutions === undefined ? 0 : isUserHome ? stats.awaySubstitutions : stats.homeSubstitutions} troca(s)).`,
    },
    {
      key: 'tactical_adjustment',
      title: 'Impacto dos ajustes do técnico',
      detail:
        userSubEvents.length > 0 || userTacticEvents.length > 0
          ? `${userSubEvents.length} substituição(ões) e ${userTacticEvents.length} comando(s) de beira de campo aplicados durante o jogo.`
          : `Sem alterações manuais durante a partida (${tacticalImpactSummary}).`,
    },
    {
      key: 'fatigue_impact',
      title: 'Impacto da fadiga no fim',
      detail:
        lateUserGoals > 0 && lateOppGoals === 0
          ? `${fatigueAndDiscipline} · Fôlego sustentou ${lateUserGoals} gol(s) após os 75'.`
          : lateOppGoals > 0
            ? `${fatigueAndDiscipline} · Equipe cedeu ${lateOppGoals} gol(s) a partir dos 75'.`
            : `${fatigueAndDiscipline} · Sem gols decisivos na reta final (75'+).`,
    },
    {
      key: 'decisive_player',
      title: 'Jogador decisivo',
      detail: standoutPlayer,
    },
  ];

  return {
    verdict,
    factors: factors.slice(0, 3),
    sevenPoints,
    qa,
    suggestedAction,
  };
}
