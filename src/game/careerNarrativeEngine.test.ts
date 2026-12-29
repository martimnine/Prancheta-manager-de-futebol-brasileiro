import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  buildClubNarrativeSnapshot,
  buildPostMatchStory,
  buildTacticsIdentityStory,
} from './careerNarrativeEngine';
import { getNextUserFixture, getUserClub } from './simulationLoop';
import { createNewGameState } from './worldGenerator';
import type { Club, GameState, MatchFixture } from './types';

function createBaseState(seed = 2026): GameState {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Telê Santana', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed,
  });
}

function collectAllStrings(value: unknown, path = 'root', out: Array<{ path: string; text: string }> = []): Array<{ path: string; text: string }> {
  if (typeof value === 'string') {
    out.push({ path, text: value });
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectAllStrings(item, `${path}[${idx}]`, out));
    return out;
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      collectAllStrings(nested, `${path}.${key}`, out);
    }
  }
  return out;
}

function applyRecentUserResults(
  state: GameState,
  outcomes: Array<{ userGoals: number; oppGoals: number }>
): { state: GameState; playedFixtures: MatchFixture[] } {
  const userFixtures = state.fixtures
    .filter(
      (f) =>
        (f.homeClubId === state.userClubId || f.awayClubId === state.userClubId) &&
        (f.competitionId ?? state.leagueId) === state.leagueId
    )
    .sort((a, b) => a.day - b.day || a.round - b.round);

  const selected = userFixtures.slice(0, outcomes.length);
  const byId = new Map<string, MatchFixture>();

  selected.forEach((fixture, idx) => {
    const { userGoals, oppGoals } = outcomes[idx];
    const isHome = fixture.homeClubId === state.userClubId;
    byId.set(fixture.id, {
      ...fixture,
      played: true,
      homeGoals: isHome ? userGoals : oppGoals,
      awayGoals: isHome ? oppGoals : userGoals,
      stats: {
        homePossession: 54,
        awayPossession: 46,
        homeShots: 14,
        awayShots: 9,
        homeShotsOnTarget: 6,
        awayShotsOnTarget: 3,
        homeCorners: 5,
        awayCorners: 3,
        homeFouls: 11,
        awayFouls: 14,
        manOfTheMatch: 'Gabriel Veiga',
        tacticalSummary: 'Controle territorial sólido.',
      },
    });
  });

  const maxDay = selected.reduce((m, f) => Math.max(m, f.day), state.currentDay);
  const nextFixtures = state.fixtures.map((f) => byId.get(f.id) ?? f);
  const playedFixtures = selected.map((f) => byId.get(f.id)!);

  return {
    state: {
      ...state,
      currentDay: maxDay + 1,
      currentRound: Math.max(state.currentRound, outcomes.length),
      fixtures: nextFixtures,
    },
    playedFixtures,
  };
}

test('careerNarrativeEngine: determinismo absoluto para snapshot, tática e pós-jogo', () => {
  const base = createBaseState(4242);
  const { state, playedFixtures } = applyRecentUserResults(base, [
    { userGoals: 2, oppGoals: 0 },
    { userGoals: 1, oppGoals: 1 },
  ]);
  const club = getUserClub(state);
  const fixture = playedFixtures[playedFixtures.length - 1];

  const snap1 = buildClubNarrativeSnapshot(state);
  const snap2 = buildClubNarrativeSnapshot(state);
  assert.deepStrictEqual(snap1, snap2);

  const tac1 = buildTacticsIdentityStory(club);
  const tac2 = buildTacticsIdentityStory(club);
  assert.deepStrictEqual(tac1, tac2);

  const post1 = buildPostMatchStory(state, fixture);
  const post2 = buildPostMatchStory(state, fixture);
  assert.deepStrictEqual(post1, post2);
});

test('careerNarrativeEngine: cenário saudável com sequência de vitórias, venda recente e Naming Rights', () => {
  const base = createBaseState(1010);
  const { state: withWins } = applyRecentUserResults(base, [
    { userGoals: 2, oppGoals: 0 },
    { userGoals: 3, oppGoals: 1 },
    { userGoals: 2, oppGoals: 1 },
    { userGoals: 1, oppGoals: 0 },
  ]);

  // Garante próximo jogo em casa para validar Naming Rights no estádio
  const nextFix = getNextUserFixture(withWins);
  assert.ok(nextFix, 'Deve existir próximo jogo agendado');
  const homeFixFixtures = withWins.fixtures.map((f) =>
    f.id === nextFix.id && f.homeClubId !== withWins.userClubId
      ? { ...f, homeClubId: withWins.userClubId, awayClubId: f.homeClubId }
      : f
  );

  const healthyState: GameState = {
    ...withWins,
    boardConfidence: 84,
    supporterConfidence: 86,
    ultimatumRemaining: null,
    conversations: [],
    fixtures: homeFixFixtures,
    finances: [
      {
        id: 'fin-sale-test-1',
        day: withWins.currentDay,
        clubId: withWins.userClubId,
        label: 'Venda de atacante titular ao mercado europeu',
        amount: 14_500_000,
        category: 'transferencia',
      },
      ...withWins.finances,
    ],
    clubs: withWins.clubs.map((club) =>
      club.id === withWins.userClubId
        ? {
            ...club,
            budget: 45_000_000,
            debt: 0,
            sponsor: { name: 'Banco Brasilis', monthlyIncome: 6_500_000, remainingMonths: 18 },
            stadiumNamingRights: {
              id: 'nr-test-1',
              originalName: club.stadium,
              commercialName: `Arena Horizonte ${club.stadium}`,
              sponsorName: 'Horizonte',
              monthlyValueBrl: 900_000,
              startDay: 1,
              endDay: withWins.currentDay + 120,
              renewalEligible: false,
            },
            players: club.players.map((p) => ({
              ...p,
              morale: 84,
              injuredDays: 0,
              suspensionMatches: 0,
              status: 'active',
            })),
          }
        : club
    ),
  };

  const snap = buildClubNarrativeSnapshot(healthyState);

  assert.equal(snap.finance.tone, 'positive');
  assert.ok(
    snap.finance.lastBigEventNote && snap.finance.lastBigEventNote.includes('Venda recente'),
    'Deve destacar venda recente do ledger financeiro'
  );
  assert.ok(
    snap.finance.headline.toLowerCase().includes('venda'),
    'Headline financeira deve refletir o fôlego após venda recente'
  );
  assert.equal(snap.dressingRoom.tone, 'positive');
  assert.ok(snap.dressingRoom.moraleAvg >= 80);
  assert.ok(
    snap.dressingRoom.streakSummary.includes('4 vitórias seguidas'),
    `Streak esperada de 4 vitórias, obtido: ${snap.dressingRoom.streakSummary}`
  );
  assert.equal(snap.boardAndFans.tone, 'positive');
  assert.equal(snap.nextMatch.hasMatch, true);
  assert.ok(
    snap.nextMatch.stadiumLabel.includes('Arena Horizonte'),
    `Estádio deveria refletir Naming Rights, obtido: ${snap.nextMatch.stadiumLabel}`
  );
  assert.equal(snap.standings.points, 12);
  assert.ok(snap.market.isOpen === true || snap.market.isOpen === false);
});

test('careerNarrativeEngine: cenário de crise com moral baixa, caixa negativo, pressão crítica e janela fechada', () => {
  const base = createBaseState(9090);
  const { state: withLosses } = applyRecentUserResults(base, [
    { userGoals: 0, oppGoals: 2 },
    { userGoals: 1, oppGoals: 3 },
    { userGoals: 0, oppGoals: 1 },
    { userGoals: 0, oppGoals: 2 },
  ]);

  const userClubBefore = getUserClub(withLosses);
  const injuredStarterIds = new Set(userClubBefore.startingIds.slice(0, 2));

  const crisisState: GameState = {
    ...withLosses,
    currentDay: 85, // Entre janela 1 (1..65) e janela 2 (110..145) -> janela fechada
    boardConfidence: 26,
    supporterConfidence: 24,
    ultimatumRemaining: 2,
    conversations: [
      {
        id: 'conv-1',
        day: 84,
        playerId: userClubBefore.players[0].id,
        playerName: userClubBefore.players[0].name,
        topic: 'minutos',
        message: 'Quero mais espaço no time.',
        resolved: false,
      },
      {
        id: 'conv-2',
        day: 84,
        playerId: userClubBefore.players[1].id,
        playerName: userClubBefore.players[1].name,
        topic: 'saida',
        message: 'Estou insatisfeito com a fase.',
        resolved: false,
      },
    ],
    clubs: withLosses.clubs.map((club) =>
      club.id === withLosses.userClubId
        ? {
            ...club,
            budget: -6_500_000,
            debt: 85_000_000,
            inCrisis: true,
            stadiumNamingRights: null,
            players: club.players.map((p) => ({
              ...p,
              morale: 41,
              injuredDays: injuredStarterIds.has(p.id) ? 14 : 0,
              status: injuredStarterIds.has(p.id) ? 'injured' : 'active',
            })),
          }
        : club
    ),
  };

  const snap = buildClubNarrativeSnapshot(crisisState);

  assert.equal(snap.finance.tone, 'danger');
  assert.ok(
    snap.finance.detail.includes('Naming Rights'),
    'Deve alertar sobre Naming Rights disponível em cenário de aperto financeiro'
  );
  assert.equal(snap.dressingRoom.tone, 'danger');
  assert.ok(snap.dressingRoom.moraleAvg < 50);
  assert.ok(
    snap.dressingRoom.detail.includes('conversa individual'),
    'Deve mencionar conversas pendentes no vestiário'
  );
  assert.equal(snap.boardAndFans.tone, 'danger');
  assert.equal(snap.boardAndFans.pressureLabel, 'Pressão crítica');
  assert.equal(snap.market.isOpen, false);
  assert.equal(snap.market.windowBadge, 'Janela fechada');
  assert.ok(
    snap.clubPulseSummary.toLowerCase().includes('ultimato'),
    `Resumo geral deve destacar ultimato: ${snap.clubPulseSummary}`
  );
});

test('careerNarrativeEngine: buildTacticsIdentityStory traduz estilos, mentalidades, pressão, linha e largura', () => {
  const baseClub = getUserClub(createBaseState(3333));

  const profiles: Array<Partial<Club>> = [
    {
      formation: '4-3-3',
      tacticalStyle: 'posse',
      mentality: 'ofensiva',
      pressing: 'alto',
      defensiveLine: 'alta',
      width: 'aberta',
    },
    {
      formation: '5-4-1',
      tacticalStyle: 'contra-ataque',
      mentality: 'defensiva',
      pressing: 'baixo',
      defensiveLine: 'baixa',
      width: 'fechada',
    },
    {
      formation: '4-2-3-1',
      tacticalStyle: 'pressao_alta',
      mentality: 'ofensiva',
      pressing: 'alto',
      defensiveLine: 'alta',
      width: 'normal',
    },
    {
      formation: '4-4-2',
      tacticalStyle: 'jogo_direto',
      mentality: 'equilibrada',
      pressing: 'medio',
      defensiveLine: 'media',
      width: 'aberta',
    },
  ];

  const stories = profiles.map((patch) =>
    buildTacticsIdentityStory({ ...baseClub, ...patch })
  );

  const uniqueTitles = new Set(stories.map((s) => s.title));
  assert.equal(uniqueTitles.size, profiles.length, 'Cada perfil tático deve gerar título próprio');

  stories.forEach((story, idx) => {
    const formation = profiles[idx].formation!;
    assert.ok(story.summary.includes(formation), `Resumo deve citar a formação ${formation}`);
    assert.ok(story.strength.length > 15);
    assert.ok(story.vulnerability.length > 15);
  });

  // Linha alta + pressão alta fora de pressao_alta deve refletir risco nas costas da zaga
  assert.ok(
    stories[0].vulnerability.toLowerCase().includes('zagueiros rápidos') ||
      stories[0].vulnerability.toLowerCase().includes('transição'),
    'Vulnerabilidade de posse com linha alta deve apontar exposição defensiva'
  );
  // Bloco estreito deve alertar sobre inversões/pontas
  assert.ok(
    stories[1].vulnerability.toLowerCase().includes('inversões') ||
      stories[1].vulnerability.toLowerCase().includes('pontas'),
    'Largura fechada deve alertar sobre inversões para as pontas'
  );
});

test('careerNarrativeEngine: buildPostMatchStory cobre vitória, empate e derrota com contexto de carreira', () => {
  const base = createBaseState(5555);
  const { state, playedFixtures } = applyRecentUserResults(base, [
    { userGoals: 3, oppGoals: 0 },
    { userGoals: 1, oppGoals: 1 },
    { userGoals: 0, oppGoals: 2 },
  ]);

  const winStory = buildPostMatchStory(state, playedFixtures[0]);
  const drawStory = buildPostMatchStory(state, playedFixtures[1]);
  const lossStory = buildPostMatchStory(state, playedFixtures[2]);

  assert.equal(winStory.tone, 'positive');
  assert.ok(winStory.headline.includes('3 a 0'));
  assert.ok(winStory.consequence.includes('Gabriel Veiga'));

  assert.equal(drawStory.tone, 'warning');
  assert.ok(drawStory.headline.includes('1 a 1'));
  assert.ok(drawStory.consequence.length > 20);

  assert.equal(lossStory.tone, 'danger');
  assert.ok(lossStory.headline.includes('0 a 2'));
  assert.ok(lossStory.consequence.length > 20);

  // Teste de clássico explícito
  const oppId =
    playedFixtures[0].homeClubId === state.userClubId
      ? playedFixtures[0].awayClubId
      : playedFixtures[0].homeClubId;
  const derbyState: GameState = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId
        ? { ...c, rivalries: [...(c.rivalries ?? []), oppId] }
        : c
    ),
  };
  const derbyWinFixture: MatchFixture = {
    ...playedFixtures[0],
    homeGoals: playedFixtures[0].homeClubId === state.userClubId ? 2 : 1,
    awayGoals: playedFixtures[0].homeClubId === state.userClubId ? 1 : 2,
  };
  const derbyStory = buildPostMatchStory(derbyState, derbyWinFixture);
  assert.equal(derbyStory.tone, 'positive');
  assert.ok(
    derbyStory.headline.toLowerCase().includes('clássico') ||
      derbyStory.consequence.toLowerCase().includes('clássico'),
    'Vitória sobre rival deve destacar peso do clássico'
  );
});

test('careerNarrativeEngine: garantia de zero "&" e zero strings vazias em todas as narrativas', () => {
  const base = createBaseState(7171);
  const { state: withMatches, playedFixtures } = applyRecentUserResults(base, [
    { userGoals: 2, oppGoals: 1 },
    { userGoals: 0, oppGoals: 0 },
  ]);

  // Injeta "&" propositalmente em dados externos do estado para validar sanitização total
  const hostileState: GameState = {
    ...withMatches,
    finances: [
      {
        id: 'fin-amp-1',
        day: withMatches.currentDay,
        clubId: withMatches.userClubId,
        label: 'Patrocínio Master Silva & Costa',
        amount: 2_500_000,
        category: 'patrocinio',
      },
      ...withMatches.finances,
    ],
    clubs: withMatches.clubs.map((c) =>
      c.id === withMatches.userClubId
        ? {
            ...c,
            stadium: 'Estádio Sul & Mar',
            stadiumNamingRights: {
              id: 'nr-amp',
              originalName: 'Estádio Sul & Mar',
              commercialName: 'Arena Luz & Som',
              sponsorName: 'Luz & Som',
              monthlyValueBrl: 500_000,
              startDay: 1,
              endDay: withMatches.currentDay + 90,
              renewalEligible: false,
            },
          }
        : c
    ),
  };

  const snap = buildClubNarrativeSnapshot(hostileState);
  const club = getUserClub(hostileState);
  const tactics = buildTacticsIdentityStory(club);
  const postWin = buildPostMatchStory(hostileState, playedFixtures[0]);
  const postDraw = buildPostMatchStory(hostileState, playedFixtures[1]);

  const allStrings = [
    ...collectAllStrings(snap, 'snapshot'),
    ...collectAllStrings(tactics, 'tactics'),
    ...collectAllStrings(postWin, 'postWin'),
    ...collectAllStrings(postDraw, 'postDraw'),
  ];

  assert.ok(allStrings.length >= 25, 'Deve auditar dezenas de campos de texto gerados');

  for (const item of allStrings) {
    assert.ok(
      item.text.trim().length > 0,
      `String vazia encontrada em ${item.path}`
    );
    assert.equal(
      item.text.includes('&'),
      false,
      `Caractere proibido "&" encontrado em ${item.path}: "${item.text}"`
    );
  }
});

test('careerNarrativeEngine: auditoria estática de pureza de domínio (zero React, DOM, aleatoriedade ou relógio)', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const enginePath = join(here, 'careerNarrativeEngine.ts');
  const source = readFileSync(enginePath, 'utf8');

  const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
    { label: 'import de React', regex: /from\s+['"]react/i },
    { label: 'import de Capacitor/Tauri', regex: /from\s+['"]@(?:capacitor|tauri)/i },
    { label: 'acesso a window', regex: /\bwindow\b/ },
    { label: 'acesso a document', regex: /\bdocument\b/ },
    { label: 'acesso a localStorage', regex: /\blocalStorage\b/ },
    { label: 'Math.random', regex: /Math\.random\s*\(/ },
    { label: 'Date.now', regex: /Date\.now\s*\(/ },
    { label: 'new Date', regex: /new\s+Date\s*\(/ },
    { label: 'catch vazio', regex: /catch\s*(?:\([^)]*\))?\s*\{\s*\}/ },
  ];

  for (const check of forbiddenPatterns) {
    assert.equal(
      check.regex.test(source),
      false,
      `Violação de pureza encontrada (${check.label}) em careerNarrativeEngine.ts`
    );
  }
});
