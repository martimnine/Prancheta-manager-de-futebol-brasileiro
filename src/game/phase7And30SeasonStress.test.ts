import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { createSeededRng } from '../sim';
import {
  buildCareerArchive,
  exportCareerArchiveToText,
  type CareerArchiveCategory,
} from './careerArchive';
import {
  applyClubEdit,
  applyPlayerEdit,
  renamePlayerPreservingCore,
} from './clubEditorEngine';
import { createCareerEventLogEntry, appendCareerEventLog } from './careerEventLog';
import { getLeagueTierFromId } from './competitionsEngine';
import { computeStandings } from './matchEngine';
import { resolvePlayer3DAppearance } from './playerAppearance';
import {
  advanceToMatchdaySmart,
  answerPressConference,
  resolveCareerScene,
  simulateCurrentRound,
  startNextSeason,
} from './simulationLoop';
import type { GameState } from './types';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';

function createDeterministicState(seed = 7070, includeLowerDivisions = false): GameState {
  return createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Arquiteto Prancheta', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
    includeLowerDivisions,
  });
}

test('Fase 7.2: Editor de Nomes preserva bit-a-bit atributos, OVR, potencial, ID, posição, histórico e aparência 3D', () => {
  const base = createDeterministicState(7201);
  const club = base.clubs.find((c) => c.id === base.userClubId)!;
  const target = club.players[2];
  assert.ok(target, 'deve existir atleta no elenco');

  // Adiciona histórico prévio para garantir que renomear não apaga nem corrompe histórico
  const stateWithHistory: GameState = {
    ...base,
    playerHistory: {
      [target.id]: {
        playerId: target.id,
        playerName: target.name,
        previousClubs: ['Clube Origem'],
        titles: ['Copa Nacional 2025'],
        injuries: [{ season: 2025, day: 44, type: 'Estiramento muscular', days: 12 }],
        transfers: [
          {
            season: 2025,
            day: 10,
            fromClub: 'Clube Origem',
            toClub: club.name,
            fee: 4_500_000,
            kind: 'transfer',
          },
        ],
        overallProgression: [{ season: 2025, overall: target.overall }],
        seasons: [],
      },
    },
    clubHistory: {
      [club.id]: {
        clubId: club.id,
        clubName: club.name,
        titles: 2,
        runnerUps: 1,
        promotions: 0,
        relegations: 0,
        finalsPlayed: 3,
        bestWin: { label: `${club.shortName} 5x0 RIV`, margin: 5, season: 2025 },
        worstLoss: null,
        pointsRecord: { points: 78, season: 2025, competitionName: 'Série A' },
        bestWinStreak: 7,
        seasons: [],
      },
    },
  };

  const beforeAttributes = structuredClone(target.attributes);
  const beforeAppearance = resolvePlayer3DAppearance(target);
  const beforeCaptainAppearance = resolvePlayer3DAppearance({ ...target, isCaptain: true });
  const beforePlayerHistory = structuredClone(stateWithHistory.playerHistory);
  const beforeClubHistory = structuredClone(stateWithHistory.clubHistory);

  // 1) renamePlayerPreservingCore
  const res1 = renamePlayerPreservingCore(
    stateWithHistory,
    club.id,
    target.id,
    'Gabriel Nascimento Duarte'
  );
  assert.equal(res1.error, undefined);
  const renamed1 = res1.state.clubs
    .find((c) => c.id === club.id)!
    .players.find((p) => p.id === target.id)!;

  assert.equal(renamed1.name, 'Gabriel Nascimento Duarte');
  assert.equal(renamed1.shortName, 'G. Duarte');
  assert.equal(renamed1.id, target.id);
  assert.equal(renamed1.position, target.position);
  assert.deepEqual(renamed1.secondaryPositions, target.secondaryPositions);
  assert.equal(renamed1.age, target.age);
  assert.equal(renamed1.overall, target.overall);
  assert.equal(renamed1.potential, target.potential);
  assert.equal(renamed1.marketValue, target.marketValue);
  assert.equal(renamed1.weeklyWage, target.weeklyWage);
  assert.equal(renamed1.contractYears, target.contractYears);
  assert.deepEqual(renamed1.attributes, beforeAttributes);
  assert.deepEqual(resolvePlayer3DAppearance(renamed1), beforeAppearance);
  assert.deepEqual(
    resolvePlayer3DAppearance({ ...renamed1, isCaptain: true }),
    beforeCaptainAppearance
  );
  assert.deepEqual(res1.state.playerHistory, beforePlayerHistory);
  assert.deepEqual(res1.state.clubHistory, beforeClubHistory);

  // 2) applyPlayerEdit enviando apenas { name } e depois enviando todos os campos inalterados + novo nome
  const res2 = applyPlayerEdit(res1.state, club.id, target.id, {
    name: 'Caio Henrique Teles',
  });
  assert.equal(res2.error, undefined);
  const renamed2 = res2.state.clubs
    .find((c) => c.id === club.id)!
    .players.find((p) => p.id === target.id)!;

  assert.equal(renamed2.name, 'Caio Henrique Teles');
  assert.deepEqual(renamed2.attributes, beforeAttributes);
  assert.equal(renamed2.overall, target.overall);
  assert.equal(renamed2.potential, target.potential);
  assert.equal(renamed2.marketValue, target.marketValue);
  assert.deepEqual(resolvePlayer3DAppearance(renamed2), beforeAppearance);

  const res3 = applyPlayerEdit(res2.state, club.id, target.id, {
    name: 'Rafael Monteiro Júnior',
    position: target.position,
    age: target.age,
    overall: target.overall,
    potential: target.potential,
  });
  assert.equal(res3.error, undefined);
  const renamed3 = res3.state.clubs
    .find((c) => c.id === club.id)!
    .players.find((p) => p.id === target.id)!;

  assert.equal(renamed3.name, 'Rafael Monteiro Júnior');
  assert.deepEqual(renamed3.attributes, beforeAttributes);
  assert.equal(renamed3.overall, target.overall);
  assert.equal(renamed3.potential, target.potential);
  assert.equal(renamed3.marketValue, target.marketValue);
  assert.deepEqual(resolvePlayer3DAppearance(renamed3), beforeAppearance);

  // 3) Renomear jovem da base via renamePlayerPreservingCore
  const youth = club.youthAcademy[0];
  assert.ok(youth, 'deve existir jovem na base');
  const youthBeforeAppearance = resolvePlayer3DAppearance(youth);
  const youthBeforeAttrs = structuredClone(youth.attributes);
  const youthRes = renamePlayerPreservingCore(res3.state, club.id, youth.id, 'Lucas Prado Sub20');
  assert.equal(youthRes.error, undefined);
  const youthAfter = youthRes.state.clubs
    .find((c) => c.id === club.id)!
    .youthAcademy.find((p) => p.id === youth.id)!;
  assert.equal(youthAfter.name, 'Lucas Prado Sub20');
  assert.deepEqual(youthAfter.attributes, youthBeforeAttrs);
  assert.equal(youthAfter.overall, youth.overall);
  assert.equal(youthAfter.potential, youth.potential);
  assert.deepEqual(resolvePlayer3DAppearance(youthAfter), youthBeforeAppearance);

  // 4) applyClubEdit apenas renomeando clube e estádio não altera orçamento, reputação, elenco nem histórico
  const clubBeforeEdit = youthRes.state.clubs.find((c) => c.id === club.id)!;
  const clubEditRes = applyClubEdit(youthRes.state, club.id, {
    name: 'Esporte Clube Prancheta',
    stadium: 'Arena dos Estrategistas',
  });
  assert.equal(clubEditRes.error, undefined);
  const clubAfterEdit = clubEditRes.state.clubs.find((c) => c.id === club.id)!;
  assert.equal(clubAfterEdit.name, 'Esporte Clube Prancheta');
  assert.equal(clubAfterEdit.stadium, 'Arena dos Estrategistas');
  assert.equal(clubAfterEdit.shortName, clubBeforeEdit.shortName);
  assert.equal(clubAfterEdit.id, clubBeforeEdit.id);
  assert.equal(clubAfterEdit.budget, clubBeforeEdit.budget);
  assert.equal(clubAfterEdit.reputation, clubBeforeEdit.reputation);
  assert.equal(clubAfterEdit.stadiumCapacity, clubBeforeEdit.stadiumCapacity);
  assert.deepEqual(clubAfterEdit.colors, clubBeforeEdit.colors);
  assert.deepEqual(clubAfterEdit.startingIds, clubBeforeEdit.startingIds);
  assert.deepEqual(clubAfterEdit.players, clubBeforeEdit.players);
  assert.deepEqual(clubEditRes.state.clubHistory, beforeClubHistory);
});

test('Fase 7.1: buildCareerArchive e exportCareerArchiveToText consomem fatos reais sem inventar dados e suportam saves antigos', () => {
  const base = createDeterministicState(7101);
  const userClub = base.clubs.find((c) => c.id === base.userClubId)!;

  // 1) Save antigo / vazio (sem campos opcionais e sem notícias/finanças)
  const legacyEmpty = {
    ...base,
    finances: [],
    news: [],
    trophies: undefined,
    seasonAwards: null,
    awardsHistory: undefined,
    worldMemory: undefined,
    careerEventLog: undefined,
    playerHistory: undefined,
    historicalRecords: undefined,
    clubHistory: undefined,
    coachHistory: undefined,
  } as GameState;

  const emptyArchive = buildCareerArchive(legacyEmpty);
  assert.equal(emptyArchive.totalEntries, 0);
  assert.deepEqual(emptyArchive.seasons, []);
  assert.ok(emptyArchive.emptyExplanation && emptyArchive.emptyExplanation.length > 20);

  const emptyText = exportCareerArchiveToText(legacyEmpty);
  assert.ok(emptyText.includes('PRANCHETA — ARQUIVO DA CARREIRA'));
  assert.ok(emptyText.includes('Total de registros reais: 0'));
  assert.ok(emptyText.includes(emptyArchive.emptyExplanation!));

  // 2) Estado rico com múltiplas temporadas e todas as fontes reais
  const evtTransfer = createCareerEventLogEntry({
    day: 15,
    season: 2027,
    type: 'transfer_completed',
    entityId: userClub.id,
    origin: 'user',
    consequence: 'Contratação definitiva de João Pedro para o ataque.',
    sourceCommand: 'buy_player',
  });
  const evtPress = createCareerEventLogEntry({
    day: 42,
    season: 2027,
    type: 'press_answered',
    entityId: userClub.id,
    origin: 'user',
    consequence: 'Técnico bancou a titularidade dos jovens na coletiva.',
    sourceCommand: 'answer_press',
  });
  const eventLog = appendCareerEventLog(undefined, [evtTransfer, evtPress]);

  const richState: GameState = {
    ...legacyEmpty,
    seasonYear: 2027,
    currentDay: 180,
    coachHistory: {
      coachName: base.coach.name,
      reputation: 79,
      clubsManaged: [userClub.name],
      titles: 1,
      promotions: 0,
      dismissals: 0,
      formationsUsed: { '4-2-3-1': 38 },
      decisionsLog: [
        { day: 88, season: 2026, summary: 'Recusou proposta de R$ 35 milhões pelo artilheiro.' },
      ],
      seasons: [
        {
          season: 2026,
          clubId: userClub.id,
          clubName: userClub.name,
          competitionName: 'Liga Nacional Série A 2026',
          position: 1,
          points: 77,
          won: 23,
          drawn: 8,
          lost: 7,
          promoted: false,
          relegated: false,
          titles: ['Campeão Série A'],
          formationUsed: '4-2-3-1',
        },
      ],
    },
    trophies: [
      {
        id: 'trp-2026-a',
        title: 'Campeão Série A 2026',
        competition: 'Liga Nacional Série A 2026',
        year: 2026,
        clubName: userClub.name,
        tier: 1,
      },
    ],
    seasonAwards: {
      topScorerName: 'Marcos Vinícius',
      topScorerGoals: 21,
      topAssistName: 'Diego Lins',
      topAssistCount: 13,
      revelationName: 'Cauã Teixeira',
      revelationClub: userClub.name,
      prizeMoney: 18_000_000,
      userFinalRank: 1,
      statusBanner: 'Campanha impecável na elite nacional',
      championClubName: userClub.name,
    },
    worldMemory: [
      {
        id: 'mem-rec-1',
        day: 112,
        season: 2026,
        kind: 'record',
        clubId: userClub.id,
        summary: `Goleada histórica do ${userClub.shortName}: ${userClub.shortName} 6x0 AVP.`,
      },
    ],
    careerEventLog: eventLog,
    playerHistory: {
      'p-10': {
        playerId: 'p-10',
        playerName: 'Marcos Vinícius',
        previousClubs: ['Clube Sul'],
        titles: ['Série A 2026'],
        injuries: [{ season: 2027, day: 63, type: 'Lesão muscular na coxa', days: 18 }],
        transfers: [
          {
            season: 2026,
            day: 12,
            fromClub: 'Clube Sul',
            toClub: userClub.name,
            fee: 11_500_000,
            kind: 'transfer',
          },
        ],
        overallProgression: [{ season: 2026, overall: 82 }],
        seasons: [],
      },
    },
    historicalRecords: [
      {
        id: 'hist-2026-a',
        season: 2026,
        competitionName: 'Liga Nacional Série A 2026',
        winnerClubId: userClub.id,
        winnerClubName: userClub.name,
        runnerUpClubName: 'Alviverde Paulista',
        topScorerName: 'Marcos Vinícius',
        topScorerGoals: 21,
      },
    ],
    finances: [
      {
        id: 'fin-spon-2027',
        day: 30,
        label: 'Renovação de patrocínio máster',
        amount: 3_500_000,
        category: 'patrocinio',
      },
    ],
    news: [
      {
        id: 'news-dir-2027',
        day: 90,
        category: 'diretoria',
        title: 'Diretoria aprova ampliação do CT',
        body: 'Conselho liberou investimento após superávit da temporada anterior.',
        read: false,
      },
      {
        id: 'news-inj-2027',
        day: 120,
        category: 'lesoes',
        title: 'Departamento médico confirma entorse de lateral',
        body: 'Atleta ficará 14 dias em recuperação fisioterápica.',
        read: false,
      },
    ],
  };

  const full = buildCareerArchive(richState);
  assert.equal(full.emptyExplanation, null);
  assert.equal(full.seasons.length, 2);
  assert.equal(full.seasons[0].season, 2027, 'temporada mais recente deve vir primeiro');
  assert.equal(full.seasons[1].season, 2026);

  // Verifica cobertura de todas as categorias pedidas
  const categoriesToVerify: Array<Exclude<CareerArchiveCategory, 'todos'>> = [
    'titulos',
    'premios',
    'transferencias',
    'lesoes',
    'recordes',
    'decisoes',
    'diretoria',
    'temporadas',
  ];
  for (const cat of categoriesToVerify) {
    const byCat = buildCareerArchive(richState, { category: cat });
    assert.ok(byCat.totalEntries >= 1, `categoria ${cat} deve retornar registros reais`);
    for (const group of byCat.seasons) {
      for (const entry of group.entries) {
        assert.equal(entry.category, cat);
      }
    }
  }

  // Filtro de temporada + busca sem acento
  const searchPatrocinio = buildCareerArchive(richState, {
    season: 2027,
    query: 'patrocinio master',
  });
  assert.equal(searchPatrocinio.totalEntries, 1);
  assert.equal(searchPatrocinio.seasons[0].entries[0].source, 'finances');

  // Filtro sem resultado explica estado vazio citando fatos existentes
  const noMatch = buildCareerArchive(richState, { query: 'termo_inexistente_xyz_999' });
  assert.equal(noMatch.totalEntries, 0);
  assert.ok(noMatch.emptyExplanation?.includes('termo_inexistente_xyz_999'));

  // Zero dado inventado: estado apenas com 1 troféu não produz prêmios, lesões ou transferências
  const trophyOnlyState: GameState = {
    ...legacyEmpty,
    trophies: richState.trophies,
  };
  const trophyOnly = buildCareerArchive(trophyOnlyState);
  assert.equal(trophyOnly.totalEntries, 1);
  assert.equal(buildCareerArchive(trophyOnlyState, { category: 'lesoes' }).totalEntries, 0);
  assert.equal(buildCareerArchive(trophyOnlyState, { category: 'transferencias' }).totalEntries, 0);
  assert.equal(buildCareerArchive(trophyOnlyState, { category: 'premios' }).totalEntries, 0);

  // Exportação em texto puro UTF-8 em português do Brasil
  const exported = exportCareerArchiveToText(richState);
  assert.ok(exported.includes('PRANCHETA — ARQUIVO DA CARREIRA'));
  assert.ok(exported.includes('--- TEMPORADA 2027'));
  assert.ok(exported.includes('--- TEMPORADA 2026'));
  assert.ok(exported.includes('Campeão Série A 2026'));
  assert.ok(exported.includes('Marcos Vinícius'));
  assert.ok(exported.includes('Renovação de patrocínio máster'));
});

test('Fase 11.2: Simulação Longa de 30 Temporadas / 56 Clubes (Série A+B+C+D) mantém invariantes e saúde do universo', () => {
  const startedAt = performance.now();
  let state = createDeterministicState(112030, true);

  // Garante a pirâmide completa de 56 clubes (20 A + 12 B + 12 C + 12 D)
  assert.equal(state.clubs.length, 56, 'universo deve conter exatamente 56 clubes (A+B+C+D)');

  const countByTier = (st: GameState): Record<1 | 2 | 3 | 4, number> => {
    const counts: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const club of st.clubs) {
      const tier = getLeagueTierFromId(club.leagueId);
      counts[tier] += 1;
    }
    return counts;
  };

  const initialCounts = countByTier(state);
  assert.deepEqual(initialCounts, { 1: 20, 2: 12, 3: 12, 4: 12 });

  const initialPlayers = state.clubs.flatMap((c) => c.players);
  const initialAvgOvr =
    initialPlayers.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, initialPlayers.length);

  const SEASONS = 30;
  let totalPromotionsAB = 0;
  let totalPromotionsBC = 0;
  let totalPromotionsCD = 0;
  let totalRelegationsAB = 0;
  let totalRelegationsBC = 0;
  let totalRelegationsCD = 0;
  let minSquadSeen = Number.POSITIVE_INFINITY;
  let maxSquadSeen = 0;
  let minBudgetSeen = Number.POSITIVE_INFINITY;
  let maxBudgetSeen = Number.NEGATIVE_INFINITY;
  let maxDebtSeen = 0;
  let minAvgOvrSeen = Number.POSITIVE_INFINITY;
  let maxAvgOvrSeen = 0;
  let maxPlayerOvrSeen = 0;
  let maxPlayerAgeSeen = 0;
  let minPlayerAgeSeen = Number.POSITIVE_INFINITY;
  let totalWorldValidationErrors = 0;
  let totalNationalDuplicateViolations = 0;

  const initialPlayerIds = new Set(initialPlayers.map((p) => p.id));

  for (let s = 1; s <= SEASONS; s++) {
    let guard = 0;
    while (!state.seasonFinished && guard < 120) {
      guard += 1;
      if (state.pendingPress && state.pendingPress.options.length > 0) {
        state = answerPressConference(state, state.pendingPress.options[0].id);
      }
      if (state.pendingScene && state.pendingScene.choices.length > 0) {
        state = resolveCareerScene(state, state.pendingScene.choices[0].id);
      }
      state = advanceToMatchdaySmart(state).state;
      if (state.seasonFinished) break;
      if (state.pendingPress && state.pendingPress.options.length > 0) {
        state = answerPressConference(state, state.pendingPress.options[0].id);
      }
      if (state.pendingScene && state.pendingScene.choices.length > 0) {
        state = resolveCareerScene(state, state.pendingScene.choices[0].id);
      }
      const rng = createSeededRng(s * 13337 + guard * 73);
      state = simulateCurrentRound(state, () => rng.next());
    }

    assert.equal(state.seasonFinished, true, `Temporada ${s} (${state.seasonYear}) deve encerrar`);

    // 1. Validação global do mundo
    const report = validateGameWorld(state);
    totalWorldValidationErrors += report.counts.critical + report.counts.high;
    assert.equal(
      report.valid,
      true,
      `Temporada ${s} (${state.seasonYear}) falhou validateGameWorld: ${JSON.stringify(report.errors.slice(0, 5))}`
    );

    // 2. Validade das 4 tabelas (Série A=20, B=12, C=12, D=12)
    const leagueComps = (state.competitions ?? [])
      .filter((c) => c.type === 'league')
      .sort((a, b) => (a.tier ?? getLeagueTierFromId(a.id)) - (b.tier ?? getLeagueTierFromId(b.id)));
    assert.equal(leagueComps.length, 4, `Temporada ${s}: devem existir 4 divisões`);

    const expectedSizes: Record<number, number> = { 1: 20, 2: 12, 3: 12, 4: 12 };
    const seenLeagueClubs = new Set<string>();
    for (const lg of leagueComps) {
      const tier = lg.tier ?? getLeagueTierFromId(lg.id);
      const table = computeStandings(state.clubs, state.fixtures, lg.id, state.competitions);
      assert.equal(
        table.length,
        expectedSizes[tier],
        `Temporada ${s} Série tier ${tier} deve ter ${expectedSizes[tier]} clubes`
      );
      for (const row of table) {
        assert.ok(!seenLeagueClubs.has(row.clubId), `Clube ${row.clubId} duplicado entre ligas`);
        seenLeagueClubs.add(row.clubId);
        assert.equal(row.points, row.won * 3 + row.drawn);
        assert.equal(row.goalDiff, row.goalsFor - row.goalsAgainst);
        assert.equal(row.played, row.won + row.drawn + row.lost);
        assert.ok(row.played >= (expectedSizes[tier] - 1) * 2 - 2, `Jogos insuficientes na tier ${tier}: ${row.played}`);
      }
    }
    assert.equal(seenLeagueClubs.size, 56, `Temporada ${s}: soma das 4 divisões deve ser 56 clubes`);

    // 3. Saúde financeira, elencos, overall e contratos/idades
    let sumOvr = 0;
    let totalPlayers = 0;
    for (const club of state.clubs) {
      assert.ok(Number.isFinite(club.budget), `Budget inválido em ${club.id}`);
      const debt = club.debt ?? 0;
      assert.ok(Number.isFinite(debt) && debt >= 0, `Dívida inválida em ${club.id}`);
      assert.ok(
        club.budget >= -250_000_000,
        `Falência catastrófica detectada em ${club.name} (T${s}): budget=${club.budget}`
      );
      minBudgetSeen = Math.min(minBudgetSeen, club.budget);
      maxBudgetSeen = Math.max(maxBudgetSeen, club.budget);
      maxDebtSeen = Math.max(maxDebtSeen, debt);

      const squadSize = club.players.length;
      minSquadSeen = Math.min(minSquadSeen, squadSize);
      maxSquadSeen = Math.max(maxSquadSeen, squadSize);
      assert.ok(
        squadSize >= 15 && squadSize <= 40,
        `Elenco fora da faixa saudável em ${club.name} (T${s}): ${squadSize}`
      );

      for (const p of club.players) {
        sumOvr += p.overall;
        totalPlayers += 1;
        maxPlayerOvrSeen = Math.max(maxPlayerOvrSeen, p.overall);
        minPlayerAgeSeen = Math.min(minPlayerAgeSeen, p.age);
        maxPlayerAgeSeen = Math.max(maxPlayerAgeSeen, p.age);
        assert.ok(p.age >= 15 && p.age <= 46, `Idade fora do esperado em ${p.name}: ${p.age}`);
        assert.ok(
          Number.isFinite(p.contractYears) && p.contractYears >= 0 && p.contractYears <= 8,
          `Contrato fora do esperado em ${p.name}: ${p.contractYears}`
        );
      }
    }

    const avgOvr = sumOvr / Math.max(1, totalPlayers);
    minAvgOvrSeen = Math.min(minAvgOvrSeen, avgOvr);
    maxAvgOvrSeen = Math.max(maxAvgOvrSeen, avgOvr);
    assert.ok(
      Math.abs(avgOvr - initialAvgOvr) <= 12,
      `Inflação/deflação excessiva de overall na T${s}: inicial=${initialAvgOvr.toFixed(2)}, atual=${avgOvr.toFixed(2)}`
    );
    assert.ok(maxPlayerOvrSeen <= 99, `Overall acima de 99 detectado: ${maxPlayerOvrSeen}`);

    // 4. Zero repetição de atleta entre seleções
    const seenNtPlayers = new Map<string, string>();
    for (const nt of state.nationalTeams ?? []) {
      const uniqueInTeam = new Set(nt.calledUpPlayerIds);
      assert.equal(
        uniqueInTeam.size,
        nt.calledUpPlayerIds.length,
        `Seleção ${nt.name} com jogador repetido internamente na T${s}`
      );
      for (const pid of nt.calledUpPlayerIds) {
        const previousNt = seenNtPlayers.get(pid);
        if (previousNt) {
          totalNationalDuplicateViolations += 1;
          assert.fail(`Atleta ${pid} duplicado entre seleções ${previousNt} e ${nt.name} na T${s}`);
        }
        seenNtPlayers.set(pid, nt.name);
      }
    }

    // 5. Virada de temporada e auditoria real de promoções/rebaixamentos A<->B<->C<->D
    if (s < SEASONS) {
      const tierBefore = new Map<string, 1 | 2 | 3 | 4>(
        state.clubs.map((c) => [c.id, getLeagueTierFromId(c.leagueId)])
      );
      state = startNextSeason(state);

      const postReport = validateGameWorld(state);
      totalWorldValidationErrors += postReport.counts.critical + postReport.counts.high;
      assert.equal(
        postReport.valid,
        true,
        `Pós-virada T${s + 1} (${state.seasonYear}) falhou validateGameWorld: ${JSON.stringify(postReport.errors.slice(0, 5))}`
      );

      assert.deepEqual(
        countByTier(state),
        { 1: 20, 2: 12, 3: 12, 4: 12 },
        `Contagem por divisão corrompida após virada para T${s + 1}`
      );

      let promAB = 0;
      let relAB = 0;
      let promBC = 0;
      let relBC = 0;
      let promCD = 0;
      let relCD = 0;
      for (const club of state.clubs) {
        const prev = tierBefore.get(club.id)!;
        const curr = getLeagueTierFromId(club.leagueId);
        if (prev === 2 && curr === 1) promAB += 1;
        if (prev === 1 && curr === 2) relAB += 1;
        if (prev === 3 && curr === 2) promBC += 1;
        if (prev === 2 && curr === 3) relBC += 1;
        if (prev === 4 && curr === 3) promCD += 1;
        if (prev === 3 && curr === 4) relCD += 1;
      }

      assert.ok(promAB > 0 && promAB === relAB, `T${s}->T${s + 1}: acesso/descenso A<->B inconsistente (${promAB}/${relAB})`);
      assert.ok(promBC > 0 && promBC === relBC, `T${s}->T${s + 1}: acesso/descenso B<->C inconsistente (${promBC}/${relBC})`);
      assert.ok(promCD > 0 && promCD === relCD, `T${s}->T${s + 1}: acesso/descenso C<->D inconsistente (${promCD}/${relCD})`);

      totalPromotionsAB += promAB;
      totalRelegationsAB += relAB;
      totalPromotionsBC += promBC;
      totalRelegationsBC += relBC;
      totalPromotionsCD += promCD;
      totalRelegationsCD += relCD;
    }
  }

  // Verifica renovação geracional real após 30 temporadas (nenhum atleta inicial deve sobreviver eternamente sem aposentar)
  const finalPlayers = state.clubs.flatMap((c) => c.players);
  const survivingInitialPlayers = finalPlayers.filter((p) => initialPlayerIds.has(p.id)).length;
  assert.equal(
    survivingInitialPlayers,
    0,
    `Após 30 temporadas, todos os atletas seniores iniciais deveriam ter se aposentado (restaram ${survivingInitialPlayers})`
  );

  // Verifica que o Arquivo da Carreira construiu histórico real das 30 temporadas sem falhas
  const archive = buildCareerArchive(state);
  assert.ok(archive.totalEntries > 30, 'Arquivo da Carreira deve acumular fatos reais das 30 temporadas');
  assert.equal(archive.emptyExplanation, null);

  const elapsedSec = ((performance.now() - startedAt) / 1000).toFixed(2);
  console.log(
    [
      `[Stress 30T / 56 Clubes] Concluído em ${elapsedSec}s (2026..${state.seasonYear})`,
      `  Clubes: ${state.clubs.length} (A=20, B=12, C=12, D=12) | Erros validateGameWorld(crit+high): ${totalWorldValidationErrors}`,
      `  Promoções/Rebaixamentos: A<->B=${totalPromotionsAB}/${totalRelegationsAB}, B<->C=${totalPromotionsBC}/${totalRelegationsBC}, C<->D=${totalPromotionsCD}/${totalRelegationsCD}`,
      `  Elencos (min..max): ${minSquadSeen}..${maxSquadSeen} | Idades (min..max): ${minPlayerAgeSeen}..${maxPlayerAgeSeen} | Renovação geracional: ${survivingInitialPlayers} iniciais restantes`,
      `  OVR médio inicial=${initialAvgOvr.toFixed(2)} | faixa 30T=${minAvgOvrSeen.toFixed(2)}..${maxAvgOvrSeen.toFixed(2)} | OVR máx=${maxPlayerOvrSeen}`,
      `  Finanças: minBudget=R$ ${Math.round(minBudgetSeen).toLocaleString('pt-BR')} | maxBudget=R$ ${Math.round(maxBudgetSeen).toLocaleString('pt-BR')} | maxDebt=R$ ${Math.round(maxDebtSeen).toLocaleString('pt-BR')}`,
      `  Seleções: duplicidades=${totalNationalDuplicateViolations} | Arquivo da Carreira=${archive.totalEntries} registros reais em ${archive.seasons.length} temporadas`,
    ].join('\n')
  );
});
