import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFictionalDataPack } from '../data/packs/fictionalPack';
import { createGameStateFromDataPack } from '../data/packs/loader';
import { buildPrivateRealBlueprintPack } from '../data/packs/privateRealCatalog';
import { validateDataPack } from '../data/packs/validator';
import { catalogNameKey, isPlaceholderPersonName } from './nameGenerator';
import { listAllPrivateRealCatalogFullNames } from '../data/packs/privateRealCatalog';
import { validateGameWorld } from './worldValidator';
import { createNewGameState } from './worldGenerator';
import { SENIOR_SQUAD_SIZE, YOUTH_SQUAD_SIZE } from './squadPopulation';
import type { Club, Player } from './types';

const coach = {
  name: 'Rafael Mendes',
  nationality: 'Brasil',
  philosophy: 'equilibrado' as const,
};

function assertPlayablePlayer(player: Player, label: string) {
  assert.equal(isPlaceholderPersonName(player.name), false, `${label} nome placeholder`);
  assert.ok(player.name.trim().split(/\s+/).length >= 2, `${label} precisa de nome completo`);
  assert.ok(player.age >= 15 && player.age <= 50, `${label} idade inválida ${player.age}`);
  assert.ok(player.overall >= 45 && player.overall <= 96, `${label} overall inválido`);
  assert.ok(player.potential >= player.overall && player.potential <= 97, `${label} potencial inválido`);
  assert.ok(player.contractYears >= 1 && player.contractYears <= 5, `${label} contrato inválido`);
  assert.ok(player.weeklyWage > 0 && player.marketValue > 0, `${label} valores inválidos`);
  assert.ok(player.stamina >= 0 && player.stamina <= 100);
  assert.ok(player.morale >= 0 && player.morale <= 100);
  const attrs = player.attributes;
  for (const key of ['pac', 'sho', 'pas', 'dri', 'def', 'phy', 'vis', 'dec', 'ldr', 'gk'] as const) {
    assert.ok(Number.isFinite(attrs[key]) && attrs[key] >= 12 && attrs[key] <= 98, `${label} atributo ${key}`);
  }
  if (player.position === 'GK') {
    assert.ok(attrs.gk >= 50, `${label} goleiro com reflexo baixo`);
  } else {
    assert.ok(attrs.gk <= 40, `${label} jogador de linha com GK alto`);
  }
  if (player.position === 'ST') {
    assert.ok(attrs.sho + 8 >= attrs.def, `${label} atacante sem perfil ofensivo`);
  }
  if (player.position === 'CB') {
    assert.ok(attrs.def + 4 >= attrs.sho, `${label} zagueiro sem perfil defensivo`);
  }
}

function assertGameReadyClub(club: Club) {
  assert.equal(club.players.length, SENIOR_SQUAD_SIZE, `${club.name} elenco sênior`);
  assert.ok(club.players.filter((p) => p.position === 'GK').length >= 2, `${club.name} goleiros`);
  assert.equal(club.youthAcademy.length, YOUTH_SQUAD_SIZE, `${club.name} base`);
  assert.equal(club.startingIds.length, 11, `${club.name} titulares`);
  assert.ok(club.captainId && club.players.some((p) => p.id === club.captainId));
  assert.ok(club.penaltyTakerId && club.players.some((p) => p.id === club.penaltyTakerId));
  const ids = new Set<string>();
  for (const player of [...club.players, ...club.youthAcademy]) {
    assert.equal(ids.has(player.id), false, `ID duplicado ${player.id}`);
    ids.add(player.id);
    assertPlayablePlayer(player, `${club.shortName}:${player.name}`);
  }
  for (const youth of club.youthAcademy) {
    assert.equal(youth.isYouthProspect, true);
    assert.ok(youth.age >= 16 && youth.age <= 19, `${club.name} jovem fora da faixa`);
  }
}

test('generic career populates every fictional club with a full game-ready squad', () => {
  const state = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach,
    seed: 2026,
    includeLowerDivisions: true,
  });

  assert.equal(state.clubs.length, 56);
  const names = new Set<string>();
  for (const club of state.clubs) {
    assertGameReadyClub(club);
    for (const player of [...club.players, ...club.youthAcademy]) {
      assert.equal(names.has(player.name), false, `Nome duplicado ${player.name}`);
      names.add(player.name);
    }
  }
  const validation = validateGameWorld(state);
  assert.equal(validation.valid, true, validation.errors.slice(0, 5).map((e) => e.message).join(' | '));
});

test('fictional data pack keeps generated names unique and statistically playable', () => {
  const pack = buildFictionalDataPack(2026, { includeLowerDivisions: true });
  const validation = validateDataPack(pack);
  assert.equal(validation.valid, true);
  assert.equal(pack.clubs.length, 56);

  const names = new Set<string>();
  for (const club of pack.clubs) {
    const seniors = pack.players.filter((p) => p.clubId === club.id && !p.isYouthProspect);
    const youth = pack.players.filter((p) => p.clubId === club.id && p.isYouthProspect);
    assert.equal(seniors.length, SENIOR_SQUAD_SIZE);
    assert.equal(youth.length, YOUTH_SQUAD_SIZE);
    for (const player of [...seniors, ...youth]) {
      assert.ok(player.attributes, `${player.name} sem atributos`);
      assert.ok(player.contractYears && player.contractYears >= 1);
      assert.equal(names.has(player.name), false, `Nome duplicado ${player.name}`);
      names.add(player.name);
    }
  }

  const loaded = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach,
    seed: 77,
  });
  assert.equal(loaded.error, undefined);
  assert.ok(loaded.state);
  for (const club of loaded.state!.clubs) assertGameReadyClub(club);
});

test('private real packs keep catalog names and fill every club without fallback', () => {
  for (const region of ['brasil', 'america_sul', 'europa', 'mundo'] as const) {
    const pack = buildPrivateRealBlueprintPack(region, 2026);
    const validation = validateDataPack(pack);
    assert.equal(validation.valid, true, `${region} pack inválido`);
    assert.equal(validation.summary.clubsNeedingFallback.length, 0);

    const catalogNames = new Set(
      pack.players
        .filter((p) => !p.id.includes('-depth-') && !p.id.includes('-youth-'))
        .map((p) => p.name.toLowerCase())
    );
    const generatedNames = new Set<string>();
    for (const player of pack.players) {
      assert.equal(isPlaceholderPersonName(player.name), false);
      const generated = player.id.includes('-depth-') || player.id.includes('-youth-');
      if (generated) {
        assert.equal(generatedNames.has(player.name.toLowerCase()), false, `Nome gerado duplicado no pack ${region}: ${player.name}`);
        assert.equal(catalogNames.has(player.name.toLowerCase()), false, `Nome gerado colide com o catálogo: ${player.name}`);
        generatedNames.add(player.name.toLowerCase());
      }
      assert.ok(player.attributes, `${player.name} sem atributos`);
      assert.ok(player.contractYears && player.contractYears >= 1 && player.contractYears <= 5);
    }

    const loaded = createGameStateFromDataPack(pack, {
      userClubId: pack.clubs[0].id,
      leagueId: pack.competitions[0].id,
      coach,
      seed: 2026,
      allowIncompleteFallback: false,
    });
    assert.equal(loaded.error, undefined, loaded.error);
    assert.ok(loaded.state);
    assert.equal(loaded.state!.clubs.length, pack.clubs.length);

    const starNames = new Set(
      pack.players.filter((p) => p.id.startsWith('real-pl-') && !p.id.includes('-depth-') && !p.id.includes('-youth-')).map((p) => p.name)
    );
    for (const club of loaded.state!.clubs) {
      assertGameReadyClub(club);
      for (const star of pack.players.filter((p) => p.clubId === club.id && starNames.has(p.name))) {
        assert.ok(
          club.players.some((p) => p.id === star.id && p.name === star.name),
          `${club.name} perdeu o nome real ${star.name}`
        );
      }
    }
  }
});

function catalogNameSet(): Set<string> {
  return new Set(listAllPrivateRealCatalogFullNames().map((name) => catalogNameKey(name)));
}

function assertNoCatalogCollision(name: string, catalog: Set<string>, label: string) {
  assert.equal(catalog.has(catalogNameKey(name)), false, `${label} colide com o catálogo real: ${name}`);
}

test('generated names never collide with the full private real catalog across regions', () => {
  const catalog = catalogNameSet();
  assert.ok(catalog.has(catalogNameKey('Bernardo Silva')));
  assert.ok(catalog.has(catalogNameKey('Lautaro Martínez')));
  assert.ok(catalog.has(catalogNameKey('Thiago Silva')));
  assert.ok(catalog.has(catalogNameKey('Fábio Lopes')));
  assert.ok(catalog.has(catalogNameKey('Cássio Ramos')));
  assert.ok(catalog.has(catalogNameKey('Léo Pereira')));

  const fictional = buildFictionalDataPack(2026, { includeLowerDivisions: true });
  for (const player of fictional.players) {
    assertNoCatalogCollision(player.name, catalog, `pacote fictício ${player.id}`);
  }
  for (const staff of fictional.staff) {
    assertNoCatalogCollision(staff.name, catalog, `staff fictício ${staff.id}`);
  }

  const career = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach,
    seed: 2026,
    includeLowerDivisions: true,
  });
  for (const club of career.clubs) {
    for (const player of [...club.players, ...club.youthAcademy]) {
      assertNoCatalogCollision(player.name, catalog, `carreira ${club.shortName}`);
    }
    for (const staff of club.staff ?? []) {
      assertNoCatalogCollision(staff.name, catalog, `staff ${club.shortName}`);
    }
  }
  for (const player of career.freeAgents) {
    assertNoCatalogCollision(player.name, catalog, 'agente livre');
  }
  for (const staff of career.staffMarket ?? []) {
    assertNoCatalogCollision(staff.name, catalog, `mercado de staff ${staff.id}`);
  }

  for (const region of ['brasil', 'america_sul', 'europa', 'mundo'] as const) {
    const pack = buildPrivateRealBlueprintPack(region, 2026);
    for (const player of pack.players) {
      const generated = player.id.includes('-depth-') || player.id.includes('-youth-');
      if (generated) {
        assertNoCatalogCollision(player.name, catalog, `${region} ${player.id}`);
      }
    }
  }

  const brasil = buildPrivateRealBlueprintPack('brasil', 2026);
  const paysanduYouth = brasil.players.filter((p) => p.clubId === 'real-paysandu' && p.isYouthProspect);
  assert.equal(paysanduYouth.some((p) => catalogNameKey(p.name) === catalogNameKey('Bernardo Silva')), false);

  const south = buildPrivateRealBlueprintPack('america_sul', 2026);
  const estudiantes = south.clubs.find((c) => /estudiantes/i.test(c.name) || c.id.includes('estudiantes'));
  assert.ok(estudiantes, 'Estudiantes precisa existir no pacote da América do Sul');
  const estudiantesFillers = south.players.filter(
    (p) => p.clubId === estudiantes!.id && (p.id.includes('-depth-') || p.id.includes('-youth-'))
  );
  assert.equal(
    estudiantesFillers.some((p) => catalogNameKey(p.name) === catalogNameKey('Lautaro Martínez')),
    false
  );
});

test('generated filler names follow club country instead of inventing catalog stars', () => {
  const pack = buildPrivateRealBlueprintPack('europa', 2026);
  const madrid = pack.clubs.find((c) => c.id === 'real-real-madrid');
  assert.ok(madrid);
  const fillers = pack.players.filter((p) => p.clubId === madrid!.id && p.id.includes('-depth-'));
  assert.ok(fillers.length >= 10);
  assert.ok(pack.players.some((p) => p.name === 'Kylian Mbappé' && p.clubId === madrid!.id));
  const spanishLike = fillers.filter((p) => p.nationality === 'Espanha');
  assert.ok(spanishLike.length >= Math.ceil(fillers.length * 0.6));
});
