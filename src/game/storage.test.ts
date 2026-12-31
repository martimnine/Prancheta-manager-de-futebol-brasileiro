import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGACY_SAVE_STORAGE_KEYS,
  SAVE_INDEX_STORAGE_KEY,
  SAVE_STORAGE_KEY,
} from './constants';
import { resetIndexedDbConnectionForTests } from './indexedDbStorage';
import {
  flushPendingCareerSaves,
  deleteSaveBySlotKey,
  getSaveLoadWarnings,
  getLatestSave,
  importSaveJson,
  listSaveSummaries,
  resetCareerSaveCacheForTests,
  saveGameState,
  syncIndexedDbSlotsToLocal,
} from './storage';
import { advanceDay } from './simulationLoop';
import { createNewGameState } from './worldGenerator';
import type { GameState } from './types';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  constructor(private quota = Number.POSITIVE_INFINITY) {}

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.has(key) ? this.data.get(key)! : null;
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setQuota(quota: number): void {
    this.quota = quota;
  }

  setItem(key: string, value: string): void {
    const next = new Map(this.data);
    next.set(key, String(value));
    let size = 0;
    for (const [storedKey, storedValue] of next) {
      size += storedKey.length + storedValue.length;
    }
    if (size > this.quota) {
      const error = new Error('QuotaExceededError');
      error.name = 'QuotaExceededError';
      throw error;
    }
    this.data = next;
  }
}

interface FakeStore {
  data: Map<string, unknown>;
}

function installFakeIndexedDb(): { saves: FakeStore } {
  const saves: FakeStore = { data: new Map() };
  const meta: FakeStore = { data: new Map() };

  const createTx = (store: FakeStore) => {
    const tx: {
      pending: number;
      finished: boolean;
      oncomplete: (() => void) | null;
      onerror: (() => void) | null;
      onabort: (() => void) | null;
      objectStore: () => {
        get: (key: string) => { result?: unknown; onsuccess: (() => void) | null };
        getAll: () => { result?: unknown; onsuccess: (() => void) | null };
        put: (record: { slotKey?: string; key?: string }) => void;
        delete: (key: string) => void;
      };
    } = {
      pending: 0,
      finished: false,
      oncomplete: null,
      onerror: null,
      onabort: null,
      objectStore: () => ({
        get(key: string) {
          tx.pending += 1;
          const req: { result?: unknown; onsuccess: (() => void) | null } = { onsuccess: null };
          queueMicrotask(() => {
            req.result = store.data.get(key);
            req.onsuccess?.();
            tx.pending -= 1;
            finishIfIdle();
          });
          return req;
        },
        getAll() {
          tx.pending += 1;
          const req: { result?: unknown; onsuccess: (() => void) | null } = { onsuccess: null };
          queueMicrotask(() => {
            req.result = [...store.data.values()];
            req.onsuccess?.();
            tx.pending -= 1;
            finishIfIdle();
          });
          return req;
        },
        put(record: { slotKey?: string; key?: string }) {
          store.data.set(String(record.slotKey ?? record.key), structuredClone(record));
          finishIfIdle();
        },
        delete(key: string) {
          store.data.delete(key);
          finishIfIdle();
        },
      }),
    };

    const finishIfIdle = () => {
      queueMicrotask(() => {
        if (tx.pending === 0 && !tx.finished) {
          tx.finished = true;
          tx.oncomplete?.();
        }
      });
    };
    finishIfIdle();
    return tx;
  };

  (globalThis as { indexedDB: unknown }).indexedDB = {
    open() {
      const req: {
        result?: unknown;
        onsuccess: (() => void) | null;
        onerror: (() => void) | null;
        onupgradeneeded: (() => void) | null;
      } = { onsuccess: null, onerror: null, onupgradeneeded: null };
      queueMicrotask(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore() {},
          close() {},
          transaction(name: string) {
            return createTx(name === 'saves' ? saves : meta);
          },
        };
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };

  return { saves };
}

function createCareer(seed: number): GameState {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

function installBrowserStorage(quota = Number.POSITIVE_INFINITY): MemoryStorage {
  const localStorage = new MemoryStorage(quota);
  (globalThis as unknown as { window: { localStorage: MemoryStorage } }).window = { localStorage };
  resetCareerSaveCacheForTests();
  resetIndexedDbConnectionForTests();
  return localStorage;
}

test('autosave keeps the career in IndexedDB when localStorage quota is exceeded', async () => {
  installBrowserStorage(8_000);
  const idb = installFakeIndexedDb();
  const started = createCareer(2026);
  saveGameState(started);
  await flushPendingCareerSaves();

  let progressed = started;
  for (let i = 0; i < 3; i++) progressed = advanceDay(progressed);
  saveGameState(progressed);
  await flushPendingCareerSaves();

  const stored = idb.saves.data.get('auto') as { state: GameState } | undefined;
  assert.ok(stored?.state);
  assert.equal(stored.state.currentDay, progressed.currentDay);
  assert.equal(stored.state.saveId, started.saveId);
  assert.ok(window.localStorage.getItem(SAVE_INDEX_STORAGE_KEY));
});

test('reload recovers the latest autosave from IndexedDB after memory and local cache are cleared', async () => {
  const localStorage = installBrowserStorage(8_000);
  installFakeIndexedDb();
  const started = createCareer(77);
  saveGameState(started);
  let progressed = started;
  for (let i = 0; i < 4; i++) progressed = advanceDay(progressed);
  saveGameState(progressed);
  await flushPendingCareerSaves();

  resetCareerSaveCacheForTests();
  localStorage.removeItem(SAVE_STORAGE_KEY);
  const recoveredSlots = await syncIndexedDbSlotsToLocal();
  const latest = getLatestSave();

  assert.ok(recoveredSlots.auto);
  assert.equal(recoveredSlots.auto?.currentDay, progressed.currentDay);
  assert.ok(latest);
  assert.equal(latest.currentDay, progressed.currentDay);
  assert.equal(listSaveSummaries()[0]?.currentDay, progressed.currentDay);
});

test('older IndexedDB writes do not overwrite a newer autosave', async () => {
  installBrowserStorage();
  const idb = installFakeIndexedDb();
  const started = createCareer(91);
  const newer = { ...advanceDay(started), updatedAt: '2026-12-28T12:00:00.000Z' };
  saveGameState(newer);
  await flushPendingCareerSaves();

  const older = { ...started, updatedAt: '2026-12-01T12:00:00.000Z', slotKey: 'auto' as const };
  const { saveSlotToIndexedDb } = await import('./indexedDbStorage');
  await saveSlotToIndexedDb('auto', older);

  const stored = idb.saves.data.get('auto') as { state: GameState; updatedAt: string };
  assert.equal(stored.updatedAt >= '2026-12-28T12:00:00.000Z', true);
  assert.equal(stored.state.currentDay, newer.currentDay);
});

test('quota and IndexedDB failure preserve the previous complete local save and expose a warning', async () => {
  const localStorage = installBrowserStorage();
  const idb = installFakeIndexedDb();
  const previous = createCareer(301);
  saveGameState(previous);
  await flushPendingCareerSaves();
  const previousLocalCopy = localStorage.getItem(SAVE_STORAGE_KEY);
  assert.ok(previousLocalCopy);

  const indexedDb = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  localStorage.setQuota(0);
  (globalThis as { indexedDB?: IDBFactory }).indexedDB = undefined;
  resetIndexedDbConnectionForTests();
  saveGameState(advanceDay(previous));
  await flushPendingCareerSaves();

  assert.equal(localStorage.getItem(SAVE_STORAGE_KEY), previousLocalCopy);
  assert.equal((idb.saves.data.get('auto') as { state: GameState }).state.currentDay, previous.currentDay);
  assert.ok(getSaveLoadWarnings().some((warning) => warning.includes('Falha ao gravar a carreira')));

  (globalThis as { indexedDB?: IDBFactory }).indexedDB = indexedDb;
  resetIndexedDbConnectionForTests();
});

test('high-severity validation after import is reported without rejecting the save', async () => {
  installBrowserStorage();
  const imported = createCareer(302);
  imported.userNationalTeamId = 'nat-missing-import-test';

  const result = importSaveJson(JSON.stringify(imported));
  await flushPendingCareerSaves();

  assert.ok(result.state);
  assert.equal(result.error, undefined);
  assert.ok(getSaveLoadWarnings().some((warning) => warning.includes('alertas de integridade')));
});

test('deleting a slot waits for an already queued save so it cannot reappear', async () => {
  installBrowserStorage();
  const idb = installFakeIndexedDb();
  saveGameState(createCareer(303));
  deleteSaveBySlotKey('auto');
  await flushPendingCareerSaves();

  assert.equal(idb.saves.data.has('auto'), false);
  assert.equal(getLatestSave(), null);
});

test('invalid canonical copy does not hide a valid legacy duplicate with the same saveId', () => {
  const localStorage = installBrowserStorage();
  const valid = createCareer(304);
  localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify([{ ...valid, clubs: [] }]));
  localStorage.setItem(LEGACY_SAVE_STORAGE_KEYS[0], JSON.stringify([valid]));

  const recovered = getLatestSave();

  assert.ok(recovered);
  assert.equal(recovered.saveId, valid.saveId);
  assert.equal(recovered.clubs.length, valid.clubs.length);
});
