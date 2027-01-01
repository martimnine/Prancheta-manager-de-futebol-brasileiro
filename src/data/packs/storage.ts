import {
  ACTIVE_DATAPROFILE_STORAGE_KEY,
  PRIVATE_DATAPACK_STORAGE_KEY,
} from '../../game/constants';
import type { RegionId } from '../../game/types';
import { buildFictionalDataPack } from './fictionalPack';
import { buildFictional2027DataPack } from './fictionalWorld2027';
import { buildPrivateRealBlueprintPack } from './privateRealCatalog';
import privateRealWorld2027_1 from './privateRealWorld2027_1.json';
import type { DataPack, DataProfileId } from './types';

const BUILT_IN_PRIVATE_WORLD_2027_1 = privateRealWorld2027_1 as DataPack;
const RETIRED_PRIVATE_2027_IDENTITY = 'private-real-world-2027-europe-south-america::2027';
const PRIVATE_REGION_NAMES: Record<RegionId, string> = {
  brasil: 'Brasil',
  america_sul: 'América do Sul',
  europa: 'Europa Elite',
  mundo: 'Mundo Completo',
};

const PRIVATE_DATAPACKS_STORAGE_KEY = `${PRIVATE_DATAPACK_STORAGE_KEY}:editions:v1`;
const ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY = `${PRIVATE_DATAPACK_STORAGE_KEY}:active:v1`;

function isNativeCapacitorRuntime(): boolean {
  try {
    const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    return typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Distribuição pública (Steam / Google Play / APK).
 * Trava o universo fictício quando:
 * - `VITE_STORE_PUBLIC_BUILD=true`
 * - o bundle foi gerado com `vite build --mode store`
 * - o app roda nativo no Capacitor (APK Android)
 */
export function isStorePublicBuild(): boolean {
  if (isNativeCapacitorRuntime()) {
    return true;
  }
  const viteEnv = (import.meta as { env?: Record<string, string | boolean | undefined> })?.env;
  if (viteEnv?.MODE === 'store') {
    return true;
  }
  if (viteEnv?.VITE_STORE_PUBLIC_BUILD === 'true' || viteEnv?.VITE_STORE_PUBLIC_BUILD === true) {
    return true;
  }
  if (typeof process !== 'undefined' && process.env?.VITE_STORE_PUBLIC_BUILD === 'true') {
    return true;
  }
  return false;
}

export function getActiveDataProfile(): DataProfileId {
  if (isStorePublicBuild()) {
    return 'fictional';
  }
  try {
    const raw = window.localStorage.getItem(ACTIVE_DATAPROFILE_STORAGE_KEY);
    if (raw === 'private-real') {
      return 'private-real';
    }
    if (raw === 'fictional') {
      return 'fictional';
    }
    if (raw === null) {
      window.localStorage.setItem(ACTIVE_DATAPROFILE_STORAGE_KEY, 'private-real');
    }
  } catch {
    // ignore storage errors
  }
  return 'private-real';
}

export function setActiveDataProfile(profile: DataProfileId): void {
  const effectiveProfile: DataProfileId = isStorePublicBuild() ? 'fictional' : profile;
  try {
    window.localStorage.setItem(ACTIVE_DATAPROFILE_STORAGE_KEY, effectiveProfile);
  } catch {
    // ignore
  }
}

const privatePackCache = new Map<string, DataPack>();
const builtIn2026PackCache = new Map<RegionId, DataPack>();
let cachedStoredPacksRaw: string | null | undefined = undefined;
let cachedStoredPacksLegacyRaw: string | null | undefined = undefined;
let cachedStoredPacksList: DataPack[] = [];

function privatePackIdentity(pack: Pick<DataPack, 'id' | 'season'>): string {
  return `${pack.id}::${pack.season}`;
}

function isUsablePrivatePack(value: unknown): value is DataPack {
  if (!value || typeof value !== 'object') return false;
  const pack = value as Partial<DataPack>;
  return Boolean(
    pack.profile === 'private-real' &&
      typeof pack.id === 'string' &&
      pack.id.length > 0 &&
      typeof pack.name === 'string' &&
      Number.isFinite(pack.season) &&
      Array.isArray(pack.clubs) &&
      pack.clubs.length > 0 &&
      Array.isArray(pack.competitions) &&
      pack.competitions.length > 0
  );
}

function isAvailableInRegion(pack: DataPack, region: RegionId): boolean {
  if (pack.id === 'private-real-world-2027-europe-south-america' && pack.season === 2027) {
    return false;
  }
  return pack.region ? pack.region === region : region === 'mundo';
}

/**
 * Lê as edições privadas e migra, na primeira leitura, o pacote do slot legado.
 * O slot antigo só é removido depois que a cópia para a nova chave foi gravada.
 */
function readPrivateDataPacks(): DataPack[] {
  if (isStorePublicBuild()) return [];

  let raw: string | null = null;
  let legacyRaw: string | null = null;
  try {
    raw = window.localStorage.getItem(PRIVATE_DATAPACKS_STORAGE_KEY);
    legacyRaw = window.localStorage.getItem(PRIVATE_DATAPACK_STORAGE_KEY);
  } catch {
    return [];
  }

  if (raw === cachedStoredPacksRaw && legacyRaw === cachedStoredPacksLegacyRaw) {
    return cachedStoredPacksList;
  }

  let packs: DataPack[] = [];
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) packs = parsed.filter(isUsablePrivatePack);
    } catch {
      // Recover from the legacy slot below when possible.
    }
  }

  let legacyPack: DataPack | null = null;
  if (legacyRaw) {
    try {
      const parsed: unknown = JSON.parse(legacyRaw);
      if (isUsablePrivatePack(parsed)) legacyPack = parsed;
    } catch {
      // Ignore malformed legacy data and fall back to the built-in private blueprint.
    }
  }

  let migrated = false;
  if (legacyPack && !packs.some((pack) => privatePackIdentity(pack) === privatePackIdentity(legacyPack!))) {
    packs.push(legacyPack);
    migrated = true;
  }

  if (legacyPack && legacyRaw) {
    try {
      if (migrated) {
        const serialized = JSON.stringify(packs);
        window.localStorage.setItem(PRIVATE_DATAPACKS_STORAGE_KEY, serialized);
        raw = serialized;
      }
      const activeIdentity = window.localStorage.getItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY);
      if (!activeIdentity) {
        window.localStorage.setItem(
          ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY,
          privatePackIdentity(legacyPack)
        );
      }
      // The new registry now contains the legacy pack; removing the duplicate is safe.
      window.localStorage.removeItem(PRIVATE_DATAPACK_STORAGE_KEY);
      legacyRaw = null;
    } catch {
      // Keep returning the in-memory merged list if storage is unavailable or full.
    }
  }

  cachedStoredPacksRaw = raw;
  cachedStoredPacksLegacyRaw = legacyRaw;
  cachedStoredPacksList = packs;
  return packs;
}

function getActivePrivatePackIdentity(): string | null {
  let identity: string | null;
  try {
    identity = window.localStorage.getItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY);
  } catch {
    return privatePackIdentity(BUILT_IN_PRIVATE_WORLD_2027_1);
  }

  const masterIdentity = privatePackIdentity(BUILT_IN_PRIVATE_WORLD_2027_1);
  const archived2026Identities = new Set<RegionId>(['brasil', 'america_sul', 'europa', 'mundo']);
  const builtIn2026Identity = [...archived2026Identities].some(
    (region) => identity === `private-real-${region}-2026::2026`
  );
  if (identity && identity !== RETIRED_PRIVATE_2027_IDENTITY && !builtIn2026Identity) {
    return identity;
  }
  try {
    window.localStorage.setItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY, masterIdentity);
  } catch {
    // Use the corrected identity in memory even if the preference cannot be persisted.
  }
  return masterIdentity;
}

function getBuiltInPrivatePack(region: RegionId): DataPack {
  const cached = builtIn2026PackCache.get(region);
  if (cached) return cached;
  const built = buildPrivateRealBlueprintPack(region, 2026);
  builtIn2026PackCache.set(region, built);
  return built;
}

function buildBuiltInPrivate2027Pack(region: RegionId): DataPack {
  const cacheKey = `builtin:${BUILT_IN_PRIVATE_WORLD_2027_1.id}:${region}`;
  const cached = privatePackCache.get(cacheKey);
  if (cached) return cached;

  const blueprint = getBuiltInPrivatePack(region);
  const regionalCompetitionIds = new Set(
    blueprint.competitions.map((competition) => competition.id.replace('2026', '2027'))
  );
  const regionalClubs = BUILT_IN_PRIVATE_WORLD_2027_1.clubs.filter((club) =>
    regionalCompetitionIds.has(club.competitionId)
  );
  const allowedClubIds = new Set(regionalClubs.map((club) => club.id));
  const updatedClubIds = new Set(
    BUILT_IN_PRIVATE_WORLD_2027_1.players
      .filter((player) => player.id.startsWith('2027-pl-') && player.clubId)
      .map((player) => player.clubId as string)
  );
  const competitions = BUILT_IN_PRIVATE_WORLD_2027_1.competitions
    .filter((competition) => regionalCompetitionIds.has(competition.id))
    .map((competition) => ({ ...competition }));
  const players = [
    ...blueprint.players.filter(
      (player) =>
        (!player.clubId || allowedClubIds.has(player.clubId)) &&
        !(player.clubId && updatedClubIds.has(player.clubId) && !player.isYouthProspect)
    ),
    ...BUILT_IN_PRIVATE_WORLD_2027_1.players.filter(
      (player) =>
        player.id.startsWith('2027-pl-') &&
        Boolean(player.clubId) &&
        allowedClubIds.has(player.clubId as string)
    ),
  ];

  const projected: DataPack = {
    ...BUILT_IN_PRIVATE_WORLD_2027_1,
    name: `Base Real Privada · ${PRIVATE_REGION_NAMES[region]} (2027.1)`,
    region,
    clubs: regionalClubs,
    players,
    staff: blueprint.staff,
    competitions,
    nationalTeams: blueprint.nationalTeams,
  };
  privatePackCache.set(cacheKey, projected);
  return projected;
}

function getBuiltInPrivatePacks(region: RegionId): DataPack[] {
  const pack2027 = buildBuiltInPrivate2027Pack(region);
  return isAvailableInRegion(pack2027, region) ? [pack2027] : [];
}

export function loadPrivateDataPack(region: RegionId = 'brasil'): DataPack {
  if (isStorePublicBuild()) {
    return buildFictional2027DataPack(region);
  }

  // Garante migração legada antes de resolver a identidade ativa (O(1) via memoização de raw string)
  const packs = readPrivateDataPacks();
  const activeIdentity = getActivePrivatePackIdentity();
  const masterIdentity = privatePackIdentity(BUILT_IN_PRIVATE_WORLD_2027_1);

  // Fast-path O(1): evita parse redundante ou geração 2026 quando a base padrão 2027.1 está ativa
  if (activeIdentity === masterIdentity) {
    const override = packs.find(
      (pack) => privatePackIdentity(pack) === activeIdentity && isAvailableInRegion(pack, region)
    );
    return override ?? buildBuiltInPrivate2027Pack(region);
  }

  const selected = packs.find(
    (pack) => privatePackIdentity(pack) === activeIdentity && isAvailableInRegion(pack, region)
  );
  if (selected) {
    const cacheKey = `${region}:${privatePackIdentity(selected)}:${selected.players.length}`;
    const cached = privatePackCache.get(cacheKey);
    if (cached) return cached;
    privatePackCache.set(cacheKey, selected);
    return selected;
  }

  const builtInSelected = getBuiltInPrivatePacks(region).find(
    (pack) => privatePackIdentity(pack) === activeIdentity
  );
  if (builtInSelected) {
    return builtInSelected;
  }

  return buildBuiltInPrivate2027Pack(region);
}

export function hasCustomUploadedPrivatePack(id?: string, season?: number): boolean {
  if (isStorePublicBuild()) {
    return false;
  }
  const packs = readPrivateDataPacks();
  if (id === undefined) return packs.length > 0;
  return packs.some((pack) => pack.id === id && (season === undefined || pack.season === season));
}

export function savePrivateDataPack(pack: DataPack): void {
  privatePackCache.clear();
  if (isStorePublicBuild()) {
    setActiveDataProfile('fictional');
    return;
  }
  if (!isUsablePrivatePack(pack)) return;

  try {
    const packs = readPrivateDataPacks();
    const identity = privatePackIdentity(pack);
    const existingIndex = packs.findIndex((candidate) => privatePackIdentity(candidate) === identity);
    if (existingIndex >= 0) packs[existingIndex] = pack;
    else packs.push(pack);
    window.localStorage.setItem(PRIVATE_DATAPACKS_STORAGE_KEY, JSON.stringify(packs));
    window.localStorage.setItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY, identity);
    window.localStorage.setItem(ACTIVE_DATAPROFILE_STORAGE_KEY, 'private-real');
    window.localStorage.removeItem(PRIVATE_DATAPACK_STORAGE_KEY);
  } catch {
    // ignore storage errors; do not disturb existing save data
  }
}

/** Ativa uma edição já listada sem alterar o conteúdo de nenhum pacote ou carreira salva. */
export function setActivePrivateDataPack(id: string, season: number): void {
  if (isStorePublicBuild()) {
    setActiveDataProfile('fictional');
    return;
  }
  try {
    window.localStorage.setItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY, `${id}::${season}`);
    window.localStorage.setItem(ACTIVE_DATAPROFILE_STORAGE_KEY, 'private-real');
    privatePackCache.clear();
  } catch {
    // ignore storage errors
  }
}

export function clearPrivateDataPack(id?: string, season?: number): void {
  privatePackCache.clear();
  try {
    if (id === undefined) {
      window.localStorage.removeItem(PRIVATE_DATAPACKS_STORAGE_KEY);
      window.localStorage.removeItem(PRIVATE_DATAPACK_STORAGE_KEY);
      window.localStorage.removeItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY);
    } else {
      const packs = readPrivateDataPacks().filter(
        (pack) => !(pack.id === id && (season === undefined || pack.season === season))
      );
      window.localStorage.setItem(PRIVATE_DATAPACKS_STORAGE_KEY, JSON.stringify(packs));
      if (getActivePrivatePackIdentity() === `${id}::${season}` || season === undefined) {
        const replacement = packs[packs.length - 1];
        if (replacement) {
          window.localStorage.setItem(
            ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY,
            privatePackIdentity(replacement)
          );
        } else {
          window.localStorage.removeItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY);
        }
      }
      const legacyRaw = window.localStorage.getItem(PRIVATE_DATAPACK_STORAGE_KEY);
      if (legacyRaw) {
        try {
          const legacy = JSON.parse(legacyRaw) as DataPack;
          if (legacy.id === id && (season === undefined || legacy.season === season)) {
            window.localStorage.removeItem(PRIVATE_DATAPACK_STORAGE_KEY);
          }
        } catch {
          // Keep malformed legacy data untouched.
        }
      }
    }
    window.localStorage.setItem(ACTIVE_DATAPROFILE_STORAGE_KEY, 'fictional');
  } catch {
    // ignore
  }
}

export function getActiveDataPack(region: RegionId = 'brasil'): DataPack {
  if (isStorePublicBuild()) {
    return buildFictional2027DataPack(region);
  }
  if (getActiveDataProfile() === 'private-real') {
    return loadPrivateDataPack(region);
  }
  return buildFictional2027DataPack(region);
}

export function listAvailablePacksForProfile(
  profile: DataProfileId,
  region: RegionId
): DataPack[] {
  if (isStorePublicBuild() || profile === 'fictional') {
    return [buildFictional2027DataPack(region)];
  }

  const available = new Map<string, DataPack>();
  for (const pack of getBuiltInPrivatePacks(region)) {
    if (pack.season !== 2026) {
      available.set(privatePackIdentity(pack), pack);
    }
  }
  for (const pack of readPrivateDataPacks()) {
    if (pack.season !== 2026 && isAvailableInRegion(pack, region)) {
      available.set(privatePackIdentity(pack), pack);
    }
  }
  return [...available.values()].sort((a, b) => b.season - a.season || a.name.localeCompare(b.name));
}

/** Exports a neutral 2027.1 starter template for user-owned or licensed data. */
export function buildSamplePrivateDataPackTemplate2027(): string {
  const competitionId = 'starter27-comp-01';
  const clubIds = Array.from({ length: 4 }, (_, index) => `starter27-club-${String(index + 1).padStart(2, '0')}`);
  const colors = [
    { primary: '#2A6F97', secondary: '#184E77', accent: '#F6BD60' },
    { primary: '#588157', secondary: '#344E41', accent: '#DAD7CD' },
    { primary: '#9D4EDD', secondary: '#5A189A', accent: '#E0AAFF' },
    { primary: '#D1495B', secondary: '#7B2D26', accent: '#F4D35E' },
  ];
  const clubs: DataPack['clubs'] = clubIds.map((id, index) => ({
    id,
    name: `Clube Modelo ${index + 1}`,
    shortName: `MOD${index + 1}`,
    city: `Cidade Modelo ${index + 1}`,
    state: 'XX',
    country: 'Brasil',
    stadium: `Estádio Modelo ${index + 1}`,
    stadiumCapacity: 24000 + index * 2000,
    colors: colors[index],
    badgePattern: 'vertical',
    badgeShape: 'cut_corner',
    tier: 'medio',
    reputation: 60 + index,
    fanBase: 55 + index,
    budget: 12_000_000 + index * 1_000_000,
    weeklyWageBudget: 180_000 + index * 10_000,
    competitionId,
    leagueId: competitionId,
  }));
  const positions = ['GK', 'CB', 'CM', 'ST'] as const;
  const players: DataPack['players'] = clubs.flatMap((club, clubIndex) =>
    positions.map((position, playerIndex) => ({
      id: `starter27-player-${String(clubIndex + 1).padStart(2, '0')}-${String(playerIndex + 1).padStart(2, '0')}`,
      name: `Atleta Modelo ${clubIndex + 1}-${playerIndex + 1}`,
      shortName: `A. Modelo ${clubIndex + 1}-${playerIndex + 1}`,
      age: 20 + playerIndex,
      nationality: 'Brasil',
      position,
      overall: 60 + playerIndex,
      potential: 70 + playerIndex,
      clubId: club.id,
      shirtNumber: playerIndex + 1,
    }))
  );
  const template: DataPack = {
    id: 'modelo-datapack-2027-1',
    name: 'Modelo de Base Própria 2027.1',
    profile: 'private-real',
    season: 2027,
    region: 'brasil',
    version: '2027.1',
    source: 'Modelo demonstrativo preenchível pelo usuário',
    licenseNote:
      'Registros de exemplo fictícios. Substitua por dados que você tenha direito de usar e redistribuir.',
    clubs,
    players,
    staff: [],
    competitions: [
      {
        id: competitionId,
        name: 'Liga Modelo 2027',
        shortName: 'Liga Modelo',
        type: 'league',
        tier: 1,
        season: 2027,
        clubIds,
        rules: { rounds: 6, homeAndAway: true, relegatedCount: 0 },
        prizeTable: { '1': 2_000_000, '2': 1_000_000, '3': 500_000 },
      },
    ],
  };
  return JSON.stringify(template, null, 2);
}

/**
 * Exports a clean JSON template structured for private user imports (uses fictional placeholders).
 */
export function buildSamplePrivateDataPackTemplate(): string {
  const sample = buildFictionalDataPack(2026);
  const template: DataPack = {
    ...sample,
    id: 'meu-pacote-privado-2026',
    name: 'Minha Base Privada 2026',
    profile: 'private-real',
    source: 'Importação local privada do usuário',
    clubs: sample.clubs.slice(0, 4),
    players: sample.players.filter(
      (p) => p.clubId === null || sample.clubs.slice(0, 4).some((c) => c.id === p.clubId)
    ),
    staff: sample.staff.filter(
      (s) => !s.clubId || sample.clubs.slice(0, 4).some((c) => c.id === s.clubId)
    ),
    competitions: [
      {
        ...sample.competitions[0],
        name: 'Liga Privada Principal 2026',
        shortName: 'Liga A',
        clubIds: sample.clubs.slice(0, 4).map((c) => c.id),
      },
    ],
  };
  return JSON.stringify(template, null, 2);
}
