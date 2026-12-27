import {
  DEFAULT_DRIVE_FOLDER_ID,
  loadAssetOverrides,
  saveCachedAssetDataUrl,
  saveDriveSyncMeta,
  savePrivateAssetManifest,
} from './assetCache';
import {
  buildDefaultClubAliases,
  detectVariants,
  inferAssetCategory,
  isSupportedAssetMime,
  matchAssetToEntity,
  normalizeAssetKey,
} from './normalizer';
import type { AssetEntityAlias, AssetManifestEntry } from './types';

interface DriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  md5Checksum?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

interface DriveListResponse {
  files?: DriveApiFile[];
  nextPageToken?: string;
}

export interface DriveImportProgress {
  scannedFolders: number;
  foundFiles: number;
  cachedImages: number;
  skippedByQuota?: number;
  quotaBytesUsed?: number;
  currentPath: string;
}

export interface DriveImportLimits {
  maxFolders?: number;
  maxCachedImages?: number;
  maxBlobBytes?: number;
}

const FOLDER_MIME = 'application/vnd.google-apps.folder';

export function extractDriveFolderId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return DEFAULT_DRIVE_FOLDER_ID;
  const folderMatch = trimmed.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) return idMatch[1];
  return trimmed;
}

async function listDriveFolderPage(
  folderId: string,
  accessToken: string,
  pageToken?: string
): Promise<DriveListResponse> {
  const params = new URLSearchParams({
    q: `'${folderId}' in parents and trashed = false`,
    fields:
      'nextPageToken, files(id, name, mimeType, size, md5Checksum, imageMediaMetadata(width, height))',
    pageSize: '250',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  if (pageToken) params.set('pageToken', pageToken);

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    throw new Error('AUTH_401');
  }
  if (!res.ok) {
    throw new Error(`Erro ao listar pasta do Google Drive (HTTP ${res.status}).`);
  }
  return (await res.json()) as DriveListResponse;
}

async function fetchDriveBlobAsDataUrl(
  fileId: string,
  accessToken: string,
  maxBlobBytes: number
): Promise<{ dataUrl: string; size: number } | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size > maxBlobBytes) return null;
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    return dataUrl ? { dataUrl, size: blob.size } : null;
  } catch {
    return null;
  }
}

export async function syncGoogleDriveLibrary(options: {
  accessToken: string;
  folderInput?: string;
  accountEmail?: string;
  aliases?: AssetEntityAlias[];
  maxFolders?: number;
  maxCachedImages?: number;
  maxBlobBytes?: number;
  onProgress?: (progress: DriveImportProgress) => void;
}): Promise<AssetManifestEntry[]> {
  const rootFolderId = extractDriveFolderId(options.folderInput ?? DEFAULT_DRIVE_FOLDER_ID);
  const aliases = options.aliases ?? buildDefaultClubAliases();
  const overrides = loadAssetOverrides();
  const maxFolders = options.maxFolders ?? 500;
  const maxCachedImages = options.maxCachedImages ?? 400;
  const maxBlobBytes = options.maxBlobBytes ?? 8 * 1024 * 1024;

  const queue: Array<{ id: string; path: string }> = [{ id: rootFolderId, path: 'Google Drive' }];
  const visitedFolders = new Set<string>();
  const seenHashes = new Set<string>();
  const entries: AssetManifestEntry[] = [];

  let scannedFolders = 0;
  let cachedImages = 0;
  let skippedByQuota = 0;
  let quotaBytesUsed = 0;

  while (queue.length > 0 && scannedFolders < maxFolders) {
    const folder = queue.shift()!;
    if (visitedFolders.has(folder.id)) continue;
    visitedFolders.add(folder.id);
    scannedFolders += 1;

    let pageToken: string | undefined;
    do {
      const page = await listDriveFolderPage(folder.id, options.accessToken, pageToken);
      const files = page.files ?? [];
      for (const file of files) {
        if (file.mimeType === FOLDER_MIME) {
          queue.push({ id: file.id, path: `${folder.path}/${file.name}` });
          continue;
        }

        const normalizedKey = normalizeAssetKey(file.name);
        const hash = file.md5Checksum ?? `${file.id}-${file.size ?? '0'}`;
        const isDuplicate = seenHashes.has(hash);
        seenHashes.add(hash);

        const supported = isSupportedAssetMime(file.mimeType, file.name);
        const inferred = inferAssetCategory(file.name, folder.path, file.mimeType);
        const matched = matchAssetToEntity(
          {
            originalName: file.name,
            normalizedKey,
            category: inferred.category,
            entityType: inferred.entityType,
          },
          aliases,
          overrides
        );

        let cachedBlobKey: string | undefined;
        if (supported && !isDuplicate && file.mimeType.startsWith('image/')) {
          if (cachedImages < maxCachedImages) {
            const fetched = await fetchDriveBlobAsDataUrl(file.id, options.accessToken, maxBlobBytes);
            if (fetched) {
              cachedBlobKey = `drive-blob-${file.id}`;
              await saveCachedAssetDataUrl(cachedBlobKey, fetched.dataUrl);
              cachedImages += 1;
              quotaBytesUsed += fetched.size;
            } else {
              skippedByQuota += 1;
            }
          } else {
            skippedByQuota += 1;
          }
        }

        const width = file.imageMediaMetadata?.width;
        const height = file.imageMediaMetadata?.height;
        const aspectRatio = width && height ? `${width}:${height}` : undefined;

        entries.push({
          id: `drive-${file.id}`,
          originalName: file.name,
          normalizedKey,
          driveFileId: file.id,
          drivePath: `${folder.path}/${file.name}`,
          cachedBlobKey,
          mimeType: file.mimeType,
          fileSize: Number(file.size ?? 0),
          width,
          height,
          aspectRatio,
          hash,
          category: matched.category,
          entityType: matched.entityType,
          entityId: matched.entityId,
          entityKey: matched.entityId,
          candidateEntityIds: matched.candidateEntityIds,
          variants: detectVariants(file.name, folder.path),
          origin: 'google-drive',
          profile: 'private-real',
          license: 'private-drive',
          author: options.accountEmail ?? 'Google Drive Privado',
          sourceUrl: `https://drive.google.com/file/d/${file.id}/view`,
          importStatus: !supported ? 'incompatible' : isDuplicate ? 'duplicate' : 'imported',
          usageStatus: matched.usageStatus,
          notes: matched.notes,
        });
      }

      options.onProgress?.({
        scannedFolders,
        foundFiles: entries.length,
        cachedImages,
        skippedByQuota,
        quotaBytesUsed,
        currentPath: folder.path,
      });

      pageToken = page.nextPageToken;
    } while (pageToken);
  }

  savePrivateAssetManifest(entries);
  saveDriveSyncMeta({
    folderId: rootFolderId,
    lastSyncedAt: new Date().toISOString(),
    accountEmail: options.accountEmail,
    totalFilesFound: entries.length,
  });

  return entries;
}

export function reindexPrivateManifest(
  existingEntries: AssetManifestEntry[],
  aliases?: AssetEntityAlias[]
): AssetManifestEntry[] {
  const effectiveAliases = aliases ?? buildDefaultClubAliases();
  const overrides = loadAssetOverrides();
  const updated = existingEntries.map((entry) => {
    const matched = matchAssetToEntity(entry, effectiveAliases, overrides);
    return {
      ...entry,
      category: matched.category,
      entityType: matched.entityType,
      entityId: matched.entityId,
      entityKey: matched.entityId,
      candidateEntityIds: matched.candidateEntityIds,
      usageStatus: matched.usageStatus,
      notes: matched.notes,
    };
  });
  savePrivateAssetManifest(updated);
  return updated;
}
