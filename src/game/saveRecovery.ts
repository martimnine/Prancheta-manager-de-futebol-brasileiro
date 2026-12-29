import {
  ACTIVE_DATAPROFILE_STORAGE_KEY,
  LEGACY_SAVE_STORAGE_KEYS,
  LEGACY_SETTINGS_STORAGE_KEYS,
  SAVE_INDEX_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from './constants';
import { ALL_SLOT_KEYS, readIndexedDbSlots, saveSettingsToIndexedDb } from './indexedDbStorage';
import { DEFAULT_SETTINGS, deleteSaveBySlotKeyConfirmed, flushPendingCareerSaves } from './storage';
import type { GameState, SlotKey } from './types';

export interface RecoverableSave {
  slotKey: SlotKey;
  label: string;
  updatedAt: string;
  json: string;
}

let activeCareer: GameState | null = null;

/** Guarda a carreira em uso para a tela de erro, mesmo depois que o jogo é desmontado. */
export function rememberActiveCareer(state: GameState | null): void {
  activeCareer = state;
}

export function getActiveCareerForRecovery(): GameState | null {
  return activeCareer;
}

function localStore(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function describe(slotKey: SlotKey, raw: unknown): RecoverableSave | null {
  if (!raw || typeof raw !== 'object') return null;
  const save = raw as Partial<GameState>;
  try {
    const club = Array.isArray(save.clubs) ? save.clubs.find((c) => c?.id === save.userClubId) : undefined;
    const slotName = slotKey === 'auto' ? 'Automático' : `Slot ${slotKey.replace('slot-', '')}`;
    return {
      slotKey,
      label: `${slotName} · ${club?.name ?? save.coach?.name ?? 'Save'}`,
      updatedAt: String(save.updatedAt ?? ''),
      // Exporta o conteúdo bruto: a migração pode ser justamente a causa do erro.
      json: JSON.stringify(raw),
    };
  } catch {
    return null;
  }
}

/** Lista os saves guardados sem passar pela migração. */
export async function listRecoverableSaves(): Promise<RecoverableSave[]> {
  await flushPendingCareerSaves();
  const found = new Map<SlotKey, RecoverableSave>();
  const add = (entry: RecoverableSave | null) => {
    if (!entry) return;
    const previous = found.get(entry.slotKey);
    if (!previous || entry.updatedAt > previous.updatedAt) found.set(entry.slotKey, entry);
  };
  const read = await readIndexedDbSlots();
  for (const key of ALL_SLOT_KEYS) add(describe(key, read.slots[key]));
  for (const storageKey of [SAVE_STORAGE_KEY, ...LEGACY_SAVE_STORAGE_KEYS]) {
    try {
      const parsed: unknown = JSON.parse(localStore()?.getItem(storageKey) ?? '[]');
      if (!Array.isArray(parsed)) continue;
      for (const item of parsed) {
        const key: SlotKey = ALL_SLOT_KEYS.includes(item?.slotKey) ? item.slotKey : 'auto';
        add(describe(key, item));
      }
    } catch {
      // ignore
    }
  }
  const active = describe('auto', activeCareer);
  if (active) found.set('auto', active);
  return [...found.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Restaura preferências e descarta cópias locais que já estão no IndexedDB. Nunca apaga carreiras. */
export async function resetLocalCache(): Promise<void> {
  await flushPendingCareerSaves();
  await saveSettingsToIndexedDb(DEFAULT_SETTINGS);
  const storage = localStore();
  if (!storage) return;
  const remove = (key: string) => {
    try {
      storage.removeItem(key);
    } catch {
      // ignore
    }
  };
  for (const key of [SETTINGS_STORAGE_KEY, ...LEGACY_SETTINGS_STORAGE_KEYS, ACTIVE_DATAPROFILE_STORAGE_KEY]) {
    remove(key);
  }
  const read = await readIndexedDbSlots();
  if (read.status !== 'ok') return;
  remove(SAVE_INDEX_STORAGE_KEY);
  try {
    const parsed: unknown = JSON.parse(storage.getItem(SAVE_STORAGE_KEY) ?? 'null');
    if (!Array.isArray(parsed)) return;
    const allBackedUp = parsed.every((item) => {
      const key: SlotKey = ALL_SLOT_KEYS.includes(item?.slotKey) ? item.slotKey : 'auto';
      const stored = read.slots[key];
      return Boolean(stored) && String(stored?.updatedAt ?? '') >= String(item?.updatedAt ?? '');
    });
    if (allBackedUp) remove(SAVE_STORAGE_KEY);
  } catch {
    // Cópia ilegível fica para o gerenciador de slots.
  }
}

export async function deleteRecoverableSave(slotKey: SlotKey): Promise<boolean> {
  const result = await deleteSaveBySlotKeyConfirmed(slotKey);
  if (result.ok && slotKey === 'auto') activeCareer = null;
  return result.ok;
}

export type GuardedResult<T> = { ok: true; value: T } | { ok: false; message: string };

export const SIMULATION_ERROR_MESSAGE =
  'A simulação falhou e nada foi alterado. Tente de novo ou exporte a carreira.';

/** Executa uma etapa da simulação sem derrubar a sessão quando ela lança erro. */
export function guardSimulation<T>(run: () => T): GuardedResult<T> {
  try {
    return { ok: true, value: run() };
  } catch (error) {
    reportSimulationError(error);
    return { ok: false, message: SIMULATION_ERROR_MESSAGE };
  }
}

const errorListeners = new Set<(message: string) => void>();

export function reportSimulationError(error: unknown, message = SIMULATION_ERROR_MESSAGE): void {
  console.warn('[Prancheta] Falha tratada:', error);
  for (const listener of errorListeners) listener(message);
}

export function subscribeSimulationErrors(listener: (message: string) => void): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}
