import type {
  DecisionResult,
  NegotiationEvaluation,
  SimClub,
  SimPlayer,
} from '../types';
import { computeSimMarketValue, estimateFairWeeklyWage } from './valuation';

export interface TransferOfferInput {
  buyerClub: SimClub;
  buyerRank: number;
  sellerClub: SimClub;
  player: SimPlayer;
  offerAmount: number;
  proposedWage?: number;
  promisedRole?: 'Titular' | 'Rodízio' | 'Jovem' | 'Reserva';
  round: number; // 1..3
}

/**
 * Evaluates a club + player transfer negotiation up to 3 rounds:
 * - Seller accepts if offer >= sellerMinPrice (and buyer has budget & squad < 35 & seller > 18)
 * - Counter-offers between 80% and 100% of sellerMinPrice
 * - Rejects immediately if < 80% of sellerMinPrice or round > 3
 * - Player weighs wage, promised role/minutes, club reputation & table standing
 */
export function evaluateTransferNegotiation(
  input: TransferOfferInput
): DecisionResult<NegotiationEvaluation> {
  const { buyerClub, buyerRank, sellerClub, player, offerAmount, round } = input;
  const reasons: string[] = [];

  const baseValue = player.marketValue || computeSimMarketValue(player);
  const importancePremium =
    player.importance === 'Pilar'
      ? 1.38
      : sellerClub.startingIds.includes(player.id)
        ? 1.22
        : player.transferListed
          ? 0.90
          : 1.08;

  const askingPrice = Math.round(baseValue * importancePremium);
  const sellerMinRatio = player.transferListed ? 0.85 : player.importance === 'Pilar' ? 0.96 : 0.90;
  const sellerMinPrice = Math.round(askingPrice * sellerMinRatio);

  const fairWage = estimateFairWeeklyWage(player.overall, player.age);
  const proposedWage = input.proposedWage ?? Math.max(player.weeklyWage, Math.round(fairWage * 1.05));
  const promisedRole =
    input.promisedRole ?? (player.overall >= 75 ? 'Titular' : 'Rodízio');

  // Hard guardrails
  if (buyerClub.players.length >= 35) {
    reasons.push(`Elenco do ${buyerClub.shortName} atingiu o teto de 35 atletas.`);
    return {
      value: {
        outcome: 'rejected',
        askingPrice,
        sellerMinPrice,
        counterOffer: null,
        playerAccepted: false,
        proposedWage,
        reasons,
      },
      reasons,
    };
  }

  if (sellerClub.players.length <= 18) {
    reasons.push(`${sellerClub.shortName} não pode ficar abaixo de 18 atletas no elenco.`);
    return {
      value: {
        outcome: 'rejected',
        askingPrice,
        sellerMinPrice,
        counterOffer: null,
        playerAccepted: false,
        proposedWage,
        reasons,
      },
      reasons,
    };
  }

  if (buyerClub.budget < offerAmount) {
    reasons.push(`Saldo insuficiente no caixa para honrar a proposta.`);
    return {
      value: {
        outcome: 'rejected',
        askingPrice,
        sellerMinPrice,
        counterOffer: null,
        playerAccepted: false,
        proposedWage,
        reasons,
      },
      reasons,
    };
  }

  if (round > 3) {
    reasons.push(`${sellerClub.shortName} encerrou as tratativas após 3 rodadas sem acordo.`);
    return {
      value: {
        outcome: 'rejected',
        askingPrice,
        sellerMinPrice,
        counterOffer: null,
        playerAccepted: false,
        proposedWage,
        reasons,
      },
      reasons,
    };
  }

  // Player willingness scoring: wage, promised role, club reputation & table momentum
  let playerScore = 0;
  if (proposedWage >= player.weeklyWage * 1.1) {
    playerScore += 3;
    reasons.push(`Salário proposto atrativo para ${player.shortName}.`);
  } else if (proposedWage >= player.weeklyWage * 0.95) {
    playerScore += 1;
  } else {
    playerScore -= 3;
    reasons.push(`${player.shortName} considera o salário abaixo do patamar atual.`);
  }

  if (promisedRole === 'Titular') {
    playerScore += 2;
  } else if (promisedRole === 'Reserva' && player.overall >= 74) {
    playerScore -= 2;
    reasons.push(`${player.shortName} exige mais garantias de minutos em campo.`);
  }

  if (buyerClub.reputation >= sellerClub.reputation - 3) {
    playerScore += 2;
  } else if (buyerClub.reputation < sellerClub.reputation - 10) {
    playerScore -= 2;
    reasons.push(`Atleta prefere clube de maior projeção no momento.`);
  }

  if (buyerRank <= 8) {
    playerScore += 1;
  } else if (buyerRank >= 17) {
    playerScore -= 1;
    reasons.push(`Momento do ${buyerClub.shortName} na tabela gera cautela ao atleta.`);
  }

  const playerAccepted = playerScore >= 1;

  // Club price check
  if (offerAmount >= sellerMinPrice) {
    if (!playerAccepted) {
      reasons.unshift(`${sellerClub.shortName} aceitou a proposta, mas o atleta recusou os termos pessoais.`);
      return {
        value: {
          outcome: 'rejected',
          askingPrice,
          sellerMinPrice,
          counterOffer: null,
          playerAccepted: false,
          proposedWage,
          reasons,
        },
        reasons,
      };
    }

    reasons.unshift(`${sellerClub.shortName} aceitou a proposta e ${player.shortName} aprovou o projeto.`);
    return {
      value: {
        outcome: 'accepted',
        askingPrice,
        sellerMinPrice,
        counterOffer: null,
        playerAccepted: true,
        proposedWage,
        reasons,
      },
      reasons,
    };
  }

  // Between 80% and 100% of seller minimum => counter-offer (if rounds < 3)
  if (offerAmount >= Math.round(sellerMinPrice * 0.80) && round < 3) {
    const gap = askingPrice - offerAmount;
    const concession = round === 1 ? 0.35 : 0.65;
    const counterOffer = Math.max(
      sellerMinPrice,
      Math.round(askingPrice - gap * concession)
    );
    reasons.unshift(
      `${sellerClub.shortName} avaliou a oferta na faixa negociável (rodada ${round}/3) e pede ${counterOffer.toLocaleString('pt-BR')}.`
    );
    return {
      value: {
        outcome: 'counter',
        askingPrice,
        sellerMinPrice,
        counterOffer,
        playerAccepted,
        proposedWage,
        reasons,
      },
      reasons,
    };
  }

  reasons.unshift(
    `${sellerClub.shortName} recusou a investida por estar muito abaixo do valor mínimo esperado.`
  );
  return {
    value: {
      outcome: 'rejected',
      askingPrice,
      sellerMinPrice,
      counterOffer: null,
      playerAccepted,
      proposedWage,
      reasons,
    },
    reasons,
  };
}
