import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../seed/clubs';
import type { ClubSeed, CompetitionSeed, DataPack, PlayerSeed, StaffSeed } from './types';
import type { PlayerPosition, StaffRole } from '../../game/types';
import { pickUniqueBrazilianName } from '../../game/nameGenerator';
import { reserveAllPrivateRealCatalogNames } from './privateRealCatalog';
import {
  STANDARD_SENIOR_SQUAD_POSITIONS,
  STANDARD_YOUTH_SQUAD_POSITIONS,
  buildPlayableSeedStats,
  generatedSeniorAge,
  generatedYouthAge,
  nationalityForClub,
  pickClubPlayerName,
  seniorOverallBand,
  youthOverallBand,
  type ClubSquadIdentity,
} from '../../game/squadPopulation';

export const FICTIONAL_DATAPACK_ID = 'prancheta-fictional-2026';

export { STANDARD_SENIOR_SQUAD_POSITIONS };

function createSeedRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pickUniqueName(rng: () => number, used: Set<string>, fallbackId: string): string {
  return pickUniqueBrazilianName(rng, used, fallbackId);
}

function toClubIdentity(club: ClubSeed): ClubSquadIdentity {
  return {
    id: club.id,
    name: club.name,
    shortName: club.shortName,
    city: club.city,
    state: club.state,
    country: club.country,
    reputation: club.reputation,
    youthStrength: club.youthStrength,
    formation: club.preferredFormation,
    coachProfile: club.coachProfile,
  };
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
  const usedNames = reserveAllPrivateRealCatalogNames(new Set<string>());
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
    youthStrength: tpl.reputation >= 80 ? 86 : tpl.reputation >= 70 ? 74 : 68,
  }));

  const players: PlayerSeed[] = [];
  const staff: StaffSeed[] = [];
  const staffRoles: StaffRole[] = ['auxiliar', 'preparador', 'goleiros', 'olheiro', 'base'];

  for (const club of clubs) {
    const identity = toClubIdentity(club);
    STANDARD_SENIOR_SQUAD_POSITIONS.forEach((pos, idx) => {
      const band = seniorOverallBand(identity, idx < 11);
      const variance = Math.floor(rng() * 9) - 4;
      const overall = Math.max(band.min, Math.min(band.max, band.target + variance));
      const age = generatedSeniorAge(identity, rng);
      const id = `${club.id}-p${idx + 1}`;
      const stats = buildPlayableSeedStats({
        id,
        position: pos,
        overall,
        age,
        club: identity,
      });
      players.push({
        id,
        name: pickClubPlayerName(rng, usedNames, id, identity, pos, false),
        age,
        nationality: nationalityForClub(identity, rng),
        position: pos,
        overall,
        potential: stats.potential,
        attributes: stats.attributes,
        weeklyWage: stats.weeklyWage,
        marketValue: stats.marketValue,
        contractYears: stats.contractYears,
        preferredFoot: stats.preferredFoot,
        secondaryPositions: stats.secondaryPositions,
        clubId: club.id,
        status: 'active',
        isYouthProspect: false,
        shirtNumber: idx + 1,
      });
    });

    STANDARD_YOUTH_SQUAD_POSITIONS.forEach((pos, idx) => {
      const band = youthOverallBand(identity);
      const overall = Math.max(band.min, Math.min(band.max, band.target + Math.floor(rng() * 6) - 3));
      const age = generatedYouthAge(rng);
      const id = `${club.id}-y${idx + 1}`;
      const stats = buildPlayableSeedStats({
        id,
        position: pos,
        overall,
        age,
        isYouth: true,
        club: identity,
      });
      players.push({
        id,
        name: pickClubPlayerName(rng, usedNames, id, identity, pos, true),
        age,
        nationality: 'Brasil',
        position: pos,
        overall,
        potential: Math.min(91, Math.max(stats.potential, overall + 12)),
        attributes: stats.attributes,
        weeklyWage: stats.weeklyWage,
        marketValue: stats.marketValue,
        contractYears: stats.contractYears,
        preferredFoot: stats.preferredFoot,
        secondaryPositions: stats.secondaryPositions,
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
    const age = 20 + Math.floor(rng() * 12);
    const id = `fa-${i + 1}`;
    const stats = buildPlayableSeedStats({ id, position: pos, overall, age });
    players.push({
      id,
      name: pickUniqueName(rng, usedNames, id),
      age,
      nationality: rng() > 0.8 ? 'Uruguai' : 'Brasil',
      position: pos,
      overall,
      potential: Math.min(88, stats.potential),
      attributes: stats.attributes,
      weeklyWage: stats.weeklyWage,
      marketValue: stats.marketValue,
      contractYears: stats.contractYears,
      preferredFoot: stats.preferredFoot,
      secondaryPositions: stats.secondaryPositions,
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
