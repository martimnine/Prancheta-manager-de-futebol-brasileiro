import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrivateRealBlueprintPack } from '../data/packs/privateRealCatalog';
import { createGameStateFromDataPack } from '../data/packs/loader';
import { validateDataPack } from '../data/packs/validator';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';
import {
  computeFreeAgentSigningBonus,
  computeRealisticMarketValue,
  computeRealisticWeeklyWage,
  ensureRealisticPlayerEconomics,
  evaluateInternationalSigningRealism,
  evaluateRivalryTransferFriction,
} from './marketDealsEngine';
import {
  evaluateLoanWithBuyOptionProposal,
  signBosmanPreContract,
  signLoanWithBuyOption,
} from './mercadoRaizEngine';
import { evaluateCareerClubFinances } from './clubFinanceCycle';
import type { DataPack, PlayerSeed } from '../data/packs/types';
import type { GameState, RegionId } from './types';

const TEST_COACH = {
  name: 'Técnico Realismo',
  nationality: 'Brasil',
  philosophy: 'equilibrado' as const,
};

const FORBIDDEN_DAY1_FREE_AGENT_STARS = [
  'Florian Wirtz',
  'Cristian Romero',
  'Julián Álvarez',
  'Cole Palmer',
  'Bruno Fernandes',
  'Lionel Messi',
  'Cristiano Ronaldo',
  'Emiliano Martínez',
  'Bruno Guimarães',
  'Mike Maignan',
  'Rafael Leão',
  'Moisés Caicedo',
  'Antoine Griezmann',
];

function loadRegion(region: RegionId, userClubId?: string, leagueId?: string): GameState {
  const pack = buildPrivateRealBlueprintPack(region, 2026);
  assert.equal(validateDataPack(pack).valid, true, `Pack ${region} precisa ser válido`);
  const res = createGameStateFromDataPack(pack, {
    userClubId: userClubId ?? pack.clubs[0].id,
    leagueId: leagueId ?? pack.competitions[0].id,
    coach: TEST_COACH,
    careerMode: 'club',
    regionId: region,
    seed: 202609,
  });
  assert.ok(res.state, `Falha ao carregar ${region}: ${res.error}`);
  return res.state;
}

test('Day-1 free agents never leak foreign/European elite stars across all private-real regions and fictional profile', () => {
  const regions: RegionId[] = ['brasil', 'america_sul', 'europa', 'mundo'];
  for (const region of regions) {
    const state = loadRegion(region);
    assert.equal(state.freeAgents.length, 20, `${region} deve gerar 20 agentes livres regionais realistas`);

    for (const fa of state.freeAgents) {
      assert.ok(
        !fa.id.startsWith('real-intl-'),
        `[${region}] Agente livre legado real-intl-* vazou: ${fa.name} (${fa.id})`
      );
      assert.ok(
        !FORBIDDEN_DAY1_FREE_AGENT_STARS.includes(fa.name),
        `[${region}] Craque internacional não pode aparecer LIVRE no Dia 1: ${fa.name}`
      );
      assert.ok(
        fa.overall <= 77,
        `[${region}] Agente livre do Dia 1 com OVR irreal (${fa.name}: OVR ${fa.overall})`
      );
    }

    const audit = validateGameWorld(state);
    assert.equal(audit.valid, true, `[${region}] validateGameWorld falhou: ${JSON.stringify(audit.errors)}`);
    assert.ok((state.nationalTeams ?? []).length >= 10, `[${region}] Seleções preservadas`);
    for (const nt of state.nationalTeams ?? []) {
      assert.ok(
        nt.calledUpPlayerIds.length >= 16 && nt.calledUpPlayerIds.length <= 23,
        `[${region}] Seleção ${nt.shortName} precisa entre 16 e 23 convocados, obtido ${nt.calledUpPlayerIds.length}`
      );
    }
  }

  // Fictional career also keeps 24 realistic Day-1 free agents with OVR <= 76
  const fictional = createNewGameState({
    userClubId: 'clb-rubro',
    leagueId: 'br-serie-a-2026',
    coach: TEST_COACH,
    seed: 202609,
  });
  assert.equal(fictional.freeAgents.length, 24);
  for (const fa of fictional.freeAgents) {
    assert.ok(fa.overall <= 76, `Agente livre fictício do Dia 1 acima do teto realista: ${fa.name} (${fa.overall})`);
  }
});

test('European stars stay bound to their real clubs in mundo/europa with realistic market values and wages', () => {
  const mundo = loadRegion('mundo', 'real-flamengo', 'real-br-serie-a-2026');

  const expectations: Array<{ clubId: string; playerName: string; minVal: number; minWage: number }> = [
    { clubId: 'real-leverkusen', playerName: 'Florian Wirtz', minVal: 220_000_000, minWage: 400_000 },
    { clubId: 'real-tottenham', playerName: 'Cristian Romero', minVal: 130_000_000, minWage: 300_000 },
    { clubId: 'real-atletico-madrid', playerName: 'Julián Álvarez', minVal: 130_000_000, minWage: 300_000 },
    { clubId: 'real-chelsea', playerName: 'Cole Palmer', minVal: 140_000_000, minWage: 300_000 },
    { clubId: 'real-man-utd', playerName: 'Bruno Fernandes', minVal: 120_000_000, minWage: 300_000 },
  ];

  for (const exp of expectations) {
    assert.equal(
      mundo.freeAgents.some((fa) => fa.name === exp.playerName),
      false,
      `${exp.playerName} não pode estar em freeAgents`
    );
    const club = mundo.clubs.find((c) => c.id === exp.clubId);
    assert.ok(club, `Clube ${exp.clubId} precisa existir no pacote mundo`);
    const player = club.players.find((p) => p.name === exp.playerName);
    assert.ok(player, `${exp.playerName} precisa estar vinculado ao ${club.name}`);
    assert.ok(
      player.marketValue >= exp.minVal,
      `${exp.playerName} (OVR ${player.overall}) subvalorizado: R$ ${player.marketValue}`
    );
    assert.ok(
      player.weeklyWage >= exp.minWage,
      `${exp.playerName} (OVR ${player.overall}) com salário irreal: R$ ${player.weeklyWage}`
    );
  }
});

test('Market valuation, wages, and luvas protect experienced OVR 80-86 pillars and world stars while keeping club finances healthy', () => {
  // Gustavo Gómez (32y, OVR 84) at Palmeiras cannot collapse to ~R$ 4-8M
  const br = loadRegion('brasil', 'real-saopaulo', 'real-br-serie-a-2026');
  const palmeiras = br.clubs.find((c) => c.id === 'real-palmeiras')!;
  const gomez = palmeiras.players.find((p) => p.name === 'Gustavo Gómez')!;
  assert.ok(gomez, 'Gustavo Gómez deve estar no Palmeiras');
  assert.ok(gomez.overall >= 83, `OVR esperado >= 83 para Gustavo Gómez, obtido ${gomez.overall}`);
  assert.ok(
    gomez.marketValue >= 18_000_000,
    `Gustavo Gómez (32a, OVR ${gomez.overall}) deve valer >= R$ 18M, obtido R$ ${gomez.marketValue}`
  );
  assert.ok(gomez.weeklyWage >= 85_000, `Salário semanal esperado >= R$ 85k, obtido R$ ${gomez.weeklyWage}`);
  assert.equal(gomez.importance, 'Pilar');

  // Monotonicity & high-OVR floors
  const v80 = computeRealisticMarketValue({ overall: 80, age: 26 });
  const v84Vet = computeRealisticMarketValue({ overall: 84, age: 32 });
  const v86Vet = computeRealisticMarketValue({ overall: 86, age: 31 });
  const v91 = computeRealisticMarketValue({ overall: 91, age: 26 });
  const v93 = computeRealisticMarketValue({ overall: 93, age: 22, potential: 96 });
  assert.ok(v80 >= 7_500_000);
  assert.ok(v84Vet >= 19_000_000);
  assert.ok(v86Vet >= 30_000_000);
  assert.ok(v91 >= 130_000_000);
  assert.ok(v93 >= 220_000_000);
  assert.ok(v80 < v84Vet && v84Vet < v86Vet && v86Vet < v91 && v91 < v93);

  // Signing bonus (luvas) for OVR 91-93 star is tens of millions, NEVER R$ 244k-358k
  const wirtzLuvas = computeFreeAgentSigningBonus({
    overall: 93,
    age: 22,
    potential: 96,
    marketValue: v93,
    weeklyWage: computeRealisticWeeklyWage({ overall: 93, age: 22, marketValue: v93 }),
  });
  assert.ok(wirtzLuvas >= 40_000_000, `Luvas de craque OVR 93 devem ser >= R$ 40M, obtido R$ ${wirtzLuvas}`);

  // Top Brazilian club finances remain healthy under new wage curve
  const flamengo = br.clubs.find((c) => c.id === 'real-flamengo')!;
  const flaBooks = evaluateCareerClubFinances(flamengo);
  assert.ok(
    flaBooks.situation === 'saudavel' || flaBooks.situation === 'estavel',
    `Finanças do Flamengo devem seguir saudáveis/estáveis, obtido ${flaBooks.situation}`
  );
});

test('Loader strips legacy real-intl-* free agents and hardens underpriced imported DataPack players', () => {
  const basePack = buildPrivateRealBlueprintPack('brasil', 2026);
  const legacyIntlStar: PlayerSeed = {
    id: 'real-intl-florian-wirtz',
    name: 'Florian Wirtz',
    age: 22,
    nationality: 'Alemanha',
    position: 'AM',
    overall: 93,
    potential: 96,
    marketValue: 500_000,
    weeklyWage: 40_000,
    contractYears: 1,
    clubId: null,
    status: 'free_agent',
  };

  // Also inject an underpriced OVR 86 club star to prove loader hardens economics
  const tamperedPack: DataPack = {
    ...basePack,
    players: [
      ...basePack.players.map((p) =>
        p.name === 'Pedro Guilherme' ? { ...p, marketValue: 400_000, weeklyWage: 12_000 } : p
      ),
      legacyIntlStar,
    ],
  };

  const loaded = createGameStateFromDataPack(tamperedPack, {
    userClubId: 'real-flamengo',
    leagueId: 'real-br-serie-a-2026',
    coach: TEST_COACH,
    seed: 202610,
  });
  assert.ok(loaded.state, loaded.error);
  assert.equal(
    loaded.state.freeAgents.some((fa) => fa.id === 'real-intl-florian-wirtz' || fa.name === 'Florian Wirtz'),
    false,
    'Loader deve bloquear vazamento de real-intl-* para freeAgents'
  );

  const fla = loaded.state.clubs.find((c) => c.id === 'real-flamengo')!;
  const pedro = fla.players.find((p) => p.name === 'Pedro Guilherme')!;
  assert.ok(pedro.marketValue >= 18_000_000, `Pedro subvalorizado no pack deve ser blindado: R$ ${pedro.marketValue}`);
  assert.ok(pedro.weeklyWage >= 75_000, `Salário de Pedro deve ser blindado: R$ ${pedro.weeklyWage}`);

  const hardened = ensureRealisticPlayerEconomics({
    overall: 91,
    age: 26,
    marketValue: 6_900_000,
    weeklyWage: 40_000,
  });
  assert.ok(hardened.marketValue >= 130_000_000);
  assert.ok(hardened.weeklyWage >= 300_000);
});

test('Arch-rival friction blocks direct sale/loan/Bosman of rival pillars (e.g. Gustavo Gómez PAL -> SAO) and taxes rival starters +45% to +80%', () => {
  const br = loadRegion('brasil', 'real-saopaulo', 'real-br-serie-a-2026');
  const saoPaulo = br.clubs.find((c) => c.id === 'real-saopaulo')!;
  const palmeiras = br.clubs.find((c) => c.id === 'real-palmeiras')!;
  const fortaleza = br.clubs.find((c) => c.id === 'real-fortaleza')!;
  const gomez = palmeiras.players.find((p) => p.name === 'Gustavo Gómez')!;

  // 1) Permanent transfer of Palmeiras captain/Pilar to arch-rival São Paulo -> BLOCKED
  const rivalTransfer = evaluateRivalryTransferFriction({
    buyerClub: saoPaulo,
    sellerClub: palmeiras,
    player: gomez,
    dealKind: 'transfer',
  });
  assert.equal(rivalTransfer.isArchRival, true);
  assert.equal(rivalTransfer.allowed, false);
  assert.ok(rivalTransfer.reason && !rivalTransfer.reason.includes(' & '));

  // 2) Non-blocked arch-rival starter (OVR 79, non-captain, non-Pilar) -> +45% to +80% tax
  const rivalStarter = palmeiras.players.find(
    (p) =>
      p.id !== palmeiras.captainId &&
      p.importance !== 'Pilar' &&
      palmeiras.startingIds.includes(p.id) &&
      p.overall >= 78 &&
      p.overall <= 82
  ) ?? {
    ...gomez,
    id: 'test-pal-starter',
    name: 'Titular Alviverde',
    shortName: 'T. Alviverde',
    overall: 79,
    importance: 'Titular' as const,
  };
  const palWithStarter = {
    ...palmeiras,
    startingIds: palmeiras.startingIds.includes(rivalStarter.id)
      ? palmeiras.startingIds
      : [...palmeiras.startingIds.slice(0, 10), rivalStarter.id],
  };
  const starterTax = evaluateRivalryTransferFriction({
    buyerClub: saoPaulo,
    sellerClub: palWithStarter,
    player: rivalStarter,
    dealKind: 'transfer',
  });
  assert.equal(starterTax.allowed, true);
  assert.ok(
    starterTax.askingMultiplier >= 1.45 && starterTax.askingMultiplier <= 1.8,
    `Multiplicador de rivalidade esperado entre 1.45 e 1.80, obtido ${starterTax.askingMultiplier}`
  );

  // 3) Non-rival club (Fortaleza -> Palmeiras) has no rivalry penalty
  const neutralEval = evaluateRivalryTransferFriction({
    buyerClub: fortaleza,
    sellerClub: palmeiras,
    player: gomez,
    dealKind: 'transfer',
  });
  assert.equal(neutralEval.isArchRival, false);
  assert.equal(neutralEval.allowed, true);
  assert.equal(neutralEval.askingMultiplier, 1);

  // 4) Arch-rival loan of Gustavo Gómez -> BLOCKED via evaluateLoanWithBuyOptionProposal & signLoanWithBuyOption
  const loanEval = evaluateLoanWithBuyOptionProposal(
    palmeiras,
    gomez,
    { loanFee: 10_000_000, buyOptionFee: 50_000_000, weeks: 26 },
    saoPaulo
  );
  assert.equal(loanEval.accepted, false);

  const loanRes = signLoanWithBuyOption(br, palmeiras.id, gomez.id, {
    loanFee: 10_000_000,
    buyOptionFee: 50_000_000,
    weeks: 26,
  });
  assert.ok(loanRes.error, 'Empréstimo direto de pilar para arquirrival deve ser recusado');

  // 5) Arch-rival Bosman pre-contract for Palmeiras Pilar -> BLOCKED
  const brWithExpiringGomez: GameState = {
    ...br,
    clubs: br.clubs.map((c) =>
      c.id === palmeiras.id
        ? {
            ...c,
            players: c.players.map((p) => (p.id === gomez.id ? { ...p, contractYears: 1 } : p)),
          }
        : c
    ),
  };
  const bosmanRes = signBosmanPreContract(brWithExpiringGomez, palmeiras.id, gomez.id);
  assert.ok(bosmanRes.error, 'Pilar/capitão do arquirrival deve recusar pré-contrato direto para o rival');
});

test('Modest clubs cannot poach high-OVR international stars via Bosman or loan', () => {
  const mundo = loadRegion('mundo', 'real-mirassol', 'real-br-serie-a-2026');
  const mirassol = mundo.clubs.find((c) => c.id === 'real-mirassol')!;
  const leverkusen = mundo.clubs.find((c) => c.id === 'real-leverkusen')!;
  const wirtz = leverkusen.players.find((p) => p.name === 'Florian Wirtz')!;

  const realism = evaluateInternationalSigningRealism({
    buyerClub: mirassol,
    targetPlayer: wirtz,
    sellerClub: leverkusen,
    trophies: mundo.trophies,
  });
  assert.equal(realism.allowed, false);
  assert.ok(realism.reason && !realism.reason.includes(' & '));

  const stateWithExpiringWirtz: GameState = {
    ...mundo,
    clubs: mundo.clubs.map((c) =>
      c.id === leverkusen.id
        ? {
            ...c,
            players: c.players.map((p) => (p.id === wirtz.id ? { ...p, contractYears: 1 } : p)),
          }
        : c
    ),
  };
  const bosmanBlocked = signBosmanPreContract(stateWithExpiringWirtz, leverkusen.id, wirtz.id);
  assert.ok(bosmanBlocked.error, 'Mirassol não pode assinar pré-contrato com Florian Wirtz');

  const loanBlocked = signLoanWithBuyOption(mundo, leverkusen.id, wirtz.id, {
    loanFee: 100_000_000,
    buyOptionFee: 300_000_000,
    weeks: 26,
  });
  assert.ok(loanBlocked.error, 'Mirassol não pode contratar Florian Wirtz por empréstimo');
});
