import type { DataProfileId } from '../data/packs/types';
import { filterManifestByProfile } from './normalizer';
import type { AssetAuditReport, AssetManifestEntry, AssetOverrideRule } from './types';
import { WORKSPACE_ASSET_MANIFEST } from './workspaceCatalog';

export const DEFAULT_DRIVE_FOLDER_ID = '1SXdnV97JoQCmBjUHhJUpNyTMc1udvdvR';

const PRIVATE_MANIFEST_KEY = 'prancheta_drive_manifest_v1';
const OVERRIDES_KEY = 'prancheta_asset_overrides_v1';
const DRIVE_META_KEY = 'prancheta_drive_meta_v1';
const IDB_NAME = 'prancheta-assets-v1';
const IDB_STORE = 'blobs';

const memoryBlobUrlCache = new Map<string, string>();
let memoryPrivateManifest: AssetManifestEntry[] | null = null;
let memoryOverrides: Record<string, AssetOverrideRule> | null = null;

export interface DriveSyncMeta {
  folderId: string;
  lastSyncedAt?: string;
  accountEmail?: string;
  totalFilesFound: number;
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function openAssetsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCachedAssetDataUrl(key: string, dataUrl: string): Promise<void> {
  memoryBlobUrlCache.set(key, dataUrl);
  const db = await openAssetsDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadCachedAssetDataUrl(key: string): Promise<string | null> {
  const cached = memoryBlobUrlCache.get(key);
  if (cached) return cached;
  const db = await openAssetsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = typeof req.result === 'string' ? req.result : null;
        if (val) memoryBlobUrlCache.set(key, val);
        resolve(val);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getMemoryCachedAssetUrl(key?: string): string | undefined {
  if (!key) return undefined;
  return memoryBlobUrlCache.get(key);
}

export async function hydratePrivateAssetBlobs(): Promise<void> {
  const entries = loadPrivateAssetManifest();
  for (const entry of entries) {
    if (entry.cachedBlobKey && !memoryBlobUrlCache.has(entry.cachedBlobKey)) {
      await loadCachedAssetDataUrl(entry.cachedBlobKey);
    }
  }
}

export function loadPrivateAssetManifest(): AssetManifestEntry[] {
  if (memoryPrivateManifest) return memoryPrivateManifest;
  if (!hasLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(PRIVATE_MANIFEST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AssetManifestEntry[];
    memoryPrivateManifest = Array.isArray(parsed) ? parsed : [];
    return memoryPrivateManifest;
  } catch {
    return [];
  }
}

export function savePrivateAssetManifest(entries: AssetManifestEntry[]): void {
  memoryPrivateManifest = entries;
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(PRIVATE_MANIFEST_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPrivateAssetManifest(): void {
  memoryPrivateManifest = [];
  memoryBlobUrlCache.clear();
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(PRIVATE_MANIFEST_KEY);
      window.localStorage.removeItem(DRIVE_META_KEY);
    } catch {
      // Ignore
    }
  }
}

export function loadDriveSyncMeta(): DriveSyncMeta {
  if (!hasLocalStorage()) {
    return { folderId: DEFAULT_DRIVE_FOLDER_ID, totalFilesFound: 0 };
  }
  try {
    const raw = window.localStorage.getItem(DRIVE_META_KEY);
    if (!raw) return { folderId: DEFAULT_DRIVE_FOLDER_ID, totalFilesFound: 0 };
    return {
      folderId: DEFAULT_DRIVE_FOLDER_ID,
      totalFilesFound: 0,
      ...(JSON.parse(raw) as Partial<DriveSyncMeta>),
    };
  } catch {
    return { folderId: DEFAULT_DRIVE_FOLDER_ID, totalFilesFound: 0 };
  }
}

export function saveDriveSyncMeta(meta: DriveSyncMeta): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(DRIVE_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore
  }
}

export function loadAssetOverrides(): Record<string, AssetOverrideRule> {
  if (memoryOverrides) return memoryOverrides;
  if (!hasLocalStorage()) return {};
  try {
    const raw = window.localStorage.getItem(OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, AssetOverrideRule>;
    memoryOverrides = parsed && typeof parsed === 'object' ? parsed : {};
    return memoryOverrides;
  } catch {
    return {};
  }
}

export function saveAssetOverride(rule: AssetOverrideRule): Record<string, AssetOverrideRule> {
  const current = { ...loadAssetOverrides(), [rule.originalName]: rule };
  memoryOverrides = current;
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(current));
    } catch {
      // Ignore
    }
  }
  return current;
}

export function removeAssetOverride(originalName: string): Record<string, AssetOverrideRule> {
  const current = { ...loadAssetOverrides() };
  delete current[originalName];
  memoryOverrides = current;
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(current));
    } catch {
      // Ignore
    }
  }
  return current;
}

export function getCombinedAssetManifest(profile: DataProfileId): AssetManifestEntry[] {
  const all = [...WORKSPACE_ASSET_MANIFEST, ...loadPrivateAssetManifest()];
  return filterManifestByProfile(all, profile);
}

export function getCoachPortraitAssets(profile: DataProfileId): AssetManifestEntry[] {
  return getCombinedAssetManifest(profile).filter(
    (entry) =>
      entry.importStatus === 'imported' &&
      (entry.category === 'coach-portrait' || entry.category === 'coach-avatar') &&
      entry.mimeType.startsWith('image/')
  );
}

export function resolveEntityAssetUrl(
  profile: DataProfileId,
  entityId: string,
  category: AssetManifestEntry['category']
): string | undefined {
  const manifest = getCombinedAssetManifest(profile);
  const match = manifest.find(
    (e) =>
      e.importStatus === 'imported' &&
      e.entityId === entityId &&
      e.category === category
  );
  if (!match) return undefined;
  return getMemoryCachedAssetUrl(match.cachedBlobKey) ?? match.localPath;
}

export function computeAssetAuditReport(
  profile: DataProfileId,
  driveConnected: boolean,
  totalEntitiesCount = 32,
  brokenCount = 0
): AssetAuditReport {
  const entries = getCombinedAssetManifest(profile);
  const meta = loadDriveSyncMeta();
  const matchedEntities = new Set(entries.map((e) => e.entityId).filter(Boolean));
  return {
    profile,
    driveConnected,
    driveFolderId: meta.folderId,
    lastSyncedAt: meta.lastSyncedAt,
    totalFound: entries.length,
    importedCount: entries.filter((e) => e.importStatus === 'imported').length,
    usedCount: entries.filter((e) => e.usageStatus === 'used').length,
    unusedCount: entries.filter((e) => e.usageStatus === 'unused').length,
    duplicateCount: entries.filter((e) => e.importStatus === 'duplicate').length,
    unmatchedCount: entries.filter((e) => e.usageStatus === 'unmatched').length,
    ambiguousCount: entries.filter((e) => e.usageStatus === 'ambiguous').length,
    incompatibleCount: entries.filter((e) => e.importStatus === 'incompatible').length,
    brokenCount,
    htmlScreensCount: entries.filter(
      (e) => e.category === 'html-screen' || e.category === 'html-component'
    ).length,
    fontsCount: entries.filter((e) => e.category === 'font').length,
    entitiesWithoutAsset: Math.max(0, totalEntitiesCount - matchedEntities.size),
  };
}
