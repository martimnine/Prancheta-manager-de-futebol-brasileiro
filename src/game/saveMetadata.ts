import { CURRENT_SAVE_VERSION } from './constants';

export const CURRENT_SAVE_FORMAT_VERSION = CURRENT_SAVE_VERSION;
export const CURRENT_RULE_VERSION = '1.0.0';
export const DEFAULT_DATA_PACK_VERSION = '2027.1';
const LEGACY_DATA_PACK_VERSION = '2026.1';

export const SEED_SUBSYSTEMS = [
  'clubs',
  'players',
  'stadiums',
  'competitions',
  'draws',
  'matches',
  'events',
] as const;

export type SeedSubsystem = (typeof SEED_SUBSYSTEMS)[number];

const SUBSYSTEM_SALTS: Record<SeedSubsystem, number> = {
  clubs: 0x9e3779b1,
  players: 0x85ebca77,
  stadiums: 0xc2b2ae3d,
  competitions: 0x27d4eb2f,
  draws: 0x165667b1,
  matches: 0xd3a2646c,
  events: 0x6b43a9b5,
};

export interface SaveMigrationRecord {
  fromVersion: string;
  toVersion: string;
  logicalDay: number;
  note: string;
}

export interface SaveEnvelopeMetadata {
  saveFormatVersion: string;
  ruleVersion: string;
  dataPackVersion: string;
  careerId: string;
  globalSeed: number;
  createdDay: number;
  updatedDay: number;
  migrationHistory: SaveMigrationRecord[];
}

export interface SaveMetadataSource {
  version?: string;
  saveId?: string;
  dataPackId?: string;
  leagueId?: string;
  userClubId?: string;
  seasonYear?: number;
  currentDay?: number;
  saveMetadata?: Partial<SaveEnvelopeMetadata> | null;
}

/**
 * Pure deterministic 32-bit FNV-1a hash with avalanche finalizer.
 * Always returns an unsigned non-zero 32-bit integer (1..0xffffffff).
 */
export function fnv1a32(input: string, initialHash = 0x811c9dc5): number {
  let hash = initialHash >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  // Murmur3 32-bit finalizer for strong bit dispersion across similar inputs
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  return (hash >>> 0) || 1;
}

/**
 * Normalizes any numeric seed into a deterministic non-zero unsigned 32-bit integer.
 */
export function normalizeGlobalSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 2026;
  const normalized = Math.trunc(seed) >>> 0;
  return normalized || 1;
}

/**
 * Derives an isolated, deterministic 32-bit seed for a specific simulation subsystem
 * using pure FNV-1a hashing with domain separation salts.
 * Guarantees zero cross-subsystem collision for identical globalSeed + discriminator.
 */
export function deriveSubsystemSeed(
  globalSeed: number,
  subsystem: SeedSubsystem,
  discriminator: string | number
): number {
  const safeGlobal = normalizeGlobalSeed(globalSeed);
  const salt = SUBSYSTEM_SALTS[subsystem];
  const payload = `prancheta:seed:v1|g:${safeGlobal}|sub:${subsystem}|s:${salt}|d:${String(discriminator)}`;
  return fnv1a32(payload, (0x811c9dc5 ^ salt ^ safeGlobal) >>> 0);
}

/**
 * Derives a deterministic career identifier without relying on wall-clock timestamps or Math.random().
 */
export function deriveDeterministicCareerId(params: {
  globalSeed: number;
  leagueId: string;
  userClubId: string;
  seasonYear: number;
}): string {
  const safeSeed = normalizeGlobalSeed(params.globalSeed);
  const fingerprint = fnv1a32(
    `career|${safeSeed}|${params.leagueId}|${params.userClubId}|${params.seasonYear}`
  )
    .toString(16)
    .padStart(8, '0');
  return `career-${params.seasonYear}-${fingerprint}`;
}

/**
 * Derives a stable globalSeed from an existing or legacy GameState when saveMetadata is absent.
 */
export function deriveGlobalSeedFromSource(source: SaveMetadataSource): number {
  const existingSeed = source.saveMetadata?.globalSeed;
  if (typeof existingSeed === 'number' && Number.isFinite(existingSeed) && existingSeed > 0) {
    return normalizeGlobalSeed(existingSeed);
  }
  const numericMatch =
    typeof source.saveId === 'string' ? /^save-(\d+)$/.exec(source.saveId.trim()) : null;
  if (numericMatch) {
    const parsed = Number(numericMatch[1]);
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      return normalizeGlobalSeed(parsed);
    }
  }
  const fallbackKey = `${source.saveId ?? 'legacy'}|${source.leagueId ?? 'br-serie-a-2026'}|${source.userClubId ?? 'club'}|${source.seasonYear ?? 2026}`;
  return fnv1a32(fallbackKey);
}

function sanitizeMigrationHistory(raw: unknown): SaveMigrationRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: SaveMigrationRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<SaveMigrationRecord>;
    if (
      typeof rec.fromVersion === 'string' &&
      rec.fromVersion.trim().length > 0 &&
      typeof rec.toVersion === 'string' &&
      rec.toVersion.trim().length > 0 &&
      typeof rec.logicalDay === 'number' &&
      Number.isFinite(rec.logicalDay) &&
      typeof rec.note === 'string'
    ) {
      out.push({
        fromVersion: rec.fromVersion,
        toVersion: rec.toVersion,
        logicalDay: Math.max(0, Math.trunc(rec.logicalDay)),
        note: rec.note,
      });
    }
  }
  return out;
}

/**
 * Builds or updates SaveEnvelopeMetadata deterministically while preserving prior
 * migrationHistory and recording version transitions when migrating legacy saves.
 */
export function resolveSaveEnvelopeMetadata(
  source: SaveMetadataSource,
  options?: {
    targetFormatVersion?: string;
    ruleVersion?: string;
    dataPackVersion?: string;
    migrationNote?: string;
  }
): SaveEnvelopeMetadata {
  const targetVersion = options?.targetFormatVersion ?? CURRENT_SAVE_FORMAT_VERSION;
  const existing = source.saveMetadata ?? undefined;
  const logicalDay =
    typeof source.currentDay === 'number' && Number.isFinite(source.currentDay)
      ? Math.max(0, Math.trunc(source.currentDay))
      : 1;
  const seasonYear =
    typeof source.seasonYear === 'number' && Number.isFinite(source.seasonYear)
      ? Math.trunc(source.seasonYear)
      : 2026;

  const globalSeed = deriveGlobalSeedFromSource(source);
  const careerId =
    typeof existing?.careerId === 'string' && existing.careerId.trim().length > 0
      ? existing.careerId
      : deriveDeterministicCareerId({
          globalSeed,
          leagueId: source.leagueId || 'br-serie-a-2026',
          userClubId: source.userClubId || 'club',
          seasonYear,
        });

  const createdDay =
    typeof existing?.createdDay === 'number' &&
    Number.isFinite(existing.createdDay) &&
    existing.createdDay >= 0
      ? Math.trunc(existing.createdDay)
      : logicalDay;

  const history = sanitizeMigrationHistory(existing?.migrationHistory);
  const previousVersion =
    typeof existing?.saveFormatVersion === 'string' && existing.saveFormatVersion.trim().length > 0
      ? existing.saveFormatVersion.trim()
      : typeof source.version === 'string' && source.version.trim().length > 0
        ? source.version.trim()
        : 'legacy';
  // Existing saves without an explicit pack version must not be relabeled as
  // the current data pack just because their save format is current. New-career
  // creation passes its selected pack version explicitly; legacy saves get a
  // stable fallback. dataPackId is intentionally never treated as a version.
  const missingDataPackVersionFallback = LEGACY_DATA_PACK_VERSION;

  if (previousVersion !== targetVersion) {
    const alreadyRecorded = history.some(
      (entry) =>
        entry.fromVersion === previousVersion &&
        entry.toVersion === targetVersion &&
        entry.logicalDay === logicalDay
    );
    if (!alreadyRecorded) {
      history.push({
        fromVersion: previousVersion,
        toVersion: targetVersion,
        logicalDay,
        note:
          options?.migrationNote ??
          `Migração automática de save ${previousVersion} → ${targetVersion}.`,
      });
    }
  }

  return {
    saveFormatVersion: targetVersion,
    ruleVersion:
      options?.ruleVersion ??
      (typeof existing?.ruleVersion === 'string' && existing.ruleVersion.trim().length > 0
        ? existing.ruleVersion
        : CURRENT_RULE_VERSION),
    dataPackVersion:
      options?.dataPackVersion ??
      (typeof existing?.dataPackVersion === 'string' && existing.dataPackVersion.trim().length > 0
        ? existing.dataPackVersion
        : missingDataPackVersionFallback),
    careerId,
    globalSeed,
    createdDay,
    updatedDay: Math.max(createdDay, logicalDay),
    migrationHistory: history,
  };
}
