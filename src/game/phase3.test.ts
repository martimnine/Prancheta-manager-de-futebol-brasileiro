import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFictionalDataPack } from '../data/packs/fictionalPack';
import { createGameStateFromDataPack } from '../data/packs/loader';
import type { DataPack } from '../data/packs/types';
import { validateDataPack } from '../data/packs/validator';

test('Phase 3: fictional DataPack validates cleanly and loads into GameState v2.0', () => {
  const pack = buildFictionalDataPack(2026);
  const validation = validateDataPack(pack);

  assert.equal(validation.valid, true);
  assert.equal(validation.errors.length, 0);
  assert.equal(validation.summary.clubCount, 32);
  assert.equal(validation.summary.profile, 'fictional');

  const res = createGameStateFromDataPack(pack, {
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Ana Beatriz', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 9911,
  });

  assert.equal(res.error, undefined);
  assert.ok(res.state);
  assert.equal(res.state!.dataProfile, 'fictional');
  assert.equal(res.state!.saveMetadata?.dataPackVersion, pack.version);
  assert.equal(res.state!.clubs.length, 32);
  assert.equal(res.state!.clubs.filter((c) => c.leagueId === 'br-serie-a-2026').length, 20);
  assert.equal(res.state!.clubs.filter((c) => c.leagueId === 'br-serie-b-2026').length, 12);
  assert.equal(res.state!.clubs[0].players.length, 23);
  assert.equal(res.state!.clubs[0].youthAcademy.length, 5);
  assert.equal(res.state!.freeAgents.length, 24);
});

test('Phase 3: valid private-real DataPack preserves named players, staff, free agents, and history', () => {
  const base = buildFictionalDataPack(77);
  const subClubs = base.clubs.slice(0, 4).map((c, idx) => ({
    ...c,
    id: `priv-club-${idx + 1}`,
    name: `Clube Privado ${idx + 1}`,
    shortName: `CP${idx + 1}`,
    competitionId: 'priv-liga-2026',
    leagueId: 'priv-liga-2026',
  }));
  const subClubOldIds = new Map(base.clubs.slice(0, 4).map((c, idx) => [c.id, `priv-club-${idx + 1}`]));

  const subPlayers = base.players
    .filter((p) => p.clubId === null || subClubOldIds.has(p.clubId))
    .map((p, idx) => ({
      ...p,
      id: `priv-p-${idx + 1}`,
      name: `Atleta Privado ${idx + 1}`,
      clubId: p.clubId ? subClubOldIds.get(p.clubId)! : null,
      seasonHistory:
        idx === 0
          ? [{ season: 2025, clubName: 'Clube Anterior', appearances: 34, goals: 12, assists: 5, averageRating: 7.4 }]
          : undefined,
      injuryHistory: idx === 0 ? [{ season: 2025, day: 18, type: 'Entorse', days: 9 }] : undefined,
      transferHistory:
        idx === 0
          ? [{ season: 2025, day: 2, fromClubName: 'Clube Anterior', toClubName: 'Clube Privado 1', fee: 2_500_000, type: 'transfer' as const }]
          : undefined,
    }));

  const subStaff = base.staff
    .filter((s) => !s.clubId || subClubOldIds.has(s.clubId))
    .map((s, idx) => ({
      ...s,
      id: `priv-st-${idx + 1}`,
      clubId: s.clubId ? subClubOldIds.get(s.clubId)! : null,
    }));

  const privatePack: DataPack = {
    id: 'private-pack-test',
    name: 'Minha Liga Privada 2026',
    profile: 'private-real',
    season: 2026,
    clubs: subClubs,
    players: subPlayers,
    staff: subStaff,
    competitions: [
      {
        id: 'priv-liga-2026',
        name: 'Liga Privada 2026',
        shortName: 'LP 2026',
        type: 'league',
        tier: 1,
        season: 2026,
        clubIds: subClubs.map((c) => c.id),
      },
    ],
  };

  const v = validateDataPack(privatePack);
  assert.equal(v.valid, true, v.errors.map((e) => e.message).join('; '));

  const res = createGameStateFromDataPack(privatePack, {
    userClubId: 'priv-club-2',
    leagueId: 'priv-liga-2026',
    coach: { name: 'Marcelo Costa', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 555,
  });

  assert.equal(res.error, undefined);
  assert.ok(res.state);
  assert.equal(res.state!.dataProfile, 'private-real');
  assert.equal(res.state!.saveMetadata?.dataPackVersion, '2027.1');
  assert.equal(res.state!.dataPackName, 'Minha Liga Privada 2026');
  assert.equal(res.state!.userClubId, 'priv-club-2');
  assert.equal(res.state!.clubs.length, 4);
  assert.ok(res.state!.playerHistory?.['priv-p-1']);
  assert.equal(res.state!.playerHistory?.['priv-p-1'].seasons.length, 1);
  assert.equal(res.state!.playerHistory?.['priv-p-1'].injuries.length, 1);
  assert.equal(res.state!.playerHistory?.['priv-p-1'].transfers.length, 1);
});

test('Phase 3: validator rejects duplicates, nonexistent clubs, invalid positions, orphan players, missing GKs, and incomplete squads; fallback repairs cleanly', () => {
  const base = buildFictionalDataPack(10);
  const minimalClubs = base.clubs.slice(0, 2);

  // Build broken pack with every error type
  const brokenPack: DataPack = {
    id: 'broken-pack',
    name: 'Broken',
    profile: 'private-real',
    season: 2026,
    clubs: [minimalClubs[0], { ...minimalClubs[0] }], // DUPLICATE_CLUB_ID
    players: [
      {
        id: 'p1',
        name: 'Dup 1',
        age: 24,
        nationality: 'Brasil',
        position: 'ST',
        overall: 75,
        clubId: minimalClubs[0].id,
      },
      {
        id: 'p1', // DUPLICATE_PLAYER_ID
        name: 'Dup 2',
        age: 25,
        nationality: 'Brasil',
        position: 'XYZ' as never, // INVALID_POSITION
        overall: 75,
        clubId: 'non-existent-club', // MISSING_CLUB_REF
      },
      {
        id: 'p-orphan',
        name: 'Sem Clube Indefinido',
        age: 22,
        nationality: 'Brasil',
        position: 'CM',
        overall: 70,
        clubId: '', // ORPHAN_PLAYER_NO_CLUB
      },
    ],
    staff: [],
    competitions: [
      {
        id: 'comp-1',
        name: 'Liga 1',
        type: 'league',
        season: 2026,
        clubIds: [minimalClubs[0].id],
      },
    ],
  };

  const res = validateDataPack(brokenPack);
  assert.equal(res.valid, false);
  const codes = new Set(res.errors.map((e) => e.code));
  assert.ok(codes.has('DUPLICATE_CLUB_ID'));
  assert.ok(codes.has('DUPLICATE_PLAYER_ID'));
  assert.ok(codes.has('INVALID_POSITION'));
  assert.ok(codes.has('MISSING_CLUB_REF'));
  assert.ok(codes.has('ORPHAN_PLAYER_NO_CLUB'));
  assert.ok(codes.has('MISSING_GOALKEEPERS'));
  assert.ok(codes.has('INCOMPLETE_SQUAD'));

  // Test procedural fallback completion on an incomplete-but-structurally-clean pack
  const partialPack: DataPack = {
    id: 'partial-pack',
    name: 'Base Parcial',
    profile: 'private-real',
    season: 2026,
    clubs: base.clubs.slice(0, 2),
    players: [
      {
        id: 'named-star-1',
        name: 'Camisa 10 Nomeado',
        age: 26,
        nationality: 'Brasil',
        position: 'AM',
        overall: 84,
        clubId: base.clubs[0].id,
      },
    ],
    staff: [],
    competitions: [
      {
        id: 'partial-comp',
        name: 'Torneio Parcial',
        type: 'league',
        season: 2026,
        clubIds: base.clubs.slice(0, 2).map((c) => c.id),
      },
    ],
  };

  // Fails strict validation
  assert.equal(validateDataPack(partialPack).valid, false);

  // Succeeds with allowIncompleteFallback: true and completes squads to 23 senior + >=2 GK
  const fallbackLoaded = createGameStateFromDataPack(partialPack, {
    userClubId: base.clubs[0].id,
    leagueId: 'partial-comp',
    coach: { name: 'Fallback Coach', nationality: 'Brasil', philosophy: 'equilibrado' },
    allowIncompleteFallback: true,
    seed: 99,
  });

  assert.equal(fallbackLoaded.error, undefined);
  assert.ok(fallbackLoaded.state);
  assert.equal(fallbackLoaded.state!.clubs[0].players.length, 23);
  assert.ok(fallbackLoaded.state!.clubs[0].players.some((p) => p.id === 'named-star-1'));
  assert.ok(
    fallbackLoaded.state!.clubs[0].players.filter((p) => p.position === 'GK').length >= 2
  );
  assert.equal(fallbackLoaded.state!.clubs[1].players.length, 23);
});
