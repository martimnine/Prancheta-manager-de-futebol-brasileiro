import {
  CURRENT_SAVE_VERSION,
  LEGACY_SAVE_STORAGE_KEYS,
  LEGACY_SETTINGS_STORAGE_KEYS,
  SAVE_INDEX_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from './constants';
import {
  ALL_SLOT_KEYS,
  deleteIndexedDbSlot,
  loadAllIndexedDbSlots,
  loadSettingsFromIndexedDb,
  saveSettingsToIndexedDb,
  saveSlotToIndexedDb,
} from './indexedDbStorage';
import {
  SaveMigrationError,
  migrateGameState,
  repairUnavailableUserStarters,
  userStartingIdsDiffer,
} from './migration';
import { rewriteStockCareerNews } from './careerNews';
import { validateGameWorld } from './worldValidator';
import type { GameSettings, GameState, SaveSlotSummary, SlotKey } from './types';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  matchSpeed: '4x',
  matchPaceScale: 0.75,
  theme: 'stadium',
  textSize: 'normal',
  layoutMode: 'auto',
  reduceMotion: false,
  oneHandMode: false,
  aiDifficulty: 'equilibrada',
  masterVolume: 75,
  uiVolume: 65,
  sfxVolume: 80,
  crowdVolume: 70,
  match3DEnabled: true,
  narrationEnabled: true,
  narrationVolume: 85,
};

export const SAVE_WARNING_EVENT = 'prancheta:save-warning';

const saveQueues = new Map<SlotKey, Promise<void>>();
const memorySlots = new Map<SlotKey, GameState>();
const saveLoadWarnings: string[] = [];

function recordSaveLoadWarning(error: unknown, source: string): void {
  const details =
    error instanceof SaveMigrationError
      ? error.issues.slice(0, 2).join(' ')
      : 'O arquivo está ilegível ou tem estrutura inválida.';
  const warning = `Uma carreira salva (${source}) foi ignorada: ${details}`;
  recordSaveNotice(warning);
}

function recordSaveNotice(warning: string): void {
  if (saveLoadWarnings.includes(warning)) return;
  saveLoadWarnings.push(warning);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event(SAVE_WARNING_EVENT));
  }
}

export function getSaveLoadWarnings(): string[] {
  return [...saveLoadWarnings];
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function rememberSlot(state: GameState): void {
  const slotKey: SlotKey = state.slotKey ?? 'auto';
  const previous = memorySlots.get(slotKey);
  if (!previous || String(state.updatedAt ?? '') >= String(previous.updatedAt ?? '')) {
    memorySlots.set(slotKey, state);
  }
}

function forgetSlot(slotKey: SlotKey): void {
  memorySlots.delete(slotKey);
}

function queueSlotSave(slotKey: SlotKey, state: GameState, localDurable = true): void {
  const previous = saveQueues.get(slotKey) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      try {
        let saved = await saveSlotToIndexedDb(slotKey, state);
        if (!saved) saved = await saveSlotToIndexedDb(slotKey, state);
        if (!saved && !localDurable) {
          recordSaveNotice('Falha ao gravar a carreira: o armazenamento local excedeu a cota e o IndexedDB não confirmou uma cópia durável. A cópia anterior foi preservada.');
        }
      } catch {
        if (!localDurable) {
          recordSaveNotice('Falha ao gravar a carreira: o armazenamento local excedeu a cota e o IndexedDB não confirmou uma cópia durável. A cópia anterior foi preservada.');
        }
      }
    })
    .catch(() => undefined);
  saveQueues.set(slotKey, next);
}

function queueSlotDelete(slotKey: SlotKey): void {
  const previous = saveQueues.get(slotKey) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(() => deleteIndexedDbSlot(slotKey))
    .catch(() => undefined);
  saveQueues.set(slotKey, next);
}

function summarizeSave(save: GameState): SaveSlotSummary {
  const club = Array.isArray(save.clubs)
    ? save.clubs.find((c) => c.id === save.userClubId)
    : undefined;
  return {
    saveId: save.saveId,
    slotKey: save.slotKey ?? 'auto',
    dataProfile: save.dataProfile ?? 'fictional',
    clubName: club?.name ?? 'Clube',
    leagueName: save.leagueName ?? 'Série A 2026',
    coachName: save.coach?.name ?? 'Técnico',
    round: typeof save.currentRound === 'number' ? save.currentRound : 1,
    totalRounds: typeof save.totalRounds === 'number' ? save.totalRounds : 38,
    currentDay: typeof save.currentDay === 'number' ? save.currentDay : 1,
    seasonYear: typeof save.seasonYear === 'number' ? save.seasonYear : 2026,
    updatedAt: typeof save.updatedAt === 'string' ? save.updatedAt : new Date().toISOString(),
  };
}

function readLocalFullSaves(): GameState[] {
  const storage = getLocalStorage();
  if (!storage) return [];
  const collected: GameState[] = [];
  const seenIds = new Set<string>();
  const keys = [SAVE_STORAGE_KEY, ...LEGACY_SAVE_STORAGE_KEYS];
  for (const key of keys) {
    let parsed: unknown;
    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      parsed = JSON.parse(raw);
    } catch (error) {
      recordSaveLoadWarning(error, 'dados locais');
      continue;
    }
    if (!Array.isArray(parsed)) {
      recordSaveLoadWarning(new Error('Lista de saves inválida.'), 'dados locais');
      continue;
    }
    for (const item of parsed) {
      if (item && typeof item.saveId === 'string' && !seenIds.has(item.saveId)) {
        try {
          const normalized = normalizeLoadedSave(item as GameState);
          if (normalized && Array.isArray(normalized.clubs)) {
            collected.push(normalized);
            seenIds.add(item.saveId);
          }
        } catch (error) {
          recordSaveLoadWarning(error, 'dados locais');
        }
      } else if (item && typeof item.saveId !== 'string') {
        recordSaveLoadWarning(new Error('Save sem identificador.'), 'dados locais');
      }
    }
  }
  return collected;
}

function mergeSaves(groups: GameState[][]): GameState[] {
  const bySlot = new Map<string, GameState>();
  const byId = new Map<string, GameState>();
  for (const group of groups) {
    for (const save of group) {
      if (!save || typeof save.saveId !== 'string') continue;
      const slotKey = save.slotKey ?? 'auto';
      const slotId = `${slotKey}:${save.saveId}`;
      const existingSlot = bySlot.get(slotId);
      if (!existingSlot || String(save.updatedAt ?? '') >= String(existingSlot.updatedAt ?? '')) {
        bySlot.set(slotId, save);
      }
      const existingId = byId.get(save.saveId);
      if (!existingId || String(save.updatedAt ?? '') >= String(existingId.updatedAt ?? '')) {
        byId.set(save.saveId, save);
      }
    }
  }
  const merged = [...bySlot.values()];
  for (const save of byId.values()) {
    if (!merged.some((item) => item.saveId === save.saveId && (item.slotKey ?? 'auto') === (save.slotKey ?? 'auto'))) {
      merged.push(save);
    }
  }
  return merged.sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
}

function persistSaveIndex(saves: GameState[]): void {
  const storage = getLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(SAVE_INDEX_STORAGE_KEY, JSON.stringify(saves.map(summarizeSave)));
  } catch {
    // Index is best-effort; IndexedDB remains the durable store.
  }
}

function persistFullSavesBestEffort(saves: GameState[]): boolean {
  const storage = getLocalStorage();
  if (!storage) return false;
  persistSaveIndex(saves);
  const payload = JSON.stringify(saves.slice(0, 10));
  try {
    storage.setItem(SAVE_STORAGE_KEY, payload);
    return true;
  } catch {
    // Quota exceeded: keep only the newest career locally if it still fits.
  }
  const newest = saves[0];
  if (!newest) {
    try {
      storage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // ignore
    }
    return true;
  }
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify([newest]));
    return true;
  } catch {
    // Keep the previous complete copy until another durable copy is confirmed.
    return false;
  }
}

function stampCareerState(state: GameState, slotKey: SlotKey): GameState {
  return {
    ...state,
    version: CURRENT_SAVE_VERSION,
    slotKey,
    updatedAt: new Date().toISOString(),
  };
}

export function loadSettings(): GameSettings {
  try {
    const storage = getLocalStorage();
    if (!storage) return DEFAULT_SETTINGS;
    let raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      for (const legacyKey of LEGACY_SETTINGS_STORAGE_KEYS) {
        const found = storage.getItem(legacyKey);
        if (found) {
          raw = found;
          break;
        }
      }
    }
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    const storage = getLocalStorage();
    storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    void saveSettingsToIndexedDb(settings);
  } catch {
    // Ignore storage errors
  }
}

export async function hydrateSettingsFromIndexedDb(): Promise<GameSettings | null> {
  const fromIdb = await loadSettingsFromIndexedDb();
  if (!fromIdb) return null;
  const merged = { ...DEFAULT_SETTINGS, ...fromIdb };
  try {
    getLocalStorage()?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return merged;
}

export function normalizeLoadedSave(rawSave: GameState): GameState {
  const migrated = repairUnavailableUserStarters(
    rewriteStockCareerNews(migrateGameState(rawSave))
  );
  let criticalErrors: string[];
  try {
    const validation = validateGameWorld(migrated);
    criticalErrors = validation.errors
      .filter((error) => error.severity === 'critical')
      .map((error) => error.message);
    const highErrors = validation.errors
      .filter((error) => error.severity === 'high')
      .map((error) => error.message);
    if (highErrors.length > 0) {
      recordSaveNotice(`Uma carreira salva foi carregada com alertas de integridade: ${highErrors.slice(0, 2).join(' ')}`);
    }
  } catch {
    throw new SaveMigrationError(['O estado migrado não pôde ser validado estruturalmente.']);
  }
  if (criticalErrors.length > 0) {
    throw new SaveMigrationError(criticalErrors);
  }
  return migrated;
}

export function loadAllSaves(): GameState[] {
  try {
    const localSaves = readLocalFullSaves();
    const cached = [...memorySlots.values()];
    const merged = mergeSaves([localSaves, cached]);
    for (const save of merged) {
      rememberSlot(save);
    }
    return merged;
  } catch (error) {
    recordSaveLoadWarning(error, 'armazenamento local');
    return [...memorySlots.values()].sort((a, b) =>
      String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? ''))
    );
  }
}

export function saveGameState(state: GameState): void {
  const slotKey: SlotKey = state.slotKey ?? 'auto';
  const updated = stampCareerState(repairUnavailableUserStarters(state), slotKey);
  rememberSlot(updated);

  const autoState = slotKey === 'auto' ? updated : stampCareerState(updated, 'auto');
  if (slotKey !== 'auto') {
    rememberSlot(autoState);
  }

  const saves = mergeSaves([loadAllSaves(), [updated, autoState]]);
  const localDurable = persistFullSavesBestEffort(saves);
  queueSlotSave(slotKey, updated, localDurable);
  if (slotKey !== 'auto') {
    queueSlotSave('auto', autoState, localDurable);
  }
}

export function saveGameToSlot(slotKey: SlotKey, state: GameState): GameState {
  const existingForSlot = loadAllSaves().find((s) => s.slotKey === slotKey);
  const nextSaveId =
    slotKey === 'auto'
      ? state.saveId
      : existingForSlot?.saveId ?? `save-${slotKey}-${Date.now()}`;
  const slotted: GameState = {
    ...state,
    saveId: nextSaveId,
    slotKey,
  };
  saveGameState(slotted);
  return loadAllSaves().find((s) => s.slotKey === slotKey) ?? stampCareerState(slotted, slotKey);
}

export async function flushPendingCareerSaves(): Promise<void> {
  const pending = [...saveQueues.values()];
  await Promise.all(pending.map((item) => item.catch(() => undefined)));
}

export async function syncIndexedDbSlotsToLocal(): Promise<Record<SlotKey, GameState | null>> {
  await flushPendingCareerSaves();
  const idbSlots = await loadAllIndexedDbSlots();
  const localSaves = loadAllSaves();
  const result: Record<SlotKey, GameState | null> = {
    auto: null,
    'slot-1': null,
    'slot-2': null,
    'slot-3': null,
    'slot-4': null,
  };

  for (const key of ALL_SLOT_KEYS) {
    try {
      const rawIdb = idbSlots[key] ?? null;
      const idbMatch = rawIdb ? normalizeLoadedSave(rawIdb) : null;
      const localMatch =
        localSaves.find((s) => s.slotKey === key) ?? (key === 'auto' ? localSaves[0] : undefined);
      const cached = memorySlots.get(key) ?? null;
      const candidates = [idbMatch, localMatch, cached].filter(Boolean) as GameState[];
      candidates.sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
      const winner = candidates[0] ?? null;
      result[key] = winner;
      if (winner) {
        rememberSlot({ ...winner, slotKey: key });
        const repairedLineup = Boolean(rawIdb && idbMatch && userStartingIdsDiffer(rawIdb, idbMatch));
        if (
          repairedLineup ||
          !idbMatch ||
          String(winner.updatedAt ?? '') > String(idbMatch.updatedAt ?? '')
        ) {
          queueSlotSave(key, { ...winner, slotKey: key });
        }
      }
    } catch (error) {
      recordSaveLoadWarning(error, 'armazenamento do PC');
    }
  }

  persistFullSavesBestEffort(loadAllSaves());
  return result;
}

export function getSlotMapSync(): Record<SlotKey, GameState | null> {
  const localSaves = loadAllSaves();
  const result: Record<SlotKey, GameState | null> = {
    auto: null,
    'slot-1': null,
    'slot-2': null,
    'slot-3': null,
    'slot-4': null,
  };
  for (const save of localSaves) {
    const k = save.slotKey ?? 'auto';
    if (!result[k]) {
      result[k] = save;
    }
  }
  if (!result.auto && localSaves[0]) {
    result.auto = localSaves[0];
  }
  return result;
}

export function deleteSaveBySlotKey(slotKey: SlotKey): void {
  try {
    const saves = loadAllSaves().filter((s) => (s.slotKey ?? 'auto') !== slotKey);
    forgetSlot(slotKey);
    persistFullSavesBestEffort(saves);
    queueSlotDelete(slotKey);
  } catch {
    // ignore
  }
}

export function deleteSaveSlot(saveId: string): void {
  try {
    const all = loadAllSaves();
    const target = all.find((s) => s.saveId === saveId);
    const saves = all.filter((s) => s.saveId !== saveId);
    persistFullSavesBestEffort(saves);
    const storage = getLocalStorage();
    if (storage) {
      for (const legacyKey of LEGACY_SAVE_STORAGE_KEYS) {
        try {
          storage.removeItem(legacyKey);
        } catch {
          // Continue deleting the selected durable slot even if legacy cleanup fails.
        }
      }
    }
    if (target?.slotKey) {
      forgetSlot(target.slotKey);
      queueSlotDelete(target.slotKey);
    }
  } catch {
    // Ignore storage errors
  }
}

export function duplicateSaveSlot(saveId: string): GameState | null {
  const saves = loadAllSaves();
  const target = saves.find((s) => s.saveId === saveId);
  if (!target) return null;
  const usedSlots = new Set(saves.map((s) => s.slotKey));
  const freeSlot =
    (['slot-1', 'slot-2', 'slot-3', 'slot-4'] as SlotKey[]).find((k) => !usedSlots.has(k)) ??
    'slot-4';
  const copy: GameState = {
    ...target,
    slotKey: freeSlot,
    saveId: `save-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    updatedAt: new Date().toISOString(),
  };
  saveGameState(copy);
  return copy;
}

export function exportSaveJson(state: GameState): string {
  return JSON.stringify(migrateGameState(state), null, 2);
}

export function importSaveJson(
  rawText: string,
  targetSlotKey: SlotKey = 'slot-1'
): { state?: GameState; error?: string } {
  try {
    const parsed = JSON.parse(rawText) as GameState;
    if (
      !parsed ||
      typeof parsed.saveId !== 'string' ||
      !Array.isArray(parsed.clubs) ||
      !Array.isArray(parsed.fixtures) ||
      typeof parsed.userClubId !== 'string'
    ) {
      return { error: 'Arquivo JSON não corresponde a um save válido do Prancheta.' };
    }
    const normalized: GameState = normalizeLoadedSave({
      ...parsed,
      slotKey: targetSlotKey,
      saveId: `save-imp-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    });
    saveGameState(normalized);
    return { state: normalized };
  } catch (err) {
    if (err instanceof SaveMigrationError) {
      return { error: err.message };
    }
    return { error: 'JSON inválido. Verifique o arquivo selecionado.' };
  }
}

export function listSaveSummaries(): SaveSlotSummary[] {
  const saves = loadAllSaves();
  if (saves.length > 0) {
    return saves.map(summarizeSave);
  }
  try {
    const raw = getLocalStorage()?.getItem(SAVE_INDEX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveSlotSummary[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getLatestSave(): GameState | null {
  const saves = loadAllSaves();
  return saves.length > 0 ? saves[0] : null;
}

export function resetCareerSaveCacheForTests(): void {
  memorySlots.clear();
  saveQueues.clear();
  saveLoadWarnings.length = 0;
}
