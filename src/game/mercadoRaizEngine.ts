import { getCareerBlockReason } from './coachEmployment';
import { evaluateLoanRequest, findActiveLoan, getPreContractEligibility, type LoanRequestOptions } from './loanRules';
import { makeTransferSettlementId, settleSellOnTransfer } from './transferClauses';
import { pickBestLineup } from './worldGenerator';
import type {
  BiddingWarState,
  Club,
  FinanceEntry,
  GameState,
  LoanAgreement,
  NewsItem,
  Player,
  PreContractDeal,
} from './types';

export interface BosmanTarget {
  clubId: string;
  clubName: string;
  clubShort: string;
  player: Player;
  minWeeklyWage: number;
  alreadySignedByUser: boolean;
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Lists eligible Bosman / Pre-Contract targets across rival clubs (contractYears <= 1, age >= 22).
 */
export function listBosmanTargets(state: GameState, limit = 18): BosmanTarget[] {
  const signedIds = new Set((state.pendingPreContracts ?? []).map((pc) => pc.playerId));
  const targets: BosmanTarget[] = [];

  for (const club of state.clubs) {
    if (club.id === state.userClubId) continue;
    for (const p of club.players) {
      if (p.status !== 'active' && p.status !== 'transfer_listed') continue;
      if (p.contractYears > 1) continue;
      if (findActiveLoan(state, p.id)) continue;
      if (p.age < 21) continue;
      targets.push({
        clubId: club.id,
        clubName: club.name,
        clubShort: club.shortName,
        player: p,
        minWeeklyWage: Math.round(p.weeklyWage * 1.12),
        alreadySignedByUser: signedIds.has(p.id),
      });
    }
  }

  return targets
    .sort((a, b) => b.player.overall - a.player.overall || a.player.id.localeCompare(b.player.id))
    .slice(0, limit);
}

/**
 * Lists user's own players in their final contract year who are at risk of rival Bosman pre-contracts.
 */
export function listUserExpiringPlayers(state: GameState): Player[] {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return [];
  return club.players
    .filter((p) => p.contractYears <= 1)
    .sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id));
}

/**
 * Signs a free Pre-Contract (Lei Bosman) for a player in the last year of their contract.
 * Transfer fee is R$ 0; player joins the user's club at the next season rollover (or immediately if settled).
 */
export function signBosmanPreContract(
  state: GameState,
  fromClubId: string,
  playerId: string,
  offeredWeeklyWage?: number
): { state: GameState; message: string; error?: string } {
  const blocked = getCareerBlockReason(state);
  if (blocked) return { state, message: '', error: blocked };
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const fromClub = state.clubs.find((c) => c.id === fromClubId);
  if (!userClub || !fromClub) return { state, message: '', error: 'Clube não encontrado.' };
  if (fromClub.id === userClub.id) return { state, message: '', error: 'Atleta já pertence ao seu clube.' };

  const player = fromClub.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Atleta não encontrado.' };
  if (player.contractYears > 1) {
    return { state, message: '', error: 'Pré-contrato só é permitido no último ano de contrato.' };
  }

  const existing = state.pendingPreContracts ?? [];
  const eligibility = getPreContractEligibility(state, fromClubId, playerId);
  if (!eligibility.allowed) return { state, message: '', error: eligibility.reason };

  const minWage = Math.round(player.weeklyWage * 1.12);
  const agreedWage = Math.max(minWage, Math.round(offeredWeeklyWage ?? minWage));
  if (agreedWage > userClub.weeklyWageBudget * 0.25) {
    return { state, message: '', error: 'Salário exigido ultrapassa o teto individual da folha.' };
  }

  const deal: PreContractDeal = {
    id: `bosman-${player.id}-${state.seasonYear}`,
    playerId: player.id,
    playerName: player.shortName,
    position: player.position,
    overall: player.overall,
    fromClubId: fromClub.id,
    fromClubName: fromClub.shortName,
    toClubId: userClub.id,
    agreedWeeklyWage: agreedWage,
    signedDay: state.currentDay,
    arrivalSeasonYear: state.seasonYear + 1,
    settled: false,
  };

  const newsItem: NewsItem = {
    id: `news-bosman-${player.id}-${state.currentDay}`,
    day: state.currentDay,
    category: 'transferencias',
    title: `Pré-contrato fechado: ${player.shortName} chega grátis em ${state.seasonYear + 1}`,
    body: `${userClub.shortName} aproveitou o fim de vínculo com ${fromClub.shortName} e garantiu ${player.shortName} (OVR ${player.overall}) sem custo de transferência pela Lei Bosman.`,
    read: false,
  };

  return {
    state: {
      ...state,
      pendingPreContracts: [deal, ...existing],
      news: [newsItem, ...state.news].slice(0, 60),
    },
    message: `Pré-contrato assinado com ${player.shortName} (R$ 0 de passe · chegada em ${state.seasonYear + 1}).`,
  };
}

/**
 * Executes pending Bosman Pre-Contracts during season rollover.
 */
export function settleSeasonPreContracts(state: GameState): GameState {
  const pending = (state.pendingPreContracts ?? []).filter(
    (pc) => !pc.settled && pc.arrivalSeasonYear <= state.seasonYear
  );
  if (pending.length === 0) return state;

  let clubs = state.clubs;
  const extraNews: NewsItem[] = [];
  const settledIds = new Set<string>();

  for (const deal of pending) {
    const fromClub = clubs.find((c) => c.id === deal.fromClubId);
    const toClub = clubs.find((c) => c.id === deal.toClubId);
    if (!fromClub || !toClub) continue;
    const player = fromClub.players.find((p) => p.id === deal.playerId);
    if (!player) {
      settledIds.add(deal.id);
      continue;
    }

    const arrivingPlayer: Player = {
      ...player,
      contractYears: 3,
      weeklyWage: deal.agreedWeeklyWage,
      status: 'active',
      transferListed: false,
      morale: Math.min(100, Math.max(72, player.morale + 5)),
    };

    clubs = clubs.map((c) => {
      if (c.id === fromClub.id) {
        return {
          ...c,
          players: c.players.filter((p) => p.id !== player.id),
          startingIds: c.startingIds.filter((id) => id !== player.id),
        };
      }
      if (c.id === toClub.id) {
        return {
          ...c,
          players: [...c.players, arrivingPlayer],
        };
      }
      return c;
    });

    settledIds.add(deal.id);
    extraNews.push({
      id: `news-bosman-arrive-${deal.id}`,
      day: state.currentDay,
      category: 'transferencias',
      title: `Reforço Bosman se apresenta: ${arrivingPlayer.shortName}`,
      body: `Cumprindo o pré-contrato assinado anteriormente, ${arrivingPlayer.shortName} deixou o ${fromClub.shortName} e reforça o ${toClub.shortName} sem custos.`,
      read: false,
    });
  }

  return {
    ...state,
    clubs,
    pendingPreContracts: (state.pendingPreContracts ?? []).map((pc) =>
      settledIds.has(pc.id) ? { ...pc, settled: true } : pc
    ),
    news: extraNews.length > 0 ? [...extraNews, ...state.news].slice(0, 60) : state.news,
  };
}

/**
 * Deterministically checks whether a rival club enters a Bidding War (Guerra de Propostas)
 * when the user bids on a high-profile target (overall >= 75 or young potential >= 81).
 */
export function evaluateBiddingWarEntry(
  state: GameState,
  sellerClubId: string,
  target: Player,
  userOfferAmount: number,
  round: number
): BiddingWarState | null {
  const highDemand = target.overall >= 75 || (target.age <= 22 && target.potential >= 81);
  if (!highDemand || round > 2) return null;

  const roll = (deterministicHash(`bidwar-${target.id}-${state.currentDay}-${round}`) % 100) / 100;
  // ~55% chance on coveted targets for lively CM16/Brasfoot bidding drama
  if (roll > 0.55) return null;

  const rivalCandidates = state.clubs
    .filter(
      (c) =>
        c.id !== state.userClubId &&
        c.id !== sellerClubId &&
        c.budget >= userOfferAmount * 1.08 &&
        c.reputation >= 66
    )
    .sort((a, b) => b.budget - a.budget || a.id.localeCompare(b.id));

  if (rivalCandidates.length === 0) return null;
  const pickIdx = deterministicHash(`rival-${target.id}-${state.seasonYear}`) % Math.min(3, rivalCandidates.length);
  const rival = rivalCandidates[pickIdx];
  const rivalBid = Math.round((userOfferAmount * 1.08) / 50_000) * 50_000;

  return {
    rivalClubId: rival.id,
    rivalClubName: rival.name,
    rivalShortName: rival.shortName,
    rivalBid: Math.max(userOfferAmount + 100_000, rivalBid),
    round,
    status: 'active',
  };
}

/**
 * Signs a player on Loan with a Fixed Buy Option (Empréstimo com Opção de Compra).
 */
export function signLoanWithBuyOption(
  state: GameState,
  fromClubId: string,
  playerId: string,
  options?: LoanRequestOptions
): { state: GameState; message: string; error?: string } {
  const blocked = getCareerBlockReason(state);
  if (blocked) return { state, message: '', error: blocked };
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const fromClub = state.clubs.find((c) => c.id === fromClubId);
  if (!userClub || !fromClub) return { state, message: '', error: 'Clube não encontrado.' };
  if (fromClub.id === userClub.id) return { state, message: '', error: 'Atleta já pertence ao seu clube.' };

  const player = fromClub.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Atleta não encontrado.' };
  const evaluation = evaluateLoanRequest(state, fromClubId, playerId, options);
  if (!evaluation.allowed) return { state, message: '', error: evaluation.reason };
  const { loanFee, buyOptionFee, weeks } = evaluation;

  const loanedPlayer: Player = {
    ...player,
    status: 'active',
    loanedOut: false,
    loanListed: false,
    transferListed: false,
    morale: Math.min(100, Math.max(70, player.morale + 4)),
  };

  const agreement: LoanAgreement = {
    id: `loan-opt-${player.id}-${state.seasonYear}-${state.currentDay}`,
    playerId: player.id,
    playerName: player.shortName,
    fromClubId: fromClub.id,
    toClubId: userClub.id,
    toClubShort: userClub.shortName,
    weeksRemaining: weeks,
    feeReceived: loanFee,
    buyOptionFee,
    buyOptionExercised: false,
  };

  const newUserBudget = userClub.budget - loanFee;
  const finEntry: FinanceEntry = {
    id: `fin-loan-in-${player.id}-${state.currentDay}`,
    day: state.currentDay,
    label: `Empréstimo c/ opção: ${player.shortName} (${fromClub.shortName})`,
    amount: -loanFee,
    clubId: userClub.id,
    balanceAfter: newUserBudget,
    category: 'transferencia',
  };

  const newsItem: NewsItem = {
    id: `news-loan-opt-${player.id}-${state.currentDay}`,
    day: state.currentDay,
    category: 'transferencias',
    title: `${userClub.shortName} fecha empréstimo de ${player.shortName} com opção de compra`,
    body: `${player.shortName} chega do ${fromClub.shortName} por empréstimo com opção de compra fixada em R$ ${(buyOptionFee / 1_000_000).toFixed(2)}M.`,
    read: false,
  };

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) => {
      if (c.id === fromClub.id) {
        const remaining = c.players.filter((p) => p.id !== player.id);
        return {
          ...c,
          budget: c.budget + loanFee,
          players: remaining,
          startingIds: c.startingIds.includes(player.id)
            ? pickBestLineup(remaining, c.formation, c.customSlots)
            : c.startingIds,
        };
      }
      if (c.id === userClub.id) {
        return {
          ...c,
          budget: newUserBudget,
          players: [...c.players, loanedPlayer],
        };
      }
      return c;
    }),
    loans: [agreement, ...(state.loans ?? [])],
    finances: [finEntry, ...state.finances].slice(0, 80),
    news: [newsItem, ...state.news].slice(0, 60),
  };

  return {
    state: nextState,
    message: `Empréstimo fechado! ${player.shortName} chegou com opção de compra fixada em R$ ${(buyOptionFee / 1_000_000).toFixed(2)}M.`,
  };
}

/**
 * Exercises an active Loan Buy Option, converting the loaned player into a permanent signing.
 */
export function exerciseLoanBuyOption(
  state: GameState,
  loanId: string
): { state: GameState; message: string; error?: string } {
  const blocked = getCareerBlockReason(state);
  if (blocked) return { state, message: '', error: blocked };
  const loans = state.loans ?? [];
  const loan = loans.find((l) => l.id === loanId);
  if (!loan) return { state, message: '', error: 'Empréstimo não encontrado.' };
  if (loan.toClubId !== state.userClubId) {
    return { state, message: '', error: 'Apenas empréstimos recebidos podem ter opção exercida.' };
  }
  if (!loan.buyOptionFee || loan.buyOptionFee <= 0) {
    return { state, message: '', error: 'Este empréstimo não possui opção de compra fixada.' };
  }
  if (loan.buyOptionExercised) {
    return { state, message: '', error: 'Opção de compra já exercida.' };
  }

  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  if (!userClub) return { state, message: '', error: 'Clube não encontrado.' };
  if (userClub.budget < loan.buyOptionFee) {
    return { state, message: '', error: 'Caixa insuficiente para exercer a opção de compra.' };
  }

  const loanee = userClub.players.find((p) => p.id === loan.playerId);
  if (!loanee) return { state, message: '', error: 'O atleta emprestado não está mais no elenco.' };
  const settlement = settleSellOnTransfer({
    player: loanee,
    sellerClubId: loan.fromClubId,
    buyerClubId: userClub.id,
    transferFee: loan.buyOptionFee,
    transferId: `${makeTransferSettlementId(state.currentDay, loanee.id, loan.fromClubId, userClub.id)}:${state.seasonYear}`,
    day: state.currentDay,
    clubs: state.clubs,
    finances: state.finances,
  });
  const settledBudget = settlement.clubs.find((c) => c.id === userClub.id)!.budget;
  const newUserBudget = settledBudget - loan.buyOptionFee;
  const finEntry: FinanceEntry = {
    id: `fin-loan-buy-${loan.playerId}-${state.currentDay}`,
    day: state.currentDay,
    label: `Compra definitiva (opção): ${loan.playerName}`,
    amount: -loan.buyOptionFee,
    clubId: userClub.id,
    balanceAfter: newUserBudget,
    category: 'transferencia',
  };

  const newsItem: NewsItem = {
    id: `news-loan-buy-${loan.playerId}-${state.currentDay}`,
    day: state.currentDay,
    category: 'transferencias',
    title: `${userClub.shortName} exerce opção e compra ${loan.playerName} em definitivo`,
    body: `Diretoria ativou a cláusula de R$ ${(loan.buyOptionFee / 1_000_000).toFixed(2)}M e garantiu ${loan.playerName} por 4 temporadas.`,
    read: false,
  };

  const nextState: GameState = {
    ...state,
    clubs: settlement.clubs.map((c) => {
      if (c.id === userClub.id) {
        return {
          ...c,
          budget: newUserBudget,
          players: c.players.map((p) =>
            p.id === loan.playerId
              ? { ...settlement.player, loanedOut: false, contractYears: 4, morale: Math.min(100, p.morale + 8) }
              : p
          ),
        };
      }
      if (c.id === loan.fromClubId) {
        return {
          ...c,
          budget: c.budget + loan.buyOptionFee!,
        };
      }
      return c;
    }),
    // Remove loan so it won't auto-return player to original club!
    loans: loans.filter((l) => l.id !== loan.id),
    finances: [finEntry, ...settlement.finances].slice(0, 80),
    news: [newsItem, ...state.news].slice(0, 60),
  };

  return {
    state: nextState,
    message: `Opção exercida! ${loan.playerName} agora é atleta definitivo do ${userClub.shortName}.`,
  };
}
