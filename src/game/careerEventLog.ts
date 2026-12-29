import { CURRENT_RULE_VERSION, fnv1a32 } from './saveMetadata';

export const DEFAULT_CAREER_EVENT_LOG_RETENTION = 300;
const MAX_SUMMARY_HIGHLIGHTS = 12;

export type CareerEventLogOrigin =
  | 'user'
  | 'ai'
  | 'simulation'
  | 'system'
  | 'migration'
  | (string & {});

export type CareerEventLogType =
  | 'day_advanced'
  | 'match_simulated'
  | 'season_started'
  | 'tactics_updated'
  | 'lineup_updated'
  | 'training_updated'
  | 'finance_updated'
  | 'transfer_completed'
  | 'contract_renewed'
  | 'youth_promoted'
  | 'facility_upgraded'
  | 'staff_hired'
  | 'shortlist_updated'
  | 'press_answered'
  | 'scene_resolved'
  | 'migration_applied'
  | 'command_executed'
  | (string & {});

export interface CareerEventLogEntry {
  id: string;
  day: number;
  season: number;
  type: CareerEventLogType;
  entityId: string;
  origin: CareerEventLogOrigin;
  consequence: string;
  ruleVersion: string;
  seed?: number;
  sourceCommand: string;
}

export interface CareerEventSeasonSummary {
  season: number;
  totalEvents: number;
  firstDay: number;
  lastDay: number;
  countsByType: Record<string, number>;
  countsByOrigin: Record<string, number>;
  highlights: string[];
  ruleVersion: string;
}

export interface CareerEventLogState {
  entries: CareerEventLogEntry[];
  archivedSummaries: CareerEventSeasonSummary[];
  totalRecorded: number;
}

export interface CreateCareerEventLogEntryInput {
  day: number;
  season: number;
  type: CareerEventLogType;
  entityId: string;
  origin: CareerEventLogOrigin;
  consequence: string;
  ruleVersion?: string;
  seed?: number;
  sourceCommand: string;
  sequence?: number;
}

export interface AppendCareerEventLogOptions {
  /** Maximum number of detailed entries retained in active log. Defaults to 300. */
  maxDetailedEntries?: number;
  /** Compact all entries from seasons strictly older than this season into archivedSummaries. */
  compactSeasonsBefore?: number;
  /** If true, keeps at most currentSeason and currentSeason-1 in detailed entries when compactSeasonsBefore is omitted. */
  compactOlderSeasons?: boolean;
}

export interface CareerEventLogQuery {
  type?: string | readonly string[];
  entityId?: string;
  season?: number;
  origin?: string;
  sourceCommand?: string;
  minDay?: number;
  maxDay?: number;
  limit?: number;
}

export function createEmptyCareerEventLog(): CareerEventLogState {
  return {
    entries: [],
    archivedSummaries: [],
    totalRecorded: 0,
  };
}

function sanitizePositiveInt(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.trunc(value));
}

function buildDeterministicEventId(input: {
  season: number;
  day: number;
  type: string;
  entityId: string;
  origin: string;
  consequence: string;
  sourceCommand: string;
  seed?: number;
  sequence?: number;
}): string {
  const safeType = input.type.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'event';
  const payload = [
    input.season,
    input.day,
    input.type,
    input.entityId,
    input.origin,
    input.sourceCommand,
    input.consequence,
    input.seed ?? '',
    input.sequence ?? 0,
  ].join('|');
  const digest = fnv1a32(payload).toString(16).padStart(8, '0');
  const seqSuffix =
    typeof input.sequence === 'number' && Number.isFinite(input.sequence) && input.sequence > 0
      ? `-q${Math.trunc(input.sequence)}`
      : '';
  return `evt-s${input.season}-d${input.day}-${safeType}-${digest}${seqSuffix}`;
}

/**
 * Creates a deterministic, auditable CareerEventLogEntry without Date.now() or Math.random().
 */
export function createCareerEventLogEntry(
  input: CreateCareerEventLogEntryInput
): CareerEventLogEntry {
  const season = sanitizePositiveInt(input.season, 2026);
  const day = sanitizePositiveInt(input.day, 1);
  const type = String(input.type || 'command_executed').trim() || 'command_executed';
  const entityId = String(input.entityId || 'world').trim() || 'world';
  const origin = String(input.origin || 'system').trim() || 'system';
  const consequence = String(input.consequence || '').trim();
  const sourceCommand = String(input.sourceCommand || type).trim() || type;
  const ruleVersion =
    typeof input.ruleVersion === 'string' && input.ruleVersion.trim().length > 0
      ? input.ruleVersion.trim()
      : CURRENT_RULE_VERSION;
  const seed =
    typeof input.seed === 'number' && Number.isFinite(input.seed)
      ? Math.trunc(input.seed) >>> 0
      : undefined;

  const id = buildDeterministicEventId({
    season,
    day,
    type,
    entityId,
    origin,
    consequence,
    sourceCommand,
    seed,
    sequence: input.sequence,
  });

  return {
    id,
    day,
    season,
    type,
    entityId,
    origin,
    consequence,
    ruleVersion,
    ...(seed !== undefined ? { seed } : {}),
    sourceCommand,
  };
}

function mergeEntriesIntoSummaries(
  existingSummaries: readonly CareerEventSeasonSummary[],
  compactedEntries: readonly CareerEventLogEntry[]
): CareerEventSeasonSummary[] {
  if (compactedEntries.length === 0) {
    return existingSummaries.map((summary) => ({
      ...summary,
      countsByType: { ...summary.countsByType },
      countsByOrigin: { ...summary.countsByOrigin },
      highlights: [...summary.highlights],
    }));
  }

  const bySeason = new Map<number, CareerEventSeasonSummary>();
  for (const summary of existingSummaries) {
    bySeason.set(summary.season, {
      ...summary,
      countsByType: { ...summary.countsByType },
      countsByOrigin: { ...summary.countsByOrigin },
      highlights: [...summary.highlights],
    });
  }

  for (const entry of compactedEntries) {
    let summary = bySeason.get(entry.season);
    if (!summary) {
      summary = {
        season: entry.season,
        totalEvents: 0,
        firstDay: entry.day,
        lastDay: entry.day,
        countsByType: {},
        countsByOrigin: {},
        highlights: [],
        ruleVersion: entry.ruleVersion,
      };
      bySeason.set(entry.season, summary);
    }

    summary.totalEvents += 1;
    summary.firstDay = Math.min(summary.firstDay, entry.day);
    summary.lastDay = Math.max(summary.lastDay, entry.day);
    summary.countsByType[entry.type] = (summary.countsByType[entry.type] ?? 0) + 1;
    summary.countsByOrigin[entry.origin] = (summary.countsByOrigin[entry.origin] ?? 0) + 1;
    summary.ruleVersion = entry.ruleVersion;

    if (entry.consequence && summary.highlights.length < MAX_SUMMARY_HIGHLIGHTS) {
      const label = `D${entry.day} [${entry.type}] ${entry.consequence}`;
      if (!summary.highlights.includes(label)) {
        summary.highlights.push(label);
      }
    }
  }

  return [...bySeason.values()].sort((a, b) => a.season - b.season);
}

/**
 * Normalizes an arbitrary persisted careerEventLog container without losing entries or summaries.
 */
export function normalizeCareerEventLog(
  raw: Partial<CareerEventLogState> | undefined | null
): CareerEventLogState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyCareerEventLog();
  }
  const entries: CareerEventLogEntry[] = [];
  const seen = new Set<string>();
  for (const item of Array.isArray(raw.entries) ? raw.entries : []) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    entries.push({
      id: item.id,
      day: sanitizePositiveInt(item.day, 1),
      season: sanitizePositiveInt(item.season, 2026),
      type: String(item.type || 'command_executed'),
      entityId: String(item.entityId || 'world'),
      origin: String(item.origin || 'system'),
      consequence: String(item.consequence || ''),
      ruleVersion: String(item.ruleVersion || CURRENT_RULE_VERSION),
      ...(typeof item.seed === 'number' && Number.isFinite(item.seed) ? { seed: item.seed } : {}),
      sourceCommand: String(item.sourceCommand || item.type || 'command_executed'),
    });
  }

  const archivedSummaries: CareerEventSeasonSummary[] = [];
  for (const s of Array.isArray(raw.archivedSummaries) ? raw.archivedSummaries : []) {
    if (!s || typeof s !== 'object' || !Number.isFinite(s.season)) continue;
    archivedSummaries.push({
      season: sanitizePositiveInt(s.season, 2026),
      totalEvents: sanitizePositiveInt(s.totalEvents, 0),
      firstDay: sanitizePositiveInt(s.firstDay, 1),
      lastDay: sanitizePositiveInt(s.lastDay, 1),
      countsByType: s.countsByType && typeof s.countsByType === 'object' ? { ...s.countsByType } : {},
      countsByOrigin:
        s.countsByOrigin && typeof s.countsByOrigin === 'object' ? { ...s.countsByOrigin } : {},
      highlights: Array.isArray(s.highlights)
        ? s.highlights.filter((h): h is string => typeof h === 'string').slice(0, MAX_SUMMARY_HIGHLIGHTS)
        : [],
      ruleVersion: String(s.ruleVersion || CURRENT_RULE_VERSION),
    });
  }

  const archivedTotal = archivedSummaries.reduce((sum, s) => sum + s.totalEvents, 0);
  const minimumTotal = entries.length + archivedTotal;
  const totalRecorded =
    typeof raw.totalRecorded === 'number' && Number.isFinite(raw.totalRecorded)
      ? Math.max(minimumTotal, Math.trunc(raw.totalRecorded))
      : minimumTotal;

  return {
    entries,
    archivedSummaries: archivedSummaries.sort((a, b) => a.season - b.season),
    totalRecorded,
  };
}

/**
 * Appends one or more entries to the auditable log and enforces the retention policy:
 * - Compacts older seasons (when requested) and any entries beyond `maxDetailedEntries` (default 300)
 *   into `archivedSummaries[]`, preventing unbounded save growth.
 * - Resolves duplicate IDs deterministically without Date.now() or Math.random().
 */
export function appendCareerEventLog(
  log: CareerEventLogState | undefined | null,
  entryOrEntries: CareerEventLogEntry | readonly CareerEventLogEntry[],
  options?: AppendCareerEventLogOptions
): CareerEventLogState {
  const base = normalizeCareerEventLog(log);
  const incoming = Array.isArray(entryOrEntries)
    ? entryOrEntries
    : [entryOrEntries as CareerEventLogEntry];

  if (incoming.length === 0) {
    return base;
  }

  const maxDetailed =
    typeof options?.maxDetailedEntries === 'number' && Number.isFinite(options.maxDetailedEntries)
      ? Math.max(1, Math.trunc(options.maxDetailedEntries))
      : DEFAULT_CAREER_EVENT_LOG_RETENTION;

  const nextEntries = [...base.entries];
  const usedIds = new Set(nextEntries.map((entry) => entry.id));

  for (const rawEntry of incoming) {
    let resolvedId = rawEntry.id;
    let suffix = 2;
    while (usedIds.has(resolvedId)) {
      resolvedId = `${rawEntry.id}-n${suffix}`;
      suffix += 1;
    }
    usedIds.add(resolvedId);
    nextEntries.push(
      resolvedId === rawEntry.id ? rawEntry : { ...rawEntry, id: resolvedId }
    );
  }

  const toCompact: CareerEventLogEntry[] = [];
  let retained = nextEntries;

  // 1. Optional season-boundary compaction for older seasons
  const latestSeason = retained.reduce(
    (max, item) => (item.season > max ? item.season : max),
    retained[0]?.season ?? 0
  );
  const compactCutoff =
    typeof options?.compactSeasonsBefore === 'number' &&
    Number.isFinite(options.compactSeasonsBefore)
      ? Math.trunc(options.compactSeasonsBefore)
      : options?.compactOlderSeasons
        ? latestSeason
        : undefined;

  if (compactCutoff !== undefined) {
    const kept: CareerEventLogEntry[] = [];
    for (const entry of retained) {
      if (entry.season < compactCutoff) {
        toCompact.push(entry);
      } else {
        kept.push(entry);
      }
    }
    retained = kept;
  }

  // 2. Hard retention cap on detailed entries
  if (retained.length > maxDetailed) {
    const overflowCount = retained.length - maxDetailed;
    toCompact.push(...retained.slice(0, overflowCount));
    retained = retained.slice(overflowCount);
  }

  const archivedSummaries = mergeEntriesIntoSummaries(base.archivedSummaries, toCompact);

  return {
    entries: retained,
    archivedSummaries,
    totalRecorded: base.totalRecorded + incoming.length,
  };
}

/**
 * Queries detailed entries in the career event log by type, entityId, season, origin, sourceCommand, or day range.
 */
export function queryCareerEventLog(
  log: CareerEventLogState | undefined | null,
  filter?: CareerEventLogQuery
): CareerEventLogEntry[] {
  const entries = normalizeCareerEventLog(log).entries;
  if (!filter) return entries;

  const allowedTypes =
    filter.type === undefined
      ? null
      : new Set(Array.isArray(filter.type) ? filter.type : [filter.type]);

  const filtered = entries.filter((entry) => {
    if (allowedTypes && !allowedTypes.has(entry.type)) return false;
    if (filter.entityId !== undefined && entry.entityId !== filter.entityId) return false;
    if (filter.season !== undefined && entry.season !== filter.season) return false;
    if (filter.origin !== undefined && entry.origin !== filter.origin) return false;
    if (filter.sourceCommand !== undefined && entry.sourceCommand !== filter.sourceCommand) {
      return false;
    }
    if (filter.minDay !== undefined && entry.day < filter.minDay) return false;
    if (filter.maxDay !== undefined && entry.day > filter.maxDay) return false;
    return true;
  });

  if (
    typeof filter.limit === 'number' &&
    Number.isFinite(filter.limit) &&
    filter.limit >= 0
  ) {
    return filtered.slice(0, Math.trunc(filter.limit));
  }

  return filtered;
}
