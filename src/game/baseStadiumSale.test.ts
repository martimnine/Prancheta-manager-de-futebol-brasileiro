import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAcademyPotentialObservation,
  observeAcademyPotentialRange,
} from './youthScoutingNetwork';
import {
  advanceDay,
  advanceStadiumWorkDay,
  getUserClub,
  requestBoardFavor,
  selectSaleBuyerClub,
  sellPlayerFromClub,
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

test('academy list observation hides exact youth potential behind a range', () => {
  const state = makeCareer();
  for (const { club, youth } of state.clubs.flatMap((club) => club.youthAcademy.map((youth) => ({ club, youth })))) {
    const range = observeAcademyPotentialRange(youth, club, state.saveId);
    const label = formatAcademyPotentialObservation(range);
    assert.ok(range[0] < range[1], `${youth.name} precisa de faixa, não de valor único`);
    assert.ok(range[0] <= youth.potential && youth.potential <= range[1], `${youth.name} fora da faixa`);
    assert.equal(label.includes('–'), true);
    assert.notEqual(label, String(youth.potential));
    assert.deepEqual(observeAcademyPotentialRange(youth, club, state.saveId), range);
  }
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

test('stadium work stays with the club that paid when the coach moves', () => {
  let state = upgradeClubFacility(makeCareer(78), 'stadiumLevel').state;
  const payer = getUserClub(state);
  const newClub = state.clubs.find((club) => club.id !== payer.id)!;
  state = { ...state, userClubId: newClub.id };
  for (let day = 0; day < 14; day++) state = advanceStadiumWorkDay(state);

  assert.equal(getUserClub(state).stadiumCapacity, newClub.stadiumCapacity);
  const delivered = state.clubs.find((club) => club.id === payer.id)!;
  assert.equal(delivered.stadiumCapacity, payer.stadiumCapacity + 4500);
  assert.equal(delivered.stadiumWork, null);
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
