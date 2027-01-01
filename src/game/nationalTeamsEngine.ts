import type {
  Club,
  ClubExtended,
  DataProfileId,
  GameState,
  InternationalFixture,
  NationalTeam,
  NationalTeamInvite,
  NewsItem,
  Player,
  PlayerPosition,
  TrophyRecord,
  WorldHistoricalRecord,
} from './types';
import type { NationalTeamSeed } from '../data/packs/types';
import { NATIONAL_TEAM_SEEDS } from '../data/packs/privateRealCatalog';
import { appendWorldMemory } from './historyEngine';

/**
 * Fictional national teams used strictly when `dataProfile === 'fictional'`
 * so ZERO real-world country/federation names leak into fictional saves if desired,
 * while still enabling full National Team & Dual Career gameplay.
 */
export const FICTIONAL_NATIONAL_TEAM_SEEDS: NationalTeamSeed[] = [
  {
    id: 'nt-fic-aurora',
    name: 'Seleção da República de Aurora',
    shortName: 'AUR',
    country: 'Brasil',
    confederation: 'CONMEBOL',
    rankingPoints: 1824,
    colors: { primary: '#FFC53D', secondary: '#157A3A', accent: '#FFFFFF' },
    coachName: 'Carlos Queiroz Silva',
    reputation: 92,
    tacticalStyle: 'posse',
    formation: '4-3-3',
  },
  {
    id: 'nt-fic-prata',
    name: 'Seleção do Rio da Prata',
    shortName: 'PRT',
    country: 'Argentina',
    confederation: 'CONMEBOL',
    rankingPoints: 1862,
    colors: { primary: '#6CC4F5', secondary: '#FFFFFF', accent: '#0B1220' },
    coachName: 'Esteban Morales',
    reputation: 93,
    tacticalStyle: 'posse',
    formation: '4-3-3',
  },
  {
    id: 'nt-fic-oriental',
    name: 'Seleção Banda Oriental',
    shortName: 'BOR',
    country: 'Uruguai',
    confederation: 'CONMEBOL',
    rankingPoints: 1710,
    colors: { primary: '#5EB7E8', secondary: '#111827', accent: '#FFC53D' },
    coachName: 'Diego Acosta',
    reputation: 84,
    tacticalStyle: 'pressao_alta',
    formation: '4-2-3-1',
  },
  {
    id: 'nt-fic-cordilheira',
    name: 'Seleção da Cordilheira',
    shortName: 'CRD',
    country: 'Colômbia',
    confederation: 'CONMEBOL',
    rankingPoints: 1685,
    colors: { primary: '#FCD116', secondary: '#003893', accent: '#CE1126' },
    coachName: 'Mateo Restrepo',
    reputation: 82,
    tacticalStyle: 'jogo_direto',
    formation: '4-2-3-1',
  },
  {
    id: 'nt-fic-guarani',
    name: 'Seleção Guarani',
    shortName: 'GUA',
    country: 'Paraguai',
    confederation: 'CONMEBOL',
    rankingPoints: 1542,
    colors: { primary: '#D52B1E', secondary: '#0038A8', accent: '#FFFFFF' },
    coachName: 'Óscar Benítez',
    reputation: 75,
    tacticalStyle: 'contra-ataque',
    formation: '4-4-2',
  },
  {
    id: 'nt-fic-iberia',
    name: 'Seleção da Ibéria',
    shortName: 'IBE',
    country: 'Espanha',
    confederation: 'UEFA',
    rankingPoints: 1808,
    colors: { primary: '#AA151B', secondary: '#F1BF00', accent: '#0B1220' },
    coachName: 'Álvaro Méndez',
    reputation: 90,
    tacticalStyle: 'posse',
    formation: '4-3-3',
  },
  {
    id: 'nt-fic-gaulia',
    name: 'Seleção da Gália',
    shortName: 'GAL',
    country: 'França',
    confederation: 'UEFA',
    rankingPoints: 1845,
    colors: { primary: '#002395', secondary: '#ED2939', accent: '#FFFFFF' },
    coachName: 'Laurent Moreau',
    reputation: 91,
    tacticalStyle: 'jogo_direto',
    formation: '4-2-3-1',
  },
  {
    id: 'nt-fic-albion',
    name: 'Seleção de Albion',
    shortName: 'ALB',
    country: 'Inglaterra',
    confederation: 'UEFA',
    rankingPoints: 1790,
    colors: { primary: '#FFFFFF', secondary: '#CF081F', accent: '#0B1220' },
    coachName: 'Graham Carter',
    reputation: 88,
    tacticalStyle: 'equilibrado',
    formation: '4-2-3-1',
  },
];

export interface EligiblePlayerEntry {
  player: Player;
  clubId: string | null;
  clubName: string;
  clubShortName: string;
  isNaturalizedOption: boolean;
}

const SQUAD_POSITION_QUOTAS: Array<{ group: 'GK' | 'DEF' | 'MID' | 'FWD'; min: number; target: number }> = [
  { group: 'GK', min: 2, target: 3 },
  { group: 'DEF', min: 6, target: 8 },
  { group: 'MID', min: 5, target: 6 },
  { group: 'FWD', min: 4, target: 6 },
];

function posGroup(pos: PlayerPosition): 'GK' | 'DEF' | 'MID' | 'FWD' {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') return 'DEF';
  if (pos === 'DM' || pos === 'CM' || pos === 'AM') return 'MID';
  return 'FWD';
}

function stripDiacriticsLower(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

const UNKNOWN_NATIONALITY_TOKENS = new Set([
  '',
  'desconhecida',
  'desconhecido',
  'unknown',
  'n/a',
  'na',
  'none',
  'null',
  'undefined',
  '-',
]);

const CANONICAL_COUNTRY_PT_BR: Record<string, string> = {
  albania: 'Albânia',
  alemanha: 'Alemanha',
  germany: 'Alemanha',
  angola: 'Angola',
  'arabia saudita': 'Arábia Saudita',
  'saudi arabia': 'Arábia Saudita',
  argelia: 'Argélia',
  algeria: 'Argélia',
  argentina: 'Argentina',
  armenia: 'Armênia',
  australia: 'Austrália',
  austria: 'Áustria',
  belgica: 'Bélgica',
  belgium: 'Bélgica',
  benim: 'Benim',
  benin: 'Benim',
  bolivia: 'Bolívia',
  'bosnia e herzegovina': 'Bósnia e Herzegovina',
  'bosnia-herzegovina': 'Bósnia e Herzegovina',
  'bosnia and herzegovina': 'Bósnia e Herzegovina',
  brasil: 'Brasil',
  brazil: 'Brasil',
  bulgaria: 'Bulgária',
  'burkina faso': 'Burkina Faso',
  burundi: 'Burundi',
  'cabo verde': 'Cabo Verde',
  'cape verde': 'Cabo Verde',
  'cape verde islands': 'Cabo Verde',
  camaroes: 'Camarões',
  cameroon: 'Camarões',
  canada: 'Canadá',
  chile: 'Chile',
  china: 'China',
  'china pr': 'China',
  colombia: 'Colômbia',
  comores: 'Comores',
  comoros: 'Comores',
  congo: 'República do Congo',
  'republica do congo': 'República do Congo',
  'republic of the congo': 'República do Congo',
  'congo dr': 'República Democrática do Congo',
  'dr congo': 'República Democrática do Congo',
  'rd congo': 'República Democrática do Congo',
  'republica democratica do congo': 'República Democrática do Congo',
  'democratic republic of the congo': 'República Democrática do Congo',
  'coreia do sul': 'Coreia do Sul',
  'south korea': 'Coreia do Sul',
  'korea republic': 'Coreia do Sul',
  'costa do marfim': 'Costa do Marfim',
  'ivory coast': 'Costa do Marfim',
  "cote d'ivoire": 'Costa do Marfim',
  'costa rica': 'Costa Rica',
  croacia: 'Croácia',
  croatia: 'Croácia',
  dinamarca: 'Dinamarca',
  denmark: 'Dinamarca',
  egito: 'Egito',
  egypt: 'Egito',
  equador: 'Equador',
  ecuador: 'Equador',
  escocia: 'Escócia',
  scotland: 'Escócia',
  eslovaquia: 'Eslováquia',
  slovakia: 'Eslováquia',
  eslovenia: 'Eslovênia',
  slovenia: 'Eslovênia',
  espanha: 'Espanha',
  spain: 'Espanha',
  'estados unidos': 'Estados Unidos',
  'united states': 'Estados Unidos',
  usa: 'Estados Unidos',
  eua: 'Estados Unidos',
  estonia: 'Estônia',
  filipinas: 'Filipinas',
  philippines: 'Filipinas',
  finlandia: 'Finlândia',
  finland: 'Finlândia',
  franca: 'França',
  france: 'França',
  gabao: 'Gabão',
  gabon: 'Gabão',
  gambia: 'Gâmbia',
  gana: 'Gana',
  ghana: 'Gana',
  georgia: 'Geórgia',
  grecia: 'Grécia',
  greece: 'Grécia',
  guadalupe: 'Guadalupe',
  guadeloupe: 'Guadalupe',
  guine: 'Guiné',
  guinea: 'Guiné',
  'guine equatorial': 'Guiné Equatorial',
  'equatorial guinea': 'Guiné Equatorial',
  'guine-bissau': 'Guiné-Bissau',
  'guinea-bissau': 'Guiné-Bissau',
  haiti: 'Haiti',
  holanda: 'Países Baixos',
  holland: 'Países Baixos',
  netherlands: 'Países Baixos',
  'the netherlands': 'Países Baixos',
  'paises baixos': 'Países Baixos',
  hungria: 'Hungria',
  hungary: 'Hungria',
  indonesia: 'Indonésia',
  inglaterra: 'Inglaterra',
  england: 'Inglaterra',
  irlanda: 'Irlanda',
  ireland: 'Irlanda',
  'republic of ireland': 'Irlanda',
  'irlanda do norte': 'Irlanda do Norte',
  'northern ireland': 'Irlanda do Norte',
  islandia: 'Islândia',
  iceland: 'Islândia',
  israel: 'Israel',
  italia: 'Itália',
  italy: 'Itália',
  jamaica: 'Jamaica',
  japao: 'Japão',
  japan: 'Japão',
  jordania: 'Jordânia',
  jordan: 'Jordânia',
  kosovo: 'Kosovo',
  letonia: 'Letônia',
  latvia: 'Letônia',
  lituania: 'Lituânia',
  lithuania: 'Lituânia',
  luxemburgo: 'Luxemburgo',
  luxembourg: 'Luxemburgo',
  'macedonia do norte': 'Macedônia do Norte',
  'north macedonia': 'Macedônia do Norte',
  malasia: 'Malásia',
  malaysia: 'Malásia',
  mali: 'Mali',
  marrocos: 'Marrocos',
  morocco: 'Marrocos',
  martinica: 'Martinica',
  martinique: 'Martinica',
  mauritania: 'Mauritânia',
  mexico: 'México',
  mocambique: 'Moçambique',
  mozambique: 'Moçambique',
  montenegro: 'Montenegro',
  niger: 'Níger',
  nigeria: 'Nigéria',
  noruega: 'Noruega',
  norway: 'Noruega',
  'nova zelandia': 'Nova Zelândia',
  'new zealand': 'Nova Zelândia',
  'pais de gales': 'País de Gales',
  wales: 'País de Gales',
  panama: 'Panamá',
  paraguai: 'Paraguai',
  paraguay: 'Paraguai',
  peru: 'Peru',
  polonia: 'Polônia',
  poland: 'Polônia',
  portugal: 'Portugal',
  quenia: 'Quênia',
  kenya: 'Quênia',
  'republica centro-africana': 'República Centro-Africana',
  'central african republic': 'República Centro-Africana',
  'republica dominicana': 'República Dominicana',
  'dominican republic': 'República Dominicana',
  romenia: 'Romênia',
  romania: 'Romênia',
  russia: 'Rússia',
  senegal: 'Senegal',
  'serra leoa': 'Serra Leoa',
  'sierra leone': 'Serra Leoa',
  servia: 'Sérvia',
  serbia: 'Sérvia',
  suecia: 'Suécia',
  sweden: 'Suécia',
  suica: 'Suíça',
  switzerland: 'Suíça',
  suriname: 'Suriname',
  tailandia: 'Tailândia',
  thailand: 'Tailândia',
  tanzania: 'Tanzânia',
  tchequia: 'Tchéquia',
  czechia: 'Tchéquia',
  'czech republic': 'Tchéquia',
  'republica tcheca': 'Tchéquia',
  togo: 'Togo',
  tunisia: 'Tunísia',
  turquia: 'Turquia',
  turkey: 'Turquia',
  turkiye: 'Turquia',
  ucrania: 'Ucrânia',
  ukraine: 'Ucrânia',
  uruguai: 'Uruguai',
  uruguay: 'Uruguai',
  uzbequistao: 'Uzbequistão',
  uzbekistan: 'Uzbequistão',
  venezuela: 'Venezuela',
  zambia: 'Zâmbia',
};

export function isUnknownNationality(raw: string | null | undefined): boolean {
  if (typeof raw !== 'string') return true;
  return UNKNOWN_NATIONALITY_TOKENS.has(stripDiacriticsLower(raw));
}

/**
 * Normalizes any country/nationality label to the canonical PT-BR form used by
 * national teams and data packs. When the input is empty or "Desconhecida",
 * falls back to `fallbackCountry` (also canonicalized) or 'Brasil'.
 */
export function canonicalizeNationality(
  raw: string | null | undefined,
  fallbackCountry = 'Brasil'
): string {
  const key = typeof raw === 'string' ? stripDiacriticsLower(raw) : '';
  if (!key || UNKNOWN_NATIONALITY_TOKENS.has(key)) {
    const fbKey = stripDiacriticsLower(fallbackCountry || 'Brasil');
    if (!fbKey || UNKNOWN_NATIONALITY_TOKENS.has(fbKey)) return 'Brasil';
    return CANONICAL_COUNTRY_PT_BR[fbKey] ?? (fallbackCountry.trim() || 'Brasil');
  }
  return CANONICAL_COUNTRY_PT_BR[key] ?? raw!.trim();
}

function normalizeCountry(str: string): string {
  if (isUnknownNationality(str)) return '';
  return stripDiacriticsLower(canonicalizeNationality(str));
}

export function getEligiblePlayersForNationalTeam(
  clubs: Array<Club & ClubExtended>,
  freeAgents: Player[],
  team: Pick<NationalTeam, 'country' | 'naturalizationRule'>,
  options?: {
    excludedPlayerIds?: ReadonlySet<string>;
    includeFallbackPool?: boolean;
  }
): EligiblePlayerEntry[] {
  const targetNorm = normalizeCountry(team.country);
  const allowNaturalized = team.naturalizationRule === 'flexivel';
  const excluded = options?.excludedPlayerIds;
  const includeFallbackPool = Boolean(options?.includeFallbackPool);
  const list: EligiblePlayerEntry[] = [];

  for (const club of clubs) {
    const clubCountryMatch = normalizeCountry(club.country) === targetNorm;
    for (const player of club.players) {
      if (excluded?.has(player.id)) continue;
      const natMatch = normalizeCountry(player.nationality) === targetNorm;
      if (natMatch || (allowNaturalized && clubCountryMatch && player.age >= 22)) {
        list.push({
          player,
          clubId: club.id,
          clubName: club.name,
          clubShortName: club.shortName,
          isNaturalizedOption: !natMatch,
        });
      }
    }
  }

  for (const player of freeAgents) {
    if (excluded?.has(player.id)) continue;
    if (normalizeCountry(player.nationality) === targetNorm) {
      list.push({
        player,
        clubId: null,
        clubName: 'Agente Livre',
        clubShortName: 'LIVRE',
        isNaturalizedOption: false,
      });
    }
  }

  // Optional fallback pool ONLY for automatic initial/AI squad filling in single-country packs,
  // strictly skipping already claimed players so zero player is duplicated across national teams.
  if (includeFallbackPool && list.length < 16) {
    const already = new Set(list.map((e) => e.player.id));
    const extras: EligiblePlayerEntry[] = [];
    for (const club of clubs) {
      for (const player of club.players) {
        if (already.has(player.id) || excluded?.has(player.id)) continue;
        extras.push({
          player,
          clubId: club.id,
          clubName: club.name,
          clubShortName: club.shortName,
          isNaturalizedOption: true,
        });
      }
    }
    for (const player of freeAgents) {
      if (already.has(player.id) || excluded?.has(player.id)) continue;
      extras.push({
        player,
        clubId: null,
        clubName: 'Agente Livre',
        clubShortName: 'LIVRE',
        isNaturalizedOption: true,
      });
    }
    extras.sort(
      (a, b) =>
        b.player.overall - a.player.overall || a.player.id.localeCompare(b.player.id)
    );
    for (const ex of extras.slice(0, 23 - list.length)) {
      list.push(ex);
    }
  }

  return list.sort(
    (a, b) =>
      Number(a.isNaturalizedOption) - Number(b.isNaturalizedOption) ||
      b.player.overall * 0.75 +
        b.player.form * 0.25 -
        (a.player.overall * 0.75 + a.player.form * 0.25) ||
      a.player.id.localeCompare(b.player.id)
  );
}

export function selectOptimal23Squad(eligible: EligiblePlayerEntry[]): {
  calledUpPlayerIds: string[];
  captainId: string | null;
} {
  const available = eligible.filter((e) => e.player.injuredDays <= 3);
  const pool = available.length >= 16 ? available : eligible;
  const pickedIds: string[] = [];
  const pickedSet = new Set<string>();

  for (const quota of SQUAD_POSITION_QUOTAS) {
    const groupCandidates = pool
      .filter((e) => posGroup(e.player.position) === quota.group && !pickedSet.has(e.player.id))
      .sort(
        (a, b) =>
          b.player.overall * 0.7 + b.player.form * 0.18 + b.player.averageRating * 2 -
          (a.player.overall * 0.7 + a.player.form * 0.18 + a.player.averageRating * 2)
      );
    for (const item of groupCandidates.slice(0, quota.target)) {
      pickedIds.push(item.player.id);
      pickedSet.add(item.player.id);
    }
  }

  // Fill up to 23 with best remaining players
  for (const item of pool) {
    if (pickedIds.length >= 23) break;
    if (pickedSet.has(item.player.id)) continue;
    pickedIds.push(item.player.id);
    pickedSet.add(item.player.id);
  }

  const pickedPlayers = pool
    .filter((e) => pickedSet.has(e.player.id))
    .map((e) => e.player);
  const captain =
    [...pickedPlayers].sort((a, b) => b.attributes.ldr + b.overall - (a.attributes.ldr + a.overall))[0] ??
    pickedPlayers[0] ??
    null;

  return {
    calledUpPlayerIds: pickedIds,
    captainId: captain?.id ?? null,
  };
}

export function getNationalTeamSeedsForProfile(
  profile: DataProfileId,
  customSeeds?: NationalTeamSeed[]
): NationalTeamSeed[] {
  if (customSeeds && customSeeds.length >= 4) {
    return customSeeds;
  }
  if (profile === 'fictional') {
    return FICTIONAL_NATIONAL_TEAM_SEEDS;
  }
  return NATIONAL_TEAM_SEEDS;
}

export function buildInitialNationalTeams(params: {
  clubs: Array<Club & ClubExtended>;
  freeAgents: Player[];
  profile: DataProfileId;
  customSeeds?: NationalTeamSeed[];
  userNationalTeamId?: string | null;
  coachName?: string;
}): NationalTeam[] {
  const seeds = [...getNationalTeamSeedsForProfile(params.profile, params.customSeeds)].sort(
    (a, b) => b.rankingPoints - a.rankingPoints || a.id.localeCompare(b.id)
  );
  const teams: NationalTeam[] = seeds.map((seed, idx) => {
    const isUser = Boolean(params.userNationalTeamId && seed.id === params.userNationalTeamId);
    const pairColors: [string, string] = Array.isArray(seed.colors)
      ? [seed.colors[0] ?? '#6CC4F5', seed.colors[1] ?? '#172235']
      : [seed.colors?.primary ?? '#6CC4F5', seed.colors?.secondary ?? '#172235'];
    return {
      id: seed.id,
      name: seed.name,
      shortName: seed.shortName,
      country: seed.country,
      confederation: seed.confederation,
      fifaRank: idx + 1,
      previousRank: idx + 1,
      rankingPoints: seed.rankingPoints,
      colors: pairColors,
      coachName: isUser && params.coachName ? params.coachName : seed.coachName,
      reputation: seed.reputation,
      fanConfidence: 74,
      federationPressure: 32,
      tacticalStyle: seed.tacticalStyle ?? 'equilibrado',
      formation: seed.formation ?? '4-3-3',
      calledUpPlayerIds: [],
      captainId: null,
      naturalizationRule: 'padrao',
      titles: [],
    };
  });

  // Two-pass deterministic squad assignment guarantees:
  // 1) Every national team claims its own strictly eligible nationals first.
  // 2) Zero player is ever duplicated across different national teams.
  const claimedPlayerIds = new Set<string>();

  for (let i = 0; i < teams.length; i += 1) {
    const strictEligible = getEligiblePlayersForNationalTeam(
      params.clubs,
      params.freeAgents,
      teams[i],
      { excludedPlayerIds: claimedPlayerIds, includeFallbackPool: false }
    );
    const squad = selectOptimal23Squad(strictEligible);
    teams[i] = {
      ...teams[i],
      calledUpPlayerIds: squad.calledUpPlayerIds,
      captainId: squad.captainId,
    };
    for (const pid of squad.calledUpPlayerIds) {
      claimedPlayerIds.add(pid);
    }
  }

  for (let i = 0; i < teams.length; i += 1) {
    if (teams[i].calledUpPlayerIds.length >= 16) continue;
    const ownIds = new Set(teams[i].calledUpPlayerIds);
    const othersClaimed = new Set(claimedPlayerIds);
    for (const id of ownIds) othersClaimed.delete(id);

    const supplemented = getEligiblePlayersForNationalTeam(
      params.clubs,
      params.freeAgents,
      teams[i],
      { excludedPlayerIds: othersClaimed, includeFallbackPool: true }
    );
    const squad = selectOptimal23Squad(supplemented);
    teams[i] = {
      ...teams[i],
      calledUpPlayerIds: squad.calledUpPlayerIds,
      captainId: squad.captainId,
    };
    for (const pid of squad.calledUpPlayerIds) {
      claimedPlayerIds.add(pid);
    }
  }

  return teams;
}

/**
 * Deterministic circle-method round-robin generator: guarantees distinct opponents
 * across rounds (never repeating the same matchup across consecutive group rounds).
 */
function buildRoundRobinRounds(
  pool: NationalTeam[],
  maxRounds: number
): Array<Array<[NationalTeam, NationalTeam]>> {
  if (pool.length < 2 || maxRounds <= 0) return [];
  const list: Array<NationalTeam | null> = [...pool];
  if (list.length % 2 === 1) list.push(null);
  const n = list.length;
  const totalPossible = n - 1;
  const roundsToBuild = Math.min(maxRounds, totalPossible);
  const fixed = list[0];
  let rotating = list.slice(1);
  const rounds: Array<Array<[NationalTeam, NationalTeam]>> = [];

  for (let r = 0; r < roundsToBuild; r += 1) {
    const line = [fixed, ...rotating];
    const pairings: Array<[NationalTeam, NationalTeam]> = [];
    for (let i = 0; i < n / 2; i += 1) {
      const a = line[i];
      const b = line[n - 1 - i];
      if (!a || !b) continue;
      pairings.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairings);
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
  }
  return rounds;
}

/**
 * Generates clean FIFA window fixtures across the season (Amistosos, Eliminatórias,
 * Copa América / Eurocopa, and Copa do Mundo on World Cup years like 2026 / 2030).
 * Major tournaments schedule full 3-round Group Stages, and knockout stages
 * (Semifinais -> 3º Lugar & Final -> entrega de título) advance deterministically
 * inside simulateInternationalWindow.
 */
export function buildInternationalSchedule(
  nationalTeams: NationalTeam[],
  seasonYear: number
): InternationalFixture[] {
  if (nationalTeams.length < 2) return [];

  const fixtures: InternationalFixture[] = [];
  const conmebol = nationalTeams.filter((t) => t.confederation === 'CONMEBOL');
  const uefa = nationalTeams.filter((t) => t.confederation === 'UEFA');
  const isWorldCupYear = seasonYear % 4 === 2; // 2026, 2030, ...
  const isContinentalYear = seasonYear % 4 === 0; // 2028, 2032, ...

  let counter = 1;
  const addRoundMatches = (
    pairings: Array<[NationalTeam, NationalTeam]>,
    day: number,
    competitionName: string,
    competitionType: InternationalFixture['competitionType'],
    stageLabel: string
  ) => {
    for (const [home, away] of pairings) {
      fixtures.push({
        id: `int-${seasonYear}-${counter++}`,
        competitionName,
        competitionType,
        stageLabel,
        day,
        homeTeamId: home.id,
        awayTeamId: away.id,
        played: false,
        homeGoals: null,
        awayGoals: null,
        scorers: [],
      });
    }
  };

  // Window 1 (Day 42): Data FIFA — Amistosos Internacionais
  const friendlyRounds = buildRoundRobinRounds(nationalTeams, 1);
  if (friendlyRounds[0]) {
    addRoundMatches(
      friendlyRounds[0],
      42,
      `Data FIFA — Amistosos ${seasonYear}`,
      'friendly',
      'Amistoso Internacional'
    );
  }

  // Windows 2 & 3 (Days 82 & 122): Eliminatórias Rodadas 1 e 2 (adversários distintos)
  if (conmebol.length >= 2) {
    const cRounds = buildRoundRobinRounds(conmebol, 2);
    if (cRounds[0]) {
      addRoundMatches(
        cRounds[0],
        82,
        `Eliminatórias Sul-Americanas ${seasonYear}`,
        'qualifiers',
        'Rodada 1'
      );
    }
    if (cRounds[1]) {
      addRoundMatches(
        cRounds[1],
        122,
        `Eliminatórias Sul-Americanas ${seasonYear}`,
        'qualifiers',
        'Rodada 2'
      );
    }
  }
  if (uefa.length >= 2) {
    const uRounds = buildRoundRobinRounds(uefa, 2);
    if (uRounds[0]) {
      addRoundMatches(
        uRounds[0],
        82,
        `Eliminatórias Europeias ${seasonYear}`,
        'qualifiers',
        'Rodada 1'
      );
    }
    if (uRounds[1]) {
      addRoundMatches(
        uRounds[1],
        122,
        `Eliminatórias Europeias ${seasonYear}`,
        'qualifiers',
        'Rodada 2'
      );
    }
  }

  // Window 4 (Days 162, 167, 172): Major Tournament Group Stage (3 distinct rounds -> Semifinais -> Final)
  const groupDays = [162, 167, 172];
  if (isWorldCupYear) {
    const wcRounds = buildRoundRobinRounds(nationalTeams, Math.min(3, Math.max(1, nationalTeams.length - 1)));
    wcRounds.forEach((pairings, idx) => {
      addRoundMatches(
        pairings,
        groupDays[idx] ?? 162 + idx * 5,
        `Copa do Mundo ${seasonYear}`,
        'world_cup',
        `Fase de Grupos · Rodada ${idx + 1}`
      );
    });
  } else if (isContinentalYear) {
    if (conmebol.length >= 2) {
      const caRounds = buildRoundRobinRounds(conmebol, Math.min(3, Math.max(1, conmebol.length - 1)));
      caRounds.forEach((pairings, idx) => {
        addRoundMatches(
          pairings,
          groupDays[idx] ?? 162 + idx * 5,
          `Copa América ${seasonYear}`,
          'continental_cup',
          `Fase de Grupos · Rodada ${idx + 1}`
        );
      });
    }
    if (uefa.length >= 2) {
      const euRounds = buildRoundRobinRounds(uefa, Math.min(3, Math.max(1, uefa.length - 1)));
      euRounds.forEach((pairings, idx) => {
        addRoundMatches(
          pairings,
          groupDays[idx] ?? 162 + idx * 5,
          `Eurocopa ${seasonYear}`,
          'continental_cup',
          `Fase de Grupos · Rodada ${idx + 1}`
        );
      });
    }
  } else {
    const icRounds = buildRoundRobinRounds(nationalTeams, Math.min(3, Math.max(1, nationalTeams.length - 1)));
    icRounds.forEach((pairings, idx) => {
      addRoundMatches(
        pairings,
        groupDays[idx] ?? 162 + idx * 5,
        `Torneio Intercontinental FIFA ${seasonYear}`,
        'continental_cup',
        `Fase de Grupos · Rodada ${idx + 1}`
      );
    });
  }

  return fixtures.sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));
}

export function toggleNationalTeamCallUp(
  state: GameState,
  teamId: string,
  playerId: string
): { state: GameState; message: string; error?: string } {
  const teams = state.nationalTeams ?? [];
  const team = teams.find((t) => t.id === teamId);
  if (!team) {
    return { state, message: '', error: 'Seleção não encontrada.' };
  }

  const alreadyIn = team.calledUpPlayerIds.includes(playerId);

  // Locate player metadata across clubs & free agents (needed for both cut & call-up)
  let foundPlayer: Player | null = null;
  let foundClubId: string | null = null;
  let foundClubName = 'Agente Livre';
  let foundClubShort = 'LIVRE';
  for (const club of state.clubs) {
    const p = club.players.find((pl) => pl.id === playerId);
    if (p) {
      foundPlayer = p;
      foundClubId = club.id;
      foundClubName = club.name;
      foundClubShort = club.shortName;
      break;
    }
  }
  if (!foundPlayer) {
    const fa = state.freeAgents.find((pl) => pl.id === playerId);
    if (fa) foundPlayer = fa;
  }
  if (!foundPlayer) {
    return { state, message: '', error: 'Jogador não encontrado na base de atletas.' };
  }

  if (!alreadyIn) {
    const conflictingTeam = teams.find(
      (other) => other.id !== teamId && other.calledUpPlayerIds.includes(playerId)
    );
    if (conflictingTeam) {
      return {
        state,
        message: '',
        error: `${foundPlayer.name} já está convocado pela ${conflictingTeam.name}.`,
      };
    }

    const strictlyEligible = getEligiblePlayersForNationalTeam(
      state.clubs,
      state.freeAgents,
      team,
      { includeFallbackPool: false }
    );
    if (!strictlyEligible.some((e) => e.player.id === playerId)) {
      return { state, message: '', error: 'Jogador não é elegível para esta seleção.' };
    }

    if (team.calledUpPlayerIds.length >= 23) {
      return {
        state,
        message: '',
        error: 'Lista cheia (23 convocados). Remova um atleta antes de convocar outro.',
      };
    }
  }

  const nextIds = alreadyIn
    ? team.calledUpPlayerIds.filter((id) => id !== playerId)
    : [...team.calledUpPlayerIds, playerId];

  const nextTeams = teams.map((t) =>
    t.id === teamId
      ? {
          ...t,
          calledUpPlayerIds: nextIds,
          captainId:
            t.captainId && nextIds.includes(t.captainId)
              ? t.captainId
              : nextIds[0] ?? null,
        }
      : t
  );

  // Boost morale for called-up player & log press news
  const nextClubs = state.clubs.map((c) => {
    if (c.id !== foundClubId) return c;
    return {
      ...c,
      players: c.players.map((p) =>
        p.id === playerId
          ? { ...p, morale: Math.min(99, Math.max(25, p.morale + (alreadyIn ? -4 : 6))) }
          : p
      ),
    };
  });

  const actionText = alreadyIn
    ? `${foundPlayer.name} cortado da convocação da ${team.name}`
    : `${foundPlayer.name} (${foundClubShort}) convocado para a ${team.name}!`;

  const nextNews: NewsItem[] = [
    {
      id: `news-callup-${state.seasonYear}-d${state.currentDay}-${teamId}-${playerId}-${state.news.length + 1}`,
      day: state.currentDay,
      category: 'selecao' as const,
      title: actionText,
      body: alreadyIn
        ? `Comissão técnica da ${team.shortName} ajustou a lista de convocados (${nextIds.length}/23).`
        : `${foundPlayer.name} ganha moral com a convocação. O clube ${foundClubName} acompanha o desgaste na Data FIFA.`,
      read: false,
    },
    ...state.news,
  ].slice(0, 40);

  return {
    state: {
      ...state,
      clubs: nextClubs,
      nationalTeams: nextTeams,
      news: nextNews,
      updatedAt: new Date().toISOString(),
    },
    message: actionText,
  };
}

export function autoPickNationalTeamSquad(
  state: GameState,
  teamId: string
): GameState {
  const teams = state.nationalTeams ?? [];
  const team = teams.find((t) => t.id === teamId);
  if (!team) return state;

  const otherTeamPlayerIds = new Set<string>();
  for (const other of teams) {
    if (other.id === teamId) continue;
    for (const pid of other.calledUpPlayerIds) {
      otherTeamPlayerIds.add(pid);
    }
  }

  const strictEligible = getEligiblePlayersForNationalTeam(state.clubs, state.freeAgents, team, {
    excludedPlayerIds: otherTeamPlayerIds,
    includeFallbackPool: false,
  });
  const pool =
    strictEligible.length >= 16
      ? strictEligible
      : getEligiblePlayersForNationalTeam(state.clubs, state.freeAgents, team, {
          excludedPlayerIds: otherTeamPlayerIds,
          includeFallbackPool: true,
        });
  const picked = selectOptimal23Squad(pool);

  return {
    ...state,
    nationalTeams: teams.map((t) =>
      t.id === teamId
        ? { ...t, calledUpPlayerIds: picked.calledUpPlayerIds, captainId: picked.captainId }
        : t
    ),
    news: [
      {
        id: `news-autopick-${teamId}-${state.currentDay}`,
        day: state.currentDay,
        category: 'selecao' as const,
        title: `Convocação fechada: ${team.name} (${picked.calledUpPlayerIds.length} atletas)`,
        body: `Lista oficial de ${picked.calledUpPlayerIds.length} jogadores definida para a próxima Data FIFA.`,
        read: false,
      },
      ...state.news,
    ].slice(0, 40),
    updatedAt: new Date().toISOString(),
  };
}

export function setNationalTeamNaturalizationRule(
  state: GameState,
  teamId: string,
  rule: 'padrao' | 'flexivel'
): GameState {
  return {
    ...state,
    nationalTeams: (state.nationalTeams ?? []).map((t) =>
      t.id === teamId ? { ...t, naturalizationRule: rule } : t
    ),
    updatedAt: new Date().toISOString(),
  };
}

function deterministicUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function isInternationalKnockoutStage(stageLabel: string): boolean {
  const lower = stageLabel.toLowerCase();
  return lower.includes('semifinal') || lower.includes('final') || lower.includes('3º lugar');
}

function resolveFixtureWinnerId(fix: InternationalFixture): string | null {
  if (!fix.played) return null;
  if (fix.winnerTeamId) return fix.winnerTeamId;
  const hg = fix.homeGoals ?? 0;
  const ag = fix.awayGoals ?? 0;
  if (hg > ag) return fix.homeTeamId;
  if (ag > hg) return fix.awayTeamId;
  if (fix.decidedByPenalties) {
    return (fix.penaltyHome ?? 0) >= (fix.penaltyAway ?? 0) ? fix.homeTeamId : fix.awayTeamId;
  }
  return fix.homeTeamId;
}

function computeGroupStageRanking(
  groupFixtures: InternationalFixture[],
  teamMap: Map<string, NationalTeam>
): string[] {
  const stats = new Map<
    string,
    { points: number; gd: number; gf: number; rankPts: number }
  >();
  const ensure = (id: string) => {
    if (!stats.has(id)) {
      stats.set(id, {
        points: 0,
        gd: 0,
        gf: 0,
        rankPts: teamMap.get(id)?.rankingPoints ?? 1500,
      });
    }
    return stats.get(id)!;
  };

  for (const fix of groupFixtures) {
    const hs = ensure(fix.homeTeamId);
    const as = ensure(fix.awayTeamId);
    if (!fix.played || fix.homeGoals === null || fix.awayGoals === null) continue;
    hs.gf += fix.homeGoals;
    hs.gd += fix.homeGoals - fix.awayGoals;
    as.gf += fix.awayGoals;
    as.gd += fix.awayGoals - fix.homeGoals;
    if (fix.homeGoals > fix.awayGoals) hs.points += 3;
    else if (fix.awayGoals > fix.homeGoals) as.points += 3;
    else {
      hs.points += 1;
      as.points += 1;
    }
  }

  return Array.from(stats.entries())
    .sort((a, b) => {
      if (b[1].points !== a[1].points) return b[1].points - a[1].points;
      if (b[1].gd !== a[1].gd) return b[1].gd - a[1].gd;
      if (b[1].gf !== a[1].gf) return b[1].gf - a[1].gf;
      if (b[1].rankPts !== a[1].rankPts) return b[1].rankPts - a[1].rankPts;
      return a[0].localeCompare(b[0]);
    })
    .map(([teamId]) => teamId);
}

function slugifyCompetition(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Simulates all due international fixtures on or before `upToDay`.
 * Updates FIFA ranking points, team standings/rankings, player international caps/goals,
 * mild fatigue on called-up players, deterministic knockout progression (Semifinals ->
 * 3rd Place & Final with penalty tiebreakers), champion title delivery, and press headlines.
 */
export function simulateInternationalWindow(
  state: GameState,
  upToDay: number = state.currentDay
): { state: GameState; playedCount: number; highlights: string[] } {
  const teams = state.nationalTeams ?? [];
  const initialFixtures = state.internationalFixtures ?? [];
  if (teams.length === 0 || initialFixtures.length === 0) {
    return { state, playedCount: 0, highlights: [] };
  }

  const playerMap = new Map<string, Player>();
  for (const c of state.clubs) {
    for (const p of c.players) playerMap.set(p.id, p);
  }
  for (const fa of state.freeAgents) playerMap.set(fa.id, fa);

  const teamMap = new Map(
    teams.map((t) => [t.id, { ...t, previousRank: t.fifaRank, titles: [...(t.titles ?? [])] }])
  );
  const capsDelta = new Map<string, number>();
  const goalsDelta = new Map<string, number>();
  const staminaDrain = new Map<string, number>();
  const highlights: string[] = [];
  const newNews: NewsItem[] = [];
  let nextHistoricalRecords: WorldHistoricalRecord[] = [...(state.historicalRecords ?? [])];
  let nextTrophies: TrophyRecord[] = [...(state.trophies ?? [])];
  let nextWorldMemory = [...(state.worldMemory ?? [])];
  let nextCoachHistory = state.coachHistory
    ? {
        ...state.coachHistory,
        clubsManaged: [...state.coachHistory.clubsManaged],
        formationsUsed: { ...state.coachHistory.formationsUsed },
        decisionsLog: [...state.coachHistory.decisionsLog],
        seasons: [...state.coachHistory.seasons],
      }
    : undefined;

  const getTeamStrength = (team: NationalTeam): number => {
    const squad = team.calledUpPlayerIds
      .map((id) => playerMap.get(id))
      .filter((p): p is Player => Boolean(p))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 11);
    if (squad.length === 0) return team.reputation;
    const avgOvr = squad.reduce((s, p) => s + p.overall, 0) / squad.length;
    return Math.round(avgOvr * 0.65 + team.reputation * 0.35);
  };

  let workingFixtures: InternationalFixture[] = [...initialFixtures];
  let totalPlayedCount = 0;

  const advanceTournamentBracketsAndAwards = () => {
    const byComp = new Map<string, InternationalFixture[]>();
    for (const fix of workingFixtures) {
      if (fix.competitionType !== 'world_cup' && fix.competitionType !== 'continental_cup') continue;
      const arr = byComp.get(fix.competitionName) ?? [];
      arr.push(fix);
      byComp.set(fix.competitionName, arr);
    }

    for (const [compName, compFixes] of byComp.entries()) {
      const compType = compFixes[0].competitionType;
      const slug = slugifyCompetition(compName);
      const groupFixes = compFixes.filter(
        (f) => f.stageLabel.startsWith('Fase de Grupos') || f.stageLabel === 'Rodada Única'
      );
      const semiFixes = compFixes.filter((f) => f.stageLabel.startsWith('Semifinal'));
      const finalFix = compFixes.find((f) => f.stageLabel === 'Final');

      // 1) Group Stage finished -> generate Semifinals (or direct Final if < 4 teams)
      if (
        groupFixes.length > 0 &&
        groupFixes.every((f) => f.played) &&
        semiFixes.length === 0 &&
        !finalFix
      ) {
        const rankedIds = computeGroupStageRanking(groupFixes, teamMap);
        const lastGroupDay = groupFixes.reduce((m, f) => Math.max(m, f.day), 162);
        if (rankedIds.length >= 4) {
          const semiDay = lastGroupDay + 5;
          workingFixtures.push(
            {
              id: `int-${slug}-sf1`,
              competitionName: compName,
              competitionType: compType,
              stageLabel: 'Semifinal · Jogo 1',
              day: semiDay,
              homeTeamId: rankedIds[0],
              awayTeamId: rankedIds[3],
              played: false,
              homeGoals: null,
              awayGoals: null,
              scorers: [],
            },
            {
              id: `int-${slug}-sf2`,
              competitionName: compName,
              competitionType: compType,
              stageLabel: 'Semifinal · Jogo 2',
              day: semiDay,
              homeTeamId: rankedIds[1],
              awayTeamId: rankedIds[2],
              played: false,
              homeGoals: null,
              awayGoals: null,
              scorers: [],
            }
          );
        } else if (rankedIds.length >= 2) {
          workingFixtures.push({
            id: `int-${slug}-final`,
            competitionName: compName,
            competitionType: compType,
            stageLabel: 'Final',
            day: lastGroupDay + 5,
            homeTeamId: rankedIds[0],
            awayTeamId: rankedIds[1],
            played: false,
            homeGoals: null,
            awayGoals: null,
            scorers: [],
          });
        }
        continue;
      }

      // 2) Semifinals finished -> generate 3rd Place & Final
      if (semiFixes.length >= 2 && semiFixes.every((f) => f.played) && !finalFix) {
        const sf1 = semiFixes[0];
        const sf2 = semiFixes[1];
        const w1 = resolveFixtureWinnerId(sf1) ?? sf1.homeTeamId;
        const w2 = resolveFixtureWinnerId(sf2) ?? sf2.homeTeamId;
        const l1 = w1 === sf1.homeTeamId ? sf1.awayTeamId : sf1.homeTeamId;
        const l2 = w2 === sf2.homeTeamId ? sf2.awayTeamId : sf2.homeTeamId;
        const lastSemiDay = semiFixes.reduce((m, f) => Math.max(m, f.day), 177);

        workingFixtures.push(
          {
            id: `int-${slug}-3rd`,
            competitionName: compName,
            competitionType: compType,
            stageLabel: 'Disputa de 3º Lugar',
            day: lastSemiDay + 4,
            homeTeamId: l1,
            awayTeamId: l2,
            played: false,
            homeGoals: null,
            awayGoals: null,
            scorers: [],
          },
          {
            id: `int-${slug}-final`,
            competitionName: compName,
            competitionType: compType,
            stageLabel: 'Final',
            day: lastSemiDay + 5,
            homeTeamId: w1,
            awayTeamId: w2,
            played: false,
            homeGoals: null,
            awayGoals: null,
            scorers: [],
          }
        );
        continue;
      }

      // 3) Final finished -> award title to champion!
      if (finalFix && finalFix.played) {
        const champId = resolveFixtureWinnerId(finalFix);
        const runnerUpId =
          champId === finalFix.homeTeamId ? finalFix.awayTeamId : finalFix.homeTeamId;
        const champion = champId ? teamMap.get(champId) : undefined;
        const runnerUp = runnerUpId ? teamMap.get(runnerUpId) : undefined;
        if (champion && !champion.titles.includes(compName)) {
          champion.titles = [compName, ...champion.titles];
          champion.rankingPoints = Math.min(2400, champion.rankingPoints + 25);
          champion.fanConfidence = Math.min(99, champion.fanConfidence + 10);
          champion.federationPressure = Math.max(5, champion.federationPressure - 12);

          const histId = `hist-int-${slug}`;
          if (!nextHistoricalRecords.some((r) => r.id === histId)) {
            const scoreStr = finalFix.decidedByPenalties
              ? `${finalFix.homeGoals}x${finalFix.awayGoals} (Pên. ${finalFix.penaltyHome}x${finalFix.penaltyAway})`
              : `${finalFix.homeGoals}x${finalFix.awayGoals}`;
            nextHistoricalRecords.unshift({
              id: histId,
              season: state.seasonYear,
              competitionId: `int-${slug}`,
              competitionName: compName,
              winnerClubId: champion.id,
              winnerClubName: champion.name,
              runnerUpClubId: runnerUp?.id,
              runnerUpClubName: runnerUp?.name,
              notes: `Final: ${scoreStr}`,
            });
          }

          const titleNews = `Campeã! ${champion.name} conquista a ${compName}!`;
          highlights.push(titleNews);
          newNews.unshift({
            id: `news-int-title-${slug}`,
            day: Math.max(state.currentDay, finalFix.day),
            category: 'selecao',
            title: titleNews,
            body: runnerUp
              ? `${champion.name} superou ${runnerUp.name} na decisão (${finalFix.homeGoals}x${finalFix.awayGoals}${finalFix.decidedByPenalties ? `, pênaltis ${finalFix.penaltyHome}x${finalFix.penaltyAway}` : ''}) e levantou a taça da ${compName}.`
              : `${champion.name} levantou a taça da ${compName}.`,
            read: false,
          });

          nextWorldMemory = appendWorldMemory(nextWorldMemory, {
            id: `mem-int-title-${slug}`,
            day: Math.max(state.currentDay, finalFix.day),
            season: state.seasonYear,
            kind: 'title',
            clubId: champion.id,
            summary: `${champion.name} conquistou o título da ${compName}.`,
          });

          if (champion.id === state.userNationalTeamId) {
            const trophyId = `trp-int-${slug}`;
            if (!nextTrophies.some((t) => t.id === trophyId)) {
              nextTrophies.unshift({
                id: trophyId,
                title: `Campeão da ${compName}`,
                competition: compName,
                year: state.seasonYear,
                clubName: champion.name,
                tier: 1,
              });
            }
            if (nextCoachHistory) {
              nextCoachHistory.titles += 1;
              nextCoachHistory.reputation = Math.min(99, nextCoachHistory.reputation + 8);
              nextCoachHistory.decisionsLog.unshift({
                day: Math.max(state.currentDay, finalFix.day),
                season: state.seasonYear,
                summary: `Conquistou a ${compName} no comando da ${champion.name}.`,
              });
              nextCoachHistory.decisionsLog = nextCoachHistory.decisionsLog.slice(0, 60);
            }
          }
        }
      }
    }
  };

  // Up to 4 passes allow Group Stage -> Semifinals -> 3rd Place & Final to settle seamlessly
  // whether simulated day-by-day or in a single call spanning the entire tournament window.
  for (let pass = 0; pass < 4; pass += 1) {
    const dueNow = workingFixtures.filter((f) => !f.played && f.day <= upToDay);
    if (dueNow.length === 0) {
      advanceTournamentBracketsAndAwards();
      const generatedDue = workingFixtures.some((f) => !f.played && f.day <= upToDay);
      if (!generatedDue) break;
      continue;
    }

    workingFixtures = workingFixtures.map((fix, idx) => {
      if (fix.played || fix.day > upToDay) return fix;
      const home = teamMap.get(fix.homeTeamId);
      const away = teamMap.get(fix.awayTeamId);
      if (!home || !away) return fix;

      totalPlayedCount += 1;
      const hStr = getTeamStrength(home) + (isInternationalKnockoutStage(fix.stageLabel) ? 0 : 2);
      const aStr = getTeamStrength(away);
      let idHash = 0;
      for (let i = 0; i < fix.id.length; i += 1) {
        idHash = (idHash * 31 + fix.id.charCodeAt(i)) | 0;
      }
      const seedBase = state.seasonYear * 1009 + fix.day * 97 + idx * 31 + Math.abs(idHash % 997);
      const r1 = deterministicUnit(seedBase + 1);
      const r2 = deterministicUnit(seedBase + 2);
      const r3 = deterministicUnit(seedBase + 3);

      const diff = (hStr - aStr) / 14;
      const hExpected = Math.max(0.25, Math.min(3.8, 1.35 + diff * 0.7 + (r1 - 0.5) * 1.1));
      const aExpected = Math.max(0.2, Math.min(3.5, 1.15 - diff * 0.65 + (r2 - 0.5) * 1.1));
      const homeGoals = Math.max(0, Math.min(6, Math.round(hExpected)));
      const awayGoals = Math.max(0, Math.min(6, Math.round(aExpected)));

      let decidedByPenalties = false;
      let penaltyHome: number | null = null;
      let penaltyAway: number | null = null;
      let winnerTeamId: string | null =
        homeGoals > awayGoals ? home.id : awayGoals > homeGoals ? away.id : null;

      if (isInternationalKnockoutStage(fix.stageLabel) && homeGoals === awayGoals) {
        decidedByPenalties = true;
        const pRoll = deterministicUnit(seedBase + 71);
        const homeAdvantagePen = (hStr - aStr) * 0.005;
        const homeWinsPen = pRoll < Math.max(0.25, Math.min(0.75, 0.5 + homeAdvantagePen));
        const basePen = 3 + Math.floor(deterministicUnit(seedBase + 79) * 3); // 3..5
        penaltyHome = homeWinsPen ? basePen + 1 : basePen;
        penaltyAway = homeWinsPen ? basePen : basePen + 1;
        winnerTeamId = homeWinsPen ? home.id : away.id;
      }

      const pickScorers = (
        team: NationalTeam,
        count: number,
        offset: number
      ): Array<{ teamId: string; playerId: string; playerName: string; minute: number }> => {
        const squad = team.calledUpPlayerIds
          .map((id) => playerMap.get(id))
          .filter((p): p is Player => Boolean(p));
        const attackers = squad.filter(
          (p) => p.position === 'ST' || p.position === 'LW' || p.position === 'RW' || p.position === 'AM'
        );
        const pool = attackers.length > 0 ? attackers : squad;
        const list: Array<{ teamId: string; playerId: string; playerName: string; minute: number }> = [];
        for (let g = 0; g < count; g++) {
          const chosen =
            pool.length > 0
              ? pool[Math.floor(deterministicUnit(seedBase + offset + g * 13) * pool.length)]
              : undefined;
          if (chosen) {
            goalsDelta.set(chosen.id, (goalsDelta.get(chosen.id) ?? 0) + 1);
            list.push({
              teamId: team.id,
              playerId: chosen.id,
              playerName: chosen.name,
              minute: Math.max(
                4,
                Math.min(89, Math.round(10 + ((g + 1) * 75) / (count + 1) + (r3 - 0.5) * 12))
              ),
            });
          }
        }
        return list;
      };

      const scorers = [
        ...pickScorers(home, homeGoals, 20),
        ...pickScorers(away, awayGoals, 50),
      ].sort((a, b) => a.minute - b.minute);

      const cappedInMatch = new Set<string>();
      for (const tid of [home, away]) {
        for (const pid of tid.calledUpPlayerIds.slice(0, 11)) {
          cappedInMatch.add(pid);
          capsDelta.set(pid, (capsDelta.get(pid) ?? 0) + 1);
          staminaDrain.set(pid, (staminaDrain.get(pid) ?? 0) + 7);
        }
      }
      for (const sc of scorers) {
        if (!cappedInMatch.has(sc.playerId)) {
          cappedInMatch.add(sc.playerId);
          capsDelta.set(sc.playerId, (capsDelta.get(sc.playerId) ?? 0) + 1);
          staminaDrain.set(sc.playerId, (staminaDrain.get(sc.playerId) ?? 0) + 4);
        }
      }

      const importance =
        fix.competitionType === 'world_cup'
          ? 28
          : fix.competitionType === 'continental_cup'
            ? 22
            : fix.competitionType === 'qualifiers'
              ? 16
              : 8;
      const hOutcome =
        winnerTeamId === home.id
          ? 1
          : winnerTeamId === away.id
            ? 0
            : homeGoals > awayGoals
              ? 1
              : homeGoals === awayGoals
                ? 0.5
                : 0;
      const aOutcome = 1 - hOutcome;
      const hExpWin = 1 / (1 + Math.pow(10, (away.rankingPoints - home.rankingPoints) / 400));

      home.rankingPoints = Math.max(
        1100,
        Math.round(home.rankingPoints + importance * (hOutcome - hExpWin))
      );
      away.rankingPoints = Math.max(
        1100,
        Math.round(away.rankingPoints + importance * (aOutcome - (1 - hExpWin)))
      );

      home.fanConfidence = Math.max(
        20,
        Math.min(99, home.fanConfidence + (hOutcome === 1 ? 4 : hOutcome === 0 ? -5 : 0))
      );
      away.fanConfidence = Math.max(
        20,
        Math.min(99, away.fanConfidence + (aOutcome === 1 ? 5 : aOutcome === 0 ? -4 : 1))
      );
      home.federationPressure = Math.max(
        5,
        Math.min(95, home.federationPressure + (hOutcome === 1 ? -4 : hOutcome === 0 ? 7 : 1))
      );
      away.federationPressure = Math.max(
        5,
        Math.min(95, away.federationPressure + (aOutcome === 1 ? -5 : aOutcome === 0 ? 6 : 0))
      );

      const penSuffix = decidedByPenalties ? ` (Pên. ${penaltyHome}x${penaltyAway})` : '';
      const headline = `${fix.competitionName} (${fix.stageLabel}): ${home.shortName} ${homeGoals} x ${awayGoals} ${away.shortName}${penSuffix}`;
      highlights.push(headline);

      if (home.id === state.userNationalTeamId || away.id === state.userNationalTeamId) {
        newNews.unshift({
          id: `news-int-${fix.id}`,
          day: Math.max(state.currentDay, fix.day),
          category: 'selecao',
          title: headline,
          body:
            scorers.length > 0
              ? `Gols de ${scorers.map((s) => `${s.playerName} (${s.minute}')`).join(', ')}. Ranking FIFA atualizado.`
              : decidedByPenalties
                ? `Empate no tempo regulamentar e decisão por pênaltis (${penaltyHome}x${penaltyAway}). Ranking FIFA atualizado.`
                : 'Partida equilibrada na Data FIFA sem gols. Ranking FIFA atualizado.',
          read: false,
        });
      }

      return {
        ...fix,
        played: true,
        homeGoals,
        awayGoals,
        decidedByPenalties,
        penaltyHome,
        penaltyAway,
        winnerTeamId,
        scorers,
      };
    });

    advanceTournamentBracketsAndAwards();
  }

  if (totalPlayedCount === 0 && workingFixtures.length === initialFixtures.length) {
    return { state, playedCount: 0, highlights: [] };
  }

  // Recompute FIFA ranks cleanly sorted by rankingPoints
  const sortedTeams = Array.from(teamMap.values()).sort(
    (a, b) => b.rankingPoints - a.rankingPoints || a.id.localeCompare(b.id)
  );
  sortedTeams.forEach((t, idx) => {
    t.fifaRank = idx + 1;
  });

  // Apply caps/goals/stamina updates onto clubs
  const nextClubs = state.clubs.map((c) => ({
    ...c,
    players: c.players.map((p) => {
      const cAdd = capsDelta.get(p.id) ?? 0;
      const gAdd = goalsDelta.get(p.id) ?? 0;
      const drain = staminaDrain.get(p.id) ?? 0;
      if (!cAdd && !gAdd && !drain) return p;
      return {
        ...p,
        internationalCaps: (p.internationalCaps ?? 0) + cAdd,
        internationalGoals: (p.internationalGoals ?? 0) + gAdd,
        stamina: Math.max(38, p.stamina - drain),
      };
    }),
  }));

  workingFixtures.sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));

  return {
    state: {
      ...state,
      clubs: nextClubs,
      nationalTeams: sortedTeams,
      internationalFixtures: workingFixtures,
      historicalRecords: nextHistoricalRecords.slice(0, 120),
      trophies: nextTrophies,
      worldMemory: nextWorldMemory,
      coachHistory: nextCoachHistory ?? state.coachHistory,
      news: [...newNews, ...state.news].slice(0, 40),
      updatedAt: new Date().toISOString(),
    },
    playedCount: totalPlayedCount,
    highlights,
  };
}

function classifyNationalTeamTier(team: NationalTeam): NationalTeamInvite['tier'] {
  if (team.reputation >= 89) return 'elite';
  if (team.reputation >= 80) return 'intermediaria';
  return 'emergente';
}

function computeCoachMeritMetrics(state: GameState): {
  totalPlayed: number;
  aproveitamentoPct: number;
  titlesCount: number;
  reputation: number;
} {
  let won = 0;
  let drawn = 0;
  let lost = 0;

  // Historical seasons managed by the coach
  for (const s of state.coachHistory?.seasons ?? []) {
    won += s.won;
    drawn += s.drawn;
    lost += s.lost;
  }

  // Current season fixtures played by the user club
  for (const f of state.fixtures) {
    if (!f.played || f.homeGoals === null || f.awayGoals === null) continue;
    if (f.homeClubId === state.userClubId) {
      if (f.homeGoals > f.awayGoals) won += 1;
      else if (f.homeGoals === f.awayGoals) drawn += 1;
      else lost += 1;
    } else if (f.awayClubId === state.userClubId) {
      if (f.awayGoals > f.homeGoals) won += 1;
      else if (f.awayGoals === f.homeGoals) drawn += 1;
      else lost += 1;
    }
  }

  const totalPlayed = won + drawn + lost;
  const aproveitamentoPct =
    totalPlayed > 0 ? Math.round(((won * 3 + drawn) / (totalPlayed * 3)) * 100) : 0;
  const titlesCount = Math.max(state.trophies?.length ?? 0, state.coachHistory?.titles ?? 0);
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const baseRep =
    state.coachHistory?.reputation ??
    Math.round((userClub?.reputation ?? 68) * 0.55 + state.boardConfidence * 0.35 + titlesCount * 6);
  const reputation = Math.min(99, Math.max(40, baseRep + (aproveitamentoPct >= 65 ? 5 : 0)));

  return { totalPlayed, aproveitamentoPct, titlesCount, reputation };
}

/**
 * Evaluates coach merit and gradually generates national team invitations.
 * Early career (few games, no titles) receives no invites; good runs unlock
 * emerging teams, and titles / strong campaigns unlock intermediate and elite teams.
 */
export function evaluateNationalTeamInvites(state: GameState): GameState {
  const existingInvites = (state.nationalTeamInvites ?? []).filter(
    (inv) => inv.expiresDay >= state.currentDay
  );

  // If the coach already manages a national team or there are no national teams, just prune expired invites
  const teams = state.nationalTeams ?? [];
  if (state.userNationalTeamId || teams.length === 0) {
    if (existingInvites.length === (state.nationalTeamInvites ?? []).length) return state;
    return {
      ...state,
      nationalTeamInvites: existingInvites,
      updatedAt: new Date().toISOString(),
    };
  }

  const merit = computeCoachMeritMetrics(state);

  // Career start gate: no national team invites right at the start
  if (merit.totalPlayed < 6 && merit.titlesCount === 0) {
    if (existingInvites.length === (state.nationalTeamInvites ?? []).length) return state;
    return {
      ...state,
      nationalTeamInvites: existingInvites,
      updatedAt: new Date().toISOString(),
    };
  }

  // Keep at most 3 active invites and pace new offers
  if (existingInvites.length >= 3) {
    return existingInvites.length === (state.nationalTeamInvites ?? []).length
      ? state
      : { ...state, nationalTeamInvites: existingInvites, updatedAt: new Date().toISOString() };
  }

  const mostRecentDay = existingInvites.reduce((max, inv) => Math.max(max, inv.day), -99);
  const daysSinceLast = state.currentDay - mostRecentDay;
  if (existingInvites.length > 0 && daysSinceLast < 7) {
    return existingInvites.length === (state.nationalTeamInvites ?? []).length
      ? state
      : { ...state, nationalTeamInvites: existingInvites, updatedAt: new Date().toISOString() };
  }

  const allowedTiers = new Set<NationalTeamInvite['tier']>();
  if ((merit.totalPlayed >= 6 && merit.aproveitamentoPct >= 48) || merit.titlesCount >= 1) {
    allowedTiers.add('emergente');
  }
  if (
    (merit.totalPlayed >= 14 && merit.aproveitamentoPct >= 58) ||
    (merit.titlesCount >= 1 && merit.reputation >= 70)
  ) {
    allowedTiers.add('intermediaria');
  }
  if (
    (merit.titlesCount >= 1 && merit.aproveitamentoPct >= 62 && merit.reputation >= 78) ||
    merit.titlesCount >= 2 ||
    (merit.totalPlayed >= 25 && merit.aproveitamentoPct >= 72 && merit.reputation >= 82)
  ) {
    allowedTiers.add('elite');
  }

  if (allowedTiers.size === 0) {
    return existingInvites.length === (state.nationalTeamInvites ?? []).length
      ? state
      : { ...state, nationalTeamInvites: existingInvites, updatedAt: new Date().toISOString() };
  }

  const alreadyInvitedIds = new Set(existingInvites.map((inv) => inv.nationalTeamId));
  let candidates = teams.filter(
    (t) => !alreadyInvitedIds.has(t.id) && allowedTiers.has(classifyNationalTeamTier(t))
  );

  // If a pack has only high-rep teams and coach unlocked 'emergente', allow the lowest-reputation team as emerging
  if (candidates.length === 0 && allowedTiers.has('emergente')) {
    const lowest = [...teams]
      .filter((t) => !alreadyInvitedIds.has(t.id))
      .sort((a, b) => a.reputation - b.reputation)[0];
    if (lowest) {
      candidates = [lowest];
    }
  }

  if (candidates.length === 0) {
    return existingInvites.length === (state.nationalTeamInvites ?? []).length
      ? state
      : { ...state, nationalTeamInvites: existingInvites, updatedAt: new Date().toISOString() };
  }

  // Deterministic pick weighted toward the highest unlocked tier
  const tierRank = (t: NationalTeamInvite['tier']) =>
    t === 'elite' ? 3 : t === 'intermediaria' ? 2 : 1;
  candidates.sort((a, b) => {
    const diff = tierRank(classifyNationalTeamTier(b)) - tierRank(classifyNationalTeamTier(a));
    if (diff !== 0) return diff;
    return b.reputation - a.reputation;
  });

  const pickIdx = Math.floor(
    deterministicUnit(state.seasonYear * 503 + state.currentDay * 47 + merit.totalPlayed * 13) *
      Math.min(candidates.length, 3)
  );
  const chosen = candidates[pickIdx] ?? candidates[0];
  const tier = allowedTiers.has(classifyNationalTeamTier(chosen))
    ? classifyNationalTeamTier(chosen)
    : 'emergente';

  const reason =
    tier === 'elite'
      ? `Campanha de alto nível (${merit.aproveitamentoPct}% de aproveitamento${merit.titlesCount > 0 ? ` e ${merit.titlesCount} título(s)` : ''}) chamou a atenção da federação.`
      : tier === 'intermediaria'
        ? `Regularidade em ${merit.totalPlayed} jogos (${merit.aproveitamentoPct}% de aproveitamento) colocou seu nome na lista prioritária.`
        : `Bom início de trabalho (${merit.totalPlayed} partidas, ${merit.aproveitamentoPct}% de aproveitamento) abriu portas no cenário internacional.`;

  const newInvite: NationalTeamInvite = {
    id: `nt-inv-${chosen.id}-s${state.seasonYear}-d${state.currentDay}`,
    nationalTeamId: chosen.id,
    teamName: chosen.name,
    shortName: chosen.shortName,
    tier,
    reason,
    day: state.currentDay,
    expiresDay: state.currentDay + 21,
  };

  const inviteNews: NewsItem = {
    id: `news-nt-inv-${chosen.id}-s${state.seasonYear}-d${state.currentDay}`,
    day: state.currentDay,
    category: 'selecao',
    title: `Convite Internacional: ${chosen.name} procura ${state.coach.name}!`,
    body: `${reason} Você pode aceitar o cargo em dupla função ou recusar na aba Seleções.`,
    read: false,
  };

  return {
    ...state,
    nationalTeamInvites: [newInvite, ...existingInvites].slice(0, 3),
    news: [inviteNews, ...state.news].slice(0, 40),
    updatedAt: new Date().toISOString(),
  };
}

export function acceptNationalTeamInvite(
  state: GameState,
  inviteId: string
): { state: GameState; message: string; error?: string } {
  const invites = state.nationalTeamInvites ?? [];
  const invite = invites.find((inv) => inv.id === inviteId);
  if (!invite) {
    return { state, message: '', error: 'Convite de seleção não encontrado ou expirado.' };
  }

  const teams = state.nationalTeams ?? [];
  const targetTeam = teams.find((t) => t.id === invite.nationalTeamId);
  if (!targetTeam) {
    return { state, message: '', error: 'Seleção correspondente não encontrada.' };
  }

  const nextTeams = teams.map((t) =>
    t.id === targetTeam.id ? { ...t, coachName: state.coach.name } : t
  );

  const message = `${state.coach.name} aceitou o convite e assumiu o comando da ${targetTeam.name}!`;
  const newsItem: NewsItem = {
    id: `news-nt-accept-${targetTeam.id}-d${state.currentDay}`,
    day: state.currentDay,
    category: 'selecao',
    title: `Oficial! ${state.coach.name} é o novo técnico da ${targetTeam.name}`,
    body: `Após destaque no futebol de clubes, ${state.coach.name} assume a ${targetTeam.name} (${targetTeam.shortName}) em dupla função para as próximas Datas FIFA.`,
    read: false,
  };

  return {
    message,
    state: {
      ...state,
      careerMode: state.careerMode === 'national' ? 'national' : 'dual',
      userNationalTeamId: targetTeam.id,
      nationalTeams: nextTeams,
      nationalTeamInvites: [],
      news: [newsItem, ...state.news].slice(0, 40),
      lastAiReasons: [message],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function declineNationalTeamInvite(state: GameState, inviteId: string): GameState {
  const invites = state.nationalTeamInvites ?? [];
  const target = invites.find((inv) => inv.id === inviteId);
  if (!target) return state;

  return {
    ...state,
    nationalTeamInvites: invites.filter((inv) => inv.id !== inviteId),
    lastAiReasons: [`Convite da ${target.teamName} recusado para manter foco no clube.`],
    updatedAt: new Date().toISOString(),
  };
}
