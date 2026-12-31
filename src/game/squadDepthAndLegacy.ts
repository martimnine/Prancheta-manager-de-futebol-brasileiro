import {
  appendCareerEventLog,
  createCareerEventLogEntry,
} from './careerEventLog';
import {
  evaluateClubCreditPolicy,
  getDisplayStadiumName,
} from './clubEconomyDepth';
import { computePlayerPersonality } from './deepSystems';
import { appendWorldMemory } from './historyEngine';
import { computeSeasonOverallDelta } from './playerRollover';
import {
  deriveGlobalSeedFromSource,
  deriveSubsystemSeed,
  fnv1a32,
} from './saveMetadata';
import {
  describeAcademyPotentialTier,
  formatAcademyPotentialObservation,
  observeAcademyPotentialRange,
} from './youthScoutingNetwork';
import type {
  Club,
  ClubAmbassador,
  ClubAmbassadorRole,
  ClubExtended,
  CoachLegacySnapshot,
  GameState,
  MatchFixture,
  NewsItem,
  Player,
  PlayerPosition,
  SquadDepthSector,
  SquadDepthTarget,
  SquadPairRelation,
  SquadSectorTarget,
  StadiumLegendBust,
} from './types';

export type {
  ClubAmbassador,
  ClubAmbassadorRole,
  CoachLegacySnapshot,
  SquadDepthSector,
  SquadDepthTarget,
  SquadPairRelation,
  SquadSectorTarget,
  StadiumLegendBust,
};

type CareerClub = Club & ClubExtended;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function deterministicHexId(prefix: string, payload: string): string {
  return `${prefix}-${fnv1a32(payload).toString(16).padStart(8, '0')}`;
}

function dedupeClubRivalries(clubId: string, rivalries: readonly string[] | undefined): string[] {
  if (!Array.isArray(rivalries) || rivalries.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const rivalId of rivalries) {
    if (typeof rivalId !== 'string' || !rivalId.trim()) continue;
    if (rivalId === clubId || seen.has(rivalId)) continue;
    seen.add(rivalId);
    out.push(rivalId);
  }
  return out;
}

// ============================================================================
// 4.1 PLANEJAMENTO DE ELENCO POR POSIÇÃO
// ============================================================================

export const SQUAD_DEPTH_SECTOR_ORDER: readonly SquadDepthSector[] = [
  'GOL',
  'LAT',
  'ZAG',
  'MEI',
  'PON',
  'ATA',
] as const;

export const SQUAD_SECTOR_POSITIONS: Record<SquadDepthSector, readonly PlayerPosition[]> = {
  GOL: ['GK'],
  LAT: ['LB', 'RB'],
  ZAG: ['CB'],
  MEI: ['DM', 'CM', 'AM'],
  PON: ['LW', 'RW'],
  ATA: ['ST'],
};

export const SQUAD_SECTOR_LABELS: Record<SquadDepthSector, string> = {
  GOL: 'Goleiros',
  LAT: 'Laterais',
  ZAG: 'Zagueiros',
  MEI: 'Meio-campistas',
  PON: 'Pontas',
  ATA: 'Atacantes',
};

export const DEFAULT_SQUAD_DEPTH_TARGETS: SquadDepthTarget = {
  GOL: { minTotal: 3, minStarters: 1, minBackups: 1, minYouth: 1 },
  LAT: { minTotal: 4, minStarters: 2, minBackups: 2, minYouth: 0 },
  ZAG: { minTotal: 4, minStarters: 2, minBackups: 2, minYouth: 0 },
  MEI: { minTotal: 6, minStarters: 3, minBackups: 2, minYouth: 1 },
  PON: { minTotal: 4, minStarters: 2, minBackups: 1, minYouth: 1 },
  ATA: { minTotal: 3, minStarters: 1, minBackups: 1, minYouth: 1 },
};

export type SquadDepthRecommendedAction = 'mercado' | 'base' | 'emprestimo';

export interface SquadSectorDepthReport {
  sector: SquadDepthSector;
  label: string;
  positions: readonly PlayerPosition[];
  target: SquadSectorTarget;
  currentTotal: number;
  startersCount: number;
  backupsCount: number;
  youthCount: number;
  injuredCount: number;
  missingCount: number;
  status: 'coberto' | 'atencao' | 'critico';
  recommendedAction: SquadDepthRecommendedAction | null;
  reason: string;
}

export interface SquadDepthAlert {
  sector: SquadDepthSector;
  label: string;
  missingCount: number;
  recommendedAction: SquadDepthRecommendedAction;
  priority: 'critica' | 'alta' | 'media';
  reason: string;
}

export interface SquadDepthPlanReport {
  clubId: string;
  sectors: SquadSectorDepthReport[];
  alerts: SquadDepthAlert[];
  overallScore: number; // 0..100
  summary: string;
}

export function mapPositionToDepthSector(position: PlayerPosition): SquadDepthSector {
  switch (position) {
    case 'GK':
      return 'GOL';
    case 'LB':
    case 'RB':
      return 'LAT';
    case 'CB':
      return 'ZAG';
    case 'DM':
    case 'CM':
    case 'AM':
      return 'MEI';
    case 'LW':
    case 'RW':
      return 'PON';
    case 'ST':
      return 'ATA';
  }
}

export function evaluateSquadDepthPlan(
  club: CareerClub,
  targets?: Partial<SquadDepthTarget>
): SquadDepthPlanReport {
  const mergedTargets: SquadDepthTarget = {
    GOL: { ...DEFAULT_SQUAD_DEPTH_TARGETS.GOL, ...(club.squadDepthTargets?.GOL ?? {}), ...(targets?.GOL ?? {}) },
    LAT: { ...DEFAULT_SQUAD_DEPTH_TARGETS.LAT, ...(club.squadDepthTargets?.LAT ?? {}), ...(targets?.LAT ?? {}) },
    ZAG: { ...DEFAULT_SQUAD_DEPTH_TARGETS.ZAG, ...(club.squadDepthTargets?.ZAG ?? {}), ...(targets?.ZAG ?? {}) },
    MEI: { ...DEFAULT_SQUAD_DEPTH_TARGETS.MEI, ...(club.squadDepthTargets?.MEI ?? {}), ...(targets?.MEI ?? {}) },
    PON: { ...DEFAULT_SQUAD_DEPTH_TARGETS.PON, ...(club.squadDepthTargets?.PON ?? {}), ...(targets?.PON ?? {}) },
    ATA: { ...DEFAULT_SQUAD_DEPTH_TARGETS.ATA, ...(club.squadDepthTargets?.ATA ?? {}), ...(targets?.ATA ?? {}) },
  };

  const creditPolicy = evaluateClubCreditPolicy(club);
  const starterSet = new Set(club.startingIds ?? []);
  const activeSeniors = club.players.filter((p) => !p.loanedOut && p.status !== 'free_agent');
  const academyPlayers = club.youthAcademy ?? [];

  const sectors: SquadSectorDepthReport[] = [];
  const alerts: SquadDepthAlert[] = [];

  for (const sector of SQUAD_DEPTH_SECTOR_ORDER) {
    const target = mergedTargets[sector];
    const positions = SQUAD_SECTOR_POSITIONS[sector];
    const seniorsInSector = activeSeniors.filter((p) => mapPositionToDepthSector(p.position) === sector);
    const academyInSector = academyPlayers.filter((p) => mapPositionToDepthSector(p.position) === sector);

    const healthySeniors = seniorsInSector.filter((p) => p.injuredDays <= 0 && p.status !== 'injured');
    const injuredCount = seniorsInSector.length - healthySeniors.length;

    const explicitStarters = healthySeniors.filter((p) => starterSet.has(p.id));
    const startersCount = Math.min(
      target.minStarters,
      Math.max(explicitStarters.length, Math.min(target.minStarters, healthySeniors.length))
    );
    const backupsCount = Math.max(0, healthySeniors.length - startersCount);
    const seniorYouthProspects = seniorsInSector.filter((p) => p.isYouthProspect || p.age <= 20).length;
    const youthCount = academyInSector.length + seniorYouthProspects;
    const currentTotal = seniorsInSector.length + academyInSector.length;

    const totalShortfall = Math.max(0, target.minTotal - currentTotal);
    const starterShortfall = Math.max(0, target.minStarters - startersCount);
    const backupShortfall = Math.max(0, target.minBackups - backupsCount);
    const youthShortfall = Math.max(0, target.minYouth - youthCount);

    const missingCount = Math.max(
      totalShortfall,
      starterShortfall + backupShortfall,
      youthShortfall
    );

    let status: SquadSectorDepthReport['status'] = 'coberto';
    let recommendedAction: SquadDepthRecommendedAction | null = null;
    let reason = `Setor ${SQUAD_SECTOR_LABELS[sector]} coberto (${seniorsInSector.length} profissionais + ${academyInSector.length} na base).`;

    if (missingCount > 0) {
      status = starterShortfall > 0 || missingCount >= 2 ? 'critico' : 'atencao';
      const hasReadyAcademyOption = academyInSector.some((p) => p.overall >= 58 || p.potential >= 72);

      if (starterShortfall > 0) {
        if (creditPolicy.isTransferBlocked || creditPolicy.maxSigningBudgetBrl < 450_000) {
          recommendedAction = hasReadyAcademyOption ? 'base' : 'emprestimo';
        } else {
          recommendedAction = 'mercado';
        }
        reason = `Falta titularidade imediata em ${SQUAD_SECTOR_LABELS[sector]} (${startersCount}/${target.minStarters} titulares prontos; déficit total de ${missingCount}).`;
      } else if (youthShortfall > 0 && backupShortfall === 0 && totalShortfall <= youthShortfall) {
        recommendedAction = 'base';
        reason = `Reposição de futuro descoberta em ${SQUAD_SECTOR_LABELS[sector]} (${youthCount}/${target.minYouth} jovens na rotação/base).`;
      } else if (hasReadyAcademyOption && (creditPolicy.creditCutActive || backupShortfall <= 1)) {
        recommendedAction = 'base';
        reason = `Profundidade curta em ${SQUAD_SECTOR_LABELS[sector]} (déficit de ${missingCount}), mas há promessa pronta na base Sub-20 para subir.`;
      } else if (creditPolicy.isTransferBlocked || creditPolicy.maxSigningBudgetBrl < 600_000) {
        recommendedAction = 'emprestimo';
        reason = `Déficit de ${missingCount} peça(s) em ${SQUAD_SECTOR_LABELS[sector]} com orçamento restrito: buscar empréstimo é a via mais segura.`;
      } else if (backupShortfall === 1 && totalShortfall <= 1) {
        recommendedAction = 'emprestimo';
        reason = `Falta 1 reserva imediato em ${SQUAD_SECTOR_LABELS[sector]} (${backupsCount}/${target.minBackups}): empréstimo cobre sem inflar a folha.`;
      } else {
        recommendedAction = 'mercado';
        reason = `Setor ${SQUAD_SECTOR_LABELS[sector]} abaixo do plano mínimo (déficit de ${missingCount} atleta(s)); reforço definitivo no mercado recomendado.`;
      }

      alerts.push({
        sector,
        label: SQUAD_SECTOR_LABELS[sector],
        missingCount,
        recommendedAction,
        priority: starterShortfall > 0 ? 'critica' : missingCount >= 2 ? 'alta' : 'media',
        reason,
      });
    }

    sectors.push({
      sector,
      label: SQUAD_SECTOR_LABELS[sector],
      positions,
      target,
      currentTotal,
      startersCount,
      backupsCount,
      youthCount,
      injuredCount,
      missingCount,
      status,
      recommendedAction,
      reason,
    });
  }

  const totalTargetHeadcount = SQUAD_DEPTH_SECTOR_ORDER.reduce(
    (sum, s) => sum + mergedTargets[s].minTotal,
    0
  );
  const totalMissing = sectors.reduce((sum, s) => sum + s.missingCount, 0);
  const overallScore = clamp(
    Math.round(100 - (totalMissing / Math.max(1, totalTargetHeadcount)) * 100),
    0,
    100
  );

  const summary =
    alerts.length === 0
      ? `Planejamento equilibrado (${overallScore}/100): todos os 6 setores cumprem os mínimos definidos.`
      : `${alerts.length} setor(es) descoberto(s) no elenco (${overallScore}/100): prioridade em ${alerts[0].label} (${alerts[0].recommendedAction}).`;

  return {
    clubId: club.id,
    sectors,
    alerts,
    overallScore,
    summary,
  };
}

// ============================================================================
// 4.2 LENDA VIVA E BUSTO NO ESTÁDIO
// ============================================================================

export const CLUB_LEGEND_CRITERIA = {
  minSeasonsAtClub: 4,
  minAppearancesAtClub: 120,
  minOutfieldGoalContributions: 45,
  minDefensiveAppearances: 140,
  minDefensiveAverageRating: 6.9,
  minTitlesAtClub: 2,
  minIdentificationScore: 75,
} as const;

export const LEGEND_BUST_YOUTH_MORALE_BONUS = 5;

export interface ClubLegendCandidate {
  playerId: string;
  playerName: string;
  position: PlayerPosition;
  age: number;
  seasonsAtClub: number;
  appearancesAtClub: number;
  goalsAtClub: number;
  assistsAtClub: number;
  averageRatingAtClub: number;
  titlesAtClub: number;
  identificationScore: number;
  meetsAllCriteria: boolean;
  unmetCriteria: string[];
  bustInaugurated: boolean;
  legendTier: 'lenda_viva' | 'idolo' | 'candidato';
}

export interface ClubLegendsEvaluation {
  clubId: string;
  legends: ClubLegendCandidate[];
  nearLegends: ClubLegendCandidate[];
  allEvaluated: ClubLegendCandidate[];
  criteria: typeof CLUB_LEGEND_CRITERIA;
}

export interface InaugurateLegendBustResult {
  state: GameState;
  bust: StadiumLegendBust | null;
  affectedYouthCount: number;
  error?: string;
}

function isDefensiveOrGkPosition(pos: PlayerPosition): boolean {
  return pos === 'GK' || pos === 'CB' || pos === 'LB' || pos === 'RB';
}

function computeLegendMetricsForPlayer(
  state: GameState,
  club: CareerClub,
  player: Player
): ClubLegendCandidate {
  const history = state.playerHistory?.[player.id];
  const historySeasonsAtClub = (history?.seasons ?? []).filter((s) => s.clubId === club.id);
  const currentSeasonAlreadyInHistory = historySeasonsAtClub.some(
    (s) => s.season === state.seasonYear
  );

  const seasonsSet = new Set<number>(historySeasonsAtClub.map((s) => s.season));
  if (!currentSeasonAlreadyInHistory && player.appearances >= 10) {
    seasonsSet.add(state.seasonYear);
  }
  const seasonsAtClub = seasonsSet.size;

  const histApps = historySeasonsAtClub.reduce((sum, s) => sum + Math.max(0, s.appearances), 0);
  const histGoals = historySeasonsAtClub.reduce((sum, s) => sum + Math.max(0, s.goals), 0);
  const histAssists = historySeasonsAtClub.reduce((sum, s) => sum + Math.max(0, s.assists), 0);

  const currentApps = currentSeasonAlreadyInHistory ? 0 : Math.max(0, player.appearances);
  const currentGoals = currentSeasonAlreadyInHistory ? 0 : Math.max(0, player.goals);
  const currentAssists = currentSeasonAlreadyInHistory ? 0 : Math.max(0, player.assists);

  const appearancesAtClub = histApps + currentApps;
  const goalsAtClub = histGoals + currentGoals;
  const assistsAtClub = histAssists + currentAssists;

  let weightedRatingSum = historySeasonsAtClub.reduce(
    (sum, s) => sum + Math.max(0, s.appearances) * (s.averageRating || 6.5),
    0
  );
  if (currentApps > 0) {
    weightedRatingSum += currentApps * (player.averageRating || 6.5);
  }
  const averageRatingAtClub =
    appearancesAtClub > 0
      ? Number((weightedRatingSum / appearancesAtClub).toFixed(2))
      : Number((player.averageRating || 0).toFixed(2));

  // Count titles won specifically while at this club
  const clubChampionYears = new Set<number>();
  for (const cs of state.clubHistory?.[club.id]?.seasons ?? []) {
    if (cs.champion) clubChampionYears.add(cs.season);
  }
  for (const trophy of state.trophies ?? []) {
    if (trophy.clubName === club.name) clubChampionYears.add(trophy.year);
  }

  let titlesFromOverlap = 0;
  for (const yr of seasonsSet) {
    if (clubChampionYears.has(yr)) titlesFromOverlap += 1;
  }
  const explicitClubTitles = (history?.titles ?? []).filter(
    (title) =>
      title.toLowerCase().includes(club.name.toLowerCase()) ||
      title.toLowerCase().includes(club.shortName.toLowerCase())
  ).length;
  const titlesAtClub = Math.max(titlesFromOverlap, explicitClubTitles);

  const personality = computePlayerPersonality(player);
  const totalCareerSeasons = Math.max(
    seasonsAtClub,
    new Set((history?.seasons ?? []).map((s) => s.season)).size + (currentSeasonAlreadyInHistory ? 0 : 1)
  );
  const loyaltyRatio = totalCareerSeasons > 0 ? seasonsAtClub / totalCareerSeasons : 0;
  const isHomegrown =
    Boolean(player.isYouthProspect) ||
    (history?.transfers ?? []).some((t) => t.kind === 'academy' && t.toClub === club.name);
  const isCaptain = club.captainId === player.id;

  const identificationScore = clamp(
    Math.round(
      personality.loyalty * 0.42 +
        personality.leadership * 0.2 +
        loyaltyRatio * 24 +
        Math.min(12, seasonsAtClub * 2.5) +
        (isCaptain ? 8 : 0) +
        (isHomegrown ? 6 : 0)
    ),
    0,
    100
  );

  const unmetCriteria: string[] = [];
  if (seasonsAtClub < CLUB_LEGEND_CRITERIA.minSeasonsAtClub) {
    unmetCriteria.push(
      `Temporadas no clube: ${seasonsAtClub}/${CLUB_LEGEND_CRITERIA.minSeasonsAtClub}`
    );
  }
  if (appearancesAtClub < CLUB_LEGEND_CRITERIA.minAppearancesAtClub) {
    unmetCriteria.push(
      `Jogos pelo clube: ${appearancesAtClub}/${CLUB_LEGEND_CRITERIA.minAppearancesAtClub}`
    );
  }

  if (isDefensiveOrGkPosition(player.position)) {
    const meetsDefensiveImpact =
      appearancesAtClub >= CLUB_LEGEND_CRITERIA.minDefensiveAppearances &&
      averageRatingAtClub >= CLUB_LEGEND_CRITERIA.minDefensiveAverageRating;
    if (!meetsDefensiveImpact) {
      unmetCriteria.push(
        `Impacto defensivo: requer ${CLUB_LEGEND_CRITERIA.minDefensiveAppearances} jogos e nota média >= ${CLUB_LEGEND_CRITERIA.minDefensiveAverageRating.toFixed(1)} (atual: ${appearancesAtClub} jogos, nota ${averageRatingAtClub.toFixed(2)})`
      );
    }
  } else {
    const contributions = goalsAtClub + assistsAtClub;
    if (contributions < CLUB_LEGEND_CRITERIA.minOutfieldGoalContributions) {
      unmetCriteria.push(
        `Participações em gol: ${contributions}/${CLUB_LEGEND_CRITERIA.minOutfieldGoalContributions}`
      );
    }
  }

  if (titlesAtClub < CLUB_LEGEND_CRITERIA.minTitlesAtClub) {
    unmetCriteria.push(
      `Títulos pelo clube: ${titlesAtClub}/${CLUB_LEGEND_CRITERIA.minTitlesAtClub}`
    );
  }
  if (identificationScore < CLUB_LEGEND_CRITERIA.minIdentificationScore) {
    unmetCriteria.push(
      `Identificação com o clube: ${identificationScore}/${CLUB_LEGEND_CRITERIA.minIdentificationScore}`
    );
  }

  const meetsAllCriteria = unmetCriteria.length === 0;
  const bustInaugurated = (club.legendBusts ?? []).some((b) => b.playerId === player.id);

  const legendTier: ClubLegendCandidate['legendTier'] = meetsAllCriteria
    ? 'lenda_viva'
    : unmetCriteria.length <= 2 && seasonsAtClub >= 2 && appearancesAtClub >= 60
      ? 'idolo'
      : 'candidato';

  return {
    playerId: player.id,
    playerName: player.name,
    position: player.position,
    age: player.age,
    seasonsAtClub,
    appearancesAtClub,
    goalsAtClub,
    assistsAtClub,
    averageRatingAtClub,
    titlesAtClub,
    identificationScore,
    meetsAllCriteria,
    unmetCriteria,
    bustInaugurated,
    legendTier,
  };
}

export function evaluateClubLegends(
  state: GameState,
  club: CareerClub
): ClubLegendsEvaluation {
  const allEvaluated = club.players
    .map((player) => computeLegendMetricsForPlayer(state, club, player))
    .sort(
      (a, b) =>
        Number(b.meetsAllCriteria) - Number(a.meetsAllCriteria) ||
        b.appearancesAtClub - a.appearancesAtClub ||
        b.titlesAtClub - a.titlesAtClub ||
        a.playerId.localeCompare(b.playerId)
    );

  return {
    clubId: club.id,
    legends: allEvaluated.filter((c) => c.meetsAllCriteria),
    nearLegends: allEvaluated.filter((c) => !c.meetsAllCriteria && c.legendTier === 'idolo'),
    allEvaluated,
    criteria: CLUB_LEGEND_CRITERIA,
  };
}

export function inaugurateLegendBust(
  state: GameState,
  playerId: string,
  clubId?: string
): InaugurateLegendBustResult {
  const targetClubId = clubId ?? state.userClubId;
  const club = state.clubs.find((c) => c.id === targetClubId);
  if (!club) {
    return { state, bust: null, affectedYouthCount: 0, error: 'Clube não encontrado.' };
  }

  if ((club.legendBusts ?? []).some((b) => b.playerId === playerId)) {
    return {
      state,
      bust: null,
      affectedYouthCount: 0,
      error: 'Este atleta já possui busto inaugurado no estádio do clube.',
    };
  }

  const evaluation = evaluateClubLegends(state, club);
  const candidate = evaluation.allEvaluated.find((c) => c.playerId === playerId);
  if (!candidate) {
    return {
      state,
      bust: null,
      affectedYouthCount: 0,
      error: 'Jogador não encontrado no clube para homenagem de busto.',
    };
  }

  if (!candidate.meetsAllCriteria) {
    return {
      state,
      bust: null,
      affectedYouthCount: 0,
      error: `${candidate.playerName} não cumpre todos os critérios de Lenda Viva: ${candidate.unmetCriteria.join('; ')}.`,
    };
  }

  const stadiumName = getDisplayStadiumName(club, state.currentDay);
  const bust: StadiumLegendBust = {
    id: deterministicHexId('bust', `${club.id}|${playerId}|${state.seasonYear}|d${state.currentDay}`),
    playerId: candidate.playerId,
    playerName: candidate.playerName,
    clubId: club.id,
    stadiumName,
    inauguratedDay: state.currentDay,
    inauguratedSeasonYear: state.seasonYear,
    seasonsAtClub: candidate.seasonsAtClub,
    appearancesAtClub: candidate.appearancesAtClub,
    titlesAtClub: candidate.titlesAtClub,
    youthMoraleBonusApplied: LEGEND_BUST_YOUTH_MORALE_BONUS,
    summary: `Busto de ${candidate.playerName} inaugurado no ${stadiumName} (${candidate.seasonsAtClub} temporadas, ${candidate.appearancesAtClub} jogos, ${candidate.titlesAtClub} títulos).`,
  };

  let affectedYouthCount = 0;
  const nextClubs = state.clubs.map((item) => {
    if (item.id !== club.id) return item;
    const nextYouthAcademy = (item.youthAcademy ?? []).map((youth) => {
      affectedYouthCount += 1;
      return {
        ...youth,
        morale: clamp(Math.round(youth.morale + LEGEND_BUST_YOUTH_MORALE_BONUS), 0, 95),
      };
    });
    const nextPlayers = item.players.map((p) => {
      if (p.isYouthProspect || p.age <= 20) {
        affectedYouthCount += 1;
        return {
          ...p,
          morale: clamp(Math.round(p.morale + LEGEND_BUST_YOUTH_MORALE_BONUS), 0, 95),
        };
      }
      return p;
    });
    return {
      ...item,
      players: nextPlayers,
      youthAcademy: nextYouthAcademy,
      legendBusts: [...(item.legendBusts ?? []), bust],
    };
  });

  const globalSeed = deriveGlobalSeedFromSource(state);
  const nextCareerEventLog = appendCareerEventLog(
    state.careerEventLog,
    createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: 'command_executed',
      entityId: playerId,
      origin: club.id === state.userClubId ? 'user' : 'ai',
      consequence: `${bust.summary} Moral da base elevada em +${LEGEND_BUST_YOUTH_MORALE_BONUS} para ${affectedYouthCount} jovem(ns).`,
      seed: deriveSubsystemSeed(globalSeed, 'stadiums', `bust:${bust.id}`),
      sourceCommand: 'inaugurate_legend_bust',
    })
  );

  const newsItem: NewsItem = {
    id: deterministicHexId('news-bust', bust.id),
    day: state.currentDay,
    category: 'torcida',
    title: `${club.shortName} inaugura busto de ${candidate.playerName} no ${stadiumName}`,
    body: `${bust.summary} A homenagem inspirou os jovens da base (+${LEGEND_BUST_YOUTH_MORALE_BONUS} de moral).`,
    read: false,
  };

  const nextWorldMemory = appendWorldMemory(state.worldMemory, {
    id: deterministicHexId('mem-bust', bust.id),
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'record',
    clubId: club.id,
    playerId,
    summary: bust.summary,
  });

  return {
    state: {
      ...state,
      clubs: nextClubs,
      supporterConfidence: clamp(Math.round(state.supporterConfidence + 3), 0, 100),
      news: [newsItem, ...state.news].slice(0, 80),
      careerEventLog: nextCareerEventLog,
      worldMemory: nextWorldMemory,
    },
    bust,
    affectedYouthCount,
  };
}

// ============================================================================
// 4.3 AMIZADE E RIVALIDADE ENTRE PARES NO ELENCO
// ============================================================================

export const MAX_ACTIVE_SQUAD_RELATIONS = 4;
export const SQUAD_RELATION_COOLDOWN_DAYS = 14;

export interface SquadRelationsImpact {
  activeCount: number;
  friendshipsCount: number;
  frictionsCount: number;
  collectiveMoraleDelta: number;
  trainingEfficiencyDeltaPct: number;
  cohesionDelta: number;
  summary: string;
}

export interface UpdateSquadPairRelationsResult {
  state: GameState;
  createdRelation: SquadPairRelation | null;
  expiredRelations: SquadPairRelation[];
  impact: SquadRelationsImpact;
  skippedReason: string | null;
}

function canonicalPairKey(aId: string, bId: string): string {
  return aId < bId ? `${aId}::${bId}` : `${bId}::${aId}`;
}

export function computeSquadPairRelationsImpact(
  club: Pick<Club, 'squadPairRelations'>,
  currentDay?: number
): SquadRelationsImpact {
  const active = (club.squadPairRelations ?? []).filter(
    (rel) => typeof currentDay !== 'number' || currentDay <= rel.expiresDay
  );
  const friendships = active.filter((r) => r.kind === 'amizade');
  const frictions = active.filter((r) => r.kind === 'atrito');

  const friendScore = friendships.reduce((sum, r) => sum + r.intensity / 50, 0);
  const frictionScore = frictions.reduce((sum, r) => sum + r.intensity / 45, 0);
  const net = friendScore - frictionScore;

  const collectiveMoraleDelta = clamp(Math.round(net * 1.4), -4, 4);
  const trainingEfficiencyDeltaPct = clamp(Math.round(net * 2.2), -6, 6);
  const cohesionDelta = clamp(Math.round(net * 1.1), -3, 3);

  const summary =
    active.length === 0
      ? 'Sem vínculos ou atritos destacados entre pares no vestiário.'
      : `${friendships.length} amizade(s) e ${frictions.length} atrito(s) ativos: moral coletiva ${collectiveMoraleDelta >= 0 ? '+' : ''}${collectiveMoraleDelta}, treinos ${trainingEfficiencyDeltaPct >= 0 ? '+' : ''}${trainingEfficiencyDeltaPct}%.`;

  return {
    activeCount: active.length,
    friendshipsCount: friendships.length,
    frictionsCount: frictions.length,
    collectiveMoraleDelta,
    trainingEfficiencyDeltaPct,
    cohesionDelta,
    summary,
  };
}

export function updateSquadPairRelations(
  state: GameState,
  clubId?: string
): UpdateSquadPairRelationsResult {
  const targetClubId = clubId ?? state.userClubId;
  const club = state.clubs.find((c) => c.id === targetClubId);
  if (!club) {
    return {
      state,
      createdRelation: null,
      expiredRelations: [],
      impact: computeSquadPairRelationsImpact({ squadPairRelations: [] }),
      skippedReason: 'Clube não encontrado.',
    };
  }

  const activePlayerIds = new Set(
    club.players.filter((p) => !p.loanedOut && p.status !== 'free_agent').map((p) => p.id)
  );
  const existing = club.squadPairRelations ?? [];
  const retained: SquadPairRelation[] = [];
  const expiredRelations: SquadPairRelation[] = [];

  for (const rel of existing) {
    const expired = state.currentDay > rel.expiresDay;
    const missingPlayer = !activePlayerIds.has(rel.playerAId) || !activePlayerIds.has(rel.playerBId);
    if (expired || missingPlayer) {
      expiredRelations.push(rel);
    } else {
      retained.push(rel);
    }
  }

  const daysSinceLastUpdate =
    typeof club.lastSquadRelationUpdateDay === 'number'
      ? state.currentDay - club.lastSquadRelationUpdateDay
      : SQUAD_RELATION_COOLDOWN_DAYS;

  let createdRelation: SquadPairRelation | null = null;
  let skippedReason: string | null = null;

  if (retained.length >= MAX_ACTIVE_SQUAD_RELATIONS) {
    skippedReason = `Limite máximo de ${MAX_ACTIVE_SQUAD_RELATIONS} relações ativas no elenco atingido.`;
  } else if (daysSinceLastUpdate < SQUAD_RELATION_COOLDOWN_DAYS) {
    skippedReason = `Janela de intervalo ativa (${SQUAD_RELATION_COOLDOWN_DAYS - daysSinceLastUpdate} dia(s) até nova avaliação).`;
  } else {
    const existingPairs = new Set(retained.map((r) => canonicalPairKey(r.playerAId, r.playerBId)));
    const pool = club.players
      .filter((p) => !p.loanedOut && p.status !== 'free_agent')
      .sort((a, b) => a.id.localeCompare(b.id));

    const starterSet = new Set(club.startingIds ?? []);
    const globalSeed = deriveGlobalSeedFromSource(state);
    const seed = deriveSubsystemSeed(
      globalSeed,
      'events',
      `pair-rel:${club.id}:${state.seasonYear}:${state.currentDay}`
    );

    const frictionCandidates: Array<{ a: Player; b: Player; origin: string; intensity: number; score: number }> = [];
    const friendshipCandidates: Array<{ a: Player; b: Player; origin: string; intensity: number; score: number }> = [];

    for (let i = 0; i < pool.length; i += 1) {
      const a = pool[i];
      const persA = computePlayerPersonality(a);
      for (let j = i + 1; j < pool.length; j += 1) {
        const b = pool[j];
        if (existingPairs.has(canonicalPairKey(a.id, b.id))) continue;
        const persB = computePlayerPersonality(b);

        // Friction: same natural position competition with unhappiness/ego, or ego clash in bad streak
        const samePositionRivalry =
          a.position === b.position &&
          (a.morale <= 62 || b.morale <= 62 || (a.consecutiveUnusedMatches ?? 0) >= 2 || (b.consecutiveUnusedMatches ?? 0) >= 2) &&
          persA.ego + persB.ego >= 115;

        const egoClashInCrisis =
          (club.consecutiveLosses ?? 0) >= 2 && persA.ego >= 68 && persB.ego >= 68;

        if (samePositionRivalry || egoClashInCrisis) {
          const score =
            (samePositionRivalry ? 60 : 45) +
            Math.round((persA.ego + persB.ego) * 0.2) +
            (samePositionRivalry && (starterSet.has(a.id) !== starterSet.has(b.id)) ? 15 : 0);
          frictionCandidates.push({
            a,
            b,
            origin: samePositionRivalry
              ? `Disputa direta pela vaga de ${a.position}`
              : 'Choque de egos após sequência negativa',
            intensity: clamp(Math.round(52 + (persA.ego + persB.ego - 110) * 0.45), 40, 92),
            score,
          });
        }

        // Friendship: starter chemistry, shared youth origin, or complementary sector partnership
        const bothStarters = starterSet.has(a.id) && starterSet.has(b.id);
        const sharedYouth = Boolean(a.isYouthProspect && b.isYouthProspect);
        const partnershipBonus =
          club.playerPartnerships?.[`${a.id}:${b.id}`] ??
          club.playerPartnerships?.[`${b.id}:${a.id}`] ??
          0;
        const highChemistry =
          (persA.teammateChemistry ?? 65) + (persB.teammateChemistry ?? 65) >= 134 &&
          a.morale >= 65 &&
          b.morale >= 65;

        if (bothStarters || sharedYouth || partnershipBonus >= 30 || highChemistry) {
          const score =
            (bothStarters ? 40 : 0) +
            (sharedYouth ? 35 : 0) +
            Math.min(30, partnershipBonus) +
            Math.round(((persA.teammateChemistry ?? 65) + (persB.teammateChemistry ?? 65)) * 0.15);
          friendshipCandidates.push({
            a,
            b,
            origin: sharedYouth
              ? 'Criação conjunta na base Sub-20'
              : bothStarters
                ? 'Entrosamento recorrente no time titular'
                : 'Afinidade diária nos treinos do CT',
            intensity: clamp(Math.round(50 + score * 0.28), 42, 90),
            score,
          });
        }
      }
    }

    frictionCandidates.sort((x, y) => y.score - x.score || x.a.id.localeCompare(y.a.id));
    friendshipCandidates.sort((x, y) => y.score - x.score || x.a.id.localeCompare(y.a.id));

    const preferFriction =
      frictionCandidates.length > 0 &&
      (friendshipCandidates.length === 0 || (club.consecutiveLosses ?? 0) >= 2 || seed % 3 === 0);

    const chosen = preferFriction
      ? frictionCandidates[0]
      : friendshipCandidates[0] ?? frictionCandidates[0];

    if (chosen) {
      const kind: SquadPairRelation['kind'] = preferFriction && frictionCandidates[0] === chosen ? 'atrito' : 'amizade';
      const durationDays =
        kind === 'amizade' ? 45 + (seed % 46) : 28 + (seed % 29);
      const [playerAId, playerBId] =
        chosen.a.id < chosen.b.id ? [chosen.a.id, chosen.b.id] : [chosen.b.id, chosen.a.id];

      createdRelation = {
        id: deterministicHexId('rel', `${club.id}|${playerAId}|${playerBId}|d${state.currentDay}`),
        playerAId,
        playerBId,
        kind,
        origin: chosen.origin,
        intensity: chosen.intensity,
        createdDay: state.currentDay,
        expiresDay: state.currentDay + durationDays,
      };
      retained.push(createdRelation);
    } else {
      skippedReason = 'Nenhum gatilho real de amizade ou atrito identificado no elenco atual.';
    }
  }

  const nextImpact = computeSquadPairRelationsImpact({ squadPairRelations: retained }, state.currentDay);

  // Only mutate state if something actually expired or was created
  if (!createdRelation && expiredRelations.length === 0) {
    return {
      state,
      createdRelation: null,
      expiredRelations: [],
      impact: nextImpact,
      skippedReason,
    };
  }

  const pairMoraleDelta = createdRelation
    ? createdRelation.kind === 'amizade'
      ? 4
      : -4
    : 0;
  const clubCohesionStep = createdRelation
    ? createdRelation.kind === 'amizade'
      ? 2
      : -2
    : 0;

  const nextClubs = state.clubs.map((item) => {
    if (item.id !== club.id) return item;
    const nextPlayers = createdRelation
      ? item.players.map((p) =>
          p.id === createdRelation.playerAId || p.id === createdRelation.playerBId
            ? { ...p, morale: clamp(Math.round(p.morale + pairMoraleDelta), 5, 100) }
            : p
        )
      : item.players;

    return {
      ...item,
      players: nextPlayers,
      cohesion: clamp(Math.round((item.cohesion ?? 65) + clubCohesionStep), 15, 100),
      squadPairRelations: retained,
      lastSquadRelationUpdateDay: createdRelation ? state.currentDay : item.lastSquadRelationUpdateDay,
    };
  });

  let nextCareerEventLog = state.careerEventLog;
  if (createdRelation) {
    const pA = club.players.find((p) => p.id === createdRelation.playerAId);
    const pB = club.players.find((p) => p.id === createdRelation.playerBId);
    const consequence = `${createdRelation.kind === 'amizade' ? 'Amizade' : 'Atrito'} formado entre ${pA?.shortName ?? createdRelation.playerAId} e ${pB?.shortName ?? createdRelation.playerBId} (${createdRelation.origin}).`;
    const globalSeed = deriveGlobalSeedFromSource(state);
    nextCareerEventLog = appendCareerEventLog(
      nextCareerEventLog,
      createCareerEventLogEntry({
        day: state.currentDay,
        season: state.seasonYear,
        type: 'training_updated',
        entityId: club.id,
        origin: 'simulation',
        consequence,
        seed: deriveSubsystemSeed(globalSeed, 'events', `pair-log:${createdRelation.id}`),
        sourceCommand: 'update_squad_pair_relations',
      })
    );
  }

  return {
    state: {
      ...state,
      clubs: nextClubs,
      careerEventLog: nextCareerEventLog,
    },
    createdRelation,
    expiredRelations,
    impact: nextImpact,
    skippedReason,
  };
}

// ============================================================================
// 4.4 HERANÇA DE MÉTODO DO TÉCNICO
// ============================================================================

export interface RecordCoachLegacyResult {
  state: GameState;
  snapshot: CoachLegacySnapshot | null;
  error?: string;
}

export interface ApplySuccessorInheritanceParams {
  targetClubId: string;
  snapshot?: CoachLegacySnapshot;
  successorCoachName?: string;
}

export interface ApplySuccessorInheritanceResult {
  state: GameState;
  appliedBonusPct: number;
  isRivalSwitch: boolean;
  deduplicatedRivalriesCount: number;
  error?: string;
}

export function recordCoachMethodLegacy(
  state: GameState,
  clubId?: string
): RecordCoachLegacyResult {
  const originClubId = clubId ?? state.userClubId;
  const club = state.clubs.find((c) => c.id === originClubId);
  if (!club) {
    return { state, snapshot: null, error: 'Clube de origem não encontrado.' };
  }

  const ctLevel = club.facilities?.ctLevel ?? 2;
  const youthLevel = club.facilities?.youthLevel ?? 2;
  const cohesion = club.cohesion ?? 65;
  const seasonsManagedHere = (state.coachHistory?.seasons ?? []).filter(
    (s) => s.clubId === club.id
  ).length;

  const rawBonus =
    2 +
    Math.round((ctLevel + youthLevel) * 0.6) +
    Math.round(Math.max(0, cohesion - 60) * 0.08) +
    Math.min(3, seasonsManagedHere);
  const infrastructureBonusPct = clamp(rawBonus, 2, 12);

  const snapshot: CoachLegacySnapshot = {
    id: deterministicHexId(
      'legacy',
      `${club.id}|${state.coach.name}|${state.seasonYear}|d${state.currentDay}`
    ),
    coachName: state.coach.name,
    trainingMethod: state.trainingFocus,
    tacticalStyle: club.tacticalStyle,
    formation: club.formation,
    infrastructureBonusPct,
    originClubId: club.id,
    originClubName: club.name,
    seasonYear: state.seasonYear,
    recordedDay: state.currentDay,
  };

  const existingSnapshots = (state.coachLegacySnapshots ?? []).filter(
    (item) => !(item.originClubId === club.id && item.seasonYear === state.seasonYear)
  );

  const nextClubs = state.clubs.map((item) =>
    item.id === club.id ? { ...item, coachMethodLegacy: snapshot } : item
  );

  const globalSeed = deriveGlobalSeedFromSource(state);
  const nextCareerEventLog = appendCareerEventLog(
    state.careerEventLog,
    createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: 'tactics_updated',
      entityId: club.id,
      origin: 'user',
      consequence: `Legado metodológico de ${snapshot.coachName} registrado no ${club.shortName}: treino ${snapshot.trainingMethod}, estilo ${snapshot.tacticalStyle}, bônus de estrutura +${snapshot.infrastructureBonusPct}%.`,
      seed: deriveSubsystemSeed(globalSeed, 'clubs', `coach-legacy:${snapshot.id}`),
      sourceCommand: 'record_coach_method_legacy',
    })
  );

  return {
    state: {
      ...state,
      clubs: nextClubs,
      coachLegacySnapshots: [...existingSnapshots, snapshot],
      careerEventLog: nextCareerEventLog,
    },
    snapshot,
  };
}

export function applySuccessorInheritance(
  state: GameState,
  params: ApplySuccessorInheritanceParams
): ApplySuccessorInheritanceResult {
  const targetClub = state.clubs.find((c) => c.id === params.targetClubId);
  if (!targetClub) {
    return {
      state,
      appliedBonusPct: 0,
      isRivalSwitch: false,
      deduplicatedRivalriesCount: 0,
      error: 'Clube de destino não encontrado para herança de método.',
    };
  }

  const snapshots = state.coachLegacySnapshots ?? [];
  const snapshot =
    params.snapshot ??
    targetClub.coachMethodLegacy ??
    snapshots[snapshots.length - 1] ??
    null;

  if (!snapshot) {
    return {
      state,
      appliedBonusPct: 0,
      isRivalSwitch: false,
      deduplicatedRivalriesCount: 0,
      error: 'Nenhum snapshot de método do técnico disponível para aplicar herança.',
    };
  }

  const originClub = state.clubs.find((c) => c.id === snapshot.originClubId);
  const isCrossClubSwitch = snapshot.originClubId !== targetClub.id;
  const isRivalSwitch =
    isCrossClubSwitch &&
    Boolean(
      originClub?.rivalries?.includes(targetClub.id) ||
        targetClub.rivalries?.includes(snapshot.originClubId)
    );

  const appliedBonusPct = isRivalSwitch
    ? Math.max(1, Math.round(snapshot.infrastructureBonusPct * 0.5))
    : clamp(snapshot.infrastructureBonusPct, 1, 12);

  const cohesionGain = isRivalSwitch ? 1 : Math.min(4, Math.max(1, Math.round(appliedBonusPct / 3)));

  let deduplicatedRivalriesCount = 0;

  const nextClubs = state.clubs.map((club) => {
    if (club.id !== targetClub.id && club.id !== snapshot.originClubId) {
      return club;
    }

    const rawRivalries = club.rivalries ?? [];
    const cleanedRivalries = dedupeClubRivalries(club.id, rawRivalries);
    deduplicatedRivalriesCount += Math.max(0, rawRivalries.length - cleanedRivalries.length);

    if (club.id === targetClub.id) {
      return {
        ...club,
        rivalries: cleanedRivalries,
        tacticalStyle: snapshot.tacticalStyle,
        formation: snapshot.formation,
        coachMethodLegacy: snapshot,
        inheritedMethodBonusPct: appliedBonusPct,
        cohesion: clamp(Math.round((club.cohesion ?? 65) + cohesionGain), 15, 100),
        managerName: params.successorCoachName?.trim() || club.managerName,
      };
    }

    // Origin club: strictly preserve deduplicated rivalries (never duplicate rival edges)
    return {
      ...club,
      rivalries: cleanedRivalries,
    };
  });

  const summary = isRivalSwitch
    ? `Herança metodológica de ${snapshot.coachName} aplicada em troca entre rivais (${snapshot.originClubName} -> ${targetClub.name}): bônus ajustado para +${appliedBonusPct}% sem duplicar rivalidades.`
    : `Sucessor no ${targetClub.name} herdou o método de ${snapshot.coachName} (${snapshot.tacticalStyle}, treino ${snapshot.trainingMethod}, bônus estrutural +${appliedBonusPct}%).`;

  const globalSeed = deriveGlobalSeedFromSource(state);
  const nextCareerEventLog = appendCareerEventLog(
    state.careerEventLog,
    createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: 'tactics_updated',
      entityId: targetClub.id,
      origin: 'simulation',
      consequence: summary,
      seed: deriveSubsystemSeed(globalSeed, 'clubs', `inherit:${snapshot.id}:${targetClub.id}`),
      sourceCommand: 'apply_successor_inheritance',
    })
  );

  const nextWorldMemory = appendWorldMemory(state.worldMemory, {
    id: deterministicHexId('mem-inherit', `${snapshot.id}|${targetClub.id}|d${state.currentDay}`),
    day: state.currentDay,
    season: state.seasonYear,
    kind: 'manager_change',
    clubId: targetClub.id,
    summary,
  });

  return {
    state: {
      ...state,
      clubs: nextClubs,
      careerEventLog: nextCareerEventLog,
      worldMemory: nextWorldMemory,
    },
    appliedBonusPct,
    isRivalSwitch,
    deduplicatedRivalriesCount,
  };
}

// ============================================================================
// 4.5 EMBAIXADORES E MODO DE OBSERVAÇÃO
// ============================================================================

export const MAX_ACTIVE_AMBASSADORS = 2;
export const AMBASSADOR_MIN_DAYS = 90;
export const AMBASSADOR_MAX_DAYS = 365;
export const AMBASSADOR_MAX_COMMERCIAL_BONUS_PCT = 8;
export const AMBASSADOR_MAX_YOUTH_MORALE_BONUS = 5;
export const AMBASSADOR_MAX_SCOUTING_REP_BONUS = 4;

export interface ActivateClubAmbassadorInput {
  playerId: string;
  role?: ClubAmbassadorRole;
  durationDays?: number;
  clubId?: string;
}

export interface ActivateClubAmbassadorResult {
  state: GameState;
  ambassador: ClubAmbassador | null;
  error?: string;
}

export function activateClubAmbassador(
  state: GameState,
  params: ActivateClubAmbassadorInput
): ActivateClubAmbassadorResult {
  const targetClubId = params.clubId ?? state.userClubId;
  const club = state.clubs.find((c) => c.id === targetClubId);
  if (!club) {
    return { state, ambassador: null, error: 'Clube não encontrado para ativar embaixador.' };
  }

  const activeAmbassadors = (club.ambassadors ?? []).filter(
    (amb) => state.currentDay <= amb.expiresDay
  );
  if (activeAmbassadors.some((amb) => amb.playerId === params.playerId)) {
    return {
      state,
      ambassador: null,
      error: 'Este nome já está ativo como embaixador do clube.',
    };
  }
  if (activeAmbassadors.length >= MAX_ACTIVE_AMBASSADORS) {
    return {
      state,
      ambassador: null,
      error: `O clube já atingiu o limite máximo de ${MAX_ACTIVE_AMBASSADORS} embaixadores ativos.`,
    };
  }

  const legendsEval = evaluateClubLegends(state, club);
  const candidate = legendsEval.allEvaluated.find((c) => c.playerId === params.playerId);
  const hasBust = (club.legendBusts ?? []).some((b) => b.playerId === params.playerId);

  if (!candidate && !hasBust) {
    return {
      state,
      ambassador: null,
      error: 'Atleta não pertence ao histórico ou elenco elegível deste clube.',
    };
  }

  const eligibleAsIcon =
    Boolean(hasBust) ||
    Boolean(candidate?.meetsAllCriteria) ||
    Boolean(
      candidate &&
        candidate.age >= 32 &&
        candidate.appearancesAtClub >= 60 &&
        candidate.identificationScore >= 70
    );

  if (!eligibleAsIcon) {
    return {
      state,
      ambassador: null,
      error: `Condição de embaixador não atingida para ${candidate?.playerName ?? params.playerId}: requer status de Lenda Viva, busto no estádio ou veterano (32+ anos) com 60+ jogos e identificação >= 70.`,
    };
  }

  const role: ClubAmbassadorRole = params.role ?? 'marca_global';
  const durationDays = clamp(
    Math.trunc(params.durationDays ?? 180),
    AMBASSADOR_MIN_DAYS,
    AMBASSADOR_MAX_DAYS
  );

  const isFullLegend = Boolean(hasBust || candidate?.meetsAllCriteria);
  const commercialBonusPct = clamp(
    role === 'marca_global' ? (isFullLegend ? 8 : 5) : role === 'relacoes_institucionais' ? 4 : 3,
    0,
    AMBASSADOR_MAX_COMMERCIAL_BONUS_PCT
  );
  const youthMoraleBonus = clamp(
    role === 'base_mentoria' ? (isFullLegend ? 5 : 4) : 2,
    0,
    AMBASSADOR_MAX_YOUTH_MORALE_BONUS
  );
  const scoutingRepBonus = clamp(
    role === 'relacoes_institucionais' ? (isFullLegend ? 4 : 3) : role === 'marca_global' ? 2 : 1,
    0,
    AMBASSADOR_MAX_SCOUTING_REP_BONUS
  );

  const playerName =
    candidate?.playerName ??
    club.legendBusts?.find((b) => b.playerId === params.playerId)?.playerName ??
    params.playerId;

  const ambassador: ClubAmbassador = {
    id: deterministicHexId('amb', `${club.id}|${params.playerId}|${role}|d${state.currentDay}`),
    playerId: params.playerId,
    playerName,
    clubId: club.id,
    role,
    activatedDay: state.currentDay,
    expiresDay: state.currentDay + durationDays,
    commercialBonusPct,
    youthMoraleBonus,
    scoutingRepBonus,
    reason: isFullLegend
      ? `Ídolo consagrado ativado como embaixador (${role}) por ${durationDays} dias.`
      : `Veterano identificado com o clube ativado como embaixador (${role}) por ${durationDays} dias.`,
  };

  const nextClubs = state.clubs.map((item) => {
    if (item.id !== club.id) return item;
    return {
      ...item,
      ambassadors: [...activeAmbassadors, ambassador],
      youthAcademy: (item.youthAcademy ?? []).map((youth) => ({
        ...youth,
        morale: clamp(Math.round(youth.morale + youthMoraleBonus), 0, 95),
      })),
    };
  });

  const globalSeed = deriveGlobalSeedFromSource(state);
  const nextCareerEventLog = appendCareerEventLog(
    state.careerEventLog,
    createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: 'command_executed',
      entityId: ambassador.playerId,
      origin: club.id === state.userClubId ? 'user' : 'ai',
      consequence: `${playerName} nomeado embaixador do ${club.shortName} (${role}, +${commercialBonusPct}% comercial, +${youthMoraleBonus} moral base, até dia ${ambassador.expiresDay}).`,
      seed: deriveSubsystemSeed(globalSeed, 'clubs', `amb:${ambassador.id}`),
      sourceCommand: 'activate_club_ambassador',
    })
  );

  const newsItem: NewsItem = {
    id: deterministicHexId('news-amb', ambassador.id),
    day: state.currentDay,
    category: 'clube',
    title: `${club.shortName} anuncia ${playerName} como novo embaixador`,
    body: `${ambassador.reason} Bônus limitado ativo até o dia ${ambassador.expiresDay}.`,
    read: false,
  };

  return {
    state: {
      ...state,
      clubs: nextClubs,
      supporterConfidence: clamp(Math.round(state.supporterConfidence + 2), 0, 100),
      news: [newsItem, ...state.news].slice(0, 80),
      careerEventLog: nextCareerEventLog,
    },
    ambassador,
  };
}

export function pruneExpiredClubAmbassadors(state: GameState): {
  state: GameState;
  expired: ClubAmbassador[];
} {
  const expired: ClubAmbassador[] = [];
  const nextClubs = state.clubs.map((club) => {
    const current = club.ambassadors ?? [];
    if (current.length === 0) return club;
    const kept: ClubAmbassador[] = [];
    for (const amb of current) {
      if (state.currentDay > amb.expiresDay) {
        expired.push(amb);
      } else {
        kept.push(amb);
      }
    }
    return kept.length === current.length ? club : { ...club, ambassadors: kept };
  });

  if (expired.length === 0) return { state, expired };
  return {
    state: {
      ...state,
      clubs: nextClubs,
    },
    expired,
  };
}

// --- Modo de Observação (100% read-only; zero alteração do resultado da partida) ---

export interface ObservedTeamTacticalProfile {
  clubId: string;
  clubName: string;
  formation: Club['formation'];
  tacticalStyle: Club['tacticalStyle'];
  pressing: Club['pressing'];
  defensiveLine: Club['defensiveLine'];
  sectorRatings: {
    defense: number;
    midfield: number;
    attack: number;
  };
  strengths: string[];
  weaknesses: string[];
  keyThreatPlayers: Array<{ playerId: string; name: string; position: PlayerPosition; overall: number }>;
  counterRecommendations: string[];
}

export interface ExternalMatchObservationReport {
  id: string;
  fixtureId: string;
  day: number;
  played: boolean;
  scoreline: { homeGoals: number; awayGoals: number } | null;
  scoutTier: number; // 1..5
  confidencePct: number;
  homeReport: ObservedTeamTacticalProfile;
  awayReport: ObservedTeamTacticalProfile;
  tacticalTakeaway: string;
}

export interface ObserveExternalMatchResult {
  report: ExternalMatchObservationReport | null;
  error?: string;
}

function findFixtureById(state: GameState, fixtureId: string): MatchFixture | null {
  const direct = state.fixtures.find((f) => f.id === fixtureId);
  if (direct) return direct;
  for (const comp of state.competitions ?? []) {
    const found = comp.fixtures.find((f) => f.id === fixtureId);
    if (found) return found;
  }
  return null;
}

function avgSectorOverall(players: readonly Player[], fallback: number): number {
  if (players.length === 0) return fallback;
  return Math.round(players.reduce((sum, p) => sum + p.overall, 0) / players.length);
}

function buildObservedTeamProfile(
  club: Club,
  scoutTier: number,
  fixture: MatchFixture,
  side: 'home' | 'away'
): ObservedTeamTacticalProfile {
  const starterIds = new Set(club.startingIds ?? []);
  const starters = club.players.filter((p) => starterIds.has(p.id));
  const sample = starters.length >= 7 ? starters : club.players.slice(0, 11);

  const defPlayers = sample.filter((p) => ['GK', 'CB', 'LB', 'RB'].includes(p.position));
  const midPlayers = sample.filter((p) => ['DM', 'CM', 'AM'].includes(p.position));
  const attPlayers = sample.filter((p) => ['LW', 'RW', 'ST'].includes(p.position));

  const fallbackAvg = avgSectorOverall(sample, 68);
  const sectorRatings = {
    defense: avgSectorOverall(defPlayers, fallbackAvg),
    midfield: avgSectorOverall(midPlayers, fallbackAvg),
    attack: avgSectorOverall(attPlayers, fallbackAvg),
  };

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const counterRecommendations: string[] = [];

  if (sectorRatings.attack >= sectorRatings.defense + 3) {
    strengths.push(`Ataque acima da média do elenco (nota setorial ${sectorRatings.attack}).`);
  }
  if (sectorRatings.defense >= sectorRatings.attack + 3) {
    strengths.push(`Sistema defensivo sólido (nota setorial ${sectorRatings.defense}).`);
  }
  if (sectorRatings.midfield >= Math.max(sectorRatings.defense, sectorRatings.attack)) {
    strengths.push(`Controle competitivo pelo meio-campo (${club.formation}, estilo ${club.tacticalStyle}).`);
  }

  if (club.tacticalStyle === 'pressao_alta' || club.pressing === 'alto') {
    strengths.push('Pressão alta agressiva na saída de bola adversária.');
    weaknesses.push('Espaço nas costas da linha defensiva sob transições rápidas.');
    counterRecommendations.push('Explorar bolas longas às costas dos zagueiros e transições verticais.');
  } else if (club.tacticalStyle === 'posse') {
    strengths.push('Circulação paciente e controle territorial no terço médio.');
    weaknesses.push('Vulnerabilidade quando perde a bola com laterais projetados.');
    counterRecommendations.push('Compactar o bloco médio e acionar pontas em velocidade no contra-ataque.');
  } else if (club.tacticalStyle === 'bloco_baixo' || club.defensiveLine === 'baixa') {
    strengths.push('Área bem protegida e baixa concessão de espaço central.');
    weaknesses.push('Dificuldade para sustentar posse e sair da pressão após recuperação.');
    counterRecommendations.push('Ampliar o campo pelas laterais e investir em cruzamentos e bolas paradas.');
  } else {
    strengths.push(`Estrutura equilibrada em ${club.formation} com transição organizada.`);
    weaknesses.push('Oscilação quando pressionado nos corredores laterais.');
    counterRecommendations.push('Pressionar o volante construtor e acelerar inversões de lado.');
  }

  const avgStamina = Math.round(
    sample.reduce((sum, p) => sum + p.stamina, 0) / Math.max(1, sample.length)
  );
  if (avgStamina < 72) {
    weaknesses.push(`Desgaste físico visível no time titular (energia média ${avgStamina}%).`);
    counterRecommendations.push('Elevar o ritmo no segundo tempo para explorar queda de intensidade.');
  }

  if (fixture.played && fixture.stats) {
    const ownShots = side === 'home' ? fixture.stats.homeShots : fixture.stats.awayShots;
    const ownOnTarget = side === 'home' ? fixture.stats.homeShotsOnTarget : fixture.stats.awayShotsOnTarget;
    const ownPossession = side === 'home' ? fixture.stats.homePossession : fixture.stats.awayPossession;
    if (ownPossession >= 56) {
      strengths.push(`Dominou a posse observada (${ownPossession}%).`);
    }
    if (ownShots >= 10 && ownOnTarget <= 3) {
      weaknesses.push(`Baixa eficiência na finalização observada (${ownOnTarget}/${ownShots} no alvo).`);
    }
  }

  const maxItems = scoutTier >= 4 ? 4 : scoutTier >= 2 ? 3 : 2;
  const keyThreatPlayers = [...sample]
    .sort((a, b) => b.overall - a.overall || b.form - a.form || a.id.localeCompare(b.id))
    .slice(0, scoutTier >= 3 ? 3 : 2)
    .map((p) => ({
      playerId: p.id,
      name: p.shortName,
      position: p.position,
      overall: p.overall,
    }));

  return {
    clubId: club.id,
    clubName: club.name,
    formation: club.formation,
    tacticalStyle: club.tacticalStyle,
    pressing: club.pressing,
    defensiveLine: club.defensiveLine,
    sectorRatings,
    strengths: strengths.slice(0, maxItems),
    weaknesses: weaknesses.slice(0, maxItems),
    keyThreatPlayers,
    counterRecommendations: counterRecommendations.slice(0, maxItems),
  };
}

export function observeExternalMatch(
  state: GameState,
  fixtureId: string,
  scoutLevel: number
): ObserveExternalMatchResult {
  const fixture = findFixtureById(state, fixtureId);
  if (!fixture) {
    return { report: null, error: 'Partida não encontrada para observação tática.' };
  }

  if (fixture.homeClubId === state.userClubId || fixture.awayClubId === state.userClubId) {
    return {
      report: null,
      error: 'O modo de observação é exclusivo para partidas de outros clubes.',
    };
  }

  const homeClub = state.clubs.find((c) => c.id === fixture.homeClubId);
  const awayClub = state.clubs.find((c) => c.id === fixture.awayClubId);
  if (!homeClub || !awayClub) {
    return { report: null, error: 'Clubes da partida observada não foram localizados.' };
  }

  const safeScoutInput = Number.isFinite(scoutLevel) ? scoutLevel : 1;
  const scoutTier =
    safeScoutInput <= 5
      ? clamp(Math.round(safeScoutInput), 1, 5)
      : clamp(Math.ceil(safeScoutInput / 20), 1, 5);

  const globalSeed = deriveGlobalSeedFromSource(state);
  const reportSeed = deriveSubsystemSeed(
    globalSeed,
    'matches',
    `observe:${fixture.id}:tier${scoutTier}`
  );
  const confidencePct = clamp(50 + scoutTier * 9 + (reportSeed % 4), 52, 96);

  const homeReport = buildObservedTeamProfile(homeClub, scoutTier, fixture, 'home');
  const awayReport = buildObservedTeamProfile(awayClub, scoutTier, fixture, 'away');

  const scoreline =
    fixture.played && typeof fixture.homeGoals === 'number' && typeof fixture.awayGoals === 'number'
      ? { homeGoals: fixture.homeGoals, awayGoals: fixture.awayGoals }
      : null;

  const tacticalTakeaway = scoreline
    ? `Observação concluída (${homeClub.shortName} ${scoreline.homeGoals}x${scoreline.awayGoals} ${awayClub.shortName}, confiança ${confidencePct}%): ${homeClub.shortName} atua em ${homeClub.formation} (${homeClub.tacticalStyle}) contra ${awayClub.formation} (${awayClub.tacticalStyle}) do ${awayClub.shortName}.`
    : `Relatório pré-jogo (${homeClub.shortName} x ${awayClub.shortName}, confiança ${confidencePct}%): confronto entre ${homeClub.tacticalStyle} (${homeClub.formation}) e ${awayClub.tacticalStyle} (${awayClub.formation}).`;

  return {
    report: {
      id: deterministicHexId('obs', `${fixture.id}|tier${scoutTier}|${reportSeed}`),
      fixtureId: fixture.id,
      day: fixture.day,
      played: fixture.played,
      scoreline,
      scoutTier,
      confidencePct,
      homeReport,
      awayReport,
      tacticalTakeaway,
    },
  };
}

// ============================================================================
// 4.6 DIAGNÓSTICO VISÍVEL DE EVOLUÇÃO DO ELENCO E DA BASE SUB-20
// ============================================================================

export type SquadProgressionRisingTag =
  | 'salto_jovem'
  | 'em_ascensao'
  | 'destaque_treino';

export interface SquadProgressionRisingPlayer {
  playerId: string;
  playerName: string;
  shortName: string;
  position: PlayerPosition;
  age: number;
  overall: number;
  appearances: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  averageRating: number;
  form: number;
  morale: number;
  projectedSeasonDelta: number;
  tag: SquadProgressionRisingTag;
  reason: string;
}

export type SquadProgressionStagnationCause =
  | 'jovem_sem_minutos'
  | 'oscilacao_rendimento'
  | 'veterano_em_queda';

export interface SquadProgressionStagnatingPlayer {
  playerId: string;
  playerName: string;
  shortName: string;
  position: PlayerPosition;
  age: number;
  overall: number;
  appearances: number;
  minutesPlayed: number;
  averageRating: number;
  form: number;
  morale: number;
  cause: SquadProgressionStagnationCause;
  reason: string;
  recommendation: string;
}

export interface SquadProgressionAcademyCandidate {
  playerId: string;
  playerName: string;
  shortName: string;
  position: PlayerPosition;
  age: number;
  overall: number;
  estimatedPotentialRange: [number, number];
  potentialObservationLabel: string;
  potentialTierLabel: string;
  readinessLabel: string;
  reason: string;
  recommendation: string;
}

export interface SquadProgressionReport {
  clubId: string;
  currentDay: number;
  risingPlayers: SquadProgressionRisingPlayer[];
  stagnatingPlayers: SquadProgressionStagnatingPlayer[];
  academyReady: SquadProgressionAcademyCandidate[];
  headline: string;
  activeYouthCount: number;
  youthWithMinutesCount: number;
}

function formatGoalContributionsPt(goals: number, assists: number): string {
  const parts: string[] = [];
  if (goals > 0) parts.push(`${goals} ${goals === 1 ? 'gol' : 'gols'}`);
  if (assists > 0) parts.push(`${assists} ${assists === 1 ? 'assistência' : 'assistências'}`);
  return parts.join(' e ');
}

function computeCoreAttributesAvg(player: Player): number {
  const a = player.attributes;
  if (player.position === 'GK') {
    return (a.gk * 2 + a.dec + a.phy + a.pas) / 5;
  }
  return (a.pac + a.sho + a.pas + a.dri + a.def + a.phy + a.vis + a.dec) / 8;
}

function resolveEffectiveMatches(player: Player): number {
  const apps = Math.max(0, Math.floor(player.appearances ?? 0));
  const mins = Math.max(0, Math.floor(player.minutesPlayed ?? 0));
  return Math.max(apps, Math.floor(mins / 70));
}

export function buildSquadProgressionReport(
  club: Club,
  currentDay: number
): SquadProgressionReport {
  const safeDay = Number.isFinite(currentDay) ? Math.max(1, Math.floor(currentDay)) : 1;
  const starterSet = new Set(club.startingIds ?? []);
  const activeSeniors = club.players.filter((p) => !p.loanedOut && p.status !== 'free_agent');
  const academyPlayers = club.youthAcademy ?? [];

  const maxSquadApps = activeSeniors.reduce(
    (max, p) => Math.max(max, resolveEffectiveMatches(p)),
    0
  );
  const seasonUnderway = safeDay >= 20 || maxSquadApps >= 5;

  const activeYouth = activeSeniors.filter((p) => p.age <= 21 || Boolean(p.isYouthProspect));
  const youthWithMinutesCount = activeYouth.filter((p) => resolveEffectiveMatches(p) >= 4).length;

  // 1) Atletas em curva ascendente (até 4)
  const risingCandidates: Array<{ score: number; item: SquadProgressionRisingPlayer }> = [];

  for (const player of activeSeniors) {
    if (player.age >= 31 || player.injuredDays > 14) continue;
    const appearances = Math.max(0, Math.floor(player.appearances ?? 0));
    const minutesPlayed = Math.max(0, Math.floor(player.minutesPlayed ?? 0));
    const effectiveMatches = resolveEffectiveMatches(player);
    const rating = Number.isFinite(player.averageRating) ? Number(player.averageRating.toFixed(2)) : 6.7;
    const goals = Math.max(0, Math.floor(player.goals ?? 0));
    const assists = Math.max(0, Math.floor(player.assists ?? 0));
    const contributions = goals + assists;
    const isYouth = player.age <= 22 || Boolean(player.isYouthProspect);
    const headroom = Math.max(0, Math.min(94, player.potential) - player.overall);
    const projectedSeasonDelta = computeSeasonOverallDelta(player);
    const baselineRating =
      player.ratingProvenance && Number.isFinite(player.ratingProvenance.finalRating)
        ? Math.round(player.ratingProvenance.finalRating)
        : null;
    const baselineJump = baselineRating !== null ? Math.max(0, player.overall - baselineRating) : 0;
    const attrSurplus = Math.max(0, computeCoreAttributesAvg(player) - player.overall);

    if (player.form < 56 || player.morale < 50) continue;
    if (effectiveMatches >= 4 && rating < 6.5) continue;

    let tag: SquadProgressionRisingTag | null = null;
    let reason = '';
    const ratingLabel = rating.toFixed(1);
    const contribLabel = formatGoalContributionsPt(goals, assists);
    const gamesCount = appearances > 0 ? appearances : effectiveMatches;

    if (
      isYouth &&
      effectiveMatches >= 8 &&
      (rating >= 6.8 || contributions >= 4 || projectedSeasonDelta >= 2)
    ) {
      tag = 'salto_jovem';
      reason = contribLabel
        ? `Ganhou ritmo com ${gamesCount} jogos, ${contribLabel} e média ${ratingLabel} — em curva de salto técnico.`
        : `Ganhou ritmo com ${gamesCount} jogos e média ${ratingLabel} — em curva de salto técnico.`;
    } else if (isYouth && effectiveMatches >= 3 && (rating >= 6.85 || contributions >= 2)) {
      tag = 'salto_jovem';
      reason = contribLabel
        ? `Aproveitando a sequência (${gamesCount} jogos, ${contribLabel} e média ${ratingLabel}) com evolução acelerada.`
        : `Aproveitando a sequência (${gamesCount} jogos e média ${ratingLabel}) com clara margem de evolução.`;
    } else if (
      player.age <= 27 &&
      ((effectiveMatches >= 6 && rating >= 7.15) ||
        (effectiveMatches >= 5 && contributions >= 4 && rating >= 6.85) ||
        (baselineJump >= 2 && rating >= 6.8) ||
        (projectedSeasonDelta >= 2 && effectiveMatches >= 6))
    ) {
      tag = 'em_ascensao';
      if (baselineJump >= 2) {
        reason = `Subiu +${baselineJump} de nota geral com média ${ratingLabel} em ${gamesCount} jogos e consolida novo patamar.`;
      } else if (contribLabel && contributions >= 3) {
        reason = `Em forte ascensão com ${contribLabel} e média ${ratingLabel} em ${gamesCount} jogos.`;
      } else {
        reason = `Regularidade alta em ${gamesCount} jogos (média ${ratingLabel}, forma ${player.form}) em clara curva ascendente.`;
      }
    } else if (
      isYouth &&
      safeDay <= 28 &&
      effectiveMatches < 3 &&
      headroom >= 5 &&
      (player.form >= 72 ||
        player.morale >= 75 ||
        starterSet.has(player.id) ||
        (Boolean(player.individualTraining) && player.individualTraining !== 'equilibrado'))
    ) {
      tag = 'destaque_treino';
      reason =
        gamesCount > 0
          ? `Início promissor com ${gamesCount} jogo(s) (média ${ratingLabel}) e resposta forte nos treinos do CT.`
          : `Destaque nos treinos iniciais (forma ${player.form}, moral ${player.morale}) pronto para ganhar sequência na temporada.`;
    }

    if (!tag) continue;

    const score =
      (tag === 'salto_jovem' ? 42 : tag === 'em_ascensao' ? 28 : 16) +
      projectedSeasonDelta * 9 +
      baselineJump * 6 +
      (player.age <= 21 ? 12 : player.age <= 23 ? 5 : 0) +
      (player.isYouthProspect ? 6 : 0) +
      Math.min(18, effectiveMatches * 1.1) +
      (effectiveMatches > 0 ? Math.max(0, (rating - 6.6) * 20) : 0) +
      Math.min(14, contributions * 2.2) +
      Math.min(12, headroom * 0.9) +
      Math.max(0, (player.form - 68) * 0.35) +
      Math.max(0, (player.morale - 68) * 0.2) +
      Math.min(5, attrSurplus * 0.5);

    risingCandidates.push({
      score,
      item: {
        playerId: player.id,
        playerName: player.name,
        shortName: player.shortName,
        position: player.position,
        age: player.age,
        overall: player.overall,
        appearances,
        minutesPlayed,
        goals,
        assists,
        averageRating: rating,
        form: player.form,
        morale: player.morale,
        projectedSeasonDelta,
        tag,
        reason,
      },
    });
  }

  risingCandidates.sort(
    (a, b) =>
      b.score - a.score ||
      b.item.projectedSeasonDelta - a.item.projectedSeasonDelta ||
      b.item.averageRating - a.item.averageRating ||
      b.item.appearances - a.item.appearances ||
      a.item.playerId.localeCompare(b.item.playerId)
  );
  const risingPlayers = risingCandidates.slice(0, 4).map((entry) => entry.item);
  const risingIds = new Set(risingPlayers.map((p) => p.playerId));

  // 2) Atletas estagnados ou em risco de perda de valor (até 3; disjunto de risingPlayers)
  const stagnatingCandidates: Array<{ score: number; item: SquadProgressionStagnatingPlayer }> = [];

  for (const player of activeSeniors) {
    if (risingIds.has(player.id)) continue;

    const appearances = Math.max(0, Math.floor(player.appearances ?? 0));
    const minutesPlayed = Math.max(0, Math.floor(player.minutesPlayed ?? 0));
    const effectiveMatches = resolveEffectiveMatches(player);
    const rating = Number.isFinite(player.averageRating) ? Number(player.averageRating.toFixed(2)) : 6.7;
    const ratingLabel = rating.toFixed(1);
    const isYouth = player.age <= 22 || Boolean(player.isYouthProspect);
    const headroom = Math.max(0, Math.min(94, player.potential) - player.overall);
    const unusedStreak = Math.max(0, Math.floor(player.consecutiveUnusedMatches ?? 0));

    let cause: SquadProgressionStagnationCause | null = null;
    let reason = '';
    let recommendation = '';
    let score = 0;

    const lowMinutesForYouth =
      isYouth &&
      player.injuredDays <= 0 &&
      !starterSet.has(player.id) &&
      ((seasonUnderway && effectiveMatches <= 2) ||
        unusedStreak >= 3 ||
        (maxSquadApps >= 8 && effectiveMatches <= Math.floor(maxSquadApps * 0.2)));

    if (lowMinutesForYouth && (headroom >= 3 || player.morale <= 66 || player.form <= 65 || effectiveMatches === 0)) {
      cause = 'jovem_sem_minutos';
      reason =
        appearances === 0
          ? `Sem minutos oficiais até aqui (forma ${player.form}, moral ${player.morale}) — risco real de travar a evolução.`
          : `Apenas ${appearances} jogo(s) disputado(s) e pouco ritmo competitivo para transformar potencial em campo.`;
      recommendation = 'Dar minutos em jogos menos pesados ou emprestar para ganhar rodagem.';
      score =
        55 +
        (appearances === 0 ? 18 : 8) +
        Math.min(18, headroom * 1.2) +
        Math.min(12, unusedStreak * 3) +
        Math.max(0, 68 - player.morale) * 0.5;
    } else if (
      player.age >= 32 &&
      ((player.age >= 33 &&
        (rating < 6.8 || player.form <= 68 || player.stamina <= 72 || (seasonUnderway && effectiveMatches <= 3))) ||
        (player.age === 32 &&
          (rating < 6.55 || player.form <= 60 || (seasonUnderway && effectiveMatches <= 2))))
    ) {
      cause = 'veterano_em_queda';
      reason =
        appearances >= 3 && rating < 6.6
          ? `Aos ${player.age} anos, mostra desgaste e média ${ratingLabel} — tendência de queda técnica e de mercado.`
          : `Aos ${player.age} anos, entra na curva natural de declínio físico e perde valor de mercado.`;
      recommendation =
        player.contractYears <= 1
          ? 'Preparar sucessão pela base ou definir saída ao fim do contrato.'
          : 'Gerir carga física como opção experiente ou avaliar venda enquanto ainda preserva valor.';
      score =
        40 +
        (player.age - 31) * 7 +
        Math.max(0, (6.8 - rating) * 18) +
        Math.max(0, 72 - player.form) * 0.4;
    } else if (
      player.age <= 26 &&
      player.injuredDays <= 0 &&
      ((effectiveMatches >= 4 && rating < 6.45) || (player.form <= 52 && player.morale <= 58))
    ) {
      cause = 'oscilacao_rendimento';
      reason =
        effectiveMatches >= 4 && rating < 6.45
          ? `Rendimento abaixo do esperado em ${appearances} jogos (média ${ratingLabel}) travando o ganho técnico.`
          : `Queda de forma (${player.form}) e moral (${player.morale}) reduzindo o aproveitamento nos treinos.`;
      recommendation = 'Ajustar foco do treino individual e conversar no vestiário para recuperar confiança.';
      score =
        34 +
        (isYouth ? 10 : 0) +
        Math.max(0, (6.6 - rating) * 20) +
        Math.max(0, 62 - player.form) * 0.5 +
        Math.max(0, 62 - player.morale) * 0.4;
    }

    if (!cause) continue;

    stagnatingCandidates.push({
      score,
      item: {
        playerId: player.id,
        playerName: player.name,
        shortName: player.shortName,
        position: player.position,
        age: player.age,
        overall: player.overall,
        appearances,
        minutesPlayed,
        averageRating: rating,
        form: player.form,
        morale: player.morale,
        cause,
        reason,
        recommendation,
      },
    });
  }

  stagnatingCandidates.sort(
    (a, b) =>
      b.score - a.score ||
      a.item.appearances - b.item.appearances ||
      a.item.playerId.localeCompare(b.item.playerId)
  );
  const stagnatingPlayers = stagnatingCandidates.slice(0, 3).map((entry) => entry.item);

  // 3) Promessas do Sub-20 mais próximas de estrear (até 3; NUNCA expõe nem ordena pelo potencial exato)
  const depthPlan = evaluateSquadDepthPlan(club);
  const alertSectors = new Set(depthPlan.alerts.map((a) => a.sector));

  const academyCandidates: Array<{ score: number; item: SquadProgressionAcademyCandidate }> = [];

  for (const youth of academyPlayers) {
    const range = observeAcademyPotentialRange(youth, club);
    const potentialObservationLabel = formatAcademyPotentialObservation(range);
    const potentialTierLabel = describeAcademyPotentialTier(range);
    const observedMidpoint = (range[0] + range[1]) / 2;
    const sector = mapPositionToDepthSector(youth.position);
    const sectorNeedsHelp = alertSectors.has(sector);

    const ageReadinessBonus =
      youth.age >= 19 ? 16 : youth.age === 18 ? 11 : youth.age === 17 ? 5 : 1;
    const readinessScore =
      youth.overall * 1.45 +
      ageReadinessBonus +
      (observedMidpoint - 65) * 0.9 +
      (youth.form - 60) * 0.2 +
      (youth.morale - 60) * 0.15 +
      (sectorNeedsHelp ? 10 : 0);

    const readinessLabel =
      youth.overall >= 65 || (youth.age >= 19 && youth.overall >= 61)
        ? 'Pronto para estrear'
        : youth.overall >= 60 || youth.age >= 18
          ? 'Próximo do profissional'
          : 'Em maturação no Sub-20';

    const reason = sectorNeedsHelp
      ? `${youth.age} anos, nota atual ${youth.overall} e perfil de ${potentialTierLabel.toLowerCase()} (faixa estimada ${potentialObservationLabel}); ajuda a cobrir ${SQUAD_SECTOR_LABELS[sector]}.`
      : `${youth.age} anos, nota atual ${youth.overall} e perfil de ${potentialTierLabel.toLowerCase()} (faixa estimada ${potentialObservationLabel}) no Sub-20.`;

    const recommendation =
      readinessLabel === 'Pronto para estrear'
        ? 'Promover ao profissional para ganhar minutos graduais na rotação.'
        : readinessLabel === 'Próximo do profissional'
          ? 'Integrar aos treinos do profissional e preparar estreia em jogos mais controlados.'
          : 'Manter sequência no Sub-20 até ganhar corpo competitivo para subir.';

    academyCandidates.push({
      score: readinessScore,
      item: {
        playerId: youth.id,
        playerName: youth.name,
        shortName: youth.shortName,
        position: youth.position,
        age: youth.age,
        overall: youth.overall,
        estimatedPotentialRange: range,
        potentialObservationLabel,
        potentialTierLabel,
        readinessLabel,
        reason,
        recommendation,
      },
    });
  }

  academyCandidates.sort(
    (a, b) =>
      b.score - a.score ||
      b.item.overall - a.item.overall ||
      b.item.age - a.item.age ||
      a.item.playerId.localeCompare(b.item.playerId)
  );
  const academyReady = academyCandidates.slice(0, 3).map((entry) => entry.item);

  // 4) Resumo editorial em 1 frase (100% PT-BR, zero " & ")
  let headline: string;
  if (risingPlayers.length > 0 && stagnatingPlayers.length > 0) {
    headline = `${risingPlayers[0].shortName} puxa a evolução do ${club.shortName} com ${risingPlayers.length} atleta(s) em alta, mas ${stagnatingPlayers.length} nome(s) pedem atenção por risco de estagnação.`;
  } else if (risingPlayers.length > 0 && academyReady.length > 0) {
    headline = `Desenvolvimento em alta no ${club.shortName}: ${risingPlayers.length} atleta(s) em curva ascendente, liderados por ${risingPlayers[0].shortName}, e ${academyReady[0].shortName} pronto para subir do Sub-20.`;
  } else if (risingPlayers.length > 0) {
    headline = `Momento positivo no ${club.shortName}: ${risingPlayers.length} atleta(s) em evolução consistente, com destaque para ${risingPlayers[0].shortName}.`;
  } else if (stagnatingPlayers.length > 0 && academyReady.length > 0) {
    headline = `Alerta de estagnação no ${club.shortName}: ${stagnatingPlayers.length} atleta(s) precisam de ritmo ou definição, enquanto ${academyReady[0].shortName} pede passagem no Sub-20.`;
  } else if (stagnatingPlayers.length > 0) {
    headline = `Elenco do ${club.shortName} exige gestão de minutos: ${stagnatingPlayers.length} atleta(s) correm risco de estagnação ou perda de valor.`;
  } else if (academyReady.length > 0) {
    headline = `Elenco principal estável no ${club.shortName}, com ${academyReady.length} promessa(s) do Sub-20 próximas da transição ao profissional.`;
  } else {
    headline = `Elenco do ${club.shortName} segue em ritmo estável de evolução na temporada.`;
  }

  return {
    clubId: club.id,
    currentDay: safeDay,
    risingPlayers,
    stagnatingPlayers,
    academyReady,
    headline,
    activeYouthCount: activeYouth.length,
    youthWithMinutesCount,
  };
}
