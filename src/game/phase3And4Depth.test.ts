import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGameState } from './worldGenerator';
import { migrateGameState } from './migration';
import { getUserClub } from './simulationLoop';
import {
  applyDebtInterestAndInstallment,
  canClubAffordSigning,
  evaluateAgentExternalApproach,
  evaluateClubCreditPolicy,
  evaluateMidSeasonBudgetBargain,
  getDisplayStadiumName,
  processStadiumNamingRightsMonthly,
  resolveAgentExternalApproach,
  resolveBudgetBargain,
  resolvePlayerAgent,
  signStadiumNamingRights,
} from './clubEconomyDepth';
import {
  AMBASSADOR_MAX_COMMERCIAL_BONUS_PCT,
  AMBASSADOR_MAX_SCOUTING_REP_BONUS,
  AMBASSADOR_MAX_YOUTH_MORALE_BONUS,
  CLUB_LEGEND_CRITERIA,
  LEGEND_BUST_YOUTH_MORALE_BONUS,
  MAX_ACTIVE_AMBASSADORS,
  MAX_ACTIVE_SQUAD_RELATIONS,
  SQUAD_RELATION_COOLDOWN_DAYS,
  activateClubAmbassador,
  applySuccessorInheritance,
  computeSquadPairRelationsImpact,
  evaluateClubLegends,
  evaluateSquadDepthPlan,
  inaugurateLegendBust,
  observeExternalMatch,
  pruneExpiredClubAmbassadors,
  recordCoachMethodLegacy,
  updateSquadPairRelations,
} from './squadDepthAndLegacy';
import type { GameState, MatchFixture, Player } from './types';

function createTestCareer(clubId = 'clb-rubro', leagueId = 'br-serie-a-2026', seed = 20260401): GameState {
  return createNewGameState({
    userClubId: clubId,
    leagueId,
    coach: { name: 'Técnico Arquiteto', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

// ============================================================================
// FASE 3: ECONOMIA PROFUNDA DO CLUBE
// ============================================================================

test('3.1 evaluateClubCreditPolicy blocks expensive signings above credit ceiling and explains recovery', () => {
  const state = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const club = getUserClub(state);

  const healthyClub = { ...club, budget: 25_000_000, debt: 1_000_000 };
  const healthyPolicy = evaluateClubCreditPolicy(healthyClub);
  assert.equal(healthyPolicy.severity, 'normal');
  assert.equal(healthyPolicy.isTransferBlocked, false);
  assert.equal(healthyPolicy.requiredSalesBrl, 0);
  assert.equal(canClubAffordSigning(healthyClub, 5_000_000).allowed, true);

  const overIndebtedClub = {
    ...club,
    budget: -1_500_000,
    debt: healthyPolicy.creditCeilingBrl + 15_000_000,
  };
  const cutPolicy = evaluateClubCreditPolicy(overIndebtedClub);
  assert.equal(cutPolicy.severity, 'corte_total');
  assert.equal(cutPolicy.creditCutActive, true);
  assert.equal(cutPolicy.isTransferBlocked, true);
  assert.equal(cutPolicy.maxSigningBudgetBrl, 0);
  assert.ok(cutPolicy.debtToRevenueRatio > 0.85);
  assert.ok(cutPolicy.requiredSalesBrl > 0);
  assert.ok(cutPolicy.explanation.includes('Corte de crédito ativo'));
  assert.ok(cutPolicy.recoverySteps.length >= 2);

  const expensiveAttempt = canClubAffordSigning(overIndebtedClub, 2_000_000);
  assert.equal(expensiveAttempt.allowed, false);
  assert.equal(canClubAffordSigning(overIndebtedClub, 0).allowed, true);
});

test('3.1 applyDebtInterestAndInstallment amortizes with cash, capitalizes without cash, and is idempotent per day', () => {
  const state = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const baseClub = getUserClub(state);

  const solventClub = { ...baseClub, budget: 10_000_000, debt: 2_000_000 };
  const paid = applyDebtInterestAndInstallment(solventClub, 30);
  assert.equal(paid.skippedDuplicateDay, false);
  assert.ok(paid.interestChargedBrl > 0);
  assert.ok(paid.principalPaidBrl > 0);
  assert.equal(paid.capitalizedBrl, 0);
  assert.ok(paid.debtAfterBrl < paid.debtBeforeBrl);
  assert.ok(paid.club.budget < solventClub.budget);
  assert.ok(paid.financeEntry !== null);

  // Calling again on the same day must not double-charge
  const duplicate = applyDebtInterestAndInstallment(paid.club, 30);
  assert.equal(duplicate.skippedDuplicateDay, true);
  assert.equal(duplicate.debtAfterBrl, paid.debtAfterBrl);
  assert.equal(duplicate.installmentPaidBrl, 0);

  // Zero cash capitalizes unpaid interest into debt
  const dryClub = { ...baseClub, budget: 0, debt: 5_000_000 };
  const capitalized = applyDebtInterestAndInstallment(dryClub, 60);
  assert.equal(capitalized.installmentPaidBrl, 0);
  assert.ok(capitalized.capitalizedBrl > 0);
  assert.equal(capitalized.debtAfterBrl, dryClub.debt + capitalized.capitalizedBrl);
});

test('3.2 mid-season budget bargain fires only for real cause and updates budget, objective, and careerEventLog', () => {
  const base = createTestCareer('clb-d-portuguesa', 'br-serie-d-2026');

  // Round 1 -> outside mid-season window
  const earlyEval = evaluateMidSeasonBudgetBargain(base);
  assert.equal(earlyEval.eligible, false);
  assert.equal(earlyEval.proposal, null);

  // Simulate mid-season fixtures where user club leads the league (1st place vs target Top 10)
  const userClubId = base.userClubId;
  const midRound = Math.max(5, Math.floor(base.totalRounds * 0.5));
  const craftedFixtures: MatchFixture[] = base.fixtures.map((f) => {
    if ((f.competitionId ?? base.leagueId) !== base.leagueId || f.round > midRound) return f;
    if (f.homeClubId === userClubId) {
      return { ...f, played: true, homeGoals: 3, awayGoals: 0 };
    }
    if (f.awayClubId === userClubId) {
      return { ...f, played: true, homeGoals: 0, awayGoals: 2 };
    }
    return { ...f, played: true, homeGoals: 1, awayGoals: 1 };
  });

  const midState: GameState = {
    ...base,
    currentRound: midRound,
    currentDay: 120,
    fixtures: craftedFixtures,
    objectives: [
      {
        id: 'obj-rank-mid',
        title: 'Terminar entre os 10 primeiros',
        category: 'esportiva',
        targetRankMax: 10,
        status: 'em_andamento',
      },
    ],
  };

  const aboveEval = evaluateMidSeasonBudgetBargain(midState);
  assert.equal(aboveEval.eligible, true);
  assert.ok(aboveEval.proposal !== null);
  assert.equal(aboveEval.proposal.trigger, 'acima_meta');
  assert.ok(aboveEval.proposal.budgetDeltaBrl > 0);
  assert.ok(aboveEval.proposal.proposedTargetRankMax < 10);

  const budgetBefore = getUserClub(midState).budget;
  const accepted = resolveBudgetBargain(midState, true, aboveEval.proposal);
  assert.equal(accepted.error, undefined);
  assert.equal(accepted.resolved?.status, 'accepted');
  assert.equal(getUserClub(accepted.state).budget, budgetBefore + aboveEval.proposal.budgetDeltaBrl);
  assert.equal(accepted.state.objectives[0].targetRankMax, aboveEval.proposal.proposedTargetRankMax);
  assert.ok(
    (accepted.state.careerEventLog?.entries ?? []).some(
      (e) => e.sourceCommand === 'resolve_budget_bargain'
    )
  );
  assert.ok(
    (accepted.state.coachHistory?.decisionsLog ?? []).some((d) =>
      d.summary.includes('Barganha de orçamento aceita')
    )
  );

  // Already resolved this season -> cannot trigger again
  const repeatEval = evaluateMidSeasonBudgetBargain(accepted.state);
  assert.equal(repeatEval.eligible, false);

  // Also verify below-target bargain
  const losingFixtures: MatchFixture[] = base.fixtures.map((f) => {
    if ((f.competitionId ?? base.leagueId) !== base.leagueId || f.round > midRound) return f;
    if (f.homeClubId === userClubId) {
      return { ...f, played: true, homeGoals: 0, awayGoals: 3 };
    }
    if (f.awayClubId === userClubId) {
      return { ...f, played: true, homeGoals: 3, awayGoals: 0 };
    }
    return { ...f, played: true, homeGoals: 2, awayGoals: 1 };
  });
  const strugglingState: GameState = {
    ...midState,
    fixtures: losingFixtures,
    objectives: [
      {
        id: 'obj-rank-struggle',
        title: 'Terminar entre os 4 primeiros',
        category: 'esportiva',
        targetRankMax: 4,
        status: 'em_andamento',
      },
    ],
  };
  const belowEval = evaluateMidSeasonBudgetBargain(strugglingState);
  assert.equal(belowEval.eligible, true);
  assert.equal(belowEval.proposal?.trigger, 'abaixo_meta');
  assert.ok((belowEval.proposal?.proposedTargetRankMax ?? 0) > 4);
});

test('3.3 stadium naming rights generates monthly revenue, updates display name, and reverts on expiry', () => {
  const base = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const userClub = getUserClub(base);
  const originalName = userClub.stadium;

  const signed = signStadiumNamingRights(base, {
    sponsorName: 'Banco Horizonte',
    commercialName: 'Arena Banco Horizonte',
    monthlyValueBrl: 450_000,
    durationDays: 90,
  });
  assert.equal(signed.error, undefined);
  assert.ok(signed.contract !== null);
  assert.equal(signed.contract.originalName, originalName);
  assert.equal(getDisplayStadiumName(getUserClub(signed.state)), 'Arena Banco Horizonte');

  // Month 1 payment
  const day31State: GameState = { ...signed.state, currentDay: signed.contract.startDay + 30 };
  const budgetBeforePay = getUserClub(day31State).budget;
  const pay1 = processStadiumNamingRightsMonthly(day31State);
  assert.equal(pay1.payments.length, 1);
  assert.equal(pay1.payments[0].amountBrl, 450_000);
  assert.equal(getUserClub(pay1.state).budget, budgetBeforePay + 450_000);
  assert.equal(pay1.expiredContracts.length, 0);
  assert.equal(getDisplayStadiumName(getUserClub(pay1.state)), 'Arena Banco Horizonte');

  // Calling again 5 days later does NOT double-pay
  const payTooSoon = processStadiumNamingRightsMonthly({
    ...pay1.state,
    currentDay: day31State.currentDay + 5,
  });
  assert.equal(payTooSoon.payments.length, 0);

  // Reactive display name automatically falls back if currentDay > endDay
  assert.equal(
    getDisplayStadiumName(getUserClub(pay1.state), signed.contract.endDay + 1),
    originalName
  );

  // Processing past expiry restores originalName automatically and marks renewalEligible
  const expired = processStadiumNamingRightsMonthly({
    ...pay1.state,
    currentDay: signed.contract.endDay + 1,
  });
  assert.equal(expired.expiredContracts.length, 1);
  assert.equal(expired.expiredContracts[0].originalName, originalName);
  const clubAfterExpiry = getUserClub(expired.state);
  assert.equal(clubAfterExpiry.stadiumNamingRights, null);
  assert.equal(clubAfterExpiry.stadium, originalName);
  assert.equal(getDisplayStadiumName(clubAfterExpiry), originalName);
  assert.equal(clubAfterExpiry.lastExpiredNamingRights?.renewalEligible, true);
});

test('3.4 player agents are deterministic and refusing an external approach causes real morale & press consequences', () => {
  const base = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const club = getUserClub(base);
  const star = [...club.players].sort((a, b) => b.overall - a.overall)[0];

  const agentA = resolvePlayerAgent(star, 999001);
  const agentB = resolvePlayerAgent(star, 999001);
  assert.deepEqual(agentA, agentB);
  assert.ok(['agressivo', 'diplomatico', 'ganancioso', 'leal'].includes(agentA.personality));
  assert.ok(agentA.commissionPct >= 5 && agentA.commissionPct <= 15);

  // Force aggressive agent + expiring contract + high performance to guarantee real trigger
  const pressuredPlayer: Player = {
    ...star,
    contractYears: 1,
    morale: 56,
    goals: 8,
    averageRating: 7.5,
    agent: {
      id: 'agt-test-01',
      name: 'Marcos Valente',
      personality: 'agressivo',
      commissionPct: 12,
      relationWithClub: 60,
    },
  };
  const stateWithStar: GameState = {
    ...base,
    clubs: base.clubs.map((c) =>
      c.id === club.id
        ? { ...c, players: c.players.map((p) => (p.id === star.id ? pressuredPlayer : p)) }
        : c
    ),
  };

  const evalApproach = evaluateAgentExternalApproach(stateWithStar, pressuredPlayer);
  assert.equal(evalApproach.triggered, true);
  assert.ok(evalApproach.approach !== null);
  assert.equal(evalApproach.approach.refusalConsequences.pressLeak, true);
  assert.ok(evalApproach.approach.refusalConsequences.playerMoraleDelta < 0);

  const refused = resolveAgentExternalApproach(stateWithStar, evalApproach.approach, 'recusar');
  assert.equal(refused.error, undefined);
  const starAfterRefusal = getUserClub(refused.state).players.find((p) => p.id === star.id)!;
  assert.ok(starAfterRefusal.morale < pressuredPlayer.morale);
  assert.ok((starAfterRefusal.agent?.relationWithClub ?? 100) < 60);
  assert.ok(refused.state.supporterConfidence < stateWithStar.supporterConfidence);
  assert.ok(refused.state.news.some((n) => n.category === 'imprensa' && n.title.includes(star.shortName)));

  // Renewing resolves positively, raises wage and deducts commission
  const renewed = resolveAgentExternalApproach(stateWithStar, evalApproach.approach, 'renovar');
  assert.equal(renewed.error, undefined);
  const starAfterRenew = getUserClub(renewed.state).players.find((p) => p.id === star.id)!;
  assert.ok(starAfterRenew.weeklyWage > pressuredPlayer.weeklyWage);
  assert.ok(starAfterRenew.contractYears >= 3);
  assert.ok(starAfterRenew.morale > pressuredPlayer.morale);
  assert.ok(getUserClub(renewed.state).budget < getUserClub(stateWithStar).budget);
});

// ============================================================================
// FASE 4: PROFUNDIDADE DE ELENCO, LENDAS E LEGADO
// ============================================================================

test('4.1 evaluateSquadDepthPlan detects uncovered sectors and recommends mercado, emprestimo, or base', () => {
  const base = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const club = getUserClub(base);

  // Strip all ST (ATA) players and youth ST from a wealthy club -> should recommend 'mercado'
  const strippedRichClub = {
    ...club,
    budget: 20_000_000,
    debt: 0,
    players: club.players.filter((p) => p.position !== 'ST'),
    youthAcademy: (club.youthAcademy ?? []).filter((p) => p.position !== 'ST'),
  };
  const richPlan = evaluateSquadDepthPlan(strippedRichClub);
  const ataAlert = richPlan.alerts.find((a) => a.sector === 'ATA');
  assert.ok(ataAlert !== undefined);
  assert.ok(ataAlert.missingCount >= 3);
  assert.equal(ataAlert.recommendedAction, 'mercado');

  // Same stripped club under credit cut without academy ST -> should recommend 'emprestimo'
  const creditCutClub = {
    ...strippedRichClub,
    budget: -500_000,
    debt: 200_000_000,
  };
  const cutPlan = evaluateSquadDepthPlan(creditCutClub);
  const cutAtaAlert = cutPlan.alerts.find((a) => a.sector === 'ATA');
  assert.ok(cutAtaAlert !== undefined);
  assert.equal(cutAtaAlert.recommendedAction, 'emprestimo');

  // Club with ready academy GK covering a youth/backup gap -> recommends 'base'
  const academyGk: Player = {
    ...club.players.find((p) => p.position === 'GK')!,
    id: 'yth-gk-ready',
    age: 18,
    overall: 64,
    potential: 80,
    isYouthProspect: true,
  };
  const oneGkOnly = club.players.find((p) => p.position === 'GK')!;
  const clubWithAcademyCover = {
    ...club,
    players: [...club.players.filter((p) => p.position !== 'GK'), oneGkOnly],
    youthAcademy: [...(club.youthAcademy ?? []).filter((p) => p.position !== 'GK'), academyGk],
  };
  const basePlan = evaluateSquadDepthPlan(clubWithAcademyCover);
  const gkAlert = basePlan.alerts.find((a) => a.sector === 'GOL');
  assert.ok(gkAlert !== undefined);
  assert.equal(gkAlert.recommendedAction, 'base');
});

test('4.2 club legends enforces strict objective criteria and inaugurateLegendBust boosts youth morale', () => {
  const base = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const club = getUserClub(base);

  const randomVeteran: Player = {
    ...club.players[0],
    id: 'vet-random',
    name: 'Veterano Aleatório',
    shortName: 'Vet. Aleatório',
    age: 35,
    position: 'ST',
    appearances: 18,
    goals: 4,
    assists: 2,
    averageRating: 6.7,
  };

  const trueLegend: Player = {
    ...club.players[1],
    id: 'leg-real',
    name: 'Ídolo Histórico',
    shortName: 'Ídolo',
    age: 33,
    position: 'AM',
    appearances: 30,
    goals: 12,
    assists: 10,
    averageRating: 7.6,
    isYouthProspect: true,
    personality: {
      leadership: 90,
      ambition: 82,
      professionalism: 88,
      ego: 55,
      loyalty: 95,
      discipline: 86,
      benchTolerance: 72,
      pressureResistance: 88,
    },
  };

  const stateWithHistory: GameState = {
    ...base,
    clubs: base.clubs.map((c) =>
      c.id === club.id
        ? {
            ...c,
            captainId: trueLegend.id,
            players: [randomVeteran, trueLegend, ...c.players.slice(2)],
            youthAcademy: (c.youthAcademy ?? []).map((y) => ({ ...y, morale: 70 })),
          }
        : c
    ),
    playerHistory: {
      ...(base.playerHistory ?? {}),
      [trueLegend.id]: {
        playerId: trueLegend.id,
        playerName: trueLegend.name,
        previousClubs: [],
        titles: [
          `Campeão Brasileiro 2023 (${club.name})`,
          `Campeão da Copa 2024 (${club.name})`,
        ],
        injuries: [],
        transfers: [],
        overallProgression: [],
        seasons: [
          {
            season: 2022,
            clubId: club.id,
            clubName: club.name,
            appearances: 34,
            goals: 11,
            assists: 8,
            yellowCards: 2,
            redCards: 0,
            averageRating: 7.4,
            overall: 79,
            marketValue: 10_000_000,
            weeklyWage: 90_000,
          },
          {
            season: 2023,
            clubId: club.id,
            clubName: club.name,
            appearances: 36,
            goals: 14,
            assists: 9,
            yellowCards: 3,
            redCards: 0,
            averageRating: 7.6,
            overall: 81,
            marketValue: 12_000_000,
            weeklyWage: 100_000,
          },
          {
            season: 2024,
            clubId: club.id,
            clubName: club.name,
            appearances: 35,
            goals: 10,
            assists: 11,
            yellowCards: 1,
            redCards: 0,
            averageRating: 7.5,
            overall: 80,
            marketValue: 9_000_000,
            weeklyWage: 100_000,
          },
        ],
      },
    },
  };

  const legendEval = evaluateClubLegends(stateWithHistory, getUserClub(stateWithHistory));
  assert.ok(legendEval.legends.some((l) => l.playerId === trueLegend.id));
  assert.equal(legendEval.legends.some((l) => l.playerId === randomVeteran.id), false);
  const vetCandidate = legendEval.allEvaluated.find((c) => c.playerId === randomVeteran.id)!;
  assert.equal(vetCandidate.meetsAllCriteria, false);
  assert.ok(vetCandidate.unmetCriteria.length >= 3);
  assert.equal(CLUB_LEGEND_CRITERIA.minSeasonsAtClub, 4);

  // Random veteran cannot receive a bust
  const rejectedBust = inaugurateLegendBust(stateWithHistory, randomVeteran.id);
  assert.equal(rejectedBust.bust, null);
  assert.ok(rejectedBust.error?.includes('não cumpre todos os critérios'));

  // True legend receives bust and boosts academy youth morale by balanced +5
  const honored = inaugurateLegendBust(stateWithHistory, trueLegend.id);
  assert.equal(honored.error, undefined);
  assert.ok(honored.bust !== null);
  assert.equal(honored.bust.youthMoraleBonusApplied, LEGEND_BUST_YOUTH_MORALE_BONUS);
  const updatedClub = getUserClub(honored.state);
  assert.equal(updatedClub.legendBusts?.length, 1);
  if (updatedClub.youthAcademy.length > 0) {
    assert.equal(updatedClub.youthAcademy[0].morale, 70 + LEGEND_BUST_YOUTH_MORALE_BONUS);
  }

  // Duplicate bust is blocked
  const duplicateBust = inaugurateLegendBust(honored.state, trueLegend.id);
  assert.equal(duplicateBust.bust, null);
  assert.ok(duplicateBust.error?.includes('já possui busto'));
});

test('4.3 squad pair relations enforces cooldown (no daily spam), hard cap, expiry, and real impact', () => {
  let state = createTestCareer('clb-rubro', 'br-serie-a-2026');

  // First evaluation creates 1 relation
  const first = updateSquadPairRelations(state);
  assert.ok(first.createdRelation !== null);
  assert.equal(getUserClub(first.state).squadPairRelations?.length, 1);
  assert.ok(first.impact.activeCount === 1);
  state = first.state;

  // Next day (within 14-day cooldown) -> MUST NOT spawn daily micro-event
  const nextDay = updateSquadPairRelations({ ...state, currentDay: state.currentDay + 1 });
  assert.equal(nextDay.createdRelation, null);
  assert.ok(nextDay.skippedReason?.includes('Janela de intervalo'));

  // Advance across multiple cooldown windows up to MAX_ACTIVE_SQUAD_RELATIONS
  for (let step = 1; step <= 6; step += 1) {
    state = { ...state, currentDay: state.currentDay + SQUAD_RELATION_COOLDOWN_DAYS };
    const res = updateSquadPairRelations(state);
    state = res.state;
  }
  const activeCount = getUserClub(state).squadPairRelations?.length ?? 0;
  assert.ok(activeCount <= MAX_ACTIVE_SQUAD_RELATIONS);
  assert.ok(activeCount >= 1);

  const impact = computeSquadPairRelationsImpact(getUserClub(state), state.currentDay);
  assert.ok(impact.collectiveMoraleDelta >= -4 && impact.collectiveMoraleDelta <= 4);
  assert.ok(impact.trainingEfficiencyDeltaPct >= -6 && impact.trainingEfficiencyDeltaPct <= 6);

  // Far future prunes expired relations cleanly
  const expiredRes = updateSquadPairRelations({ ...state, currentDay: state.currentDay + 200 });
  assert.ok(expiredRes.expiredRelations.length >= 1);
});

test('4.4 coach method legacy transfers cleanly and never duplicates rivalries on rival switches', () => {
  const base = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const originClub = getUserClub(base);
  const rivalClub = base.clubs.find((c) => c.id !== originClub.id)!;

  // Inject reciprocal rivalries WITH intentional duplicates to test strict deduplication
  const stateWithRivals: GameState = {
    ...base,
    trainingFocus: 'posse',
    clubs: base.clubs.map((c) => {
      if (c.id === originClub.id) {
        return {
          ...c,
          tacticalStyle: 'posse',
          rivalries: [rivalClub.id, rivalClub.id, originClub.id],
        };
      }
      if (c.id === rivalClub.id) {
        return {
          ...c,
          rivalries: [originClub.id, originClub.id, rivalClub.id],
        };
      }
      return c;
    }),
  };

  const recorded = recordCoachMethodLegacy(stateWithRivals, originClub.id);
  assert.equal(recorded.error, undefined);
  assert.ok(recorded.snapshot !== null);
  assert.equal(recorded.snapshot.trainingMethod, 'posse');
  assert.equal(recorded.snapshot.tacticalStyle, 'posse');
  assert.ok(recorded.snapshot.infrastructureBonusPct >= 2 && recorded.snapshot.infrastructureBonusPct <= 12);

  const inherited = applySuccessorInheritance(recorded.state, {
    targetClubId: rivalClub.id,
    snapshot: recorded.snapshot,
    successorCoachName: 'Técnico Arquiteto',
  });
  assert.equal(inherited.error, undefined);
  assert.equal(inherited.isRivalSwitch, true);
  assert.ok(inherited.appliedBonusPct < recorded.snapshot.infrastructureBonusPct);
  assert.ok(inherited.deduplicatedRivalriesCount >= 2);

  const updatedOrigin = inherited.state.clubs.find((c) => c.id === originClub.id)!;
  const updatedRival = inherited.state.clubs.find((c) => c.id === rivalClub.id)!;
  assert.deepEqual(updatedOrigin.rivalries, [rivalClub.id]);
  assert.deepEqual(updatedRival.rivalries, [originClub.id]);
  assert.equal(updatedRival.tacticalStyle, 'posse');
  assert.equal(updatedRival.inheritedMethodBonusPct, inherited.appliedBonusPct);
});

test('4.5 club ambassadors enforce eligibility, bounded bonuses, cap and expiry', () => {
  const base = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const club = getUserClub(base);

  const youngster: Player = {
    ...club.players[0],
    id: 'young-ineligible',
    age: 19,
    appearances: 5,
  };
  const veteranIconA: Player = {
    ...club.players[1],
    id: 'icon-a',
    name: 'Veterano Ícone A',
    age: 34,
    appearances: 75,
    personality: {
      leadership: 86,
      ambition: 75,
      professionalism: 85,
      ego: 50,
      loyalty: 92,
      discipline: 85,
      benchTolerance: 80,
      pressureResistance: 85,
    },
  };
  const veteranIconB: Player = { ...veteranIconA, id: 'icon-b', name: 'Veterano Ícone B' };
  const veteranIconC: Player = { ...veteranIconA, id: 'icon-c', name: 'Veterano Ícone C' };

  let state: GameState = {
    ...base,
    clubs: base.clubs.map((c) =>
      c.id === club.id
        ? { ...c, players: [youngster, veteranIconA, veteranIconB, veteranIconC, ...c.players.slice(4)] }
        : c
    ),
  };

  // Ineligible player rejected
  const rejected = activateClubAmbassador(state, { playerId: youngster.id });
  assert.equal(rejected.ambassador, null);
  assert.ok(rejected.error?.includes('Condição de embaixador'));

  // Eligible icons activated with bounded bonuses
  const actA = activateClubAmbassador(state, {
    playerId: veteranIconA.id,
    role: 'marca_global',
    durationDays: 120,
  });
  assert.equal(actA.error, undefined);
  assert.ok(actA.ambassador !== null);
  assert.ok(actA.ambassador.commercialBonusPct <= AMBASSADOR_MAX_COMMERCIAL_BONUS_PCT);
  assert.ok(actA.ambassador.youthMoraleBonus <= AMBASSADOR_MAX_YOUTH_MORALE_BONUS);
  assert.ok(actA.ambassador.scoutingRepBonus <= AMBASSADOR_MAX_SCOUTING_REP_BONUS);
  state = actA.state;

  const actB = activateClubAmbassador(state, {
    playerId: veteranIconB.id,
    role: 'base_mentoria',
    durationDays: 120,
  });
  assert.equal(actB.error, undefined);
  state = actB.state;

  // Third simultaneous ambassador blocked by MAX_ACTIVE_AMBASSADORS (2)
  assert.equal(MAX_ACTIVE_AMBASSADORS, 2);
  const actC = activateClubAmbassador(state, { playerId: veteranIconC.id });
  assert.equal(actC.ambassador, null);
  assert.ok(actC.error?.includes('limite máximo'));

  // Prune after expiration
  const pruned = pruneExpiredClubAmbassadors({
    ...state,
    currentDay: state.currentDay + 125,
  });
  assert.equal(pruned.expired.length, 2);
  assert.equal(getUserClub(pruned.state).ambassadors?.length, 0);
});

test('4.5 observeExternalMatch produces deterministic tactical report without mutating fixture or result', () => {
  const base = createTestCareer('clb-rubro', 'br-serie-a-2026');
  const userFixture = base.fixtures.find(
    (f) => f.homeClubId === base.userClubId || f.awayClubId === base.userClubId
  )!;
  const externalFixture = base.fixtures.find(
    (f) => f.homeClubId !== base.userClubId && f.awayClubId !== base.userClubId
  )!;

  // Rejects user's own match
  const ownAttempt = observeExternalMatch(base, userFixture.id, 4);
  assert.equal(ownAttempt.report, null);
  assert.ok(ownAttempt.error?.includes('outros clubes'));

  // Populate a played external fixture and freeze deep snapshot to prove ZERO mutation
  const stateWithPlayedExternal: GameState = {
    ...base,
    fixtures: base.fixtures.map((f) =>
      f.id === externalFixture.id
        ? {
            ...f,
            played: true,
            homeGoals: 2,
            awayGoals: 1,
            stats: {
              homePossession: 59,
              awayPossession: 41,
              homeShots: 14,
              awayShots: 8,
              homeShotsOnTarget: 6,
              awayShotsOnTarget: 2,
              homeCorners: 5,
              awayCorners: 3,
              homeFouls: 11,
              awayFouls: 14,
              manOfTheMatch: 'Jogador Teste',
              tacticalSummary: 'Vitória sólida.',
            },
          }
        : f
    ),
  };

  const beforeSnapshot = structuredClone(stateWithPlayedExternal);
  const obs1 = observeExternalMatch(stateWithPlayedExternal, externalFixture.id, 4);
  const obs2 = observeExternalMatch(stateWithPlayedExternal, externalFixture.id, 4);

  assert.equal(obs1.error, undefined);
  assert.ok(obs1.report !== null);
  assert.deepEqual(obs1.report, obs2.report);
  assert.deepEqual(obs1.report.scoreline, { homeGoals: 2, awayGoals: 1 });
  assert.ok(obs1.report.homeReport.strengths.length > 0);
  assert.ok(obs1.report.awayReport.weaknesses.length > 0);
  assert.ok(obs1.report.homeReport.counterRecommendations.length > 0);

  // Higher scout level yields higher confidence
  const obsLow = observeExternalMatch(stateWithPlayedExternal, externalFixture.id, 1);
  assert.ok((obs1.report.confidencePct) > (obsLow.report?.confidencePct ?? 100));

  // Verify zero mutation of fixture, score, stats, or any part of GameState
  assert.deepEqual(stateWithPlayedExternal, beforeSnapshot);
});

test('legacy saves without Phase 3 & 4 optional fields migrate cleanly and evaluate safely', () => {
  const base = createTestCareer('clb-alviverde', 'br-serie-a-2026');
  const legacyRaw = structuredClone(base) as unknown as Record<string, unknown>;
  delete legacyRaw.pendingBudgetBargain;
  delete legacyRaw.budgetBargainHistory;
  delete legacyRaw.coachLegacySnapshots;

  const migrated = migrateGameState(legacyRaw as unknown as GameState);
  const club = getUserClub(migrated);

  assert.equal(getDisplayStadiumName(club), club.stadium);
  assert.ok(evaluateClubCreditPolicy(club).explanation.length > 10);
  assert.ok(evaluateSquadDepthPlan(club).sectors.length === 6);
  assert.ok(Array.isArray(evaluateClubLegends(migrated, club).legends));
  assert.equal(computeSquadPairRelationsImpact(club).activeCount, 0);
});
