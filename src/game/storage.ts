import {
  CURRENT_SAVE_VERSION,
  LEGACY_SAVE_STORAGE_KEYS,
  LEGACY_SETTINGS_STORAGE_KEYS,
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
import { migrateGameState } from './migration';
import { rewriteStockCareerNews } from './careerNews';
import type { GameSettings, GameState, SaveSlotSummary, SlotKey } from './types';

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  matchSpeed: '4x',
  theme: 'stadium',
  textSize: 'normal',
  layoutMode: 'auto',
  reduceMotion: false,
  oneHandMode: false,
  aiDifficulty: 'equilibrada',
  sfxVolume: 80,
  crowdVolume: 70,
};

const saveQueues = new Map<SlotKey, Promise<void>>();

function queueSlotSave(slotKey: SlotKey, state: GameState): void {
  const previous = saveQueues.get(slotKey) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(() => saveSlotToIndexedDb(slotKey, state))
    .catch(() => undefined);
  saveQueues.set(slotKey, next);
}

export function loadSettings(): GameSettings {
  try {
    let raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      for (const legacyKey of LEGACY_SETTINGS_STORAGE_KEYS) {
        const found = window.localStorage.getItem(legacyKey);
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
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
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
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore
  }
  return merged;
}

export function normalizeLoadedSave(rawSave: GameState): GameState {
  return rewriteStockCareerNews(migrateGameState(rawSave));
}

export function loadAllSaves(): GameState[] {
  try {
    const collected: GameState[] = [];
    const seenIds = new Set<string>();
    const keys = [SAVE_STORAGE_KEY, ...LEGACY_SAVE_STORAGE_KEYS];
    for (const key of keys) {
      let parsed: unknown;
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.saveId === 'string' && !seenIds.has(item.saveId)) {
            seenIds.add(item.saveId);
            try {
              const normalized = normalizeLoadedSave(item as GameState);
              if (normalized && Array.isArray(normalized.clubs)) {
                collected.push(normalized);
              }
            } catch {
              // Skip individual corrupted save instead of crashing startup
            }
          }
        }
      }
    }
    return collected.sort((a, b) =>
      String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? ''))
    );
  } catch {
    return [];
  }
}

export function saveGameState(state: GameState): void {
  try {
    const saves = loadAllSaves();
    const slotKey: SlotKey = state.slotKey ?? 'auto';
    const updated: GameState = {
      ...state,
      version: CURRENT_SAVE_VERSION,
      slotKey,
      updatedAt: new Date().toISOString(),
    };
    const idx = saves.findIndex((s) => s.saveId === state.saveId);
    if (idx >= 0) {
      saves[idx] = updated;
    } else {
      saves.unshift(updated);
    }
    saves.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saves.slice(0, 10)));
    queueSlotSave(slotKey, updated);
  } catch {
    // Ignore storage quota errors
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
    version: CURRENT_SAVE_VERSION,
    updatedAt: new Date().toISOString(),
  };
  saveGameState(slotted);
  queueSlotSave(slotKey, slotted);
  return slotted;
}

export async function syncIndexedDbSlotsToLocal(): Promise<Record<SlotKey, GameState | null>> {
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
      const idbMatch = idbSlots[key];
      const localMatch =
        localSaves.find((s) => s.slotKey === key) ?? (key === 'auto' ? localSaves[0] : undefined);
      if (idbMatch && localMatch) {
        result[key] = normalizeLoadedSave(
          String(idbMatch.updatedAt ?? '') >= String(localMatch.updatedAt ?? '')
            ? idbMatch
            : localMatch
        );
      } else if (idbMatch) {
        result[key] = normalizeLoadedSave(idbMatch);
      } else if (localMatch) {
        result[key] = normalizeLoadedSave(localMatch);
        queueSlotSave(key, result[key]!);
      }
    } catch {
      // Skip corrupted IndexedDB slot
    }
  }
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
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saves));
    void deleteIndexedDbSlot(slotKey);
  } catch {
    // ignore
  }
}

export function deleteSaveSlot(saveId: string): void {
  try {
    const all = loadAllSaves();
    const target = all.find((s) => s.saveId === saveId);
    const saves = all.filter((s) => s.saveId !== saveId);
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saves));
    for (const legacyKey of LEGACY_SAVE_STORAGE_KEYS) {
      window.localStorage.removeItem(legacyKey);
    }
    if (target?.slotKey) {
      void deleteIndexedDbSlot(target.slotKey);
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
  } catch {
    return { error: 'JSON inválido. Verifique o arquivo selecionado.' };
  }
}

export function listSaveSummaries(): SaveSlotSummary[] {
  return loadAllSaves().map((save) => {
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
  });
}

export function getLatestSave(): GameState | null {
  const saves = loadAllSaves();
  return saves.length > 0 ? saves[0] : null;
}
