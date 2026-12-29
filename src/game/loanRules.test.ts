import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransferPlayer,
  evaluateLoanRequest,
  getPreContractEligibility,
  getPreContractQuota,
  MAX_PRE_CONTRACTS_PER_SEASON,
} from './loanRules';
import { exerciseLoanBuyOption, signBosmanPreContract, signLoanWithBuyOption } from './mercadoRaizEngine';
import {
  acceptLoanOffer,
  buyPlayerFromClub,
  getUserClub,
  loanOutPlayer,
  negotiateTransferOffer,
  sellPlayerFromClub,
  togglePlayerLoanList,
} from './simulationLoop';
import type { GameState, Player } from './types';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';

const created = createNewGameState({
  userClubId: 'clb-rubro',
  leagueId: 'br-serie-a-2026',
  coach: { name: 'Técnico Mercado', nationality: 'Brasil', philosophy: 'equilibrado' },
  seed: 515,
});
const base: GameState = {
  ...created,
  clubs: created.clubs.map((c) => (c.id === created.userClubId ? { ...c, budget: 200_000_000 } : c)),
};
const rivals = base.clubs.filter((c) => c.id !== base.userClubId && c.leagueId === base.leagueId);
const owner = rivals[0];
const ranked = [...owner.players].sort((a, b) => b.overall - a.overall);
const target = ranked.find((p) => p.position !== 'GK' && evaluateLoanRequest(base, owner.id, p.id).allowed)!;

function edit(state: GameState, id: string, patch: Partial<Player>): GameState {
  return { ...state, clubs: state.clubs.map((c) => ({ ...c, players: c.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) })) };
}

const signed = signLoanWithBuyOption(base, owner.id, target.id);

test('empréstimo com opção exige janela, prestígio e aceite do dono', () => {
  assert.equal(signed.error, undefined);
  assert.equal(validateGameWorld(signed.state).valid, true);

  assert.match(signLoanWithBuyOption({ ...base, currentDay: 80 }, owner.id, target.id).error!, /janela/i);
  const elite = edit(base, target.id, { overall: 90, age: 25, nationality: 'França' });
  assert.match(signLoanWithBuyOption(elite, owner.id, target.id).error!, /Prestígio/);
  assert.match(signLoanWithBuyOption(edit(base, target.id, { importance: 'Pilar' }), owner.id, target.id).error!, /peça-chave/);

  const pricey = edit(base, target.id, { marketValue: 10_000_000 });
  const terms = evaluateLoanRequest(pricey, owner.id, target.id);
  assert.equal(terms.allowed, true);
  assert.match(signLoanWithBuyOption(pricey, owner.id, target.id, { loanFee: 100_000 }).error!, /taxa/);
  assert.match(signLoanWithBuyOption(pricey, owner.id, target.id, { buyOptionFee: 250_000 }).error!, /opção de compra/);
  assert.equal(signLoanWithBuyOption(pricey, owner.id, target.id, { loanFee: terms.minLoanFee, buyOptionFee: terms.minBuyOptionFee }).error, undefined);
});

test('atleta emprestado não pode ser vendido, trocado nem reemprestado', () => {
  const state = signed.state;
  const other = rivals[1];
  assert.equal(canTransferPlayer(state, target.id).allowed, false);
  assert.match(sellPlayerFromClub(state, target.id).error!, /emprestado/);
  assert.match(loanOutPlayer(state, target.id, other.id).error!, /emprestado/);
  assert.match(togglePlayerLoanList(state, target.id).error!, /emprestado/);
  const withOffer: GameState = {
    ...state,
    loanOffers: [{ id: 'o1', playerId: target.id, playerName: target.name, fromClubName: other.name, fromClubShort: 'X', country: 'Brasil', tierLabel: 'A', wageSharePct: 50, loanFee: 1000, weeks: 10, expiresDay: 10 }],
  };
  assert.match(acceptLoanOffer(withOffer, 'o1').error!, /emprestado/);
  const swap = negotiateTransferOffer(state, { clubId: other.id, playerId: other.players[5].id, offerAmount: 1_000_000, releaseClauseAmount: 0, swapPlayerId: target.id });
  assert.equal(swap.outcome, 'rejected');
  assert.match(swap.message, /emprestado/);

  const mine = getUserClub(base).players.find((p) => p.position !== 'GK')!;
  const out = loanOutPlayer(base, mine.id, other.id).state;
  assert.match(buyPlayerFromClub(out, other.id, mine.id).error!, /emprestado/);
  assert.match(signLoanWithBuyOption(out, other.id, mine.id).error!, /emprestado/);
});

test('exercer a opção liquida o sell-on e libera o atleta', () => {
  const beneficiary = rivals[2];
  const state = edit(base, target.id, {
    contractClauses: { version: 1, sellOn: { beneficiaryClubId: beneficiary.id, baseAmount: 0, rateBps: 1000, trigger: 'permanent_transfer', status: 'pending' } },
  });
  const loaned = signLoanWithBuyOption(state, owner.id, target.id).state;
  const loan = loaned.loans![0];
  const budget = (s: GameState, id: string) => s.clubs.find((c) => c.id === id)!.budget;
  assert.equal(budget(loaned, beneficiary.id), beneficiary.budget);

  const done = exerciseLoanBuyOption(loaned, loan.id);
  assert.equal(done.error, undefined);
  const cut = Math.floor(loan.buyOptionFee! * 0.1);
  assert.equal(budget(done.state, beneficiary.id), beneficiary.budget + cut);
  assert.equal(budget(done.state, owner.id), budget(loaned, owner.id) + loan.buyOptionFee! - cut);
  assert.equal(getUserClub(done.state).players.find((p) => p.id === target.id)!.contractClauses!.sellOn!.status, 'settled');
  assert.equal(canTransferPlayer(done.state, target.id).allowed, true);
  assert.ok(exerciseLoanBuyOption(done.state, loan.id).error);
});

test('pré-contratos têm limite por temporada e respeitam prestígio', () => {
  let state: GameState = {
    ...base,
    clubs: base.clubs.map((c) => ({ ...c, players: c.players.map((p) => ({ ...p, contractYears: 1 })) })),
  };
  const picks = rivals[3].players.filter((p) => p.position !== 'GK').slice(-5);
  for (const p of picks.slice(0, MAX_PRE_CONTRACTS_PER_SEASON)) {
    const res = signBosmanPreContract(state, rivals[3].id, p.id);
    assert.equal(res.error, undefined);
    state = res.state;
  }
  assert.deepEqual(getPreContractQuota(state), { used: 3, limit: 3, remaining: 0 });
  assert.match(signBosmanPreContract(state, rivals[3].id, picks[4].id).error!, /Limite/);

  const fresh = { ...state, pendingPreContracts: [] };
  const elite = edit(fresh, picks[4].id, { overall: 90, age: 25, nationality: 'França' });
  assert.equal(getPreContractEligibility(elite, rivals[3].id, picks[4].id).allowed, false);
});
