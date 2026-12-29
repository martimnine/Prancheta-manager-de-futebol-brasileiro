import test from 'node:test';
import assert from 'node:assert/strict';
import { computePendingDecisions } from './careerGuidance';
import { getLeagueTierFromId } from './competitionsEngine';
import { acceptMidSeasonManagerJob } from './managerMarketEngine';
import { migrateGameState } from './migration';
import { projectScoutingRows } from './tableProjections';
import type { GameState, ManagerJobOpening, YouthScoutReport } from './types';
import { academyPotentialLabel, observeAcademyPotentialRange } from './youthScoutingNetwork';
import {
  advanceDay,
  advanceStadiumWorkDay,
  getUserClub,
  promoteYouthPlayer,
  requestBoardFavor,
  scoutNewYouthProspect,
  selectSaleBuyerClub,
  sellPlayerFromClub,
  startNextSeason,
  upgradeClubFacility,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';

function makeCareer(seed = 20261229) {
  return createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Técnico Detalhes', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

function academyOf(state: GameState) {
  return state.clubs.flatMap((club) => club.youthAcademy.map((youth) => ({ club, youth })));
}

test('academy range contains the true potential without giving it away', () => {
  const positions = new Map<number, number>();
  let total = 0;
  let atEdge = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    for (const { club, youth } of academyOf(makeCareer(seed))) {
      const [low, high] = observeAcademyPotentialRange(youth, club);
      assert.ok(low <= youth.potential && youth.potential <= high, `${youth.name} fora da faixa`);
      assert.ok(high - low >= 6, `${youth.name}: faixa ${low}–${high} estreita demais`);
      assert.ok(high <= 99);
      const quintile = Math.min(4, Math.floor(((youth.potential - low) / (high - low)) * 5));
      positions.set(quintile, (positions.get(quintile) ?? 0) + 1);
      total += 1;
      if (youth.potential === low || youth.potential === high) atEdge += 1;
    }
  }
  for (let quintile = 0; quintile < 5; quintile++) {
    const share = (positions.get(quintile) ?? 0) / total;
    assert.ok(share > 0.1 && share < 0.35, `posição ${quintile} concentra ${share}`);
  }
  assert.ok(atEdge / total < 0.35, `${atEdge}/${total} nas pontas`);
});

test('academy range survives reload, slot change and import', () => {
  const state = makeCareer(6);
  const reloaded = migrateGameState({
    ...JSON.parse(JSON.stringify(state)),
    saveId: 'save-imp-999',
  }) as GameState;
  const before = academyOf(state).map(({ club, youth }) => academyPotentialLabel(youth, club));
  const after = academyOf(reloaded).map(({ club, youth }) => academyPotentialLabel(youth, club));
  assert.deepEqual(after, before);
});

test('promotion, tryout, guide and scouting report repeat the academy range', () => {
  const state = makeCareer(7);
  const club = getUserClub(state);
  // Um valor fora do comum evita confundir o potencial com OVR, idade ou dia.
  const youth = { ...club.youthAcademy[0], overall: 71, potential: 93 };
  const withStar: GameState = {
    ...state,
    currentDay: 6,
    clubs: state.clubs.map((c) =>
      c.id === club.id ? { ...c, youthAcademy: [youth, ...club.youthAcademy.slice(1)] } : c
    ),
  };
  const label = academyPotentialLabel(youth, getUserClub(withStar));
  const [low, high] = observeAcademyPotentialRange(youth, getUserClub(withStar));
  const exposes = (text: string) =>
    /\b93\b/.test(low === 93 || high === 93 ? text.replaceAll(label, '') : text);

  const guide = computePendingDecisions(withStar).find((item) => item.id === `dec-youth-${youth.id}`);
  assert.ok(guide?.detail.includes(label));
  assert.equal(exposes(guide!.detail), false);

  const report: YouthScoutReport = {
    id: 'rep-1',
    assignmentId: 'as-1',
    regionId: 'sudeste_metropolitano',
    playerId: youth.id,
    playerName: youth.name,
    position: youth.position,
    age: youth.age,
    nationality: youth.nationality,
    sourceClubId: club.id,
    sourceClubName: `${club.shortName} Sub-20`,
    discoveredDay: 5,
    confidencePct: 90,
    estimatedOverallRange: [70, 72],
    estimatedPotentialRange: [90, 92],
    headline: '',
  };
  const scouted = { ...withStar, youthScoutReports: [report] };
  assert.equal(projectScoutingRows(scouted, getUserClub(scouted))[0].potentialDisplay, label);

  const promoted = promoteYouthPlayer(scouted, youth.id).state;
  assert.equal(projectScoutingRows(promoted, getUserClub(promoted))[0].potentialDisplay, label);
  const news = promoted.news.find((item) => item.id.startsWith('news-youth-'))!;
  const memory = promoted.worldMemory!.find((item) => item.id.startsWith('mem-acad-'))!;
  const posts = promoted.socialFeed!.filter((post) => post.relatedPlayerIds?.includes(youth.id));
  assert.equal(posts.length, 2);
  for (const text of [news.body, memory.summary, posts[0].mediaCard!.subline!, posts[1].text]) {
    assert.ok(text.includes(label), text);
    assert.equal(exposes(text), false, text);
  }

  const tryout = scoutNewYouthProspect(withStar);
  assert.equal(tryout.error, undefined);
  const found = getUserClub(tryout.state).youthAcademy[0];
  assert.ok(tryout.state.lastAiReasons![0].includes(`POT ${academyPotentialLabel(found, club)}`));
});

test('old saves with exact potential already written keep loading', () => {
  const state = makeCareer(8);
  const body = 'Revelação de 17 anos (ST, OVR 70 · POT 88) passa a integrar o elenco principal.';
  const old = JSON.parse(JSON.stringify(state));
  old.news.unshift({ id: 'news-youth-old', day: 1, category: 'clube', title: 'Base em alta', body, read: false });
  const loaded = migrateGameState(old) as GameState;
  assert.equal(loaded.news.find((item) => item.id === 'news-youth-old')?.body, body);
});

test('stadium upgrade starts timed work, charges obra and delivers after the deadline', () => {
  let state = makeCareer(77);
  const before = getUserClub(state);
  const startCap = before.stadiumCapacity;
  const startLevel = before.facilities?.stadiumLevel ?? 2;
  const started = upgradeClubFacility(state, 'stadiumLevel');
  assert.equal(started.error, undefined);
  state = started.state;

  const afterClick = getUserClub(state);
  assert.equal(afterClick.stadiumCapacity, startCap);
  assert.equal(afterClick.facilities?.stadiumLevel, startLevel);
  assert.equal(getUserClub(state).stadiumWork?.remainingDays, 14);
  const debit = state.finances.find((entry) => entry.label.includes('Obra do estádio'));
  assert.ok(debit);
  assert.equal(debit!.category, 'obra');
  assert.ok(debit!.amount < 0);

  const again = upgradeClubFacility(state, 'stadiumLevel');
  assert.ok(again.error);

  for (let day = 0; day < 13; day++) {
    state = advanceDay(state);
    assert.equal(getUserClub(state).stadiumCapacity, startCap);
    assert.ok((getUserClub(state).stadiumWork?.remainingDays ?? 0) > 0);
  }
  state = advanceDay(state);
  assert.equal(getUserClub(state).stadiumWork ?? null, null);
  assert.equal(getUserClub(state).stadiumCapacity, startCap + 4500);
  assert.equal(getUserClub(state).facilities?.stadiumLevel, startLevel + 1);
});

test('sale picks a buying club immediately and names it in the news', () => {
  const state = makeCareer(91);
  const saleTarget = [...getUserClub(state).players].sort((a, b) => b.overall - a.overall)[0];
  const saleAmount = Math.round(saleTarget.marketValue * 0.9);
  const buyer = selectSaleBuyerClub(state, saleTarget, saleAmount);
  assert.ok(buyer);
  assert.notEqual(buyer!.id, state.userClubId);

  const sold = sellPlayerFromClub(state, saleTarget.id);
  assert.equal(sold.error, undefined);
  assert.equal(sold.buyerClubId, buyer!.id);
  assert.equal(sold.buyerClubName, buyer!.name);
  assert.equal(getUserClub(sold.state).players.some((player) => player.id === saleTarget.id), false);
  assert.equal(
    sold.state.clubs.find((club) => club.id === buyer!.id)?.players.some((player) => player.id === saleTarget.id),
    true
  );
  assert.equal(sold.state.freeAgents.some((player) => player.id === saleTarget.id), false);

  const saleNews = sold.state.news.find((item) => item.id.startsWith('news-sale-'));
  assert.ok(saleNews);
  assert.ok(saleNews!.title.includes(buyer!.name) || saleNews!.body.includes(buyer!.name));
});

test('stadium work stays with the club that paid on every way of changing clubs', () => {
  const started = upgradeClubFacility(makeCareer(78), 'stadiumLevel').state;
  const payer = getUserClub(started);
  const newClub = started.clubs.find(
    (club) => club.id !== payer.id && club.leagueId === payer.leagueId
  )!;
  const opening = {
    id: 'job-1',
    clubId: newClub.id,
    leagueName: 'Série A',
    kind: 'vaga_aberta',
    applicationStatus: 'offered',
    minReputation: 0,
  } as unknown as ManagerJobOpening;

  const midSeason = acceptMidSeasonManagerJob({ ...started, managerJobOpenings: [opening] }, 'job-1');
  assert.equal(midSeason.error, undefined);
  for (const switched of [midSeason.state, startNextSeason(started, newClub.id)]) {
    assert.equal(switched.userClubId, newClub.id);
    const find = (state: GameState, id: string) => state.clubs.find((club) => club.id === id)!;
    let state = switched;
    for (let day = 0; day < 14; day++) state = advanceStadiumWorkDay(state);

    assert.equal(find(state, newClub.id).stadiumCapacity, find(switched, newClub.id).stadiumCapacity);
    assert.deepEqual(find(state, newClub.id).facilities, find(switched, newClub.id).facilities);
    assert.equal(find(state, payer.id).stadiumCapacity, payer.stadiumCapacity + 4500);
    assert.equal(find(state, payer.id).facilities!.stadiumLevel, payer.facilities!.stadiumLevel + 1);
    assert.equal(find(state, payer.id).stadiumWork, null);
  }
});

test('delivery never lowers a stadium already at the top level', () => {
  let state = upgradeClubFacility(makeCareer(80), 'stadiumLevel').state;
  state = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id === state.userClubId
        ? { ...club, facilities: { ...club.facilities!, stadiumLevel: 5 } }
        : club
    ),
  };
  for (let day = 0; day < 14; day++) state = advanceStadiumWorkDay(state);
  assert.equal(getUserClub(state).facilities!.stadiumLevel, 5);
});

test('board favor during the work does not swallow the paid level', () => {
  let state = upgradeClubFacility(makeCareer(79), 'stadiumLevel').state;
  const startLevel = getUserClub(state).facilities!.stadiumLevel;
  const favor = requestBoardFavor({ ...state, boardConfidence: 95 }, 'estadio');
  assert.equal(favor.approved, true);
  state = favor.state;
  assert.equal(getUserClub(state).facilities!.stadiumLevel, startLevel + 1);
  for (let day = 0; day < 14; day++) state = advanceStadiumWorkDay(state);
  assert.equal(getUserClub(state).facilities!.stadiumLevel, Math.min(5, startLevel + 2));
});

test('buyers match the division and the level of the player', () => {
  for (const userClubId of ['clb-alviverde', 'clb-b-oeste', 'clb-d-bangu', 'clb-d-santacruz']) {
    for (const seed of [11, 12, 13]) {
      const state = createNewGameState({
        userClubId,
        coach: { name: 'Técnico Venda', nationality: 'Brasil', philosophy: 'equilibrado' },
        seed,
        includeLowerDivisions: true,
      });
      const club = getUserClub(state);
      const tier = getLeagueTierFromId(club.leagueId);
      for (const player of club.players) {
        const buyer = selectSaleBuyerClub(state, player, Math.round(player.marketValue * 0.9))!;
        const average = buyer.players.reduce((sum, item) => sum + item.overall, 0) / buyer.players.length;
        const context = `${player.name} (${player.overall}) → ${buyer.name} (${average.toFixed(1)})`;
        assert.ok(Math.abs(getLeagueTierFromId(buyer.leagueId) - tier) <= 1, context);
        assert.ok(player.overall - average >= -5 && player.overall - average <= 10, context);
      }
    }
  }
});

test('sale still finds a buyer when no club is ideal or can pay', () => {
  const state = makeCareer(14);
  const player = getUserClub(state).players[0];
  const superstar = { ...player, overall: 98 };
  assert.ok(selectSaleBuyerClub(state, superstar, 1_000_000));
  const broke = { ...state, clubs: state.clubs.map((club) => ({ ...club, budget: 0 })) };
  assert.ok(selectSaleBuyerClub(broke, player, 1_000_000));
});
