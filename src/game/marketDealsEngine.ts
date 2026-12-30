import type {
  Club,
  ClubExtended,
  FinanceEntry,
  GameState,
  NewsItem,
  Player,
  TransferAppearanceBonus,
  TransferInstallment,
} from './types';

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
