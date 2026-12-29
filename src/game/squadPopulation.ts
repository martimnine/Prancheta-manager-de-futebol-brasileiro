import { pickUniqueClubPlayerName, type PlayerNameFlavor } from './nameGenerator';
import type { Player, PlayerAttributes, PlayerPosition } from './types';

export const STANDARD_SENIOR_SQUAD_POSITIONS: PlayerPosition[] = [
  'GK', 'GK', 'GK',
  'LB', 'CB', 'CB', 'CB', 'CB', 'RB', 'LB',
  'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'AM',
  'LW', 'LW', 'RW', 'RW', 'ST', 'ST',
];

export const STANDARD_YOUTH_SQUAD_POSITIONS: PlayerPosition[] = ['GK', 'CB', 'CM', 'LW', 'ST'];

export const SENIOR_SQUAD_SIZE = 23;
export const YOUTH_SQUAD_SIZE = 5;
export const MIN_GOALKEEPERS = 3;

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

export interface ClubSquadIdentity {
  id?: string;
  name?: string;
  shortName?: string;
  city?: string;
  state?: string;
  country?: string;
  reputation: number;
  youthStrength?: number;
  formation?: string;
  coachProfile?: string;
}

export interface PlayableSeedStats {
  attributes: PlayerAttributes;
  contractYears: number;
  weeklyWage: number;
  marketValue: number;
  preferredFoot: Player['preferredFoot'];
  secondaryPositions: PlayerPosition[];
  potential: number;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function hashStringToUint32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function clubNameFlavor(
  club: Pick<ClubSquadIdentity, 'country' | 'state' | 'city'>,
  position: PlayerPosition,
  youth = false
): PlayerNameFlavor {
  return {
    country: club.country ?? 'Brasil',
    state: club.state,
    city: club.city,
    position,
    youth,
  };
}

export function pickClubPlayerName(
  rng: () => number,
  usedNames: Set<string>,
  seedKey: string,
  club: Pick<ClubSquadIdentity, 'country' | 'state' | 'city'>,
  position: PlayerPosition,
  youth = false
): string {
  return pickUniqueClubPlayerName(rng, usedNames, seedKey, clubNameFlavor(club, position, youth));
}

export function missingSeniorPositions(existing: PlayerPosition[]): PlayerPosition[] {
  const needed = [...STANDARD_SENIOR_SQUAD_POSITIONS];
  for (const pos of existing) {
    const idx = needed.indexOf(pos);
    if (idx >= 0) needed.splice(idx, 1);
  }
  return needed;
}

export function nextYouthPosition(existingCount: number): PlayerPosition {
  return STANDARD_YOUTH_SQUAD_POSITIONS[existingCount % STANDARD_YOUTH_SQUAD_POSITIONS.length];
}

export function seniorOverallBand(club: ClubSquadIdentity, starter: boolean): { min: number; max: number; target: number } {
  const reputation = club.reputation;
  const target = starter ? reputation - 6 : reputation - 12;
  const floor = reputation < 62 ? 50 : reputation < 72 ? 56 : 60;
  return {
    min: floor,
    max: Math.min(92, reputation + 4),
    target: clamp(target, floor, Math.min(90, reputation + 2)),
  };
}

export function youthOverallBand(club: ClubSquadIdentity): { min: number; max: number; target: number } {
  const youthBoost = Math.round(((club.youthStrength ?? club.reputation) - 70) * 0.12);
  const target = club.reputation - 16 + youthBoost;
  return {
    min: 48,
    max: 74,
    target: clamp(target, 48, 74),
  };
}

export function generatedSeniorAge(club: ClubSquadIdentity, rng: () => number): number {
  if (club.reputation >= 82) return clamp(20 + rng() * 13, 20, 33);
  if (club.reputation < 64) return clamp(21 + rng() * 15, 21, 36);
  return clamp(19 + rng() * 15, 19, 34);
}

export function generatedYouthAge(rng: () => number): number {
  return clamp(16 + rng() * 4, 16, 19);
}

export function contractYearsForAge(age: number, isYouth: boolean, rng: () => number): number {
  if (isYouth) return 3;
  if (age >= 35) return 1;
  if (age >= 32) return clamp(1 + rng() * 2, 1, 2);
  if (age <= 21) return clamp(3 + rng() * 2, 3, 5);
  return clamp(1 + rng() * 4, 1, 5);
}

export function marketValueFor(overall: number, age: number): number {
  const ratingBase = Math.max(1, overall - 42);
  return Math.max(25_000, Math.round((ratingBase ** 2.32) * 900 * (age <= 23 ? 1.28 : 0.92)));
}

export function weeklyWageFor(marketValue: number, isYouth: boolean): number {
  return Math.round(marketValue * 0.0052 + (isYouth ? 1800 : 4800));
}

export function preferredFootFor(position: PlayerPosition, rng: () => number): Player['preferredFoot'] {
  if (position === 'LB' || position === 'LW') return rng() > 0.28 ? 'left' : 'right';
  if (position === 'RB' || position === 'RW') return rng() > 0.78 ? 'left' : 'right';
  if (rng() > 0.9) return 'both';
  return rng() > 0.74 ? 'left' : 'right';
}

export function secondaryPositionsFor(position: PlayerPosition, rng: () => number): PlayerPosition[] {
  const pool = SECONDARY_MAP[position];
  if (pool.length === 0) return [];
  if (rng() > 0.32) return [pool[0]];
  if (pool.length > 1 && rng() > 0.55) return [pool[1]];
  return [];
}

export function buildPositionAttributes(
  position: PlayerPosition,
  overall: number,
  age: number,
  rng: () => number,
  club?: ClubSquadIdentity
): PlayerAttributes {
  const group =
    position === 'GK' ? 'GK' : position === 'CB' || position === 'LB' || position === 'RB' ? 'DEF' : position === 'DM' || position === 'CM' || position === 'AM' ? 'MID' : 'FWD';
  const attackBias = club?.coachProfile === 'ofensivo' || club?.formation === '4-3-3' || club?.formation === '3-4-3' ? 1 : 0;
  const youthBias = (club?.youthStrength ?? 0) >= 86 && age <= 23 ? 1 : 0;

  const pac = clamp(
    overall + (position === 'LW' || position === 'RW' || position === 'LB' || position === 'RB' ? 5 : group === 'FWD' ? 3 : -2) + attackBias + (rng() * 8 - 4),
    42,
    96
  );
  const sho = clamp(
    overall + (position === 'ST' ? 7 : group === 'FWD' ? 4 : group === 'MID' ? 0 : -15) + attackBias + (rng() * 8 - 4),
    32,
    96
  );
  const pas = clamp(
    overall + (group === 'MID' ? 6 : position === 'LB' || position === 'RB' ? 2 : -3) + youthBias + (rng() * 8 - 4),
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
  const vis = clamp(overall + (position === 'AM' || position === 'CM' ? 6 : -3) + youthBias + (rng() * 8 - 4), 40, 95);
  const dec = clamp(overall + (age >= 26 ? 4 : -2) + (rng() * 8 - 4), 42, 95);
  const ldr = clamp(overall + (age >= 27 ? 6 : -8) + (rng() * 10 - 5), 35, 95);
  const gk = position === 'GK' ? clamp(overall + (rng() * 6 - 2), 55, 95) : clamp(18 + rng() * 12, 12, 35);

  return {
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
    crossing: clamp(
      overall + (position === 'LB' || position === 'RB' || position === 'LW' || position === 'RW' ? 6 : group === 'MID' ? 2 : -10) + (rng() * 8 - 4),
      35,
      96
    ),
    longShot: clamp(
      overall + (position === 'CM' || position === 'AM' || position === 'ST' ? 4 : -8) + (rng() * 8 - 4),
      32,
      95
    ),
    firstTouch: clamp((pas + dri) / 2 + (rng() * 6 - 3), 40, 96),
    movement: clamp((pac + dec) / 2 + (group === 'FWD' ? 4 : 0) + (rng() * 6 - 3), 40, 96),
    staminaAttr: clamp((phy + pac) / 2 + (rng() * 8 - 4), 45, 97),
    heading: clamp(overall + (position === 'CB' || position === 'ST' ? 7 : -6) + (rng() * 8 - 4), 34, 96),
    marking: clamp(
      overall + (position === 'CB' || position === 'DM' || position === 'LB' || position === 'RB' ? 6 : -16) + (rng() * 8 - 4),
      28,
      96
    ),
  };
}

export function buildPlayableSeedStats(params: {
  id: string;
  position: PlayerPosition;
  overall: number;
  age: number;
  isYouth?: boolean;
  potential?: number;
  club?: ClubSquadIdentity;
}): PlayableSeedStats {
  const rng = createSeededRng(hashStringToUint32(`stats:${params.id}`));
  const isYouth = Boolean(params.isYouth);
  const potential = clamp(
    params.potential ??
      params.overall + (params.age <= 21 ? 6 + Math.floor(rng() * 6) : params.age <= 24 ? 2 + Math.floor(rng() * 4) : 1),
    params.overall,
    96
  );
  const attributes = buildPositionAttributes(params.position, params.overall, params.age, rng, params.club);
  const marketValue = marketValueFor(params.overall, params.age);
  return {
    attributes,
    contractYears: contractYearsForAge(params.age, isYouth, rng),
    weeklyWage: weeklyWageFor(marketValue, isYouth),
    marketValue,
    preferredFoot: preferredFootFor(params.position, rng),
    secondaryPositions: secondaryPositionsFor(params.position, rng),
    potential,
  };
}

export function nationalityForClub(club: ClubSquadIdentity, rng: () => number): string {
  const country = club.country ?? 'Brasil';
  if (country === 'Brasil') {
    const neighbors = ['Argentina', 'Uruguai', 'Colômbia', 'Paraguai'];
    return rng() > 0.86 ? neighbors[Math.floor(rng() * neighbors.length)] : 'Brasil';
  }
  return rng() > 0.82 ? (rng() > 0.5 ? 'Brasil' : 'Argentina') : country;
}

export function isValidContractYears(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

export function isPlayableAttribute(value: number | undefined, min: number, max: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}
