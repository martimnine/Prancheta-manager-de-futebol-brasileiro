import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDiminishingConfidenceDelta,
  buildPersonalizedBoardAdvice,
  calibrateNarrativeConfidenceImpact,
  computeFanMoodSnapshot,
  CONFIDENCE_SOFT_CAP_ELITE,
  CONFIDENCE_SOFT_CAP_HIGH,
  evaluateFanReactionToTransfer,
  evaluateMonthlyBoardPressure,
  evaluateRealisticBoardMatchConfidence,
  evaluateRealisticFanMatchConfidence,
  FAN_TRANSFER_DELTA_MAX,
  FAN_TRANSFER_DELTA_MIN,
} from './fanAndBoardCausality';
import {
  answerPressConference,
  getUserClub,
  promoteYouthPlayer,
  resolveCareerScene,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';
import type { Club, GameState } from './types';

function makeState(clubId = 'clb-rubro', leagueId = 'br-serie-a-2026', seed = 20260701): GameState {
  return createNewGameState({
    userClubId: clubId,
    coach: { name: 'Carlos Alberto', nationality: 'Brasil', philosophy: 'equilibrado' },
    leagueId,
    seed,
  });
}

function makeStubClub(overrides: Partial<Club> & Pick<Club, 'id' | 'name' | 'shortName'>): Club {
  return {
    leagueId: 'br-serie-a-2026',
    tier: 'grande',
    city: 'Rio de Janeiro',
    state: 'RJ',
    stadium: 'Estádio Principal',
    stadiumCapacity: 60000,
    colors: ['#c00', '#111'],
    reputation: 84,
    fanBase: 85,
    budget: 20_000_000,
    debt: 0,
    weeklyWageBudget: 1_500_000,
    ticketPrice: 60,
    formation: '4-3-3',
    tacticalStyle: 'equilibrado',
    players: [],
    startingIds: [],
    youthAcademy: [],
    staff: [],
    sponsor: { name: 'Patrocínio Master', monthlyValue: 2_000_000, contractMonths: 12 },
    facilities: { stadiumLevel: 3, ctLevel: 3, medicalLevel: 3, youthLevel: 3 },
    socioCount: 50000,
    rivalries: [],
    consecutiveWins: 0,
    consecutiveLosses: 0,
    ...overrides,
  } as Club;
}

test('Retorno decrescente acima de 78% (*0.5) e 88% (*0.35) funciona para torcida e diretoria sem suavizar punições', () => {
  const belowCap = applyDiminishingConfidenceDelta(65, 6);
  const aboveHigh = applyDiminishingConfidenceDelta(80, 6);
  const aboveElite = applyDiminishingConfidenceDelta(90, 6);

  assert.equal(belowCap.effectiveDelta, 6);
  assert.equal(belowCap.nextConfidence, 71);
  assert.equal(belowCap.dampened, false);

  assert.equal(aboveHigh.effectiveDelta, 3, 'Acima de 78%, ganho +6 deve ser amortecido pela metade (+3)');
  assert.equal(aboveHigh.nextConfidence, 83);
  assert.equal(aboveHigh.dampened, true);

  assert.equal(aboveElite.effectiveDelta, 2, 'Acima de 88%, ganho +6 deve ser amortecido em 0.35x (+2)');
  assert.equal(aboveElite.nextConfidence, 92);
  assert.equal(aboveElite.dampened, true);

  // Pequenos ganhos (+1) acima de 78% e (+2) acima de 88% não inflam o topo
  assert.equal(applyDiminishingConfidenceDelta(CONFIDENCE_SOFT_CAP_HIGH, 1).effectiveDelta, 0);
  assert.equal(applyDiminishingConfidenceDelta(CONFIDENCE_SOFT_CAP_ELITE, 2).effectiveDelta, 0);

  // Monotonicidade ao cruzar o limiar de 78%
  const cross77 = applyDiminishingConfidenceDelta(77, 6);
  const cross78 = applyDiminishingConfidenceDelta(78, 6);
  assert.ok(cross78.nextConfidence >= cross77.nextConfidence);

  // Penalidades negativas nunca são suavizadas mesmo em 92%
  const penaltyAtTop = applyDiminishingConfidenceDelta(92, -9);
  assert.equal(penaltyAtTop.effectiveDelta, -9);
  assert.equal(penaltyAtTop.nextConfidence, 83);
  assert.equal(penaltyAtTop.dampened, false);
});

test('Vitória rotineira de gigante em casa contra zebra NÃO dispara torcida/diretoria para 95%+ em 3 jogos', () => {
  const giant = makeStubClub({
    id: 'giant-1',
    name: 'Gigante FC',
    shortName: 'GIG',
    tier: 'grande',
    reputation: 84,
    budget: 25_000_000,
  });
  const weak = makeStubClub({
    id: 'weak-1',
    name: 'Zebra EC',
    shortName: 'ZEB',
    tier: 'pequeno',
    reputation: 66,
  });

  let fanConf = 74;
  let boardConf = 76;
  const scores: Array<[number, number]> = [
    [2, 0],
    [1, 0],
    [2, 1],
  ];

  for (let i = 0; i < scores.length; i += 1) {
    const [gf, ga] = scores[i];
    const fanRes = evaluateRealisticFanMatchConfidence({
      club: { ...giant, consecutiveWins: i + 1, consecutiveLosses: 0 },
      opponent: weak,
      isHome: true,
      goalsFor: gf,
      goalsAgainst: ga,
      isDerby: false,
      ticketPrice: 60,
      consecutiveWins: i + 1,
      consecutiveLosses: 0,
      currentRank: 2,
      targetRankMax: 4,
      matchesPlayed: i + 1,
      previousConfidence: fanConf,
    });
    const boardRes = evaluateRealisticBoardMatchConfidence({
      club: { ...giant, consecutiveWins: i + 1, consecutiveLosses: 0 },
      opponent: weak,
      isHome: true,
      goalsFor: gf,
      goalsAgainst: ga,
      isDerby: false,
      currentRank: 2,
      targetRankMax: 4,
      matchesPlayed: i + 1,
      previousConfidence: boardConf,
      ultimatumRemaining: null,
    });

    assert.ok(
      fanRes.rawDelta >= 1 && fanRes.rawDelta <= 2,
      `Vitória rotineira #${i + 1} do gigante em casa deve render +1..+2 na torcida, veio ${fanRes.rawDelta}`
    );
    assert.equal(
      boardRes.rawDelta,
      1,
      `Vitória rotineira #${i + 1} do gigante em casa deve render +1 na diretoria, veio ${boardRes.rawDelta}`
    );

    fanConf = fanRes.confidence;
    boardConf = boardRes.confidence;
  }

  assert.ok(fanConf <= 81, `Após 3 vitórias rotineiras, torcida deve ficar <= 81% (veio ${fanConf}%)`);
  assert.ok(boardConf <= 81, `Após 3 vitórias rotineiras, diretoria deve ficar <= 81% (veio ${boardConf}%)`);
});

test('Empate em casa de gigante contra time mais fraco derruba torcida (-3 a -5) e diretoria (-2 a -3)', () => {
  const giant = makeStubClub({
    id: 'giant-2',
    name: 'Rubro-Negro FC',
    shortName: 'RUB',
    tier: 'grande',
    reputation: 85,
  });
  const weaker = makeStubClub({
    id: 'weak-2',
    name: 'Visitante Fraco',
    shortName: 'VIS',
    tier: 'pequeno',
    reputation: 68,
  });

  const fanRes = evaluateRealisticFanMatchConfidence({
    club: giant,
    opponent: weaker,
    isHome: true,
    goalsFor: 1,
    goalsAgainst: 1,
    isDerby: false,
    ticketPrice: 60,
    consecutiveWins: 0,
    consecutiveLosses: 0,
    currentRank: 3,
    targetRankMax: 4,
    matchesPlayed: 3,
    previousConfidence: 76,
  });

  const boardRes = evaluateRealisticBoardMatchConfidence({
    club: giant,
    opponent: weaker,
    isHome: true,
    goalsFor: 1,
    goalsAgainst: 1,
    isDerby: false,
    currentRank: 3,
    targetRankMax: 4,
    matchesPlayed: 3,
    previousConfidence: 76,
    ultimatumRemaining: null,
  });

  assert.ok(fanRes.delta <= -3 && fanRes.delta >= -5, `Torcida deveria cair -3..-5 (veio ${fanRes.delta})`);
  assert.ok(boardRes.delta <= -2 && boardRes.delta >= -3, `Diretoria deveria cair -2..-3 (veio ${boardRes.delta})`);
  assert.ok(fanRes.confidence < 76);
  assert.ok(boardRes.confidence < 76);
});

test('Derrota em clássico e sequência negativa geram pressão real visível em torcida e diretoria', () => {
  const giant = makeStubClub({
    id: 'giant-3',
    name: 'Clube Grande',
    shortName: 'GRD',
    tier: 'grande',
    reputation: 83,
    rivalries: ['rival-3'],
  });
  const rival = makeStubClub({
    id: 'rival-3',
    name: 'Arquirrival',
    shortName: 'RIV',
    tier: 'grande',
    reputation: 82,
    rivalries: ['giant-3'],
  });

  const derbyFan = evaluateRealisticFanMatchConfidence({
    club: { ...giant, consecutiveLosses: 1 },
    opponent: rival,
    isHome: true,
    goalsFor: 0,
    goalsAgainst: 2,
    isDerby: true,
    ticketPrice: 65,
    consecutiveWins: 0,
    consecutiveLosses: 1,
    currentRank: 4,
    targetRankMax: 4,
    matchesPlayed: 5,
    previousConfidence: 74,
  });
  const derbyBoard = evaluateRealisticBoardMatchConfidence({
    club: { ...giant, consecutiveLosses: 1 },
    opponent: rival,
    isHome: true,
    goalsFor: 0,
    goalsAgainst: 2,
    isDerby: true,
    currentRank: 4,
    targetRankMax: 4,
    matchesPlayed: 5,
    previousConfidence: 74,
    ultimatumRemaining: null,
  });

  assert.ok(derbyFan.delta <= -7 && derbyFan.delta >= -11, `Derrota em clássico deveria punir torcida em -7..-11 (veio ${derbyFan.delta})`);
  assert.ok(derbyBoard.delta <= -5 && derbyBoard.delta >= -8, `Derrota em clássico deveria punir diretoria em -5..-8 (veio ${derbyBoard.delta})`);

  // Sequência de 3 derrotas consecutivas fora da meta derruba confiança para zona de alerta/pressão real
  let sup = derbyFan.confidence;
  let brd = derbyBoard.confidence;
  for (let lossNum = 2; lossNum <= 3; lossNum += 1) {
    const f = evaluateRealisticFanMatchConfidence({
      club: { ...giant, consecutiveLosses: lossNum },
      opponent: rival,
      isHome: lossNum === 2,
      goalsFor: 0,
      goalsAgainst: 1,
      isDerby: false,
      ticketPrice: 65,
      consecutiveWins: 0,
      consecutiveLosses: lossNum,
      currentRank: 11,
      targetRankMax: 4,
      matchesPlayed: 5 + lossNum,
      previousConfidence: sup,
    });
    const b = evaluateRealisticBoardMatchConfidence({
      club: { ...giant, consecutiveLosses: lossNum },
      opponent: rival,
      isHome: lossNum === 2,
      goalsFor: 0,
      goalsAgainst: 1,
      isDerby: false,
      currentRank: 11,
      targetRankMax: 4,
      matchesPlayed: 5 + lossNum,
      previousConfidence: brd,
      ultimatumRemaining: null,
    });
    sup = f.confidence;
    brd = b.confidence;
  }

  assert.ok(sup < 45, `Após clássico + 2 derrotas seguidas, torcida deve cair sob pressão (< 45%, veio ${sup}%)`);
  assert.ok(brd < 48, `Após clássico + 2 derrotas seguidas, diretoria deve cair sob pressão alta (< 48%, veio ${brd}%)`);

  const baseState = makeState('clb-rubro', 'br-serie-a-2026', 20260709);
  const pressuredMood = computeFanMoodSnapshot({
    ...baseState,
    supporterConfidence: sup,
    boardConfidence: brd,
  });
  assert.ok(
    pressuredMood.boardPressureLevel === 'alta' || pressuredMood.boardPressureLevel === 'critica',
    `Pressão resultante deve ser alta ou crítica (veio ${pressuredMood.boardPressureLevel})`
  );
});

test('Clube pequeno/médio ganha mais contra gigantes (+4 a +6) e sofre punição justa em derrota fora esperada (-2 a -4)', () => {
  const smallClub = makeStubClub({
    id: 'small-1',
    name: 'Interior EC',
    shortName: 'INT',
    tier: 'pequeno',
    reputation: 64,
    leagueId: 'br-serie-a-2026',
  });
  const giantOpp = makeStubClub({
    id: 'giant-opp',
    name: 'Super Gigante',
    shortName: 'SUP',
    tier: 'grande',
    reputation: 85,
  });

  const awayUpsetFan = evaluateRealisticFanMatchConfidence({
    club: smallClub,
    opponent: giantOpp,
    isHome: false,
    goalsFor: 1,
    goalsAgainst: 0,
    isDerby: false,
    ticketPrice: 40,
    consecutiveWins: 1,
    consecutiveLosses: 0,
    currentRank: 10,
    targetRankMax: 16,
    matchesPlayed: 6,
    previousConfidence: 62,
  });
  const awayUpsetBoard = evaluateRealisticBoardMatchConfidence({
    club: smallClub,
    opponent: giantOpp,
    isHome: false,
    goalsFor: 1,
    goalsAgainst: 0,
    isDerby: false,
    currentRank: 10,
    targetRankMax: 16,
    matchesPlayed: 6,
    previousConfidence: 62,
    ultimatumRemaining: null,
  });

  assert.ok(awayUpsetFan.delta >= 4 && awayUpsetFan.delta <= 6, `Vitória de pequeno fora contra gigante deve render +4..+6 na torcida (veio ${awayUpsetFan.delta})`);
  assert.ok(awayUpsetBoard.delta >= 4 && awayUpsetBoard.delta <= 6, `Vitória de pequeno fora contra gigante deve render +4..+6 na diretoria (veio ${awayUpsetBoard.delta})`);

  const expectedLossFan = evaluateRealisticFanMatchConfidence({
    club: smallClub,
    opponent: giantOpp,
    isHome: false,
    goalsFor: 0,
    goalsAgainst: 2,
    isDerby: false,
    ticketPrice: 40,
    consecutiveWins: 0,
    consecutiveLosses: 1,
    currentRank: 12,
    targetRankMax: 16,
    matchesPlayed: 7,
    previousConfidence: 65,
  });
  const expectedLossBoard = evaluateRealisticBoardMatchConfidence({
    club: smallClub,
    opponent: giantOpp,
    isHome: false,
    goalsFor: 0,
    goalsAgainst: 2,
    isDerby: false,
    currentRank: 12,
    targetRankMax: 16,
    matchesPlayed: 7,
    previousConfidence: 65,
    ultimatumRemaining: null,
  });

  assert.ok(expectedLossFan.delta <= -2 && expectedLossFan.delta >= -4, `Derrota esperada fora contra gigante deve punir torcida em -2..-4 (veio ${expectedLossFan.delta})`);
  assert.ok(expectedLossBoard.delta <= -2 && expectedLossBoard.delta >= -4, `Derrota esperada fora contra gigante deve punir diretoria em -2..-4 (veio ${expectedLossBoard.delta})`);
});

test('Erosão natural de lua-de-mel (> 85%) puxa empates e vitórias magras de volta para faixa realista, mas premia goleada/clássico', () => {
  const giant = makeStubClub({
    id: 'giant-hm',
    name: 'Líder FC',
    shortName: 'LID',
    tier: 'grande',
    reputation: 84,
  });
  const weak = makeStubClub({
    id: 'weak-hm',
    name: 'Lanterna EC',
    shortName: 'LAN',
    tier: 'pequeno',
    reputation: 65,
  });
  const rival = makeStubClub({
    id: 'rival-hm',
    name: 'Clássico FC',
    shortName: 'CLA',
    tier: 'grande',
    reputation: 83,
    rivalries: ['giant-hm'],
  });

  // Em 92%, vitória magra 1-0 em casa sobre lanterna sofre erosão de lua-de-mel em vez de ficar em 99%
  const slimWinFan = evaluateRealisticFanMatchConfidence({
    club: giant,
    opponent: weak,
    isHome: true,
    goalsFor: 1,
    goalsAgainst: 0,
    isDerby: false,
    ticketPrice: 60,
    consecutiveWins: 2,
    consecutiveLosses: 0,
    currentRank: 1,
    targetRankMax: 4,
    matchesPlayed: 10,
    previousConfidence: 92,
  });
  const slimWinBoard = evaluateRealisticBoardMatchConfidence({
    club: giant,
    opponent: weak,
    isHome: true,
    goalsFor: 1,
    goalsAgainst: 0,
    isDerby: false,
    currentRank: 1,
    targetRankMax: 4,
    matchesPlayed: 10,
    previousConfidence: 92,
    ultimatumRemaining: null,
  });

  assert.ok(slimWinFan.honeymoonErosion < 0);
  assert.ok(slimWinFan.confidence < 92, `Vitória magra em 92% deve erodir levemente (veio ${slimWinFan.confidence}%)`);
  assert.ok(slimWinBoard.honeymoonErosion < 0);
  assert.ok(slimWinBoard.confidence < 92, `Diretoria em 92% deve erodir em vitória magra (veio ${slimWinBoard.confidence}%)`);

  // Já uma vitória de peso em clássico com goleada em 89% consegue subir para 90%+
  const derbyWinFan = evaluateRealisticFanMatchConfidence({
    club: giant,
    opponent: rival,
    isHome: false,
    goalsFor: 3,
    goalsAgainst: 0,
    isDerby: true,
    ticketPrice: 60,
    consecutiveWins: 6,
    consecutiveLosses: 0,
    currentRank: 1,
    targetRankMax: 4,
    matchesPlayed: 12,
    previousConfidence: 89,
  });
  assert.equal(derbyWinFan.honeymoonErosion, 0);
  assert.ok(derbyWinFan.confidence > 90, `Goleada em clássico fora em 89% deve alcançar 90%+ (veio ${derbyWinFan.confidence}%)`);
});

test('Diretoria pressiona fora da meta (4+ rodadas) e em déficit severo de caixa, impedindo salto fácil por vitória isolada', () => {
  const clubInDebt = makeStubClub({
    id: 'debt-1',
    name: 'Endividado FC',
    shortName: 'END',
    tier: 'grande',
    reputation: 82,
    budget: -2_500_000,
    debt: 35_000_000,
  });
  const equalOpp = makeStubClub({
    id: 'eq-1',
    name: 'Equilibrado FC',
    shortName: 'EQU',
    tier: 'grande',
    reputation: 81,
  });

  // Vitória isolada fora de casa, mas em 12º (meta Top 4) após 6 rodadas e caixa em -R$ 2,5M
  const isolatedWin = evaluateRealisticBoardMatchConfidence({
    club: clubInDebt,
    opponent: equalOpp,
    isHome: false,
    goalsFor: 2,
    goalsAgainst: 1,
    isDerby: false,
    currentRank: 12,
    targetRankMax: 4,
    matchesPlayed: 6,
    previousConfidence: 60,
    ultimatumRemaining: null,
  });

  assert.ok(
    isolatedWin.delta <= 0,
    `Fora da meta (12º/Top 4) e déficit severo de caixa devem impedir salto fácil mesmo com vitória (delta=${isolatedWin.delta})`
  );

  // Revisão mensal também aplica pressão real (-2 a -4) quando fora da meta ou com caixa negativo
  const baseState = makeState('clb-rubro', 'br-serie-a-2026', 20260702);
  const healthyMonthly = evaluateMonthlyBoardPressure({
    ...baseState,
    boardConfidence: 74,
    clubs: baseState.clubs.map((c) =>
      c.id === baseState.userClubId ? { ...c, budget: 12_000_000, debt: 0 } : c
    ),
  });
  assert.equal(healthyMonthly.delta, 0, 'Clube saudável no início do campeonato não sofre penalidade mensal');

  const deficitMonthly = evaluateMonthlyBoardPressure({
    ...baseState,
    boardConfidence: 74,
    clubs: baseState.clubs.map((c) =>
      c.id === baseState.userClubId ? { ...c, budget: -3_000_000, debt: 25_000_000 } : c
    ),
  });
  assert.ok(
    deficitMonthly.delta <= -2 && deficitMonthly.delta >= -4,
    `Déficit severo mensal deve aplicar -2..-4 na diretoria (veio ${deficitMonthly.delta})`
  );
});

test('Coletivas de imprensa e cenas limitam ganhos fáceis (+1/+2) e punem arrogância/respostas ruins após derrota (-3 a -6)', () => {
  // Bônus inflado (+5) de microfone em fase normal é limitado a no máximo +2
  const cappedGood = calibrateNarrativeConfidenceImpact({
    rawBoardDelta: 4,
    rawSupporterDelta: 5,
    previousBoardConfidence: 68,
    previousSupporterConfidence: 68,
    optionId: 'opt-good',
    label: 'Trabalhamos forte durante a semana e respeitamos o adversário.',
    headline: 'Técnico elogia postura do elenco.',
    kind: 'press',
    context: {
      lastMatchOutcome: 'win',
      lossStreak: 0,
      winlessStreak: 0,
      isOffTarget: false,
      isUnderPressure: false,
    },
  });
  assert.ok(cappedGood.supporterDelta <= 2 && cappedGood.supporterDelta >= 1);
  assert.ok(cappedGood.boardDelta <= 2 && cappedGood.boardDelta >= 1);

  // Acima de 80%, discurso positivo sofre retorno decrescente (no máximo +1)
  const highConfSpeech = calibrateNarrativeConfidenceImpact({
    rawBoardDelta: 4,
    rawSupporterDelta: 5,
    previousBoardConfidence: 82,
    previousSupporterConfidence: 82,
    optionId: 'opt-good-high',
    label: 'Seguimos focados jogo a jogo.',
    headline: 'Treinador pede pés no chão.',
    kind: 'press',
    context: {
      lastMatchOutcome: 'win',
      lossStreak: 0,
      winlessStreak: 0,
      isOffTarget: false,
      isUnderPressure: false,
    },
  });
  assert.ok(highConfSpeech.supporterDelta <= 1);
  assert.ok(highConfSpeech.boardDelta <= 1);

  // Discurso arrogante / promessa vazia após derrota cobra forte (-3 a -6)
  const arrogantAfterLoss = calibrateNarrativeConfidenceImpact({
    rawBoardDelta: 1,
    rawSupporterDelta: 4,
    previousBoardConfidence: 62,
    previousSupporterConfidence: 62,
    optionId: 'opt-arrogant',
    label: 'Somos imbatíveis, prometo título fácil e a culpa foi da arbitragem.',
    headline: 'Técnico provoca e promete título após derrota.',
    kind: 'press',
    context: {
      lastMatchOutcome: 'loss',
      lossStreak: 2,
      winlessStreak: 3,
      isOffTarget: true,
      isUnderPressure: false,
    },
  });
  assert.equal(arrogantAfterLoss.backfired, true);
  assert.ok(
    arrogantAfterLoss.supporterDelta <= -3 && arrogantAfterLoss.supporterDelta >= -6,
    `Arrogância pós-derrota deve punir torcida em -3..-6 (veio ${arrogantAfterLoss.supporterDelta})`
  );
  assert.ok(
    arrogantAfterLoss.boardDelta <= -3 && arrogantAfterLoss.boardDelta >= -6,
    `Arrogância pós-derrota deve punir diretoria em -3..-6 (veio ${arrogantAfterLoss.boardDelta})`
  );

  // Integração real em answerPressConference, resolveCareerScene e promoteYouthPlayer
  let state = makeState('clb-rubro', 'br-serie-a-2026', 20260703);
  const startSup = state.supporterConfidence;
  const startBoard = state.boardConfidence;

  if (state.pendingPress) {
    state = answerPressConference(state, state.pendingPress.options[0].id);
    assert.ok(state.supporterConfidence - startSup <= 2, 'Coletiva inicial não pode inflar torcida em +5');
    assert.ok(state.boardConfidence - startBoard <= 2, 'Coletiva inicial não pode inflar diretoria em +4/+5');
  }

  const beforeSceneSup = state.supporterConfidence;
  const beforeSceneBoard = state.boardConfidence;
  if (state.pendingScene) {
    state = resolveCareerScene(state, state.pendingScene.choices[0].id);
    assert.ok(state.supporterConfidence - beforeSceneSup <= 2, 'Cena inicial não pode inflar torcida em +5');
    assert.ok(state.boardConfidence - beforeSceneBoard <= 2, 'Cena inicial não pode inflar diretoria em +4/+5');
  }

  // Promover jovem da base em confiança alta (>= 78%) não gera farm infinito
  const highState: GameState = { ...state, supporterConfidence: 82 };
  const youthId = getUserClub(highState).youthAcademy[0].id;
  const promoted = promoteYouthPlayer(highState, youthId);
  assert.equal(promoted.error, undefined);
  assert.equal(promoted.state.supporterConfidence, 82, 'Promover base acima de 78% não pode farmar confiança');
});

test('Causalidade de transferências aplica retorno decrescente no topo e mantém fatores reais de revolta/aprovação', () => {
  const state = makeState('clb-rubro', 'br-serie-a-2026', 20260704);
  const club = getUserClub(state);
  const rival = state.clubs.find((c) => c.id !== club.id)!;
  const star = {
    ...[...club.players].sort((a, b) => b.overall - a.overall)[0],
    importance: 'Pilar' as const,
    overall: 85,
    marketValue: 30_000_000,
    appearances: 90,
  };

  // Contratação de impacto com torcida já em 88% sofre retorno decrescente
  const signingAtTop = evaluateFanReactionToTransfer({
    direction: 'signing',
    player: star,
    club: { ...club, budget: 50_000_000, debt: 0 },
    transferFeeBrl: 0,
    counterpartyClub: rival,
    isRivalTransfer: true,
    recentForm: ['V', 'V', 'V', 'V', 'V'],
    previousSupporterConfidence: 88,
  });
  assert.ok(signingAtTop.supporterConfidenceDelta <= 4, `Contratação em 88% deve ser amortecida (veio +${signingAtTop.supporterConfidenceDelta})`);
  assert.ok(signingAtTop.supporterConfidenceDelta >= FAN_TRANSFER_DELTA_MIN && signingAtTop.supporterConfidenceDelta <= FAN_TRANSFER_DELTA_MAX);

  // Venda de ídolo para rival continua gerando revolta integral
  const saleRevolt = evaluateFanReactionToTransfer({
    direction: 'sale',
    player: star,
    club: { ...club, rivalries: [rival.id], budget: 40_000_000, debt: 0 },
    transferFeeBrl: 18_000_000,
    counterpartyClub: rival,
    isIdolOrLegend: true,
    hasAdequateReplacement: false,
    financialPressure: 'normal',
    recentForm: ['D', 'D', 'D', 'E', 'D'],
    previousSupporterConfidence: 84,
  });
  assert.equal(saleRevolt.sentiment, 'revolta');
  assert.ok(saleRevolt.supporterConfidenceDelta <= -8);

  // Snapshot e parecer da diretoria seguem consistentes
  const mood = computeFanMoodSnapshot({ ...state, supporterConfidence: 30, boardConfidence: 32 });
  assert.equal(mood.boardPressureLevel, 'critica');
  const advice = buildPersonalizedBoardAdvice({ ...state, boardConfidence: 36 });
  assert.equal(advice.overallTone, 'cobranca');
  assert.ok(advice.items.length >= 4);
});
