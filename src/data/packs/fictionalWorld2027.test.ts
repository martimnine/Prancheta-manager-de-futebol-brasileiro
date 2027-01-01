import assert from 'node:assert/strict';
import test from 'node:test';
import type { CoachProfile, RegionId } from '../../game/types';
import privateRealWorld2027Json from './privateRealWorld2027_1.json';
import { createGameStateFromDataPack } from './loader';
import { buildFictional2027DataPack, FICTIONAL_WORLD_2027_COUNTS } from './fictionalWorld2027';
import type { DataPack } from './types';
import { validateDataPack } from './validator';

const coach: CoachProfile = {
  name: 'Técnico de Teste',
  nationality: 'Brasil',
  philosophy: 'equilibrado',
  outfit: 'agasalho',
  assetOrigin: 'generated-fallback',
};

const regionCountries: Record<RegionId, ReadonlySet<string>> = {
  brasil: new Set(['Brasil']),
  america_sul: new Set(['Brasil', 'Argentina', 'Uruguai', 'Chile', 'Colômbia', 'Equador', 'Paraguai']),
  europa: new Set([
    'Inglaterra', 'Espanha', 'Itália', 'Alemanha', 'França', 'Portugal',
    'Países Baixos', 'Bélgica', 'Dinamarca', 'Suíça', 'Áustria', 'Suécia', 'Croácia', 'Polônia',
  ]),
  mundo: new Set([
    'Brasil', 'Argentina', 'Uruguai', 'Chile', 'Colômbia', 'Equador', 'Paraguai',
    'Inglaterra', 'Espanha', 'Itália', 'Alemanha', 'França', 'Portugal',
  ]),
};

const EXISTING_NATIONAL_TEAMS = [
  ['Seleção Brasileira', 'Brasil'],
  ['Seleção Argentina', 'Argentina'],
  ['Seleção Uruguaia', 'Uruguai'],
  ['Seleção Colombiana', 'Colômbia'],
  ['Seleção Equatoriana', 'Equador'],
  ['Seleção Chilena', 'Chile'],
  ['Seleção Francesa', 'França'],
  ['Seleção Espanhola', 'Espanha'],
  ['Seleção Inglesa', 'Inglaterra'],
  ['Seleção Alemã', 'Alemanha'],
  ['Seleção Portuguesa', 'Portugal'],
  ['Seleção Italiana', 'Itália'],
] as const;

const APPROVED_NATIONAL_TEAMS = [
  { name: 'Seleção dos Países Baixos', shortName: 'NED', country: 'Países Baixos' },
  { name: 'Seleção Paraguaia', shortName: 'PAR', country: 'Paraguai' },
  { name: 'Seleção Belga', shortName: 'BEL', country: 'Bélgica' },
  { name: 'Seleção Dinamarquesa', shortName: 'DEN', country: 'Dinamarca' },
  { name: 'Seleção Senegalesa', shortName: 'SEN', country: 'Senegal' },
  { name: 'Seleção Suíça', shortName: 'SUI', country: 'Suíça' },
  { name: 'Seleção Austríaca', shortName: 'AUT', country: 'Áustria' },
  { name: 'Seleção Estadunidense', shortName: 'USA', country: 'Estados Unidos' },
  { name: 'Seleção Sueca', shortName: 'SWE', country: 'Suécia' },
  { name: 'Seleção Croata', shortName: 'CRO', country: 'Croácia' },
  { name: 'Seleção Polonesa', shortName: 'POL', country: 'Polônia' },
] as const;

const APPROVED_COUNTRIES: ReadonlySet<string> = new Set(APPROVED_NATIONAL_TEAMS.map((team) => team.country));

test('pack fictício 2027.1 mantém os quatro recortes regionais sem misturar clubes', () => {
  const regions: RegionId[] = ['brasil', 'america_sul', 'europa', 'mundo'];
  for (const region of regions) {
    const pack = buildFictional2027DataPack(region);
    const expected = FICTIONAL_WORLD_2027_COUNTS[region];
    assert.equal(pack.profile, 'fictional');
    assert.equal(pack.season, 2027);
    assert.equal(pack.version, '2027.1');
    assert.equal(pack.region, region);
    assert.equal(pack.clubs.length, expected.clubs, `${region}: quantidade de clubes`);
    assert.equal(pack.competitions.length, expected.competitions, `${region}: quantidade de competições`);
    assert.ok(pack.clubs.every((club) => regionCountries[region].has(club.country)), `${region}: clube de outra região`);
    assert.ok(pack.competitions.every((competition) =>
      (competition.clubIds ?? []).every((clubId) => pack.clubs.some((club) => club.id === clubId))
    ), `${region}: competição referencia clube fora do recorte`);
    assert.ok(pack.players.every((player) =>
      player.clubId === null
        ? region === 'mundo' || regionCountries[region].has(player.nationality)
        : pack.clubs.some((club) => club.id === player.clubId)
    ), `${region}: atleta fora do recorte`);
    assert.equal(validateDataPack(pack, { allowIncompleteFallback: true }).valid, true);
  }
});

test('aliases genéricos de clubes cobrem Brasil, América do Sul e Europa com vínculos locais', () => {
  const brasil = buildFictional2027DataPack('brasil');
  const americaSul = buildFictional2027DataPack('america_sul');
  const europa = buildFictional2027DataPack('europa');
  const mundo = buildFictional2027DataPack('mundo');

  assert.ok(brasil.clubs.some((club) => club.name === 'Rubro-Negro Carioca'));
  assert.ok(americaSul.clubs.some((club) => club.name.includes(' de Buenos Aires')));
  assert.ok(europa.clubs.some((club) => club.name.includes(' de Manchester')));

  for (const pack of [brasil, americaSul, europa, mundo]) {
    const clubIds = new Set(pack.clubs.map((club) => club.id));
    assert.equal(new Set(pack.clubs.map((club) => club.name.toLocaleLowerCase())).size, pack.clubs.length);
    assert.equal(new Set(pack.clubs.map((club) => club.shortName.toLocaleLowerCase())).size, pack.clubs.length);
    assert.ok(pack.clubs.every((club) =>
      (club.rivalries ?? []).every((rivalId) => clubIds.has(rivalId))
    ), `${pack.region}: rivalidade referencia clube fora do recorte`);
    assert.ok(pack.competitions.every((competition) =>
      (competition.clubIds ?? []).every((clubId) => clubIds.has(clubId))
    ), `${pack.region}: competição referencia clube fora do recorte`);
  }
});

test('nacionalidades genéricas usam países canônicos das seleções sem inventar país para desconhecidos', () => {
  const pack = buildFictional2027DataPack('mundo');
  const countries = new Set((pack.nationalTeams ?? []).map((team) => team.country));
  const countForCountry = (country: string) => pack.players.filter((player) => player.nationality === country).length;

  assert.ok(countries.has('Brasil'));
  assert.ok(countries.has('Uruguai'));
  assert.ok(countries.has('Equador'));
  assert.ok(countForCountry('Brasil') > 0);
  assert.ok(countForCountry('Uruguai') >= 100);
  assert.ok(countForCountry('Equador') >= 16);
  assert.equal(countForCountry('Brazil'), 0);
  assert.equal(countForCountry('Uruguay'), 0);
  assert.equal(countForCountry('Ecuador'), 0);
  assert.equal(countForCountry('Benim'), 2);
  assert.equal(countForCountry('Moçambique'), 1);
  assert.equal(countForCountry('Benin'), 0);
  assert.equal(countForCountry('Mozambique'), 0);
  assert.ok(countForCountry('Desconhecida') > 0, 'nacionalidade desconhecida não deve ser inferida pelo clube');
  assert.ok((pack.nationalTeams ?? []).every((team) => countForCountry(team.country) >= 16));
});

test('os dois packs preservam as 12 seleções e adicionam somente as 11 aprovadas com cobertura suficiente', () => {
  const packs = [
    buildFictional2027DataPack('mundo'),
    privateRealWorld2027Json as DataPack,
  ];

  for (const pack of packs) {
    const teams = pack.nationalTeams ?? [];
    assert.equal(teams.length, 23, `${pack.id}: total de seleções`);
    assert.deepEqual(
      teams.slice(0, 12).map((team) => [team.name, team.country]),
      EXISTING_NATIONAL_TEAMS,
      `${pack.id}: seleções anteriores e ordem preservadas`
    );
    assert.deepEqual(
      teams.slice(12).map((team) => [team.name, team.shortName, team.country]),
      APPROVED_NATIONAL_TEAMS.map((team) => [team.name, team.shortName, team.country]),
      `${pack.id}: exatamente as 11 seleções aprovadas`
    );
    assert.equal(new Set(teams.map((team) => team.id)).size, 23, `${pack.id}: IDs únicos`);
    assert.equal(new Set(teams.map((team) => team.country)).size, 23, `${pack.id}: países canônicos únicos`);

    for (const team of teams.slice(12)) {
      const nationals = pack.players.filter((player) => player.nationality === team.country);
      const countIn = (positions: readonly string[]) =>
        nationals.filter((player) => positions.includes(player.position)).length;
      assert.ok(nationals.length >= 23, `${pack.id}/${team.country}: ao menos 23 jogadores`);
      assert.ok(countIn(['GK']) >= 2, `${pack.id}/${team.country}: goleiros`);
      assert.ok(countIn(['CB', 'LB', 'RB']) >= 6, `${pack.id}/${team.country}: defesa`);
      assert.ok(countIn(['CM', 'DM', 'AM']) >= 5, `${pack.id}/${team.country}: meio-campo`);
      assert.ok(countIn(['ST', 'LW', 'RW']) >= 4, `${pack.id}/${team.country}: ataque`);
      assert.equal(team.coachName, 'Técnico não definido', `${pack.id}/${team.country}: técnico neutro`);
      assert.equal(team.rankingPoints, 0, `${pack.id}/${team.country}: ranking não inventado`);
      assert.equal(team.reputation, 50, `${pack.id}/${team.country}: reputação neutra`);
      assert.equal(team.titlesCount, undefined, `${pack.id}/${team.country}: títulos não inventados`);
    }
  }
});

test('recortes regionais mantêm a separação e só mostram novas seleções com cobertura local', () => {
  const europa = buildFictional2027DataPack('europa');
  const americaSul = buildFictional2027DataPack('america_sul');
  const mundo = buildFictional2027DataPack('mundo');
  const europeApproved = APPROVED_NATIONAL_TEAMS
    .filter((team) => ['Países Baixos', 'Bélgica', 'Dinamarca', 'Suíça', 'Áustria', 'Suécia', 'Croácia', 'Polônia'].includes(team.country))
    .map((team) => team.country);

  assert.deepEqual(
    (europa.nationalTeams ?? []).filter((team) => APPROVED_COUNTRIES.has(team.country)).map((team) => team.country),
    europeApproved
  );
  assert.equal((americaSul.nationalTeams ?? []).some((team) => team.country === 'Paraguai'), true,
    'Paraguai entra no recorte América do Sul após a correção forte que completa a cobertura');
  assert.deepEqual(
    (mundo.nationalTeams ?? []).filter((team) => APPROVED_COUNTRIES.has(team.country)).map((team) => team.country),
    APPROVED_NATIONAL_TEAMS.map((team) => team.country)
  );
});

test('universo completo conserva o alias de exemplo e não reutiliza IDs privados', () => {
  const pack = buildFictional2027DataPack('mundo');
  assert.ok(pack.players.some((player) => player.name === 'Luquita Mourias'));
  assert.ok(pack.players.every((player) => player.id.startsWith('fic27-player-')));
  assert.ok(pack.clubs.every((club) => club.id.startsWith('fic27-club-')));
  assert.ok(pack.competitions.every((competition) => competition.id.startsWith('fic27-comp-')));
});

test('nova carreira criada da projeção 2027.1 grava pack e versão sem alterar outros saves', () => {
  const pack = buildFictional2027DataPack('brasil');
  const result = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach,
    allowIncompleteFallback: true,
    regionId: 'brasil',
    seed: 2027,
  });
  assert.ok(result.state, result.error);
  assert.equal(result.state?.seasonYear, 2027);
  assert.equal(result.state?.dataProfile, 'fictional');
  assert.equal(result.state?.dataPackId, pack.id);
  assert.equal(result.state?.dataPackName, pack.name);
  assert.equal(result.state?.regionId, 'brasil');
  assert.equal(result.state?.saveMetadata?.dataPackVersion, '2027.1');
});

test('runtime genérico usa os 23 seeds do pack em Mundo Completo e não duplica jogadores convocados', () => {
  const pack = buildFictional2027DataPack('mundo');
  const result = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach,
    allowIncompleteFallback: true,
    regionId: 'mundo',
    seed: 20270101,
  });

  assert.ok(result.state, result.error);
  const teams = result.state?.nationalTeams ?? [];
  const added = teams.filter((team) => APPROVED_COUNTRIES.has(team.country));
  assert.equal(teams.length, 23, 'runtime deve usar os seeds do pack, não o fallback de 7 seleções');
  assert.equal(added.length, 11);
  assert.ok(added.every((team) => team.calledUpPlayerIds.length === 23), 'cada seleção aprovada recebe elenco de 23');
  const calledUpIds = teams.flatMap((team) => team.calledUpPlayerIds);
  assert.equal(new Set(calledUpIds).size, calledUpIds.length, 'um jogador não pode ser convocado por duas seleções');
});
