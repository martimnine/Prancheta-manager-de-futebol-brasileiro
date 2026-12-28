import {
  CHALLENGE_SCENARIOS,
  CLUB_TEMPLATES,
  LEAGUE_TEMPLATES,
} from '../data/seed/clubs';
import { CURRENT_SAVE_VERSION, SEASON_YEAR } from './constants';
import { buildSimultaneousCompetitions } from './competitionsEngine';
import { migrateGameState } from './migration';
import {
  buildInitialNationalTeams,
  buildInternationalSchedule,
} from './nationalTeamsEngine';
import { computeWorldRankings } from './awardsAndRankingsEngine';
import { pickUniqueBrazilianName } from './nameGenerator';
import { deriveDefaultAiCoachDetails, deriveDefaultClubProfile } from '../sim';
import type {
  BoardObjective,
  CareerMode,
  Club,
  ClubExtended,
  CoachProfile,
  CustomTacticSlot,
  FormationId,
  GameState,
  MatchFixture,
  Player,
  PlayerImportance,
  PlayerPosition,
  PositionGroup,
  RegionId,
  StaffMember,
  StaffRole,
} from './types';

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  auxiliar: 'Auxiliar Técnico',
  preparador: 'Preparador Físico',
  goleiros: 'Treinador de Goleiros',
  olheiro: 'Olheiro-Chefe',
  base: 'Coordenador da Base',
};

const STAFF_SPECIALTIES: Record<StaffRole, string[]> = {
  auxiliar: ['Leitura tática e bola parada', 'Transição rápida', 'Organização defensiva'],
  preparador: ['Recuperação muscular (-fadiga)', 'Prevenção de lesões', 'Resistência de 90 min'],
  goleiros: ['Reflexos e 1x1', 'Saída do gol e reposição', 'Defesa de pênaltis'],
  olheiro: ['Avaliação Sub-23', 'Negociação e pechincha', 'Mercado sul-americano'],
  base: ['Captação Sub-20', 'Transição ao profissional', 'Lapidação técnica'],
};

const SPONSOR_NAMES = [
  'Banco do Vale',
  'Energia Sul',
  'Rodovias Brasil',
  'AgroVerde S.A.',
  'Construtora Horizonte',
  'TechSul Telecom',
];

export function generateStaffMember(
  id: string,
  role: StaffRole,
  targetRating: number,
  rng: () => number,
  usedNames: Set<string>
): StaffMember {
  const name = pickUniqueBrazilianName(rng, usedNames, id);
  const rating = clamp(targetRating + (rng() * 10 - 5), 58, 92);
  const salaryMonthly = Math.round(((rating - 40) ** 1.7) * 850 + 18_000);
  const pool = STAFF_SPECIALTIES[role];
  return {
    id,
    name,
    role,
    rating,
    salaryMonthly,
    contractMonths: clamp(12 + Math.floor(rng() * 24), 12, 36),
    specialty: pool[Math.floor(rng() * pool.length)],
  };
}


export const POSITION_LABEL_PT: Record<PlayerPosition, string> = {
  GK: 'GOL',
  CB: 'ZAG',
  LB: 'LE',
  RB: 'LD',
  DM: 'VOL',
  CM: 'MEI',
  AM: 'MAT',
  LW: 'PE',
  RW: 'PD',
  ST: 'ATA',
};

export function getPlayer16Attributes(player: Player): Array<{ key: string; label: string; value: number }> {
  const a = player.attributes;
  if (player.position === 'GK') {
    return [
      { key: 'gk', label: 'Reflexos', value: a.gk },
      { key: 'positioning', label: 'Posicionamento', value: a.dec },
      { key: 'firstTouch', label: 'Saída de bola', value: a.firstTouch ?? Math.round((a.pas + a.gk) / 2) },
      { key: 'pas', label: 'Passe curto', value: a.pas },
      { key: 'crossing', label: 'Reposição longa', value: a.crossing ?? a.pas },
      { key: 'heading', label: 'Jogo aéreo', value: a.heading ?? Math.round((a.gk + a.phy) / 2) },
      { key: 'phy', label: 'Força física', value: a.phy },
      { key: 'pac', label: 'Agilidade', value: a.pac },
      { key: 'staminaAttr', label: 'Fôlego', value: a.staminaAttr ?? Math.max(60, a.phy) },
      { key: 'vis', label: 'Leitura de jogo', value: a.vis },
      { key: 'def', label: 'Um contra um', value: Math.max(a.gk - 4, a.def) },
      { key: 'marking', label: 'Cobertura', value: a.marking ?? Math.round((a.gk + a.dec) / 2) },
      { key: 'movement', label: 'Saída da meta', value: a.movement ?? a.pac },
      { key: 'dri', label: 'Controle sob pressão', value: a.dri },
      { key: 'longShot', label: 'Tiros de meta', value: a.longShot ?? a.phy },
      { key: 'ldr', label: 'Liderança', value: a.ldr },
    ];
  }
  return [
    { key: 'pas', label: 'Passe', value: a.pas },
    { key: 'crossing', label: 'Cruzamento', value: a.crossing ?? Math.round((a.pas + a.dri) / 2) },
    { key: 'sho', label: 'Finalização', value: a.sho },
    { key: 'longShot', label: 'Chute de longe', value: a.longShot ?? Math.round((a.sho + a.phy) / 2) },
    { key: 'dri', label: 'Drible', value: a.dri },
    { key: 'firstTouch', label: 'Domínio', value: a.firstTouch ?? Math.round((a.dri + a.pas) / 2) },
    { key: 'movement', label: 'Movimentação', value: a.movement ?? Math.round((a.pac + a.dec) / 2) },
    { key: 'phy', label: 'Força', value: a.phy },
    { key: 'pac', label: 'Velocidade', value: a.pac },
    { key: 'staminaAttr', label: 'Fôlego', value: a.staminaAttr ?? Math.round((a.phy + a.pac) / 2) },
    { key: 'heading', label: 'Cabeceio', value: a.heading ?? Math.round((a.phy + a.def) / 2) },
    { key: 'def', label: 'Desarme', value: a.def },
    { key: 'marking', label: 'Marcação', value: a.marking ?? Math.round((a.def + a.dec) / 2) },
    { key: 'dec', label: 'Posicionamento', value: a.dec },
    { key: 'ldr', label: 'Liderança', value: a.ldr },
    { key: 'vis', label: 'Criatividade', value: a.vis },
  ];
}

export function getPlayerImportance(player: Player, club: Club): PlayerImportance {
  if (player.importance) return player.importance;
  if (club.captainId === player.id || player.overall >= club.reputation - 2) return 'Pilar';
  if (club.startingIds.includes(player.id)) return 'Titular';
  if (player.age <= 20) return 'Promessa';
  if (player.transferListed) return 'Fora dos planos';
  return 'Rodízio';
}

const NATIONALITIES = [
  'Brasil', 'Brasil', 'Brasil', 'Brasil', 'Brasil',
  'Argentina', 'Uruguai', 'Colômbia', 'Paraguai',
];

export const FORMATION_SLOTS: Record<FormationId, PlayerPosition[]> = {
  '4-3-3': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'CM', 'CM', 'LW', 'ST', 'RW'],
  '4-4-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'LW', 'CM', 'CM', 'RW', 'ST', 'ST'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RB', 'ST', 'ST'],
  '4-2-3-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'DM', 'LW', 'AM', 'RW', 'ST'],
  '5-4-1': ['GK', 'LB', 'CB', 'CB', 'CB', 'RB', 'LW', 'CM', 'CM', 'RW', 'ST'],
  '4-1-4-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'LW', 'CM', 'CM', 'RW', 'ST'],
  '3-4-3': ['GK', 'CB', 'CB', 'CB', 'LB', 'CM', 'CM', 'RB', 'LW', 'ST', 'RW'],
  '3-2-4-1': ['GK', 'CB', 'CB', 'CB', 'DM', 'DM', 'LW', 'CM', 'AM', 'RW', 'ST'],
  '4-2-2-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'DM', 'AM', 'AM', 'ST', 'ST'],
  '4-3-2-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'DM', 'CM', 'CM', 'AM', 'AM', 'ST'],
};

const SECONDARY_MAP: Record<PlayerPosition, PlayerPosition[]> = {
  GK: [],
  CB: ['DM'],
  LB: ['LW', 'CB'],
  RB: ['RW', 'CB'],
  DM: ['CM', 'CB'],
  CM: ['DM', 'AM'],
  AM: ['CM', 'RW', 'LW'],
  LW: ['RW', 'AM', 'ST'],
  RW: ['LW', 'AM', 'ST'],
  ST: ['LW', 'RW'],
};

export function getPositionGroup(pos: PlayerPosition): PositionGroup {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 'MID';
  return 'FWD';
}

export function getPositionFitScore(player: Player, slotPos: PlayerPosition): number {
  if (player.position === slotPos) return 1.0;
  if (player.secondaryPositions.includes(slotPos)) return 0.94;
  if (player.position === 'GK' || slotPos === 'GK') return 0.5;
  if (getPositionGroup(player.position) === getPositionGroup(slotPos)) return 0.88;
  return 0.78;
}

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function makeShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return fullName;
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}

export function buildGeneratedPlayer(
  id: string,
  position: PlayerPosition,
  baseTarget: number,
  rng: () => number,
  usedNames: Set<string>,
  options?: { isYouth?: boolean; squadRole?: Player['squadRole'] }
): Player {
  const fullName = pickUniqueBrazilianName(rng, usedNames, id);

  const isYouth = Boolean(options?.isYouth);
  const variance = Math.floor(rng() * 11) - 5;
  const minOverall = baseTarget < 55 ? (isYouth ? 48 : 52) : (isYouth ? 54 : 60);
  const overall = clamp(baseTarget + variance, minOverall, 90);
  const age = isYouth
    ? clamp(16 + Math.floor(rng() * 4), 16, 19)
    : clamp(19 + Math.floor(rng() * 15), 19, 34);
  const potential = clamp(
    overall + (age <= 21 ? Math.floor(rng() * 12) + 5 : age <= 24 ? Math.floor(rng() * 6) + 2 : 1),
    overall,
    94
  );

  const group = getPositionGroup(position);
  const pac = clamp(
    overall + (position === 'LW' || position === 'RW' || position === 'LB' || position === 'RB' ? 5 : group === 'FWD' ? 3 : -2) + (rng() * 8 - 4),
    42,
    96
  );
  const sho = clamp(
    overall + (position === 'ST' ? 7 : group === 'FWD' ? 4 : group === 'MID' ? 0 : -15) + (rng() * 8 - 4),
    32,
    96
  );
  const pas = clamp(
    overall + (group === 'MID' ? 6 : position === 'LB' || position === 'RB' ? 2 : -3) + (rng() * 8 - 4),
    38,
    96
  );
  const dri = clamp(
    overall + (position === 'LW' || position === 'RW' || position === 'AM' ? 6 : group === 'FWD' ? 3 : -6) + (rng() * 8 - 4),
    38,
    96
  );
  const def = clamp(
    overall + (position === 'CB' || position === 'DM' ? 8 : group === 'DEF' ? 5 : -18) + (rng() * 8 - 4),
    28,
    96
  );
  const phy = clamp(
    overall + (position === 'CB' || position === 'ST' ? 5 : group === 'DEF' ? 3 : -2) + (rng() * 8 - 4),
    44,
    96
  );
  const vis = clamp(overall + (position === 'AM' || position === 'CM' ? 6 : -3) + (rng() * 8 - 4), 40, 95);
  const dec = clamp(overall + (age >= 26 ? 4 : -2) + (rng() * 8 - 4), 42, 95);
  const ldr = clamp(overall + (age >= 27 ? 6 : -8) + (rng() * 10 - 5), 35, 95);
  const gk = position === 'GK' ? clamp(overall + (rng() * 6 - 2), 55, 95) : clamp(18 + rng() * 12, 12, 35);

  const crossing = clamp(
    overall + (position === 'LB' || position === 'RB' || position === 'LW' || position === 'RW' ? 6 : group === 'MID' ? 2 : -10) + (rng() * 8 - 4),
    35,
    96
  );
  const longShot = clamp(
    overall + (position === 'CM' || position === 'AM' || position === 'ST' ? 4 : -8) + (rng() * 8 - 4),
    32,
    95
  );
  const firstTouch = clamp((pas + dri) / 2 + (rng() * 6 - 3), 40, 96);
  const movement = clamp((pac + dec) / 2 + (group === 'FWD' ? 4 : 0) + (rng() * 6 - 3), 40, 96);
  const staminaAttr = clamp((phy + pac) / 2 + (rng() * 8 - 4), 45, 97);
  const heading = clamp(
    overall + (position === 'CB' || position === 'ST' ? 7 : -6) + (rng() * 8 - 4),
    34,
    96
  );
  const marking = clamp(
    overall + (position === 'CB' || position === 'DM' || position === 'LB' || position === 'RB' ? 6 : -16) + (rng() * 8 - 4),
    28,
    96
  );

  const marketValue = Math.round(((overall - 48) ** 2.32) * 1900 * (age <= 23 ? 1.28 : 0.92));
  const weeklyWage = Math.round(marketValue * 0.0052 + (isYouth ? 1800 : 4800));
  const secPool = SECONDARY_MAP[position];
  const secondaryPositions = secPool.length > 0 && rng() > 0.3 ? [secPool[0]] : [];
  const preferredFoot: Player['preferredFoot'] =
    position === 'LB' || position === 'LW'
      ? rng() > 0.3 ? 'left' : 'right'
      : rng() > 0.88
        ? 'both'
        : rng() > 0.72
          ? 'left'
          : 'right';

  return {
    id,
    name: fullName,
    shortName: makeShortName(fullName),
    age,
    nationality: NATIONALITIES[Math.floor(rng() * NATIONALITIES.length)],
    position,
    secondaryPositions,
    preferredFoot,
    overall,
    potential,
    stamina: clamp(86 + rng() * 14, 76, 100),
    morale: clamp(72 + rng() * 18, 60, 95),
    form: clamp(68 + rng() * 18, 55, 90),
    goals: 0,
    assists: 0,
    appearances: 0,
    averageRating: 6.7,
    yellowCards: 0,
    redCards: 0,
    injuredDays: 0,
    suspensionMatches: 0,
    contractYears: isYouth ? 3 : clamp(1 + Math.floor(rng() * 4), 1, 5),
    weeklyWage,
    marketValue,
    squadRole: options?.squadRole ?? (isYouth ? 'Jovem' : 'Rodízio'),
    status: 'active',
    transferListed: false,
    isYouthProspect: isYouth,
    attributes: {
      pac,
      sho,
      pas,
      dri,
      def,
      phy,
      vis,
      dec,
      ldr,
      gk,
      crossing,
      longShot,
      firstTouch,
      movement,
      staminaAttr,
      heading,
      marking,
    },
  };
}

export function pickBestLineup(
  players: Player[],
  formation: FormationId,
  customSlots?: CustomTacticSlot[] | null
): string[] {
  const slots =
    Array.isArray(customSlots) && customSlots.length === 11
      ? customSlots.map((s) => s.role)
      : FORMATION_SLOTS[formation];
  const available = players.filter((p) => p.injuredDays === 0 && p.suspensionMatches === 0);
  const pool = available.length >= 11 ? [...available] : [...players];
  const chosen = new Set<string>();
  const lineup: string[] = [];

  for (const neededPos of slots) {
    let best: Player | null = null;
    let bestScore = -1;
    for (const p of pool) {
      if (chosen.has(p.id)) continue;
      const fit = getPositionFitScore(p, neededPos);
      const availPenalty = p.injuredDays > 0 || p.suspensionMatches > 0 ? 0.5 : 1;
      const score = (p.overall * 0.8 + p.stamina * 0.2) * fit * availPenalty;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) {
      chosen.add(best.id);
      lineup.push(best.id);
    }
  }
  return lineup;
}

export function generateRoundRobinFixtures(
  clubIds: string[],
  competitionId?: string
): MatchFixture[] {
  const teams = [...clubIds];
  const n = teams.length;
  const half = n / 2;
  const roundsFirstHalf: Array<Array<[string, string]>> = [];

  const rotating = teams.slice(1);
  for (let r = 0; r < n - 1; r++) {
    const pairings: Array<[string, string]> = [];
    const roundTeams = [teams[0], ...rotating];
    for (let i = 0; i < half; i++) {
      const t1 = roundTeams[i];
      const t2 = roundTeams[n - 1 - i];
      pairings.push(r % 2 === 0 ? [t1, t2] : [t2, t1]);
    }
    roundsFirstHalf.push(pairings);
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  const fixtures: MatchFixture[] = [];
  let matchCounter = 1;

  roundsFirstHalf.forEach((pairings, rIdx) => {
    const round = rIdx + 1;
    const day = 3 + rIdx * 4;
    pairings.forEach(([home, away]) => {
      fixtures.push({
        id: `fix-${competitionId ?? 'league'}-${matchCounter++}`,
        competitionId,
        round,
        day,
        homeClubId: home,
        awayClubId: away,
        played: false,
        homeGoals: null,
        awayGoals: null,
        events: [],
        stats: null,
      });
    });
  });

  roundsFirstHalf.forEach((pairings, rIdx) => {
    const round = n - 1 + rIdx + 1;
    const day = 3 + (n - 1 + rIdx) * 4;
    pairings.forEach(([home, away]) => {
      fixtures.push({
        id: `fix-${competitionId ?? 'league'}-${matchCounter++}`,
        competitionId,
        round,
        day,
        homeClubId: away,
        awayClubId: home,
        played: false,
        homeGoals: null,
        awayGoals: null,
        events: [],
        stats: null,
      });
    });
  });

  return fixtures;
}

export function formatCareerDate(day: number, seasonYear: number = SEASON_YEAR): string {
  const start = new Date(Date.UTC(seasonYear, 0, 10));
  start.setUTCDate(start.getUTCDate() + (day - 1));
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${String(start.getUTCDate()).padStart(2, '0')} ${months[start.getUTCMonth()]} ${start.getUTCFullYear()}`;
}

export function createNewGameState(params: {
  userClubId: string;
  coach: CoachProfile;
  leagueId?: string;
  challengeId?: string;
  seed?: number;
  careerMode?: CareerMode;
  regionId?: RegionId;
  userNationalTeamId?: string | null;
  includeLowerDivisions?: boolean;
}): GameState {
  const seed = params.seed ?? Date.now();
  const rng = createRng(seed);
  const usedNames = new Set<string>();

  const challenge = params.challengeId
    ? CHALLENGE_SCENARIOS.find((c) => c.id === params.challengeId)
    : undefined;

  const targetClubTpl =
    CLUB_TEMPLATES.find((c) => c.id === (challenge?.clubId ?? params.userClubId)) ??
    CLUB_TEMPLATES[0];
  const leagueId = challenge?.leagueId ?? params.leagueId ?? targetClubTpl.leagueId;
  const leagueTpl =
    LEAGUE_TEMPLATES.find((l) => l.id === leagueId) ?? LEAGUE_TEMPLATES[0];

  // Include Série C & Série D whenever user starts in Série C/D or explicitly requests full pyramid.
  // Default Série A/B programmatic calls keep the classic 32-club (20 A + 12 B) footprint for test compatibility.
  const includeLowerDivisions = Boolean(params.includeLowerDivisions) || leagueTpl.tier >= 3;
  const activeLeagueTemplates = includeLowerDivisions
    ? LEAGUE_TEMPLATES
    : LEAGUE_TEMPLATES.filter((l) => l.tier <= 2);
  const activeLeagueIds = new Set(activeLeagueTemplates.map((l) => l.id));
  const leagueClubTemplates = CLUB_TEMPLATES.filter((c) => activeLeagueIds.has(c.leagueId));

  // Balanced 23-player senior squad across all 10 tactical roles (3 GKs) + 5 youth prospects
  const squadPositions: PlayerPosition[] = [
    'GK', 'GK', 'GK',
    'LB', 'CB', 'CB', 'CB', 'CB', 'RB', 'LB',
    'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'AM',
    'LW', 'LW', 'RW', 'RW', 'ST', 'ST',
  ];

  const youthPositions: PlayerPosition[] = ['GK', 'CB', 'CM', 'LW', 'ST'];

  const clubs: Club[] = leagueClubTemplates.map((tpl) => {
    const baseOverall = tpl.reputation - 8;
    const players = squadPositions.map((pos, idx) =>
      buildGeneratedPlayer(
        `${tpl.id}-p${idx + 1}`,
        pos,
        idx < 11 ? baseOverall + 2 : baseOverall - 4,
        rng,
        usedNames,
        { squadRole: idx < 11 ? 'Titular' : 'Reserva' }
      )
    );
    const youthAcademy = youthPositions.map((pos, idx) =>
      buildGeneratedPlayer(
        `${tpl.id}-y${idx + 1}`,
        pos,
        baseOverall - 12,
        rng,
        usedNames,
        { isYouth: true, squadRole: 'Jovem' }
      )
    );

    const totalWages = players.reduce((sum, p) => sum + p.weeklyWage, 0);
    const startingIds = pickBestLineup(players, tpl.formation);
    const starters = startingIds
      .map((id) => players.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));

    const captain = [...starters].sort((a, b) => b.attributes.ldr - a.attributes.ldr)[0] ?? players[0];
    const penaltyTaker =
      [...starters].sort((a, b) => b.attributes.sho - a.attributes.sho)[0] ?? players[players.length - 1];
    const freeKickTaker =
      [...starters].sort((a, b) => b.attributes.pas + b.attributes.sho - (a.attributes.pas + a.attributes.sho))[0] ??
      penaltyTaker;
    const cornerTaker =
      [...starters].sort((a, b) => (b.attributes.crossing ?? b.attributes.pas) - (a.attributes.crossing ?? a.attributes.pas))[0] ??
      freeKickTaker;

    const isUser = tpl.id === targetClubTpl.id;
    const budget =
      isUser && challenge?.budgetOverride !== undefined ? challenge.budgetOverride : tpl.budget;

    const staffRoles: StaffRole[] = ['auxiliar', 'preparador', 'goleiros', 'olheiro', 'base'];
    const staff = staffRoles.map((role, rIdx) =>
      generateStaffMember(`${tpl.id}-st-${rIdx + 1}`, role, tpl.reputation - 4, rng, usedNames)
    );
    const sponsorName = SPONSOR_NAMES[Math.floor(rng() * SPONSOR_NAMES.length)];
    const clubLeagueTier =
      LEAGUE_TEMPLATES.find((l) => l.id === tpl.leagueId)?.tier ?? 1;
    const sponsorMonthly =
      clubLeagueTier === 4
        ? 160_000
        : clubLeagueTier === 3
          ? 340_000
          : tpl.tier === 'grande'
            ? 2_400_000
            : tpl.tier === 'medio'
              ? 1_250_000
              : 720_000;
    const defaultTicketPrice =
      clubLeagueTier === 4 ? 25 : clubLeagueTier === 3 ? 35 : 55;

    return {
      id: tpl.id,
      name: tpl.name,
      shortName: tpl.shortName,
      city: tpl.city,
      state: tpl.state,
      country: tpl.country,
      leagueId: tpl.leagueId,
      stadium: tpl.stadium,
      stadiumCapacity: tpl.stadiumCapacity,
      colors: tpl.colors,
      badgePattern: tpl.badgePattern ?? 'vertical',
      badgeShape: tpl.badgeShape ?? 'cut_corner',
      tier: tpl.tier ?? 'medio',
      cohesion: 78,
      budget,
      weeklyWageBudget: Math.round(totalWages * 1.18),
      reputation: tpl.reputation,
      fanBase: tpl.fanBase,
      formation: tpl.formation,
      mentality: isUser
        ? params.coach.philosophy === 'ofensivo'
          ? 'ofensiva'
          : params.coach.philosophy === 'contra-ataque'
            ? 'defensiva'
            : 'equilibrada'
        : 'equilibrada',
      pressing: isUser && params.coach.philosophy === 'ofensivo' ? 'alto' : 'medio',
      tacticalStyle: isUser
        ? params.coach.philosophy === 'ofensivo'
          ? 'posse'
          : params.coach.philosophy === 'contra-ataque'
            ? 'contra-ataque'
            : 'equilibrado'
        : 'equilibrado',
      defensiveLine: 'media',
      tempo: 'medio',
      width: 'normal',
      ticketPrice: defaultTicketPrice,
      coachProfile: isUser
        ? params.coach.philosophy === 'ofensivo'
          ? 'ofensivo'
          : params.coach.philosophy === 'contra-ataque'
            ? 'reativo'
            : 'equilibrado'
        : tpl.tier === 'grande'
          ? 'ofensivo'
          : tpl.tier === 'pequeno'
            ? 'formador'
            : 'equilibrado',
      captainId: captain?.id ?? null,
      penaltyTakerId: penaltyTaker?.id ?? null,
      freeKickTakerId: freeKickTaker?.id ?? null,
      cornerTakerId: cornerTaker?.id ?? null,
      startingIds,
      players,
      youthAcademy,
      staff,
      facilities: {
        stadiumLevel: clubLeagueTier >= 4 ? 1 : clubLeagueTier === 3 ? 1 : tpl.tier === 'grande' ? 3 : 2,
        ctLevel: clubLeagueTier >= 4 ? 1 : clubLeagueTier === 3 ? 1 : tpl.tier === 'grande' ? 3 : 2,
        medicalLevel: clubLeagueTier >= 4 ? 1 : clubLeagueTier === 3 ? 1 : tpl.tier === 'grande' ? 3 : 2,
        youthLevel: clubLeagueTier >= 3 ? 2 : tpl.tier === 'pequeno' ? 3 : 2,
      },
      sponsor: {
        name: sponsorName,
        monthlyIncome: sponsorMonthly,
        remainingMonths: 11,
      },
      socioCount: Math.round(tpl.fanBase * 450 + tpl.reputation * 120),
    } as Club & ClubExtended;

    const draftClub = {
      id: tpl.id,
      name: tpl.name,
      shortName: tpl.shortName,
      city: tpl.city,
      state: tpl.state,
      country: tpl.country,
      leagueId: tpl.leagueId,
      stadium: tpl.stadium,
      stadiumCapacity: tpl.stadiumCapacity,
      colors: tpl.colors,
      badgePattern: tpl.badgePattern ?? 'vertical',
      badgeShape: tpl.badgeShape ?? 'cut_corner',
      tier: tpl.tier ?? 'medio',
      cohesion: 78,
      budget,
      weeklyWageBudget: Math.round(totalWages * 1.18),
      reputation: tpl.reputation,
      fanBase: tpl.fanBase,
      formation: tpl.formation,
      mentality: isUser
        ? params.coach.philosophy === 'ofensivo'
          ? 'ofensiva'
          : params.coach.philosophy === 'contra-ataque'
            ? 'defensiva'
            : 'equilibrada'
        : 'equilibrada',
      pressing: isUser && params.coach.philosophy === 'ofensivo' ? 'alto' : 'medio',
      tacticalStyle: isUser
        ? params.coach.philosophy === 'ofensivo'
          ? 'posse'
          : params.coach.philosophy === 'contra-ataque'
            ? 'contra-ataque'
            : 'equilibrado'
        : 'equilibrado',
      defensiveLine: 'media',
      tempo: 'medio',
      width: 'normal',
      ticketPrice: defaultTicketPrice,
      coachProfile: isUser
        ? params.coach.philosophy === 'ofensivo'
          ? 'ofensivo'
          : params.coach.philosophy === 'contra-ataque'
            ? 'reativo'
            : 'equilibrado'
        : tpl.tier === 'grande'
          ? 'ofensivo'
          : tpl.tier === 'pequeno'
            ? 'formador'
            : 'equilibrado',
      captainId: captain?.id ?? null,
      penaltyTakerId: penaltyTaker?.id ?? null,
      freeKickTakerId: freeKickTaker?.id ?? null,
      cornerTakerId: cornerTaker?.id ?? null,
      startingIds,
      players,
      youthAcademy,
      staff,
      facilities: {
        stadiumLevel: clubLeagueTier >= 4 ? 1 : clubLeagueTier === 3 ? 1 : tpl.tier === 'grande' ? 3 : 2,
        ctLevel: clubLeagueTier >= 4 ? 1 : clubLeagueTier === 3 ? 1 : tpl.tier === 'grande' ? 3 : 2,
        medicalLevel: clubLeagueTier >= 4 ? 1 : clubLeagueTier === 3 ? 1 : tpl.tier === 'grande' ? 3 : 2,
        youthLevel: clubLeagueTier >= 3 ? 2 : tpl.tier === 'pequeno' ? 3 : 2,
      },
      sponsor: {
        name: sponsorName,
        monthlyIncome: sponsorMonthly,
        remainingMonths: 11,
      },
      socioCount: Math.round(tpl.fanBase * 450 + tpl.reputation * 120),
    } as Club & ClubExtended;

    draftClub.clubProfile = deriveDefaultClubProfile(draftClub as unknown as Parameters<typeof deriveDefaultClubProfile>[0]);
    draftClub.aiCoachDetails = deriveDefaultAiCoachDetails(draftClub as unknown as Parameters<typeof deriveDefaultAiCoachDetails>[0]);
    return draftClub;
  });

  const freeAgentRoles: PlayerPosition[] = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
  const freeAgents: Player[] = Array.from({ length: 24 }).map((_, idx) => {
    const pos = freeAgentRoles[idx % freeAgentRoles.length];
    return buildGeneratedPlayer(`fa-${idx + 1}`, pos, 72, rng, usedNames, { squadRole: 'Reserva' });
  });

  const staffRolesPool: StaffRole[] = ['auxiliar', 'preparador', 'goleiros', 'olheiro', 'base'];
  const staffMarket: StaffMember[] = Array.from({ length: 12 }).map((_, idx) =>
    generateStaffMember(
      `stm-${idx + 1}`,
      staffRolesPool[idx % staffRolesPool.length],
      70 + (idx % 3) * 6,
      rng,
      usedNames
    )
  );

  const userClub = clubs.find((c) => c.id === targetClubTpl.id) ?? clubs[0];
  const defaultRank =
    leagueTpl.clubCount === 20
      ? userClub.reputation >= 82
        ? 4
        : userClub.reputation >= 76
          ? 8
          : 14
      : leagueTpl.tier === 4
        ? userClub.reputation >= 59
          ? 4
          : 6
        : leagueTpl.tier === 3
          ? userClub.reputation >= 64
            ? 4
            : 6
          : userClub.reputation >= 70
            ? 4
            : 6;
  const targetRank = challenge?.targetRankMax ?? defaultRank;

  const objectives: BoardObjective[] = [
    {
      id: 'obj-rank',
      title: challenge?.goalText ?? `Terminar entre os ${targetRank} primeiros da ${leagueTpl.shortName}`,
      targetRankMax: targetRank,
      status: 'em_andamento',
    },
    {
      id: 'obj-finance',
      title: 'Manter saldo financeiro positivo no caixa do clube',
      keepPositiveBalance: true,
      status: 'cumprido',
    },
    ...(challenge?.id === 'chg-youth'
      ? [
          {
            id: 'obj-youth',
            title: 'Promover ao menos 2 jovens das categorias de base',
            promoteYouthCount: 2,
            status: 'em_andamento' as const,
          },
        ]
      : []),
  ];

  const { competitions, fixtures } = buildSimultaneousCompetitions({
    clubs,
    seasonYear: SEASON_YEAR,
    leagueDefinitions: activeLeagueTemplates.map((lt) => ({
      id: lt.id,
      name: lt.name,
      shortName: lt.shortName,
      tier: lt.tier,
      clubIds: clubs.filter((c) => c.leagueId === lt.id).map((c) => c.id),
    })),
    includeStateCups: true,
    includeNationalCup: true,
    guaranteedCupClubId: userClub.id,
    seed,
  });
  const nowIso = new Date().toISOString();

  const careerMode: CareerMode = params.challengeId
    ? 'challenge'
    : params.careerMode ?? 'club';
  const regionId: RegionId = params.regionId ?? 'brasil';
  const nationalTeams = buildInitialNationalTeams({
    clubs,
    freeAgents,
    profile: 'fictional',
    userNationalTeamId: params.userNationalTeamId ?? null,
    coachName: params.coach.name,
  });
  const effectiveUserNationalTeamId =
    careerMode === 'national' || careerMode === 'dual'
      ? params.userNationalTeamId ?? nationalTeams[0]?.id ?? null
      : null;
  const internationalFixtures = buildInternationalSchedule(nationalTeams, SEASON_YEAR);

  const initialState: GameState = {
    version: CURRENT_SAVE_VERSION,
    slotKey: 'auto',
    saveId: params.seed !== undefined ? `save-${params.seed}` : `save-${Date.now()}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    dataProfile: 'fictional',
    dataPackId: 'prancheta-fictional-2026',
    dataPackName: 'Universo Fictício Prancheta 2026',
    careerMode,
    regionId,
    userNationalTeamId: effectiveUserNationalTeamId,
    nationalTeams,
    internationalFixtures,
    awardsHistory: [],
    country: leagueTpl.country,
    leagueId: leagueTpl.id,
    leagueName: leagueTpl.name,
    seasonYear: SEASON_YEAR,
    currentDay: 1,
    currentRound: 1,
    totalRounds: (leagueTpl.clubCount - 1) * 2,
    userClubId: userClub.id,
    coach: params.coach,
    boardConfidence: 76,
    supporterConfidence: 74,
    trainingFocus: 'tatico',
    promotedYouthCount: 0,
    challengeId: challenge?.id,
    clubs,
    fixtures,
    competitions,
    freeAgents,
    staffMarket,
    loans: [],
    objectives,
    finances: [
      {
        id: 'fin-init',
        day: 1,
        label: `Cota inicial de patrocínio (${leagueTpl.shortName} 2026)`,
        amount: Math.round(userClub.budget * 0.12),
        category: 'patrocinio',
      },
    ],
    news: [
      {
        id: 'news-welcome',
        day: 1,
        category: 'clube',
        title: `${params.coach.name} assume o comando do ${userClub.name}`,
        body: `A diretoria apresentou oficialmente o técnico ${params.coach.name} para a temporada ${SEASON_YEAR} da ${leagueTpl.name}. A expectativa principal é terminar entre os ${targetRank} primeiros.`,
        read: false,
      },
      {
        id: 'news-academy',
        day: 1,
        category: 'diretoria',
        title: 'Relatório inicial das categorias de base disponível',
        body: `Cinco jovens promessas do Sub-20 estão disponíveis para avaliação e promoção no painel do clube.`,
        read: false,
      },
    ],
    pendingPress: {
      id: 'press-intro',
      day: 1,
      question: `Como técnico recém-chegado ao ${userClub.name}, qual será sua prioridade imediata para a temporada?`,
      options: [
        {
          id: 'opt-title',
          label: 'Vamos brigar no topo da tabela desde a primeira rodada.',
          moraleDelta: 3,
          boardDelta: 2,
          supporterDelta: 5,
          headline: `${params.coach.name} promete equipe competitiva e empolga torcida do ${userClub.shortName}`,
        },
        {
          id: 'opt-work',
          label: 'Foco no equilíbrio tático, disciplina e respeito ao orçamento.',
          moraleDelta: 2,
          boardDelta: 4,
          supporterDelta: 1,
          headline: `Diretoria elogia discurso realista de ${params.coach.name} na chegada ao ${userClub.shortName}`,
        },
        {
          id: 'opt-youth',
          label: 'Dar espaço aos jovens da base e evoluir o elenco passo a passo.',
          moraleDelta: 4,
          boardDelta: 1,
          supporterDelta: 2,
          headline: `${params.coach.name} destaca projeto de formação no ${userClub.name}`,
        },
      ],
    },
    pendingScene: {
      id: 'scene-presentation',
      day: 1,
      trigger: 'presentation',
      speakerName: 'Dir. Roberto Macedo',
      speakerRole: `Presidente do ${userClub.name}`,
      portraitSeed: 42,
      title: 'Apresentação no Centro de Treinamento',
      dialogue: `Bem-vindo ao vestiário, ${params.coach.name}. A meta da diretoria é terminar entre os ${targetRank} primeiros da ${leagueTpl.shortName} mantendo as contas em dia. Qual recado você quer passar para o grupo hoje?`,
      choices: [
        {
          id: 'sc-demand',
          label: 'Cobrar intensidade desde o primeiro treino e mirar o G4.',
          effectHint: 'Moral +2 · Torcida +4 · Diretoria +2',
          moraleDelta: 2,
          boardDelta: 2,
          supporterDelta: 4,
          cohesionDelta: 2,
          headline: `${params.coach.name} inicia trabalho com cobrança forte no ${userClub.shortName}.`,
        },
        {
          id: 'sc-cohesion',
          label: 'Priorizar entrosamento, posse organizada e estabilidade financeira.',
          effectHint: 'Entrosamento +4 · Diretoria +4 · Moral +2',
          moraleDelta: 2,
          boardDelta: 4,
          supporterDelta: 1,
          cohesionDelta: 4,
          headline: `${params.coach.name} destaca planejamento tático e equilíbrio no ${userClub.name}.`,
        },
        {
          id: 'sc-youth',
          label: 'Abrir espaço para a base Sub-20 treinar com os profissionais.',
          effectHint: 'Moral +4 · Entrosamento +2 · Torcida +2',
          moraleDelta: 4,
          boardDelta: 1,
          supporterDelta: 2,
          cohesionDelta: 2,
          headline: `Base ganha voz na primeira conversa de ${params.coach.name}.`,
        },
      ],
    },
    conversations: [],
    trophies: [],
    lastMatchId: null,
    seasonFinished: false,
  };

  const migrated = migrateGameState(initialState);
  migrated.worldRankings = computeWorldRankings(migrated);
  return migrated;
}
