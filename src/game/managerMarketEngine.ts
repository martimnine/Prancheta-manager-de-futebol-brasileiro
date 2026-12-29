import type {
  BoardObjective,
  Club,
  CoachHistoryRecord,
  FormResult,
  GameState,
  LeagueTier,
  ManagerInterviewQuestion,
  ManagerJobOpening,
  NewsItem,
} from './types';
import { getLeagueShortNameForTier, getLeagueTierFromId } from './competitionsEngine';
import { appendWorldMemory } from './historyEngine';
import { computeStandings } from './matchEngine';
import { evaluateBoardObjectives } from './careerGuidance';
import { pickBestLineup } from './worldGenerator';

const REPLACEMENT_AI_MANAGERS = [
  'Eduardo Baptista',
  'Cláudio Tencati',
  'Marcelo Cabo',
  'Jair Ventura',
  'Thiago Carpini',
  'Mozart Santos',
  'Hélio dos Anjos',
  'Fábio Carille',
  'Umberto Louzer',
  'Léo Condé',
  'Guto Ferreira',
  'Vagner Mancini',
];

function pickReplacementAiManager(
  club: Club,
  departingCoachName: string,
  seasonYear: number,
  day: number
): string {
  const pool = REPLACEMENT_AI_MANAGERS.filter(
    (name) => name.trim().toLowerCase() !== departingCoachName.trim().toLowerCase()
  );
  let hash = seasonYear * 31 + day * 17;
  for (let i = 0; i < club.id.length; i += 1) {
    hash = (hash * 33 + club.id.charCodeAt(i)) | 0;
  }
  return pool[Math.abs(hash) % pool.length] ?? 'Técnico Interino';
}

function buildTargetClubObjectives(params: {
  targetClub: Club;
  opening: ManagerJobOpening;
  leagueShort: string;
  seasonYear: number;
  targetObjective: string;
}): BoardObjective[] {
  const { targetClub, opening, leagueShort, seasonYear, targetObjective } = params;
  const targetRankMax =
    opening.tier === 1
      ? targetClub.reputation >= 80
        ? 4
        : opening.currentPosition >= 14
          ? 16
          : 10
      : 4;

  return [
    {
      id: `obj-rank-${seasonYear}-${targetClub.id}`,
      title: `${targetObjective} (${leagueShort} ${seasonYear})`,
      category: 'esportiva',
      targetRankMax,
      status: 'em_andamento',
      deadlineSeasonYear: seasonYear,
    },
    {
      id: `obj-fin-${seasonYear}-${targetClub.id}`,
      title: 'Manter saldo financeiro positivo no caixa do clube',
      category: 'financeira',
      keepPositiveBalance: true,
      status: targetClub.budget >= 0 ? 'cumprido' : 'em_risco',
      deadlineSeasonYear: seasonYear,
    },
  ];
}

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

interface ClubTableSnapshot {
  pos: number;
  leagueSize: number;
  played: number;
  points: number;
  ppgPct: number;
  recentLosses: number;
  trailingLossStreak: number;
  topRepThreshold: number;
}

interface ManagerMarketCandidate {
  club: Club;
  tier: LeagueTier;
  pos: number;
  leagueSize: number;
  played: number;
  points: number;
  ppgPct: number;
  inRelegationZone: boolean;
  highRepStruggling: boolean;
  promotionCandidateOutsideG4: boolean;
  lowPointsRate: boolean;
  negativeRun: boolean;
  underperforming: boolean;
  severityScore: number;
  directInterest: boolean;
  styleAffinity: boolean;
  hash: number;
}

function countTrailingLosses(recentForm: FormResult[]): number {
  let streak = 0;
  for (let i = recentForm.length - 1; i >= 0; i -= 1) {
    if (recentForm[i] === 'D') streak += 1;
    else break;
  }
  return streak;
}

function buildRealisticOpeningReason(
  item: ManagerMarketCandidate,
  kind: ManagerJobOpening['kind']
): string {
  const leagueShort = getLeagueShortNameForTier(item.tier);
  const roundsLabel = `${item.played} ${item.played === 1 ? 'rodada' : 'rodadas'}`;

  if (kind === 'resgate') {
    if (item.played >= 4) {
      if (item.inRelegationZone) {
        return `${item.pos}º na ${leagueShort} após ${roundsLabel} (Z4) — diretoria busca mudança imediata no comando.`;
      }
      return `${item.pos}º na ${leagueShort} após ${roundsLabel} (${item.ppgPct}% de aproveitamento) — diretoria busca reação imediata no comando.`;
    }
    return `Diretoria do ${item.club.shortName} abriu contato emergencial para você assumir o projeto imediatamente.`;
  }

  if (kind === 'convite_direto') {
    return `${item.pos}º na ${leagueShort} após ${roundsLabel} — diretoria do ${item.club.shortName} pressionada enviou convite direto pelo seu trabalho.`;
  }

  if (item.inRelegationZone) {
    return `${item.pos}º na ${leagueShort} após ${roundsLabel} — zona de rebaixamento, diretoria pressionada.`;
  }
  if (item.club.inCrisis) {
    return `${item.pos}º na ${leagueShort} após ${roundsLabel} — crise interna abriu vaga imediata no comando.`;
  }
  if (item.tier === 1 && item.highRepStruggling) {
    return `${item.pos}º na ${leagueShort} após ${roundsLabel} — fora do G8 e abaixo da expectativa, diretoria pressionada.`;
  }
  if (item.tier >= 2 && item.promotionCandidateOutsideG4) {
    return `${item.pos}º na ${leagueShort} após ${roundsLabel} — candidato ao acesso fora do G4, diretoria abriu processo seletivo.`;
  }
  if (item.lowPointsRate || item.negativeRun) {
    return `${item.pos}º na ${leagueShort} após ${roundsLabel} (${item.ppgPct}% de aproveitamento) — sequência negativa abriu vaga no comando.`;
  }
  return `${item.pos}º na ${leagueShort} após ${roundsLabel} — diretoria avalia mudança no comando técnico.`;
}

/**
 * Deterministically refreshes mid-season managerial job openings and direct club approaches.
 * Also supports emergency rescue openings if the user is under sacking threat or dismissed.
 */
export function refreshMidSeasonJobMarket(
  state: GameState,
  options?: { forceEmergency?: boolean }
): ManagerJobOpening[] {
  const forceEmergency = Boolean(options?.forceEmergency);

  // Compute standings snapshot per league for realistic table-based pressure
  const snapshotByClub = new Map<string, ClubTableSnapshot>();
  const leagueIds = Array.from(new Set(state.clubs.map((c) => c.leagueId)));
  let maxRoundsPlayed = 0;

  for (const lid of leagueIds) {
    const table = computeStandings(state.clubs, state.fixtures, lid, state.competitions);
    const leagueReps = state.clubs
      .filter((c) => c.leagueId === lid)
      .map((c) => c.reputation)
      .sort((a, b) => b - a);
    const topRepThreshold =
      leagueReps[Math.min(3, Math.max(0, leagueReps.length - 1))] ?? 62;

    table.forEach((row, idx) => {
      if (row.played > maxRoundsPlayed) maxRoundsPlayed = row.played;
      const ppgPct = row.played > 0 ? Math.round((row.points / (row.played * 3)) * 100) : 0;
      const recentLosses = row.recentForm.filter((r) => r === 'D').length;
      const trailingLossStreak = countTrailingLosses(row.recentForm);
      snapshotByClub.set(row.clubId, {
        pos: idx + 1,
        leagueSize: table.length,
        played: row.played,
        points: row.points,
        ppgPct,
        recentLosses,
        trailingLossStreak,
        topRepThreshold,
      });
    });
  }

  // Before Round 4 (and not in emergency dismissal), clubs just started the season with their managers
  if (!forceEmergency && maxRoundsPlayed < 4) {
    return [];
  }

  const existing = (state.managerJobOpenings ?? [])
    .filter(
      (o) =>
        o.clubId !== state.userClubId &&
        o.expiresDay >= state.currentDay &&
        state.clubs.some((c) => c.id === o.clubId)
    )
    .map((o) => {
      const snap = snapshotByClub.get(o.clubId);
      return snap ? { ...o, currentPosition: snap.pos } : o;
    });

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

  if (!forceEmergency && existing.length >= 3 && state.currentDay % 12 !== 0) {
    return existing;
  }

  const userPos = userClub ? (snapshotByClub.get(userClub.id)?.pos ?? 10) : 10;

  const candidates: ManagerMarketCandidate[] = state.clubs
    .filter((c) => c.id !== state.userClubId)
    .map((c) => {
      const tier: LeagueTier = getLeagueTierFromId(c.leagueId);
      const snap = snapshotByClub.get(c.id);
      const pos = snap?.pos ?? 10;
      const leagueSize = snap?.leagueSize ?? 20;
      const played = snap?.played ?? 0;
      const points = snap?.points ?? 0;
      const ppgPct = snap?.ppgPct ?? 0;
      const recentLosses = snap?.recentLosses ?? 0;
      const trailingLossStreak = snap?.trailingLossStreak ?? 0;
      const topRepThreshold = snap?.topRepThreshold ?? 62;
      const z4Start =
        leagueSize >= 17 ? 17 : Math.max(leagueSize - 3, Math.ceil(leagueSize * 0.75));

      const hash = Math.abs(
        (state.seasonYear * 73 + Math.floor(state.currentDay / 10) * 37 + c.id.charCodeAt(c.id.length - 1) * 19) | 0
      );

      const inRelegationZone = played >= 4 && pos >= z4Start;
      const lowPointsRate = played >= 4 && ppgPct < 35;
      const negativeRun = played >= 4 && (trailingLossStreak >= 3 || recentLosses >= 4);
      const highRepStruggling =
        tier === 1 && played >= 4 && c.reputation >= 76 && (pos > 8 || pos >= 15);
      const promotionCandidateOutsideG4 =
        tier >= 2 &&
        played >= 4 &&
        (c.reputation >= 62 || c.reputation >= topRepThreshold) &&
        pos > 4;

      const underperforming =
        tier === 1
          ? highRepStruggling || inRelegationZone || Boolean(c.inCrisis) || lowPointsRate
          : promotionCandidateOutsideG4 ||
            inRelegationZone ||
            Boolean(c.inCrisis) ||
            negativeRun ||
            lowPointsRate;

      let severityScore = 0;
      if (inRelegationZone) severityScore += 60;
      if (c.inCrisis) severityScore += 50;
      if (highRepStruggling) severityScore += pos >= 15 ? 48 : 34;
      if (promotionCandidateOutsideG4) severityScore += 36;
      if (lowPointsRate) severityScore += 28;
      if (negativeRun) severityScore += 20;
      if (tier === 1 && played >= 4 && pos >= 15) severityScore += 14;

      const styleAffinity =
        c.coachProfile === state.coach.philosophy || c.country === state.coach.nationality;
      const directInterest =
        !forceEmergency &&
        underperforming &&
        effectiveRep >= c.reputation - (styleAffinity ? 12 : 8) &&
        (state.boardConfidence >= 65 || recentTitlesMemory > 0 || userPos <= 6);

      return {
        club: c,
        tier,
        pos,
        leagueSize,
        played,
        points,
        ppgPct,
        inRelegationZone,
        highRepStruggling,
        promotionCandidateOutsideG4,
        lowPointsRate,
        negativeRun,
        underperforming,
        severityScore,
        directInterest,
        styleAffinity,
        hash,
      };
    });

  const openings: ManagerJobOpening[] = [...existing];
  const usedClubIds = new Set(openings.map((o) => o.clubId));

  if (forceEmergency) {
    const targetRep = Math.min(74, effectiveRep + 4);
    const rescues = candidates
      .filter((c) => !usedClubIds.has(c.club.id))
      .sort((a, b) => {
        const pressureDiff = (b.underperforming ? 1 : 0) - (a.underperforming ? 1 : 0);
        if (pressureDiff !== 0) return pressureDiff;
        const repDistDiff =
          Math.abs(a.club.reputation - targetRep) - Math.abs(b.club.reputation - targetRep);
        if (repDistDiff !== 0) return repDistDiff;
        return b.severityScore - a.severityScore || a.club.id.localeCompare(b.club.id);
      });
    const desiredEmergencyCount = Math.max(0, 3 - openings.filter((o) => o.kind === 'resgate').length);
    for (const item of rescues.slice(0, Math.max(2, desiredEmergencyCount))) {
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
        reason: buildRealisticOpeningReason(item, 'resgate'),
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

  // Regular mid-season vacancies: only clubs genuinely under table/crisis pressure after 4+ rounds
  const sortedVacancies = candidates
    .filter((c) => !usedClubIds.has(c.club.id) && c.underperforming)
    .sort((a, b) => {
      const scoreA = a.severityScore + (a.directInterest ? 16 : 0) + (a.styleAffinity ? 5 : 0) + (a.hash % 11);
      const scoreB = b.severityScore + (b.directInterest ? 16 : 0) + (b.styleAffinity ? 5 : 0) + (b.hash % 11);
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
      reason: buildRealisticOpeningReason(item, kind),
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
  if (opening.expiresDay < state.currentDay) {
    return { state, error: 'Esta vaga expirou e não aceita mais candidaturas.' };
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
  if (opening.expiresDay < state.currentDay) {
    return {
      state,
      accepted: false,
      score: 0,
      feedback: 'Prazo da vaga encerrado.',
      error: 'Esta vaga expirou antes da conclusão da entrevista.',
    };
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
 * Declines a club's managerial offer or removes an opening without mutating the active club,
 * league, objectives, finances, or squad state.
 */
export function declineManagerJobOffer(
  state: GameState,
  openingId: string
): { state: GameState; error?: string } {
  const openings = state.managerJobOpenings ?? [];
  const opening = openings.find((o) => o.id === openingId);
  if (!opening) {
    return { state, error: 'Proposta não encontrada no mercado de técnicos.' };
  }

  const nextOpenings = openings.filter(
    (o) => o.id !== openingId && o.expiresDay >= state.currentDay
  );
  const currentClub = state.clubs.find((c) => c.id === state.userClubId);
  const newsItem: NewsItem = {
    id: `news-job-decline-${state.seasonYear}-d${state.currentDay}-${opening.clubId}`,
    day: state.currentDay,
    category: 'diretoria',
    title: `${state.coach.name} recusa investida do ${opening.shortName}`,
    body: currentClub
      ? `Treinador optou por seguir no comando do ${currentClub.name} e encerrou conversas com o ${opening.clubName}.`
      : `Treinador recusou a proposta do ${opening.clubName}.`,
    read: false,
  };

  return {
    state: {
      ...state,
      managerJobOpenings: nextOpenings,
      news: [newsItem, ...state.news].slice(0, 45),
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Pure mid-season club switch: moves the user manager to an open club vacancy without breaking
 * the active season calendar, standings, or history, while applying contract terms & objectives,
 * closing the previous stint in history, and updating the previous club cleanly.
 */
export function acceptMidSeasonManagerJob(
  state: GameState,
  openingId: string
): { state: GameState; error?: string } {
  const openings = state.managerJobOpenings ?? [];
  const opening = openings.find((o) => o.id === openingId);
  if (!opening) {
    return { state, error: 'Esta vaga não está mais disponível no mercado de técnicos.' };
  }
  if (opening.expiresDay < state.currentDay) {
    return { state, error: 'Esta proposta expirou e não pode mais ser aceita.' };
  }
  const targetClub = state.clubs.find((c) => c.id === opening.clubId);
  if (!targetClub) {
    return { state, error: 'Clube da vaga não encontrado no save.' };
  }
  if (targetClub.id === state.userClubId) {
    return { state, error: 'Você já está no comando deste clube.' };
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
  const fallbackMeta = buildClubContractMetadata(
    targetClub,
    opening.tier,
    opening.currentPosition
  );
  const monthlySalary = opening.monthlySalary ?? fallbackMeta.monthlySalary;
  const durationMonths = opening.durationMonths ?? fallbackMeta.durationMonths;
  const targetObjective = opening.targetObjective ?? fallbackMeta.targetObjective;

  const replacementManagerName = oldClub
    ? pickReplacementAiManager(oldClub, state.coach.name, state.seasonYear, state.currentDay)
    : undefined;

  const nextClubs = state.clubs.map((c) => {
    if (c.id === targetClub.id) {
      const validIds = new Set(c.players.map((p) => p.id));
      const hasValidLineup =
        c.startingIds.length === 11 && c.startingIds.every((id) => validIds.has(id));
      return {
        ...c,
        managerName: state.coach.name,
        startingIds: hasValidLineup
          ? c.startingIds
          : pickBestLineup(c.players, c.formation, c.customSlots),
      };
    }
    if (oldClub && c.id === oldClub.id) {
      const validIds = new Set(c.players.map((p) => p.id));
      const hasValidLineup =
        c.startingIds.length === 11 && c.startingIds.every((id) => validIds.has(id));
      return {
        ...c,
        managerName: replacementManagerName,
        startingIds: hasValidLineup
          ? c.startingIds
          : pickBestLineup(c.players, c.formation, c.customSlots),
      };
    }
    return c;
  });

  const targetLeagueComp = (state.competitions ?? []).find(
    (comp) => comp.id === targetClub.leagueId
  );
  const nextLeagueName = targetLeagueComp?.name ?? opening.leagueName;
  const nextLeagueShort =
    targetLeagueComp?.shortName ?? getLeagueShortNameForTier(opening.tier);
  const nextTotalRounds =
    targetLeagueComp?.rules.rounds ??
    (targetLeagueComp && targetLeagueComp.clubIds.length >= 2
      ? (targetLeagueComp.clubIds.length - 1) * 2
      : state.totalRounds);

  const newsItem: NewsItem = {
    id: `news-job-switch-${state.seasonYear}-d${state.currentDay}-${targetClub.id}`,
    day: state.currentDay,
    category: 'clube',
    title: `Bomba no mercado! ${state.coach.name} assume o ${targetClub.name}`,
    body: oldClub
      ? `Após deixar o ${oldClub.name} (que anunciou ${replacementManagerName}), ${state.coach.name} assinou por ${durationMonths} meses com o ${targetClub.name} (${nextLeagueShort}) com meta: ${targetObjective}.`
      : `${state.coach.name} assume oficialmente o comando do ${targetClub.name} por ${durationMonths} meses.`,
    read: false,
  };

  const prevDismissals =
    state.coachFired || Boolean(state.sackedAlert)
      ? (state.coachHistory?.dismissals ?? 0) + 1
      : (state.coachHistory?.dismissals ?? 0);

  const baseCoachHistory: CoachHistoryRecord = state.coachHistory
    ? {
        ...state.coachHistory,
        clubsManaged: [...state.coachHistory.clubsManaged],
        formationsUsed: { ...state.coachHistory.formationsUsed },
        decisionsLog: [...state.coachHistory.decisionsLog],
        seasons: [...state.coachHistory.seasons],
      }
    : {
        coachName: state.coach.name,
        reputation: 68,
        clubsManaged: oldClub ? [oldClub.name] : [],
        titles: state.trophies?.length ?? 0,
        promotions: 0,
        dismissals: 0,
        formationsUsed: {},
        decisionsLog: [],
        seasons: [],
      };

  // Close previous club stint in coachHistory so the transition is fully auditable
  if (oldClub) {
    if (!baseCoachHistory.clubsManaged.includes(oldClub.name)) {
      baseCoachHistory.clubsManaged.push(oldClub.name);
    }
    const oldTable = computeStandings(
      state.clubs,
      state.fixtures,
      oldClub.leagueId,
      state.competitions
    );
    const oldRankIdx = oldTable.findIndex((r) => r.clubId === oldClub.id);
    const oldRow = oldRankIdx >= 0 ? oldTable[oldRankIdx] : null;
    const oldComp = (state.competitions ?? []).find((c) => c.id === oldClub.leagueId);
    const oldClosedObjectives = evaluateBoardObjectives(state, {
      standingsOverride: oldTable,
      isSeasonEnd: false,
    }).map((obj) => ({
      id: obj.id,
      title: obj.title,
      status: obj.status,
      progressLabel: obj.progressLabel,
    }));

    if (
      !baseCoachHistory.seasons.some(
        (s) => s.season === state.seasonYear && s.clubId === oldClub.id
      )
    ) {
      baseCoachHistory.seasons.unshift({
        season: state.seasonYear,
        clubId: oldClub.id,
        clubName: oldClub.name,
        competitionName: oldComp?.name ?? state.leagueName,
        position: oldRankIdx >= 0 ? oldRankIdx + 1 : 1,
        points: oldRow?.points ?? 0,
        won: oldRow?.won ?? 0,
        drawn: oldRow?.drawn ?? 0,
        lost: oldRow?.lost ?? 0,
        promoted: false,
        relegated: false,
        titles: (state.trophies ?? [])
          .filter((t) => t.year === state.seasonYear && t.clubName === oldClub.name)
          .map((t) => t.title),
        formationUsed: oldClub.formation,
        midSeasonExit: true,
        objectivesSummary: oldClosedObjectives,
      });
    }

    baseCoachHistory.decisionsLog.unshift({
      day: state.currentDay,
      season: state.seasonYear,
      summary: `Encerrou passagem no ${oldClub.name} (${oldRow ? `${oldRankIdx + 1}º lugar, ${oldRow.points} pts` : 'início de temporada'}).`,
    });
  }

  const nextCoachHistory: CoachHistoryRecord = {
    ...baseCoachHistory,
    dismissals: prevDismissals,
    clubsManaged: Array.from(new Set([...baseCoachHistory.clubsManaged, targetClub.name])),
    decisionsLog: [
      {
        day: state.currentDay,
        season: state.seasonYear,
        summary: `Assumiu o ${targetClub.name} (${durationMonths}m · R$ ${(monthlySalary / 1000).toFixed(0)}k/mês · Meta: ${targetObjective}).`,
      },
      ...baseCoachHistory.decisionsLog,
    ].slice(0, 60),
  };

  let nextMemory = state.worldMemory;
  if (oldClub) {
    nextMemory = appendWorldMemory(nextMemory, {
      id: `mem-mgr-leave-${state.seasonYear}-d${state.currentDay}-${oldClub.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'manager_change',
      clubId: oldClub.id,
      summary: `${state.coach.name} deixou o ${oldClub.name}; ${replacementManagerName} assumiu o comando.`,
    });
  }
  nextMemory = appendWorldMemory(nextMemory, {
    id: `mem-mgr-switch-${state.seasonYear}-d${state.currentDay}-${targetClub.id}`,
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'manager_change',
    clubId: targetClub.id,
    summary: `${state.coach.name} assumiu o comando do ${targetClub.name}.`,
  });

  const rawObjectives = buildTargetClubObjectives({
    targetClub,
    opening,
    leagueShort: nextLeagueShort,
    seasonYear: state.seasonYear,
    targetObjective,
  });

  const draftState: GameState = {
    ...state,
    userClubId: targetClub.id,
    leagueId: targetClub.leagueId,
    leagueName: nextLeagueName,
    totalRounds: nextTotalRounds,
    clubs: nextClubs,
    coachContract: {
      clubId: targetClub.id,
      clubName: targetClub.name,
      monthlySalary,
      durationMonths,
      signedDay: state.currentDay,
      signedSeasonYear: state.seasonYear,
      targetObjective,
    },
    objectives: rawObjectives,
    boardConfidence: opening.kind === 'resgate' ? 68 : 74,
    supporterConfidence: opening.kind === 'resgate' ? 64 : 72,
    boardAlertActive: false,
    ultimatumRemaining: null,
    coachFired: false,
    sackedAlert: null,
    lastBoardRequestDay: null,
    transferNegotiation: null,
    transferSession: null,
    opponentInstruction: null,
    activePromises: [],
    conversations: [],
    pendingPress: null,
    pendingScene: null,
    coachHistory: nextCoachHistory,
    worldMemory: nextMemory,
    managerJobOpenings: openings.filter(
      (o) => o.id !== openingId && o.clubId !== targetClub.id && o.expiresDay >= state.currentDay
    ),
    news: [newsItem, ...state.news].slice(0, 45),
    updatedAt: new Date().toISOString(),
  };

  const nextState: GameState = {
    ...draftState,
    objectives: evaluateBoardObjectives(draftState),
  };

  return { state: nextState };
}
