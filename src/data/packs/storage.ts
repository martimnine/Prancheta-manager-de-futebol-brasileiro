import {
  ACTIVE_DATAPROFILE_STORAGE_KEY,
  PRIVATE_DATAPACK_STORAGE_KEY,
} from '../../game/constants';
import type { RegionId } from '../../game/types';
import { buildFictionalDataPack } from './fictionalPack';
import { buildPrivateRealBlueprintPack } from './privateRealCatalog';
import type { DataPack, DataProfileId } from './types';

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
  } catch {
    // ignore storage errors
  }
  return 'fictional';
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
  return !pack.region || pack.region === region || pack.region === 'mundo';
}

/**
 * Lê as edições privadas e migra, na primeira leitura, o pacote do slot legado.
 * O slot antigo só é removido depois que a cópia para a nova chave foi gravada.
 */
function readPrivateDataPacks(): DataPack[] {
  if (isStorePublicBuild()) return [];

  let packs: DataPack[] = [];
  try {
    const raw = window.localStorage.getItem(PRIVATE_DATAPACKS_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) packs = parsed.filter(isUsablePrivatePack);
    }
  } catch {
    // Recover from the legacy slot below when possible.
  }

  let legacyPack: DataPack | null = null;
  let legacyRaw: string | null = null;
  try {
    legacyRaw = window.localStorage.getItem(PRIVATE_DATAPACK_STORAGE_KEY);
    if (legacyRaw) {
      const parsed: unknown = JSON.parse(legacyRaw);
      if (isUsablePrivatePack(parsed)) legacyPack = parsed;
    }
  } catch {
    // Ignore malformed legacy data and fall back to the built-in private blueprint.
  }

  let migrated = false;
  if (legacyPack && !packs.some((pack) => privatePackIdentity(pack) === privatePackIdentity(legacyPack!))) {
    packs.push(legacyPack);
    migrated = true;
  }

  if (legacyPack && legacyRaw) {
    try {
      if (migrated) {
        window.localStorage.setItem(PRIVATE_DATAPACKS_STORAGE_KEY, JSON.stringify(packs));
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
    } catch {
      // Keep returning the in-memory merged list if storage is unavailable or full.
    }
  }

  return packs;
}

function getActivePrivatePackIdentity(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_PRIVATE_DATAPACK_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getBuiltInPrivatePack(region: RegionId): DataPack {
  return buildPrivateRealBlueprintPack(region, 2026);
}

export function loadPrivateDataPack(region: RegionId = 'brasil'): DataPack {
  if (isStorePublicBuild()) {
    return buildFictionalDataPack(2026);
  }

  const packs = readPrivateDataPacks();
  const activeIdentity = getActivePrivatePackIdentity();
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

  const built = getBuiltInPrivatePack(region);
  if (activeIdentity === privatePackIdentity(built)) return built;
  const cacheKey = `${region}:builtin:${built.id}`;
  const cached = privatePackCache.get(cacheKey);
  if (cached) return cached;
  privatePackCache.set(cacheKey, built);
  return built;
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
    return buildFictionalDataPack(2026);
  }
  if (getActiveDataProfile() === 'private-real') {
    return loadPrivateDataPack(region);
  }
  return buildFictionalDataPack(2026);
}

export function listAvailablePacksForProfile(
  profile: DataProfileId,
  region: RegionId
): DataPack[] {
  if (isStorePublicBuild() || profile === 'fictional') {
    return [buildFictionalDataPack(2026)];
  }

  const available = new Map<string, DataPack>();
  const builtin = getBuiltInPrivatePack(region);
  available.set(privatePackIdentity(builtin), builtin);
  for (const pack of readPrivateDataPacks()) {
    if (isAvailableInRegion(pack, region)) {
      available.set(privatePackIdentity(pack), pack);
    }
  }
  return [...available.values()].sort((a, b) => b.season - a.season || a.name.localeCompare(b.name));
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
