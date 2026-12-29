import { evaluateBoardConfidence } from '../sim/club/board';
import type { BoardStatusUpdate, DecisionResult, SimClub } from '../sim/types';
import { getLeagueShortNameForTier, getLeagueTierFromId } from './competitionsEngine';
import { appendWorldMemory } from './historyEngine';
import { getLeaguePromotionRelegationSummary, type LeagueMovement } from './leagueMovement';
import { computeStandings } from './matchEngine';
import { buildCareerFactPresentationEvent } from './presentationEvents';
import { enqueuePresentationEvent } from './presentationQueue';
import { ensureCareerSocialFeed } from './socialNetwork';
import type {
  BoardObjective,
  Club,
  CoachContract,
  CoachDismissal,
  CompetitionState,
  GameState,
  LeagueTier,
  ManagerJobOpening,
  MatchFixture,
  NewsItem,
} from './types';

export const DISMISSAL_OFFER_COUNT = 4;
export const END_OF_SEASON_OFFER_COUNT = 3;
export const DISMISSED_BLOCK_MESSAGE =
  'Você foi demitido. Aceite a proposta de um novo clube para continuar a carreira.';

const ULTIMATUM_MATCHES = 3;
const MIN_LEAGUE_MATCHES_FOR_RANK_PRESSURE = 6;
const REFERENCE_LEAGUE_ROUNDS = 38;

export function isCoachDismissed(state: Pick<GameState, 'coachDismissal'>): boolean {
  return Boolean(state.coachDismissal);
}

/** Motivo do bloqueio da carreira, ou `null` quando o técnico segue no comando. */
export function getCareerBlockReason(state: Pick<GameState, 'coachDismissal'>): string | null {
  return isCoachDismissed(state) ? DISMISSED_BLOCK_MESSAGE : null;
}

function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function involves(fixture: MatchFixture, clubId: string): boolean {
  return fixture.homeClubId === clubId || fixture.awayClubId === clubId;
}

// ---------------------------------------------------------------------------
// Avaliação da diretoria
// ---------------------------------------------------------------------------

/**
 * Avalia a confiança após um jogo da carreira. Usa a regra de `evaluateBoardConfidence`
 * com moderação: a tabela só pesa depois das primeiras rodadas, a expectativa considera
 * o tamanho do clube na liga e jogos de copa valem menos.
 */
export function evaluateCareerBoardConfidence(params: {
  state: GameState;
  clubs: Club[];
  club: Club;
  opponent: Club;
  fixture: MatchFixture;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  currentRank: number;
  leagueMatchesPlayed: number;
  targetRankMax: number;
  leaguePoints?: number;
}): DecisionResult<BoardStatusUpdate> {
  const { state, club, currentRank, targetRankMax } = params;
  const isLeagueMatch = (params.fixture.competitionId ?? state.leagueId) === state.leagueId;
  const peers = params.clubs.filter((c) => c.leagueId === club.leagueId);
  const expectedRank = 1 + peers.filter((c) => c.reputation > club.reputation).length;
  // Em ligas curtas cada rodada pesa mais e a zona de pressão encolhe na mesma proporção.
  const rounds = Math.max(10, peers.length * 2 - 2);
  const pace = Math.max(1, Math.min(1.6, Math.pow(REFERENCE_LEAGUE_ROUNDS / rounds, 0.6)));
  const realisticRank = Math.max(
    targetRankMax,
    Math.min(Math.round((targetRankMax + expectedRank) / 2), peers.length - 2),
  );
  const rankMatters =
    isLeagueMatch && params.leagueMatchesPlayed >= Math.round(MIN_LEAGUE_MATCHES_FOR_RANK_PRESSURE / pace);
  const pressureRank = Math.max(1, realisticRank - (4 - Math.max(2, Math.round(4 / pace))));

  const base = evaluateBoardConfidence({
    club: { ...club, budget: Math.max(0, club.budget) } as unknown as SimClub,
    opponent: params.opponent as unknown as SimClub,
    isHome: params.isHome,
    goalsFor: params.goalsFor,
    goalsAgainst: params.goalsAgainst,
    currentRank,
    targetRankMax: rankMatters ? (currentRank > realisticRank ? pressureRank : realisticRank) : currentRank,
    previousConfidence: state.boardConfidence,
    ultimatumRemaining: null,
  });

  const reasons = base.reasons.filter((r) => !/ultimato|alerta formal/i.test(r));
  const raw = base.value.delta;
  let delta =
    raw < 0
      ? Math.min(-1, Math.round(raw * (isLeagueMatch ? 0.8 * pace : 0.5)))
      : Math.round(raw * (isLeagueMatch ? pace : 0.6));
  if (pace > 1 && rankMatters && params.leaguePoints !== undefined && params.goalsFor <= params.goalsAgainst) {
    const pointsPerGame = params.leaguePoints / params.leagueMatchesPlayed;
    if (pointsPerGame < 0.8 && currentRank > peers.length / 2) {
      delta -= 2;
      reasons.push('Aproveitamento muito baixo na liga aumenta a pressão da diretoria.');
    }
  }
  if (club.budget < 0 && isLeagueMatch) {
    if (params.leagueMatchesPlayed % 3 === 0) delta -= 1;
    reasons.push('Saldo negativo em caixa prejudica a nota de governança.');
  }

  const confidence = Math.max(5, Math.min(99, state.boardConfidence + delta));
  const won = params.goalsFor > params.goalsAgainst;
  let ultimatum = state.ultimatumRemaining ?? null;
  let fired = false;

  if (ultimatum !== null) {
    if (confidence >= 38 || (won && confidence >= 30)) {
      ultimatum = null;
      reasons.push('Reação em campo encerrou o ultimato da diretoria.');
    } else {
      ultimatum -= 1;
      if (ultimatum > 0) {
        reasons.push(`Ultimato ativo: restam ${ultimatum} partida(s) para recuperar resultados.`);
      } else if (confidence < 32) {
        fired = true;
        ultimatum = null;
        reasons.push(`Ultimato não cumprido com confiança em ${confidence}%: a diretoria demitiu o técnico.`);
      } else {
        ultimatum = null;
        reasons.push('Ultimato encerrado: a diretoria manteve o técnico sob observação.');
      }
    }
  } else if (confidence < 20) {
    ultimatum = ULTIMATUM_MATCHES;
    reasons.push(`Confiança crítica (${confidence}% < 20%): diretoria impôs ultimato de ${ULTIMATUM_MATCHES} jogos!`);
  } else if (confidence < 35) {
    reasons.push(`Confiança em ${confidence}% (< 35%): alerta formal emitido pelo conselho.`);
  }

  return {
    value: {
      confidence,
      delta: confidence - state.boardConfidence,
      alertActive: confidence < 35,
      ultimatumRemaining: ultimatum,
      fired,
      reasons,
    },
    reasons,
  };
}

// ---------------------------------------------------------------------------
// Liga, metas e finanças do clube assumido
// ---------------------------------------------------------------------------

export interface ClubLeagueContext {
  leagueId: string;
  leagueName: string;
  leagueShort: string;
  tier: LeagueTier;
  clubCount: number;
  totalRounds: number;
}

export function getClubLeagueContext(
  club: Club,
  clubs: Club[],
  competitions: CompetitionState[] | undefined,
): ClubLeagueContext {
  const comp =
    competitions?.find((c) => c.id === club.leagueId) ??
    competitions?.find((c) => c.type === 'league' && c.clubIds?.includes(club.id));
  const leagueId = comp?.id ?? club.leagueId;
  const tier = (comp?.tier ?? getLeagueTierFromId(leagueId)) as LeagueTier;
  const leagueShort = comp?.shortName ?? getLeagueShortNameForTier(tier);
  const clubCount = comp?.clubIds?.length || clubs.filter((c) => c.leagueId === club.leagueId).length;
  return {
    leagueId,
    leagueName: comp?.name ?? leagueShort,
    leagueShort,
    tier,
    clubCount,
    totalRounds: comp?.rules?.rounds ?? Math.max(1, clubCount * 2 - 2),
  };
}

export function computeClubTargetRank(reputation: number, tier: number, clubCount = 20): number {
  const target =
    tier === 1
      ? reputation >= 80 ? 4 : reputation >= 74 ? 8 : 12
      : tier === 2
        ? reputation >= 70 ? 4 : 6
        : tier === 3
          ? reputation >= 64 ? 4 : 6
          : reputation >= 59 ? 4 : 6;
  return clubCount >= 2 ? Math.min(target, clubCount - 1) : target;
}

export function objectiveTitle(targetRank: number, league: ClubLeagueContext): string {
  return `Terminar entre os ${targetRank} primeiros da ${league.leagueShort}`;
}

export function buildClubObjectives(
  club: Club,
  league: ClubLeagueContext,
  seasonYear: number,
  currentRank?: number,
): BoardObjective[] {
  const targetRank = computeClubTargetRank(club.reputation, league.tier, league.clubCount);
  return [
    {
      id: `obj-rank-${seasonYear}-${club.id}`,
      title: objectiveTitle(targetRank, league),
      category: 'esportiva',
      targetRankMax: targetRank,
      status:
        currentRank === undefined
          ? 'em_andamento'
          : currentRank <= targetRank
            ? 'cumprido'
            : currentRank <= targetRank + 3
              ? 'em_andamento'
              : 'em_risco',
    },
    {
      id: `obj-fin-${seasonYear}-${club.id}`,
      title: 'Manter saldo financeiro positivo no caixa do clube',
      category: 'financeira',
      keepPositiveBalance: true,
      status: club.budget >= 0 ? 'cumprido' : 'em_risco',
    },
  ];
}

function transferManagement(
  clubs: GameState['clubs'],
  state: GameState,
  newClubId: string,
): GameState['clubs'] {
  return clubs.map((c) => {
    if (c.id === newClubId) return { ...c, managerName: state.coach.name };
    if (c.id === state.userClubId && c.managerName === state.coach.name) {
      const previous = state.coachContract?.clubId === c.id ? state.coachContract.previousManagerName : undefined;
      return { ...c, managerName: previous };
    }
    return c;
  });
}

function buildCoachContract(
  state: GameState,
  club: Club,
  offer: Partial<ManagerJobOpening> | undefined,
  objectives: BoardObjective[],
): CoachContract {
  const league = getClubLeagueContext(club, state.clubs, state.competitions);
  return {
    clubId: club.id,
    signedSeasonYear: state.seasonYear,
    signedDay: state.currentDay,
    monthlySalary: offer?.monthlySalary ?? coachSalaryFor(club.reputation, league.tier),
    durationMonths: offer?.durationMonths ?? coachTermFor(club),
    objective: objectives.find((o) => o.targetRankMax !== undefined)?.title ?? offer?.targetObjective,
    ...(club.managerName && club.managerName !== state.coach.name
      ? { previousManagerName: club.managerName }
      : {}),
  };
}

const CLEARED_CLUB_SCOPE: Partial<GameState> = {
  transferNegotiation: null,
  transferSession: null,
  opponentInstruction: null,
  activePromises: [],
  conversations: [],
  pendingPress: null,
  pendingScene: null,
  loanOffers: [],
  youthScoutAssignments: [],
  youthScoutReports: [],
  lastTeamMeetingDay: null,
  promotedYouthCount: 0,
  lastMatchId: null,
  recentMediaHistory: [],
  lastAiReasons: [],
};

/**
 * Aplica ao estado recém-trocado a liga, as metas e o extrato do novo clube.
 * `before` é o estado anterior à troca; `switched` já aponta para o novo clube.
 */
export function applyMidSeasonClubContext(
  before: GameState,
  switched: GameState,
  offer: ManagerJobOpening,
): GameState {
  const club = before.clubs.find((c) => c.id === switched.userClubId);
  if (!club) return switched;
  const league = getClubLeagueContext(club, before.clubs, before.competitions);
  const table = computeStandings(before.clubs, before.fixtures, league.leagueId, before.competitions);
  const idx = table.findIndex((row) => row.clubId === club.id);
  const played = idx >= 0 ? table[idx].played : 0;
  const objectives = buildClubObjectives(club, league, before.seasonYear, played > 0 ? idx + 1 : undefined);

  const inLeague = (f: MatchFixture) => (f.competitionId ?? before.leagueId) === league.leagueId;
  const leagueLeft = before.fixtures.some((f) => !f.played && inLeague(f));
  const clubLeft = before.fixtures.some((f) => !f.played && involves(f, club.id));
  // Só uma partida do usuário encerra a temporada; sem jogos restantes, ela termina aqui.
  const seasonFinished = !clubLeft;

  const next: GameState = {
    ...switched,
    ...CLEARED_CLUB_SCOPE,
    clubs: transferManagement(before.clubs, before, club.id),
    leagueId: league.leagueId,
    leagueName: league.leagueName,
    totalRounds: league.totalRounds,
    currentRound: Math.min(league.totalRounds, Math.max(1, played + (leagueLeft ? 1 : 0))),
    objectives,
    finances: [
      {
        id: `fin-takeover-${before.seasonYear}-d${before.currentDay}-${club.id}`,
        day: before.currentDay,
        label: `Abertura do extrato na chegada ao ${club.shortName}`,
        amount: 0,
        clubId: club.id,
        balanceAfter: club.budget,
        category: 'operacional',
      },
    ],
    coachFired: false,
    coachDismissal: null,
    coachContract: buildCoachContract(before, club, offer, objectives),
    seasonFinished,
    seasonAwards: null,
    socialFeed: [],
  };
  if (before.coachDismissal) next.managerJobOpenings = [];
  next.socialFeed = ensureCareerSocialFeed(next);
  return next;
}

/** Limpa o que pertencia ao clube antigo quando a troca acontece na virada de temporada. */
export function applyNewSeasonClubSwitch(
  before: GameState,
  rolled: GameState,
  newClubPrize: number,
): GameState {
  const previous = before.clubs.find((c) => c.id === rolled.userClubId);
  if (!previous) return rolled;
  const offer = getEndOfSeasonJobOffers(before).find((o) => o.clubId === rolled.userClubId);
  return {
    ...rolled,
    ...CLEARED_CLUB_SCOPE,
    clubs: transferManagement(rolled.clubs, before, rolled.userClubId),
    managerJobOpenings: [],
    coachContract: buildCoachContract(rolled, previous, offer, rolled.objectives),
    finances: rolled.finances.map((f) =>
      f.category === 'premiacao' ? { ...f, amount: newClubPrize, clubId: rolled.userClubId } : f,
    ),
  };
}

// ---------------------------------------------------------------------------
// Ofertas
// ---------------------------------------------------------------------------

function coachSalaryFor(reputation: number, tier: number): number {
  return Math.round(reputation * (tier === 1 ? 2_600 : tier === 2 ? 1_900 : 1_300));
}

function coachTermFor(club: Club): number {
  return club.clubProfile?.archetypes.includes('protege_treinador') ? 36 : 24;
}

function buildOffers(
  state: GameState,
  options: {
    count: number;
    reputationShift: number;
    kind: ManagerJobOpening['kind'];
    tag: string;
    reason: string;
    nextSeason?: boolean;
  },
): ManagerJobOpening[] {
  const movement = options.nextSeason ? getLeaguePromotionRelegationSummary(state) : null;
  const projected = (club: Club): { club: Club; league: ClubLeagueContext; move?: LeagueMovement } => {
    const league = getClubLeagueContext(club, state.clubs, state.competitions);
    if (!movement) return { club, league };
    const up = movement.promotedToCompId.get(club.id);
    const destId = up ?? movement.relegatedToCompId.get(club.id);
    if (!destId) return { club, league };
    // Mesmos ajustes de reputação aplicados na virada.
    const reputation = up ? Math.min(92, club.reputation + 3) : Math.max(58, club.reputation - 3);
    const moved = { ...club, leagueId: destId, reputation };
    return {
      club: moved,
      league: getClubLeagueContext(moved, state.clubs, state.competitions),
      move: up ? 'acesso' : 'rebaixamento',
    };
  };
  const current = state.clubs.find((c) => c.id === state.userClubId);
  const others = state.clubs.filter((c) => c.id !== state.userClubId);
  const withFixtures = others.filter((c) => state.fixtures.some((f) => involves(f, c.id)));
  const pool = withFixtures.length > 0 ? withFixtures : others;
  if (pool.length === 0) return [];

  const clubRep = current?.reputation ?? state.coachHistory?.reputation ?? 62;
  const coachRep = state.coachHistory?.reputation ?? clubRep;
  // O patamar do último clube pesa mais; o currículo do técnico ajusta alguns pontos.
  const reference = clubRep * 0.75 + coachRep * 0.25 + options.reputationShift;
  const currentTier = current ? projected(current).league.tier : 1;

  const ranked = pool
    .map((original) => {
      const { club, league, move } = projected(original);
      const gap = club.reputation - reference;
      const distance = (gap > 0 ? gap * 1.5 : -gap) + Math.abs(league.tier - currentTier) * 3;
      return { club, league, move, distance, tie: hashText(`${state.saveId}:${state.seasonYear}:${options.tag}:${club.id}`) };
    })
    .sort((a, b) => a.distance - b.distance || a.tie - b.tie || a.club.id.localeCompare(b.club.id))
    .slice(0, options.count);

  const tables = new Map<string, ReturnType<typeof computeStandings>>();
  return ranked.map(({ club, league, move }) => {
    let table = tables.get(league.leagueId);
    if (!table) {
      table = computeStandings(state.clubs, state.fixtures, league.leagueId, state.competitions);
      tables.set(league.leagueId, table);
    }
    const position = Math.max(1, table.findIndex((row) => row.clubId === club.id) + 1);
    const impatient = Boolean(club.clubProfile?.archetypes.includes('troca_muito_treinador'));
    return {
      id: `job-${state.seasonYear}-d${state.currentDay}-${options.tag}-${club.id}`,
      clubId: club.id,
      clubName: club.name,
      shortName: club.shortName,
      leagueName: league.leagueShort,
      tier: league.tier,
      reputation: club.reputation,
      budget: club.budget,
      currentPosition: position,
      reason: options.reason,
      kind: options.kind,
      minReputation: 0,
      createdDay: state.currentDay,
      expiresDay: state.currentDay + 30,
      monthlySalary: coachSalaryFor(club.reputation, league.tier),
      durationMonths: coachTermFor(club),
      targetObjective: objectiveTitle(computeClubTargetRank(club.reputation, league.tier, league.clubCount), league),
      pressureLevel: impatient || club.reputation >= 79 ? 'Alta' : club.reputation >= 70 ? 'Média' : 'Baixa',
      firingRiskLevel: club.inCrisis || impatient ? 'Alto' : club.reputation >= 79 ? 'Moderado' : 'Baixo',
      applicationStatus: 'offered',
      ...(move ? { leagueMovement: move } : {}),
    };
  });
}

function buildDismissalOffers(state: GameState): ManagerJobOpening[] {
  return buildOffers(state, {
    count: DISMISSAL_OFFER_COUNT,
    reputationShift: -3,
    kind: 'resgate',
    tag: 'pos-demissao',
    reason: 'A diretoria procura um novo técnico e enviou proposta direta.',
    nextSeason: state.seasonFinished,
  });
}

/**
 * Ofertas de fim de temporada, da mais compatível para a menos compatível com o
 * patamar do técnico. Para aceitar, chame `startNextSeason(state, offer.clubId)`.
 */
export function getEndOfSeasonJobOffers(state: GameState, count = END_OF_SEASON_OFFER_COUNT): ManagerJobOpening[] {
  if (state.coachDismissal) return getDismissalOffers(state);
  const target = state.objectives.find((o) => o.targetRankMax !== undefined)?.targetRankMax;
  const finalRank = state.seasonAwards?.userFinalRank;
  const shift = target !== undefined && finalRank !== undefined ? (finalRank <= target ? 3 : -1) : 0;
  return buildOffers(state, {
    count,
    reputationShift: shift,
    kind: 'convite_direto',
    tag: 'fim-temporada',
    reason: 'Convite para comandar o clube na próxima temporada.',
    nextSeason: true,
  });
}

// ---------------------------------------------------------------------------
// Demissão
// ---------------------------------------------------------------------------

/** Registra a demissão uma única vez e bloqueia a carreira até um novo emprego. */
export function dismissCoach(
  state: GameState,
  input: { leaguePosition: number; targetRankMax: number },
): GameState {
  if (state.coachDismissal) return state;
  const club = state.clubs.find((c) => c.id === state.userClubId);
  const offers = buildDismissalOffers(state);
  // Num mundo com um único clube não haveria saída; a carreira segue.
  if (!club || offers.length === 0) return { ...state, coachFired: false };

  const id = `dismissal-${state.seasonYear}-d${state.currentDay}-${club.id}`;
  const reason =
    `O ultimato da diretoria do ${club.name} não foi cumprido. ` +
    `A confiança caiu para ${state.boardConfidence}% com o time em ${input.leaguePosition}º lugar ` +
    `(meta: entre os ${input.targetRankMax} primeiros).`;
  const dismissal: CoachDismissal = {
    id,
    clubId: club.id,
    clubName: club.name,
    leagueName: state.leagueName,
    seasonYear: state.seasonYear,
    day: state.currentDay,
    reason,
    boardConfidence: state.boardConfidence,
    leaguePosition: input.leaguePosition,
    targetRankMax: input.targetRankMax,
    offers,
  };
  const summary = `${state.coach.name} foi demitido do ${club.name}.`;
  const news: NewsItem = {
    id: `news-${id}`,
    day: state.currentDay,
    category: 'diretoria',
    title: `${club.name} demite ${state.coach.name}`,
    body: `${reason} ${offers.length} clube(s) enviaram propostas.`,
    read: false,
  };
  const history = state.coachHistory ?? {
    coachName: state.coach.name,
    reputation: Math.max(55, Math.min(85, club.reputation - 8)),
    clubsManaged: [club.name],
    titles: 0,
    promotions: 0,
    dismissals: 0,
    formationsUsed: {},
    decisionsLog: [],
    seasons: [],
  };

  const next: GameState = {
    ...state,
    coachFired: true,
    coachDismissal: dismissal,
    ultimatumRemaining: null,
    sackedAlert: { clubName: club.name, reason, day: state.currentDay },
    managerJobOpenings: offers,
    pendingPress: null,
    pendingScene: null,
    transferNegotiation: null,
    transferSession: null,
    news: [news, ...state.news].slice(0, 45),
    coachHistory: {
      ...history,
      dismissals: (history.dismissals ?? 0) + 1,
      reputation: Math.max(30, history.reputation - 3),
      decisionsLog: [
        { day: state.currentDay, season: state.seasonYear, summary: `Demitido do ${club.name}. ${reason}` },
        ...history.decisionsLog,
      ].slice(0, 60),
    },
    worldMemory: appendWorldMemory(state.worldMemory, {
      id: `mem-${id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'manager_change',
      clubId: club.id,
      summary,
    }),
  };

  return enqueuePresentationEvent(
    next,
    buildCareerFactPresentationEvent({
      type: 'CoachDismissed',
      factId: id,
      careerId: state.saveId,
      season: state.seasonYear,
      day: state.currentDay,
      clubId: club.id,
      priority: 'high',
      tier: 'basic',
      title: 'Demissão confirmada',
      context: state.leagueName,
      payload: {
        headline: summary,
        evidence: [reason],
        consequence: 'Escolha um novo clube para continuar a carreira.',
        subjectName: state.coach.name,
        targetScreen: 'club_ops',
      },
    }),
  ) as GameState;
}

/** Ofertas válidas para sair da demissão. */
export function getDismissalOffers(state: GameState): ManagerJobOpening[] {
  const dismissal = state.coachDismissal;
  if (!dismissal) return [];
  const valid = (dismissal.offers ?? []).filter(
    (o) => o.clubId !== state.userClubId && state.clubs.some((c) => c.id === o.clubId),
  );
  return valid.length > 0 ? valid : buildDismissalOffers(state);
}

/** Normaliza os campos de vínculo ao carregar um save. Idempotente. */
export function migrateCoachEmployment(state: GameState): GameState {
  const base: GameState = { ...state, coachContract: state.coachContract ?? null };
  if (state.coachDismissal && state.coachDismissal.clubId === state.userClubId) {
    const offers = getDismissalOffers(state);
    if (offers.length > 0) {
      return {
        ...base,
        coachFired: true,
        coachDismissal: { ...state.coachDismissal, offers },
        managerJobOpenings: offers,
      };
    }
  }
  // `coachFired` sem registro de demissão vem de saves em que a demissão não tinha efeito.
  return {
    ...base,
    coachDismissal: null,
    ...(state.coachFired ? { coachFired: false, ultimatumRemaining: null } : {}),
  };
}
