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
import { appendWorldMemory, recordPlayerTransferHistory } from './historyEngine';
import {
  computeRealisticMarketValue,
  computeRealisticWeeklyWage,
  evaluateInternationalSigningRealism,
  evaluateRivalryTransferFriction,
} from './marketDealsEngine';
import { pickBestLineup } from './worldGenerator';

export interface BosmanTarget {
  clubId: string;
  clubName: string;
  clubShort: string;
  player: Player;
  minWeeklyWage: number;
  alreadySignedByUser: boolean;
}

export interface LoanOptionEvaluation {
  accepted: boolean;
  minLoanFee: number;
  minBuyOptionFee: number;
  reason: string;
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function removePlayerFromClubWithLineupRepair(club: Club, playerId: string): Club {
  const remaining = club.players.filter((p) => p.id !== playerId);
  if (remaining.length === club.players.length) return club;

  const startingIds = club.startingIds.includes(playerId)
    ? pickBestLineup(remaining, club.formation, club.customSlots)
    : club.startingIds.filter((id) => id !== playerId);
  const validIds = new Set(remaining.map((p) => p.id));
  const fallback = startingIds[0] ?? remaining[0]?.id ?? null;

  return {
    ...club,
    players: remaining,
    startingIds,
    captainId: club.captainId && validIds.has(club.captainId) ? club.captainId : fallback,
    penaltyTakerId:
      club.penaltyTakerId && validIds.has(club.penaltyTakerId) ? club.penaltyTakerId : fallback,
    freeKickTakerId:
      club.freeKickTakerId && validIds.has(club.freeKickTakerId) ? club.freeKickTakerId : fallback,
    cornerTakerId:
      club.cornerTakerId && validIds.has(club.cornerTakerId) ? club.cornerTakerId : fallback,
  };
}

/**
 * Lists eligible Bosman / Pre-Contract targets across rival clubs (contractYears <= 1, age >= 21).
 */
export function listBosmanTargets(state: GameState, limit = 18): BosmanTarget[] {
  const signedIds = new Set(
    (state.pendingPreContracts ?? []).filter((pc) => !pc.settled).map((pc) => pc.playerId)
  );
  const loanedIds = new Set((state.loans ?? []).map((l) => l.playerId));
  const targets: BosmanTarget[] = [];

  for (const club of state.clubs) {
    if (club.id === state.userClubId) continue;
    for (const p of club.players) {
      if (p.status !== 'active' && p.status !== 'transfer_listed') continue;
      if (p.contractYears > 1) continue;
      if (p.age < 21) continue;
      if (loanedIds.has(p.id)) continue;
      const realisticWage = computeRealisticWeeklyWage({
        overall: p.overall,
        age: p.age,
        marketValue: p.marketValue,
        isYouth: p.isYouthProspect,
      });
      const baseWage = Math.max(p.weeklyWage, realisticWage);
      targets.push({
        clubId: club.id,
        clubName: club.name,
        clubShort: club.shortName,
        player: p,
        minWeeklyWage: Math.round(baseWage * 1.12),
        alreadySignedByUser: signedIds.has(p.id),
      });
    }
  }

  return targets
    .sort((a, b) => b.player.overall - a.player.overall || a.player.id.localeCompare(b.player.id))
    .slice(0, limit);
}

/**
 * Lists user's own players in their final contract year (<= 1) who are at risk of rival Bosman pre-contracts.
 */
export function listUserExpiringPlayers(state: GameState): Player[] {
  const club = state.clubs.find((c) => c.id === state.userClubId);
  if (!club) return [];
  return club.players
    .filter((p) => p.contractYears <= 1)
    .sort((a, b) => a.contractYears - b.contractYears || b.overall - a.overall || a.id.localeCompare(b.id));
}

/**
 * Lists players whose contract has already reached 0 years remaining (expired / awaiting renewal or free exit).
 */
export function listExpiredContractPlayers(state: GameState, clubId = state.userClubId): Player[] {
  const club = state.clubs.find((c) => c.id === clubId);
  if (!club) return [];
  return club.players
    .filter((p) => p.contractYears <= 0)
    .sort((a, b) => b.overall - a.overall || a.id.localeCompare(b.id));
}

/**
 * Releases players with expired contracts (contractYears <= 0) who have no renewal,
 * no unsettled Bosman pre-contract, and no active loan, moving them to freeAgents
 * while keeping every club's lineup and squad minimum (>= 11) intact.
 */
export function releaseExpiredContracts(
  state: GameState,
  options?: { clubId?: string }
): {
  state: GameState;
  released: Array<{ playerId: string; playerName: string; clubId: string; clubName: string }>;
} {
  const pendingBosmanIds = new Set(
    (state.pendingPreContracts ?? []).filter((pc) => !pc.settled).map((pc) => pc.playerId)
  );
  const activeLoanPlayerIds = new Set((state.loans ?? []).map((l) => l.playerId));
  const existingFreeIds = new Set(state.freeAgents.map((fa) => fa.id));

  const released: Array<{ playerId: string; playerName: string; clubId: string; clubName: string }> = [];
  const newlyFree: Player[] = [];
  let nextPlayerHistory = state.playerHistory;
  const extraNews: NewsItem[] = [];

  const nextClubs = state.clubs.map((club) => {
    if (options?.clubId && club.id !== options.clubId) return club;
    let working = club;
    const expiredCandidates = working.players.filter(
      (p) =>
        p.contractYears <= 0 &&
        !pendingBosmanIds.has(p.id) &&
        !activeLoanPlayerIds.has(p.id)
    );
    if (expiredCandidates.length === 0) return club;

    for (const player of expiredCandidates) {
      if (working.players.length <= 11) break;
      working = removePlayerFromClubWithLineupRepair(working, player.id);
      if (!existingFreeIds.has(player.id)) {
        existingFreeIds.add(player.id);
        newlyFree.push({
          ...player,
          contractYears: 0,
          status: 'free_agent',
          transferListed: false,
          loanListed: false,
          loanedOut: false,
        });
      }
      released.push({
        playerId: player.id,
        playerName: player.name,
        clubId: club.id,
        clubName: club.name,
      });
      nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
        player,
        season: state.seasonYear,
        day: state.currentDay,
        fromClub: club.name,
        toClub: 'Agente Livre',
        fee: 0,
        kind: 'free',
      });
      if (club.id === state.userClubId) {
        extraNews.unshift({
          id: `news-contract-free-${state.seasonYear}-d${state.currentDay}-${player.id}`,
          day: state.currentDay,
          category: 'transferencias',
          title: `Fim de contrato: ${player.shortName} deixa o ${club.shortName} livre`,
          body: `Sem acordo de renovação após o término do vínculo, ${player.name} ficou livre no mercado de agentes livres.`,
          read: false,
        });
      }
    }
    return working;
  });

  if (released.length === 0) {
    return { state, released: [] };
  }

  return {
    state: {
      ...state,
      clubs: nextClubs,
      freeAgents: [...newlyFree, ...state.freeAgents],
      playerHistory: nextPlayerHistory,
      news: extraNews.length > 0 ? [...extraNews, ...state.news].slice(0, 60) : state.news,
    },
    released,
  };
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
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const fromClub = state.clubs.find((c) => c.id === fromClubId);
  if (!userClub || !fromClub) return { state, message: '', error: 'Clube não encontrado.' };
  if (fromClub.id === userClub.id) return { state, message: '', error: 'Atleta já pertence ao seu clube.' };

  const player = fromClub.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Atleta não encontrado.' };
  if (player.contractYears > 1) {
    return { state, message: '', error: 'Pré-contrato só é permitido no último ano de contrato.' };
  }
  if ((state.loans ?? []).some((l) => l.playerId === playerId)) {
    return { state, message: '', error: `${player.shortName} está em empréstimo ativo e não pode assinar pré-contrato agora.` };
  }

  const existing = state.pendingPreContracts ?? [];
  if (existing.some((pc) => pc.playerId === playerId && !pc.settled)) {
    return { state, message: '', error: `${player.shortName} já tem pré-contrato assinado.` };
  }

  const realismCheck = evaluateInternationalSigningRealism({
    buyerClub: userClub,
    targetPlayer: player,
    sellerClub: fromClub,
    trophies: state.trophies,
  });
  if (!realismCheck.allowed) {
    return {
      state,
      message: '',
      error: realismCheck.reason ?? `${player.shortName} exige clube de maior projeção para assinar pré-contrato.`,
    };
  }

  const rivalryCheck = evaluateRivalryTransferFriction({
    buyerClub: userClub,
    sellerClub: fromClub,
    player,
    dealKind: 'bosman',
  });
  if (!rivalryCheck.allowed) {
    return {
      state,
      message: '',
      error: rivalryCheck.reason ?? `${player.shortName} recusou trocar diretamente para o arquirrival.`,
    };
  }

  const realisticWage = computeRealisticWeeklyWage({
    overall: player.overall,
    age: player.age,
    marketValue: player.marketValue,
    isYouth: player.isYouthProspect,
  });
  const baseWage = Math.max(player.weeklyWage, realisticWage);
  const minWage = Math.round(baseWage * 1.12 * rivalryCheck.wageMultiplier);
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
 * Safely resolves players whether still in `fromClub` or already released to `freeAgents`,
 * repairs `fromClub`'s lineup, prevents duplicates, and records transfer history.
 */
export function settleSeasonPreContracts(state: GameState): GameState {
  const pending = (state.pendingPreContracts ?? []).filter(
    (pc) => !pc.settled && pc.arrivalSeasonYear <= state.seasonYear
  );
  if (pending.length === 0) return state;

  let clubs = state.clubs;
  let freeAgents = state.freeAgents;
  let nextPlayerHistory = state.playerHistory;
  let nextWorldMemory = state.worldMemory;
  const extraNews: NewsItem[] = [];
  const settledIds = new Set<string>();

  for (const deal of pending) {
    const fromClub = clubs.find((c) => c.id === deal.fromClubId);
    const toClub = clubs.find((c) => c.id === deal.toClubId);
    if (!toClub) continue;

    // Avoid duplicating if player already arrived
    if (toClub.players.some((p) => p.id === deal.playerId)) {
      settledIds.add(deal.id);
      continue;
    }

    let player = fromClub?.players.find((p) => p.id === deal.playerId);
    let fromFreeAgents = false;
    if (!player) {
      player = freeAgents.find((p) => p.id === deal.playerId);
      fromFreeAgents = Boolean(player);
    }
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
      loanListed: false,
      loanedOut: false,
      morale: Math.min(100, Math.max(72, player.morale + 5)),
    };

    if (fromFreeAgents) {
      freeAgents = freeAgents.filter((p) => p.id !== player!.id);
    }

    clubs = clubs.map((c) => {
      if (fromClub && c.id === fromClub.id) {
        return removePlayerFromClubWithLineupRepair(c, player!.id);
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
    nextPlayerHistory = recordPlayerTransferHistory(nextPlayerHistory, {
      player: arrivingPlayer,
      season: state.seasonYear,
      day: state.currentDay,
      fromClub: fromClub?.name ?? deal.fromClubName,
      toClub: toClub.name,
      fee: 0,
      kind: 'free',
    });
    nextWorldMemory = appendWorldMemory(nextWorldMemory, {
      id: `mem-bosman-${deal.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'transfer',
      clubId: toClub.id,
      playerId: arrivingPlayer.id,
      summary: `${arrivingPlayer.name} chegou sem custos ao ${toClub.shortName} via pré-contrato Bosman.`,
    });
    extraNews.push({
      id: `news-bosman-arrive-${deal.id}`,
      day: state.currentDay,
      category: 'transferencias',
      title: `Reforço Bosman se apresenta: ${arrivingPlayer.shortName}`,
      body: `Cumprindo o pré-contrato assinado anteriormente, ${arrivingPlayer.shortName} deixou o ${fromClub?.shortName ?? deal.fromClubName} e reforça o ${toClub.shortName} sem custos.`,
      read: false,
    });
  }

  return {
    ...state,
    clubs,
    freeAgents,
    playerHistory: nextPlayerHistory,
    worldMemory: nextWorldMemory,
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

  const minRepForTarget = Math.max(66, target.overall - 10);
  const cashRivals = state.clubs.filter(
    (c) =>
      c.id !== state.userClubId &&
      c.id !== sellerClubId &&
      c.budget >= userOfferAmount * 1.08 &&
      c.reputation >= minRepForTarget
  );
  // Top-tier rivals can compete via structured financing (entrada + parcelas) when cash covers >= 55%
  const rivalCandidates = (
    cashRivals.length > 0
      ? cashRivals
      : state.clubs.filter(
          (c) =>
            c.id !== state.userClubId &&
            c.id !== sellerClubId &&
            c.reputation >= Math.max(76, minRepForTarget) &&
            c.budget >= userOfferAmount * 0.55
        )
  ).sort((a, b) => b.budget - a.budget || a.id.localeCompare(b.id));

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
 * Evaluates whether the owning club consents to a Loan with Fixed Buy Option proposal,
 * factoring starter importance, listing status, loan fee, buy option valuation, and duration.
 */
export function evaluateLoanWithBuyOptionProposal(
  fromClub: Club,
  player: Player,
  terms: { loanFee: number; buyOptionFee: number; weeks: number },
  buyerClub?: Club
): LoanOptionEvaluation {
  const avgOverall =
    fromClub.players.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, fromClub.players.length);
  const isListed = Boolean(player.loanListed || player.transferListed);
  const isKeyStarter =
    fromClub.startingIds.includes(player.id) &&
    !isListed &&
    (player.importance === 'Pilar' || player.overall >= avgOverall + 3);

  const rivalry = buyerClub
    ? evaluateRivalryTransferFriction({
        buyerClub,
        sellerClub: fromClub,
        player,
        dealKind: 'loan',
      })
    : null;

  const effectiveMarketValue = Math.max(
    player.marketValue,
    computeRealisticMarketValue({
      overall: player.overall,
      age: player.age,
      potential: player.potential,
      isYouth: player.isYouthProspect,
    })
  );
  const rivalryMult = rivalry ? rivalry.askingMultiplier : 1;

  const loanFactor = isKeyStarter ? 0.18 : isListed ? 0.06 : 0.10;
  const buyFactor = isKeyStarter ? 1.25 : player.transferListed ? 0.85 : 1.0;

  const minLoanFee = Math.max(
    100_000,
    Math.round((effectiveMarketValue * loanFactor * rivalryMult) / 25_000) * 25_000
  );
  const minBuyOptionFee = Math.max(
    250_000,
    Math.round((effectiveMarketValue * buyFactor * rivalryMult) / 50_000) * 50_000
  );

  if (rivalry && !rivalry.allowed) {
    return {
      accepted: false,
      minLoanFee,
      minBuyOptionFee,
      reason:
        rivalry.reason ??
        `${fromClub.shortName} recusou emprestar ${player.shortName} ao rival direto.`,
    };
  }

  if (terms.weeks < 8 || terms.weeks > 44) {
    return {
      accepted: false,
      minLoanFee,
      minBuyOptionFee,
      reason: `${fromClub.shortName} recusou o prazo proposto (${terms.weeks} semanas; aceito entre 8 e 44 semanas).`,
    };
  }
  if (terms.loanFee < minLoanFee) {
    return {
      accepted: false,
      minLoanFee,
      minBuyOptionFee,
      reason: `${fromClub.shortName} recusou a taxa de empréstimo para ${player.shortName} (mínimo exigido: R$ ${(minLoanFee / 1_000_000).toFixed(2)}M).`,
    };
  }
  if (terms.buyOptionFee < minBuyOptionFee) {
    return {
      accepted: false,
      minLoanFee,
      minBuyOptionFee,
      reason: isKeyStarter
        ? `${fromClub.shortName} recusou liberar titular-chave ${player.shortName} com opção de compra abaixo de R$ ${(minBuyOptionFee / 1_000_000).toFixed(2)}M.`
        : `${fromClub.shortName} recusou o valor da opção de compra para ${player.shortName} (mínimo exigido: R$ ${(minBuyOptionFee / 1_000_000).toFixed(2)}M).`,
    };
  }

  return {
    accepted: true,
    minLoanFee,
    minBuyOptionFee,
    reason: `${fromClub.shortName} aceitou o empréstimo de ${player.shortName} com opção fixada em R$ ${(terms.buyOptionFee / 1_000_000).toFixed(2)}M.`,
  };
}

/**
 * Signs a player on Loan with a Fixed Buy Option (Empréstimo com Opção de Compra)
 * after owning-club evaluation and contractual deadline registration.
 */
export function signLoanWithBuyOption(
  state: GameState,
  fromClubId: string,
  playerId: string,
  options?: { loanFee?: number; buyOptionFee?: number; weeks?: number; buyOptionDeadlineDay?: number }
): { state: GameState; message: string; error?: string } {
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const fromClub = state.clubs.find((c) => c.id === fromClubId);
  if (!userClub || !fromClub) return { state, message: '', error: 'Clube não encontrado.' };
  if (fromClub.id === userClub.id) return { state, message: '', error: 'Atleta já pertence ao seu clube.' };

  const player = fromClub.players.find((p) => p.id === playerId);
  if (!player) return { state, message: '', error: 'Atleta não encontrado.' };
  if (player.contractYears <= 0) {
    return { state, message: '', error: `${player.shortName} está com contrato encerrado e não pode ser emprestado.` };
  }
  if ((state.loans ?? []).some((l) => l.playerId === player.id)) {
    return { state, message: '', error: `${player.shortName} já possui um empréstimo ativo.` };
  }
  if ((state.pendingPreContracts ?? []).some((pc) => pc.playerId === player.id && !pc.settled)) {
    return { state, message: '', error: `${player.shortName} já tem pré-contrato assinado com outro clube.` };
  }
  if (fromClub.players.length <= 16) {
    return { state, message: '', error: `${fromClub.shortName} não pode emprestar com elenco reduzido.` };
  }
  if (userClub.players.length >= 35) {
    return { state, message: '', error: 'Seu elenco atingiu o limite máximo de 35 atletas.' };
  }

  const realismCheck = evaluateInternationalSigningRealism({
    buyerClub: userClub,
    targetPlayer: player,
    sellerClub: fromClub,
    trophies: state.trophies,
  });
  if (!realismCheck.allowed) {
    return {
      state,
      message: '',
      error: realismCheck.reason ?? `${player.shortName} exige clube de maior projeção para aceitar o empréstimo.`,
    };
  }

  const effectiveMarketValue = Math.max(
    player.marketValue,
    computeRealisticMarketValue({
      overall: player.overall,
      age: player.age,
      potential: player.potential,
      isYouth: player.isYouthProspect,
    })
  );
  const loanFee =
    options?.loanFee !== undefined
      ? Math.max(0, Math.round(options.loanFee))
      : Math.max(100_000, Math.round((effectiveMarketValue * 0.14) / 25_000) * 25_000);
  const buyOptionFee =
    options?.buyOptionFee !== undefined
      ? Math.max(0, Math.round(options.buyOptionFee))
      : Math.max(250_000, Math.round((effectiveMarketValue * 1.15) / 50_000) * 50_000);
  const weeks = Math.round(options?.weeks ?? 26);

  const evaluation = evaluateLoanWithBuyOptionProposal(
    fromClub,
    player,
    {
      loanFee,
      buyOptionFee,
      weeks,
    },
    userClub
  );
  if (!evaluation.accepted) {
    return { state, message: '', error: evaluation.reason };
  }

  if (userClub.budget < loanFee) {
    return { state, message: '', error: 'Caixa insuficiente para a taxa de empréstimo.' };
  }

  const buyOptionDeadlineDay =
    options?.buyOptionDeadlineDay !== undefined
      ? Math.max(state.currentDay, Math.round(options.buyOptionDeadlineDay))
      : state.currentDay + weeks * 7;

  const loanedPlayer: Player = {
    ...player,
    status: 'active',
    loanedOut: false,
    loanListed: false,
    transferListed: false,
    morale: Math.min(100, Math.max(70, player.morale + 4)),
  };

  const agreement: LoanAgreement = {
    id: `loan-opt-${player.id}-${state.currentDay}`,
    playerId: player.id,
    playerName: player.shortName,
    fromClubId: fromClub.id,
    toClubId: userClub.id,
    toClubShort: userClub.shortName,
    weeksRemaining: weeks,
    feeReceived: loanFee,
    buyOptionFee,
    buyOptionExercised: false,
    startDay: state.currentDay,
    buyOptionDeadlineDay,
    buyOptionStatus: 'available',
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
    body: `${player.shortName} chega do ${fromClub.shortName} por ${weeks} semanas com opção de compra fixada em R$ ${(buyOptionFee / 1_000_000).toFixed(2)}M (prazo até o dia ${buyOptionDeadlineDay}).`,
    read: false,
  };

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) => {
      if (c.id === fromClub.id) {
        const cleaned = removePlayerFromClubWithLineupRepair(c, player.id);
        return {
          ...cleaned,
          budget: cleaned.budget + loanFee,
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
    playerHistory: recordPlayerTransferHistory(state.playerHistory, {
      player: loanedPlayer,
      season: state.seasonYear,
      day: state.currentDay,
      fromClub: fromClub.name,
      toClub: userClub.name,
      fee: loanFee,
      kind: 'loan',
    }),
    finances: [finEntry, ...state.finances].slice(0, 80),
    news: [newsItem, ...state.news].slice(0, 60),
  };

  return {
    state: nextState,
    message: `Empréstimo fechado! ${player.shortName} chegou com opção de compra fixada em R$ ${(buyOptionFee / 1_000_000).toFixed(2)}M até o dia ${buyOptionDeadlineDay}.`,
  };
}

/**
 * Explicitly declines the buy option on an active received loan; the athlete remains
 * on loan until expiry and returns cleanly to the owning club without purchase.
 */
export function declineLoanBuyOption(
  state: GameState,
  loanId: string
): { state: GameState; message: string; error?: string } {
  const loans = state.loans ?? [];
  const loan = loans.find((l) => l.id === loanId);
  if (!loan) return { state, message: '', error: 'Empréstimo não encontrado.' };
  if (loan.toClubId !== state.userClubId) {
    return { state, message: '', error: 'Apenas empréstimos recebidos possuem opção gerenciável.' };
  }
  if (!loan.buyOptionFee || loan.buyOptionFee <= 0) {
    return { state, message: '', error: 'Este empréstimo não possui opção de compra.' };
  }
  if (loan.buyOptionExercised) {
    return { state, message: '', error: 'Opção de compra já foi exercida.' };
  }

  const nextLoans = loans.map((l) =>
    l.id === loan.id ? { ...l, buyOptionStatus: 'declined' as const } : l
  );
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const newsItem: NewsItem = {
    id: `news-loan-decline-${loan.playerId}-${state.currentDay}`,
    day: state.currentDay,
    category: 'transferencias',
    title: `${userClub?.shortName ?? 'Clube'} não exercerá opção de compra por ${loan.playerName}`,
    body: `${loan.playerName} seguirá até o fim do empréstimo (${loan.weeksRemaining} sem.) e retornará ao clube detentor.`,
    read: false,
  };

  return {
    state: {
      ...state,
      loans: nextLoans,
      news: [newsItem, ...state.news].slice(0, 60),
    },
    message: `Opção de compra por ${loan.playerName} recusada; atleta retornará ao clube de origem ao fim do empréstimo.`,
  };
}

/**
 * Exercises an active Loan Buy Option within its contractual deadline, converting
 * the loaned player into a permanent signing and recording the transfer in state history.
 */
export function exerciseLoanBuyOption(
  state: GameState,
  loanId: string
): { state: GameState; message: string; error?: string } {
  const loans = state.loans ?? [];
  const loan = loans.find((l) => l.id === loanId);
  if (!loan) return { state, message: '', error: 'Empréstimo não encontrado.' };
  if (loan.toClubId !== state.userClubId) {
    return { state, message: '', error: 'Apenas empréstimos recebidos podem ter opção exercida.' };
  }
  if (!loan.buyOptionFee || loan.buyOptionFee <= 0) {
    return { state, message: '', error: 'Este empréstimo não possui opção de compra fixada.' };
  }
  if (loan.buyOptionExercised || loan.buyOptionStatus === 'exercised') {
    return { state, message: '', error: 'Opção de compra já exercida.' };
  }
  if (loan.buyOptionStatus === 'declined') {
    return { state, message: '', error: 'Opção de compra foi recusada anteriormente.' };
  }
  if (
    loan.buyOptionStatus === 'expired' ||
    loan.weeksRemaining <= 0 ||
    (loan.buyOptionDeadlineDay !== undefined && state.currentDay > loan.buyOptionDeadlineDay)
  ) {
    return { state, message: '', error: 'Prazo da opção de compra expirou.' };
  }

  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const fromClub = state.clubs.find((c) => c.id === loan.fromClubId);
  if (!userClub || !fromClub) return { state, message: '', error: 'Clube não encontrado.' };

  const loanedPlayer = userClub.players.find((p) => p.id === loan.playerId);
  if (!loanedPlayer) {
    return { state, message: '', error: 'Atleta emprestado não encontrado no elenco atual.' };
  }
  if (userClub.budget < loan.buyOptionFee) {
    return { state, message: '', error: 'Caixa insuficiente para exercer a opção de compra.' };
  }

  const newUserBudget = userClub.budget - loan.buyOptionFee;
  const finEntry: FinanceEntry = {
    id: `fin-loan-buy-${loan.playerId}-${state.currentDay}`,
    day: state.currentDay,
    label: `Compra definitiva (opção): ${loan.playerName}`,
    amount: -loan.buyOptionFee,
    clubId: userClub.id,
    balanceAfter: newUserBudget,
    sourceRef: loan.id,
    category: 'transferencia',
  };

  const newsItem: NewsItem = {
    id: `news-loan-buy-${loan.playerId}-${state.currentDay}`,
    day: state.currentDay,
    category: 'transferencias',
    title: `${userClub.shortName} exerce opção e compra ${loan.playerName} em definitivo`,
    body: `Diretoria ativou a cláusula de R$ ${(loan.buyOptionFee / 1_000_000).toFixed(2)}M junto ao ${fromClub.shortName} e garantiu ${loan.playerName} por 4 temporadas.`,
    read: false,
  };

  const permanentPlayer: Player = {
    ...loanedPlayer,
    contractYears: 4,
    loanedOut: false,
    loanListed: false,
    status: 'active',
    morale: Math.min(100, loanedPlayer.morale + 8),
  };

  const nextState: GameState = {
    ...state,
    clubs: state.clubs.map((c) => {
      if (c.id === userClub.id) {
        return {
          ...c,
          budget: newUserBudget,
          players: c.players.map((p) => (p.id === loan.playerId ? permanentPlayer : p)),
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
    // Remove loan so processLoanCycle will never return player to original club
    loans: loans.filter((l) => l.id !== loan.id),
    playerHistory: recordPlayerTransferHistory(state.playerHistory, {
      player: permanentPlayer,
      season: state.seasonYear,
      day: state.currentDay,
      fromClub: fromClub.name,
      toClub: userClub.name,
      fee: loan.buyOptionFee,
      kind: 'transfer',
    }),
    worldMemory: appendWorldMemory(state.worldMemory, {
      id: `mem-loan-buy-${loan.id}`,
      day: state.currentDay,
      season: state.seasonYear,
      kind: 'transfer',
      clubId: userClub.id,
      playerId: permanentPlayer.id,
      summary: `${userClub.shortName} exerceu opção de compra e contratou ${permanentPlayer.name} em definitivo do ${fromClub.shortName}.`,
    }),
    finances: [finEntry, ...state.finances].slice(0, 80),
    news: [newsItem, ...state.news].slice(0, 60),
  };

  return {
    state: nextState,
    message: `Opção exercida! ${loan.playerName} agora é atleta definitivo do ${userClub.shortName}.`,
  };
}
