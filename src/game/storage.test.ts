import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGACY_SAVE_STORAGE_KEYS, SAVE_INDEX_STORAGE_KEY, SAVE_STORAGE_KEY, SETTINGS_STORAGE_KEY } from './constants';
import { resetIndexedDbConnectionForTests } from './indexedDbStorage';
import {
  activateCareer,
  confirmSlotSave,
  deleteSaveBySlotKey,
  deleteSaveBySlotKeyConfirmed,
  exportSaveJson,
  exportUnreadableSlot,
  findFreeManualSlot,
  getSlotMapSync,
  getStorageHealth,
  importParsedSave,
  importSaveJson,
  parseSaveJson,
  saveGameToSlot,
  saveGameToSlotConfirmed,
  saveSettings,
  loadSettings,
  DEFAULT_SETTINGS,
  flushPendingCareerSaves,
  getLatestSave,
  listSaveSummaries,
  resetCareerSaveCacheForTests,
  saveGameState,
  syncIndexedDbSlotsToLocal,
} from './storage';
import {
  deleteRecoverableSave,
  guardSimulation,
  listRecoverableSaves,
  rememberActiveCareer,
  resetLocalCache,
  subscribeSimulationErrors,
} from './saveRecovery';
import { advanceDay, startNextSeason } from './simulationLoop';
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

function installFakeIndexedDb(): { saves: FakeStore; fail: { read: boolean; write: boolean } } {
  const fail = { read: false, write: false };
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
          transaction(name: string, mode?: string) {
            if (name === 'saves' && (mode === 'readonly' ? fail.read : fail.write)) throw new Error('falha simulada');
            return createTx(name === 'saves' ? saves : meta);
          },
        };
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };

  return { saves, fail };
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

let sharedCareer: GameState | null = null;
function career(): GameState {
  sharedCareer ??= createCareer(404);
  return sharedCareer;
}

function stored(idb: { saves: FakeStore }, key: string): GameState | undefined {
  return (idb.saves.data.get(key) as { state: GameState } | undefined)?.state;
}

function putRaw(idb: { saves: FakeStore }, key: string, state: unknown, updatedAt = '2026-01-01T00:00:00.000Z') {
  idb.saves.data.set(key, { slotKey: key, version: '2.0', updatedAt, state });
}

function setup(quota?: number) {
  const local = installBrowserStorage(quota);
  const idb = installFakeIndexedDb();
  rememberActiveCareer(null);
  return { local, idb };
}

test('autosave nunca altera o slot manual salvo ou carregado', async () => {
  const { idb } = setup();
  const start = career();
  saveGameState(start);
  const checkpoint = saveGameToSlot('slot-1', start);
  const later = advanceDay(start);
  saveGameState({ ...later, slotKey: 'slot-1' });
  await flushPendingCareerSaves();
  assert.equal(stored(idb, 'slot-1')?.currentDay, start.currentDay);
  assert.equal(stored(idb, 'auto')?.currentDay, later.currentDay);

  const live = activateCareer(checkpoint);
  assert.equal(live.slotKey, 'auto');
  assert.equal(live.saveId, start.saveId);
  assert.equal(getLatestSave()?.currentDay, start.currentDay);
  saveGameState(advanceDay(advanceDay(live)));
  await flushPendingCareerSaves();
  resetCareerSaveCacheForTests();
  const slots = await syncIndexedDbSlotsToLocal();
  assert.equal(slots['slot-1']?.currentDay, start.currentDay);
  assert.equal(slots.auto?.currentDay, start.currentDay + 2);
});

test('save manual e autosave da mesma carreira sobrevivem só no localStorage', async () => {
  setup();
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
  resetIndexedDbConnectionForTests();
  saveGameState(career());
  const result = await saveGameToSlotConfirmed('slot-2', career());
  assert.deepEqual([result.ok, result.backend], [true, 'local']);
  resetCareerSaveCacheForTests();
  const slots = await syncIndexedDbSlotsToLocal();
  assert.ok(slots.auto && slots['slot-2']);
  assert.equal(getStorageHealth().readError, null);
});

test('importação grava só no slot escolhido e preserva a simulação', async () => {
  const { idb } = setup();
  const current = { ...career(), saveId: 'save-atual', currentDay: 9 };
  saveGameState(current);
  const result = importSaveJson(exportSaveJson(career()), 'slot-3');
  assert.equal(result.error, undefined);
  await flushPendingCareerSaves();
  assert.equal(stored(idb, 'auto')?.saveId, 'save-atual');
  assert.equal(stored(idb, 'slot-3')?.saveId, career().saveId);
  assert.equal(getSlotMapSync()['slot-1'], null);
  const again = parseSaveJson(exportSaveJson(result.state!)).state!;
  assert.deepEqual(advanceDay(again).clubs, advanceDay(result.state!).clubs);
  assert.equal(startNextSeason({ ...again, seasonFinished: true }).seasonYear, career().seasonYear + 1);
});

test('importação não sobrescreve slot ocupado sem confirmação', async () => {
  const { idb } = setup();
  saveGameToSlot('slot-1', { ...career(), currentDay: 7 });
  const json = JSON.stringify(career());
  assert.match(importSaveJson(json, 'slot-1').error ?? '', /ocupado/);
  assert.equal(importSaveJson(json).state?.slotKey, 'slot-2');
  assert.equal(getSlotMapSync()['slot-1']?.currentDay, 7);
  const confirmed = await importParsedSave(career(), 'slot-1', { overwrite: true });
  assert.equal(confirmed.ok, true);
  assert.equal(stored(idb, 'slot-1')?.currentDay, career().currentDay);
  saveGameToSlot('slot-3', career());
  saveGameToSlot('slot-4', career());
  assert.equal(findFreeManualSlot(), null);
  assert.match(importSaveJson(json).error ?? '', /ocupados/);
});

test('importação recusa arquivos quebrados e versões futuras', () => {
  const { idb } = setup();
  const base = career();
  const cases: Array<[unknown, RegExp]> = [
    [null, /save válido/],
    [{ ...base, coach: undefined }, /técnico/],
    [{ ...base, clubs: [] }, /clube/],
    [{ ...base, userClubId: 'nao-existe' }, /clube do técnico/],
    [{ ...base, news: undefined }, /news/],
    [{ ...base, currentDay: 'x' }, /currentDay/],
    [{ ...base, clubs: [{ ...base.clubs[0], players: null }] }, /clube/],
    [{ ...base, fixtures: [{ id: 'f' }] }, /partida/],
    [{ ...base, version: '9.0' }, /mais nova/],
    [{ ...base, version: '2.1' }, /mais nova/],
    [{ ...base, version: 'abc' }, /desconhecida/],
  ];
  assert.match(importSaveJson('{oops').error ?? '', /JSON inválido/);
  for (const [payload, pattern] of cases) {
    assert.match(importSaveJson(JSON.stringify(payload)).error ?? '', pattern);
  }
  assert.equal(idb.saves.data.size, 0);
  assert.equal(getLatestSave(), null);
});

test('importação aceita saves legados e sem versão', () => {
  setup();
  for (const version of ['1.0', '1.4', undefined]) {
    const legacy = { ...career(), version, competitions: undefined, dataProfile: undefined };
    const parsed = parseSaveJson(JSON.stringify(legacy));
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.state?.version, '2.0');
  }
});

test('exclusão remove o slot de todos os armazenamentos, mesmo com gravação pendente', async () => {
  const { local, idb } = setup();
  saveGameState(career());
  saveGameToSlot('slot-1', career());
  deleteSaveBySlotKey('slot-1');
  await flushPendingCareerSaves();
  assert.equal(stored(idb, 'slot-1'), undefined);
  assert.ok(stored(idb, 'auto'));

  local.setItem(LEGACY_SAVE_STORAGE_KEYS[0], JSON.stringify([{ ...career(), slotKey: 'slot-2' }]));
  assert.ok(getSlotMapSync()['slot-2']);
  assert.equal((await deleteSaveBySlotKeyConfirmed('slot-2')).ok, true);
  assert.equal((await deleteSaveBySlotKeyConfirmed('auto')).ok, true);
  resetCareerSaveCacheForTests();
  await syncIndexedDbSlotsToLocal();
  assert.equal(getLatestSave(), null);
  assert.deepEqual(listSaveSummaries(), []);
});

test('falha de gravação é informada e não deixa save fantasma', async () => {
  const { idb } = setup(2_000);
  idb.fail.write = true;
  saveGameState(career());
  const auto = await confirmSlotSave('auto');
  assert.equal(auto.ok, false);
  assert.ok(getStorageHealth().writeError);

  const manual = await saveGameToSlotConfirmed('slot-1', career());
  assert.equal(manual.ok, false);
  assert.equal(getSlotMapSync()['slot-1'], null);

  idb.fail.write = false;
  saveGameState(career());
  assert.equal((await confirmSlotSave('auto')).backend, 'indexeddb');
  assert.equal(getStorageHealth().writeError, null);
});

test('erro de leitura suspende gravações até a leitura voltar', async () => {
  const { idb } = setup(2_000);
  putRaw(idb, 'auto', { ...career(), saveId: 'save-guardado' });
  idb.fail.read = true;
  await syncIndexedDbSlotsToLocal();
  assert.ok(getStorageHealth().readError);
  saveGameState(career());
  assert.equal((await confirmSlotSave('auto')).ok, false);

  idb.fail.read = false;
  const slots = await syncIndexedDbSlotsToLocal();
  assert.equal(getStorageHealth().readError, null);
  assert.equal(slots.auto?.saveId, 'save-guardado');
  saveGameState(career());
  await flushPendingCareerSaves();
  assert.equal(stored(idb, 'auto')?.saveId, 'save-guardado');
  activateCareer(slots.auto!);
  assert.equal((await confirmSlotSave('auto')).ok, true);
});

test('slot ilegível é preservado até ser apagado', async () => {
  const { local, idb } = setup();
  putRaw(idb, 'slot-1', { saveId: 'quebrado', clubs: [] });
  putRaw(idb, 'slot-2', { ...career(), version: '9.0' });
  local.setItem(SAVE_STORAGE_KEY, JSON.stringify([{ saveId: 'local-quebrado', slotKey: 'slot-3' }]));
  const slots = await syncIndexedDbSlotsToLocal();
  assert.equal(slots['slot-1'], null);
  assert.deepEqual(getStorageHealth().unreadable.map((s) => s.slotKey), ['slot-1', 'slot-2', 'slot-3']);
  assert.equal(findFreeManualSlot(slots), 'slot-4');

  assert.equal((await saveGameToSlotConfirmed('slot-1', career())).ok, false);
  saveGameState(career());
  await flushPendingCareerSaves();
  assert.equal(stored(idb, 'slot-1')?.saveId, 'quebrado');
  assert.equal(stored(idb, 'slot-2')?.version, '9.0');
  assert.match(local.getItem(SAVE_STORAGE_KEY) ?? '', /local-quebrado/);
  assert.match(exportUnreadableSlot('slot-1') ?? '', /quebrado/);

  await deleteSaveBySlotKeyConfirmed('slot-1');
  assert.equal((await saveGameToSlotConfirmed('slot-1', career())).ok, true);
});

test('tela de erro exporta o save bruto e limpa o cache sem apagar carreiras', async () => {
  const { local, idb } = setup();
  saveGameState(career());
  saveSettings({ ...DEFAULT_SETTINGS, soundEnabled: false });
  await flushPendingCareerSaves();
  rememberActiveCareer({ ...career(), currentDay: 30 });
  const saves = await listRecoverableSaves();
  assert.equal(saves.length, 1);
  assert.equal(JSON.parse(saves[0].json).currentDay, 30);

  await resetLocalCache();
  assert.equal(local.getItem(SETTINGS_STORAGE_KEY), null);
  assert.equal(local.getItem(SAVE_STORAGE_KEY), null);
  assert.equal(loadSettings().soundEnabled, true);
  assert.ok(stored(idb, 'auto'));

  assert.equal(await deleteRecoverableSave('auto'), true);
  assert.deepEqual(await listRecoverableSaves(), []);
});

test('limpar cache mantém a única cópia local quando não há IndexedDB', async () => {
  const { local } = setup();
  delete (globalThis as { indexedDB?: unknown }).indexedDB;
  resetIndexedDbConnectionForTests();
  saveGameState(career());
  await resetLocalCache();
  assert.ok(local.getItem(SAVE_STORAGE_KEY));
});

test('exceção da simulação vira aviso', () => {
  const seen: string[] = [];
  const off = subscribeSimulationErrors((message) => seen.push(message));
  const warn = console.warn;
  console.warn = () => undefined;
  try {
    assert.deepEqual(guardSimulation(() => 3), { ok: true, value: 3 });
    const failed = guardSimulation(() => {
      throw new Error('boom');
    });
    assert.equal(failed.ok, false);
    assert.equal(seen.length, 1);
  } finally {
    console.warn = warn;
    off();
  }
});
