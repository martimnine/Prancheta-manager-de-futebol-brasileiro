import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState } from './worldGenerator';
import { migrateGameState } from './migration';
import {
  advanceDay,
  getUserClub,
  repayClubDebt,
  sellPlayerFromClub,
  setUserTicketPrice,
  takeClubCredit,
} from './simulationLoop';
import { evaluateCareerClubFinances } from './clubFinanceCycle';
import { evaluateClubFinanceBooks } from '../sim/club/finance';

function startCareer(clubId: string, leagueId: string) {
  return createNewGameState({
    userClubId: clubId,
    leagueId,
    coach: { name: 'Técnico Finanças', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 20261228,
  });
}

test('new careers expose cash, debt, revenue and situation from real squad and stadium data', () => {
  const richState = startCareer('clb-rubro', 'br-serie-a-2026');
  const poorState = startCareer('clb-d-portuguesa', 'br-serie-d-2026');
  const rich = getUserClub(richState);
  const poor = getUserClub(poorState);
  const richBooks = evaluateCareerClubFinances(rich);
  const poorBooks = evaluateCareerClubFinances(poor);

  assert.equal(richBooks.cash, rich.budget);
  assert.equal(typeof rich.debt, 'number');
  assert.equal(typeof poor.debt, 'number');
  assert.ok(richBooks.monthlyRevenue > poorBooks.monthlyRevenue);
  assert.equal(
    richBooks.weeklyWageBill,
    rich.players.reduce((sum, player) => sum + player.weeklyWage, 0)
  );
  assert.equal(richBooks.stadiumCapacity, rich.stadiumCapacity);
  assert.ok(richBooks.sponsorMonthly === (rich.sponsor?.monthlyIncome ?? 0));
  assert.ok(poorBooks.expectedGateMonthly > 0);
  assert.ok((poor.debt ?? 0) > 0, 'clube pequeno endividado começa com dívida derivada da folha');
});

test('a poor club improves operating result by cutting wages and filling the stadium', () => {
  let state = startCareer('clb-d-portuguesa', 'br-serie-d-2026');
  const baseline = evaluateCareerClubFinances(getUserClub(state));
  const expensive = [...getUserClub(state).players].sort((a, b) => b.weeklyWage - a.weeklyWage)[0];
  const sold = sellPlayerFromClub(state, expensive.id);
  assert.equal(sold.error, undefined);
  state = setUserTicketPrice(sold.state, 25);
  const afterGoodChoices = evaluateCareerClubFinances(getUserClub(state));

  assert.ok(baseline.operatingResult > 0);
  assert.ok(afterGoodChoices.weeklyWageBill < baseline.weeklyWageBill);
  assert.ok(afterGoodChoices.operatingResult > baseline.operatingResult);
  assert.ok(getUserClub(state).budget > baseline.cash);
});

test('a rich club can slide into debt and crisis through credit and a bloated wage bill', () => {
  let state = startCareer('clb-rubro', 'br-serie-a-2026');
  const startBooks = evaluateCareerClubFinances(getUserClub(state));
  assert.ok(startBooks.situation === 'saudavel' || startBooks.situation === 'estavel');

  const credit = takeClubCredit(state, Math.min(startBooks.creditLimit, 8_000_000));
  assert.equal(credit.error, undefined);
  state = credit.state;

  const bloatedPlayers = getUserClub(state).players.map((player) => ({
    ...player,
    weeklyWage: player.weeklyWage * 6,
  }));
  state = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id === state.userClubId
        ? { ...club, players: bloatedPlayers, budget: 400_000 }
        : club
    ),
  };

  const stressed = evaluateCareerClubFinances(getUserClub(state));
  assert.ok(stressed.debt > startBooks.debt);
  assert.ok(stressed.operatingResult < startBooks.operatingResult);
  assert.ok(
    stressed.situation === 'crise' ||
      stressed.situation === 'endividado' ||
      stressed.situation === 'apertado'
  );

  for (let i = 0; i < 35; i++) {
    state = advanceDay(state);
  }
  const afterMonth = evaluateCareerClubFinances(getUserClub(state));
  assert.ok(afterMonth.cash < stressed.cash || afterMonth.situation === 'crise');
});

test('ticket price changes expected gate from stadium capacity, and debt repayment is playable', () => {
  let state = startCareer('clb-d-santacruz', 'br-serie-d-2026');
  const popular = evaluateClubFinanceBooks({ ...getUserClub(state), ticketPrice: 40 });
  const premium = evaluateClubFinanceBooks({ ...getUserClub(state), ticketPrice: 85 });
  assert.notEqual(popular.expectedGateMonthly, premium.expectedGateMonthly);
  assert.ok(popular.expectedHomeAttendance >= premium.expectedHomeAttendance);

  state = {
    ...state,
    clubs: state.clubs.map((club) =>
      club.id === state.userClubId ? { ...club, debt: 800_000, budget: 1_200_000 } : club
    ),
  };
  const repaid = repayClubDebt(state, 300_000);
  assert.equal(repaid.error, undefined);
  assert.equal(getUserClub(repaid.state).debt, 500_000);
  assert.equal(getUserClub(repaid.state).budget, 900_000);
});

test('legacy saves receive derived debt without changing cash', () => {
  const state = startCareer('clb-alviverde', 'br-serie-a-2026');
  const legacyClubs = state.clubs.map((club) => {
    const { debt: _ignored, ...rest } = club;
    return rest;
  });
  const migrated = migrateGameState({
    ...state,
    clubs: legacyClubs as typeof state.clubs,
  });
  const club = migrated.clubs.find((item) => item.id === state.userClubId)!;
  assert.equal(club.budget, getUserClub(state).budget);
  assert.equal(typeof club.debt, 'number');
  assert.ok((club.debt ?? -1) >= 0);
});

test('weekly payday charges the real squad wage bill', () => {
  let state = startCareer('clb-rubro', 'br-serie-a-2026');
  const wages = getUserClub(state).players.reduce((sum, player) => sum + player.weeklyWage, 0);
  state = { ...state, currentDay: 6 };
  const after = advanceDay(state);
  const wageEntry = after.finances.find((entry) => entry.id === 'fin-wage-7');
  assert.ok(wageEntry);
  assert.equal(wageEntry?.amount, -wages);
});
