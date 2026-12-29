import { createSeededRng } from '../sim';
import {
  appendCareerEventLog,
  createCareerEventLogEntry,
} from './careerEventLog';
import {
  getLeagueTierFromId,
  isFixtureConflictFreeOnDay,
} from './competitionsEngine';
import { appendWorldMemory } from './historyEngine';
import {
  deriveGlobalSeedFromSource,
  deriveSubsystemSeed,
  fnv1a32,
  normalizeGlobalSeed,
} from './saveMetadata';
import type {
  Club,
  ClubExtended,
  ClubTier,
  FinanceEntry,
  GameState,
  LeagueTier,
  MatchFixture,
  NewsItem,
  Player,
  StandingRow,
} from './types';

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

function resolveUserClub(state: GameState): CareerClub | null {
  return state.clubs.find((club) => club.id === state.userClubId) ?? state.clubs[0] ?? null;
}

// ============================================================================
// 5.5 DIFERENCIAÇÃO PROFUNDA DE SÉRIE C E SÉRIE D
// ============================================================================

export type DivisionCupAccessMode =
  | 'automatico_fase_avancada'
  | 'automatico_primeira_fase'
  | 'vaga_condicional_campanha'
  | 'via_estadual_ou_convite';

export interface DivisionCupAccessSpec {
  mode: DivisionCupAccessMode;
  guaranteedEntry: boolean;
  entryPhaseLabel: string;
  description: string;
}

export interface DivisionEconomicProfile {
  tier: LeagueTier;
  divisionCode: 'A' | 'B' | 'C' | 'D';
  divisionName: string;
  identityTagline: string;
  tvQuotaMonthlyBaseBrl: number;
  tvQuotaPerReputationBrl: number;
  tvQuotaMonthlyTypicalBrl: number;
  winBonusBrl: number;
  drawBonusBrl: number;
  facilityWorkCostMultiplier: number;
  facilityUpgradeBaseCostBrl: number;
  youthTryoutCostBrl: number;
  typicalWeeklyWageCapBrl: number;
  typicalSquadMonthlyPayrollBrl: number;
  nationalCupAccess: DivisionCupAccessSpec;
  baseReputationRange: [number, number];
  defaultTicketPriceRangeBrl: [number, number];
  scoutingReachLabel: string;
  strategicPillars: string[];
}

const DIVISION_ECONOMIC_PROFILES: Record<LeagueTier, DivisionEconomicProfile> = {
  1: {
    tier: 1,
    divisionCode: 'A',
    divisionName: 'Série A',
    identityTagline: 'Elite nacional: receitas altas, pressão de título, vaga continental e elenco para duas frentes.',
    tvQuotaMonthlyBaseBrl: 950_000,
    tvQuotaPerReputationBrl: 18_000,
    tvQuotaMonthlyTypicalBrl: 2_390_000,
    winBonusBrl: 380_000,
    drawBonusBrl: 135_000,
    facilityWorkCostMultiplier: 1.0,
    facilityUpgradeBaseCostBrl: 4_500_000,
    youthTryoutCostBrl: 180_000,
    typicalWeeklyWageCapBrl: 185_000,
    typicalSquadMonthlyPayrollBrl: 4_200_000,
    nationalCupAccess: {
      mode: 'automatico_fase_avancada',
      guaranteedEntry: true,
      entryPhaseLabel: 'Entrada garantida na fase principal',
      description: 'Clubes da Série A têm vaga automática e entram em posição privilegiada no chaveamento da Copa Nacional.',
    },
    baseReputationRange: [74, 92],
    defaultTicketPriceRangeBrl: [55, 115],
    scoutingReachLabel: 'Nacional e Sul-Americano amplo',
    strategicPillars: [
      'Gestão de elenco profundo para conciliar Série A, Copa Nacional e competição continental.',
      'Equilíbrio entre premiações de topo, folha salarial pesada e valorização de ativos no mercado.',
      'Alta exigência de torcida e diretoria por vaga continental ou título.',
    ],
  },
  2: {
    tier: 2,
    divisionCode: 'B',
    divisionName: 'Série B',
    identityTagline: 'Corrida pelo acesso: orçamento intermediário, margem estreita e peso alto do mando de campo.',
    tvQuotaMonthlyBaseBrl: 360_000,
    tvQuotaPerReputationBrl: 7_500,
    tvQuotaMonthlyTypicalBrl: 870_000,
    winBonusBrl: 145_000,
    drawBonusBrl: 52_000,
    facilityWorkCostMultiplier: 0.62,
    facilityUpgradeBaseCostBrl: 2_790_000,
    youthTryoutCostBrl: 120_000,
    typicalWeeklyWageCapBrl: 65_000,
    typicalSquadMonthlyPayrollBrl: 1_450_000,
    nationalCupAccess: {
      mode: 'automatico_primeira_fase',
      guaranteedEntry: true,
      entryPhaseLabel: 'Entrada garantida desde a 1ª fase',
      description: 'Clubes da Série B disputam a Copa Nacional desde as rodadas iniciais; avançar de fase reforça o caixa do acesso.',
    },
    baseReputationRange: [63, 74],
    defaultTicketPriceRangeBrl: [38, 70],
    scoutingReachLabel: 'Nacional com foco em oportunidades e empréstimos',
    strategicPillars: [
      'Foco total no G4 sem estourar a folha para não quebrar caso o acesso escape.',
      'Uso inteligente de empréstimos de clubes da Série A e atletas livres experientes.',
      'Cotas da Copa Nacional funcionam como alavanca para reformas no CT e estádio.',
    ],
  },
  3: {
    tier: 3,
    divisionCode: 'C',
    divisionName: 'Série C',
    identityTagline: 'Divisão de reconstrução e acesso: folha enxuta, empréstimos cirúrgicos e cada cota de Copa vale o ano.',
    tvQuotaMonthlyBaseBrl: 160_000,
    tvQuotaPerReputationBrl: 3_500,
    tvQuotaMonthlyTypicalBrl: 363_000,
    winBonusBrl: 62_000,
    drawBonusBrl: 22_000,
    facilityWorkCostMultiplier: 0.38,
    facilityUpgradeBaseCostBrl: 1_710_000,
    youthTryoutCostBrl: 75_000,
    typicalWeeklyWageCapBrl: 24_000,
    typicalSquadMonthlyPayrollBrl: 520_000,
    nationalCupAccess: {
      mode: 'vaga_condicional_campanha',
      guaranteedEntry: false,
      entryPhaseLabel: 'Vaga por ranking estadual ou campanha anterior',
      description: 'Na Série C a vaga na Copa Nacional depende de desempenho estadual/ranking; quando garantida, uma única fase avançada cobre meses da folha.',
    },
    baseReputationRange: [53, 64],
    defaultTicketPriceRangeBrl: [26, 46],
    scoutingReachLabel: 'Regional e estadual com foco em livres e sub-23',
    strategicPillars: [
      'Folha disciplinada e contratos curtos para manter caixa positivo mesmo com cota de TV reduzida.',
      'Obras de menor custo absoluto permitem evoluir base e CT gradualmente sem endividar o clube.',
      'Mando de campo forte com ingresso acessível sustenta bilheteria e moral na briga pelo G4.',
    ],
  },
  4: {
    tier: 4,
    divisionCode: 'D',
    divisionName: 'Série D',
    identityTagline: 'Futebol raiz de sobrevivência e ascensão: caixa contado, peneiras locais e revelações que mudam o patamar do clube.',
    tvQuotaMonthlyBaseBrl: 75_000,
    tvQuotaPerReputationBrl: 1_800,
    tvQuotaMonthlyTypicalBrl: 163_000,
    winBonusBrl: 28_000,
    drawBonusBrl: 10_000,
    facilityWorkCostMultiplier: 0.22,
    facilityUpgradeBaseCostBrl: 990_000,
    youthTryoutCostBrl: 42_000,
    typicalWeeklyWageCapBrl: 11_000,
    typicalSquadMonthlyPayrollBrl: 235_000,
    nationalCupAccess: {
      mode: 'via_estadual_ou_convite',
      guaranteedEntry: false,
      entryPhaseLabel: 'Acesso via Estadual ou vaga de federação na fase preliminar',
      description: 'Na Série D a participação na Copa Nacional vem pelo desempenho estadual/federação; enfrentar um clube maior em casa pode financiar toda a temporada.',
    },
    baseReputationRange: [44, 55],
    defaultTicketPriceRangeBrl: [18, 34],
    scoutingReachLabel: 'Local e estadual (peneiras, base e atletas livres)',
    strategicPillars: [
      'Sobrevivência financeira com teto salarial baixo, zero desperdício em multas e foco em jogadores livres.',
      'Peneiras locais baratas e aproveitamento imediato da base Sub-20 como motor esportivo e de receita futura.',
      'Sem risco de rebaixamento nacional: o foco absoluto é construir base sólida e conquistar o acesso à Série C.',
    ],
  },
};

export function normalizeLeagueTier(tier: number): LeagueTier {
  if (tier >= 4) return 4;
  if (tier === 3) return 3;
  if (tier === 2) return 2;
  return 1;
}

/**
 * Retorna o perfil econômico e esportivo real de cada divisão brasileira (Série A, B, C ou D),
 * garantindo diferenciação estrutural entre Série C, Série D e elite nacional.
 */
export function getDivisionEconomicProfile(tier: LeagueTier): DivisionEconomicProfile {
  const normalized = normalizeLeagueTier(tier);
  const src = DIVISION_ECONOMIC_PROFILES[normalized];
  return {
    ...src,
    nationalCupAccess: { ...src.nationalCupAccess },
    baseReputationRange: [src.baseReputationRange[0], src.baseReputationRange[1]],
    defaultTicketPriceRangeBrl: [src.defaultTicketPriceRangeBrl[0], src.defaultTicketPriceRangeBrl[1]],
    strategicPillars: [...src.strategicPillars],
  };
}

export function getClubDivisionEconomicProfile(
  clubOrLeagueId: Pick<Club, 'leagueId' | 'tier'> | string
): DivisionEconomicProfile {
  if (typeof clubOrLeagueId === 'string') {
    return getDivisionEconomicProfile(getLeagueTierFromId(clubOrLeagueId));
  }
  if (clubOrLeagueId.leagueId) {
    return getDivisionEconomicProfile(getLeagueTierFromId(clubOrLeagueId.leagueId));
  }
  const fallbackTier: Record<ClubTier, LeagueTier> = {
    grande: 1,
    medio: 2,
    pequeno: 3,
  };
  return getDivisionEconomicProfile(fallbackTier[clubOrLeagueId.tier ?? 'medio']);
}

// ============================================================================
// 5.3 SORTEIO DETERMINÍSTICO DE FORMATO DE COPA POR EDIÇÃO
// ============================================================================

export type CupEditionFormat =
  | 'mata_mata_simples'
  | 'ida_e_volta'
  | 'grupos_e_mata_mata';

export interface CupEditionFormatSpec {
  format: CupEditionFormat;
  seasonYear: number;
  competitionId: string;
  drawSeed: number;
  label: string;
  legsPerTie: 1 | 2;
  hasGroupStage: boolean;
  groupSize: number | null;
  awayGoalsRule: boolean;
  extraTimeOnAggregateDraw: boolean;
  penaltiesOnDraw: boolean;
  tieBreakCriteria: string[];
  regulationSummaryPtBr: string;
}

const CUP_EDITION_FORMATS: readonly CupEditionFormat[] = [
  'mata_mata_simples',
  'ida_e_volta',
  'grupos_e_mata_mata',
] as const;

/**
 * Sorteia deterministicamente o formato de uma edição de copa com base na semente global,
 * ano da temporada e identificador da competição — produzindo regulamento claro em PT-BR
 * e critérios explícitos de desempate (sem depender de acaso em empates).
 */
export function drawCupEditionFormat(
  globalSeed: number,
  seasonYear: number,
  competitionId: string
): CupEditionFormatSpec {
  const safeSeed = normalizeGlobalSeed(globalSeed);
  const safeYear = Number.isFinite(seasonYear) ? Math.trunc(seasonYear) : 2026;
  const safeCompId = String(competitionId || 'copa-nacional').trim() || 'copa-nacional';
  const drawSeed = deriveSubsystemSeed(
    safeSeed,
    'draws',
    `cup-edition-format|${safeYear}|${safeCompId}`
  );
  const format = CUP_EDITION_FORMATS[drawSeed % CUP_EDITION_FORMATS.length];

  if (format === 'mata_mata_simples') {
    return {
      format,
      seasonYear: safeYear,
      competitionId: safeCompId,
      drawSeed,
      label: 'Mata-Mata em Jogo Único',
      legsPerTie: 1,
      hasGroupStage: false,
      groupSize: null,
      awayGoalsRule: false,
      extraTimeOnAggregateDraw: false,
      penaltiesOnDraw: true,
      tieBreakCriteria: [
        'Placar no tempo regulamentar (90 minutos)',
        'Disputa direta de pênaltis em caso de empate (sem prorrogação)',
        'Mando de campo definido previamente pela chave determinística da edição',
      ],
      regulationSummaryPtBr:
        `Edição ${safeYear} disputada em mata-mata de jogo único em todas as fases. ` +
        `Não há critério de gol fora; qualquer empate nos 90 minutos leva a decisão diretamente para os pênaltis.`,
    };
  }

  if (format === 'ida_e_volta') {
    return {
      format,
      seasonYear: safeYear,
      competitionId: safeCompId,
      drawSeed,
      label: 'Eliminatórias em Ida e Volta',
      legsPerTie: 2,
      hasGroupStage: false,
      groupSize: null,
      awayGoalsRule: false,
      extraTimeOnAggregateDraw: false,
      penaltiesOnDraw: true,
      tieBreakCriteria: [
        'Maior placar agregado na soma dos jogos de ida e volta',
        'Gol qualificado fora de casa desativado',
        'Disputa direta de pênaltis após o jogo de volta em caso de igualdade no agregado',
      ],
      regulationSummaryPtBr:
        `Edição ${safeYear} em confrontos eliminatórios de ida e volta. ` +
        `Avança quem somar mais gols no placar agregado (sem gol qualificado fora); em caso de empate agregado, a vaga é definida nos pênaltis.`,
    };
  }

  return {
    format,
    seasonYear: safeYear,
    competitionId: safeCompId,
    drawSeed,
    label: 'Fase de Grupos + Mata-Mata',
    legsPerTie: 2,
    hasGroupStage: true,
    groupSize: 4,
    awayGoalsRule: false,
    extraTimeOnAggregateDraw: true,
    penaltiesOnDraw: true,
    tieBreakCriteria: [
      'Fase de grupos: Pontos ganhos',
      'Fase de grupos: Número de vitórias',
      'Fase de grupos: Saldo de gols',
      'Fase de grupos: Gols pró',
      'Fase de grupos: Confronto direto entre os clubes empatados',
      'Fase de grupos: Ranking/seed determinístico da edição (sem sorteio aleatório)',
      'Mata-mata: Placar agregado em ida e volta, prorrogação na final e pênaltis',
    ],
    regulationSummaryPtBr:
      `Edição ${safeYear} dividida em Fase de Grupos com chaves de 4 clubes (classificam-se os 2 melhores por pontos, vitórias, saldo, gols pró e confronto direto) ` +
      `seguida de mata-mata em ida e volta, com prorrogação na decisão e pênaltis em caso de empate.`,
  };
}

// ============================================================================
// 5.2 AMISTOSOS INTERNACIONAIS OPCIONAIS
// ============================================================================

export type FriendlyConfederation = 'CONMEBOL' | 'UEFA' | 'CONCACAF' | 'AFC' | 'CAF';

export interface InternationalFriendlyInvite {
  id: string;
  seasonYear: number;
  offeredDay: number;
  scheduledDay: number;
  expiresDay: number;
  clubId: string;
  opponentName: string;
  opponentShortName: string;
  opponentCountry: string;
  opponentConfederation: FriendlyConfederation;
  opponentStrength: number;
  venueName: string;
  isAwayTour: boolean;
  appearanceFeeBrl: number;
  winBonusBrl: number;
  prestigeGainPotential: number;
  estimatedStaminaDrain: number;
  injuryRiskPct: number;
  rationale: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface InternationalFriendlyMatchSummary {
  homeName: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  outcome: 'vitoria' | 'empate' | 'derrota';
  manOfTheMatch: string;
}

export interface InternationalFriendlyResolution {
  state: GameState;
  invite: InternationalFriendlyInvite;
  accepted: boolean;
  skippedAlreadyResolved: boolean;
  matchSummary?: InternationalFriendlyMatchSummary;
  revenueBrl: number;
  reputationDelta: number;
  supporterConfidenceDelta: number;
  avgStaminaLoss: number;
  injuredPlayerIds: string[];
  summary: string;
}

interface InternationalFriendlyClubTemplate {
  id: string;
  name: string;
  shortName: string;
  country: string;
  confederation: FriendlyConfederation;
  stadium: string;
  baseStrength: number;
  minTier: LeagueTier;
  maxTier: LeagueTier;
}

const INTERNATIONAL_FRIENDLY_POOL: readonly InternationalFriendlyClubTemplate[] = [
  {
    id: 'intl-atl-lisboa',
    name: 'Atlético de Lisboa',
    shortName: 'LIS',
    country: 'Portugal',
    confederation: 'UEFA',
    stadium: 'Estádio do Tejo',
    baseStrength: 81,
    minTier: 1,
    maxTier: 1,
  },
  {
    id: 'intl-valencia-real',
    name: 'Deportivo Levante Sul',
    shortName: 'DLS',
    country: 'Espanha',
    confederation: 'UEFA',
    stadium: 'Arena Mediterrâneo',
    baseStrength: 82,
    minTier: 1,
    maxTier: 1,
  },
  {
    id: 'intl-milano-nord',
    name: 'Calcio Lombardia',
    shortName: 'LOM',
    country: 'Itália',
    confederation: 'UEFA',
    stadium: 'Stadio Brera',
    baseStrength: 83,
    minTier: 1,
    maxTier: 1,
  },
  {
    id: 'intl-monterrey-sol',
    name: 'Club Sierra Norte',
    shortName: 'CSN',
    country: 'México',
    confederation: 'CONCACAF',
    stadium: 'Estadio Cumbre',
    baseStrength: 76,
    minTier: 1,
    maxTier: 2,
  },
  {
    id: 'intl-buenos-aires-sur',
    name: 'Atlético Riachuelo',
    shortName: 'RIA',
    country: 'Argentina',
    confederation: 'CONMEBOL',
    stadium: 'Estadio Puerto Sur',
    baseStrength: 78,
    minTier: 1,
    maxTier: 2,
  },
  {
    id: 'intl-montevideu-oriental',
    name: 'Club Oriental del Plata',
    shortName: 'ORI',
    country: 'Uruguai',
    confederation: 'CONMEBOL',
    stadium: 'Parque Rambla',
    baseStrength: 72,
    minTier: 2,
    maxTier: 3,
  },
  {
    id: 'intl-santiago-cordilheira',
    name: 'Unión Cordillera',
    shortName: 'UCO',
    country: 'Chile',
    confederation: 'CONMEBOL',
    stadium: 'Estadio Andino',
    baseStrength: 70,
    minTier: 2,
    maxTier: 3,
  },
  {
    id: 'intl-assuncao-guarani',
    name: 'Sportivo Guaraní Sur',
    shortName: 'SGS',
    country: 'Paraguai',
    confederation: 'CONMEBOL',
    stadium: 'Defensores del Este',
    baseStrength: 66,
    minTier: 3,
    maxTier: 4,
  },
  {
    id: 'intl-santa-cruz-oriente',
    name: 'Deportivo Altiplano',
    shortName: 'ALT',
    country: 'Bolívia',
    confederation: 'CONMEBOL',
    stadium: 'Estadio Tahuichi Sul',
    baseStrength: 63,
    minTier: 3,
    maxTier: 4,
  },
  {
    id: 'intl-osaka-harbor',
    name: 'Kansai Harbor FC',
    shortName: 'KHF',
    country: 'Japão',
    confederation: 'AFC',
    stadium: 'Osaka Bay Dome',
    baseStrength: 75,
    minTier: 1,
    maxTier: 2,
  },
];

function collectAllScheduledFixtures(state: GameState): MatchFixture[] {
  const seen = new Set<string>();
  const all: MatchFixture[] = [];
  for (const fixture of state.fixtures ?? []) {
    if (!seen.has(fixture.id)) {
      seen.add(fixture.id);
      all.push(fixture);
    }
  }
  for (const comp of state.competitions ?? []) {
    for (const fixture of comp.fixtures ?? []) {
      if (!seen.has(fixture.id)) {
        seen.add(fixture.id);
        all.push(fixture);
      }
    }
  }
  return all;
}

function findFriendlySlotDay(
  state: GameState,
  clubId: string,
  minGapDays: number,
  searchHorizonDays: number
): number | null {
  const allFixtures = collectAllScheduledFixtures(state);
  const startDay = Math.max(1, state.currentDay + 3);
  for (let offset = 0; offset <= searchHorizonDays; offset++) {
    const candidateDay = startDay + offset;
    if (isFixtureConflictFreeOnDay(allFixtures, clubId, clubId, candidateDay, minGapDays)) {
      return candidateDay;
    }
  }
  return null;
}

function getAvailableStarters(club: CareerClub): Player[] {
  const byId = new Map(club.players.map((player) => [player.id, player]));
  const starters: Player[] = [];
  for (const id of club.startingIds ?? []) {
    const player = byId.get(id);
    if (player && player.injuredDays <= 0 && !player.loanedOut) {
      starters.push(player);
    }
  }
  if (starters.length >= 11) return starters.slice(0, 11);
  const picked = new Set(starters.map((p) => p.id));
  const backups = club.players
    .filter((p) => !picked.has(p.id) && p.injuredDays <= 0 && !p.loanedOut)
    .sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id));
  return [...starters, ...backups].slice(0, 11);
}

/**
 * Gera um convite determinístico de amistoso internacional fora do calendário oficial.
 * Retorna `null` se não houver brecha sem conflito no calendário (salvo `force: true`).
 */
export function generateInternationalFriendlyInvite(
  state: GameState,
  options?: {
    minGapDays?: number;
    searchHorizonDays?: number;
    force?: boolean;
  }
): InternationalFriendlyInvite | null {
  const userClub = resolveUserClub(state);
  if (!userClub) return null;

  const minGapDays = Math.max(2, Math.trunc(options?.minGapDays ?? 3));
  const searchHorizonDays = Math.max(6, Math.trunc(options?.searchHorizonDays ?? 21));
  let scheduledDay = findFriendlySlotDay(state, userClub.id, minGapDays, searchHorizonDays);

  if (scheduledDay === null) {
    if (!options?.force) return null;
    scheduledDay = Math.max(1, state.currentDay + 5);
  }

  const tier = getLeagueTierFromId(userClub.leagueId || state.leagueId);
  const divisionProfile = getDivisionEconomicProfile(tier);
  const globalSeed = deriveGlobalSeedFromSource(state);
  const inviteSeed = deriveSubsystemSeed(
    globalSeed,
    'competitions',
    `intl-friendly|${state.seasonYear}|${state.currentDay}|${userClub.id}|${scheduledDay}`
  );
  const rng = createSeededRng(inviteSeed);

  const candidates = INTERNATIONAL_FRIENDLY_POOL.filter(
    (entry) => tier >= entry.minTier && tier <= entry.maxTier
  );
  const pool = candidates.length > 0 ? candidates : INTERNATIONAL_FRIENDLY_POOL;
  const opponent = pool[inviteSeed % pool.length];

  const isAwayTour = (inviteSeed >>> 3) % 2 === 0;
  const starters = getAvailableStarters(userClub);
  const avgStamina =
    starters.length > 0
      ? starters.reduce((sum, p) => sum + clamp(p.stamina, 0, 100), 0) / starters.length
      : 82;

  const reputationFactor = 0.8 + clamp(userClub.reputation, 40, 95) / 100;
  const awayFeeMultiplier = isAwayTour ? 1.25 : 0.92;
  const rawFee =
    divisionProfile.tvQuotaMonthlyTypicalBrl * 0.28 * reputationFactor * awayFeeMultiplier +
    rng.int(0, Math.round(divisionProfile.winBonusBrl * 0.5));
  const appearanceFeeBrl = Math.max(65_000, Math.round(rawFee / 5_000) * 5_000);
  const winBonusBrl = Math.max(20_000, Math.round((divisionProfile.winBonusBrl * 0.55) / 5_000) * 5_000);

  const prestigeGainPotential =
    opponent.baseStrength >= userClub.reputation + 2 ? 2 : 1;

  const baseDrain = isAwayTour ? 13 : 9;
  const estimatedStaminaDrain = clamp(
    Math.round(baseDrain + (avgStamina < 72 ? 3 : 0)),
    7,
    18
  );
  const fatiguePenaltyPct = avgStamina < 70 ? Math.round((70 - avgStamina) * 0.35) : 0;
  const travelRiskPct = isAwayTour ? 3 : 1;
  const injuryRiskPct = clamp(4 + travelRiskPct + fatiguePenaltyPct, 4, 18);

  const venueName = isAwayTour ? opponent.stadium : userClub.stadium;
  const id = deterministicHexId(
    'friendly-inv',
    `${globalSeed}|${state.seasonYear}|${state.currentDay}|${scheduledDay}|${userClub.id}|${opponent.id}`
  );

  return {
    id,
    seasonYear: state.seasonYear,
    offeredDay: state.currentDay,
    scheduledDay,
    expiresDay: Math.max(state.currentDay + 2, scheduledDay - 1),
    clubId: userClub.id,
    opponentName: opponent.name,
    opponentShortName: opponent.shortName,
    opponentCountry: opponent.country,
    opponentConfederation: opponent.confederation,
    opponentStrength: opponent.baseStrength,
    venueName,
    isAwayTour,
    appearanceFeeBrl,
    winBonusBrl,
    prestigeGainPotential,
    estimatedStaminaDrain,
    injuryRiskPct,
    rationale:
      `${opponent.name} (${opponent.country}) propôs amistoso internacional na data livre do dia ${scheduledDay} ` +
      `(${isAwayTour ? `excursão em ${opponent.stadium}` : `no ${userClub.stadium}`}), ` +
      `com cota garantida de ${formatBrl(appearanceFeeBrl)} e desgaste estimado de -${estimatedStaminaDrain} de fôlego.`,
    status: 'pending',
  };
}

/**
 * Resolve o convite de amistoso internacional:
 * - `accept = false`: recusa neutra e explícita, SEM punição invisível (caixa, confiança, reputação e atletas intocados).
 * - `accept = true`: executa confronto determinístico fora do calendário oficial com receita, prestígio e desgaste/risco calculados.
 */
export function resolveInternationalFriendlyInvite(
  state: GameState,
  invite: InternationalFriendlyInvite,
  accept: boolean
): InternationalFriendlyResolution {
  if (invite.status !== 'pending') {
    return {
      state,
      invite,
      accepted: invite.status === 'accepted',
      skippedAlreadyResolved: true,
      revenueBrl: 0,
      reputationDelta: 0,
      supporterConfidenceDelta: 0,
      avgStaminaLoss: 0,
      injuredPlayerIds: [],
      summary: `Convite de amistoso contra ${invite.opponentName} já foi resolvido (${invite.status}).`,
    };
  }

  const userClub = resolveUserClub(state);
  if (!userClub) {
    return {
      state,
      invite: { ...invite, status: 'declined' },
      accepted: false,
      skippedAlreadyResolved: false,
      revenueBrl: 0,
      reputationDelta: 0,
      supporterConfidenceDelta: 0,
      avgStaminaLoss: 0,
      injuredPlayerIds: [],
      summary: 'Clube do usuário não encontrado para resolver o amistoso internacional.',
    };
  }

  const globalSeed = deriveGlobalSeedFromSource(state);

  if (!accept) {
    const declinedInvite: InternationalFriendlyInvite = {
      ...invite,
      status: 'declined',
    };
    const summary =
      `${userClub.shortName} recusou o amistoso internacional contra ${invite.opponentName} (${invite.opponentCountry}) ` +
      `para preservar a preparação do elenco e o calendário oficial, sem penalidade esportiva ou financeira.`;
    const declineEvent = createCareerEventLogEntry({
      day: state.currentDay,
      season: state.seasonYear,
      type: 'command_executed',
      entityId: invite.id,
      origin: 'user',
      consequence: summary,
      sourceCommand: 'resolve_international_friendly',
      seed: deriveSubsystemSeed(globalSeed, 'events', `friendly-decline|${invite.id}`),
    });
    const nextState: GameState = {
      ...state,
      careerEventLog: appendCareerEventLog(state.careerEventLog, declineEvent),
    };
    return {
      state: nextState,
      invite: declinedInvite,
      accepted: false,
      skippedAlreadyResolved: false,
      revenueBrl: 0,
      reputationDelta: 0,
      supporterConfidenceDelta: 0,
      avgStaminaLoss: 0,
      injuredPlayerIds: [],
      summary,
    };
  }

  const matchSeed = deriveSubsystemSeed(
    globalSeed,
    'matches',
    `intl-friendly-play|${invite.id}|${state.seasonYear}|${invite.scheduledDay}`
  );
  const rng = createSeededRng(matchSeed);

  const starters = getAvailableStarters(userClub);
  const starterIds = new Set(starters.map((p) => p.id));
  const clubAvgOverall =
    starters.length > 0
      ? starters.reduce((sum, p) => sum + p.overall, 0) / starters.length
      : Math.max(60, userClub.reputation - 2);
  const homeAdvantage = invite.isAwayTour ? -2.2 : 2.2;
  const strengthDiff = clubAvgOverall + homeAdvantage - invite.opponentStrength;

  const userGoalMean = clamp(1.25 + strengthDiff * 0.065, 0.35, 3.2);
  const oppGoalMean = clamp(1.25 - strengthDiff * 0.055, 0.35, 3.1);

  const sampleGoals = (mean: number): number => {
    let goals = 0;
    for (let slot = 0; slot < 5; slot++) {
      if (rng.next() < clamp(mean / 5, 0.04, 0.65)) {
        goals += 1;
      }
    }
    return goals;
  };

  const userGoals = sampleGoals(userGoalMean);
  const oppGoals = sampleGoals(oppGoalMean);
  const outcome: InternationalFriendlyMatchSummary['outcome'] =
    userGoals > oppGoals ? 'vitoria' : userGoals < oppGoals ? 'derrota' : 'empate';

  const revenueBrl = invite.appearanceFeeBrl + (outcome === 'vitoria' ? invite.winBonusBrl : 0);
  const reputationDelta =
    outcome === 'vitoria'
      ? invite.prestigeGainPotential
      : outcome === 'empate' && invite.opponentStrength >= userClub.reputation
        ? 1
        : 0;
  const supporterConfidenceDelta =
    outcome === 'vitoria' ? 2 : outcome === 'empate' ? 0 : -1;

  const injuredPlayerIds: string[] = [];
  let totalStaminaLoss = 0;
  let affectedStartersCount = 0;

  const updatedPlayers = userClub.players.map((player) => {
    if (!starterIds.has(player.id)) return player;
    const isGk = player.position === 'GK';
    const rawLoss = isGk
      ? Math.max(4, Math.round(invite.estimatedStaminaDrain * 0.55))
      : clamp(invite.estimatedStaminaDrain + rng.int(-2, 2), 6, 20);
    const nextStamina = clamp(player.stamina - rawLoss, 18, 100);
    const actualLoss = Math.max(0, player.stamina - nextStamina);
    totalStaminaLoss += actualLoss;
    affectedStartersCount += 1;

    // Risco determinístico de lesão leve concentrado em atletas já desgastados (máximo 1 lesão no amistoso)
    const playerRoll = rng.int(1, 100);
    const fatiguedThreshold = nextStamina < 55 ? invite.injuryRiskPct : Math.max(1, Math.floor(invite.injuryRiskPct / 4));
    const shouldInjure =
      !isGk &&
      injuredPlayerIds.length === 0 &&
      player.injuredDays <= 0 &&
      playerRoll <= fatiguedThreshold;

    if (shouldInjure) {
      injuredPlayerIds.push(player.id);
      const injuredDays = rng.int(3, 7);
      return {
        ...player,
        stamina: nextStamina,
        injuredDays,
        injuryType: 'Sobrecarga muscular em amistoso internacional',
        injurySeverity: 'leve' as const,
        status: 'injured' as const,
      };
    }

    return {
      ...player,
      stamina: nextStamina,
    };
  });

  const avgStaminaLoss =
    affectedStartersCount > 0
      ? Number((totalStaminaLoss / affectedStartersCount).toFixed(1))
      : 0;

  const motmPool = starters.length > 0 ? starters : userClub.players;
  const motmPlayer =
    motmPool.length > 0
      ? [...motmPool].sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id))[0]
      : null;

  const matchSummary: InternationalFriendlyMatchSummary = {
    homeName: invite.isAwayTour ? invite.opponentName : userClub.name,
    awayName: invite.isAwayTour ? userClub.name : invite.opponentName,
    homeGoals: invite.isAwayTour ? oppGoals : userGoals,
    awayGoals: invite.isAwayTour ? userGoals : oppGoals,
    outcome,
    manOfTheMatch: motmPlayer?.shortName ?? userClub.shortName,
  };

  const nextBudget = userClub.budget + revenueBrl;
  const nextReputation = clamp(userClub.reputation + reputationDelta, 1, 100);
  const nextSupporterConfidence = clamp(state.supporterConfidence + supporterConfidenceDelta, 5, 99);

  const financeEntry: FinanceEntry = {
    id: deterministicHexId('fin-friendly', `${invite.id}|${invite.scheduledDay}|${revenueBrl}`),
    day: state.currentDay,
    label: `Amistoso Internacional vs ${invite.opponentName} (${invite.opponentCountry})`,
    amount: revenueBrl,
    clubId: userClub.id,
    balanceAfter: nextBudget,
    sourceRef: invite.id,
    category: 'premiacao',
  };

  const scoreLine = `${matchSummary.homeName} ${matchSummary.homeGoals} x ${matchSummary.awayGoals} ${matchSummary.awayName}`;
  const injuryNote =
    injuredPlayerIds.length > 0
      ? ` Baixa clínica: ${injuredPlayerIds.length} atleta sofreu sobrecarga leve.`
      : ' Elenco fechou o compromisso sem novas lesões.';
  const summary =
    `Amistoso internacional concluído: ${scoreLine}. Receita de ${formatBrl(revenueBrl)}, ` +
    `prestígio ${reputationDelta >= 0 ? `+${reputationDelta}` : reputationDelta} e desgaste médio de -${avgStaminaLoss} de fôlego.${injuryNote}`;

  const newsItem: NewsItem = {
    id: deterministicHexId('news-friendly', `${invite.id}|${scoreLine}`),
    day: state.currentDay,
    category: 'competicoes',
    title: `Amistoso Internacional: ${scoreLine}`,
    body: summary,
    read: false,
  };

  const eventEntry = createCareerEventLogEntry({
    day: state.currentDay,
    season: state.seasonYear,
    type: 'match_simulated',
    entityId: invite.id,
    origin: 'user',
    consequence: summary,
    sourceCommand: 'resolve_international_friendly',
    seed: matchSeed,
  });

  const acceptedInvite: InternationalFriendlyInvite = {
    ...invite,
    status: 'accepted',
  };

  let nextState: GameState = {
    ...state,
    supporterConfidence: nextSupporterConfidence,
    clubs: state.clubs.map((club) =>
      club.id === userClub.id
        ? {
            ...club,
            budget: nextBudget,
            reputation: nextReputation,
            players: updatedPlayers,
          }
        : club
    ),
    finances: [financeEntry, ...state.finances],
    news: [newsItem, ...state.news],
    careerEventLog: appendCareerEventLog(state.careerEventLog, eventEntry),
  };

  if (outcome === 'vitoria' && invite.opponentStrength >= userClub.reputation) {
    nextState = {
      ...nextState,
      worldMemory: appendWorldMemory(nextState.worldMemory, {
        id: deterministicHexId('mem-friendly', `${invite.id}|${state.seasonYear}|${state.currentDay}`),
        day: state.currentDay,
        season: state.seasonYear,
        kind: 'key_decision',
        clubId: userClub.id,
        summary: `${userClub.shortName} venceu amistoso internacional contra ${invite.opponentName} (${scoreLine}) e arrecadou ${formatBrl(revenueBrl)}.`,
        meta: {
          revenueBrl,
          reputationDelta,
        },
      }),
    };
  }

  return {
    state: nextState,
    invite: acceptedInvite,
    accepted: true,
    skippedAlreadyResolved: false,
    matchSummary,
    revenueBrl,
    reputationDelta,
    supporterConfidenceDelta,
    avgStaminaLoss,
    injuredPlayerIds,
    summary,
  };
}

// ============================================================================
// 5.6 CLASSIFICAÇÃO CONTINENTAL E CRITÉRIOS DE DESEMPATE
// ============================================================================

export type TieBreakCriterionId =
  | 'points'
  | 'wins'
  | 'goal_diff'
  | 'goals_for'
  | 'head_to_head'
  | 'deterministic_seed';

export interface HeadToHeadRecord {
  points: number;
  goalDiff: number;
  goalsFor: number;
}

export interface TieBreakRules {
  order?: readonly TieBreakCriterionId[];
  headToHeadLookup?: ReadonlyMap<string, HeadToHeadRecord> | Record<string, HeadToHeadRecord>;
  fixtures?: readonly MatchFixture[];
  deterministicSeed?: number;
}

export interface TieBreakComparisonResult {
  order: -1 | 0 | 1;
  decidedBy: TieBreakCriterionId | 'same_club';
  explanation: string;
}

export const DEFAULT_TIE_BREAK_ORDER: readonly TieBreakCriterionId[] = [
  'points',
  'wins',
  'goal_diff',
  'goals_for',
  'head_to_head',
  'deterministic_seed',
] as const;

export function buildHeadToHeadLookup(
  fixtures: readonly MatchFixture[]
): Map<string, HeadToHeadRecord> {
  const map = new Map<string, HeadToHeadRecord>();
  const add = (clubA: string, clubB: string, gf: number, ga: number) => {
    const key = `${clubA}|${clubB}`;
    const current = map.get(key) ?? { points: 0, goalDiff: 0, goalsFor: 0 };
    current.goalsFor += gf;
    current.goalDiff += gf - ga;
    if (gf > ga) current.points += 3;
    else if (gf === ga) current.points += 1;
    map.set(key, current);
  };

  for (const fixture of fixtures) {
    if (!fixture.played || fixture.homeGoals === null || fixture.awayGoals === null) continue;
    add(fixture.homeClubId, fixture.awayClubId, fixture.homeGoals, fixture.awayGoals);
    add(fixture.awayClubId, fixture.homeClubId, fixture.awayGoals, fixture.homeGoals);
  }
  return map;
}

function readHeadToHead(
  rules: TieBreakRules | undefined,
  clubAId: string,
  clubBId: string
): HeadToHeadRecord | undefined {
  const key = `${clubAId}|${clubBId}`;
  const lookup = rules?.headToHeadLookup;
  if (lookup instanceof Map) {
    return lookup.get(key);
  }
  if (lookup && typeof lookup === 'object') {
    return (lookup as Record<string, HeadToHeadRecord>)[key];
  }
  if (rules?.fixtures && rules.fixtures.length > 0) {
    return buildHeadToHeadLookup(rules.fixtures).get(key);
  }
  return undefined;
}

/**
 * Compara duas linhas de classificação segundo critérios explícitos e auditáveis:
 * pontos → vitórias → saldo de gols → gols pró → confronto direto → seed determinístico.
 * Retorna `order = -1` se `rowA` fica à frente de `rowB`, `+1` se `rowB` fica à frente.
 */
export function compareTieBreakCriteria(
  rowA: StandingRow,
  rowB: StandingRow,
  rules?: TieBreakRules
): TieBreakComparisonResult {
  if (rowA.clubId === rowB.clubId) {
    return {
      order: 0,
      decidedBy: 'same_club',
      explanation: `Mesmo clube (${rowA.shortName}).`,
    };
  }

  const order = rules?.order && rules.order.length > 0 ? rules.order : DEFAULT_TIE_BREAK_ORDER;
  const seed = normalizeGlobalSeed(rules?.deterministicSeed ?? 2026);

  for (const criterion of order) {
    if (criterion === 'points' && rowA.points !== rowB.points) {
      const aAhead = rowA.points > rowB.points;
      return {
        order: aAhead ? -1 : 1,
        decidedBy: 'points',
        explanation: `Desempate por pontos (${rowA.shortName} ${rowA.points} vs ${rowB.shortName} ${rowB.points}).`,
      };
    }

    if (criterion === 'wins' && rowA.won !== rowB.won) {
      const aAhead = rowA.won > rowB.won;
      return {
        order: aAhead ? -1 : 1,
        decidedBy: 'wins',
        explanation: `Desempate por vitórias (${rowA.shortName} ${rowA.won}V vs ${rowB.shortName} ${rowB.won}V).`,
      };
    }

    if (criterion === 'goal_diff' && rowA.goalDiff !== rowB.goalDiff) {
      const aAhead = rowA.goalDiff > rowB.goalDiff;
      return {
        order: aAhead ? -1 : 1,
        decidedBy: 'goal_diff',
        explanation: `Desempate por saldo de gols (${rowA.shortName} ${rowA.goalDiff >= 0 ? `+${rowA.goalDiff}` : rowA.goalDiff} vs ${rowB.shortName} ${rowB.goalDiff >= 0 ? `+${rowB.goalDiff}` : rowB.goalDiff}).`,
      };
    }

    if (criterion === 'goals_for' && rowA.goalsFor !== rowB.goalsFor) {
      const aAhead = rowA.goalsFor > rowB.goalsFor;
      return {
        order: aAhead ? -1 : 1,
        decidedBy: 'goals_for',
        explanation: `Desempate por gols pró (${rowA.shortName} ${rowA.goalsFor}GP vs ${rowB.shortName} ${rowB.goalsFor}GP).`,
      };
    }

    if (criterion === 'head_to_head') {
      const ab = readHeadToHead(rules, rowA.clubId, rowB.clubId);
      const ba = readHeadToHead(rules, rowB.clubId, rowA.clubId);
      if (ab && ba) {
        if (ab.points !== ba.points) {
          return {
            order: ab.points > ba.points ? -1 : 1,
            decidedBy: 'head_to_head',
            explanation: `Desempate por confronto direto em pontos (${rowA.shortName} ${ab.points} vs ${rowB.shortName} ${ba.points}).`,
          };
        }
        if (ab.goalDiff !== ba.goalDiff) {
          return {
            order: ab.goalDiff > ba.goalDiff ? -1 : 1,
            decidedBy: 'head_to_head',
            explanation: `Desempate por saldo no confronto direto (${rowA.shortName} ${ab.goalDiff} vs ${rowB.shortName} ${ba.goalDiff}).`,
          };
        }
        if (ab.goalsFor !== ba.goalsFor) {
          return {
            order: ab.goalsFor > ba.goalsFor ? -1 : 1,
            decidedBy: 'head_to_head',
            explanation: `Desempate por gols marcados no confronto direto (${rowA.shortName} ${ab.goalsFor} vs ${rowB.shortName} ${ba.goalsFor}).`,
          };
        }
      }
    }

    if (criterion === 'deterministic_seed') {
      const hashA = fnv1a32(`tiebreak|${seed}|${rowA.clubId}`);
      const hashB = fnv1a32(`tiebreak|${seed}|${rowB.clubId}`);
      if (hashA !== hashB) {
        return {
          order: hashA < hashB ? -1 : 1,
          decidedBy: 'deterministic_seed',
          explanation: `Igualdade total em todos os critérios esportivos; desempate determinístico por seed (${seed}).`,
        };
      }
    }
  }

  const lexOrder = rowA.clubId < rowB.clubId ? -1 : 1;
  return {
    order: lexOrder,
    decidedBy: 'deterministic_seed',
    explanation: `Igualdade total em critérios esportivos; desempate canônico por identificador (${rowA.clubId} vs ${rowB.clubId}).`,
  };
}

export function sortStandingsWithTieBreak(
  rows: readonly StandingRow[],
  rules?: TieBreakRules
): StandingRow[] {
  const effectiveRules: TieBreakRules | undefined =
    rules?.fixtures && !rules.headToHeadLookup
      ? { ...rules, headToHeadLookup: buildHeadToHeadLookup(rules.fixtures) }
      : rules;

  return [...rows].sort((a, b) => compareTieBreakCriteria(a, b, effectiveRules).order);
}

export type ContinentalSlotZone =
  | 'continental_a_direta'
  | 'continental_a_pre'
  | 'continental_b'
  | 'acesso'
  | 'permanencia'
  | 'rebaixamento';

export interface ContinentalQualificationEntry {
  position: number;
  clubId: string;
  clubName: string;
  shortName: string;
  points: number;
  zone: ContinentalSlotZone;
  competitionLabel: string;
  qualifiedForContinentalA: boolean;
  qualifiedForContinentalB: boolean;
  promotedZone: boolean;
  relegatedZone: boolean;
  reason: string;
}

export interface ContinentalQualificationSummary {
  tier: LeagueTier;
  hasContinentalSlots: boolean;
  continentalADirectCount: number;
  continentalAPrelimCount: number;
  continentalBCount: number;
  promotionSlotsCount: number;
  relegationSlotsCount: number;
  entries: ContinentalQualificationEntry[];
  qualifiedClubIds: {
    continentalADirect: string[];
    continentalAPrelim: string[];
    continentalB: string[];
    promoted: string[];
    relegated: string[];
  };
  rulesExplanation: string;
}

export interface ContinentalQualificationOptions {
  tieBreakRules?: TieBreakRules;
  cupChampionClubId?: string | null;
  continentalAChampionClubId?: string | null;
}

/**
 * Calcula a distribuição oficial de vagas continentais (Libertadores direta, Pré-Libertadores,
 * Sul-Americana), acesso e rebaixamento com base na classificação ordenada e na divisão (`tier`).
 */
export function computeContinentalQualificationSlots(
  standings: readonly StandingRow[],
  tier: LeagueTier,
  options?: ContinentalQualificationOptions
): ContinentalQualificationSummary {
  const normalizedTier = normalizeLeagueTier(tier);
  const ordered = sortStandingsWithTieBreak(standings, options?.tieBreakRules);
  const total = ordered.length;

  const qualifiedClubIds = {
    continentalADirect: [] as string[],
    continentalAPrelim: [] as string[],
    continentalB: [] as string[],
    promoted: [] as string[],
    relegated: [] as string[],
  };

  if (normalizedTier === 1) {
    const baseDirect = total >= 16 ? 4 : Math.min(2, total);
    const basePrelim = total >= 16 ? 2 : total >= 8 ? 1 : 0;
    const baseContB = total >= 16 ? 6 : total >= 10 ? 3 : Math.max(0, Math.min(2, total - baseDirect - basePrelim));
    const relegationCount = total >= 16 ? 4 : total >= 8 ? 2 : 0;

    // Efeito G7/G8 real: se campeão da Copa Nacional ou Continental A já está no G6, abre vaga extra na tabela
    const topBaseIds = new Set(ordered.slice(0, baseDirect + basePrelim).map((row) => row.clubId));
    let extraContinentalASlots = 0;
    if (options?.cupChampionClubId && topBaseIds.has(options.cupChampionClubId)) {
      extraContinentalASlots += 1;
    }
    if (
      options?.continentalAChampionClubId &&
      options.continentalAChampionClubId !== options?.cupChampionClubId &&
      topBaseIds.has(options.continentalAChampionClubId)
    ) {
      extraContinentalASlots += 1;
    }

    const maxSafeContinentalCutoff = Math.max(0, total - relegationCount);
    const directCount = Math.min(baseDirect, maxSafeContinentalCutoff);
    const prelimCount = Math.min(basePrelim + extraContinentalASlots, Math.max(0, maxSafeContinentalCutoff - directCount));
    const contBCount = Math.min(baseContB, Math.max(0, maxSafeContinentalCutoff - directCount - prelimCount));
    const relegationStart = total - relegationCount + 1;

    const entries: ContinentalQualificationEntry[] = ordered.map((row, index) => {
      const pos = index + 1;
      let zone: ContinentalSlotZone = 'permanencia';
      let competitionLabel = 'Permanência na Série A';
      let reason = `${pos}º lugar assegura permanência na elite nacional.`;

      if (pos <= directCount) {
        zone = 'continental_a_direta';
        competitionLabel = 'Copa Continental A (Fase de Grupos)';
        reason = `${pos}º lugar garante vaga direta na fase de grupos continental (G${directCount}).`;
        qualifiedClubIds.continentalADirect.push(row.clubId);
      } else if (pos <= directCount + prelimCount) {
        zone = 'continental_a_pre';
        competitionLabel = 'Copa Continental A (Fase Preliminar)';
        reason =
          extraContinentalASlots > 0 && pos > baseDirect + basePrelim
            ? `${pos}º lugar herda vaga preliminar continental aberta por campeão já presente no topo da tabela.`
            : `${pos}º lugar classifica para a fase preliminar da Copa Continental A.`;
        qualifiedClubIds.continentalAPrelim.push(row.clubId);
      } else if (pos <= directCount + prelimCount + contBCount) {
        zone = 'continental_b';
        competitionLabel = 'Copa Continental B (Sul-Americana)';
        reason = `${pos}º lugar garante classificação à Copa Continental B.`;
        qualifiedClubIds.continentalB.push(row.clubId);
      } else if (relegationCount > 0 && pos >= relegationStart) {
        zone = 'rebaixamento';
        competitionLabel = 'Rebaixamento para a Série B';
        reason = `${pos}º lugar termina no Z${relegationCount} e desce para a Série B.`;
        qualifiedClubIds.relegated.push(row.clubId);
      }

      return {
        position: pos,
        clubId: row.clubId,
        clubName: row.clubName,
        shortName: row.shortName,
        points: row.points,
        zone,
        competitionLabel,
        qualifiedForContinentalA: zone === 'continental_a_direta' || zone === 'continental_a_pre',
        qualifiedForContinentalB: zone === 'continental_b',
        promotedZone: false,
        relegatedZone: zone === 'rebaixamento',
        reason,
      };
    });

    const extraNote =
      extraContinentalASlots > 0
        ? ` (+${extraContinentalASlots} vaga(s) herdada(s) por campeão de copa já no topo).`
        : '.';

    return {
      tier: 1,
      hasContinentalSlots: true,
      continentalADirectCount: directCount,
      continentalAPrelimCount: prelimCount,
      continentalBCount: contBCount,
      promotionSlotsCount: 0,
      relegationSlotsCount: relegationCount,
      entries,
      qualifiedClubIds,
      rulesExplanation:
        `Série A distribui ${directCount} vagas diretas e ${prelimCount} preliminares à Copa Continental A, ` +
        `${contBCount} vagas à Copa Continental B e ${relegationCount} lugares de rebaixamento${extraNote}`,
    };
  }

  // Séries B, C e D não atribuem vagas continentais diretas via tabela de pontos corridos
  const promotionCount = total >= 8 ? 4 : Math.min(2, total);
  const relegationCount = normalizedTier === 4 ? 0 : total >= 10 ? 4 : total >= 6 ? 2 : 0;
  const relegationStart = total - relegationCount + 1;
  const nextUpDivision =
    normalizedTier === 2 ? 'Série A' : normalizedTier === 3 ? 'Série B' : 'Série C';
  const nextDownDivision = normalizedTier === 2 ? 'Série C' : 'Série D';

  const entries: ContinentalQualificationEntry[] = ordered.map((row, index) => {
    const pos = index + 1;
    let zone: ContinentalSlotZone = 'permanencia';
    let competitionLabel = `Permanência na Série ${getDivisionEconomicProfile(normalizedTier).divisionCode}`;
    let reason = `${pos}º lugar mantém o clube na divisão atual.`;

    if (pos <= promotionCount) {
      zone = 'acesso';
      competitionLabel = `Acesso à ${nextUpDivision}`;
      reason = `${pos}º lugar garante acesso (G${promotionCount}) para a ${nextUpDivision}.`;
      qualifiedClubIds.promoted.push(row.clubId);
    } else if (relegationCount > 0 && pos >= relegationStart) {
      zone = 'rebaixamento';
      competitionLabel = `Rebaixamento para a ${nextDownDivision}`;
      reason = `${pos}º lugar entra no Z${relegationCount} e cai para a ${nextDownDivision}.`;
      qualifiedClubIds.relegated.push(row.clubId);
    }

    return {
      position: pos,
      clubId: row.clubId,
      clubName: row.clubName,
      shortName: row.shortName,
      points: row.points,
      zone,
      competitionLabel,
      qualifiedForContinentalA: false,
      qualifiedForContinentalB: false,
      promotedZone: zone === 'acesso',
      relegatedZone: zone === 'rebaixamento',
      reason,
    };
  });

  const divisionName = getDivisionEconomicProfile(normalizedTier).divisionName;
  return {
    tier: normalizedTier,
    hasContinentalSlots: false,
    continentalADirectCount: 0,
    continentalAPrelimCount: 0,
    continentalBCount: 0,
    promotionSlotsCount: promotionCount,
    relegationSlotsCount: relegationCount,
    entries,
    qualifiedClubIds,
    rulesExplanation:
      relegationCount > 0
        ? `${divisionName} concede ${promotionCount} vagas de acesso à ${nextUpDivision} e ${relegationCount} vagas de rebaixamento à ${nextDownDivision} (vaga continental somente via título da Copa Nacional).`
        : `${divisionName} concede ${promotionCount} vagas de acesso à ${nextUpDivision} e não possui rebaixamento nacional.`,
  };
}
