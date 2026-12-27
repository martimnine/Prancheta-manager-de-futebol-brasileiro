import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../seed/clubs';
import type { ClubSeed, CompetitionSeed, DataPack, PlayerSeed, StaffSeed } from './types';
import type { PlayerPosition, StaffRole } from '../../game/types';

export const FICTIONAL_DATAPACK_ID = 'prancheta-fictional-2026';

export const STANDARD_SENIOR_SQUAD_POSITIONS: PlayerPosition[] = [
  'GK', 'GK', 'GK',
  'LB', 'CB', 'CB', 'CB', 'CB', 'RB', 'LB',
  'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'AM',
  'LW', 'LW', 'RW', 'RW', 'ST', 'ST',
];

const FIRST_NAMES = [
  'Lucas', 'Matheus', 'Gabriel', 'Rafael', 'Bruno', 'Felipe', 'Gustavo', 'Rodrigo',
  'Thiago', 'Leonardo', 'Diego', 'Danilo', 'Henrique', 'Caio', 'Igor', 'Vinícius',
  'Pedro', 'João', 'Eduardo', 'Marcelo', 'André', 'Cauã', 'Murilo', 'Enzo',
  'Breno', 'Nicolas', 'Arthur', 'Fernando', 'Guilherme', 'Samuel', 'Vítor', 'Renan',
  'Luan', 'Yuri', 'Otávio', 'Heitor', 'Ruan', 'Kauan', 'Sávio', 'Wallace',
];

const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha',
  'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Barros', 'Freitas', 'Barbosa', 'Cardoso',
  'Teixeira', 'Correia', 'Dias', 'Moreira', 'Nogueira', 'Campos', 'Farias', 'Pinto',
  'Batista', 'Machado', 'Vieira', 'Cavalcanti', 'Lopes', 'Rezende', 'Peixoto', 'Borges',
];

function createSeedRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pickUniqueName(rng: () => number, used: Set<string>, fallbackId: string): string {
  for (let i = 0; i < 30; i++) {
    const f = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
    const l = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
    const candidate = `${f} ${l}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return `Atleta ${fallbackId}`;
}

/**
 * Builds a complete, validated DataPack using purely fictional Brazilian clubs,
 * named fictional squads (23 senior + 5 youth each), free agents, and staff.
 */
export function buildFictionalDataPack(
  seed = 2026,
  options?: { includeLowerDivisions?: boolean }
): DataPack {
  const rng = createSeedRng(seed);
  const usedNames = new Set<string>();
  const activeLeagues = options?.includeLowerDivisions
    ? LEAGUE_TEMPLATES
    : LEAGUE_TEMPLATES.filter((l) => l.tier <= 2);
  const activeLeagueIds = new Set(activeLeagues.map((l) => l.id));

  const clubs: ClubSeed[] = CLUB_TEMPLATES.filter((tpl) => activeLeagueIds.has(tpl.leagueId)).map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    shortName: tpl.shortName,
    city: tpl.city,
    state: tpl.state,
    country: tpl.country,
    stadium: tpl.stadium,
    stadiumCapacity: tpl.stadiumCapacity,
    colors: tpl.colors,
    badgePattern: tpl.badgePattern ?? 'vertical',
    badgeShape: tpl.badgeShape ?? 'cut_corner',
    tier: tpl.tier ?? (tpl.reputation >= 78 ? 'grande' : tpl.reputation >= 71 ? 'medio' : 'pequeno'),
    reputation: tpl.reputation,
    fanBase: tpl.fanBase,
    budget: tpl.budget,
    competitionId: tpl.leagueId,
    leagueId: tpl.leagueId,
    preferredFormation: tpl.formation,
    coachProfile: tpl.tier === 'grande' ? 'ofensivo' : tpl.tier === 'pequeno' ? 'formador' : 'equilibrado',
  }));

  const players: PlayerSeed[] = [];
  const staff: StaffSeed[] = [];
  const staffRoles: StaffRole[] = ['auxiliar', 'preparador', 'goleiros', 'olheiro', 'base'];

  for (const club of clubs) {
    const baseTarget = club.reputation - 8;
    STANDARD_SENIOR_SQUAD_POSITIONS.forEach((pos, idx) => {
      const variance = Math.floor(rng() * 9) - 4;
      const overall = Math.max(60, Math.min(89, (idx < 11 ? baseTarget + 2 : baseTarget - 3) + variance));
      const age = Math.max(19, Math.min(34, 19 + Math.floor(rng() * 14)));
      players.push({
        id: `${club.id}-p${idx + 1}`,
        name: pickUniqueName(rng, usedNames, `${club.id}-p${idx + 1}`),
        age,
        nationality: rng() > 0.85 ? 'Argentina' : 'Brasil',
        position: pos,
        overall,
        potential: Math.min(93, overall + (age <= 22 ? 8 : 2)),
        clubId: club.id,
        status: 'active',
        isYouthProspect: false,
      });
    });

    (['GK', 'CB', 'CM', 'LW', 'ST'] as PlayerPosition[]).forEach((pos, idx) => {
      const overall = Math.max(54, Math.min(72, baseTarget - 12 + Math.floor(rng() * 6) - 3));
      players.push({
        id: `${club.id}-y${idx + 1}`,
        name: pickUniqueName(rng, usedNames, `${club.id}-y${idx + 1}`),
        age: 16 + Math.floor(rng() * 4),
        nationality: 'Brasil',
        position: pos,
        overall,
        potential: Math.min(91, overall + 14),
        clubId: club.id,
        status: 'active',
        isYouthProspect: true,
      });
    });

    staffRoles.forEach((role, rIdx) => {
      staff.push({
        id: `${club.id}-st-${rIdx + 1}`,
        name: pickUniqueName(rng, usedNames, `${club.id}-st-${rIdx + 1}`),
        role,
        rating: Math.max(60, Math.min(90, club.reputation - 4 + Math.floor(rng() * 9) - 4)),
        clubId: club.id,
      });
    });
  }

  // Named Free Agents
  const faPositions: PlayerPosition[] = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
  for (let i = 0; i < 24; i++) {
    const pos = faPositions[i % faPositions.length];
    const overall = 68 + Math.floor(rng() * 10);
    players.push({
      id: `fa-${i + 1}`,
      name: pickUniqueName(rng, usedNames, `fa-${i + 1}`),
      age: 20 + Math.floor(rng() * 12),
      nationality: rng() > 0.8 ? 'Uruguai' : 'Brasil',
      position: pos,
      overall,
      potential: Math.min(88, overall + 4),
      clubId: null,
      status: 'free_agent',
    });
  }

  // Staff Market
  for (let i = 0; i < 12; i++) {
    staff.push({
      id: `stm-${i + 1}`,
      name: pickUniqueName(rng, usedNames, `stm-${i + 1}`),
      role: staffRoles[i % staffRoles.length],
      rating: 68 + (i % 4) * 5,
      clubId: null,
    });
  }

  const presentTiers = new Set(activeLeagues.map((l) => l.tier));
  const competitions: CompetitionSeed[] = activeLeagues.map((lt) => ({
    id: lt.id,
    name: lt.name,
    shortName: lt.shortName,
    type: 'league',
    tier: lt.tier,
    season: 2026,
    clubIds: clubs.filter((c) => c.competitionId === lt.id).map((c) => c.id),
    rules: {
      rounds: (lt.clubCount - 1) * 2,
      homeAndAway: true,
      promotedCount: presentTiers.has((lt.tier - 1) as 1 | 2 | 3 | 4) ? 4 : 0,
      relegatedCount: presentTiers.has((lt.tier + 1) as 1 | 2 | 3 | 4) ? 4 : 0,
      tiebreakers: ['points', 'won', 'goalDiff', 'goalsFor', 'h2h'],
    },
    prizeTable:
      lt.tier === 1
        ? { '1': 18_000_000, '2': 14_500_000, '3': 12_000_000, '4': 10_000_000 }
        : lt.tier === 2
          ? { '1': 7_500_000, '2': 6_000_000, '3': 5_000_000, '4': 4_200_000 }
          : lt.tier === 3
            ? { '1': 2_800_000, '2': 2_200_000, '3': 1_750_000, '4': 1_400_000 }
            : { '1': 1_200_000, '2': 950_000, '3': 750_000, '4': 600_000 },
  }));

  return {
    id: FICTIONAL_DATAPACK_ID,
    name: 'Universo Fictício Prancheta 2026',
    profile: 'fictional',
    season: 2026,
    source: 'Prancheta Built-in Original Seed',
    version: '2.0',
    clubs,
    players,
    staff,
    competitions,
    historicalRecords: [],
  };
}
