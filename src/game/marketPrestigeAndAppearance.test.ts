import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePlayer3DAppearance } from './playerAppearance';
import {
  buyPlayerFromClub,
  evaluateClubPrestigeForSigning,
  negotiateTransferOffer,
  signFreeAgent,
} from './simulationLoop';
import { buildPrivateRealBlueprintPack } from '../data/packs/privateRealCatalog';
import { validateDataPack } from '../data/packs/validator';
import { createGameStateFromDataPack } from '../data/packs/loader';
import type { GameState, Player } from './types';

function createWorldPrivateRealState(userClubId = 'real-flamengo', leagueId = 'real-br-serie-a-2026'): GameState {
  const pack = buildPrivateRealBlueprintPack('mundo', 2026);
  const res = createGameStateFromDataPack(pack, {
    userClubId,
    leagueId,
    coach: { name: 'Treinador Prestige', nationality: 'Brasil', philosophy: 'ofensivo' },
    careerMode: 'club',
    regionId: 'mundo',
    seed: 202607,
  });
  assert.ok(res.state, `Expected state from mundo pack, got error: ${res.error}`);
  return res.state;
}

test('Player3DAppearance is deterministic, position/age-coherent, and supports optional presets', () => {
  const fictionalA = resolvePlayer3DAppearance({
    id: 'fic-pl-001',
    name: 'Caio Henrique Almeida',
    nationality: 'Brasil',
    age: 24,
    position: 'CM',
    heightCm: 179,
  });
  const fictionalARepeat = resolvePlayer3DAppearance({
    id: 'fic-pl-001',
    name: 'Caio Henrique Almeida',
    nationality: 'Brasil',
    age: 24,
    position: 'CM',
    heightCm: 179,
  });
  assert.deepEqual(fictionalA, fictionalARepeat);
  assert.equal(fictionalA.isGoalkeeper, false);
  assert.ok(fictionalA.skinTone >= 0 && fictionalA.skinTone <= 5);

  const gk = resolvePlayer3DAppearance({
    id: 'fic-gk-001',
    name: 'Rafael Mendes',
    nationality: 'Brasil',
    age: 31,
    position: 'GK',
    heightCm: 194,
    isCaptain: true,
  });
  const winger = resolvePlayer3DAppearance({
    id: 'fic-lw-001',
    name: 'Lucas Ribeiro',
    nationality: 'Brasil',
    age: 19,
    position: 'LW',
    heightCm: 171,
  });
  assert.equal(gk.isGoalkeeper, true);
  assert.equal(gk.isCaptain, true);
  assert.ok(gk.shoulderWidth > winger.shoulderWidth, 'GK should have broader shoulders than a shorter winger');

  // Regional distribution check across 40 generated players
  let subSaharanDark = 0;
  let northEuroLight = 0;
  for (let i = 0; i < 40; i++) {
    const afr = resolvePlayer3DAppearance({
      id: `afr-${i}`,
      name: `Jogador Afr ${i}`,
      nationality: 'Senegal',
      age: 25,
      position: 'CB',
    });
    if (afr.skinTone >= 4) subSaharanDark++;

    const eur = resolvePlayer3DAppearance({
      id: `eur-${i}`,
      name: `Jogador Eur ${i}`,
      nationality: 'Noruega',
      age: 25,
      position: 'CM',
    });
    if (eur.skinTone <= 1) northEuroLight++;
  }
  assert.equal(subSaharanDark, 40);
  assert.ok(northEuroLight >= 24, `Expected mostly light skin tones for Northern Europe, got ${northEuroLight}/40`);

  // Optional preset check (real likeness catalog)
  const haaland = resolvePlayer3DAppearance({
    id: 'real-pl-mci-erling-haaland',
    name: 'Erling Haaland',
    nationality: 'Noruega',
    age: 25,
    position: 'ST',
    heightCm: 195,
  });
  assert.equal(haaland.hairStyle, 'longo_faixa');
  assert.equal(haaland.hairColor, '#C4A46C');
  assert.equal(haaland.eyeColor, '#355C8C');
  assert.equal(haaland.tattooStyle, 'nenhuma');
  assert.ok(haaland.heightScale >= 1.05 && haaland.heightScale <= 1.08);

  const viniJr = resolvePlayer3DAppearance({
    id: 'real-pl-rma-vini-jr',
    name: 'Vini Jr',
    nationality: 'Brasil',
    age: 25,
    position: 'LW',
  });
  assert.equal(viniJr.skinTone, 5);
  assert.ok(viniJr.hairStyle === 'trancas' || viniJr.hairStyle === 'dreads');

  const neymar = resolvePlayer3DAppearance({
    id: 'real-pl-neymar',
    name: 'Neymar Jr',
    nationality: 'Brasil',
    age: 34,
    position: 'AM',
  });
  assert.equal(neymar.hairStyle, 'degrade_fade');
  assert.equal(neymar.tattooStyle, 'mangas_e_pescoco');

  const messi = resolvePlayer3DAppearance({
    id: 'real-pl-messi',
    name: 'Lionel Messi',
    nationality: 'Argentina',
    age: 38,
    position: 'RW',
  });
  assert.equal(messi.hairStyle, 'curto');
  assert.equal(messi.beardStyle, 'cheia');
  assert.equal(messi.tattooStyle, 'manga_dir');
  assert.equal(messi.heightScale, 0.94);

  const cr7 = resolvePlayer3DAppearance({
    id: 'real-pl-cr7',
    name: 'Cristiano Ronaldo',
    nationality: 'Portugal',
    age: 41,
    position: 'ST',
  });
  assert.equal(cr7.hairStyle, 'topete');
  assert.equal(cr7.tattooStyle, 'nenhuma');

  const gabigol = resolvePlayer3DAppearance({
    id: 'real-pl-gabigol',
    name: 'Gabigol',
    nationality: 'Brasil',
    age: 29,
    position: 'ST',
  });
  assert.equal(gabigol.hairStyle, 'degrade_fade');
  assert.equal(gabigol.tattooStyle, 'duas_mangas');

  const depay = resolvePlayer3DAppearance({
    id: 'real-pl-depay',
    name: 'Memphis Depay',
    nationality: 'Holanda',
    age: 32,
    position: 'ST',
  });
  assert.equal(depay.hairStyle, 'trancas');
  assert.equal(depay.tattooStyle, 'mangas_e_pescoco');

  const yamal = resolvePlayer3DAppearance({
    id: 'real-pl-yamal',
    name: 'Lamine Yamal',
    nationality: 'Espanha',
    age: 18,
    position: 'RW',
  });
  assert.equal(yamal.hairStyle, 'dreads');
  assert.equal(yamal.tattooStyle, 'nenhuma');

  const hulk = resolvePlayer3DAppearance({
    id: 'real-pl-hulk',
    name: 'Hulk',
    nationality: 'Brasil',
    age: 39,
    position: 'ST',
  });
  assert.equal(hulk.faceShape, 'largo');
  assert.ok(hulk.shoulderWidth >= 1.12);

  // Explicit appearance override (DataPack / community support)
  const overridden = resolvePlayer3DAppearance({
    id: 'fic-override-001',
    name: 'Jogador Customizado',
    nationality: 'Brasil',
    age: 22,
    position: 'CM',
    appearance: {
      hairStyle: 'mullet',
      beardStyle: 'por_fazer',
      tattooStyle: 'duas_mangas',
      faceShape: 'largo',
      heightScale: 1.06,
      tattooSeed: 123456,
    },
  });
  assert.equal(overridden.hairStyle, 'mullet');
  assert.equal(overridden.beardStyle, 'por_fazer');
  assert.equal(overridden.tattooStyle, 'duas_mangas');
  assert.equal(overridden.faceShape, 'largo');
  assert.equal(overridden.heightScale, 1.06);
  assert.equal(overridden.tattooSeed, 123456);

  // Deterministic fictional distribution across 200 generated players:
  // verifies new hair styles, face shapes, beard styles, heightScale range, and ~35% tattoo rate
  const seenHairStyles = new Set<string>();
  const seenFaceShapes = new Set<string>();
  const seenBeardStyles = new Set<string>();
  let tattooedCount = 0;
  for (let i = 0; i < 200; i++) {
    const p = resolvePlayer3DAppearance({
      id: `fic-dist-${i}`,
      name: `Atleta Ficticio ${i}`,
      nationality: i % 3 === 0 ? 'Brasil' : i % 3 === 1 ? 'Argentina' : 'Inglaterra',
      age: 19 + (i % 16),
      position: i % 5 === 0 ? 'GK' : i % 5 === 1 ? 'CB' : i % 5 === 2 ? 'LW' : i % 5 === 3 ? 'AM' : 'ST',
    });
    seenHairStyles.add(p.hairStyle);
    seenFaceShapes.add(p.faceShape);
    seenBeardStyles.add(p.beardStyle);
    assert.ok(p.heightScale >= 0.94 && p.heightScale <= 1.08, `heightScale out of bounds: ${p.heightScale}`);
    assert.equal(typeof p.tattooSeed, 'number');
    if (p.tattooStyle !== 'nenhuma') tattooedCount++;
  }
  assert.ok(seenHairStyles.has('degrade_fade'), 'Expected degrade_fade in fictional distribution');
  assert.ok(seenHairStyles.has('topete'), 'Expected topete in fictional distribution');
  assert.ok(seenFaceShapes.has('largo'), 'Expected largo faceShape in fictional distribution');
  assert.ok(seenBeardStyles.has('por_fazer'), 'Expected por_fazer beardStyle in fictional distribution');
  assert.ok(
    tattooedCount >= 45 && tattooedCount <= 110,
    `Expected realistic ~35% tattoo distribution across 200 players, got ${tattooedCount}/200`
  );
});

test('International prestige AI blocks Brazilian Day-1 signing of European elite stars and unlocks after continental/world titles + infrastructure', () => {
  let state = createWorldPrivateRealState('real-flamengo', 'real-br-serie-a-2026');

  // Give huge budget to prove the block is strictly prestige-based, not budget-based
  state = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId ? { ...c, budget: 800_000_000 } : c
    ),
  };

  const realMadrid = state.clubs.find((c) => c.id === 'real-real-madrid');
  assert.ok(realMadrid, 'Real Madrid should exist in mundo pack');
  const mbappe = realMadrid.players.find((p) => p.name === 'Kylian Mbappé');
  assert.ok(mbappe && mbappe.overall >= 88, 'Mbappé should exist with high OVR');

  // Day 1: Flamengo cannot sign Mbappé due to insufficient global prestige
  const day1Eval = evaluateClubPrestigeForSigning(state, mbappe, realMadrid);
  assert.equal(day1Eval.allowed, false);
  assert.ok(day1Eval.prestigeScore < day1Eval.requiredPrestige);
  assert.ok(day1Eval.reasons[0].includes('Prestígio global insuficiente'));

  const negBlocked = negotiateTransferOffer(state, {
    clubId: realMadrid.id,
    playerId: mbappe.id,
    offerAmount: 350_000_000,
    sellOnPct: 0,
    releaseClauseAmount: 0,
  });
  assert.equal(negBlocked.outcome, 'rejected');
  assert.ok(negBlocked.message.includes('Prestígio global insuficiente'));

  const buyBlocked = buyPlayerFromClub(state, realMadrid.id, mbappe.id, 350_000_000);
  assert.ok(buyBlocked.error?.includes('Prestígio global insuficiente'));

  // Elite free agent (OVR 88, age 25, European) also blocked on Day 1
  const eliteFreeAgent: Player = {
    ...mbappe,
    id: 'test-elite-fa',
    name: 'Estrela Europeia Livre',
    nationality: 'França',
    age: 25,
    overall: 88,
    status: 'free_agent',
  };
  const stateWithEliteFa: GameState = {
    ...state,
    freeAgents: [eliteFreeAgent, ...state.freeAgents],
  };
  const faBlocked = signFreeAgent(stateWithEliteFa, eliteFreeAgent.id);
  assert.ok(faBlocked.error?.includes('Prestígio global insuficiente'));

  // Veteran European star (age 35, OVR 85) has much lower prestige requirement
  const veteranStar: Player = {
    ...mbappe,
    id: 'test-vet-star',
    name: 'Veterano Europeu',
    nationality: 'Espanha',
    age: 35,
    overall: 85,
  };
  const vetEval = evaluateClubPrestigeForSigning(state, veteranStar, realMadrid);
  assert.ok(vetEval.requiredPrestige < day1Eval.requiredPrestige - 15);
  assert.equal(vetEval.allowed, true);

  // Elevate club to world-class prestige: Libertadores + Mundial + Série A + Stadium 5 + CT 5 + top sponsor/sócios
  const prestigeClubState: GameState = {
    ...state,
    trophies: [
      { id: 't-1', title: 'Campeão', competition: 'Brasileirão Série A', year: 2026, clubName: 'CR Flamengo', tier: 1 },
      { id: 't-2', title: 'Campeão', competition: 'CONMEBOL Libertadores', year: 2026, clubName: 'CR Flamengo', tier: 1 },
      { id: 't-3', title: 'Campeão', competition: 'Mundial de Clubes', year: 2026, clubName: 'CR Flamengo', tier: 1 },
    ],
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId
        ? {
            ...c,
            reputation: 94,
            fanBase: 99,
            socioCount: 160_000,
            facilities: { stadiumLevel: 5, ctLevel: 5, medicalLevel: 5, youthLevel: 5 },
            sponsor: { name: 'Global Airline Master', monthlyIncome: 5_000_000, remainingMonths: 12 },
          }
        : c
    ),
  };

  const unlockedEval = evaluateClubPrestigeForSigning(prestigeClubState, mbappe, realMadrid);
  assert.equal(unlockedEval.allowed, true, `Expected unlocked signing, got ${unlockedEval.prestigeScore}/${unlockedEval.requiredPrestige}`);
  assert.ok(unlockedEval.prestigeScore >= unlockedEval.requiredPrestige);
});

test('Private Real Catalog includes Série C, Série D, and complete major world leagues with valid DataPacks', () => {
  const brPack = buildPrivateRealBlueprintPack('brasil', 2026);
  const brCompIds = new Set(brPack.competitions.map((c) => c.id));
  assert.ok(brCompIds.has('real-br-serie-a-2026'));
  assert.ok(brCompIds.has('real-br-serie-b-2026'));
  assert.ok(brCompIds.has('real-br-serie-c-2026'));
  assert.ok(brCompIds.has('real-br-serie-d-2026'));
  assert.equal(brPack.clubs.length, 56);
  assert.equal(validateDataPack(brPack).valid, true);

  const euPack = buildPrivateRealBlueprintPack('europa', 2026);
  const euCompIds = new Set(euPack.competitions.map((c) => c.id));
  assert.ok(euCompIds.has('real-eng-premier-2026'));
  assert.ok(euCompIds.has('real-esp-laliga-2026'));
  assert.ok(euCompIds.has('real-ita-seriea-2026'));
  assert.ok(euCompIds.has('real-ger-bundesliga-2026'));
  assert.ok(euCompIds.has('real-fra-ligue1-2026'));
  assert.equal(euPack.clubs.length, 30);
  assert.equal(validateDataPack(euPack).valid, true);

  const saPack = buildPrivateRealBlueprintPack('america_sul', 2026);
  const saCompIds = new Set(saPack.competitions.map((c) => c.id));
  assert.ok(saCompIds.has('real-arg-primera-2026'));
  assert.ok(saCompIds.has('real-conmebol-superliga-2026'));
  assert.equal(validateDataPack(saPack).valid, true);

  const worldPack = buildPrivateRealBlueprintPack('mundo', 2026);
  assert.equal(worldPack.competitions.length, 11);
  assert.equal(worldPack.clubs.length, 98);
  const worldValidation = validateDataPack(worldPack);
  assert.equal(worldValidation.valid, true, JSON.stringify(worldValidation.errors));
});
