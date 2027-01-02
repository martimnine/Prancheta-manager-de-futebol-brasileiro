import assert from 'node:assert/strict';
import test from 'node:test';
import fictionalWorld2027Json from './fictionalWorld2027.json';
import privateRealWorld2027_1Json from './privateRealWorld2027_1.json';
import privateRealWorld2027Json from './privateRealWorld2027.json';
import type { DataPack } from './types';
import { buildFictional2027DataPack } from './fictionalWorld2027';
import { createGameStateFromDataPack } from './loader';
import { migrateGameState } from '../../game/migration';

const norm = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

test('fictionalWorld2027.json tem 250 clubes com identidades autênticas, sem Não informado e siglas limpas', () => {
  const fic = fictionalWorld2027Json as DataPack;
  const real = privateRealWorld2027_1Json as DataPack;

  assert.equal(fic.clubs.length, 250);
  const realNames = new Set(real.clubs.map((c) => norm(c.name)));
  const realShorts = new Set(real.clubs.map((c) => norm(c.shortName)));

  const seenNames = new Set<string>();
  const seenShorts = new Set<string>();

  for (const club of fic.clubs) {
    assert.ok(club.name.trim().length >= 4, `nome vazio/curto: ${club.id}`);
    assert.equal(
      /n[ãa]o informad/i.test(`${club.name} ${club.city} ${club.state} ${club.stadium}`),
      false,
      `placeholder "Não informado" em ${club.id}: ${club.name} (${club.city}/${club.state} · ${club.stadium})`
    );
    assert.notEqual(club.state, '—', `UF/estado placeholder em ${club.id}`);
    assert.equal(/\s\d+$/.test(club.name), false, `sufixo numérico placeholder em ${club.id}: ${club.name}`);
    assert.equal(
      /^(Laranja e preto|Azul e Branco|Rubro-Branco|Dourado e verde|Verde e dourado) de /i.test(club.name),
      false,
      `nome robótico de cor em ${club.id}: ${club.name}`
    );
    assert.match(club.shortName, /^[A-Z]{3}$/, `sigla inválida em ${club.id}: ${club.shortName}`);
    assert.equal(club.shortName.startsWith('FIC'), false, `sigla com prefixo FIC em ${club.id}: ${club.shortName}`);
    assert.equal(realNames.has(norm(club.name)), false, `nome real vazado em ${club.id}: ${club.name}`);
    assert.equal(realShorts.has(norm(club.shortName)), false, `sigla real repetida em ${club.id}: ${club.shortName}`);
    assert.equal(seenNames.has(norm(club.name)), false, `nome duplicado: ${club.name}`);
    assert.equal(seenShorts.has(norm(club.shortName)), false, `sigla duplicada: ${club.shortName}`);
    seenNames.add(norm(club.name));
    seenShorts.add(norm(club.shortName));
  }
});

test('bases reais 2027 têm 100% dos clubes com cidade, estado e estádio válidos', () => {
  for (const [label, pack] of [
    ['privateRealWorld2027_1.json', privateRealWorld2027_1Json as DataPack],
    ['privateRealWorld2027.json', privateRealWorld2027Json as DataPack],
  ] as const) {
    for (const club of pack.clubs) {
      assert.ok(club.city && !/n[ãa]o informad/i.test(club.city), `${label} sem cidade: ${club.name}`);
      assert.ok(club.state && club.state !== '—', `${label} sem estado: ${club.name}`);
      assert.ok(club.stadium && !/n[ãa]o informad/i.test(club.stadium), `${label} sem estádio: ${club.name}`);
    }
  }
});

test('migrateGameState repara automaticamente saves antigos com clubes "de Não informado"', () => {
  const pack = buildFictional2027DataPack('brasil');
  const created = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach: {
      name: 'Treinador Teste',
      nationality: 'Brasil',
      philosophy: 'equilibrado',
      outfit: 'agasalho',
      assetOrigin: 'generated-fallback',
    },
    allowIncompleteFallback: true,
    regionId: 'brasil',
    seed: 2027,
  });
  assert.ok(created.state);

  // Simular save legado com o bug "Azul e Branco de Não informado 33" no Novorizontino (fic27-club-189)
  const corrupted = {
    ...created.state,
    clubs: created.state.clubs.map((club) =>
      club.id === 'fic27-club-189'
        ? {
            ...club,
            name: 'Azul e Branco de Não informado 33',
            shortName: 'AEB50',
            city: 'Não informado',
            state: '—',
            stadium: 'Não informado',
          }
        : club
    ),
  };

  const migrated = migrateGameState(corrupted);
  const fixedClub = migrated.clubs.find((club) => club.id === 'fic27-club-189');
  assert.ok(fixedClub);
  assert.equal(fixedClub.name, 'Tigre do Vale');
  assert.equal(fixedClub.shortName, 'TGV');
  assert.equal(fixedClub.city, 'Novo Horizonte');
  assert.equal(fixedClub.state, 'SP');
  assert.equal(fixedClub.stadium, 'Estádio Jorge Ismael de Biasi');
});

const INVALID_PLAYER_NAME_RE =
  /\[FICT|FICT[ÍI]C|Reserva\s+|Jogador\s+|Atleta\s+|Placeholder|Unknown|Desconhecid|Sem nome|\bTBD\b|\bN\/A\b|\d|\[|\]/i;

test('ZERO atletas nos packs 2027 contêm [FICT, Reserva, colchetes ou dígitos no nome', () => {
  const packs = [
    ['privateRealWorld2027_1.json', privateRealWorld2027_1Json as DataPack],
    ['privateRealWorld2027.json', privateRealWorld2027Json as DataPack],
    ['fictionalWorld2027.json', fictionalWorld2027Json as DataPack],
  ] as const;

  for (const [label, pack] of packs) {
    assert.ok(pack.players.length > 0, `${label}: pack sem jogadores`);
    for (const player of pack.players) {
      assert.ok(
        player.name && player.name.trim().length >= 2,
        `${label}: nome vazio/curto em ${player.id}`
      );
      assert.equal(
        INVALID_PLAYER_NAME_RE.test(player.name),
        false,
        `${label}: nome inválido/placeholder em ${player.id}: "${player.name}"`
      );
      if (typeof player.shortName === 'string') {
        assert.equal(
          INVALID_PLAYER_NAME_RE.test(player.shortName),
          false,
          `${label}: shortName inválido/placeholder em ${player.id}: "${player.shortName}"`
        );
      }
    }
  }
});

test('migrateGameState repara automaticamente saves antigos com jogadores [FICTÍCIO] Reserva em clubes e freeAgents', () => {
  const pack = buildFictional2027DataPack('brasil');
  const created = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach: {
      name: 'Treinador Teste',
      nationality: 'Brasil',
      philosophy: 'equilibrado',
      outfit: 'agasalho',
      assetOrigin: 'generated-fallback',
    },
    allowIncompleteFallback: true,
    regionId: 'brasil',
    seed: 2027,
  });
  assert.ok(created.state);

  const firstClub = created.state.clubs[0];
  const samplePlayerA = firstClub.players[0];
  const samplePlayerB = firstClub.players[1];
  const corruptedFreeAgent = {
    ...firstClub.players[2],
    id: 'legacy-fa-fict-01',
    name: '[FICTÍCIO] Reserva GK 01',
    shortName: 'F. 01',
    nationality: 'Inglaterra',
  };

  const corrupted = {
    ...created.state,
    clubs: created.state.clubs.map((club, idx) =>
      idx === 0
        ? {
            ...club,
            players: club.players.map((p) => {
              if (p.id === samplePlayerA.id) {
                return {
                  ...p,
                  name: '[FICTÍCIO] Reserva CM 04',
                  shortName: 'F. 04',
                  nationality: 'Brasil',
                };
              }
              if (p.id === samplePlayerB.id) {
                return {
                  ...p,
                  name: '[FICTÍCIINHO] Reserva CB 01a',
                  shortName: 'F. 01a',
                  nationality: 'Argentina',
                };
              }
              return p;
            }),
          }
        : club
    ),
    freeAgents: [...created.state.freeAgents, corruptedFreeAgent],
  };

  const migrated = migrateGameState(corrupted);
  const repairedClub = migrated.clubs[0];
  const fixedA = repairedClub.players.find((p) => p.id === samplePlayerA.id);
  const fixedB = repairedClub.players.find((p) => p.id === samplePlayerB.id);
  const fixedFa = migrated.freeAgents.find((p) => p.id === 'legacy-fa-fict-01');

  assert.ok(fixedA && fixedB && fixedFa);
  for (const player of [fixedA, fixedB, fixedFa]) {
    assert.equal(INVALID_PLAYER_NAME_RE.test(player.name), false, `nome ainda inválido: ${player.name}`);
    assert.ok(player.shortName, `shortName ausente em ${player.id}`);
    assert.equal(
      INVALID_PLAYER_NAME_RE.test(player.shortName),
      false,
      `shortName ainda inválido: ${player.shortName}`
    );
  }

  // Idempotência: segunda migração não altera nomes já reparados
  const migratedTwice = migrateGameState(migrated);
  assert.equal(
    migratedTwice.clubs[0].players.find((p) => p.id === samplePlayerA.id)?.name,
    fixedA.name
  );
  assert.equal(
    migratedTwice.freeAgents.find((p) => p.id === 'legacy-fa-fict-01')?.name,
    fixedFa.name
  );
});
