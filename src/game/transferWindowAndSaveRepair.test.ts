import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_INDEX_STORAGE_KEY, SAVE_STORAGE_KEY } from './constants';
import { resetIndexedDbConnectionForTests } from './indexedDbStorage';
import { simulateMatch } from './matchEngine';
import {
  TRANSFER_WINDOW_CLOSED_MESSAGE,
  getTransferWindowStatus,
} from './marketDealsEngine';
import { migrateGameState, repairUnavailableUserStarters } from './migration';
import { executeCareerCommand } from './careerCommandBus';
import {
  acceptLoanOffer,
  advanceDay,
  advanceToMatchdaySmart,
  advanceToNextEventSmart,
  buyPlayerFromClub,
  getUserClub,
  loanOutPlayer,
  negotiateTransferOffer,
  sellPlayerFromClub,
  simulateCurrentRound,
} from './simulationLoop';
import {
  flushPendingCareerSaves,
  getSaveLoadWarnings,
  getLatestSave,
  loadAllSaves,
  resetCareerSaveCacheForTests,
  saveGameState,
  syncIndexedDbSlotsToLocal,
} from './storage';
import { createNewGameState } from './worldGenerator';
import type { GameState, LoanOffer } from './types';

function createCareer(seed: number): GameState {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

function withClosedWindow(state: GameState): GameState {
  return { ...state, currentDay: 66 };
}

function withSquadSize(state: GameState, size: number): GameState {
  return {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id === state.userClubId ? { ...club, players: club.players.slice(0, size) } : club
    ),
  };
}

class MemoryStorage implements Storage {
  private data = new Map<string, string>();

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
    this.data.set(key, String(value));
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

function installBrowserStorage(): MemoryStorage {
  const localStorage = new MemoryStorage();
  (globalThis as unknown as { window: { localStorage: MemoryStorage } }).window = { localStorage };
  resetCareerSaveCacheForTests();
  resetIndexedDbConnectionForTests();
  return localStorage;
}

test('day 66 closes the transfer window and blocks buy, sell and negotiation', () => {
  const opened = createCareer(66);
  assert.equal(getTransferWindowStatus(1).isOpen, true);
  assert.equal(getTransferWindowStatus(66).isOpen, false);
  assert.equal(getTransferWindowStatus(66).windowName, 'Janela Fechada');

  const state = withClosedWindow(opened);
  const seller = state.clubs.find((club) => club.id !== state.userClubId && club.players.length > 16)!;
  const target = seller.players.find((player) => player.overall < 80) ?? seller.players[12];
  const saleTarget = getUserClub(state).players.find((player) => player.position !== 'GK')!;
  const budgetBefore = getUserClub(state).budget;
  const squadBefore = getUserClub(state).players.length;

  const bought = buyPlayerFromClub(state, seller.id, target.id, Math.max(target.marketValue, 1_000_000));
  assert.equal(bought.error, TRANSFER_WINDOW_CLOSED_MESSAGE);
  assert.equal(getUserClub(bought.state).players.length, squadBefore);
  assert.equal(getUserClub(bought.state).budget, budgetBefore);

  const negotiated = negotiateTransferOffer(state, {
    clubId: seller.id,
    playerId: target.id,
    offerAmount: Math.max(target.marketValue, 1_000_000),
    sellOnRateBps: 0,
    releaseClauseAmount: 0,
  });
  assert.equal(negotiated.outcome, 'rejected');
  assert.equal(negotiated.message, TRANSFER_WINDOW_CLOSED_MESSAGE);
  assert.equal(getUserClub(negotiated.state).players.some((player) => player.id === target.id), false);

  const sold = sellPlayerFromClub(state, saleTarget.id);
  assert.equal(sold.error, TRANSFER_WINDOW_CLOSED_MESSAGE);
  assert.equal(getUserClub(sold.state).players.some((player) => player.id === saleTarget.id), true);
  assert.equal(getUserClub(sold.state).budget, budgetBefore);
});

test('open window still allows a completed sale on day 1', () => {
  const state = createCareer(11);
  const saleTarget = getUserClub(state).players.find((player) => player.position !== 'GK')!;
  const sold = sellPlayerFromClub(state, saleTarget.id);
  assert.equal(sold.error, undefined);
  assert.equal(getUserClub(sold.state).players.some((player) => player.id === saleTarget.id), false);
});

test('sale cannot reduce the user squad below 18 players', () => {
  const base = createCareer(18);
  const withSquadSize = (size: number): GameState => ({
    ...base,
    clubs: base.clubs.map((club) =>
      club.id === base.userClubId ? { ...club, players: club.players.slice(0, size) } : club
    ),
  });

  const eighteen = withSquadSize(18);
  const blockedTarget = getUserClub(eighteen).players.find((player) => player.position !== 'GK')!;
  const blocked = sellPlayerFromClub(eighteen, blockedTarget.id);
  assert.match(blocked.error ?? '', /18 jogadores/);
  assert.equal(getUserClub(blocked.state).players.length, 18);

  const nineteen = withSquadSize(19);
  const allowedTarget = getUserClub(nineteen).players.find((player) => player.position !== 'GK')!;
  const sold = sellPlayerFromClub(nineteen, allowedTarget.id);
  assert.equal(sold.error, undefined);
  assert.equal(getUserClub(sold.state).players.length, 18);
});

test('calendar advancement stops when the user squad has fewer than 18 players', () => {
  const base = createCareer(28);
  const shortSquad: GameState = {
    ...base,
    clubs: base.clubs.map((club) =>
      club.id === base.userClubId ? { ...club, players: club.players.slice(0, 17) } : club
    ),
  };

  assert.equal(advanceDay(shortSquad), shortSquad);
  for (const result of [advanceToNextEventSmart(shortSquad), advanceToMatchdaySmart(shortSquad)]) {
    assert.equal(result.state, shortSquad);
    assert.equal(result.daysAdvanced, 0);
    assert.match(result.stopReason ?? '', /18 jogadores/);
  }
});

test('direct loan cannot reduce an 18-player squad, but succeeds from 19', () => {
  const base = createCareer(81);
  const destination = base.clubs.find((club) => club.id !== base.userClubId)!;
  const eighteen = withSquadSize(base, 18);
  const eighteenTarget = getUserClub(eighteen).players[0];
  const blocked = loanOutPlayer(eighteen, eighteenTarget.id, destination.id);
  assert.match(blocked.error ?? '', /18 jogadores/);
  assert.equal(blocked.state, eighteen);
  assert.equal(getUserClub(blocked.state).players.length, 18);

  const nineteen = withSquadSize(base, 19);
  const nineteenTarget = getUserClub(nineteen).players[0];
  const allowed = loanOutPlayer(nineteen, nineteenTarget.id, destination.id);
  assert.equal(allowed.error, undefined);
  assert.equal(getUserClub(allowed.state).players.length, 18);
  assert.equal(getUserClub(allowed.state).players.some((player) => player.id === nineteenTarget.id), false);
});

test('accepting a loan offer cannot reduce an 18-player squad, but succeeds from 19', () => {
  const base = createCareer(82);
  const destination = base.clubs.find((club) => club.id !== base.userClubId)!;
  const makeOffer = (state: GameState): LoanOffer => {
    const target = getUserClub(state).players[0];
    return {
      id: `offer-${target.id}`,
      playerId: target.id,
      playerName: target.name,
      fromClubName: destination.name,
      fromClubShort: destination.shortName,
      country: destination.country,
      tierLabel: 'Liga nacional',
      wageSharePct: 50,
      loanFee: 100_000,
      weeks: 20,
      expiresDay: state.currentDay + 10,
    };
  };

  const eighteen = withSquadSize(base, 18);
  const blocked = acceptLoanOffer({ ...eighteen, loanOffers: [makeOffer(eighteen)] }, `offer-${getUserClub(eighteen).players[0].id}`);
  assert.match(blocked.error ?? '', /18 jogadores/);
  assert.equal(blocked.state.loanOffers?.length, 1);
  assert.equal(getUserClub(blocked.state).players.length, 18);

  const nineteen = withSquadSize(base, 19);
  const offer = makeOffer(nineteen);
  const allowed = acceptLoanOffer({ ...nineteen, loanOffers: [offer] }, offer.id);
  assert.equal(allowed.error, undefined);
  assert.equal(getUserClub(allowed.state).players.length, 18);
  assert.equal(getUserClub(allowed.state).players.some((player) => player.id === offer.playerId), false);
});

test('round simulation leaves a 17-player save unchanged and runs normally with 18', () => {
  const base = createCareer(83);
  const shortSquad = withSquadSize(base, 17);
  assert.equal(simulateCurrentRound(shortSquad, () => 0.42), shortSquad);

  const rejectedCommand = executeCareerCommand(shortSquad, { type: 'simulate_round', payload: { seed: 42 } });
  assert.equal(rejectedCommand.ok, false);
  assert.equal(rejectedCommand.state, shortSquad);
  assert.equal(rejectedCommand.events.length, 0);
  assert.match(rejectedCommand.errors.join(' '), /18 jogadores/);

  const eighteen = withSquadSize(base, 18);
  const fixture = eighteen.fixtures.find(
    (item) => !item.played && (item.homeClubId === eighteen.userClubId || item.awayClubId === eighteen.userClubId)
  )!;
  const validCommand = executeCareerCommand(
    eighteen,
    { type: 'simulate_round', payload: { seed: 42 } }
  );
  assert.equal(validCommand.ok, true, validCommand.errors.join(' '));
  assert.notEqual(validCommand.state, eighteen);
  assert.equal(getUserClub(validCommand.state).players.length, 18);
  assert.equal(validCommand.state.fixtures.find((item) => item.id === fixture.id)?.played, true);
});

test('reload repair removes an injured starter and the match does not use him', () => {
  const started = createCareer(19);
  const club = getUserClub(started);
  const injuredStarter = club.players.find((player) => club.startingIds.includes(player.id) && player.position !== 'GK')!;
  const corrupted: GameState = {
    ...started,
    clubs: started.clubs.map((item) =>
      item.id === started.userClubId
        ? {
            ...item,
            startingIds: item.startingIds.includes(injuredStarter.id)
              ? item.startingIds
              : [injuredStarter.id, ...item.startingIds.slice(0, 10)],
            players: item.players.map((player) =>
              player.id === injuredStarter.id
                ? { ...player, injuredDays: 8, status: 'injured' as const }
                : player
            ),
          }
        : item
    ),
  };

  const migrated = migrateGameState(corrupted);
  const repairedClub = getUserClub(migrated);
  assert.equal(repairedClub.startingIds.includes(injuredStarter.id), false);
  assert.equal(repairedClub.startingIds.length, 11);
  assert.equal(
    repairedClub.startingIds.every((id) => {
      const player = repairedClub.players.find((item) => item.id === id);
      return Boolean(player && player.injuredDays === 0);
    }),
    true
  );

  const opponent = migrated.clubs.find((item) => item.id !== migrated.userClubId)!;
  const fixture = migrated.fixtures.find(
    (item) => item.homeClubId === migrated.userClubId || item.awayClubId === migrated.userClubId
  )!;
  const userIsHome = fixture.homeClubId === migrated.userClubId;
  const result = simulateMatch(
    fixture,
    userIsHome ? repairedClub : opponent,
    userIsHome ? opponent : repairedClub,
    () => 0.42,
    migrated.userClubId,
    undefined,
    1901
  );
  const userStarters = userIsHome ? result.homeStarterIds : result.awayStarterIds;
  assert.equal(userStarters.includes(injuredStarter.id), false);
  assert.equal(userStarters.length, 11);
});

test('load normalization removes a suspended starter and reports unreadable local saves', () => {
  const localStorage = installBrowserStorage();
  const started = createCareer(43);
  const club = getUserClub(started);
  const suspendedStarter = club.players.find(
    (player) => club.startingIds.includes(player.id) && player.position !== 'GK'
  )!;
  const suspendedSave: GameState = {
    ...started,
    slotKey: 'auto',
    clubs: started.clubs.map((item) =>
      item.id === started.userClubId
        ? {
            ...item,
            players: item.players.map((player) =>
              player.id === suspendedStarter.id
                ? { ...player, suspensionMatches: 2, status: 'suspended' as const }
                : player
            ),
          }
        : item
    ),
  };
  localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify([suspendedSave]));

  const loaded = loadAllSaves().find((save) => save.saveId === suspendedSave.saveId);
  assert.ok(loaded);
  const repairedClub = getUserClub(loaded);
  assert.equal(repairedClub.startingIds.includes(suspendedStarter.id), false);
  assert.equal(
    repairedClub.startingIds.every((id) => {
      const player = repairedClub.players.find((item) => item.id === id);
      return Boolean(player && (player.suspensionMatches ?? 0) === 0 && player.status !== 'suspended');
    }),
    true
  );

  installBrowserStorage().setItem(SAVE_STORAGE_KEY, '{invalid json');
  loadAllSaves();
  assert.match(getSaveLoadWarnings().join(' '), /carreira salva.*ignorada/i);
});

test('saving and reloading a corrupted injured lineup persists the healthy XI', async () => {
  const localStorage = installBrowserStorage();
  const idb = installFakeIndexedDb();
  const started = createCareer(23);
  const club = getUserClub(started);
  const injuredStarter = club.startingIds[3];
  const corrupted: GameState = {
    ...started,
    slotKey: 'auto',
    clubs: started.clubs.map((item) =>
      item.id === started.userClubId
        ? {
            ...item,
            players: item.players.map((player) =>
              player.id === injuredStarter
                ? { ...player, injuredDays: 6, status: 'injured' as const }
                : player
            ),
          }
        : item
    ),
  };

  idb.saves.data.set('auto', {
    slotKey: 'auto',
    version: corrupted.version,
    updatedAt: corrupted.updatedAt,
    state: corrupted,
  });

  resetCareerSaveCacheForTests();
  localStorage.removeItem(SAVE_STORAGE_KEY);
  localStorage.removeItem(SAVE_INDEX_STORAGE_KEY);
  const recovered = await syncIndexedDbSlotsToLocal();
  await flushPendingCareerSaves();

  const stored = idb.saves.data.get('auto') as { state: GameState } | undefined;
  const latest = getLatestSave();
  assert.ok(recovered.auto);
  assert.ok(stored?.state);
  assert.ok(latest);
  assert.equal(getUserClub(recovered.auto!).startingIds.includes(injuredStarter), false);
  assert.equal(getUserClub(stored.state).startingIds.includes(injuredStarter), false);
  assert.equal(getUserClub(latest).startingIds.includes(injuredStarter), false);
  assert.deepEqual(getUserClub(stored.state).startingIds, getUserClub(latest).startingIds);
});

test('injured outfield starter is replaced by a positional backup, not an extra goalkeeper', () => {
  const started = createCareer(41);
  const club = getUserClub(started);
  const outfieldStarter = club.players.find(
    (player) => club.startingIds.includes(player.id) && player.position !== 'GK'
  )!;
  const repaired = repairUnavailableUserStarters({
    ...started,
    clubs: started.clubs.map((item) =>
      item.id === started.userClubId
        ? {
            ...item,
            players: item.players.map((player) =>
              player.id === outfieldStarter.id
                ? { ...player, injuredDays: 7, status: 'injured' as const }
                : player
            ),
          }
        : item
    ),
  });
  const nextClub = getUserClub(repaired);
  const nextPlayers = nextClub.startingIds.map((id) => nextClub.players.find((player) => player.id === id)!);
  assert.equal(nextClub.startingIds.includes(outfieldStarter.id), false);
  assert.equal(nextPlayers.filter((player) => player.position === 'GK').length, 1);
  assert.equal(nextPlayers.every((player) => player.injuredDays === 0), true);
  const replacement = nextPlayers.find((player) => !club.startingIds.includes(player.id));
  assert.ok(replacement);
  assert.notEqual(replacement?.position, 'GK');
});

test('saveGameState repairs an injured starter before writing the autosave', () => {
  installBrowserStorage();
  const started = createCareer(29);
  const club = getUserClub(started);
  const injuredStarter = club.startingIds[4];
  const corrupted = repairUnavailableUserStarters({
    ...started,
    clubs: started.clubs.map((item) =>
      item.id === started.userClubId
        ? {
            ...item,
            players: item.players.map((player) =>
              player.id === injuredStarter
                ? { ...player, injuredDays: 5, status: 'injured' as const }
                : player
            ),
          }
        : item
    ),
  });
  assert.equal(getUserClub(corrupted).startingIds.includes(injuredStarter), false);
  saveGameState({
    ...started,
    clubs: started.clubs.map((item) =>
      item.id === started.userClubId
        ? {
            ...item,
            players: item.players.map((player) =>
              player.id === injuredStarter
                ? { ...player, injuredDays: 5, status: 'injured' as const }
                : player
            ),
          }
        : item
    ),
  });
  const latest = getLatestSave();
  assert.ok(latest);
  assert.equal(getUserClub(latest).startingIds.includes(injuredStarter), false);
});
