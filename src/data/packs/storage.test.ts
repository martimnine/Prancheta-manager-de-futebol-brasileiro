import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_DATAPROFILE_STORAGE_KEY,
  PRIVATE_DATAPACK_STORAGE_KEY,
  SAVE_STORAGE_KEY,
} from '../../game/constants';
import { buildPrivateRealBlueprintPack } from './privateRealCatalog';
import {
  listAvailablePacksForProfile,
  loadPrivateDataPack,
  savePrivateDataPack,
  setActivePrivateDataPack,
} from './storage';

function withMockLocalStorage<T>(run: (storage: Map<string, string>) => T): T {
  const previousFlag = process.env.VITE_STORE_PUBLIC_BUILD;
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storage = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, String(value)),
    removeItem: (key: string) => storage.delete(key),
  };

  try {
    delete process.env.VITE_STORE_PUBLIC_BUILD;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage },
    });
    return run(storage);
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, 'window', previousWindow);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
    if (previousFlag === undefined) delete process.env.VITE_STORE_PUBLIC_BUILD;
    else process.env.VITE_STORE_PUBLIC_BUILD = previousFlag;
  }
}

test('migra o pacote privado legado sem perder dados nem tocar nos saves', () => {
  withMockLocalStorage((storage) => {
    const legacyPack = {
      ...buildPrivateRealBlueprintPack('brasil', 2026),
      id: 'legacy-private-2026',
      name: 'Base privada legada 2026',
    };
    const existingSave = JSON.stringify({ saveId: 'career-2026', dataPackId: legacyPack.id });
    storage.set(PRIVATE_DATAPACK_STORAGE_KEY, JSON.stringify(legacyPack));
    storage.set(ACTIVE_DATAPROFILE_STORAGE_KEY, 'private-real');
    storage.set(SAVE_STORAGE_KEY, existingSave);

    const loaded = loadPrivateDataPack('brasil');

    assert.equal(loaded.id, legacyPack.id);
    assert.equal(loaded.season, 2026);
    assert.equal(storage.has(PRIVATE_DATAPACK_STORAGE_KEY), false);
    assert.equal(storage.get(SAVE_STORAGE_KEY), existingSave);
    assert.ok(
      listAvailablePacksForProfile('private-real', 'brasil').some(
        (pack) => pack.id === legacyPack.id && pack.season === 2026
      )
    );
  });
});

test('mantém edições 2026 e 2027 lado a lado e ativa somente a escolhida', () => {
  withMockLocalStorage((storage) => {
    const base = buildPrivateRealBlueprintPack('brasil', 2026);
    const pack2026 = {
      ...base,
      id: 'same-private-pack-id',
      name: 'Minha edição 2026',
      season: 2026,
    };
    const pack2027 = {
      ...pack2026,
      name: 'Minha edição 2027',
      season: 2027,
      competitions: pack2026.competitions.map((competition) => ({ ...competition, season: 2027 })),
    };
    const existingSave = JSON.stringify({ saveId: 'career-2026', dataPackId: 'same-private-pack-id' });
    storage.set(SAVE_STORAGE_KEY, existingSave);

    savePrivateDataPack(pack2026);
    savePrivateDataPack(pack2027);

    const editions = listAvailablePacksForProfile('private-real', 'brasil').filter(
      (pack) => pack.id === 'same-private-pack-id'
    );
    assert.deepEqual(editions.map((pack) => pack.season).sort(), [2026, 2027]);
    assert.equal(loadPrivateDataPack('brasil').season, 2027);

    setActivePrivateDataPack('same-private-pack-id', 2026);
    assert.equal(loadPrivateDataPack('brasil').season, 2026);
    assert.equal(storage.get(SAVE_STORAGE_KEY), existingSave);
  });
});

test('não rotula o catálogo 2026 como edição privada 2027', () => {
  assert.throws(
    () => buildPrivateRealBlueprintPack('brasil', 2027),
    /Não há catálogo privado verificado para 2027/
  );
});
