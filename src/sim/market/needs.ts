import type {
  DecisionResult,
  SimClub,
  SimPlayer,
  SimPosition,
  SimPositionGroup,
  SimPositionNeed,
  SimTransferCandidate,
} from '../types';
import { getSimPositionGroup } from '../match/ratings';
import { computeSimMarketValue, estimateFairWeeklyWage } from './valuation';

const TARGET_GROUP_DEPTH: Record<SimPositionGroup, number> = {
  GK: 2,
  DEF: 7,
  MID: 7,
  FWD: 6,
};

const GROUP_REPRESENTATIVE: Record<SimPositionGroup, SimPosition> = {
  GK: 'GK',
  DEF: 'CB',
  MID: 'CM',
  FWD: 'ST',
};

/**
 * Evaluates squad positional needs:
 * lack of depth, old average age, expiring contracts < 1y, or quality below starter mean.
 */
export function evaluateSquadNeeds(club: SimClub): DecisionResult<SimPositionNeed[]> {
  const reasons: string[] = [];
  const activePlayers = club.players.filter((p) => !p.loanedOut);
  const starterMean =
    club.players
      .filter((p) => club.startingIds.includes(p.id))
      .reduce((s, p) => s + p.overall, 0) / Math.max(1, club.startingIds.length);

  const needs: SimPositionNeed[] = (['GK', 'DEF', 'MID', 'FWD'] as SimPositionGroup[]).map(
    (group) => {
      const grpPlayers = activePlayers.filter((p) => getSimPositionGroup(p.position) === group);
      const target = TARGET_GROUP_DEPTH[group];
      const shortage = Math.max(0, target - grpPlayers.length);
      const avgAge =
        grpPlayers.reduce((s, p) => s + p.age, 0) / Math.max(1, grpPlayers.length);
      const bestOvr = grpPlayers.reduce((m, p) => Math.max(m, p.overall), 0);
      const expiringCount = grpPlayers.filter((p) => p.contractYears <= 1).length;

      let urgency = shortage * 22;
      const gReasons: string[] = [];

      if (shortage > 0) {
        gReasons.push(`${group}: falta profundidade (${grpPlayers.length}/${target}).`);
      }
      if (bestOvr < starterMean - 2) {
        urgency += Math.round((starterMean - bestOvr) * 4.5);
        gReasons.push(`${group}: nível máximo (${bestOvr}) abaixo da média titular (${Math.round(starterMean)}).`);
      }
      if (avgAge >= 30) {
        urgency += 12;
        gReasons.push(`${group}: média de idade elevada (${avgAge.toFixed(1)} anos).`);
      }
      if (expiringCount >= 2) {
        urgency += 10;
        gReasons.push(`${group}: ${expiringCount} contratos próximos do fim.`);
      }

      if (urgency >= 25 && gReasons[0]) reasons.push(gReasons[0]);

      return {
        position: GROUP_REPRESENTATIVE[group],
        group,
        urgency: Math.min(100, urgency),
        reasons: gReasons,
      };
    }
  );

  needs.sort((a, b) => b.urgency - a.urgency);
  return { value: needs, reasons };
}

/**
 * Scores a candidate target:
 * nota = encaixe * qualidade * potencial * idade * preco
 */
export function scoreTransferTarget(
  buyer: SimClub,
  player: SimPlayer,
  sellerClubId: string | null,
  needs: SimPositionNeed[]
): SimTransferCandidate {
  const playerGroup = getSimPositionGroup(player.position);
  const matchingNeed = needs.find((n) => n.group === playerGroup);
  const urgency = matchingNeed?.urgency ?? 20;

  const archetypes = buyer.clubProfile?.archetypes ?? [];
  const isFormador = archetypes.includes('formador') || archetypes.includes('dependente_base');
  const isComprador = archetypes.includes('comprador') || archetypes.includes('rico');
  const isVendedor = archetypes.includes('vendedor') || archetypes.includes('endividado');

  const encaixe = 0.75 + (urgency / 100) * 0.65; // 0.75..1.40
  const qualidade = Math.max(0.55, player.overall / 75);
  const potencial = Math.max(0.75, player.potential / 80);
  let idade = player.age <= 23 ? 1.2 : player.age <= 27 ? 1.05 : player.age <= 30 ? 0.88 : 0.68;
  if (isFormador && player.age <= 22) idade *= 1.18;
  if (isVendedor && sellerClubId === null) idade *= 1.1;

  const val = player.marketValue || computeSimMarketValue(player);
  const askingPrice =
    sellerClubId === null
      ? Math.round(player.weeklyWage * 6)
      : Math.round(val * (player.transferListed ? 0.92 : 1.15));

  const budgetRatio = askingPrice / Math.max(250_000, buyer.budget);
  let preco = budgetRatio > 0.85 ? 0.25 : budgetRatio > 0.5 ? 0.72 : 1.15;
  if (isComprador && player.overall >= 76) preco *= 1.12;
  if (isVendedor && sellerClubId !== null && askingPrice > buyer.budget * 0.35) preco *= 0.6;

  const score = Number((encaixe * qualidade * potencial * idade * preco * 100).toFixed(2));
  const reasons = [
    `Encaixe ${playerGroup} (urgência ${urgency}%), OVR ${player.overall}/${player.potential}, ${player.age}a.`,
  ];

  return {
    sellerClubId,
    player,
    askingPrice,
    score,
    reasons,
  };
}

export function findTopTransferTargets(
  buyer: SimClub,
  allClubs: SimClub[],
  freeAgents: SimPlayer[],
  limit = 6
): DecisionResult<SimTransferCandidate[]> {
  const { value: needs, reasons } = evaluateSquadNeeds(buyer);
  const candidates: SimTransferCandidate[] = [];
  const archetypes = buyer.clubProfile?.archetypes ?? [];
  const maxSpendShare =
    archetypes.includes('endividado')
      ? 0.25
      : archetypes.includes('vendedor') || archetypes.includes('pequeno_sustentavel')
        ? 0.45
        : archetypes.includes('comprador') || archetypes.includes('rico')
          ? 0.8
          : 0.7;

  for (const fa of freeAgents) {
    const c = scoreTransferTarget(buyer, fa, null, needs);
    if (c.askingPrice <= buyer.budget * 0.75) {
      candidates.push(c);
    }
  }

  for (const club of allClubs) {
    if (club.id === buyer.id || club.players.length <= 19) continue;
    for (const p of club.players) {
      if (p.injuredDays > 20 || p.importance === 'Pilar') continue;
      const c = scoreTransferTarget(buyer, p, club.id, needs);
      if (c.askingPrice <= buyer.budget * maxSpendShare) {
        candidates.push(c);
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return {
    value: candidates.slice(0, limit),
    reasons,
  };
}

/**
 * Automated AI club squad maintenance guardrails:
 * - Squad size 22..35
 * - Never exceed budget
 * - Renew starters with < 12 months contract
 * - Loan out unused youngsters (<=21 outside top 18)
 */
export function runAiClubSquadMaintenance(
  club: SimClub,
  freeAgents: SimPlayer[],
  allClubs: SimClub[]
): DecisionResult<{ club: SimClub; freeAgentsRemaining: SimPlayer[]; events: string[] }> {
  let updatedClub = { ...club, players: club.players.map((p) => ({ ...p })), youthAcademy: [...club.youthAcademy] };
  let remainingFreeAgents = [...freeAgents];
  const events: string[] = [];

  // 1. Renew key starters/important players with contractYears <= 1
  updatedClub.players = updatedClub.players.map((p) => {
    const isStarter = updatedClub.startingIds.includes(p.id);
    if ((isStarter || p.importance === 'Pilar') && p.contractYears <= 1 && !p.loanedOut) {
      const fairWage = estimateFairWeeklyWage(p.overall, p.age);
      const nextWage = Math.min(Math.round(p.weeklyWage * 1.15), Math.round(fairWage * 1.15));
      if (updatedClub.budget > nextWage * 8) {
        events.push(`${club.shortName} renovou com titular ${p.shortName} (+2 anos).`);
        return {
          ...p,
          contractYears: p.contractYears + 2,
          weeklyWage: nextWage,
          morale: Math.min(95, p.morale + 5),
        };
      }
    }
    return p;
  });

  // 2. Loan out surplus youngsters if squad >= 28
  if (updatedClub.players.filter((p) => !p.loanedOut).length >= 28) {
    const starterSet = new Set(updatedClub.startingIds);
    const ranked = [...updatedClub.players].sort((a, b) => b.overall - a.overall);
    const top18Ids = new Set(ranked.slice(0, 18).map((p) => p.id));
    let loaned = false;
    updatedClub.players = updatedClub.players.map((p) => {
      if (!loaned && !p.loanedOut && p.age <= 21 && !starterSet.has(p.id) && !top18Ids.has(p.id)) {
        loaned = true;
        events.push(`${club.shortName} emprestou o jovem ${p.shortName} (${p.age}a) para ganhar rodagem.`);
        return { ...p, loanedOut: true };
      }
      return p;
    });
  }

  // 3. Enforce minimum 22 squad size via youth promotion or free agents (respecting budget!)
  while (updatedClub.players.length < 22) {
    if (updatedClub.youthAcademy.length > 0) {
      const bestYouth = [...updatedClub.youthAcademy].sort((a, b) => b.potential - a.potential)[0];
      updatedClub.youthAcademy = updatedClub.youthAcademy.filter((y) => y.id !== bestYouth.id);
      updatedClub.players.push({
        ...bestYouth,
        isYouthProspect: false,
        squadRole: 'Jovem',
        status: 'active',
        morale: 84,
      });
      events.push(`${club.shortName} promoveu ${bestYouth.shortName} da base para completar elenco.`);
    } else if (remainingFreeAgents.length > 0) {
      const affordable = remainingFreeAgents
        .filter((fa) => fa.weeklyWage * 6 <= updatedClub.budget * 0.4)
        .sort((a, b) => b.overall - a.overall)[0];
      if (!affordable) break;
      remainingFreeAgents = remainingFreeAgents.filter((fa) => fa.id !== affordable.id);
      updatedClub.budget -= Math.round(affordable.weeklyWage * 6);
      updatedClub.players.push({
        ...affordable,
        contractYears: Math.max(2, affordable.contractYears || 0),
        status: 'active',
        morale: 82,
      });
      events.push(`${club.shortName} trouxe ${affordable.shortName} sem custos de transferência.`);
    } else {
      break;
    }
  }

  // 4. Trim excess beyond 35 by releasing/transfer-listing lowest surplus
  if (updatedClub.players.length > 35) {
    const starterSet = new Set(updatedClub.startingIds);
    const keep = [...updatedClub.players].sort((a, b) => {
      const aStart = starterSet.has(a.id) ? 100 : 0;
      const bStart = starterSet.has(b.id) ? 100 : 0;
      return bStart + b.overall - (aStart + a.overall);
    });
    const dropped = keep.slice(35);
    updatedClub.players = keep.slice(0, 35);
    dropped.forEach((p) => {
      remainingFreeAgents.push({ ...p, status: 'free_agent', transferListed: false });
    });
    events.push(`${club.shortName} enxugou o elenco dentro do teto de 35 atletas.`);
  }

  // Keep variable unused check happy while preserving signature extensibility
  void allClubs;

  return {
    value: { club: updatedClub, freeAgentsRemaining: remainingFreeAgents, events },
    reasons: events,
  };
}
