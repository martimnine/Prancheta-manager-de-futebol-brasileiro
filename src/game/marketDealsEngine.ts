import type {
  Club,
  ClubExtended,
  FinanceEntry,
  GameState,
  IncomingTransferOffer,
  NewsItem,
  Player,
  PlayerPosition,
  TransferAppearanceBonus,
  TransferInstallment,
} from './types';
import { makeTransferSettlementId, settleSellOnTransfer } from './transferClauses';

const SOUTH_AMERICAN_COUNTRY_KEYS = new Set([
  'brasil',
  'argentina',
  'uruguai',
  'colombia',
  'paraguai',
  'chile',
  'equador',
  'peru',
  'bolivia',
  'venezuela',
]);

function normalizeGeoKey(raw?: string | null): string {
  return (raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export interface RealisticValuationParams {
  overall: number;
  age: number;
  potential?: number;
  isYouth?: boolean;
  contractYears?: number;
}

export interface RivalryTransferEvaluation {
  isArchRival: boolean;
  isRegionalRival: boolean;
  allowed: boolean;
  askingMultiplier: number;
  wageMultiplier: number;
  reason: string | null;
}

export interface InternationalSigningRealismEvaluation {
  allowed: boolean;
  minRequiredReputation: number;
  minWeeklyWage: number;
  signingBonus: number;
  reason: string | null;
}

/**
 * Calibrated BRL market valuation curve:
 * - Preserves domestic affordability for Série D/C/B and squad rotation (OVR <= 77).
 * - Scales super-exponentially above OVR 77 so elite Brazilian and European stars
 *   carry realistic tens/hundreds of millions of reais, including experienced 30-33y pillars.
 */
export function computeRealisticMarketValue(params: RealisticValuationParams): number {
  const overall = Math.max(45, Math.min(99, Math.round(params.overall)));
  const age = Math.max(15, Math.min(48, Math.round(params.age)));
  const ratingBase = Math.max(1, overall - 42);
  const baseCurve = Math.pow(ratingBase, 2.32) * 900;

  const eliteMult = overall <= 77 ? 1 : Math.pow(1.25, overall - 77);

  const ageFactor =
    age <= 20
      ? 1.30
      : age <= 23
        ? 1.25
        : age <= 27
          ? 1.10
          : age <= 29
            ? 1.00
            : age <= 31
              ? 0.90
              : age <= 33
                ? 0.82
                : age <= 35
                  ? 0.62
                  : 0.46;

  const potGap =
    params.potential !== undefined ? Math.max(0, Math.round(params.potential) - overall) : 0;
  const potentialFactor =
    age <= 23 && potGap > 0 ? 1 + Math.min(0.24, potGap * 0.025) : 1;

  const youthDiscount = params.isYouth ? 0.85 : 1;

  // Hard valuation floors so high-OVR players never collapse into hundreds of thousands
  let minFloor = 25_000;
  if (overall >= 93) minFloor = age <= 31 ? 220_000_000 : 120_000_000;
  else if (overall >= 90) minFloor = age <= 31 ? 130_000_000 : 75_000_000;
  else if (overall >= 87) minFloor = age <= 32 ? 62_000_000 : 34_000_000;
  else if (overall >= 84) minFloor = age <= 33 ? 19_000_000 : 11_000_000;
  else if (overall >= 82) minFloor = age <= 33 ? 11_500_000 : 6_000_000;
  else if (overall >= 80) minFloor = age <= 33 ? 7_500_000 : 3_800_000;

  const raw = Math.min(
    420_000_000,
    Math.max(minFloor, baseCurve * eliteMult * ageFactor * potentialFactor * youthDiscount)
  );

  if (raw >= 1_000_000) {
    return Math.round(raw / 50_000) * 50_000;
  }
  return Math.max(25_000, Math.round(raw / 10_000) * 10_000);
}

/**
 * Calibrated weekly wage curve in BRL:
 * - Keeps Série D/C/B/A club payrolls financially sustainable.
 * - Ensures OVR >= 80 stars and OVR >= 88 world elites command commensurate wages.
 */
export function computeRealisticWeeklyWage(params: {
  overall: number;
  age: number;
  marketValue?: number;
  isYouth?: boolean;
}): number {
  const overall = Math.max(45, Math.min(99, Math.round(params.overall)));
  const age = Math.max(15, Math.min(48, Math.round(params.age)));
  const isYouth = Boolean(params.isYouth);

  if (overall <= 77) {
    const refVal =
      params.marketValue !== undefined && params.marketValue > 0
        ? params.marketValue
        : computeRealisticMarketValue({ overall, age, isYouth });
    return Math.max(2_500, Math.round(refVal * 0.0052 + (isYouth ? 1_800 : 4_800)));
  }

  const agePrem = age <= 20 ? 0.82 : age <= 23 ? 0.92 : age <= 32 ? 1.05 : 0.92;
  const youthMult = isYouth ? 0.55 : 1;
  const rawWage = 30_000 * Math.pow(1.215, overall - 78) * agePrem * youthMult;
  return Math.max(25_000, Math.round(rawWage / 1_000) * 1_000);
}

/**
 * Realistic signing bonus ("luvas") for free-agent signings.
 * Prevents high-OVR free agents from costing pocket change (R$ 200k-350k).
 */
export function computeFreeAgentSigningBonus(
  player: Pick<Player, 'overall' | 'age' | 'weeklyWage' | 'marketValue' | 'potential' | 'isYouthProspect'>,
  wageMultiplier = 1
): number {
  const safeWage = Math.max(
    player.weeklyWage,
    computeRealisticWeeklyWage({
      overall: player.overall,
      age: player.age,
      marketValue: player.marketValue,
      isYouth: player.isYouthProspect,
    })
  );
  const adjustedWage = Math.round(safeWage * Math.max(1, wageMultiplier));
  const baseLuvas = Math.round(adjustedWage * 6);
  if (player.overall < 80) {
    return baseLuvas;
  }

  const realisticVal = Math.max(
    player.marketValue,
    computeRealisticMarketValue({
      overall: player.overall,
      age: player.age,
      potential: player.potential,
      isYouth: player.isYouthProspect,
    })
  );
  const share = player.overall >= 88 ? 0.20 : player.overall >= 84 ? 0.15 : 0.10;
  const veteranDiscount = player.age >= 34 ? 0.72 : 1;
  const eliteLuvas = Math.round((realisticVal * share * veteranDiscount) / 50_000) * 50_000;
  return Math.max(baseLuvas, eliteLuvas);
}

/**
 * Guards hydrated/imported players so stale or underpriced DataPacks cannot produce
 * unrealistic valuations or wages for OVR >= 78 athletes.
 */
export function ensureRealisticPlayerEconomics(params: {
  overall: number;
  age: number;
  potential?: number;
  marketValue?: number;
  weeklyWage?: number;
  isYouthProspect?: boolean;
}): { marketValue: number; weeklyWage: number } {
  const realisticVal = computeRealisticMarketValue({
    overall: params.overall,
    age: params.age,
    potential: params.potential,
    isYouth: params.isYouthProspect,
  });
  const providedVal =
    typeof params.marketValue === 'number' && Number.isFinite(params.marketValue) && params.marketValue > 0
      ? Math.round(params.marketValue)
      : undefined;
  const marketValue =
    providedVal !== undefined && providedVal >= Math.round(realisticVal * 0.75)
      ? providedVal
      : realisticVal;

  const realisticWage = computeRealisticWeeklyWage({
    overall: params.overall,
    age: params.age,
    marketValue,
    isYouth: params.isYouthProspect,
  });
  const providedWage =
    typeof params.weeklyWage === 'number' && Number.isFinite(params.weeklyWage) && params.weeklyWage > 0
      ? Math.round(params.weeklyWage)
      : undefined;
  const weeklyWage =
    providedWage !== undefined && providedWage >= Math.round(realisticWage * 0.75)
      ? providedWage
      : realisticWage;

  return { marketValue, weeklyWage };
}

/**
 * Evaluates direct/local rivalry friction when negotiating a starter or captain
 * between arch-rivals or state/city rivals (e.g., PAL -> SAO).
 */
export function evaluateRivalryTransferFriction(params: {
  buyerClub: Pick<Club, 'id' | 'name' | 'shortName' | 'city' | 'state' | 'country' | 'reputation' | 'rivalries'>;
  sellerClub: Pick<Club, 'id' | 'name' | 'shortName' | 'city' | 'state' | 'country' | 'reputation' | 'rivalries' | 'captainId' | 'startingIds'>;
  player: Pick<Player, 'id' | 'name' | 'shortName' | 'overall' | 'age' | 'importance' | 'transferListed' | 'loanListed' | 'contractYears' | 'morale'>;
  dealKind?: 'transfer' | 'loan' | 'bosman';
}): RivalryTransferEvaluation {
  const { buyerClub, sellerClub, player } = params;
  const dealKind = params.dealKind ?? 'transfer';

  const isArchRival = Boolean(
    sellerClub.rivalries?.includes(buyerClub.id) || buyerClub.rivalries?.includes(sellerClub.id)
  );
  const sameCountry = normalizeGeoKey(sellerClub.country) === normalizeGeoKey(buyerClub.country);
  const sameCity =
    sameCountry &&
    Boolean(sellerClub.city) &&
    normalizeGeoKey(sellerClub.city) === normalizeGeoKey(buyerClub.city);
  const sameTopState =
    sameCountry &&
    normalizeGeoKey(sellerClub.country) === 'brasil' &&
    Boolean(sellerClub.state) &&
    normalizeGeoKey(sellerClub.state) === normalizeGeoKey(buyerClub.state) &&
    sellerClub.reputation >= 74 &&
    buyerClub.reputation >= 74;
  const isRegionalRival = !isArchRival && (sameCity || sameTopState);

  if (!isArchRival && !isRegionalRival) {
    return {
      isArchRival: false,
      isRegionalRival: false,
      allowed: true,
      askingMultiplier: 1,
      wageMultiplier: 1,
      reason: null,
    };
  }

  const isCaptain = sellerClub.captainId === player.id;
  const isPilar = player.importance === 'Pilar' || isCaptain;
  const isStarter = sellerClub.startingIds.includes(player.id);
  const isListed = Boolean(player.transferListed || player.loanListed);

  if (dealKind === 'bosman') {
    if (
      isArchRival &&
      !isListed &&
      player.morale >= 45 &&
      ((isCaptain && player.overall >= 78) || (isPilar && player.overall >= 82))
    ) {
      return {
        isArchRival,
        isRegionalRival,
        allowed: false,
        askingMultiplier: 1,
        wageMultiplier: 1.35,
        reason: `${player.name} é referência do ${sellerClub.shortName} e recusou assinar pré-contrato com o arquirrival ${buyerClub.shortName}.`,
      };
    }
    const wageMult = isArchRival && player.overall >= 78 ? 1.25 : isRegionalRival && player.overall >= 78 ? 1.15 : 1;
    return {
      isArchRival,
      isRegionalRival,
      allowed: true,
      askingMultiplier: 1,
      wageMultiplier: wageMult,
      reason:
        wageMult > 1
          ? `Rivalidade direta eleva a exigência salarial de ${player.shortName} para trocar de lado.`
          : null,
    };
  }

  if (dealKind === 'loan') {
    if (isArchRival && !isListed && (isCaptain || isPilar || (isStarter && player.overall >= 78))) {
      return {
        isArchRival,
        isRegionalRival,
        allowed: false,
        askingMultiplier: 1.75,
        wageMultiplier: 1.25,
        reason: `${sellerClub.shortName} recusou emprestar o titular ${player.name} diretamente ao arquirrival ${buyerClub.shortName}.`,
      };
    }
    const mult =
      player.overall >= 78
        ? isArchRival
          ? 1.55
          : 1.35
        : 1;
    return {
      isArchRival,
      isRegionalRival,
      allowed: true,
      askingMultiplier: mult,
      wageMultiplier: mult > 1 ? 1.15 : 1,
      reason:
        mult > 1
          ? `Rivalidade local encarece a operação de empréstimo de ${player.shortName}.`
          : null,
    };
  }

  // Permanent transfer rivalry check
  if (isArchRival && !isListed) {
    if (isCaptain && player.overall >= 76) {
      return {
        isArchRival,
        isRegionalRival,
        allowed: false,
        askingMultiplier: 1.8,
        wageMultiplier: 1.35,
        reason: `${sellerClub.shortName} vetou a venda do capitão ${player.name} para o arquirrival ${buyerClub.shortName}; o atleta também recusou trocar de lado diretamente.`,
      };
    }
    if (isPilar && player.overall >= 81) {
      return {
        isArchRival,
        isRegionalRival,
        allowed: false,
        askingMultiplier: 1.8,
        wageMultiplier: 1.3,
        reason: `${sellerClub.shortName} recusou negociar o pilar ${player.name} (OVR ${player.overall}) diretamente com o arquirrival ${buyerClub.shortName}.`,
      };
    }
    if (isStarter && player.overall >= 83 && player.contractYears >= 2) {
      return {
        isArchRival,
        isRegionalRival,
        allowed: false,
        askingMultiplier: 1.8,
        wageMultiplier: 1.25,
        reason: `${sellerClub.shortName} fechou as portas para vender o titular ${player.name} (OVR ${player.overall}) ao arquirrival ${buyerClub.shortName}.`,
      };
    }
  }

  if (player.overall < 78) {
    return {
      isArchRival,
      isRegionalRival,
      allowed: true,
      askingMultiplier: 1,
      wageMultiplier: 1,
      reason: null,
    };
  }

  if (isArchRival) {
    const askingMultiplier = isListed ? 1.45 : isStarter ? 1.75 : 1.55;
    const wageMultiplier = isListed ? 1.12 : isStarter ? 1.25 : 1.18;
    return {
      isArchRival,
      isRegionalRival,
      allowed: true,
      askingMultiplier,
      wageMultiplier,
      reason: `${sellerClub.shortName} impõe taxa de rivalidade (+${Math.round((askingMultiplier - 1) * 100)}%) para liberar ${player.shortName} ao arquirrival ${buyerClub.shortName}.`,
    };
  }

  const askingMultiplier = isListed ? 1.20 : isStarter ? 1.50 : 1.35;
  const wageMultiplier = isListed ? 1.05 : isStarter ? 1.15 : 1.10;
  return {
    isArchRival,
    isRegionalRival,
    allowed: true,
    askingMultiplier,
    wageMultiplier,
    reason: `${sellerClub.shortName} cobra ágio regional (+${Math.round((askingMultiplier - 1) * 100)}%) para negociar ${player.shortName} com um rival estadual.`,
  };
}

/**
 * Evaluates whether a club has enough sporting stature and budget profile
 * to sign a high-OVR or international star via free agency, Bosman, or loan.
 */
export function evaluateInternationalSigningRealism(params: {
  buyerClub: Club & ClubExtended;
  targetPlayer: Player;
  sellerClub?: Club | null;
  trophies?: GameState['trophies'];
}): InternationalSigningRealismEvaluation {
  const { buyerClub, targetPlayer, sellerClub } = params;
  const realisticWage = Math.max(
    targetPlayer.weeklyWage,
    computeRealisticWeeklyWage({
      overall: targetPlayer.overall,
      age: targetPlayer.age,
      marketValue: targetPlayer.marketValue,
      isYouth: targetPlayer.isYouthProspect,
    })
  );
  const signingBonus = computeFreeAgentSigningBonus(targetPlayer);

  const buyerCountry = normalizeGeoKey(buyerClub.country);
  const isBuyerSouthAmerican =
    buyerClub.continent === 'América do Sul' ||
    (buyerClub.continent !== 'Europa' && SOUTH_AMERICAN_COUNTRY_KEYS.has(buyerCountry));
  const playerNat = normalizeGeoKey(targetPlayer.nationality);
  const isPlayerSouthAmerican = SOUTH_AMERICAN_COUNTRY_KEYS.has(playerNat);
  const isForeignElite =
    (isBuyerSouthAmerican && !isPlayerSouthAmerican && targetPlayer.overall >= 82) ||
    (isBuyerSouthAmerican && sellerClub?.continent === 'Europa' && targetPlayer.overall >= 84);

  const buyerHasMajorTitle = (params.trophies ?? []).some((t) => {
    const clubMatch =
      normalizeGeoKey(t.clubName) === normalizeGeoKey(buyerClub.name) ||
      normalizeGeoKey(t.clubName) === normalizeGeoKey(buyerClub.shortName);
    if (!clubMatch) return false;
    const comp = normalizeGeoKey(`${t.title} ${t.competition}`);
    return comp.includes('libertadores') || comp.includes('mundial') || comp.includes('champions');
  });

  let minRequiredReputation: number;
  if (targetPlayer.overall >= 88) {
    minRequiredReputation = targetPlayer.age >= 34 ? 80 : isForeignElite ? 93 : 89;
  } else if (targetPlayer.overall >= 85) {
    minRequiredReputation = targetPlayer.age >= 34 ? 77 : isForeignElite ? 90 : 85;
  } else if (targetPlayer.overall >= 82) {
    minRequiredReputation = targetPlayer.age >= 34 ? 72 : isForeignElite ? 84 : 78;
  } else if (targetPlayer.overall >= 80) {
    minRequiredReputation = targetPlayer.age >= 34 ? 68 : 74;
  } else {
    minRequiredReputation = Math.max(45, targetPlayer.overall - 14);
  }

  if (buyerHasMajorTitle && minRequiredReputation >= 84) {
    minRequiredReputation -= 5;
  }

  const allowed = buyerClub.reputation >= minRequiredReputation;
  const minWeeklyWage = Math.round(realisticWage * (isForeignElite ? 1.18 : 1.08));

  return {
    allowed,
    minRequiredReputation,
    minWeeklyWage,
    signingBonus,
    reason: allowed
      ? null
      : `${targetPlayer.name} (OVR ${targetPlayer.overall}) exige clube de maior projeção esportiva (reputação ${buyerClub.reputation}/${minRequiredReputation}) e orçamento compatível.`,
  };
}

export interface TransferWindowStatus {
  isOpen: boolean;
  isDeadlineDay: boolean;
  windowName: string;
  daysRemaining: number;
  nextOpenDay: number | null;
}

export interface TransferWindowDefinition {
  id: 'inicio' | 'meio';
  name: string;
  startDay: number;
  endDay: number;
}

/**
 * Deterministic Brazilian football transfer windows:
 * - Janela 1 (Início de temporada): Days 1..65 (Deadline Days: 63..65)
 * - Janela 2 (Meio de temporada): Days 110..145 (Deadline Days: 143..145)
 */
export const SEASON_TRANSFER_WINDOWS: readonly TransferWindowDefinition[] = [
  {
    id: 'inicio',
    name: 'Janela de Início de Temporada',
    startDay: 1,
    endDay: 65,
  },
  {
    id: 'meio',
    name: 'Janela de Meio de Temporada',
    startDay: 110,
    endDay: 145,
  },
];

export function formatTransferWindowHeadline(status: TransferWindowStatus): string {
  if (!status.isOpen) return status.windowName;
  if (status.daysRemaining === 0) {
    return `ÚLTIMO DIA DA JANELA · ${status.windowName}`;
  }
  if (status.daysRemaining === 1) {
    return `1 DIA RESTANTE DA JANELA · ${status.windowName}`;
  }
  if (status.isDeadlineDay) {
    return `${status.daysRemaining} DIAS RESTANTES DA JANELA · ${status.windowName}`;
  }
  return status.windowName;
}

export function getTransferWindowStatus(currentDay: number): TransferWindowStatus {
  const first = SEASON_TRANSFER_WINDOWS[0];
  const second = SEASON_TRANSFER_WINDOWS[1];

  if (currentDay <= first.endDay) {
    const daysRemaining = Math.max(0, first.endDay - currentDay);
    return {
      isOpen: true,
      isDeadlineDay: daysRemaining <= 3,
      windowName: first.name,
      daysRemaining,
      nextOpenDay: null,
    };
  }
  if (currentDay < second.startDay) {
    return {
      isOpen: false,
      isDeadlineDay: false,
      windowName: 'Janela Fechada',
      daysRemaining: 0,
      nextOpenDay: second.startDay,
    };
  }
  if (currentDay <= second.endDay) {
    const daysRemaining = Math.max(0, second.endDay - currentDay);
    return {
      isOpen: true,
      isDeadlineDay: daysRemaining <= 3,
      windowName: second.name,
      daysRemaining,
      nextOpenDay: null,
    };
  }
  return {
    isOpen: false,
    isDeadlineDay: false,
    windowName: 'Janela Encerrada',
    daysRemaining: 0,
    nextOpenDay: null,
  };
}

export const TRANSFER_WINDOW_CLOSED_MESSAGE =
  'A janela de transferências está fechada. Compra e venda só valem com a janela aberta.';

export function isTransferWindowOpen(currentDay: number): boolean {
  return getTransferWindowStatus(currentDay).isOpen;
}

export function transferWindowClosedError(currentDay: number): string | null {
  return isTransferWindowOpen(currentDay) ? null : TRANSFER_WINDOW_CLOSED_MESSAGE;
}

export function findTransferWindowForDay(day: number): TransferWindowDefinition | null {
  if (day <= SEASON_TRANSFER_WINDOWS[0].endDay) {
    return SEASON_TRANSFER_WINDOWS[0];
  }
  for (const window of SEASON_TRANSFER_WINDOWS) {
    if (day >= window.startDay && day <= window.endDay) return window;
  }
  return null;
}

export interface DeadlineDayOpportunity {
  id: string;
  clubId: string;
  clubShortName: string;
  playerId: string;
  playerName: string;
  position: Player['position'];
  age: number;
  overall: number;
  potential: number;
  askingPrice: number;
  discountPct: number;
  headline: string;
}

/**
 * Generates deterministic last-minute transfer opportunities during Deadline Day (final 3 days of a window).
 */
export function buildDeadlineDayOpportunities(state: GameState): DeadlineDayOpportunity[] {
  const status = getTransferWindowStatus(state.currentDay);
  if (!status.isDeadlineDay) return [];

  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  if (!userClub) return [];

  const candidates: Array<{ club: Club & ClubExtended; player: Player; score: number }> = [];
  const seedKey = state.seasonYear * 97 + (state.currentDay > 100 ? 2 : 1);

  for (const club of state.clubs) {
    if (club.id === userClub.id || club.players.length <= 18) continue;
    for (const p of club.players) {
      if (p.status !== 'active' || p.overall < 68 || p.age > 34) continue;
      if (p.overall >= 84 && userClub.reputation < p.overall - 2) continue;
      const rivalry = evaluateRivalryTransferFriction({
        buyerClub: userClub,
        sellerClub: club,
        player: p,
        dealKind: 'transfer',
      });
      if (!rivalry.allowed) continue;
      const effectiveValue = Math.round(
        Math.max(
          p.marketValue,
          computeRealisticMarketValue({
            overall: p.overall,
            age: p.age,
            potential: p.potential,
            isYouth: p.isYouthProspect,
          })
        ) * rivalry.askingMultiplier
      );
      if (effectiveValue > Math.max(userClub.budget * 1.45, 18_000_000)) continue;
      let hash = seedKey;
      for (let i = 0; i < p.id.length; i++) {
        hash = ((hash << 5) - hash + p.id.charCodeAt(i)) | 0;
      }
      const pseudo = Math.abs(hash) % 100;
      const score = p.overall * 1.5 + (p.transferListed ? 25 : 0) + (pseudo % 18);
      candidates.push({ club, player: { ...p, marketValue: effectiveValue }, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.player.id.localeCompare(b.player.id));
  const picked: DeadlineDayOpportunity[] = [];
  const seenClubs = new Set<string>();

  for (const item of candidates) {
    if (seenClubs.has(item.club.id)) continue;
    seenClubs.add(item.club.id);
    const discountPct = 14 + (picked.length * 4);
    const askingPrice = Math.max(
      250_000,
      Math.round((item.player.marketValue * (100 - discountPct)) / 100 / 50_000) * 50_000
    );
    picked.push({
      id: `dl-${state.seasonYear}-${state.currentDay > 100 ? 'w2' : 'w1'}-${item.player.id}`,
      clubId: item.club.id,
      clubShortName: item.club.shortName,
      playerId: item.player.id,
      playerName: item.player.name,
      position: item.player.position,
      age: item.player.age,
      overall: item.player.overall,
      potential: item.player.potential,
      askingPrice,
      discountPct,
      headline:
        picked.length === 0
          ? 'Oportunidade de fechamento: clube precisa fazer caixa hoje'
          : picked.length === 1
            ? 'Empresário oferece negócio relâmpago antes do encerramento'
            : 'Últimas horas de janela: valor reduzido para venda imediata',
    });
    if (picked.length >= 3) break;
  }

  return picked;
}

export interface StructuredTransferTerms {
  upfrontCash: number;
  installmentCount: 0 | 2 | 3;
  installmentTotal: number;
  appearanceBonusAmount: number;
  appearanceBonusMatches: number;
  swapPlayerId?: string | null;
}

export function evaluateSwapPlayerForClub(
  userClub: Club,
  swapPlayerId: string | null | undefined
): { player: Player | null; creditValue: number; error?: string } {
  if (!swapPlayerId) return { player: null, creditValue: 0 };
  if (userClub.players.length <= 16) {
    return { player: null, creditValue: 0, error: 'Elenco mínimo de 16 atletas impede enviar jogador na troca.' };
  }
  const p = userClub.players.find((pl) => pl.id === swapPlayerId);
  if (!p) {
    return { player: null, creditValue: 0, error: 'Jogador selecionado para troca não pertence ao elenco.' };
  }
  if (p.status !== 'active') {
    return { player: null, creditValue: 0, error: `${p.name} não está disponível para troca no momento.` };
  }
  if (p.position === 'GK') {
    const otherGks = userClub.players.filter((pl) => pl.position === 'GK' && pl.id !== p.id);
    if (otherGks.length === 0) {
      return { player: null, creditValue: 0, error: 'Você precisa manter ao menos 1 goleiro no elenco.' };
    }
  }
  // Seller clubs value swapped players at ~88% of market value (realistic CM16 discount)
  const creditValue = Math.round((p.marketValue * 0.88) / 50_000) * 50_000;
  return { player: p, creditValue };
}

/**
 * Computes effective negotiation valuation (how much the seller values the structured package)
 * and immediate cash outlay.
 */
export function evaluateStructuredOfferValue(params: {
  upfrontCash: number;
  installmentCount: 0 | 2 | 3;
  installmentTotal: number;
  appearanceBonusAmount: number;
  swapCreditValue: number;
}): { effectiveOfferValue: number; immediateCashOutlay: number; totalCommitment: number } {
  const safeUpfront = Math.max(0, Math.round(params.upfrontCash));
  const safeInst = params.installmentCount > 0 ? Math.max(0, Math.round(params.installmentTotal)) : 0;
  const safeBonus = Math.max(0, Math.round(params.appearanceBonusAmount));
  const safeSwap = Math.max(0, Math.round(params.swapCreditValue));

  // Sellers value cash 100%, installments ~92%, appearance bonuses ~70%, player swaps 100% of creditValue
  const effectiveOfferValue = Math.round(
    safeUpfront + safeInst * 0.92 + safeBonus * 0.7 + safeSwap
  );
  return {
    effectiveOfferValue,
    immediateCashOutlay: safeUpfront,
    totalCommitment: safeUpfront + safeInst + safeBonus,
  };
}

export function buildInstallmentSchedule(params: {
  transferId: string;
  playerName: string;
  payerClubId: string;
  receiverClubId: string;
  installmentCount: 0 | 2 | 3;
  installmentTotal: number;
  currentDay: number;
  seasonYear: number;
}): TransferInstallment[] {
  if (params.installmentCount === 0 || params.installmentTotal <= 0) return [];
  const count = params.installmentCount;
  const baseEach = Math.floor(params.installmentTotal / count);
  const remainder = params.installmentTotal - baseEach * count;

  const list: TransferInstallment[] = [];
  for (let i = 1; i <= count; i++) {
    const amount = i === count ? baseEach + remainder : baseEach;
    list.push({
      id: `inst:${params.transferId}:${i}`,
      transferId: params.transferId,
      playerName: params.playerName,
      payerClubId: params.payerClubId,
      receiverClubId: params.receiverClubId,
      amount,
      dueDay: params.currentDay + i * 30,
      seasonYear: params.seasonYear,
      installmentIndex: i,
      totalInstallments: count,
      paid: false,
    });
  }
  return list;
}

export function buildAppearanceBonusRecord(params: {
  transferId: string;
  player: Player;
  payerClubId: string;
  receiverClubId: string;
  amount: number;
  targetMatches: number;
}): TransferAppearanceBonus | null {
  if (params.amount <= 0 || params.targetMatches <= 0) return null;
  return {
    id: `bonus:${params.transferId}`,
    transferId: params.transferId,
    playerId: params.player.id,
    playerName: params.player.name,
    payerClubId: params.payerClubId,
    receiverClubId: params.receiverClubId,
    amount: Math.round(params.amount),
    targetMatches: params.targetMatches,
    startingMatchesCount: params.player.appearances ?? 0,
    settled: false,
  };
}

/**
 * Pure daily settlement for due transfer installments and reached appearance bonuses.
 * Strictly idempotent via `sourceRef` on FinanceEntry and `paid`/`settled` flags.
 */
export function settlePendingMarketCommitments(params: {
  clubs: Array<Club & ClubExtended>;
  finances: FinanceEntry[];
  news: NewsItem[];
  pendingInstallments?: TransferInstallment[];
  appearanceBonuses?: TransferAppearanceBonus[];
  currentDay: number;
  seasonYear: number;
  userClubId: string;
}): {
  clubs: Array<Club & ClubExtended>;
  finances: FinanceEntry[];
  news: NewsItem[];
  pendingInstallments: TransferInstallment[];
  appearanceBonuses: TransferAppearanceBonus[];
} {
  let nextClubs = params.clubs;
  let nextFinances = [...params.finances];
  let nextNews = [...params.news];
  const installments = (params.pendingInstallments ?? []).map((item) => ({ ...item }));
  const bonuses = (params.appearanceBonuses ?? []).map((item) => ({ ...item }));

  // 1. Due Installments
  for (let i = 0; i < installments.length; i++) {
    const inst = installments[i];
    if (inst.paid) continue;
    const isDue =
      params.seasonYear > inst.seasonYear ||
      (params.seasonYear === inst.seasonYear && params.currentDay >= inst.dueDay);
    if (!isDue) continue;

    const debitRef = `inst-debit:${inst.id}`;
    if (nextFinances.some((f) => f.sourceRef === debitRef)) {
      inst.paid = true;
      continue;
    }

    const payer = nextClubs.find((c) => c.id === inst.payerClubId);
    const receiver = nextClubs.find((c) => c.id === inst.receiverClubId);
    if (!payer || !receiver) {
      inst.paid = true;
      continue;
    }

    nextClubs = nextClubs.map((c) =>
      c.id === payer.id
        ? { ...c, budget: c.budget - inst.amount }
        : c.id === receiver.id
          ? { ...c, budget: c.budget + inst.amount }
          : c
    );
    inst.paid = true;

    const label = `Parcela ${inst.installmentIndex}/${inst.totalInstallments} · ${inst.playerName}`;
    if (payer.id === params.userClubId) {
      nextFinances.unshift({
        id: `fin-${debitRef}`,
        day: params.currentDay,
        label: `${label} (${receiver.shortName})`,
        amount: -inst.amount,
        clubId: payer.id,
        sourceRef: debitRef,
        category: 'transferencia',
      });
    } else if (receiver.id === params.userClubId) {
      nextFinances.unshift({
        id: `fin-inst-credit:${inst.id}`,
        day: params.currentDay,
        label: `Recebimento ${label} (${payer.shortName})`,
        amount: inst.amount,
        clubId: receiver.id,
        sourceRef: debitRef,
        category: 'transferencia',
      });
    }
  }

  // 2. Appearance Bonuses
  for (let i = 0; i < bonuses.length; i++) {
    const bonus = bonuses[i];
    if (bonus.settled) continue;

    const payer = nextClubs.find((c) => c.id === bonus.payerClubId);
    const receiver = nextClubs.find((c) => c.id === bonus.receiverClubId);
    const player = payer?.players.find((p) => p.id === bonus.playerId);
    if (!payer || !receiver || !player) continue;

    const playedSinceDeal = Math.max(0, (player.appearances ?? 0) - bonus.startingMatchesCount);
    if (playedSinceDeal < bonus.targetMatches) continue;

    const bonusRef = `app-bonus:${bonus.id}`;
    if (nextFinances.some((f) => f.sourceRef === bonusRef)) {
      bonus.settled = true;
      continue;
    }

    nextClubs = nextClubs.map((c) =>
      c.id === payer.id
        ? { ...c, budget: c.budget - bonus.amount }
        : c.id === receiver.id
          ? { ...c, budget: c.budget + bonus.amount }
          : c
    );
    bonus.settled = true;

    if (payer.id === params.userClubId || receiver.id === params.userClubId) {
      const isUserPayer = payer.id === params.userClubId;
      nextFinances.unshift({
        id: `fin-${bonusRef}`,
        day: params.currentDay,
        label: `Bônus por ${bonus.targetMatches} jogos · ${bonus.playerName}`,
        amount: isUserPayer ? -bonus.amount : bonus.amount,
        clubId: params.userClubId,
        sourceRef: bonusRef,
        category: 'transferencia',
      });
      nextNews.unshift({
        id: `news-${bonusRef}`,
        day: params.currentDay,
        category: 'transferencias',
        title: `Meta de jogos atingida: bônus por ${bonus.playerName}`,
        body: `${bonus.playerName} completou ${bonus.targetMatches} partidas e ativou a cláusula de desempenho no acordo entre ${payer.shortName} e ${receiver.shortName}.`,
        read: false,
      });
    }
  }

  return {
    clubs: nextClubs,
    finances: nextFinances.slice(0, 60),
    news: nextNews.slice(0, 40),
    pendingInstallments: installments.filter((inst) => !inst.paid),
    appearanceBonuses: bonuses.filter((b) => !b.settled),
  };
}

// ============================================================================
// Mercado Vivo — Propostas Reais Recebidas pelo Elenco do Usuário
// ============================================================================

const MAX_ACTIVE_INCOMING_OFFERS = 3;
const MIN_SQUAD_FOR_INCOMING_BIDS = 18;
const MIN_SQUAD_TO_ACCEPT_SALE = 16;
const MAX_COUNTER_ROUNDS = 2;

const POSITION_GROUP_MAP: Record<PlayerPosition, 'GK' | 'DEF' | 'MID' | 'FWD'> = {
  GK: 'GK',
  CB: 'DEF',
  LB: 'DEF',
  RB: 'DEF',
  DM: 'MID',
  CM: 'MID',
  AM: 'MID',
  LW: 'FWD',
  RW: 'FWD',
  ST: 'FWD',
};

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatCompactBrl(value: number): string {
  const abs = Math.abs(Math.round(value));
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const formatted = millions.toFixed(millions >= 10 ? 1 : 2).replace('.', ',');
    return `${sign}R$ ${formatted} mi`;
  }
  if (abs >= 1_000) {
    const thousands = Math.round(abs / 1_000);
    return `${sign}R$ ${thousands} mil`;
  }
  return `${sign}R$ ${abs.toLocaleString('pt-BR')}`;
}

function roundOfferAmount(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 50_000;
  if (raw >= 1_000_000) {
    return Math.max(50_000, Math.round(raw / 50_000) * 50_000);
  }
  return Math.max(50_000, Math.round(raw / 10_000) * 10_000);
}

/**
 * Converts a logical career day (1-indexed from Jan 10 of seasonYear) into ISO YYYY-MM-DD,
 * matching `seasonCalendar.ts` without introducing circular imports.
 */
export function formatCareerIsoDate(day: number, seasonYear: number): string {
  const safeDay = Number.isFinite(day) ? Math.max(1, Math.floor(day)) : 1;
  const safeYear = Number.isFinite(seasonYear) ? Math.floor(seasonYear) : 2026;
  const utc = new Date(Date.UTC(safeYear, 0, 10));
  utc.setUTCDate(utc.getUTCDate() + (safeDay - 1));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentCareerIsoDate(
  state: Pick<GameState, 'currentDay' | 'seasonYear'>
): string {
  return formatCareerIsoDate(state.currentDay, state.seasonYear);
}

function createSeededRngFromKey(seedKey: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedKey.length; i += 1) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = (h >>> 0) || 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isIncomingOfferActive(offer: IncomingTransferOffer): boolean {
  return offer.status === 'pending' || offer.status === 'countered';
}

function isPlayerLoanedIntoClub(state: GameState, clubId: string, playerId: string): boolean {
  return (state.loans ?? []).some(
    (loan) => loan.playerId === playerId && loan.toClubId === clubId && loan.weeksRemaining > 0
  );
}

function computeClubAverageOverall(club: Club): number {
  if (club.players.length === 0) return 68;
  const total = club.players.reduce((sum, p) => sum + p.overall, 0);
  return total / club.players.length;
}

function computeLeagueAverageOverall(state: GameState, leagueId: string): number {
  const leagueClubs = state.clubs.filter((c) => c.leagueId === leagueId && c.players.length > 0);
  const pool = leagueClubs.length > 0 ? leagueClubs : state.clubs.filter((c) => c.players.length > 0);
  if (pool.length === 0) return 70;
  const total = pool.reduce((sum, club) => sum + computeClubAverageOverall(club), 0);
  return total / pool.length;
}

function isPlayerMatchReady(p: Player): boolean {
  return p.injuredDays <= 0 && p.suspensionMatches <= 0 && !p.loanedOut;
}

function pickLineupReplacement(
  remaining: Player[],
  excludedIds: Set<string>,
  neededPosition: PlayerPosition | null
): Player | null {
  const pool = remaining.filter((p) => !excludedIds.has(p.id));
  if (pool.length === 0) return null;

  const scoreCandidate = (p: Player): number => {
    let score = p.overall * 10 + (isPlayerMatchReady(p) ? 250 : 0);
    if (neededPosition === 'GK') {
      score += p.position === 'GK' ? 10_000 : -5_000;
    } else if (neededPosition) {
      if (p.position === 'GK') score -= 4_000;
      else if (p.position === neededPosition) score += 180;
      else if (p.secondaryPositions.includes(neededPosition)) score += 120;
      else if (POSITION_GROUP_MAP[p.position] === POSITION_GROUP_MAP[neededPosition]) score += 65;
    } else if (p.position === 'GK') {
      score -= 2_000;
    }
    return score;
  };

  return [...pool].sort(
    (a, b) => scoreCandidate(b) - scoreCandidate(a) || b.overall - a.overall || a.id.localeCompare(b.id)
  )[0];
}

function repairClubAfterPlayerDeparture(
  club: Club & ClubExtended,
  departedPlayer: Player
): Club & ClubExtended {
  const remaining = club.players.filter((p) => p.id !== departedPlayer.id);
  const validIds = new Set(remaining.map((p) => p.id));

  const nextStarting: string[] = [];
  const usedIds = new Set<string>();

  for (let idx = 0; idx < club.startingIds.length; idx += 1) {
    const id = club.startingIds[idx];
    if (id !== departedPlayer.id && validIds.has(id) && !usedIds.has(id)) {
      nextStarting.push(id);
      usedIds.add(id);
    } else if (id === departedPlayer.id) {
      const neededPos: PlayerPosition | null = idx === 0 ? 'GK' : departedPlayer.position;
      const replacement = pickLineupReplacement(remaining, usedIds, neededPos);
      if (replacement) {
        nextStarting.push(replacement.id);
        usedIds.add(replacement.id);
      }
    }
  }

  const targetSize = Math.min(11, remaining.length);
  while (nextStarting.length < targetSize) {
    const neededPos: PlayerPosition | null = nextStarting.length === 0 ? 'GK' : null;
    const filler = pickLineupReplacement(remaining, usedIds, neededPos);
    if (!filler) break;
    nextStarting.push(filler.id);
    usedIds.add(filler.id);
  }

  // Ensure a goalkeeper sits in slot 0 whenever the squad has one
  if (nextStarting.length > 0) {
    const firstPlayer = remaining.find((p) => p.id === nextStarting[0]);
    if (firstPlayer && firstPlayer.position !== 'GK') {
      const gkInLineupIdx = nextStarting.findIndex(
        (id) => remaining.find((p) => p.id === id)?.position === 'GK'
      );
      if (gkInLineupIdx > 0) {
        const gkId = nextStarting[gkInLineupIdx];
        nextStarting[gkInLineupIdx] = nextStarting[0];
        nextStarting[0] = gkId;
      } else {
        const benchGk = pickLineupReplacement(remaining, usedIds, 'GK');
        if (benchGk && benchGk.position === 'GK') {
          nextStarting[0] = benchGk.id;
        }
      }
    }
  }

  const bestCaptain =
    [...remaining].sort(
      (a, b) =>
        (b.attributes.ldr ?? 50) - (a.attributes.ldr ?? 50) ||
        b.overall - a.overall ||
        a.id.localeCompare(b.id)
    )[0]?.id ?? null;
  const fallbackStarter = nextStarting[0] ?? remaining[0]?.id ?? null;

  return {
    ...club,
    players: remaining,
    startingIds: nextStarting,
    captainId: club.captainId && validIds.has(club.captainId) ? club.captainId : bestCaptain,
    penaltyTakerId:
      club.penaltyTakerId && validIds.has(club.penaltyTakerId) ? club.penaltyTakerId : fallbackStarter,
    freeKickTakerId:
      club.freeKickTakerId && validIds.has(club.freeKickTakerId)
        ? club.freeKickTakerId
        : fallbackStarter,
    cornerTakerId:
      club.cornerTakerId && validIds.has(club.cornerTakerId) ? club.cornerTakerId : fallbackStarter,
  };
}

function isoDateDaysApart(earlierIso: string, laterIso: string): number {
  const a = Date.parse(`${earlierIso}T00:00:00Z`);
  const b = Date.parse(`${laterIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Marks pending/countered incoming offers as `'expired'` when their deadline has passed,
 * the transfer window has closed, or the player is no longer in the user's squad.
 */
export function expireStaleIncomingOffers(state: GameState): GameState {
  const offers = state.incomingTransferOffers;
  if (!offers || offers.length === 0) return state;

  const todayIso = getCurrentCareerIsoDate(state);
  const windowOpen = isTransferWindowOpen(state.currentDay);
  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const userPlayerIds = new Set((userClub?.players ?? []).map((p) => p.id));

  let changed = false;
  const nextOffers = offers.map((offer) => {
    if (!isIncomingOfferActive(offer)) return offer;

    const expiredByDate = offer.expiresDate < todayIso;
    const playerMissing =
      !userPlayerIds.has(offer.playerId) ||
      isPlayerLoanedIntoClub(state, state.userClubId, offer.playerId);

    if (!expiredByDate && windowOpen && !playerMissing) {
      return offer;
    }

    changed = true;
    const expiryNote = playerMissing
      ? 'Proposta encerrada porque o atleta não integra mais o elenco.'
      : !windowOpen
        ? 'Janela de transferências fechada antes da conclusão do negócio.'
        : 'Prazo da proposta encerrado sem resposta oficial.';

    return {
      ...offer,
      status: 'expired' as const,
      buyerResponseNote: offer.buyerResponseNote ?? expiryNote,
    };
  });

  if (!changed) return state;
  return {
    ...state,
    incomingTransferOffers: nextOffers,
  };
}

/**
 * Generates realistic AI incoming transfer bids for players in the user's squad while the
 * transfer window is open, respecting squad safety floors, rivalry friction, buyer budgets,
 * and a maximum of 3 simultaneous active offers.
 */
export function generateIncomingTransferOffers(
  state: GameState,
  rng?: () => number
): GameState {
  const cleanedState = expireStaleIncomingOffers(state);
  const windowStatus = getTransferWindowStatus(cleanedState.currentDay);
  if (!windowStatus.isOpen) return cleanedState;

  const userClub = cleanedState.clubs.find((c) => c.id === cleanedState.userClubId);
  if (!userClub || userClub.players.length <= MIN_SQUAD_FOR_INCOMING_BIDS) {
    return cleanedState;
  }

  const existingOffers = cleanedState.incomingTransferOffers ?? [];
  const activeOffers = existingOffers.filter(isIncomingOfferActive);
  if (activeOffers.length >= MAX_ACTIVE_INCOMING_OFFERS) {
    return cleanedState;
  }

  const rand =
    rng ??
    createSeededRngFromKey(
      `incoming:${cleanedState.seasonYear}:${cleanedState.currentDay}:${userClub.id}:${existingOffers.length}`
    );

  const todayIso = getCurrentCareerIsoDate(cleanedState);
  const gkCount = userClub.players.filter((p) => p.position === 'GK').length;
  const leagueAvgOverall = computeLeagueAverageOverall(cleanedState, userClub.leagueId);
  const starterIds = new Set(userClub.startingIds);

  const activePairKeys = new Set(
    activeOffers.map((o) => `${o.buyerClubId}:${o.playerId}`)
  );
  const recentRejectedPairKeys = new Set(
    existingOffers
      .filter(
        (o) =>
          (o.status === 'rejected' || o.status === 'withdrawn') &&
          isoDateDaysApart(o.createdDate, todayIso) <= 10
      )
      .map((o) => `${o.buyerClubId}:${o.playerId}`)
  );
  const activePlayerOfferCounts = new Map<string, number>();
  for (const o of activeOffers) {
    activePlayerOfferCounts.set(o.playerId, (activePlayerOfferCounts.get(o.playerId) ?? 0) + 1);
  }

  // 1. Score credible target players in the user's squad
  const candidatePlayers = userClub.players
    .filter((p) => {
      if (p.loanedOut) return false;
      if (p.injuredDays > 21) return false;
      if (isPlayerLoanedIntoClub(cleanedState, userClub.id, p.id)) return false;
      if (p.position === 'GK' && gkCount <= 2) return false;
      if ((activePlayerOfferCounts.get(p.id) ?? 0) >= 2) return false;
      return true;
    })
    .map((p) => {
      const isListed = Boolean(p.transferListed || p.status === 'transfer_listed');
      const isYoungStar = p.age <= 22 && p.potential >= p.overall + 4;
      const isStarter = starterIds.has(p.id);
      const isAboveLeague = p.overall >= leagueAvgOverall + 1.5;
      const isHotForm = p.form >= 72 || p.averageRating >= 7.0 || p.goals >= 4;
      const isExpiring = p.contractYears <= 1;

      let priority = 10;
      if (isListed) priority += 48;
      if (isYoungStar) priority += 26;
      if (isStarter && isAboveLeague) priority += 22;
      else if (isAboveLeague) priority += 14;
      if (isHotForm) priority += 15;
      if (isExpiring) priority += 8;
      if ((activePlayerOfferCounts.get(p.id) ?? 0) > 0) priority -= 18;

      priority += rand() * 14;
      return { player: p, priority, isListed, isYoungStar, isStarter, isHotForm };
    })
    .sort((a, b) => b.priority - a.priority || a.player.id.localeCompare(b.player.id));

  if (candidatePlayers.length === 0) return cleanedState;

  const hasListedCandidate = candidatePlayers.some((c) => c.isListed);
  const spawnRoll = rand();
  const spawnThreshold =
    activeOffers.length === 0
      ? hasListedCandidate || windowStatus.isDeadlineDay
        ? 0.96
        : 0.88
      : activeOffers.length === 1
        ? hasListedCandidate || windowStatus.isDeadlineDay
          ? 0.88
          : 0.7
        : hasListedCandidate || windowStatus.isDeadlineDay
          ? 0.78
          : 0.55;

  if (spawnRoll > spawnThreshold) {
    return cleanedState;
  }

  // 2. Match top candidate with a credible AI buyer club
  const buyerClubs = cleanedState.clubs.filter(
    (c) => c.id !== userClub.id && c.players.length < 34 && c.budget >= 150_000
  );
  if (buyerClubs.length === 0) return cleanedState;

  const buyerAvgCache = new Map<string, number>();
  const getBuyerAvg = (club: Club): number => {
    const cached = buyerAvgCache.get(club.id);
    if (cached !== undefined) return cached;
    const avg = computeClubAverageOverall(club);
    buyerAvgCache.set(club.id, avg);
    return avg;
  };

  let chosenOffer: IncomingTransferOffer | null = null;
  let chosenBuyer: (Club & ClubExtended) | null = null;
  let chosenPlayer: Player | null = null;

  for (const candidate of candidatePlayers.slice(0, 8)) {
    const player = candidate.player;
    const marketValuation = Math.max(
      player.marketValue,
      computeRealisticMarketValue({
        overall: player.overall,
        age: player.age,
        potential: player.potential,
        isYouth: player.isYouthProspect,
      })
    );

    const minAffordableFee = Math.round(marketValuation * (candidate.isListed ? 0.68 : 0.82));

    const matchingBuyers: Array<{
      club: Club & ClubExtended;
      score: number;
      isArchRival: boolean;
      askingMultiplier: number;
      usableCash: number;
    }> = [];

    for (const buyer of buyerClubs) {
      const pairKey = `${buyer.id}:${player.id}`;
      if (activePairKeys.has(pairKey) || recentRejectedPairKeys.has(pairKey)) continue;

      const usableCash = Math.floor(buyer.budget * 0.85);
      if (usableCash < minAffordableFee) continue;

      const rivalry = evaluateRivalryTransferFriction({
        buyerClub: buyer,
        sellerClub: userClub,
        player,
        dealKind: 'transfer',
      });
      if (!rivalry.allowed) continue;

      // Arch-rivals rarely bid for direct starters and need extra cash for the rivalry premium
      if (rivalry.isArchRival) {
        const rivalMinCash = Math.round(marketValuation * Math.max(1.15, rivalry.askingMultiplier * 0.8));
        if (usableCash < rivalMinCash) continue;
      }

      const buyerAvg = getBuyerAvg(buyer);
      const fitsSportingLevel =
        player.overall >= buyerAvg - 5 || (player.age <= 22 && player.potential >= buyerAvg + 1);
      if (!fitsSportingLevel && !candidate.isListed) continue;

      if (player.overall >= 82 && buyer.reputation < Math.min(74, userClub.reputation - 8)) {
        continue;
      }

      const samePositionCount = buyer.players.filter((p) => p.position === player.position).length;
      const positionNeedBonus = samePositionCount <= 1 ? 26 : samePositionCount === 2 ? 14 : 4;
      const foreignGiantBonus =
        normalizeGeoKey(buyer.country) !== normalizeGeoKey(userClub.country) &&
        buyer.reputation >= userClub.reputation + 5
          ? 20
          : 0;
      const reputationFit = Math.max(0, 18 - Math.abs(buyer.reputation - (player.overall + 2)));
      const archRivalPenalty = rivalry.isArchRival ? -32 : 0;

      const buyerScore =
        positionNeedBonus +
        foreignGiantBonus +
        reputationFit +
        archRivalPenalty +
        Math.min(18, usableCash / Math.max(1, marketValuation) * 6) +
        rand() * 16;

      matchingBuyers.push({
        club: buyer,
        score: buyerScore,
        isArchRival: rivalry.isArchRival,
        askingMultiplier: rivalry.askingMultiplier,
        usableCash,
      });
    }

    if (matchingBuyers.length === 0) continue;

    matchingBuyers.sort((a, b) => b.score - a.score || a.club.id.localeCompare(b.club.id));
    const bestBuyer = matchingBuyers[0];
    const buyer = bestBuyer.club;

    const isForeignStepUp =
      normalizeGeoKey(buyer.country) !== normalizeGeoKey(userClub.country) &&
      buyer.reputation >= userClub.reputation + 6;
    const isBiggerClub = buyer.reputation >= userClub.reputation + 8;

    // Initial offer factor relative to market valuation
    let offerFactor = candidate.isListed
      ? 0.8 + rand() * 0.16
      : 0.94 + rand() * 0.24;

    if (bestBuyer.isArchRival) {
      offerFactor *= clampNumber(bestBuyer.askingMultiplier * 0.82, 1.15, 1.42);
    } else if (isForeignStepUp || (isBiggerClub && (candidate.isYoungStar || candidate.isHotForm))) {
      offerFactor = Math.max(offerFactor, 1.12 + rand() * 0.28);
    }

    if (windowStatus.isDeadlineDay) {
      offerFactor *= 1.06;
    }

    const releaseClause = player.contractClauses?.releaseClauseAmount;
    const realisticMaxMult = bestBuyer.isArchRival
      ? 1.85
      : isForeignStepUp || isBiggerClub
        ? 1.72
        : 1.5;
    const valuationCeiling = Math.max(
      roundOfferAmount(marketValuation * realisticMaxMult),
      releaseClause && releaseClause <= bestBuyer.usableCash ? releaseClause : 0
    );

    const maxBudgetRaw = Math.min(
      bestBuyer.usableCash,
      Math.max(
        roundOfferAmount(marketValuation * Math.max(offerFactor * 1.18, 1.12)),
        Math.min(bestBuyer.usableCash, valuationCeiling)
      )
    );
    const maxBuyerBudget = Math.max(50_000, Math.min(bestBuyer.usableCash, roundOfferAmount(maxBudgetRaw)));

    const rawFeeOffer = Math.min(maxBuyerBudget, roundOfferAmount(marketValuation * offerFactor));
    const feeOffer = Math.max(50_000, Math.min(rawFeeOffer, maxBuyerBudget));

    const urgency: IncomingTransferOffer['urgency'] =
      feeOffer >= Math.round(marketValuation * 1.35) ||
      (releaseClause !== undefined && feeOffer >= releaseClause)
        ? 'irrefusable'
        : windowStatus.isDeadlineDay ||
            feeOffer >= Math.round(marketValuation * 1.15) ||
            isBiggerClub
          ? 'urgent'
          : 'normal';

    const ttlDays = 5 + Math.floor(rand() * 3); // 5 to 7 calendar days
    const currentWindow = findTransferWindowForDay(cleanedState.currentDay);
    const expiryDay = currentWindow
      ? Math.max(cleanedState.currentDay, Math.min(currentWindow.endDay, cleanedState.currentDay + ttlDays))
      : cleanedState.currentDay + ttlDays;

    const reason = bestBuyer.isArchRival
      ? `O arquirrival ${buyer.shortName} ousou formalizar proposta acima do padrão para reforçar o elenco com ${player.shortName}.`
      : isForeignStepUp
        ? `Clube estrangeiro monitorou a fase recente de ${player.shortName} e formalizou proposta oficial.`
        : candidate.isListed
          ? `${buyer.shortName} aproveitou a presença do atleta na lista de transferências para abrir negociação.`
          : candidate.isYoungStar
            ? `Departamento de análise do ${buyer.shortName} acompanha o potencial do jovem e apresentou oferta oficial.`
            : candidate.isHotForm
              ? `Embalado pela boa fase recente de ${player.shortName}, o ${buyer.shortName} enviou proposta para contratação imediata.`
              : `${buyer.shortName} busca reforço imediato para o setor e formalizou proposta oficial ao clube.`;

    chosenOffer = {
      id: `offer-${cleanedState.seasonYear}-d${cleanedState.currentDay}-${buyer.id}-${player.id}-${existingOffers.length + 1}`,
      playerId: player.id,
      playerName: player.name,
      playerPosition: player.position,
      playerOverall: player.overall,
      playerAge: player.age,
      buyerClubId: buyer.id,
      buyerClubName: buyer.name,
      buyerClubShortName: buyer.shortName,
      buyerClubCountry: buyer.country,
      buyerReputation: buyer.reputation,
      feeOffer,
      marketValuation,
      maxBuyerBudget,
      createdDate: todayIso,
      expiresDate: formatCareerIsoDate(expiryDay, cleanedState.seasonYear),
      status: 'pending',
      urgency,
      reason,
      counterRounds: 0,
      isArchRival: bestBuyer.isArchRival,
    };
    chosenBuyer = buyer;
    chosenPlayer = player;
    break;
  }

  if (!chosenOffer || !chosenBuyer || !chosenPlayer) {
    return cleanedState;
  }

  const newsTitle =
    chosenOffer.urgency === 'irrefusable'
      ? `Proposta irrecusável: ${chosenBuyer.shortName} oferece ${formatCompactBrl(chosenOffer.feeOffer)} por ${chosenPlayer.shortName}`
      : chosenOffer.isArchRival
        ? `Investida rival: ${chosenBuyer.shortName} formaliza oferta por ${chosenPlayer.shortName}`
        : `Proposta oficial: ${chosenBuyer.shortName} mira ${chosenPlayer.shortName} por ${formatCompactBrl(chosenOffer.feeOffer)}`;

  const newsEntry: NewsItem = {
    id: `news-incoming-offer-${chosenOffer.id}`,
    day: cleanedState.currentDay,
    category: 'transferencias',
    title: newsTitle,
    body: `${chosenOffer.reason} A oferta oficial é de ${formatCompactBrl(chosenOffer.feeOffer)} (referência de mercado: ${formatCompactBrl(chosenOffer.marketValuation)}), válida até ${chosenOffer.expiresDate}.`,
    read: false,
  };

  return {
    ...cleanedState,
    incomingTransferOffers: [chosenOffer, ...existingOffers].slice(0, 40),
    news: [newsEntry, ...cleanedState.news].slice(0, 60),
  };
}

/**
 * Accepts an open incoming transfer offer, transferring the player to the buyer club,
 * repairing the user's starting XI, crediting club funds, recording a financial ledger entry,
 * settling sell-on clauses if present, closing competing bids, and publishing news.
 */
export function acceptIncomingTransferOffer(
  state: GameState,
  offerId: string
): { state: GameState; ok: boolean; message: string } {
  const offers = state.incomingTransferOffers ?? [];
  const offer = offers.find((o) => o.id === offerId);
  if (!offer) {
    return { state, ok: false, message: 'Proposta de transferência não encontrada.' };
  }
  if (!isIncomingOfferActive(offer)) {
    return { state, ok: false, message: 'Esta proposta não está mais disponível para aceite.' };
  }

  const windowError = transferWindowClosedError(state.currentDay);
  if (windowError) {
    return { state: expireStaleIncomingOffers(state), ok: false, message: windowError };
  }

  const todayIso = getCurrentCareerIsoDate(state);
  if (offer.expiresDate < todayIso) {
    return {
      state: expireStaleIncomingOffers(state),
      ok: false,
      message: 'O prazo desta proposta já expirou.',
    };
  }

  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const buyerClub = state.clubs.find((c) => c.id === offer.buyerClubId);
  if (!userClub || !buyerClub) {
    return { state, ok: false, message: 'Clube envolvido na negociação não encontrado.' };
  }

  const player = userClub.players.find((p) => p.id === offer.playerId);
  if (!player) {
    return {
      state: expireStaleIncomingOffers(state),
      ok: false,
      message: 'O atleta não pertence mais ao seu elenco.',
    };
  }

  if (isPlayerLoanedIntoClub(state, userClub.id, player.id)) {
    return {
      state,
      ok: false,
      message: `${player.shortName} está emprestado ao clube e não pode ser vendido.`,
    };
  }

  if (userClub.players.length <= MIN_SQUAD_TO_ACCEPT_SALE) {
    return {
      state,
      ok: false,
      message: `A venda deixaria o elenco abaixo do mínimo seguro de ${MIN_SQUAD_TO_ACCEPT_SALE} atletas.`,
    };
  }

  if (player.position === 'GK') {
    const remainingGks = userClub.players.filter((p) => p.position === 'GK' && p.id !== player.id);
    if (remainingGks.length === 0) {
      return {
        state,
        ok: false,
        message: 'Não é possível concluir a venda sem manter ao menos um goleiro no elenco.',
      };
    }
  }

  const fee = Math.max(0, Math.round(offer.feeOffer));
  const wasStarter = userClub.startingIds.includes(player.id);
  const movedPlayer: Player = {
    ...player,
    status: 'active',
    transferListed: false,
    loanListed: false,
    morale: clampNumber(player.morale + 3, 25, 100),
  };

  const clubsMoved = state.clubs.map((club) => {
    if (club.id === userClub.id) {
      const repaired = repairClubAfterPlayerDeparture(club, player);
      return {
        ...repaired,
        budget: club.budget + fee,
      };
    }
    if (club.id === buyerClub.id) {
      const nextPlayers = club.players.some((p) => p.id === movedPlayer.id)
        ? club.players
        : [...club.players, movedPlayer];
      const nextStartingIds =
        club.startingIds.length >= 11
          ? club.startingIds
          : [...club.startingIds, movedPlayer.id].slice(0, 11);
      return {
        ...club,
        budget: Math.max(0, club.budget - fee),
        players: nextPlayers,
        startingIds: nextStartingIds,
      };
    }
    return club;
  });

  const transferId = makeTransferSettlementId(state.currentDay, player.id, userClub.id, buyerClub.id);
  const sellOnResult = settleSellOnTransfer({
    player,
    sellerClubId: userClub.id,
    buyerClubId: buyerClub.id,
    transferFee: fee,
    transferId,
    day: state.currentDay,
    clubs: clubsMoved,
    finances: state.finances,
  });

  const finalBuyerPlayer: Player = {
    ...sellOnResult.player,
    status: 'active',
    transferListed: false,
    loanListed: false,
  };

  const finalClubs = sellOnResult.clubs.map((club) =>
    club.id === buyerClub.id
      ? {
          ...club,
          players: club.players.map((p) => (p.id === player.id ? finalBuyerPlayer : p)),
        }
      : club
  );

  const updatedUserClub = finalClubs.find((c) => c.id === userClub.id);
  const ledgerRef = `incoming-offer:${offer.id}`;
  const saleLedgerEntry: FinanceEntry = {
    id: `fin-incoming-sale-${offer.id}`,
    day: state.currentDay,
    label: `Venda de ${player.name} ao ${buyerClub.shortName}`,
    amount: fee,
    clubId: userClub.id,
    balanceAfter: updatedUserClub?.budget ?? userClub.budget + fee,
    sourceRef: ledgerRef,
    category: 'transferencia',
  };

  const nextFinances = sellOnResult.finances.some((entry) => entry.sourceRef === ledgerRef)
    ? sellOnResult.finances
    : [saleLedgerEntry, ...sellOnResult.finances].slice(0, 60);

  const nextOffers: IncomingTransferOffer[] = offers.map((item) => {
    if (item.id === offer.id) {
      return {
        ...item,
        status: 'accepted',
        buyerResponseNote: 'Acordo assinado e transferência registrada.',
      };
    }
    if (item.playerId === offer.playerId && isIncomingOfferActive(item)) {
      return {
        ...item,
        status: 'withdrawn',
        buyerResponseNote: `Negociação encerrada após venda de ${player.shortName} ao ${buyerClub.shortName}.`,
      };
    }
    return item;
  });

  const nextBoardConfidence =
    fee >= Math.round(offer.marketValuation * 1.25)
      ? clampNumber(state.boardConfidence + 2, 0, 100)
      : state.boardConfidence;
  const nextSupporterConfidence =
    offer.isArchRival && (wasStarter || player.importance === 'Pilar')
      ? clampNumber(state.supporterConfidence - 4, 0, 100)
      : state.supporterConfidence;

  const saleNews: NewsItem = {
    id: `news-incoming-accepted-${offer.id}`,
    day: state.currentDay,
    category: 'transferencias',
    title: `Negócio fechado: ${userClub.shortName} vende ${player.shortName} ao ${buyerClub.shortName}`,
    body: `O ${userClub.name} aceitou a proposta de ${formatCompactBrl(fee)} enviada pelo ${buyerClub.name} por ${player.name}. A receita foi creditada no caixa e o elenco já foi reajustado.`,
    read: false,
  };

  return {
    state: {
      ...state,
      clubs: finalClubs,
      finances: nextFinances,
      incomingTransferOffers: nextOffers,
      boardConfidence: nextBoardConfidence,
      supporterConfidence: nextSupporterConfidence,
      news: [saleNews, ...state.news].slice(0, 60),
    },
    ok: true,
    message: `Venda de ${player.name} ao ${buyerClub.shortName} concluída por ${formatCompactBrl(fee)}.`,
  };
}

/**
 * Rejects an active incoming transfer offer, applying realistic morale, board, and fan
 * reactions depending on buyer stature, urgency, and rivalry context.
 */
export function rejectIncomingTransferOffer(
  state: GameState,
  offerId: string
): { state: GameState; ok: boolean; message: string } {
  const offers = state.incomingTransferOffers ?? [];
  const offer = offers.find((o) => o.id === offerId);
  if (!offer) {
    return { state, ok: false, message: 'Proposta de transferência não encontrada.' };
  }
  if (!isIncomingOfferActive(offer)) {
    return { state, ok: false, message: 'Esta proposta não está mais pendente.' };
  }

  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const player = userClub?.players.find((p) => p.id === offer.playerId);
  const isMuchBiggerBuyer = Boolean(userClub && offer.buyerReputation >= userClub.reputation + 8);
  const isIrrefusable = offer.urgency === 'irrefusable';
  const isLowball = offer.feeOffer < Math.round(offer.marketValuation * 0.95);

  let moraleDelta = 0;
  let supporterDelta = 0;
  let boardDelta = 0;
  let note = 'Proposta recusada pela diretoria; atleta permanece integrado ao elenco.';
  let newsTitle = `Proposta recusada: ${userClub?.shortName ?? 'Clube'} mantém ${offer.playerName}`;
  let newsBody = `A diretoria recusou a oferta de ${formatCompactBrl(offer.feeOffer)} feita pelo ${offer.buyerClubShortName} por ${offer.playerName}.`;

  if (isIrrefusable || isMuchBiggerBuyer) {
    moraleDelta = isIrrefusable && isMuchBiggerBuyer ? -8 : isIrrefusable ? -6 : -5;
    if (isIrrefusable) {
      boardDelta = -2;
    }
    note = 'Jogador lamentou a recusa, mas segue integrado ao grupo.';
    newsTitle = `${offer.playerName} lamenta recusa a investida do ${offer.buyerClubShortName}`;
    newsBody = `O clube rejeitou a proposta pesada de ${formatCompactBrl(offer.feeOffer)} do ${offer.buyerClubName}. ${note}`;
  } else if (offer.isArchRival || isLowball) {
    moraleDelta = 2;
    supporterDelta = 2;
    note = offer.isArchRival
      ? 'Torcida e vestiário elogiaram a firmeza ao recusar a investida do arquirrival.'
      : 'Elenco e torcida aprovaram a recusa a uma proposta abaixo do valor de mercado.';
    newsTitle = offer.isArchRival
      ? `Recusa firme: ${userClub?.shortName ?? 'Clube'} barra investida do arquirrival por ${offer.playerName}`
      : `Clube bate o pé e recusa oferta baixa por ${offer.playerName}`;
    newsBody = `A oferta de ${formatCompactBrl(offer.feeOffer)} do ${offer.buyerClubName} foi rejeitada imediatamente. ${note}`;
  }

  const nextClubs =
    userClub && player && moraleDelta !== 0
      ? state.clubs.map((club) =>
          club.id === userClub.id
            ? {
                ...club,
                players: club.players.map((p) =>
                  p.id === player.id
                    ? { ...p, morale: clampNumber(p.morale + moraleDelta, 20, 100) }
                    : p
                ),
              }
            : club
        )
      : state.clubs;

  const nextOffers: IncomingTransferOffer[] = offers.map((item) =>
    item.id === offer.id
      ? {
          ...item,
          status: 'rejected',
          buyerResponseNote: note,
        }
      : item
  );

  const rejectNews: NewsItem = {
    id: `news-incoming-rejected-${offer.id}`,
    day: state.currentDay,
    category: 'transferencias',
    title: newsTitle,
    body: newsBody,
    read: false,
  };

  return {
    state: {
      ...state,
      clubs: nextClubs,
      boardConfidence: clampNumber(state.boardConfidence + boardDelta, 0, 100),
      supporterConfidence: clampNumber(state.supporterConfidence + supporterDelta, 0, 100),
      incomingTransferOffers: nextOffers,
      news: [rejectNews, ...state.news].slice(0, 60),
    },
    ok: true,
    message: note,
  };
}

/**
 * Sends a counter-offer to the buying club with up to 2 rounds:
 * - `requestedFee <= maxBuyerBudget`: buyer accepts the demand (`accepted_by_buyer`), awaiting user confirmation.
 * - `requestedFee <= maxBuyerBudget * 1.15`: buyer meets halfway (`improved_offer`).
 * - `requestedFee > maxBuyerBudget * 1.15`: buyer walks away (`withdrawn`).
 */
export function counterIncomingTransferOffer(
  state: GameState,
  offerId: string,
  requestedFee: number
): {
  state: GameState;
  ok: boolean;
  outcome: 'accepted_by_buyer' | 'improved_offer' | 'withdrawn';
  message: string;
} {
  const offers = state.incomingTransferOffers ?? [];
  const offer = offers.find((o) => o.id === offerId);
  if (!offer) {
    return {
      state,
      ok: false,
      outcome: 'withdrawn',
      message: 'Proposta de transferência não encontrada.',
    };
  }
  if (!isIncomingOfferActive(offer)) {
    return {
      state,
      ok: false,
      outcome: 'withdrawn',
      message: 'Esta proposta não está mais aberta para contraproposta.',
    };
  }

  const windowError = transferWindowClosedError(state.currentDay);
  if (windowError) {
    return {
      state: expireStaleIncomingOffers(state),
      ok: false,
      outcome: 'withdrawn',
      message: windowError,
    };
  }

  const todayIso = getCurrentCareerIsoDate(state);
  if (offer.expiresDate < todayIso) {
    return {
      state: expireStaleIncomingOffers(state),
      ok: false,
      outcome: 'withdrawn',
      message: 'O prazo desta proposta já expirou.',
    };
  }

  const cleanRequested = Math.round(requestedFee);
  if (!Number.isFinite(cleanRequested) || cleanRequested <= offer.feeOffer) {
    return {
      state,
      ok: false,
      outcome: 'withdrawn',
      message: 'A contraproposta precisa ser maior do que o valor atual oferecido.',
    };
  }

  if (offer.counterRounds >= MAX_COUNTER_ROUNDS) {
    return {
      state,
      ok: false,
      outcome: 'withdrawn',
      message: `Limite de ${MAX_COUNTER_ROUNDS} rodadas de contraproposta atingido para esta negociação.`,
    };
  }

  const nextRounds = offer.counterRounds + 1;
  const stretchCeiling = Math.round(offer.maxBuyerBudget * 1.15);

  if (cleanRequested <= offer.maxBuyerBudget) {
    const note = `Pedida de ${formatCompactBrl(cleanRequested)} aceita pelo comprador! Confirme para selar a venda.`;
    const nextUrgency: IncomingTransferOffer['urgency'] =
      cleanRequested >= Math.round(offer.marketValuation * 1.35) ? 'irrefusable' : 'urgent';
    const nextOffers: IncomingTransferOffer[] = offers.map((item) =>
      item.id === offer.id
        ? {
            ...item,
            feeOffer: cleanRequested,
            counterAmount: cleanRequested,
            counterRounds: nextRounds,
            status: 'pending',
            urgency: nextUrgency,
            buyerResponseNote: note,
          }
        : item
    );

    return {
      state: {
        ...state,
        incomingTransferOffers: nextOffers,
      },
      ok: true,
      outcome: 'accepted_by_buyer',
      message: note,
    };
  }

  if (cleanRequested <= stretchCeiling && offer.feeOffer < offer.maxBuyerBudget) {
    const midpoint = Math.round((offer.feeOffer + offer.maxBuyerBudget) / 2);
    const improvedFee = Math.min(offer.maxBuyerBudget, Math.max(offer.feeOffer + 1, midpoint));
    const note = `${offer.buyerClubShortName} não chegou à pedida, mas elevou a oferta para ${formatCompactBrl(improvedFee)} como contraproposta.`;
    const nextUrgency: IncomingTransferOffer['urgency'] =
      improvedFee >= Math.round(offer.marketValuation * 1.35) ? 'irrefusable' : 'urgent';
    const nextOffers: IncomingTransferOffer[] = offers.map((item) =>
      item.id === offer.id
        ? {
            ...item,
            feeOffer: improvedFee,
            counterAmount: cleanRequested,
            counterRounds: nextRounds,
            status: 'countered',
            urgency: nextUrgency,
            buyerResponseNote: note,
          }
        : item
    );

    return {
      state: {
        ...state,
        incomingTransferOffers: nextOffers,
      },
      ok: true,
      outcome: 'improved_offer',
      message: note,
    };
  }

  const withdrawNote = `${offer.buyerClubShortName} encerrou a negociação: pedida de ${formatCompactBrl(cleanRequested)} ultrapassou o teto financeiro do comprador.`;
  const nextOffers: IncomingTransferOffer[] = offers.map((item) =>
    item.id === offer.id
      ? {
          ...item,
          counterAmount: cleanRequested,
          counterRounds: nextRounds,
          status: 'withdrawn',
          buyerResponseNote: withdrawNote,
        }
      : item
  );

  const withdrawNews: NewsItem = {
    id: `news-incoming-withdrawn-${offer.id}-r${nextRounds}`,
    day: state.currentDay,
    category: 'transferencias',
    title: `Negociação encerrada: ${offer.buyerClubShortName} desiste de ${offer.playerName}`,
    body: withdrawNote,
    read: false,
  };

  return {
    state: {
      ...state,
      incomingTransferOffers: nextOffers,
      news: [withdrawNews, ...state.news].slice(0, 60),
    },
    ok: true,
    outcome: 'withdrawn',
    message: withdrawNote,
  };
}
