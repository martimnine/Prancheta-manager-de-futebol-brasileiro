import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_DATAPROFILE_STORAGE_KEY,
  PRIVATE_DATAPACK_STORAGE_KEY,
  SAVE_STORAGE_KEY,
} from '../../game/constants';
import { buildPrivateRealBlueprintPack } from './privateRealCatalog';
import {
  getActiveDataProfile,
  listAvailablePacksForProfile,
  loadPrivateDataPack,
  savePrivateDataPack,
  setActivePrivateDataPack,
} from './storage';
import { validateDataPack } from './validator';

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

test('usa a base privada 2027.1 como padrão em uma instalação sem preferência salva', () => {
  withMockLocalStorage((storage) => {
    assert.equal(getActiveDataProfile(), 'private-real');
    const pack = loadPrivateDataPack('brasil');
    assert.equal(pack.season, 2027);
    assert.equal(pack.clubs.length, 118);
    assert.equal(storage.get(ACTIVE_DATAPROFILE_STORAGE_KEY), 'private-real');
    assert.equal(
      storage.get(`${PRIVATE_DATAPACK_STORAGE_KEY}:active:v1`),
      'private-real-world-2027-brazil-europe-south-america::2027'
    );
    assert.deepEqual(
      listAvailablePacksForProfile('private-real', 'brasil').map((edition) => edition.season),
      [2027]
    );
  });
});

test('preserva a escolha explícita do perfil fictício', () => {
  withMockLocalStorage((storage) => {
    storage.set(ACTIVE_DATAPROFILE_STORAGE_KEY, 'fictional');
    assert.equal(getActiveDataProfile(), 'fictional');
  });
});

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
      JSON.parse(storage.get(`${PRIVATE_DATAPACK_STORAGE_KEY}:editions:v1`) ?? '[]').some(
        (pack: { id: string; season: number }) => pack.id === legacyPack.id && pack.season === 2026
      )
    );
    assert.equal(
      listAvailablePacksForProfile('private-real', 'brasil').some(
        (pack) => pack.id === legacyPack.id && pack.season === 2026
      ),
      false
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
    assert.deepEqual(editions.map((pack) => pack.season), [2027]);
    assert.equal(loadPrivateDataPack('brasil').season, 2027);

    setActivePrivateDataPack('same-private-pack-id', 2026);
    assert.equal(loadPrivateDataPack('brasil').season, 2026);
    assert.equal(storage.get(SAVE_STORAGE_KEY), existingSave);
  });
});

test('projeta 2027.1 nas quatro regiões canônicas sem misturar elencos nem alterar saves', () => {
  withMockLocalStorage((storage) => {
    const existingSave = JSON.stringify({ saveId: 'career-2026', season: 2026 });
    storage.set(SAVE_STORAGE_KEY, existingSave);

    setActivePrivateDataPack('private-real-world-2027-brazil-europe-south-america', 2027);
    const contracts = [
      { region: 'brasil', clubs: 118, competitions: 4, updatedRosters: 114 },
      { region: 'america_sul', clubs: 36, competitions: 2, updatedRosters: 36 },
      { region: 'europa', clubs: 96, competitions: 5, updatedRosters: 96 },
      { region: 'mundo', clubs: 250, competitions: 11, updatedRosters: 246 },
    ] as const;

    for (const contract of contracts) {
      const { region } = contract;
      const pack2027 = loadPrivateDataPack(region);
      const canonical2026 = buildPrivateRealBlueprintPack(region, 2026);
      const sourcePlayers = pack2027.players.filter((player) => player.id.startsWith('2027-pl-'));
      const sourceClubIds = new Set(
        sourcePlayers.flatMap((player) => (player.clubId ? [player.clubId] : []))
      );
      const regionalCompetitionIds = new Set(
        canonical2026.competitions.map((competition) => competition.id.replace('2026', '2027'))
      );
      const allowedClubIds = new Set(
        pack2027.clubs
          .filter((club) => regionalCompetitionIds.has(club.competitionId))
          .map((club) => club.id)
      );
      const expectedCompetitionIds = canonical2026.competitions
        .map((competition) => competition.id.replace('2026', '2027'))
        .sort();
      const validation = validateDataPack(pack2027);

      assert.equal(pack2027.id, 'private-real-world-2027-brazil-europe-south-america');
      assert.equal(pack2027.season, 2027);
      assert.equal(pack2027.version, '1.2.0');
      assert.equal(pack2027.region, region);
      assert.equal(pack2027.clubs.length, contract.clubs);
      assert.equal(pack2027.competitions.length, contract.competitions);
      assert.equal(pack2027.nationalTeams?.length, 12);
      assert.deepEqual(
        pack2027.clubs.map((club) => club.id).sort(),
        [...allowedClubIds].sort()
      );
      assert.equal(canonical2026.clubs.length, {
        brasil: 56,
        america_sul: 12,
        europa: 30,
        mundo: 98,
      }[region]);
      assert.deepEqual(
        pack2027.competitions.map((competition) => competition.id).sort(),
        expectedCompetitionIds
      );
      assert.equal(sourceClubIds.size, contract.updatedRosters);
      assert.ok([...sourceClubIds].every((clubId) => allowedClubIds.has(clubId)));
      assert.ok(pack2027.clubs.every((club) => regionalCompetitionIds.has(club.competitionId)));
      assert.ok(
        pack2027.competitions.every((competition) =>
          (competition.clubIds ?? []).every((clubId) => allowedClubIds.has(clubId)) &&
          JSON.stringify([...(competition.clubIds ?? [])].sort()) ===
            JSON.stringify(
              pack2027.clubs
                .filter((club) => club.competitionId === competition.id)
                .map((club) => club.id)
                .sort()
            )
        )
      );
      assert.ok(
        pack2027.players.every((player) => !player.clubId || allowedClubIds.has(player.clubId))
      );
      assert.equal(validation.valid, true, `${region}: ${JSON.stringify(validation.errors)}`);

      const editions = listAvailablePacksForProfile('private-real', region);
      assert.equal(editions.some((pack) => pack.season === 2026), false);
      assert.ok(
        editions.some(
          (pack) => pack.id === pack2027.id && pack.season === 2027 && pack.region === region
        )
      );
      assert.equal(
        editions.some((pack) => pack.id === 'private-real-world-2027-europe-south-america'),
        false
      );
    }

    const worldPack = loadPrivateDataPack('mundo');
    const worldIds = new Set(worldPack.clubs.map((club) => club.id));
    const regionalPacks = (['brasil', 'america_sul', 'europa'] as const).map((region) => ({
      region,
      pack: loadPrivateDataPack(region),
    }));
    const regionalClubUnion = new Set(regionalPacks.flatMap(({ pack }) => pack.clubs.map((club) => club.id)));
    const regionalCompetitionUnion = new Set(
      regionalPacks.flatMap(({ pack }) => pack.competitions.map((competition) => competition.id))
    );
    assert.deepEqual([...regionalClubUnion].sort(), [...worldIds].sort());
    assert.deepEqual(
      [...regionalCompetitionUnion].sort(),
      worldPack.competitions.map((competition) => competition.id).sort()
    );
    for (const { region, pack } of regionalPacks) {
      const regionalIds = new Set(pack.clubs.map((club) => club.id));
      assert.ok([...regionalIds].every((clubId) => worldIds.has(clubId)));
    }
    for (let left = 0; left < regionalPacks.length; left += 1) {
      const leftIds = new Set(regionalPacks[left].pack.clubs.map((club) => club.id));
      for (let right = left + 1; right < regionalPacks.length; right += 1) {
        const overlap = regionalPacks[right].pack.clubs
          .map((club) => club.id)
          .filter((clubId) => leftIds.has(clubId));
        assert.deepEqual(overlap, [], `${regionalPacks[left].region} e ${regionalPacks[right].region} devem ser disjuntas`);
      }
    }

    const worldOnlyCustom = {
      ...buildPrivateRealBlueprintPack('mundo', 2026),
      id: 'test-world-only-pack',
      name: 'Pacote exclusivo de teste Mundo',
      season: 2027,
      competitions: buildPrivateRealBlueprintPack('mundo', 2026).competitions.map((competition) => ({
        ...competition,
        season: 2027,
      })),
    };
    savePrivateDataPack(worldOnlyCustom);
    assert.ok(
      listAvailablePacksForProfile('private-real', 'mundo').some(
        (pack) => pack.id === worldOnlyCustom.id
      )
    );
    assert.equal(
      listAvailablePacksForProfile('private-real', 'brasil').some(
        (pack) => pack.id === worldOnlyCustom.id
      ),
      false
    );

    const retired2027_0 = {
      ...buildPrivateRealBlueprintPack('mundo', 2026),
      id: 'private-real-world-2027-europe-south-america',
      name: 'Edição histórica 2027.0',
      season: 2027,
    };
    savePrivateDataPack(retired2027_0);
    assert.equal(
      listAvailablePacksForProfile('private-real', 'mundo').some(
        (pack) => pack.id === retired2027_0.id && pack.season === 2027
      ),
      false
    );
    setActivePrivateDataPack('private-real-world-2027-europe-south-america', 2027);
    const migratedSelection = loadPrivateDataPack('mundo');
    assert.equal(migratedSelection.id, 'private-real-world-2027-brazil-europe-south-america');
    assert.equal(migratedSelection.season, 2027);
    assert.equal(migratedSelection.clubs.length, 250);
    assert.equal(
      storage.get(`${PRIVATE_DATAPACK_STORAGE_KEY}:active:v1`),
      'private-real-world-2027-brazil-europe-south-america::2027'
    );
    setActivePrivateDataPack(buildPrivateRealBlueprintPack('mundo', 2026).id, 2026);
    assert.equal(loadPrivateDataPack('mundo').season, 2027);
    assert.equal(
      storage.get(`${PRIVATE_DATAPACK_STORAGE_KEY}:active:v1`),
      'private-real-world-2027-brazil-europe-south-america::2027'
    );
    assert.equal(storage.get(SAVE_STORAGE_KEY), existingSave);
  });
});

test('não rotula o catálogo 2026 como edição privada 2027', () => {
  assert.throws(
    () => buildPrivateRealBlueprintPack('brasil', 2027),
    /Não há catálogo privado verificado para 2027/
  );
});
