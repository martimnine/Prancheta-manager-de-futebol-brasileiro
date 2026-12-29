import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFictionalDataPack } from '../data/packs/fictionalPack';
import { createNewGameState } from './worldGenerator';
import { migrateGameState } from './migration';
import { isPlaceholderPersonName, pickUniqueClubPlayerName } from './nameGenerator';

test('club-flavored generator stays unique and never emits placeholders', () => {
  const used = new Set<string>();
  let state = 2026;
  const rng = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const names = [
    pickUniqueClubPlayerName(rng, used, 'gk-rj', { country: 'Brasil', state: 'RJ', position: 'GK' }),
    pickUniqueClubPlayerName(rng, used, 'st-rs', { country: 'Brasil', state: 'RS', position: 'ST' }),
    pickUniqueClubPlayerName(rng, used, 'youth-pe', { country: 'Brasil', state: 'PE', position: 'LW', youth: true }),
    pickUniqueClubPlayerName(rng, used, 'ar-cm', { country: 'Argentina', position: 'CM' }),
    pickUniqueClubPlayerName(rng, used, 'es-cb', { country: 'Espanha', position: 'CB' }),
  ];
  assert.equal(new Set(names).size, names.length);
  for (const name of names) {
    assert.equal(isPlaceholderPersonName(name), false);
    assert.ok(name.trim().split(/\s+/).length >= 2);
  }
});

test('fictional data pack (all 4 divisions + free agents + staff) never emits placeholder names', () => {
  const pack = buildFictionalDataPack(2026, { includeLowerDivisions: true });
  assert.ok(pack.players.length > 1500, 'Expected full multi-division player pool');

  const seen = new Set<string>();
  for (const p of pack.players) {
    assert.equal(
      isPlaceholderPersonName(p.name),
      false,
      `Placeholder player name leaked: ${p.id} -> ${p.name}`
    );
    assert.equal(seen.has(p.name), false, `Duplicate generated name: ${p.name}`);
    seen.add(p.name);
  }
  for (const st of pack.staff) {
    assert.equal(
      isPlaceholderPersonName(st.name),
      false,
      `Placeholder staff name leaked: ${st.id} -> ${st.name}`
    );
  }
});

test('createNewGameState (full pyramid) and migrateGameState never emit or preserve Atleta fa-X placeholders', () => {
  const state = createNewGameState({
    userClubId: 'rnc',
    seed: 2026,
    includeLowerDivisions: true,
    coach: {
      name: 'Rafael Mendes',
      nationality: 'Brasil',
      philosophy: 'equilibrado',
      outfit: 'agasalho',
    },
  });
  const allNames: string[] = [
    ...state.freeAgents.map((p) => p.name),
    ...state.clubs.flatMap((c) => [
      ...c.players.map((p) => p.name),
      ...c.youthAcademy.map((p) => p.name),
      ...(c.staff ?? []).map((s) => s.name),
    ]),
    ...(state.staffMarket ?? []).map((s) => s.name),
  ];

  for (const name of allNames) {
    assert.equal(isPlaceholderPersonName(name), false, `Unexpected placeholder name: ${name}`);
  }

  // Simulate an old save that had persisted "Atleta fa-2" and "Prof. rnc-st-1"
  const corrupted = {
    ...state,
    freeAgents: state.freeAgents.map((fa, idx) =>
      idx === 0 ? { ...fa, id: 'fa-2', name: 'Atleta fa-2', shortName: 'A. fa-2' } : fa
    ),
    clubs: state.clubs.map((c, idx) =>
      idx === 0
        ? {
            ...c,
            staff: (c.staff ?? []).map((s, sIdx) =>
              sIdx === 0 ? { ...s, name: 'Prof. rnc-st-1' } : s
            ),
          }
        : c
    ),
    playerHistory: {
      ...(state.playerHistory ?? {}),
      'fa-2': {
        playerId: 'fa-2',
        playerName: 'Atleta fa-2',
        previousClubs: [],
        titles: [],
        injuries: [],
        transfers: [],
        overallProgression: [{ season: 2026, overall: 77 }],
        seasons: [],
      },
    },
  };

  const repaired = migrateGameState(corrupted);
  const fixedFa = repaired.freeAgents.find((p) => p.id === 'fa-2');
  assert.ok(fixedFa);
  assert.equal(isPlaceholderPersonName(fixedFa.name), false);
  assert.notEqual(fixedFa.shortName, 'A. fa-2');
  assert.equal(repaired.playerHistory?.['fa-2']?.playerName, fixedFa.name);

  const fixedStaff = repaired.clubs[0].staff?.[0];
  assert.ok(fixedStaff);
  assert.equal(isPlaceholderPersonName(fixedStaff.name), false);
});
