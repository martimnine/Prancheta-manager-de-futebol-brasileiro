import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import { runLivingWorldPulse } from './historyEngine';
import { migrateGameState } from './migration';
import { processLoanCycle } from './loanCycle';
import { buyPlayerFromClub, getUserClub, loanOutPlayer, negotiateTransferOffer, sellPlayerFromClub } from './simulationLoop';
import { DEFAULT_TRANSFER_CLAUSE_CONFIG, getTransferClauseConfig, makeTransferSettlementId, settleSellOnTransfer, validateTransferClauseConfig } from './transferClauses';
import { createNewGameState } from './worldGenerator';
import type { GameState, LoanAgreement, Player } from './types';

test('negociação aceita persiste multa de liberação e direito de venda futura', () => {
  const base = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Paulo', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 441,
  });
  const seller = base.clubs.find((club) => club.id !== base.userClubId)!;
  const target = seller.players[2];
  const offerAmount = Math.round(target.marketValue * 1.45);
  const releaseClauseAmount = Math.round(target.marketValue * 2.5);
  const result = negotiateTransferOffer(base, {
    clubId: seller.id,
    playerId: target.id,
    offerAmount,
    sellOnPct: 15,
    releaseClauseAmount,
  });

  assert.equal(result.outcome, 'accepted');
  const signedPlayer = getUserClub(result.state).players.find((player) => player.id === target.id)! as Player & {
    contractClauses?: {
      version: number;
      releaseClauseAmount?: number;
      sellOn?: { beneficiaryClubId: string; baseAmount: number; rateBps: number; trigger: string; status: string };
    };
  };
  assert.equal(signedPlayer.contractClauses?.releaseClauseAmount, releaseClauseAmount);
  assert.deepEqual(signedPlayer.contractClauses?.sellOn, {
    beneficiaryClubId: seller.id,
    baseAmount: offerAmount,
    rateBps: 1500,
    trigger: 'permanent_transfer',
    status: 'pending',
  });

  const roundTrip = migrateGameState(JSON.parse(JSON.stringify(result.state)) as GameState);
  const restoredPlayer = getUserClub(roundTrip).players.find((player) => player.id === target.id)!;
  assert.deepEqual(restoredPlayer.contractClauses, signedPlayer.contractClauses);
});

test('venda permanente liquida a mais-valia uma vez; empréstimo não liquida o direito', () => {
  const base = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Pedro', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 442,
  });
  const userClub = getUserClub(base);
  // O clube de menor reputação não compete pela compra, então o saldo dele só muda pela cláusula.
  const beneficiary = [...base.clubs].sort((a, b) => a.reputation - b.reputation)[0];
  const target = userClub.players[0];
  const baseAmount = Math.round(target.marketValue * 0.5);
  const rateBps = 1500;
  const withClause = {
    ...base,
    clubs: base.clubs.map((club) => club.id === userClub.id
      ? { ...club, players: club.players.map((player) => player.id === target.id
        ? { ...player, contractClauses: { version: 1, sellOn: { beneficiaryClubId: beneficiary.id, baseAmount, rateBps, trigger: 'permanent_transfer', status: 'pending' } } }
        : player) }
      : club),
  } as unknown as GameState;

  const beforeLoanBeneficiaryBudget = withClause.clubs.find((club) => club.id === beneficiary.id)!.budget;
  const loanDestination = withClause.clubs.find((club) => club.id !== userClub.id && club.id !== beneficiary.id)!;
  const loan = loanOutPlayer(withClause, target.id, loanDestination.id);
  assert.equal(loan.error, undefined);
  assert.equal(loan.state.clubs.find((club) => club.id === beneficiary.id)!.budget, beforeLoanBeneficiaryBudget);
  const loanedPlayer = loan.state.clubs.find((club) => club.id === loanDestination.id)!.players.find((player) => player.id === target.id)! as Player & { contractClauses?: { sellOn?: { status: string } } };
  assert.equal(loanedPlayer.contractClauses?.sellOn?.status, 'pending');

  const saleState = { ...withClause, clubs: withClause.clubs.map((club) => club.id === userClub.id
    ? { ...club, players: club.players.map((player) => player.id === target.id ? { ...player, marketValue: baseAmount * 3 } : player) }
    : club) };
  const salePrice = Math.round(baseAmount * 3 * 0.9);
  const expectedSellOn = Math.floor((salePrice - baseAmount) * rateBps / 10_000);
  const sellerBudgetBefore = saleState.clubs.find((club) => club.id === userClub.id)!.budget;
  const beneficiaryBudgetBefore = saleState.clubs.find((club) => club.id === beneficiary.id)!.budget;
  const sale = sellPlayerFromClub(saleState, target.id);
  assert.equal(sale.error, undefined);
  assert.equal(sale.state.clubs.find((club) => club.id === userClub.id)!.budget, sellerBudgetBefore + salePrice - expectedSellOn);
  assert.equal(sale.state.clubs.find((club) => club.id === beneficiary.id)!.budget, beneficiaryBudgetBefore + expectedSellOn);
  assert.equal(
    sale.state.finances.filter((entry) => entry.sourceRef?.startsWith(`sell-on:transfer:${base.currentDay}:${target.id}:`)).length,
    2
  );

  const buyerAfterSale = sale.state.clubs.find((club) => club.players.some((player) => player.id === target.id));
  assert.ok(buyerAfterSale);
  assert.notEqual(buyerAfterSale!.id, beneficiary.id);
  const transferId = makeTransferSettlementId(base.currentDay, target.id, userClub.id, buyerAfterSale!.id);
  const repeatedSettlement = settleSellOnTransfer({
    player: { ...target, contractClauses: { version: 1, sellOn: { beneficiaryClubId: beneficiary.id, baseAmount, rateBps, trigger: 'permanent_transfer', status: 'pending' } } },
    sellerClubId: userClub.id,
    buyerClubId: buyerAfterSale!.id,
    transferFee: salePrice,
    transferId,
    day: base.currentDay,
    clubs: sale.state.clubs,
    finances: sale.state.finances,
  });
  assert.equal(repeatedSettlement.payment, 0);
  assert.equal(repeatedSettlement.finances.length, sale.state.finances.length);
  assert.equal(
    repeatedSettlement.clubs.find((club) => club.id === userClub.id)!.budget,
    sale.state.clubs.find((club) => club.id === userClub.id)!.budget
  );

  const unresolvedSettlement = settleSellOnTransfer({
    player: { ...target, contractClauses: { version: 1, sellOn: { beneficiaryClubId: beneficiary.id, baseAmount, rateBps, trigger: 'permanent_transfer', status: 'pending' } } },
    sellerClubId: userClub.id,
    buyerClubId: 'next-club',
    transferFee: salePrice,
    transferId: 'missing-beneficiary-transfer',
    day: base.currentDay,
    clubs: sale.state.clubs.filter((club) => club.id !== beneficiary.id),
    finances: [],
  });
  assert.equal(unresolvedSettlement.player.contractClauses?.sellOn?.status, 'pending');
  assert.equal(unresolvedSettlement.finances.length, 0);

  const soldPlayer = buyerAfterSale!.players.find((player) => player.id === target.id)! as Player & { contractClauses?: { sellOn?: { status: string } } };
  assert.equal(soldPlayer.contractClauses?.sellOn?.status, 'settled');
  assert.equal(sale.state.freeAgents.some((player) => player.id === target.id), false);
});

test('cláusula de liberação permite compra direta pelo valor fixado no contrato', () => {
  const base = createNewGameState({
    userClubId: 'clb-rubro',
    coach: { name: 'Marcos', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 443,
  });
  const buyer = getUserClub(base);
  const seller = base.clubs.find((club) => club.id !== buyer.id)!;
  const target = seller.players[2];
  const releaseClauseAmount = Math.max(100_000, Math.round(target.marketValue * 0.5));
  const withClause = {
    ...base,
    clubs: base.clubs.map((club) => club.id === seller.id
      ? { ...club, players: club.players.map((player) => player.id === target.id
        ? { ...player, contractClauses: { version: 1, releaseClauseAmount } }
        : player) }
      : club),
  } as unknown as GameState;
  const buyerBudgetBefore = withClause.clubs.find((club) => club.id === buyer.id)!.budget;
  const sellerBudgetBefore = withClause.clubs.find((club) => club.id === seller.id)!.budget;
  const result = buyPlayerFromClub(withClause, seller.id, target.id, releaseClauseAmount);

  assert.equal(result.error, undefined);
  assert.equal(getUserClub(result.state).budget, buyerBudgetBefore - releaseClauseAmount);
  assert.equal(result.state.clubs.find((club) => club.id === seller.id)!.budget, sellerBudgetBefore + releaseClauseAmount);
  assert.ok(getUserClub(result.state).players.some((player) => player.id === target.id));
});

test('pulso da IA executa buyout, transfere sell-on e registra o ledger', () => {
  const base = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Paulo', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 444,
  });
  const aiClubs = base.clubs.filter((club) => club.id !== base.userClubId);
  const buyerId = aiClubs[0].id;
  const sellerId = aiClubs[1].id;
  const beneficiaryId = aiClubs[2].id;
  const secondSellerId = aiClubs[3].id;
  const originalSeller = base.clubs.find((club) => club.id === sellerId)!;
  const target = originalSeller.players.find((player) => player.position !== 'GK')!;
  const fee = 1_050_000;
  const sellOnPayment = Math.floor(fee * 0.1);
  const clubs = base.clubs.map((club) => {
    if (club.id === buyerId) return { ...club, budget: 50_000_000, players: club.players.slice(0, 21) };
    if (club.id === sellerId) {
      return {
        ...club,
        budget: 0,
        players: club.players.map((player) => player.id === target.id
          ? {
              ...player,
              marketValue: 1_000_000,
              injuredDays: 0,
              contractClauses: {
                version: 1 as const,
                releaseClauseAmount: fee,
                sellOn: {
                  beneficiaryClubId: beneficiaryId,
                  baseAmount: 0,
                  rateBps: 1000,
                  trigger: 'permanent_transfer' as const,
                  status: 'pending' as const,
                },
              },
            }
          : { ...player, marketValue: 500_000, injuredDays: 0 }),
      };
    }
    if (club.id === secondSellerId) {
      return {
        ...club,
        budget: 0,
        players: club.players.slice(0, 22).map((player) => ({ ...player, marketValue: 500_000, injuredDays: 0 })),
      };
    }
    return { ...club, budget: 0, players: club.players.slice(0, 21) };
  });
  const rng = createSeededRng(445);
  const deterministicRng = { ...rng, int: (min: number) => min };

  const pulse = runLivingWorldPulse({
    clubs,
    freeAgents: [],
    fixtures: base.fixtures,
    competitions: base.competitions ?? [],
    userClubId: base.userClubId,
    currentDay: 20,
    seasonYear: base.seasonYear,
    news: [],
    playerHistory: base.playerHistory,
    finances: [],
    rng: deterministicRng,
  });

  const buyer = pulse.clubs.find((club) => club.id === buyerId)!;
  const seller = pulse.clubs.find((club) => club.id === sellerId)!;
  const beneficiary = pulse.clubs.find((club) => club.id === beneficiaryId)!;
  assert.ok(buyer.players.some((player) => player.id === target.id));
  assert.ok(!seller.players.some((player) => player.id === target.id));
  assert.equal(buyer.budget, 50_000_000 - fee);
  assert.equal(seller.budget, fee - sellOnPayment);
  assert.equal(beneficiary.budget, sellOnPayment);
  assert.equal(pulse.finances.length, 4);
  const principalEntries = pulse.finances.filter((entry) => entry.sourceRef?.startsWith('transfer:transfer:20:'));
  assert.equal(principalEntries.length, 2);
  assert.ok(principalEntries.some((entry) => entry.sourceRef?.endsWith(':debit') && entry.amount === -fee && entry.clubId === buyerId));
  assert.ok(principalEntries.some((entry) => entry.sourceRef?.endsWith(':credit') && entry.amount === fee && entry.clubId === sellerId));
  assert.equal(pulse.finances.filter((entry) => entry.sourceRef?.startsWith('sell-on:')).length, 2);
  assert.equal(pulse.finances.reduce((sum, entry) => sum + entry.amount, 0), 0);
  assert.equal(
    buyer.players.find((player) => player.id === target.id)?.contractClauses?.sellOn?.status,
    'settled'
  );
});

test('save antigo sem cláusulas migra sem conceder direitos retroativos', () => {
  const base = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Pedro', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 446,
  });
  const targetId = getUserClub(base).players[0].id;
  const legacy = {
    ...base,
    version: '1.4',
    clubs: base.clubs.map((club) => ({
      ...club,
      players: club.players.map((player) => {
        const { contractClauses: _contractClauses, ...legacyPlayer } = player;
        return legacyPlayer;
      }),
    })),
  } as unknown as GameState;

  const migrated = migrateGameState(legacy);
  const migratedTarget = getUserClub(migrated).players.find((player) => player.id === targetId)!;
  assert.equal(migratedTarget.contractClauses, undefined);

  const restored = migrateGameState(JSON.parse(JSON.stringify(migrated)) as GameState);
  assert.equal(getUserClub(restored).players.find((player) => player.id === targetId)!.contractClauses, undefined);
});

test('configuração valida bps customizados e mantém parcelas/bônus desabilitados', () => {
  assert.deepEqual(validateTransferClauseConfig(DEFAULT_TRANSFER_CLAUSE_CONFIG), []);
  const custom = getTransferClauseConfig({
    allowedSellOnRatesBps: [0, 2_500],
    maxSellOnRateBps: 2_500,
  });
  assert.deepEqual(custom.allowedSellOnRatesBps, [0, 2_500]);
  assert.equal(custom.maxSellOnRateBps, 2_500);
  assert.throws(() => getTransferClauseConfig({
    enabled: { ...DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled, installments: true },
  }), /Parcelas e bônus/);
  assert.throws(() => getTransferClauseConfig({
    enabled: { ...DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled, appearance_bonus: true },
  }), /Parcelas e bônus/);
});

test('settlement usa taxa em bps sem hard-code de 10% ou 15%', () => {
  const base = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Pedro', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 447,
  });
  const seller = getUserClub(base);
  const beneficiary = base.clubs.find((club) => club.id !== seller.id)!;
  const player = { ...seller.players[0], contractClauses: { version: 1 as const, sellOn: { beneficiaryClubId: beneficiary.id, baseAmount: 1_000_000, rateBps: 2_500, trigger: 'permanent_transfer' as const, status: 'pending' as const } } };
  const result = settleSellOnTransfer({
    player,
    sellerClubId: seller.id,
    buyerClubId: 'next-club',
    transferFee: 2_000_000,
    transferId: 'custom-bps-transfer',
    day: base.currentDay,
    clubs: base.clubs,
    finances: [],
  });
  assert.equal(result.payment, 250_000);
  assert.equal(result.clubs.find((club) => club.id === seller.id)!.budget, seller.budget - 250_000);
  assert.equal(result.clubs.find((club) => club.id === beneficiary.id)!.budget, beneficiary.budget + 250_000);
});

test('ciclo de empréstimo devolve jogador ao clube doméstico ao vencer', () => {
  const base = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Pedro', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 448,
  });
  const origin = base.clubs[0];
  const destination = base.clubs[1];
  const player = origin.players[0];
  const loan: LoanAgreement = {
    id: 'loan-test-domestic', playerId: player.id, playerName: player.name,
    fromClubId: origin.id, toClubId: destination.id, toClubShort: destination.shortName,
    weeksRemaining: 1, feeReceived: 0,
  };
  const state = {
    clubs: base.clubs.map((club) => club.id === origin.id
      ? { ...club, players: club.players.filter((candidate) => candidate.id !== player.id) }
      : club.id === destination.id
        ? { ...club, players: [...club.players, { ...player, loanedOut: true }] }
        : club),
    loans: [loan],
  };
  const result = processLoanCycle(state, true);
  assert.equal(result.loans.length, 0);
  assert.ok(result.clubs.find((club) => club.id === origin.id)!.players.some((candidate) => candidate.id === player.id && !candidate.loanedOut));
  assert.ok(!result.clubs.find((club) => club.id === destination.id)!.players.some((candidate) => candidate.id === player.id));
  assert.equal(result.expired[0]?.playerName, player.name);
});

test('ciclo de empréstimo externo usa snapshot e não perde o jogador', () => {
  const base = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Pedro', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 449,
  });
  const origin = base.clubs[0];
  const player = origin.players[0];
  const loan = {
    id: 'loan-test-external', playerId: player.id, playerName: player.name,
    fromClubId: origin.id, toClubId: 'external-portugal', toClubShort: 'EXT',
    weeksRemaining: 1, feeReceived: 0, playerSnapshot: { ...player, loanedOut: true },
  } as LoanAgreement & { playerSnapshot: Player };
  const result = processLoanCycle({
    clubs: base.clubs.map((club) => club.id === origin.id ? { ...club, players: club.players.filter((candidate) => candidate.id !== player.id) } : club),
    loans: [loan],
  }, true);
  assert.equal(result.loans.length, 0);
  assert.ok(result.clubs.find((club) => club.id === origin.id)!.players.some((candidate) => candidate.id === player.id && !candidate.loanedOut));
});
