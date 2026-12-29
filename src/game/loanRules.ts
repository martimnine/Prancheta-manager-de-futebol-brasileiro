import { evaluateTransferNegotiation } from '../sim/market/negotiation';
import type { SimClub, SimPlayer } from '../sim/types';
import { getCareerBlockReason } from './coachEmployment';
import { transferWindowClosedError } from './marketDealsEngine';
import { computeStandings } from './matchEngine';
import { evaluateClubPrestigeForSigning } from './signingPrestige';
import type { Club, GameState, LoanAgreement, Player } from './types';

export const MAX_PRE_CONTRACTS_PER_SEASON = 3;
export const MAX_INCOMING_LOANS = 5;
/** Diferença de reputação tolerada antes de o atleta recusar um pré-contrato. */
const PRE_CONTRACT_REPUTATION_GAP = 10;

export interface LoanRequestOptions {
  loanFee?: number;
  buyOptionFee?: number;
  weeks?: number;
}

export interface LoanRequestEvaluation {
  allowed: boolean;
  reason?: string;
  loanFee: number;
  buyOptionFee: number;
  weeks: number;
  /** Menores valores que o clube dono aceita. */
  minLoanFee: number;
  minBuyOptionFee: number;
}

export function findActiveLoan(state: Pick<GameState, 'loans'>, playerId: string): LoanAgreement | undefined {
  return (state.loans ?? []).find((l) => l.playerId === playerId && !l.buyOptionExercised);
}

/** Motivo que impede vender, trocar ou reemprestar um atleta emprestado. */
export function getLoanTransferBlock(state: Pick<GameState, 'loans'>, playerId: string | null | undefined): string | null {
  if (!playerId) return null;
  const loan = findActiveLoan(state, playerId);
  return loan
    ? `${loan.playerName} está emprestado e não pode ser negociado até o fim do empréstimo${loan.buyOptionFee ? ' ou o exercício da opção de compra' : ''}.`
    : null;
}

export function canTransferPlayer(state: GameState, playerId: string): { allowed: boolean; reason?: string } {
  const reason = getCareerBlockReason(state) ?? getLoanTransferBlock(state, playerId);
  return reason ? { allowed: false, reason } : { allowed: true };
}

function hasPendingPreContract(state: GameState, playerId: string): boolean {
  return (state.pendingPreContracts ?? []).some((d) => !d.settled && d.playerId === playerId);
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;
const ceilTo = (value: number, step: number) => Math.ceil(value / step) * step;
const finiteOr = (value: number | undefined, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const brl = (value: number) => `R$ ${Math.round(value).toLocaleString('pt-BR')}`;

function isUntouchable(owner: Club, player: Player): boolean {
  if (player.transferListed || player.loanListed || player.importance === 'Fora dos planos') return false;
  if (player.importance === 'Pilar') return true;
  const better = owner.players.filter((p) => p.overall > player.overall).length;
  return better < 3;
}

/** Avalia um pedido de empréstimo com opção de compra sem alterar o estado. */
export function evaluateLoanRequest(
  state: GameState,
  fromClubId: string,
  playerId: string,
  options?: LoanRequestOptions,
): LoanRequestEvaluation {
  const empty = { loanFee: 0, buyOptionFee: 0, weeks: 0, minLoanFee: 0, minBuyOptionFee: 0 };
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const owner = state.clubs.find((c) => c.id === fromClubId);
  const player = owner?.players.find((p) => p.id === playerId);
  if (!userClub || !owner) return { ...empty, allowed: false, reason: 'Clube não encontrado.' };
  if (owner.id === userClub.id) return { ...empty, allowed: false, reason: 'Atleta já pertence ao seu clube.' };
  if (!player) return { ...empty, allowed: false, reason: 'Atleta não encontrado.' };

  const loanFee = Math.max(100_000, roundTo(finiteOr(options?.loanFee, player.marketValue * 0.14), 25_000));
  const buyOptionFee = Math.max(250_000, roundTo(finiteOr(options?.buyOptionFee, player.marketValue * 1.15), 50_000));
  const weeks = Math.max(12, Math.min(40, Math.round(finiteOr(options?.weeks, 26))));

  const standings = computeStandings(state.clubs, state.fixtures, userClub.leagueId, state.competitions);
  const buyerRank = standings.findIndex((s) => s.clubId === userClub.id) + 1 || 10;
  const negotiate = (offerAmount: number) =>
    evaluateTransferNegotiation({
      // A opção é paga depois; o caixa exigido agora é só o da taxa.
      buyerClub: { ...userClub, budget: Math.max(userClub.budget, offerAmount) } as unknown as SimClub,
      buyerRank,
      sellerClub: owner as unknown as SimClub,
      player: player as unknown as SimPlayer,
      offerAmount,
      promisedRole: 'Titular',
      round: 1,
    });
  const negotiation = negotiate(buyOptionFee);
  const minBuyOptionFee = Math.max(250_000, ceilTo(negotiation.value.sellerMinPrice, 50_000));
  const minLoanFee = Math.max(100_000, ceilTo(player.marketValue * 0.1, 25_000));
  const terms = { loanFee, buyOptionFee, weeks, minLoanFee, minBuyOptionFee };
  const deny = (reason: string): LoanRequestEvaluation => ({ ...terms, allowed: false, reason });

  const blocked =
    getCareerBlockReason(state) ?? transferWindowClosedError(state.currentDay) ?? getLoanTransferBlock(state, player.id);
  if (blocked) return deny(blocked);
  if (hasPendingPreContract(state, player.id)) return deny(`${player.shortName} já tem pré-contrato assinado.`);
  if (owner.players.length <= 18) return deny(`${owner.shortName} não pode emprestar com elenco reduzido.`);
  if (userClub.players.length >= 35) return deny('Elenco atingiu o limite máximo de 35 atletas.');
  const incoming = (state.loans ?? []).filter((l) => l.toClubId === userClub.id && !l.buyOptionExercised).length;
  if (incoming >= MAX_INCOMING_LOANS) return deny(`Limite de ${MAX_INCOMING_LOANS} atletas emprestados atingido.`);
  if (userClub.budget < loanFee) return deny('Caixa insuficiente para a taxa de empréstimo.');

  const prestige = evaluateClubPrestigeForSigning(state, player, owner);
  if (!prestige.allowed) return deny(prestige.reasons[0]);

  if (owner.rivalries?.includes(userClub.id) || userClub.rivalries?.includes(owner.id)) {
    return deny(`${owner.shortName} recusou: não empresta atletas a um rival.`);
  }
  if (isUntouchable(owner, player)) return deny(`${owner.shortName} recusou: ${player.shortName} é peça-chave do elenco.`);
  if (player.position === 'GK' && owner.players.filter((p) => p.position === 'GK').length <= 2) {
    return deny(`${owner.shortName} recusou para não ficar sem goleiro reserva.`);
  }
  if (loanFee < minLoanFee) return deny(`${owner.shortName} recusou: pede ao menos ${brl(minLoanFee)} de taxa de empréstimo.`);
  if (buyOptionFee < minBuyOptionFee) {
    return deny(`${owner.shortName} recusou: a opção de compra precisa ser de ao menos ${brl(minBuyOptionFee)}.`);
  }
  if (negotiation.value.outcome !== 'accepted') return deny(negotiation.reasons[0]);
  return { ...terms, allowed: true };
}

export interface PreContractQuota {
  used: number;
  limit: number;
  remaining: number;
}

export function getPreContractQuota(state: GameState): PreContractQuota {
  const used = (state.pendingPreContracts ?? []).filter(
    (d) => !d.settled && d.toClubId === state.userClubId && d.arrivalSeasonYear > state.seasonYear,
  ).length;
  return { used, limit: MAX_PRE_CONTRACTS_PER_SEASON, remaining: Math.max(0, MAX_PRE_CONTRACTS_PER_SEASON - used) };
}

export function getPreContractEligibility(
  state: GameState,
  fromClubId: string,
  playerId: string,
): { allowed: boolean; reason?: string } {
  const deny = (reason: string) => ({ allowed: false, reason });
  const blocked = getCareerBlockReason(state);
  if (blocked) return deny(blocked);
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const fromClub = state.clubs.find((c) => c.id === fromClubId);
  if (!userClub || !fromClub) return deny('Clube não encontrado.');
  if (fromClub.id === userClub.id) return deny('Atleta já pertence ao seu clube.');
  const player = fromClub.players.find((p) => p.id === playerId);
  if (!player) return deny('Atleta não encontrado.');
  if (player.contractYears > 1) return deny('Pré-contrato só é permitido no último ano de contrato.');
  if (hasPendingPreContract(state, player.id)) return deny(`${player.shortName} já tem pré-contrato assinado.`);
  if (findActiveLoan(state, player.id)) return deny(`${player.shortName} está emprestado e não pode assinar pré-contrato.`);

  const quota = getPreContractQuota(state);
  if (quota.remaining === 0) return deny(`Limite de ${quota.limit} pré-contratos por temporada atingido.`);
  if (userClub.players.length + quota.used >= 35) return deny('Não há vaga no elenco para mais um pré-contrato.');

  const prestige = evaluateClubPrestigeForSigning(state, player, fromClub);
  if (!prestige.allowed) return deny(prestige.reasons[0]);
  if (player.age < 33 && userClub.reputation < fromClub.reputation - PRE_CONTRACT_REPUTATION_GAP) {
    return deny(`${player.shortName} recusou o pré-contrato: busca um clube de maior projeção.`);
  }
  return { allowed: true };
}
