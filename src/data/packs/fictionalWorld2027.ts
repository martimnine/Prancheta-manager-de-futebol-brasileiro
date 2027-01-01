import type { RegionId } from '../../game/types';
import type { DataPack } from './types';
import fictionalWorld2027Json from './fictionalWorld2027.json';

const WORLD_2027 = fictionalWorld2027Json as DataPack;

const WORLD_2027_CLUB_BY_ID = new Map(WORLD_2027.clubs.map((club) => [club.id, club]));

export function getFictional2027ClubById(clubId: string) {
  return WORLD_2027_CLUB_BY_ID.get(clubId);
}

export function needsLegacyFictionalClubRepair(club: {
  id?: string;
  name?: string;
  shortName?: string;
  city?: string;
  state?: string;
  stadium?: string;
}): boolean {
  if (!club.id || !WORLD_2027_CLUB_BY_ID.has(club.id)) return false;
  const name = String(club.name ?? '');
  const shortName = String(club.shortName ?? '');
  const city = String(club.city ?? '');
  const stadium = String(club.stadium ?? '');
  return (
    /n[ãa]o informad/i.test(`${name} ${city} ${stadium}`) ||
    /\s\d+$/.test(name) ||
    /^FIC/i.test(shortName) ||
    /\d/.test(shortName) ||
    club.state === '—' ||
    /^(Laranja e preto|Azul e Branco|Rubro-Branco|Dourado e verde|Verde e dourado) de /i.test(name)
  );
}

const REGION_NAMES: Record<RegionId, string> = {
  brasil: 'Brasil',
  america_sul: 'América do Sul',
  europa: 'Europa Elite',
  mundo: 'Mundo Completo',
};

// The source order is fixed by scripts/generate-fictional-2027-pack.py:
// Brazil A–D, Argentina, South America continental, then the five European leagues.
const REGION_COMPETITION_IDS: Record<RegionId, readonly string[]> = {
  brasil: ['fic27-comp-01', 'fic27-comp-02', 'fic27-comp-03', 'fic27-comp-04'],
  america_sul: ['fic27-comp-01', 'fic27-comp-05', 'fic27-comp-06'],
  europa: ['fic27-comp-07', 'fic27-comp-08', 'fic27-comp-09', 'fic27-comp-10', 'fic27-comp-11'],
  mundo: WORLD_2027.competitions.map((competition) => competition.id),
};

const REGION_COUNTRIES: Record<RegionId, ReadonlySet<string>> = {
  brasil: new Set(['Brasil']),
  america_sul: new Set(['Brasil', 'Argentina', 'Uruguai', 'Chile', 'Colômbia', 'Equador', 'Paraguai']),
  europa: new Set([
    'Inglaterra', 'Espanha', 'Itália', 'Alemanha', 'França', 'Portugal',
    'Países Baixos', 'Bélgica', 'Dinamarca', 'Suíça', 'Áustria', 'Suécia', 'Croácia', 'Polônia',
  ]),
  mundo: new Set(WORLD_2027.clubs.map((club) => club.country)),
};

const ADDED_NATIONAL_TEAM_COUNTRIES = new Set([
  'Países Baixos', 'Paraguai', 'Bélgica', 'Dinamarca', 'Senegal', 'Suíça',
  'Áustria', 'Estados Unidos', 'Suécia', 'Croácia', 'Polônia',
]);

function hasApprovedNationalTeamCoverage(country: string, players: DataPack['players']): boolean {
  const nationals = players.filter((player) => player.nationality === country);
  const countIn = (positions: readonly string[]) =>
    nationals.filter((player) => positions.includes(player.position)).length;

  // Mirror the approval gate (23 total; GK 2, DEF 6, MID 5, FWD 4) for added teams only.
  return nationals.length >= 23
    && countIn(['GK']) >= 2
    && countIn(['CB', 'LB', 'RB']) >= 6
    && countIn(['CM', 'DM', 'AM']) >= 5
    && countIn(['ST', 'LW', 'RW']) >= 4;
}

export const FICTIONAL_WORLD_2027_COUNTS: Record<RegionId, { clubs: number; competitions: number }> = {
  brasil: { clubs: 118, competitions: 4 },
  america_sul: { clubs: 56, competitions: 3 },
  europa: { clubs: 96, competitions: 5 },
  mundo: { clubs: 250, competitions: 11 },
};

const FICTIONAL_2027_REGION_CACHE = new Map<RegionId, DataPack>();

export function buildFictional2027DataPack(region: RegionId): DataPack {
  const cached = FICTIONAL_2027_REGION_CACHE.get(region);
  if (cached) return cached;
  const competitionIds = new Set(REGION_COMPETITION_IDS[region]);
  const competitions = WORLD_2027.competitions.filter((competition) => competitionIds.has(competition.id));
  const allowedClubIds = new Set(competitions.flatMap((competition) => competition.clubIds ?? []));
  const clubs = WORLD_2027.clubs
    .filter((club) => allowedClubIds.has(club.id))
    .map((club) => ({
      ...club,
      rivalries: (club.rivalries ?? []).filter((rivalId) => allowedClubIds.has(rivalId)),
    }));
  const allowedCountries = REGION_COUNTRIES[region];
  const players = WORLD_2027.players.filter((player) =>
    player.clubId
      ? allowedClubIds.has(player.clubId)
      : region === 'mundo' || allowedCountries.has(player.nationality)
  );
  const staff = WORLD_2027.staff.filter((member) =>
    member.clubId
      ? allowedClubIds.has(member.clubId)
      : region === 'mundo'
  );
  const nationalTeams = (WORLD_2027.nationalTeams ?? []).filter((team) => {
    if (region === 'mundo') return true;
    if (!allowedCountries.has(team.country)) return false;
    return !ADDED_NATIONAL_TEAM_COUNTRIES.has(team.country)
      || hasApprovedNationalTeamCoverage(team.country, players);
  });

  const built: DataPack = {
    ...WORLD_2027,
    id: `prancheta-fictional-2027-${region}`,
    name: `Universo Fictício Prancheta 2027 · ${REGION_NAMES[region]}`,
    profile: 'fictional',
    season: 2027,
    region,
    version: '2027.1',
    clubs,
    players,
    staff,
    competitions,
    nationalTeams,
    historicalRecords: [],
  };
  FICTIONAL_2027_REGION_CACHE.set(region, built);
  return built;
}
