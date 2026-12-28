import type {
  Club,
  DefensiveLine,
  FieldWidth,
  GameState,
  MatchFixture,
  Mentality,
  Pressing,
  ScreenId,
  TacticalStyle,
  TrainingFocus,
} from './types';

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

export interface OnboardingStep {
  id: string;
  label: string;
  hint: string;
  done: boolean;
  targetScreen: ScreenId;
  ctaLabel: string;
  navigationIntent?: ScreenNavigationIntent;
}

export interface OnboardingChecklist {
  visible: boolean;
  completedCount: number;
  totalCount: number;
  steps: OnboardingStep[];
}

export interface CausalPostMatchFactor {
  label: string;
  impact: 'positive' | 'negative' | 'neutral';
  detail: string;
}

export interface CausalPostMatchReport {
  verdict: string;
  factors: CausalPostMatchFactor[];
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

  const expiringImportant = userClub.players.filter(
    (p) => p.contractYears <= 1 && (userClub.startingIds.includes(p.id) || p.overall >= 72)
  );
  if (expiringImportant.length > 0) {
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

  const topYouth = [...userClub.youthAcademy].sort((a, b) => b.potential - a.potential)[0];
  if (topYouth && topYouth.potential >= 76 && state.promotedYouthCount === 0 && state.currentDay >= 5) {
    items.push({
      id: `dec-youth-${topYouth.id}`,
      priority: 'info',
      category: 'base',
      title: `Promessa na Base: ${topYouth.shortName}`,
      detail: `Potencial ${topYouth.potential} disponível na peneira Sub-20.`,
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
 * Checklist de primeiros passos para guiar o jogador novo durante a 1ª semana / estreia.
 */
export function computeOnboardingChecklist(state: GameState): OnboardingChecklist {
  const userClub = findUserClub(state);
  const blockedCount = userClub.startingIds.filter((id) => {
    const p = userClub.players.find((pl) => pl.id === id);
    return p ? p.injuredDays > 0 || p.suspensionMatches > 0 : false;
  }).length;

  const lineupReady = userClub.startingIds.length >= 11 && blockedCount === 0;
  const trainingDefined = Boolean(state.trainingIntensity) || state.trainingFocus !== 'tatico' || state.currentDay >= 2;
  const matchReached = hasMatchTodaySafe(state) || Boolean(state.lastMatchId);
  const firstMatchPlayed = Boolean(state.lastMatchId);

  const steps: OnboardingStep[] = [
    {
      id: 'lineup',
      label: 'Conferir 11 titulares',
      hint: 'Garanta que nenhum titular está suspenso ou no departamento médico.',
      done: lineupReady,
      targetScreen: 'tactics',
      ctaLabel: 'Tática',
    },
    {
      id: 'training',
      label: 'Ajustar foco de treino',
      hint: 'Defina o foco da semana e a intensidade física do grupo.',
      done: trainingDefined,
      targetScreen: 'club_ops',
      ctaLabel: 'Treino',
      navigationIntent: { clubOpsTab: 'training_youth' },
    },
    {
      id: 'calendar',
      label: 'Chegar ao dia de jogo',
      hint: 'Avance o calendário resolvendo pendências pelo caminho.',
      done: matchReached,
      targetScreen: 'matchday',
      ctaLabel: 'Partida',
    },
    {
      id: 'debut',
      label: 'Disputar a 1ª partida',
      hint: 'Comande sua estreia ao vivo ou em lances importantes.',
      done: firstMatchPlayed,
      targetScreen: 'matchday',
      ctaLabel: 'Jogar',
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;
  const visible =
    !state.seasonFinished &&
    state.currentDay <= 21 &&
    (!allDone || state.currentDay <= 5);

  return {
    visible,
    completedCount,
    totalCount: steps.length,
    steps,
  };
}

/**
 * Gera diagnóstico tático causal pós-jogo baseado em estatísticas e eventos reais da partida.
 */
export function buildCausalPostMatchReport(
  fixture: MatchFixture,
  userClubId: string,
  clubs: Club[]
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
  const userXG = isUserHome ? (stats.homeXG ?? userShots * 0.1) : (stats.awayXG ?? userShots * 0.1);
  const oppXG = isUserHome ? (stats.awayXG ?? oppShots * 0.1) : (stats.homeXG ?? oppShots * 0.1);

  const oppId = isUserHome ? fixture.awayClubId : fixture.homeClubId;
  const oppClub = clubs.find((c) => c.id === oppId);
  const oppLabel = oppClub?.shortName ?? 'adversário';

  const userRedCards = fixture.events.filter((e) => e.type === 'red' && e.clubId === userClubId).length;
  const oppRedCards = fixture.events.filter((e) => e.type === 'red' && e.clubId === oppId).length;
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

  return {
    verdict,
    factors: factors.slice(0, 3),
    suggestedAction,
  };
}
