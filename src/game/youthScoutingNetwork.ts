import { createSeededRng } from '../sim';
import type {
  Club,
  GameState,
  NewsItem,
  Player,
  ScoutingRegion,
  ScoutingRegionId,
  YouthScoutAssignment,
  YouthScoutReport,
} from './types';

export const YOUTH_SCOUTING_REGIONS: ScoutingRegion[] = [
  {
    id: 'sudeste_metropolitano',
    name: 'Sudeste Metropolitano',
    country: 'Brasil',
    focusPositions: ['AM', 'LW', 'RW', 'CM'],
    durationDays: 4,
    costBRL: 180_000,
    description: 'Peneiras urbanas e categorias de base em grandes centros com foco em meias e pontas técnicos.',
  },
  {
    id: 'sul_celeiro',
    name: 'Sul Celeiro',
    country: 'Brasil',
    focusPositions: ['CB', 'DM', 'GK', 'LB'],
    durationDays: 4,
    costBRL: 160_000,
    description: 'Observação em clubes formadores do Sul voltada a zagueiros, volantes e goleiros.',
  },
  {
    id: 'nordeste_litoral',
    name: 'Nordeste Litoral',
    country: 'Brasil',
    focusPositions: ['LW', 'RW', 'ST', 'RB'],
    durationDays: 3,
    costBRL: 140_000,
    description: 'Mapeamento rápido de atacantes de velocidade e laterais ofensivos na faixa litorânea.',
  },
  {
    id: 'centro_oeste_fronteira',
    name: 'Centro-Oeste e Interior',
    country: 'Brasil',
    focusPositions: ['ST', 'CB', 'RB', 'DM'],
    durationDays: 3,
    costBRL: 130_000,
    description: 'Rede regional de interior buscando centroavantes físicos e defensores versáteis.',
  },
  {
    id: 'norte_amazonia',
    name: 'Norte e Amazônia',
    country: 'Brasil',
    focusPositions: ['ST', 'LW', 'CM', 'LB'],
    durationDays: 3,
    costBRL: 120_000,
    description: 'Captação em torneios sub-20 regionais com foco em agilidade e transição rápida.',
  },
  {
    id: 'cone_sul_mercosul',
    name: 'Fronteira Cone Sul',
    country: 'América do Sul',
    focusPositions: ['CM', 'DM', 'CB', 'ST'],
    durationDays: 5,
    costBRL: 240_000,
    description: 'Missão sul-americana focada em jovens argentinos, uruguaios, paraguaios e colombianos.',
  },
];

const MAX_ACTIVE_MISSIONS = 2;

function hashRegionSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 2_000_000_000;
}

function getUserClubSafe(state: GameState): Club {
  return state.clubs.find((c) => c.id === state.userClubId) ?? state.clubs[0];
}

function formatBRLShort(amount: number): string {
  if (amount >= 1_000_000) return `R$ ${(amount / 1_000_000).toFixed(1).replace('.', ',')}M`;
  return `R$ ${Math.round(amount / 1_000)} mil`;
}

function resolveScoutForMission(
  userClub: Club,
  scoutStaffId?: string
): { id: string | null; name: string; rating: number } {
  const staff = userClub.staff ?? [];
  if (scoutStaffId) {
    const explicit = staff.find((s) => s.id === scoutStaffId);
    if (explicit) return { id: explicit.id, name: explicit.name, rating: explicit.rating };
  }
  const preferred = staff
    .filter((s) => s.role === 'olheiro' || s.role === 'base')
    .sort((a, b) => b.rating - a.rating)[0];
  if (preferred) {
    return { id: preferred.id, name: preferred.name, rating: preferred.rating };
  }
  const youthLevel = userClub.facilities?.youthLevel ?? 2;
  return {
    id: null,
    name: `Coordenador Regional (${userClub.shortName})`,
    rating: Math.min(82, 62 + youthLevel * 4),
  };
}

interface ProspectCandidate {
  player: Player;
  sourceClubId: string | null;
  sourceClubName: string;
  score: number;
}

function buildEstimatedRange(
  trueValue: number,
  scoutRating: number,
  rngNext: () => number,
  minFloor = 45,
  maxCap = 98
): [number, number] {
  const spread = scoutRating >= 84 ? 2 : scoutRating >= 75 ? 4 : scoutRating >= 66 ? 6 : 8;
  const centerBias = Math.round((rngNext() - 0.5) * spread);
  const low = Math.max(minFloor, Math.min(maxCap - 2, trueValue - Math.ceil(spread * 0.65) + centerBias));
  const high = Math.min(maxCap, Math.max(low + 2, low + spread));
  return [low, high];
}

function gatherCandidatesForRegion(
  state: GameState,
  region: ScoutingRegion,
  alreadyReportedIds: Set<string>
): ProspectCandidate[] {
  const userClub = getUserClubSafe(state);
  const userPlayerIds = new Set(userClub.players.map((p) => p.id));
  const focusSet = new Set(region.focusPositions);
  const candidates: ProspectCandidate[] = [];

  const scoreCandidate = (player: Player, isExternal: boolean): number => {
    let score = 0;
    if (focusSet.has(player.position)) score += 32;
    if (player.age <= 18) score += 14;
    else if (player.age <= 20) score += 10;
    else score += 5;

    const nat = (player.nationality ?? '').toLowerCase();
    if (region.id === 'cone_sul_mercosul') {
      if (nat && nat !== 'brasil') score += 26;
    } else if (nat === 'brasil') {
      score += 18;
    }

    if (isExternal) score += 12;
    score += Math.round((player.overall - 50) * 0.6 + (player.potential - 65) * 0.5);
    return score;
  };

  for (const club of state.clubs) {
    if (club.id === userClub.id) continue;
    for (const player of club.players) {
      if (player.age > 21 || player.loanedOut) continue;
      if (userPlayerIds.has(player.id) || alreadyReportedIds.has(player.id)) continue;
      candidates.push({
        player,
        sourceClubId: club.id,
        sourceClubName: club.shortName,
        score: scoreCandidate(player, true),
      });
    }
  }

  for (const fa of state.freeAgents) {
    if (fa.age > 21) continue;
    if (userPlayerIds.has(fa.id) || alreadyReportedIds.has(fa.id)) continue;
    candidates.push({
      player: fa,
      sourceClubId: null,
      sourceClubName: 'Passe Livre',
      score: scoreCandidate(fa, true),
    });
  }

  for (const youth of userClub.youthAcademy) {
    if (alreadyReportedIds.has(youth.id)) continue;
    candidates.push({
      player: youth,
      sourceClubId: userClub.id,
      sourceClubName: `${userClub.shortName} Sub-20`,
      score: scoreCandidate(youth, false),
    });
  }

  return candidates;
}

export function startYouthScoutingMission(
  state: GameState,
  regionId: ScoutingRegionId,
  scoutStaffId?: string
): { state: GameState; assignment?: YouthScoutAssignment; error?: string } {
  const region = YOUTH_SCOUTING_REGIONS.find((r) => r.id === regionId);
  if (!region) {
    return { state, error: 'Região de observação não encontrada.' };
  }

  const existingAssignments = state.youthScoutAssignments ?? [];
  const activeAssignments = existingAssignments.filter((a) => a.status === 'active');

  if (activeAssignments.some((a) => a.regionId === regionId)) {
    return { state, error: `Já existe uma missão de olheiro ativa em ${region.name}.` };
  }
  if (activeAssignments.length >= MAX_ACTIVE_MISSIONS) {
    return {
      state,
      error: `Limite de ${MAX_ACTIVE_MISSIONS} missões regionais simultâneas atingido. Aguarde ou cancele uma ativa.`,
    };
  }

  const userClub = getUserClubSafe(state);
  if (userClub.budget < region.costBRL) {
    return {
      state,
      error: `Caixa insuficiente para iniciar missão em ${region.name} (${formatBRLShort(region.costBRL)}).`,
    };
  }

  const scout = resolveScoutForMission(userClub, scoutStaffId);
  const seq = existingAssignments.length + 1;
  const assignmentId = `ys-assgn-${state.seasonYear}-${state.currentDay}-${regionId}-${seq}`;

  const assignment: YouthScoutAssignment = {
    id: assignmentId,
    regionId: region.id,
    scoutStaffId: scout.id,
    scoutName: scout.name,
    scoutRating: scout.rating,
    startedDay: state.currentDay,
    lastProcessedDay: state.currentDay,
    progressDays: 0,
    durationDays: region.durationDays,
    costBRL: region.costBRL,
    status: 'active',
    reportIds: [],
  };

  const nextClubs = state.clubs.map((c) =>
    c.id === userClub.id ? { ...c, budget: c.budget - region.costBRL } : c
  );

  const nextFinances = [
    {
      id: `fin-ys-${state.seasonYear}-${state.currentDay}-${regionId}-${seq}`,
      day: state.currentDay,
      label: `Missão de olheiro regional: ${region.name}`,
      amount: -region.costBRL,
      clubId: userClub.id,
      sourceRef: assignmentId,
      category: 'base' as const,
    },
    ...state.finances,
  ].slice(0, 60);

  return {
    assignment,
    state: {
      ...state,
      clubs: nextClubs,
      finances: nextFinances,
      youthScoutAssignments: [assignment, ...existingAssignments].slice(0, 24),
      lastAiReasons: [
        `${scout.name} partiu para observar jovens em ${region.name} (${region.durationDays} dias).`,
      ],
    },
  };
}

export function cancelYouthScoutingMission(
  state: GameState,
  assignmentId: string
): { state: GameState; error?: string } {
  const existing = state.youthScoutAssignments ?? [];
  const target = existing.find((a) => a.id === assignmentId);
  if (!target || target.status !== 'active') {
    return { state, error: 'Missão regional não encontrada ou já encerrada.' };
  }

  const nextAssignments = existing.map((a) =>
    a.id === assignmentId
      ? { ...a, status: 'cancelled' as const, lastProcessedDay: state.currentDay }
      : a
  );

  return {
    state: {
      ...state,
      youthScoutAssignments: nextAssignments,
      lastAiReasons: [`Missão regional ${target.id} encerrada pela comissão.`],
    },
  };
}

/**
 * Advances active regional youth scouting assignments for `state.currentDay`.
 * Strictly idempotent for the same `currentDay` via `lastProcessedDay >= state.currentDay`.
 * Never creates or clones Player entities and never mutates hidden player potential.
 */
export function advanceYouthScoutingDay(state: GameState): GameState {
  const existingAssignments = state.youthScoutAssignments ?? [];
  if (!existingAssignments.some((a) => a.status === 'active')) {
    return state;
  }

  const userClub = getUserClubSafe(state);
  const existingReports = [...(state.youthScoutReports ?? [])];
  const reportedPlayerIds = new Set(existingReports.map((r) => r.playerId));
  const nextNews: NewsItem[] = [...state.news];
  let changed = false;
  let completedRegionHeadline: string | null = null;

  const nextAssignments = existingAssignments.map((assignment) => {
    if (assignment.status !== 'active') return assignment;
    if (assignment.lastProcessedDay >= state.currentDay) return assignment;

    changed = true;
    const nextProgress = Math.min(assignment.durationDays, assignment.progressDays + 1);
    const completedNow = nextProgress >= assignment.durationDays;

    if (!completedNow) {
      return {
        ...assignment,
        progressDays: nextProgress,
        lastProcessedDay: state.currentDay,
      };
    }

    const region = YOUTH_SCOUTING_REGIONS.find((r) => r.id === assignment.regionId);
    const createdReportIds: string[] = [...assignment.reportIds];

    if (region) {
      const seed = hashRegionSeed(
        `${state.saveId}:${state.seasonYear}:${state.currentDay}:${assignment.id}`
      );
      const rng = createSeededRng(seed);
      const candidates = gatherCandidatesForRegion(state, region, reportedPlayerIds)
        .map((c) => ({
          ...c,
          sortScore: c.score + rng.int(-6, 6),
        }))
        .sort((a, b) => b.sortScore - a.sortScore || a.player.id.localeCompare(b.player.id));

      const youthLevel = userClub.facilities?.youthLevel ?? 2;
      const reportQuota = assignment.scoutRating >= 76 || youthLevel >= 3 ? 2 : 1;
      const picked = candidates.slice(0, reportQuota);
      const confidencePct = Math.min(
        94,
        Math.max(52, Math.round(48 + assignment.scoutRating * 0.45))
      );

      for (const item of picked) {
        if (reportedPlayerIds.has(item.player.id)) continue;
        reportedPlayerIds.add(item.player.id);

        const estOvr = buildEstimatedRange(
          item.player.overall,
          assignment.scoutRating,
          () => rng.next(),
          48,
          94
        );
        const estPot = buildEstimatedRange(
          item.player.potential,
          assignment.scoutRating,
          () => rng.next(),
          Math.max(estOvr[0], 55),
          97
        );

        const reportId = `ys-rep-${state.seasonYear}-${state.currentDay}-${assignment.regionId}-${item.player.id}`;
        const report: YouthScoutReport = {
          id: reportId,
          assignmentId: assignment.id,
          regionId: assignment.regionId,
          playerId: item.player.id,
          playerName: item.player.name,
          position: item.player.position,
          age: item.player.age,
          nationality: item.player.nationality,
          sourceClubId: item.sourceClubId,
          sourceClubName: item.sourceClubName,
          discoveredDay: state.currentDay,
          confidencePct,
          estimatedOverallRange: estOvr,
          estimatedPotentialRange: estPot,
          headline: `${item.player.name} (${item.player.age}a, ${item.player.position}) observado em ${region.name}`,
        };
        existingReports.unshift(report);
        createdReportIds.push(reportId);
      }

      if (picked.length > 0) {
        completedRegionHeadline = `Relatório regional de ${region.name}: ${picked.length} talento(s) Sub-21 mapeado(s).`;
        nextNews.unshift({
          id: `news-ys-${state.seasonYear}-${state.currentDay}-${assignment.id}`,
          day: state.currentDay,
          category: 'clube' as const,
          title: `Olheiro conclui missão em ${region.name}`,
          body: `${assignment.scoutName} entregou ${picked.length} relatório(s) de jovens observados com ${confidencePct}% de confiança.`,
          read: false,
        });
      }
    }

    return {
      ...assignment,
      progressDays: nextProgress,
      lastProcessedDay: state.currentDay,
      status: 'completed' as const,
      reportIds: createdReportIds,
    };
  });

  if (!changed) return state;

  return {
    ...state,
    youthScoutAssignments: nextAssignments,
    youthScoutReports: existingReports.slice(0, 40),
    news: nextNews.slice(0, 40),
    lastAiReasons: completedRegionHeadline
      ? [completedRegionHeadline, ...(state.lastAiReasons ?? [])].slice(0, 6)
      : state.lastAiReasons,
  };
}

/**
 * Faixa de observação de um jovem da base: única fonte para qualquer tela ou texto.
 * A posição do valor real dentro dela é sorteada por atleta. A semente usa id e nome, e não o
 * saveId, porque trocar de slot, duplicar ou importar um save gera outro saveId.
 */
export function observeAcademyPotentialRange(
  player: Pick<Player, 'id' | 'name' | 'overall' | 'potential'>,
  club: Club
): [number, number] {
  const youthLevel = club.facilities?.youthLevel ?? 2;
  const rating = Math.min(94, resolveScoutForMission(club).rating + youthLevel * 2);
  const width = rating >= 84 ? 6 : rating >= 75 ? 8 : rating >= 66 ? 10 : 12;
  const position = createSeededRng(hashRegionSeed(`${player.id}:${player.name}:academy-pot`)).next();
  const belowTrueValue = Math.min(width, Math.floor(position * (width + 1)));
  const floor = Math.min(player.overall, player.potential);
  const low = Math.min(99 - width, Math.max(floor, player.potential - belowTrueValue));
  return [low, low + width];
}

export function formatAcademyPotentialObservation(range: [number, number]): string {
  return `${range[0]}–${range[1]}`;
}

export function describeAcademyPotentialTier(range: [number, number]): string {
  const midpoint = (range[0] + range[1]) / 2;
  if (midpoint >= 84) return 'Joia de teto elite';
  if (midpoint >= 78) return 'Grande promessa da base';
  if (midpoint >= 72) return 'Projeto sólido de elenco';
  return 'Aposta em maturação';
}

export function academyPotentialLabel(
  player: Pick<Player, 'id' | 'name' | 'overall' | 'potential'>,
  club: Club
): string {
  return formatAcademyPotentialObservation(observeAcademyPotentialRange(player, club));
}

/**
 * Faixa da base para um relatório regional sobre jovem de uma base, ou `null` se o atleta é de fora.
 * Sem isso, o mesmo jovem teria uma faixa na lista e outra (ou o valor exato) no relatório.
 */
export function academyRangeForReport(
  state: GameState,
  report: YouthScoutReport
): [number, number] | null {
  for (const club of state.clubs) {
    const youth =
      club.youthAcademy.find((y) => y.id === report.playerId) ??
      (club.id === state.userClubId && report.sourceClubId === club.id
        ? club.players.find((p) => p.id === report.playerId)
        : undefined);
    if (youth) return observeAcademyPotentialRange(youth, club);
  }
  return null;
}
