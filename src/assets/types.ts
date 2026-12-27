import type { DataProfileId } from '../data/packs/types';

export type AssetCategory =
  | 'coach-avatar'
  | 'coach-portrait'
  | 'club-crest'
  | 'club-kit'
  | 'player-photo'
  | 'staff-photo'
  | 'stadium'
  | 'background'
  | 'logo'
  | 'icon'
  | 'html-screen'
  | 'html-component'
  | 'font'
  | 'texture'
  | 'audio'
  | 'other';

export type AssetEntityType =
  | 'coach'
  | 'club'
  | 'player'
  | 'staff'
  | 'stadium'
  | 'ui'
  | 'screen'
  | 'audio'
  | 'unknown';

export type AssetLicenseType =
  | 'own'
  | 'cc0'
  | 'cc-by'
  | 'private-drive'
  | 'cc-by-sa'
  | 'cc-nc'
  | 'cc-nd'
  | 'gpl'
  | 'unknown';

export type AssetOrigin = 'workspace-local' | 'google-drive' | 'procedural-audio';

export type AssetImportStatus = 'imported' | 'pending' | 'incompatible' | 'duplicate';

export type AssetUsageStatus = 'used' | 'unused' | 'ambiguous' | 'unmatched';

export interface AssetManifestEntry {
  id: string;
  originalName: string;
  normalizedKey: string;
  driveFileId?: string;
  drivePath?: string;
  localPath?: string;
  cachedBlobKey?: string;
  mimeType: string;
  fileSize: number;
  width?: number;
  height?: number;
  aspectRatio?: string;
  hash: string;
  category: AssetCategory;
  entityType: AssetEntityType;
  entityId?: string;
  entityKey?: string;
  candidateEntityIds?: string[];
  variants: string[];
  origin: AssetOrigin;
  profile: DataProfileId;
  license: AssetLicenseType;
  author?: string;
  sourceUrl?: string;
  importStatus: AssetImportStatus;
  usageStatus: AssetUsageStatus;
  notes?: string;
}

export interface AssetOverrideRule {
  originalName: string;
  entityType: AssetEntityType;
  entityId: string;
  category: AssetCategory;
  variant?: string;
}

export interface AssetEntityAlias {
  entityType: AssetEntityType;
  entityId: string;
  displayName: string;
  aliases: string[];
}

export interface AssetAuditReport {
  profile: DataProfileId;
  driveConnected: boolean;
  driveFolderId: string;
  lastSyncedAt?: string;
  totalFound: number;
  importedCount: number;
  usedCount: number;
  unusedCount: number;
  duplicateCount: number;
  unmatchedCount: number;
  ambiguousCount: number;
  incompatibleCount: number;
  brokenCount: number;
  htmlScreensCount: number;
  fontsCount: number;
  entitiesWithoutAsset: number;
}
