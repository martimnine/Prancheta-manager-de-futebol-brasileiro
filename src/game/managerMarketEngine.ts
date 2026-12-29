import type {
  Club,
  GameState,
  LeagueTier,
  ManagerInterviewQuestion,
  ManagerJobOpening,
  NewsItem,
} from './types';
import { getLeagueShortNameForTier, getLeagueTierFromId } from './competitionsEngine';
import { applyMidSeasonClubContext, getDismissalOffers, isCoachDismissed } from './coachEmployment';
import { appendWorldMemory } from './historyEngine';
import { computeStandings } from './matchEngine';

function buildOpeningId(seasonYear: number, day: number, clubId: string, kind: ManagerJobOpening['kind']): string {
  return `job-${seasonYear}-d${day}-${kind}-${clubId}`;
}

function buildClubContractMetadata(club: Club, tier: LeagueTier, pos: number): {
  monthlySalary: number;
  durationMonths: number;
  targetObjective: string;
  pressureLevel: 'Baixa' | 'Média' | 'Alta';
  firingRiskLevel: 'Baixo' | 'Moderado' | 'Alto';
} {
  const rep = club.reputation;
  const monthlySalary = Math.round(rep * (tier === 1 ? 2_600 : tier === 2 ? 1_900 : 1_300));
  const durationMonths = club.clubProfile?.archetypes.includes('protege_treinador') ? 36 : 24;
  const targetObjective =
    tier === 1
      ? rep >= 80
        ? 'Brigar pelo G4 e vaga continental'
        : pos >= 14
          ? 'Garantir permanência na Série A'
          : 'Terminar na metade superior da tabela'
      : 'Disputar acesso à divisão superior';
  const pressureLevel: 'Baixa' | 'Média' | 'Alta' =
    club.clubProfile?.archetypes.includes('troca_muito_treinador') || rep >= 79
      ? 'Alta'
      : rep >= 70
        ? 'Média'
        : 'Baixa';
  const firingRiskLevel: 'Baixo' | 'Moderado' | 'Alto' =
    club.inCrisis || club.clubProfile?.archetypes.includes('troca_muito_treinador')
      ? 'Alto'
      : pressureLevel === 'Alta' || pos >= 14
        ? 'Moderado'
        : 'Baixo';

  return { monthlySalary, durationMonths, targetObjective, pressureLevel, firingRiskLevel };
}

function buildInterviewQuestions(opening: ManagerJobOpening, club?: Club): ManagerInterviewQuestion[] {
  const philosophy = club?.coachProfile ?? 'equilibrado';
  const isFormador = club?.clubProfile?.archetypes.includes('formador') || club?.clubProfile?.archetypes.includes('dependente_base');
  const isEndividado = club?.clubProfile?.archetypes.includes('endividado') || club?.clubProfile?.archetypes.includes('pequeno_sustentavel');

  return [
    {
      id: 'q-philosophy',
      prompt: `Qual modelo tático você pretende implantar imediatamente no ${opening.shortName}?`,
      options: [
        {
          id: 'ph-match',
          label:
            philosophy === 'ofensivo'
              ? 'Futebol propositivo, linhas altas e protagonismo com a bola.'
              : philosophy === 'reativo'
                ? 'Solidez defensiva, bloco compacto e transições letais.'
                : 'Equilíbrio competitivo adaptado ao elenco disponível.',
          score: 26,
        },
        {
          id: 'ph-neutral',
          label: 'Ajuste gradual rodada a rodada priorizando resultados seguros.',
          score: 18,
        },
        {
          id: 'ph-rigid',
          label: 'Impor ruptura tática radical mesmo sem peças para o esquema.',
          score: 8,
        },
      ],
    },
    {
      id: 'q-budget',
      prompt: `Como pretende equilibrar elenco, base Sub-20 e orçamento de ${opening.shortName}?`,
      options: [
        {
          id: 'bg-aligned',
          label: isFormador || isEndividado
            ? 'Valorizar a base Sub-20 e manter disciplina rígida na folha salarial.'
            : 'Usar a verba de forma cirúrgica para reforços titulares sem inflar a folha.',
          score: 24,
        },
        {
          id: 'bg-safe',
          label: 'Avaliar o elenco por 3 semanas antes de sugerir qualquer compra.',
          score: 16,
        },
        {
          id: 'bg-spend',
          label: 'Exigir pacote imediato de contratações caras para assumir o cargo.',
          score: 6,
        },
      ],
    },
    {
      id: 'q-pressure',
      prompt: `A meta é "${opening.targetObjective ?? 'competir na tabela'}". Como lida com a pressão da torcida?`,
      options: [
        {
          id: 'pr-leader',
          label: 'Comunicação clara com diretoria e vestiário fechado nas semanas decisivas.',
          score: 22,
        },
        {
          id: 'pr-pragmatic',
          label: 'Foco exclusivo no próximo jogo para somar pontos rapidamente.',
          score: 16,
        },
        {
          id: 'pr-deflect',
          label: 'Resultados dependem apenas de investimento externo da diretoria.',
          score: 7,
        },
      ],
    },
  ];
}

/**
 * Deterministically refreshes mid-season managerial job openings and direct club approaches.
 * Also supports emergency rescue openings if the user is under sacking threat or dismissed.
 */
export function refreshMidSeasonJobMarket(
  state: GameState,
  options?: { forceEmergency?: boolean }
): ManagerJobOpening[] {
  if (isCoachDismissed(state)) return getDismissalOffers(state);
  const existing = (state.managerJobOpenings ?? []).filter(
    (o) =>
      o.clubId !== state.userClubId &&
      o.expiresDay >= state.currentDay &&
      state.clubs.some((c) => c.id === o.clubId)
  );

  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const coachRep = state.coachHistory?.reputation ?? 62;
  const recentTitlesMemory = (state.worldMemory ?? []).filter(
    (m) => (m.kind === 'title' || m.kind === 'promotion') && m.clubId === state.userClubId
  ).length;
  const recentCrisisMemory = (state.worldMemory ?? []).filter(
    (m) => (m.kind === 'crisis' || m.kind === 'relegation') && m.clubId === state.userClubId
  ).length;
  const effectiveRep = Math.max(
    40,
    Math.min(99, coachRep + recentTitlesMemory * 3 - recentCrisisMemory * 2)
  );
  const forceEmergency = Boolean(options?.forceEmergency);

  if (!forceEmergency && existing.length >= 3 && state.currentDay % 12 !== 0) {
    return existing;
  }

  // Compute rank per league for realistic pressure
  const rankByClub = new Map<string, number>();
  const leagueIds = Array.from(new Set(state.clubs.map((c) => c.leagueId)));
  for (const lid of leagueIds) {
    const table = computeStandings(state.clubs, state.fixtures, lid, state.competitions);
    table.forEach((row, idx) => rankByClub.set(row.clubId, idx + 1));
  }

  const candidates = state.clubs
    .filter((c) => c.id !== state.userClubId)
    .map((c) => {
      const tier: LeagueTier = getLeagueTierFromId(c.leagueId);
      const pos = rankByClub.get(c.id) ?? 10;
      const hash = Math.abs(
        (state.seasonYear * 73 + Math.floor(state.currentDay / 10) * 37 + c.id.charCodeAt(c.id.length - 1) * 19) | 0
      );
      const underperforming =
        (tier === 1 && c.reputation >= 76 && pos >= 11) ||
        (tier === 1 && pos >= 15) ||
        (tier >= 2 && pos >= 7);
      const styleAffinity = c.coachProfile === state.coach.philosophy || (c.country === state.coach.nationality);
      const directInterest =
        !forceEmergency &&
        effectiveRep >= c.reputation - (styleAffinity ? 12 : 8) &&
        (state.boardConfidence >= 65 || recentTitlesMemory > 0 || (userClub && (rankByClub.get(userClub.id) ?? 10) <= 6));
      return { club: c, tier, pos, underperforming, directInterest, styleAffinity, hash };
    });

  const openings: ManagerJobOpening[] = [...existing];
  const usedClubIds = new Set(openings.map((o) => o.clubId));

  if (forceEmergency) {
    const rescues = candidates
      .filter((c) => !usedClubIds.has(c.club.id))
      .sort((a, b) => Math.abs(a.club.reputation - Math.min(72, effectiveRep + 4)) - Math.abs(b.club.reputation - Math.min(72, effectiveRep + 4)));
    for (const item of rescues.slice(0, 3)) {
      usedClubIds.add(item.club.id);
      const meta = buildClubContractMetadata(item.club, item.tier, item.pos);
      openings.unshift({
        id: buildOpeningId(state.seasonYear, state.currentDay, item.club.id, 'resgate'),
        clubId: item.club.id,
        clubName: item.club.name,
        shortName: item.club.shortName,
        leagueName: getLeagueShortNameForTier(item.tier),
        tier: item.tier,
        reputation: item.club.reputation,
        budget: item.club.budget,
        currentPosition: item.pos,
        reason: 'Diretoria busca mudança imediata no comando para reagir na temporada.',
        kind: 'resgate',
        minReputation: 0,
        createdDay: state.currentDay,
        expiresDay: state.currentDay + 25,
        applicationStatus: 'offered',
        ...meta,
      });
    }
    return openings.slice(0, 5);
  }

  // Regular mid-season vacancies + direct invitations
  const sortedVacancies = candidates
    .filter((c) => !usedClubIds.has(c.club.id))
    .sort((a, b) => {
      const scoreA = (a.underperforming ? 40 : 0) + (a.directInterest ? 20 : 0) + (a.styleAffinity ? 6 : 0) + (a.hash % 25);
      const scoreB = (b.underperforming ? 40 : 0) + (b.directInterest ? 20 : 0) + (b.styleAffinity ? 6 : 0) + (b.hash % 25);
      return scoreB - scoreA || a.club.id.localeCompare(b.club.id);
    });

  for (const item of sortedVacancies) {
    if (openings.length >= 4) break;
    usedClubIds.add(item.club.id);
    const isDirect = item.directInterest && !openings.some((o) => o.kind === 'convite_direto');
    const meta = buildClubContractMetadata(item.club, item.tier, item.pos);
    const kind: ManagerJobOpening['kind'] = isDirect ? 'convite_direto' : 'vaga_aberta';
    const minRep = isDirect ? 0 : Math.max(30, item.club.reputation - (item.styleAffinity ? 20 : 16));
    openings.push({
      id: buildOpeningId(state.seasonYear, state.currentDay, item.club.id, kind),
      clubId: item.club.id,
      clubName: item.club.name,
      shortName: item.club.shortName,
      leagueName: getLeagueShortNameForTier(item.tier),
      tier: item.tier,
      reputation: item.club.reputation,
      budget: item.club.budget,
      currentPosition: item.pos,
      reason: isDirect
        ? `Seu trabalho e histórico recente chamaram atenção da diretoria do ${item.club.shortName}, que enviou convite direto.`
        : item.underperforming
          ? `Campanha abaixo do esperado (${item.pos}º lugar) abriu processo seletivo no comando técnico.`
          : `Clube avalia candidatos para novo ciclo esportivo nesta temporada.`,
      kind,
      minReputation: minRep,
      createdDay: state.currentDay,
      expiresDay: state.currentDay + 22,
      applicationStatus: isDirect ? 'offered' : 'none',
      ...meta,
    });
  }

  return openings.slice(0, 4);
}

/**
 * Submits user's formal candidacy to an open job vacancy and generates 3 board interview questions.
 */
export function applyForManagerJob(
  state: GameState,
  openingId: string
): { state: GameState; questions?: ManagerInterviewQuestion[]; error?: string } {
  const openings = state.managerJobOpenings ?? [];
  const opening = openings.find((o) => o.id === openingId);
  if (!opening) {
    return { state, error: 'Vaga não encontrada no mercado de técnicos.' };
  }
  const club = state.clubs.find((c) => c.id === opening.clubId);
  const coachRep = state.coachHistory?.reputation ?? 62;
  if (opening.kind === 'vaga_aberta' && coachRep + 8 < opening.minReputation) {
    return {
      state,
      error: `Currículo ainda distante do exigido pela diretoria (Rep. mínima ~${opening.minReputation - 8}, atual ${coachRep}).`,
    };
  }
  const questions = opening.interviewQuestions?.length
    ? opening.interviewQuestions
    : buildInterviewQuestions(opening, club);

  const nextOpenings = openings.map((o) =>
    o.id === openingId
      ? { ...o, applicationStatus: 'applied' as const, interviewQuestions: questions }
      : o
  );

  return {
    state: {
      ...state,
      managerJobOpenings: nextOpenings,
      updatedAt: new Date().toISOString(),
    },
    questions,
  };
}

/**
 * Evaluates a 3-question interview factoring answers, coach reputation, nationality, philosophy fit, and historical memory.
 */
export function completeManagerInterview(
  state: GameState,
  openingId: string,
  selectedOptionIds: string[]
): { state: GameState; accepted: boolean; score: number; feedback: string; error?: string } {
  const openings = state.managerJobOpenings ?? [];
  const opening = openings.find((o) => o.id === openingId);
  if (!opening) {
    return { state, accepted: false, score: 0, feedback: '', error: 'Vaga não encontrada.' };
  }
  const club = state.clubs.find((c) => c.id === opening.clubId);
  const questions = opening.interviewQuestions?.length
    ? opening.interviewQuestions
    : buildInterviewQuestions(opening, club);

  let answerPoints = 0;
  questions.forEach((q, idx) => {
    const pickedId = selectedOptionIds[idx];
    const opt = q.options.find((o) => o.id === pickedId) ?? q.options[1];
    answerPoints += opt?.score ?? 12;
  });

  const coachRep = state.coachHistory?.reputation ?? 62;
  const repEdge = Math.max(-14, Math.min(18, coachRep - opening.minReputation));
  const natBonus = club && club.country === state.coach.nationality ? 4 : 0;
  const styleBonus =
    club &&
    ((club.coachProfile === 'ofensivo' && state.coach.philosophy === 'ofensivo') ||
      (club.coachProfile === 'reativo' && state.coach.philosophy === 'contra-ataque') ||
      (club.coachProfile === 'equilibrado' && state.coach.philosophy === 'equilibrado'))
      ? 6
      : 0;
  const titleBonus = Math.min(8, (state.coachHistory?.titles ?? 0) * 3 + (state.coachHistory?.promotions ?? 0) * 2);
  const crisisPenalty = Math.min(8, (state.coachHistory?.dismissals ?? 0) * 4);

  const totalScore = Math.max(0, Math.min(100, Math.round(answerPoints + repEdge + natBonus + styleBonus + titleBonus - crisisPenalty)));
  const accepted = totalScore >= 60;
  const feedback = accepted
    ? `Entrevista aprovada (${totalScore}/100)! Diretoria do ${opening.shortName} formalizou proposta oficial.`
    : `Entrevista encerrada (${totalScore}/100). O conselho optou por outro perfil neste momento.`;

  const nextOpenings = openings.map((o) =>
    o.id === openingId
      ? {
          ...o,
          applicationStatus: accepted ? ('offered' as const) : ('rejected' as const),
          interviewScore: totalScore,
          interviewFeedback: feedback,
          interviewQuestions: questions,
        }
      : o
  );

  return {
    state: {
      ...state,
      managerJobOpenings: nextOpenings,
      news: [
        {
          id: `news-int-${state.seasonYear}-d${state.currentDay}-${opening.clubId}`,
          day: state.currentDay,
          category: 'diretoria' as const,
          title: accepted
            ? `Proposta oficial do ${opening.shortName} na mesa!`
            : `${opening.shortName} agradece entrevista, mas segue no mercado`,
          body: feedback,
          read: false,
        },
        ...state.news,
      ].slice(0, 45),
      updatedAt: new Date().toISOString(),
    },
    accepted,
    score: totalScore,
    feedback,
  };
}

/**
 * Pure mid-season club switch: moves the user manager to an open club vacancy without breaking
 * the active season calendar, standings, or history, while resetting transient club-scoped state.
 */
export function acceptMidSeasonManagerJob(
  state: GameState,
  openingId: string
): { state: GameState; error?: string } {
  const dismissed = isCoachDismissed(state);
  const openings = dismissed ? getDismissalOffers(state) : state.managerJobOpenings ?? [];
  const opening = openings.find((o) => o.id === openingId);
  if (!opening) {
    return { state, error: 'Esta vaga não está mais disponível no mercado de técnicos.' };
  }
  const targetClub = state.clubs.find((c) => c.id === opening.clubId);
  if (!targetClub) {
    return { state, error: 'Clube da vaga não encontrado no save.' };
  }
  const coachRep = state.coachHistory?.reputation ?? 62;
  if (opening.applicationStatus === 'rejected') {
    return { state, error: 'O clube encerrou sua candidatura após a entrevista.' };
  }
  if (opening.applicationStatus === 'applied') {
    return { state, error: 'Conclua a entrevista com a diretoria antes de assinar o contrato.' };
  }
  if (
    opening.kind === 'vaga_aberta' &&
    opening.applicationStatus !== 'offered' &&
    coachRep < opening.minReputation
  ) {
    return {
      state,
      error: `Diretoria exige reputação mínima de ${opening.minReputation} (sua atual: ${coachRep}).`,
    };
  }

  const oldClub = state.clubs.find((c) => c.id === state.userClubId);
  const nextClubs = state.clubs.map((c) =>
    c.id === targetClub.id ? { ...c, managerName: state.coach.name } : c
  );

  const newsItem: NewsItem = {
    id: `news-job-switch-${state.seasonYear}-d${state.currentDay}-${targetClub.id}`,
    day: state.currentDay,
    category: 'clube',
    title: `Bomba no mercado! ${state.coach.name} assume o ${targetClub.name}`,
    body: oldClub
      ? `Após deixar o ${oldClub.name}, ${state.coach.name} aceitou o desafio no ${targetClub.name} (${opening.leagueName}) ainda durante a temporada ${state.seasonYear}.`
      : `${state.coach.name} assume oficialmente o comando do ${targetClub.name}.`,
    read: false,
  };

  const prevDismissals =
    !dismissed && (state.coachFired || Boolean(state.sackedAlert))
      ? (state.coachHistory?.dismissals ?? 0) + 1
      : (state.coachHistory?.dismissals ?? 0);

  const nextCoachHistory = state.coachHistory
    ? {
        ...state.coachHistory,
        dismissals: prevDismissals,
        clubsManaged: Array.from(new Set([...state.coachHistory.clubsManaged, targetClub.name])),
        decisionsLog: [
          {
            day: state.currentDay,
            season: state.seasonYear,
            summary: `Assumiu o ${targetClub.name} no meio da temporada ${state.seasonYear}.`,
          },
          ...state.coachHistory.decisionsLog,
        ].slice(0, 60),
      }
    : state.coachHistory;

  const nextMemory = appendWorldMemory(state.worldMemory, {
    id: `mem-mgr-switch-${state.seasonYear}-d${state.currentDay}-${targetClub.id}`,
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'manager_change',
    clubId: targetClub.id,
    summary: `${state.coach.name} assumiu o comando do ${targetClub.name}.`,
  });

  const nextState: GameState = {
    ...state,
    userClubId: targetClub.id,
    leagueId: targetClub.leagueId,
    clubs: nextClubs,
    boardConfidence: opening.kind === 'resgate' ? 68 : 74,
    supporterConfidence: opening.kind === 'resgate' ? 64 : 72,
    boardAlertActive: false,
    ultimatumRemaining: null,
    coachFired: false,
    sackedAlert: null,
    transferNegotiation: null,
    transferSession: null,
    opponentInstruction: null,
    activePromises: [],
    conversations: [],
    pendingPress: null,
    pendingScene: null,
    coachHistory: nextCoachHistory,
    worldMemory: nextMemory,
    managerJobOpenings: openings.filter((o) => o.id !== openingId && o.clubId !== targetClub.id),
    news: [newsItem, ...state.news].slice(0, 45),
    updatedAt: new Date().toISOString(),
  };

  return { state: applyMidSeasonClubContext(state, nextState, opening) };
}

/** Aceita uma das ofertas feitas após a demissão, pelo ID da oferta ou do clube. */
export function acceptDismissalOffer(
  state: GameState,
  offerOrClubId: string
): { state: GameState; error?: string } {
  if (!isCoachDismissed(state)) return { state, error: 'Não há demissão pendente.' };
  const offer = getDismissalOffers(state).find((o) => o.id === offerOrClubId || o.clubId === offerOrClubId);
  if (!offer) return { state, error: 'Esta proposta não está disponível.' };
  return acceptMidSeasonManagerJob(state, offer.id);
}
