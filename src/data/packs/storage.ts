import {
  ACTIVE_DATAPROFILE_STORAGE_KEY,
  PRIVATE_DATAPACK_STORAGE_KEY,
} from '../../game/constants';
import type { RegionId } from '../../game/types';
import { buildFictionalDataPack } from './fictionalPack';
import { buildPrivateRealBlueprintPack } from './privateRealCatalog';
import type { DataPack, DataProfileId } from './types';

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

export function loadPrivateDataPack(region: RegionId = 'brasil'): DataPack {
  if (isStorePublicBuild()) {
    return buildFictionalDataPack(2026);
  }
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PRIVATE_DATAPACK_STORAGE_KEY);
  } catch {
    raw = null;
  }
  const cacheKey = `${region}:${raw ? raw.length : 'builtin'}`;
  const cached = privatePackCache.get(cacheKey);
  if (cached) {
    return cached;
  }
  try {
    if (raw) {
      const parsed = JSON.parse(raw) as DataPack;
      if (
        parsed &&
        parsed.profile === 'private-real' &&
        Array.isArray(parsed.clubs) &&
        parsed.clubs.length > 0 &&
        Array.isArray(parsed.competitions) &&
        parsed.competitions.length > 0
      ) {
        if (!region || !parsed.region || parsed.region === region || parsed.region === 'mundo') {
          privatePackCache.set(cacheKey, parsed);
          return parsed;
        }
      }
    }
  } catch {
    // fallback to built-in local private blueprint
  }
  const built = buildPrivateRealBlueprintPack(region, 2026);
  privatePackCache.set(cacheKey, built);
  return built;
}

export function hasCustomUploadedPrivatePack(): boolean {
  if (isStorePublicBuild()) {
    return false;
  }
  try {
    const raw = window.localStorage.getItem(PRIVATE_DATAPACK_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as DataPack;
    return Boolean(parsed && parsed.profile === 'private-real');
  } catch {
    return false;
  }
}

export function savePrivateDataPack(pack: DataPack): void {
  privatePackCache.clear();
  if (isStorePublicBuild()) {
    setActiveDataProfile('fictional');
    return;
  }
  try {
    window.localStorage.setItem(PRIVATE_DATAPACK_STORAGE_KEY, JSON.stringify(pack));
    window.localStorage.setItem(ACTIVE_DATAPROFILE_STORAGE_KEY, 'private-real');
  } catch {
    // ignore
  }
}

export function clearPrivateDataPack(): void {
  privatePackCache.clear();
  try {
    window.localStorage.removeItem(PRIVATE_DATAPACK_STORAGE_KEY);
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
    const priv = loadPrivateDataPack(region);
    if (priv) return priv;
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
  const uploaded = (() => {
    try {
      const raw = window.localStorage.getItem(PRIVATE_DATAPACK_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DataPack;
      return parsed && parsed.profile === 'private-real' ? parsed : null;
    } catch {
      return null;
    }
  })();

  const builtin = buildPrivateRealBlueprintPack(region, 2026);
  if (uploaded && uploaded.id !== builtin.id) {
    return [uploaded, builtin];
  }
  return [builtin];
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

