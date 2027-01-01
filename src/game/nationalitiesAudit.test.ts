import assert from 'node:assert/strict';
import test from 'node:test';
import privateRealWorld2027_1Json from '../data/packs/privateRealWorld2027_1.json';
import privateRealWorld2027Json from '../data/packs/privateRealWorld2027.json';
import fictionalWorld2027Json from '../data/packs/fictionalWorld2027.json';
import { buildFictional2027DataPack } from '../data/packs/fictionalWorld2027';
import { buildPrivateRealBlueprintPack } from '../data/packs/privateRealCatalog';
import { createGameStateFromDataPack } from '../data/packs/loader';
import type { DataPack } from '../data/packs/types';
import { migrateGameState } from './migration';
import {
  canonicalizeNationality,
  getEligiblePlayersForNationalTeam,
  isUnknownNationality,
} from './nationalTeamsEngine';
import type { CoachProfile } from './types';

const TEST_COACH: CoachProfile = {
  name: 'Auditor de Seleções',
  nationality: 'Brasil',
  philosophy: 'equilibrado',
  outfit: 'agasalho',
  assetOrigin: 'generated-fallback',
};

const FORBIDDEN_NON_CANONICAL_COUNTRIES = new Set([
  'Desconhecida',
  'desconhecida',
  'Unknown',
  'unknown',
  'Brazil',
  'Uruguay',
  'Colombia',
  'Paraguay',
  'Ecuador',
  'Holanda',
  'Netherlands',
  'England',
  'Spain',
  'France',
  'Germany',
  'Italy',
  'Benin',
  'Mozambique',
  'United States',
  'DR Congo',
  'Congo DR',
  'Cape Verde Islands',
  'China PR',
  'Bosnia-Herzegovina',
  'Saudi Arabia',
  'Sierra Leone',
  'North Macedonia',
  'Central African Republic',
  'Dominican Republic',
  'Equatorial Guinea',
  'New Zealand',
  'Guinea-Bissau',
]);

test('zero nacionalidades desconhecidas, vazias ou não canônicas em todos os packs e blueprints', () => {
  const packs: Array<{ label: string; pack: DataPack }> = [
    { label: 'privateRealWorld2027_1.json', pack: privateRealWorld2027_1Json as DataPack },
    { label: 'privateRealWorld2027.json', pack: privateRealWorld2027Json as DataPack },
    { label: 'fictionalWorld2027.json', pack: fictionalWorld2027Json as DataPack },
    { label: 'buildFictional2027DataPack(mundo)', pack: buildFictional2027DataPack('mundo') },
    { label: 'buildPrivateRealBlueprintPack(mundo, 2026)', pack: buildPrivateRealBlueprintPack('mundo', 2026) },
  ];

  for (const { label, pack } of packs) {
    assert.ok(pack.players.length > 0, `${label}: deve ter jogadores`);
    const badUnknown = pack.players.filter(
      (p) => !p.nationality || !p.nationality.trim() || isUnknownNationality(p.nationality)
    );
    assert.equal(
      badUnknown.length,
      0,
      `${label}: encontrados ${badUnknown.length} jogadores com nacionalidade desconhecida/vazia (ex: ${badUnknown.slice(0, 5).map((p) => p.name).join(', ')})`
    );

    const badAlias = pack.players.filter((p) => FORBIDDEN_NON_CANONICAL_COUNTRIES.has(p.nationality));
    assert.equal(
      badAlias.length,
      0,
      `${label}: encontrados ${badAlias.length} jogadores com grafia não canônica (ex: ${badAlias.slice(0, 5).map((p) => `${p.name}:${p.nationality}`).join(', ')})`
    );
  }
});

test('fictionalWorld2027.json mantém sincronia 1-para-1 exata de nacionalidades com privateRealWorld2027_1.json', () => {
  const realPack = privateRealWorld2027_1Json as DataPack;
  const ficPack = fictionalWorld2027Json as DataPack;

  assert.equal(ficPack.players.length, realPack.players.length);
  for (let i = 0; i < realPack.players.length; i += 1) {
    assert.equal(
      ficPack.players[i].nationality,
      realPack.players[i].nationality,
      `divergência no índice ${i}: ${realPack.players[i].name} (${realPack.players[i].nationality}) vs ${ficPack.players[i].name} (${ficPack.players[i].nationality})`
    );
  }
});

test('jogadores-chave nacionais e estrangeiros estão com a nacionalidade exata no pack real 2027.1', () => {
  const realPack = privateRealWorld2027_1Json as DataPack;
  const clubById = new Map(realPack.clubs.map((c) => [c.id, c]));

  const findPlayer = (name: string, clubSubstr?: string) =>
    realPack.players.find(
      (p) =>
        p.name === name &&
        (!clubSubstr || (clubById.get(p.clubId ?? '')?.name ?? '').toLowerCase().includes(clubSubstr.toLowerCase()))
    );

  const expectedSamples: Array<[string, string, string | undefined]> = [
    // Estrangeiros conhecidos no Brasileirão (antes Desconhecida ou já catalogados)
    ['Giorgian de Arrascaeta', 'Uruguai', 'Flamengo'],
    ['Matías Viña', 'Uruguai', 'Flamengo'],
    ['Jorginho', 'Itália', 'Flamengo'],
    ['José Manuel López', 'Argentina', 'Palmeiras'],
    ['Félix Torres', 'Equador', 'Corinthians'],
    ['Diego Palacios', 'Equador', 'Corinthians'],
    ['Kevin Castaño', 'Colômbia', 'Atlético Mineiro'],
    ['Kerwin Vargas', 'Colômbia', 'Athletico'],
    ['Nicolás Fonseca', 'Uruguai', 'Coritiba'],
    ['Josué Pesqueira', 'Portugal', 'Coritiba'],
    ['Luciano Rodríguez', 'Uruguai', 'Cruzeiro'],
    ['Lucho Acosta', 'Argentina', 'Fluminense'],
    ['Tomás Pochettino', 'Argentina', 'Fortaleza'],
    ['Benjamín Kuscevic', 'Chile', 'Fortaleza'],
    ['Filip Krovinović', 'Croácia', 'Grêmio'],
    ['Alexander Aravena', 'Chile', 'Grêmio'],
    ['Cristian Olivera', 'Uruguai', 'Grêmio'],
    ['Miguel Terceros', 'Bolívia', 'Santos'],
    ['Aurélio Buta', 'Portugal', 'São Paulo'],
    ['Domingos Duarte', 'Portugal', 'São Paulo'],
    ['Puma Rodríguez', 'Uruguai', 'Vasco'],
    ['Facundo Colidio', 'Argentina', 'Vasco'],
    ['Hakim Ziyech', 'Marrocos', 'Botafogo'],
    ['Lucas Mugni', 'Argentina', 'Ceará'],
    ['Guillermo Maripán', 'Chile', 'Internacional'],
    ['Niclas Eliasson', 'Suécia', 'Internacional'],
    ['Antonio Sanabria', 'Paraguai', 'Internacional'],
    ['Rómulo Otero', 'Venezuela', 'Criciúma'],
    ['Gonzalo Mastriani', 'Uruguai', 'América'],
    // Brasileiros no Brasil
    ['Pedro', 'Brasil', 'Flamengo'],
    ['Neymar', 'Brasil', 'Santos'],
    ['Raphael Veiga', 'Brasil', 'Palmeiras'],
    // Estrangeiros fora do Brasil (Inglaterra / América do Sul)
    ['Diego Coppola', 'Itália', 'Brighton'],
    ['Miodrag Pivas', 'Sérvia', 'Newcastle'],
    ['Vakhtang Salia', 'Geórgia', 'Newcastle'],
    ['Cathal McCarthy', 'Irlanda', 'Hull'],
    ['Bendito Mantato', 'Inglaterra', 'Manchester United'],
    ['Shumaira Mheuka', 'Inglaterra', 'Chelsea'],
    ['Omar Richards', 'Inglaterra', 'Nottingham'],
    ['Brayan Cortés', 'Chile', 'Argentinos'],
    ['Álvaro Montero', 'Colômbia', 'Boca'],
    ['Hernán Galíndez', 'Equador', 'Huracán'],
    ['Santiago Mele', 'Uruguai', 'Independiente'],
    ['Orlando Gill', 'Paraguai', 'San Lorenzo'],
    ['Luis Mejía', 'Panamá', 'Nacional'],
    ['Franco Armani', 'Argentina', 'Atlético Nacional'],
    ['Vozinha', 'Cabo Verde', 'Colo-Colo'],
    ['Gastón Olveira', 'Uruguai', 'Olimpia'],
  ];

  for (const [name, expectedNat, clubSubstr] of expectedSamples) {
    const found = findPlayer(name, clubSubstr);
    // Allow case-insensitive fallback for names like "Giorgian De Arrascaeta" vs "Giorgian de Arrascaeta"
    const player =
      found ??
      realPack.players.find(
        (p) =>
          p.name.toLowerCase() === name.toLowerCase() &&
          (!clubSubstr || (clubById.get(p.clubId ?? '')?.name ?? '').toLowerCase().includes(clubSubstr.toLowerCase()))
      );
    assert.ok(player, `Jogador não encontrado: ${name} (${clubSubstr ?? 'qualquer clube'})`);
    assert.equal(player.nationality, expectedNat, `${name} deveria ser ${expectedNat}, mas está como ${player.nationality}`);
  }
});

test('todas as 23 seleções têm cobertura elegível >= 23 e convocam 23 atletas sem duplicidade', () => {
  const pack = buildFictional2027DataPack('mundo');
  const result = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach: TEST_COACH,
    allowIncompleteFallback: true,
    regionId: 'mundo',
    seed: 20270501,
  });

  assert.ok(result.state, result.error);
  const state = result.state!;
  const teams = state.nationalTeams ?? [];
  assert.equal(teams.length, 23);

  const allCalledUp = new Set<string>();
  for (const team of teams) {
    const eligible = getEligiblePlayersForNationalTeam(state.clubs, state.freeAgents, team, {
      includeFallbackPool: false,
    });
    assert.ok(
      eligible.length >= 23,
      `${team.name} (${team.country}) tem apenas ${eligible.length} elegíveis`
    );
    assert.equal(
      team.calledUpPlayerIds.length,
      23,
      `${team.name} convocou ${team.calledUpPlayerIds.length} (esperado 23)`
    );
    for (const pid of team.calledUpPlayerIds) {
      assert.equal(allCalledUp.has(pid), false, `Jogador ${pid} duplicado entre seleções`);
      allCalledUp.add(pid);
    }
  }
});

test('canonicalizeNationality normaliza aliases e trata desconhecidas corretamente', () => {
  assert.equal(canonicalizeNationality('Uruguay'), 'Uruguai');
  assert.equal(canonicalizeNationality('Colombia'), 'Colômbia');
  assert.equal(canonicalizeNationality('Paraguay'), 'Paraguai');
  assert.equal(canonicalizeNationality('Ecuador'), 'Equador');
  assert.equal(canonicalizeNationality('Brazil'), 'Brasil');
  assert.equal(canonicalizeNationality('Holanda'), 'Países Baixos');
  assert.equal(canonicalizeNationality('Netherlands'), 'Países Baixos');
  assert.equal(canonicalizeNationality('Benin'), 'Benim');
  assert.equal(canonicalizeNationality('Mozambique'), 'Moçambique');
  assert.equal(canonicalizeNationality('DR Congo'), 'República Democrática do Congo');
  assert.equal(canonicalizeNationality('Desconhecida', 'Argentina'), 'Argentina');
  assert.equal(canonicalizeNationality('', 'Uruguay'), 'Uruguai');
  assert.equal(canonicalizeNationality(undefined), 'Brasil');
});

test('migrateGameState repara de forma idempotente saves legados com Desconhecida e aliases não canônicos', () => {
  const pack = buildFictional2027DataPack('america_sul');
  const created = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach: TEST_COACH,
    allowIncompleteFallback: true,
    regionId: 'america_sul',
    seed: 20270999,
  });
  assert.ok(created.state, created.error);
  const baseState = created.state!;

  const brClubIdx = baseState.clubs.findIndex((c) => c.country === 'Brasil');
  const argClubIdx = baseState.clubs.findIndex((c) => c.country === 'Argentina');
  assert.ok(brClubIdx >= 0 && argClubIdx >= 0);

  const legacySave = structuredClone(baseState);
  legacySave.clubs[brClubIdx].players[0].nationality = 'Desconhecida';
  legacySave.clubs[brClubIdx].players[1].nationality = '';
  legacySave.clubs[brClubIdx].players[2].nationality = 'Holanda';
  legacySave.clubs[argClubIdx].players[0].nationality = 'Desconhecida';
  legacySave.clubs[argClubIdx].players[1].nationality = 'Uruguay';
  if (legacySave.clubs[argClubIdx].youthAcademy.length > 0) {
    legacySave.clubs[argClubIdx].youthAcademy[0].nationality = 'Desconhecida';
  }
  if (legacySave.freeAgents.length > 0) {
    legacySave.freeAgents[0].nationality = 'Desconhecida';
  } else {
    legacySave.freeAgents.push({
      ...legacySave.clubs[brClubIdx].players[3],
      id: 'legacy-fa-unknown',
      nationality: 'Desconhecida',
    });
  }

  const repaired = migrateGameState(legacySave);

  assert.equal(repaired.clubs[brClubIdx].players[0].nationality, 'Brasil');
  assert.equal(repaired.clubs[brClubIdx].players[1].nationality, 'Brasil');
  assert.equal(repaired.clubs[brClubIdx].players[2].nationality, 'Países Baixos');
  assert.equal(repaired.clubs[argClubIdx].players[0].nationality, 'Argentina');
  assert.equal(repaired.clubs[argClubIdx].players[1].nationality, 'Uruguai');
  if (repaired.clubs[argClubIdx].youthAcademy.length > 0) {
    assert.equal(repaired.clubs[argClubIdx].youthAcademy[0].nationality, 'Argentina');
  }
  assert.equal(repaired.freeAgents[0].nationality, 'Brasil');

  // Nenhum jogador restante com Desconhecida
  const allRepairedPlayers = [
    ...repaired.clubs.flatMap((c) => [...c.players, ...c.youthAcademy]),
    ...repaired.freeAgents,
  ];
  assert.equal(
    allRepairedPlayers.filter((p) => isUnknownNationality(p.nationality)).length,
    0,
    'save migrado não pode manter nenhum jogador com nacionalidade desconhecida'
  );

  // Idempotência
  const repairedTwice = migrateGameState(repaired);
  assert.equal(
    repairedTwice.clubs[brClubIdx].players[0].nationality,
    repaired.clubs[brClubIdx].players[0].nationality
  );
  assert.equal(
    repairedTwice.clubs[argClubIdx].players[1].nationality,
    repaired.clubs[argClubIdx].players[1].nationality
  );
});
