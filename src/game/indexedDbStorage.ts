import type { GameSettings, GameState, SlotKey } from './types';

const DB_NAME = 'prancheta-db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_META = 'meta';

export const ALL_SLOT_KEYS: SlotKey[] = ['auto', 'slot-1', 'slot-2', 'slot-3', 'slot-4'];

interface StoredSlotRecord {
  slotKey: SlotKey;
  version: string;
  updatedAt: string;
  state: GameState;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbSupported()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES, { keyPath: 'slotKey' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

export async function saveSlotToIndexedDb(slotKey: SlotKey, state: GameState): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      const store = tx.objectStore(STORE_SAVES);
      const record: StoredSlotRecord = {
        slotKey,
        version: state.version ?? '1.4',
        updatedAt: state.updatedAt,
        state: { ...state, slotKey, version: state.version ?? '1.4' },
      };
      const existingReq = store.get(slotKey);
      existingReq.onsuccess = () => {
        const existing = existingReq.result as StoredSlotRecord | undefined;
        if (!existing || String(record.updatedAt ?? '') >= String(existing.updatedAt ?? '')) {
          store.put(record);
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export interface IndexedDbReadResult {
  /** `unavailable`: o ambiente não tem IndexedDB. `error`: existe, mas a leitura falhou. */
  status: 'ok' | 'unavailable' | 'error';
  slots: Partial<Record<SlotKey, GameState>>;
}

export function isIndexedDbSupported(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

export async function readIndexedDbSlots(): Promise<IndexedDbReadResult> {
  if (!isIndexedDbSupported()) return { status: 'unavailable', slots: {} };
  const failed: IndexedDbReadResult = { status: 'error', slots: {} };
  const db = await openDb();
  if (!db) return failed;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const store = tx.objectStore(STORE_SAVES);
      const req = store.getAll();
      req.onsuccess = () => {
        const map: Partial<Record<SlotKey, GameState>> = {};
        const items = (req.result ?? []) as StoredSlotRecord[];
        for (const rec of items) {
          if (rec && rec.slotKey) {
            // Um registro sem estado continua ocupando o slot e deve ser tratado como ilegível.
            map[rec.slotKey] = rec.state ?? ({} as GameState);
          }
        }
        resolve({ status: 'ok', slots: map });
      };
      req.onerror = () => resolve(failed);
      tx.onabort = () => resolve(failed);
    } catch {
      resolve(failed);
    }
  });
}

export async function loadAllIndexedDbSlots(): Promise<Partial<Record<SlotKey, GameState>>> {
  return (await readIndexedDbSlots()).slots;
}

export async function deleteIndexedDbSlot(slotKey: SlotKey): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotKey);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function saveSettingsToIndexedDb(settings: GameSettings): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'settings', value: settings });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function resetIndexedDbConnectionForTests(): void {
  dbPromise = null;
}

export async function loadSettingsFromIndexedDb(): Promise<GameSettings | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('settings');
      req.onsuccess = () => {
        const res = req.result as { key: string; value?: GameSettings } | undefined;
        resolve(res?.value ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
