import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createNewGameState } from './worldGenerator';
import { isFixtureConflictFreeOnDay } from './competitionsEngine';
import {
  compareTieBreakCriteria,
  computeContinentalQualificationSlots,
  drawCupEditionFormat,
  generateInternationalFriendlyInvite,
  getDivisionEconomicProfile,
  resolveInternationalFriendlyInvite,
  sortStandingsWithTieBreak,
  type CupEditionFormat,
} from './competitionsDepth';
import {
  FAN_ATTENDANCE_IMPACT_MAX,
  FAN_ATTENDANCE_IMPACT_MIN,
  FAN_BOARD_PRESSURE_MAX,
  FAN_BOARD_PRESSURE_MIN,
  FAN_MORALE_IMPACT_MAX,
  FAN_MORALE_IMPACT_MIN,
  FAN_TRANSFER_DELTA_MAX,
  FAN_TRANSFER_DELTA_MIN,
  buildPersonalizedBoardAdvice,
  computeFanMoodSnapshot,
  evaluateFanReactionToTransfer,
} from './fanAndBoardCausality';
import type { GameState, MatchFixture, StandingRow } from './types';

function createTestState(
  clubId = 'clb-rubro',
  leagueId = 'br-serie-a-2026',
  seed = 20260506
): GameState {
  return createNewGameState({
    userClubId: clubId,
    leagueId,
    coach: { name: 'Técnico Auditor', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed,
  });
}

function makeStandingRow(overrides: Partial<StandingRow> & { clubId: string }): StandingRow {
  return {
    clubId: overrides.clubId,
    clubName: overrides.clubName ?? `Clube ${overrides.clubId}`,
    shortName: overrides.shortName ?? overrides.clubId.slice(0, 3).toUpperCase(),
    colors: overrides.colors ?? { primary: '#111111', secondary: '#ffffff', accent: '#00aa55' },
    played: overrides.played ?? 38,
    won: overrides.won ?? 15,
    drawn: overrides.drawn ?? 10,
    lost: overrides.lost ?? 13,
    goalsFor: overrides.goalsFor ?? 48,
    goalsAgainst: overrides.goalsAgainst ?? 42,
    goalDiff: overrides.goalDiff ?? (overrides.goalsFor ?? 48) - (overrides.goalsAgainst ?? 42),
    points: overrides.points ?? (overrides.won ?? 15) * 3 + (overrides.drawn ?? 10),
    recentForm: overrides.recentForm ?? ['V', 'E', 'V', 'D', 'V'],
  };
}

function stripCommentsAndPreserveLineCount(source: string): string {
  // Remove block comments and single-line comments without mutating string literals
  let out = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (inSingle) {
      out += ch;
      if (ch === '\\' && i + 1 < source.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i += 1;
      continue;
    }

    if (inDouble) {
      out += ch;
      if (ch === '\\' && i + 1 < source.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i += 1;
      continue;
    }

    if (inTemplate) {
      out += ch;
      if (ch === '\\' && i + 1 < source.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '`') inTemplate = false;
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inTemplate = true;

    out += ch;
    i += 1;
  }

  return out;
}

// ============================================================================
// FASE 5: COMPETIÇÕES, AMISTOSOS, FORMATOS E SÉRIE C/D
// ============================================================================

test('5.2 generateInternationalFriendlyInvite is deterministic and conflict-free; decline is neutral and accept applies deterministic effects', () => {
  const state = createTestState('clb-rubro', 'br-serie-a-2026', 20260510);
  const inviteA = generateInternationalFriendlyInvite(state);
  const inviteB = generateInternationalFriendlyInvite(state);

  assert.ok(inviteA !== null, 'expected an international friendly invite in available calendar slot');
  assert.deepEqual(inviteA, inviteB, 'friendly invite generation must be strictly deterministic');
  assert.equal(inviteA.status, 'pending');
  assert.ok(inviteA.appearanceFeeBrl > 0);
  assert.ok(inviteA.estimatedStaminaDrain >= 7 && inviteA.estimatedStaminaDrain <= 18);
  assert.ok(inviteA.injuryRiskPct >= 4 && inviteA.injuryRiskPct <= 18);

  const allFixtures = [
    ...state.fixtures,
    ...(state.competitions ?? []).flatMap((comp) => comp.fixtures),
  ];
  assert.equal(
    isFixtureConflictFreeOnDay(allFixtures, state.userClubId, state.userClubId, inviteA.scheduledDay, 3),
    true,
    'scheduled friendly day must not collide with official calendar fixtures'
  );

  // Recusa deve ser neutra e explícita, sem qualquer punição invisível
  const declined = resolveInternationalFriendlyInvite(state, inviteA, false);
  const userBefore = state.clubs.find((c) => c.id === state.userClubId)!;
  const userAfterDecline = declined.state.clubs.find((c) => c.id === state.userClubId)!;
  assert.equal(declined.accepted, false);
  assert.equal(declined.invite.status, 'declined');
  assert.equal(declined.revenueBrl, 0);
  assert.equal(declined.reputationDelta, 0);
  assert.equal(declined.supporterConfidenceDelta, 0);
  assert.equal(declined.avgStaminaLoss, 0);
  assert.equal(declined.injuredPlayerIds.length, 0);
  assert.equal(userAfterDecline.budget, userBefore.budget);
  assert.equal(userAfterDecline.reputation, userBefore.reputation);
  assert.equal(declined.state.boardConfidence, state.boardConfidence);
  assert.equal(declined.state.supporterConfidence, state.supporterConfidence);
  assert.deepEqual(
    userAfterDecline.players.map((p) => p.stamina),
    userBefore.players.map((p) => p.stamina),
    'declining a friendly must not drain player stamina'
  );

  // Aceitar gera receita + desgaste determinístico e registra financeiro + notícia + careerEventLog
  const acceptedRun1 = resolveInternationalFriendlyInvite(state, inviteA, true);
  const acceptedRun2 = resolveInternationalFriendlyInvite(state, inviteA, true);
  assert.equal(acceptedRun1.accepted, true);
  assert.equal(acceptedRun1.invite.status, 'accepted');
  assert.ok(acceptedRun1.revenueBrl >= inviteA.appearanceFeeBrl);
  assert.ok(acceptedRun1.avgStaminaLoss > 0);
  assert.ok(acceptedRun1.matchSummary !== undefined);
  assert.deepEqual(acceptedRun1.matchSummary, acceptedRun2.matchSummary);
  assert.equal(acceptedRun1.revenueBrl, acceptedRun2.revenueBrl);
  assert.equal(acceptedRun1.avgStaminaLoss, acceptedRun2.avgStaminaLoss);
  assert.deepEqual(acceptedRun1.injuredPlayerIds, acceptedRun2.injuredPlayerIds);

  const userAfterAccept = acceptedRun1.state.clubs.find((c) => c.id === state.userClubId)!;
  assert.equal(userAfterAccept.budget, userBefore.budget + acceptedRun1.revenueBrl);
  assert.ok(
    acceptedRun1.state.finances.some((entry) => entry.sourceRef === inviteA.id),
    'accepted friendly must create a finance ledger entry'
  );
  assert.ok(
    (acceptedRun1.state.careerEventLog?.entries ?? []).some((e) => e.entityId === inviteA.id),
    'accepted friendly must be recorded in careerEventLog'
  );

  // Idempotência: resolver novamente um convite já resolvido não reaplica receita/desgaste
  const repeated = resolveInternationalFriendlyInvite(acceptedRun1.state, acceptedRun1.invite, true);
  assert.equal(repeated.skippedAlreadyResolved, true);
  assert.equal(repeated.revenueBrl, 0);
  const userAfterRepeat = repeated.state.clubs.find((c) => c.id === state.userClubId)!;
  assert.equal(userAfterRepeat.budget, userAfterAccept.budget);
});

test('5.3 drawCupEditionFormat is strictly deterministic, spans all 3 formats across editions, and provides PT-BR rules without random tiebreakers', () => {
  const spec1 = drawCupEditionFormat(20260506, 2026, 'copa-brasil');
  const spec2 = drawCupEditionFormat(20260506, 2026, 'copa-brasil');
  assert.deepEqual(spec1, spec2);
  assert.ok(spec1.regulationSummaryPtBr.length > 40);
  assert.ok(spec1.tieBreakCriteria.length >= 3);
  assert.equal(spec1.awayGoalsRule, false);

  const observedFormats = new Set<CupEditionFormat>();
  for (let year = 2026; year <= 2045; year++) {
    const drawn = drawCupEditionFormat(20260506, year, 'copa-brasil');
    observedFormats.add(drawn.format);
    assert.ok(drawn.label.trim().length > 0);
    assert.ok(drawn.regulationSummaryPtBr.includes(String(year)));
    assert.ok(drawn.tieBreakCriteria.length >= 3);
  }
  assert.equal(observedFormats.has('mata_mata_simples'), true);
  assert.equal(observedFormats.has('ida_e_volta'), true);
  assert.equal(observedFormats.has('grupos_e_mata_mata'), true);
});

test('5.5 getDivisionEconomicProfile gives Série C and Série D distinct economic and strategic identities vs Série A/B', () => {
  const serieA = getDivisionEconomicProfile(1);
  const serieB = getDivisionEconomicProfile(2);
  const serieC = getDivisionEconomicProfile(3);
  const serieD = getDivisionEconomicProfile(4);

  // Hierarquia estrita entre divisões
  assert.ok(serieA.tvQuotaMonthlyBaseBrl > serieB.tvQuotaMonthlyBaseBrl);
  assert.ok(serieB.tvQuotaMonthlyBaseBrl > serieC.tvQuotaMonthlyBaseBrl);
  assert.ok(serieC.tvQuotaMonthlyBaseBrl > serieD.tvQuotaMonthlyBaseBrl);

  assert.ok(serieA.winBonusBrl > serieB.winBonusBrl);
  assert.ok(serieB.winBonusBrl > serieC.winBonusBrl);
  assert.ok(serieC.winBonusBrl > serieD.winBonusBrl);

  assert.ok(serieA.facilityUpgradeBaseCostBrl > serieB.facilityUpgradeBaseCostBrl);
  assert.ok(serieB.facilityUpgradeBaseCostBrl > serieC.facilityUpgradeBaseCostBrl);
  assert.ok(serieC.facilityUpgradeBaseCostBrl > serieD.facilityUpgradeBaseCostBrl);

  assert.ok(serieA.youthTryoutCostBrl > serieB.youthTryoutCostBrl);
  assert.ok(serieB.youthTryoutCostBrl > serieC.youthTryoutCostBrl);
  assert.ok(serieC.youthTryoutCostBrl > serieD.youthTryoutCostBrl);

  assert.ok(serieA.typicalWeeklyWageCapBrl > serieB.typicalWeeklyWageCapBrl);
  assert.ok(serieB.typicalWeeklyWageCapBrl > serieC.typicalWeeklyWageCapBrl);
  assert.ok(serieC.typicalWeeklyWageCapBrl > serieD.typicalWeeklyWageCapBrl);

  // Identidade real e acesso diferenciado à Copa Nacional
  assert.equal(serieA.nationalCupAccess.guaranteedEntry, true);
  assert.equal(serieB.nationalCupAccess.guaranteedEntry, true);
  assert.equal(serieC.nationalCupAccess.guaranteedEntry, false);
  assert.equal(serieD.nationalCupAccess.guaranteedEntry, false);
  assert.notEqual(serieC.nationalCupAccess.mode, serieD.nationalCupAccess.mode);
  assert.notEqual(serieC.identityTagline, serieD.identityTagline);
  assert.ok(serieC.baseReputationRange[0] > serieD.baseReputationRange[0]);
  assert.ok(serieC.strategicPillars.length >= 3);
  assert.ok(serieD.strategicPillars.length >= 3);
});

test('5.6 compareTieBreakCriteria resolves points -> wins -> GD -> GF -> head-to-head -> deterministic seed strictly', () => {
  // 1. Pontos
  const byPts = compareTieBreakCriteria(
    makeStandingRow({ clubId: 'a', points: 62 }),
    makeStandingRow({ clubId: 'b', points: 60 })
  );
  assert.equal(byPts.order, -1);
  assert.equal(byPts.decidedBy, 'points');

  // 2. Vitórias
  const byWins = compareTieBreakCriteria(
    makeStandingRow({ clubId: 'a', points: 60, won: 18, drawn: 6 }),
    makeStandingRow({ clubId: 'b', points: 60, won: 17, drawn: 9 })
  );
  assert.equal(byWins.order, -1);
  assert.equal(byWins.decidedBy, 'wins');

  // 3. Saldo de gols
  const byGd = compareTieBreakCriteria(
    makeStandingRow({ clubId: 'a', points: 60, won: 17, drawn: 9, goalsFor: 52, goalsAgainst: 36, goalDiff: 16 }),
    makeStandingRow({ clubId: 'b', points: 60, won: 17, drawn: 9, goalsFor: 52, goalsAgainst: 40, goalDiff: 12 })
  );
  assert.equal(byGd.order, -1);
  assert.equal(byGd.decidedBy, 'goal_diff');

  // 4. Gols pró
  const byGf = compareTieBreakCriteria(
    makeStandingRow({ clubId: 'a', points: 60, won: 17, drawn: 9, goalsFor: 54, goalsAgainst: 42, goalDiff: 12 }),
    makeStandingRow({ clubId: 'b', points: 60, won: 17, drawn: 9, goalsFor: 50, goalsAgainst: 38, goalDiff: 12 })
  );
  assert.equal(byGf.order, -1);
  assert.equal(byGf.decidedBy, 'goals_for');

  // 5. Confronto direto (via fixtures)
  const h2hFixtures: MatchFixture[] = [
    {
      id: 'fix-h2h-1',
      round: 10,
      day: 60,
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      played: true,
      homeGoals: 2,
      awayGoals: 0,
      events: [],
      stats: null,
    },
    {
      id: 'fix-h2h-2',
      round: 29,
      day: 140,
      homeClubId: 'club-b',
      awayClubId: 'club-a',
      played: true,
      homeGoals: 1,
      awayGoals: 1,
      events: [],
      stats: null,
    },
  ];
  const rowA = makeStandingRow({ clubId: 'club-a', points: 60, won: 17, drawn: 9, goalsFor: 50, goalsAgainst: 38, goalDiff: 12 });
  const rowB = makeStandingRow({ clubId: 'club-b', points: 60, won: 17, drawn: 9, goalsFor: 50, goalsAgainst: 38, goalDiff: 12 });

  const byH2h = compareTieBreakCriteria(rowA, rowB, { fixtures: h2hFixtures });
  assert.equal(byH2h.order, -1);
  assert.equal(byH2h.decidedBy, 'head_to_head');

  // 6. Seed determinístico em empate total (sem H2H decisivo)
  const bySeed1 = compareTieBreakCriteria(rowA, rowB, { deterministicSeed: 99123 });
  const bySeed2 = compareTieBreakCriteria(rowA, rowB, { deterministicSeed: 99123 });
  const bySeedReversed = compareTieBreakCriteria(rowB, rowA, { deterministicSeed: 99123 });
  assert.equal(bySeed1.decidedBy, 'deterministic_seed');
  assert.equal(bySeed1.order, bySeed2.order);
  assert.equal(bySeed1.order, -bySeedReversed.order);
});

test('5.6 computeContinentalQualificationSlots assigns Série A continental slots (including G7/G8 rollover) and Série B/C/D promotion/relegation cleanly', () => {
  const serieARows = Array.from({ length: 20 }, (_, i) =>
    makeStandingRow({
      clubId: `a-${String(i + 1).padStart(2, '0')}`,
      clubName: `Clube A${i + 1}`,
      shortName: `A${String(i + 1).padStart(2, '0')}`,
      points: 80 - i * 3,
      won: 24 - i,
      drawn: 8,
      goalsFor: 65 - i * 2,
      goalsAgainst: 25 + i,
    })
  );

  const baseA = computeContinentalQualificationSlots(serieARows, 1);
  assert.equal(baseA.hasContinentalSlots, true);
  assert.equal(baseA.continentalADirectCount, 4);
  assert.equal(baseA.continentalAPrelimCount, 2);
  assert.equal(baseA.continentalBCount, 6);
  assert.equal(baseA.relegationSlotsCount, 4);
  assert.equal(baseA.qualifiedClubIds.continentalADirect.length, 4);
  assert.equal(baseA.qualifiedClubIds.continentalAPrelim.length, 2);
  assert.equal(baseA.qualifiedClubIds.continentalB.length, 6);
  assert.equal(baseA.qualifiedClubIds.relegated.length, 4);

  // Campeão da Copa já está no G4 -> abre vaga extra na Pré-Libertadores (G7)
  const g7 = computeContinentalQualificationSlots(serieARows, 1, {
    cupChampionClubId: 'a-01',
  });
  assert.equal(g7.continentalAPrelimCount, 3);
  assert.equal(g7.qualifiedClubIds.continentalAPrelim.includes('a-07'), true);

  const serieDRows = Array.from({ length: 12 }, (_, i) =>
    makeStandingRow({
      clubId: `d-${String(i + 1).padStart(2, '0')}`,
      points: 50 - i * 3,
      won: 15 - i,
      drawn: 5,
    })
  );
  const serieBSlots = computeContinentalQualificationSlots(serieDRows, 2);
  const serieCSlots = computeContinentalQualificationSlots(serieDRows, 3);
  const serieDSlots = computeContinentalQualificationSlots(serieDRows, 4);

  assert.equal(serieBSlots.hasContinentalSlots, false);
  assert.equal(serieBSlots.promotionSlotsCount, 4);
  assert.equal(serieBSlots.relegationSlotsCount, 4);

  assert.equal(serieCSlots.hasContinentalSlots, false);
  assert.equal(serieCSlots.promotionSlotsCount, 4);
  assert.equal(serieCSlots.relegationSlotsCount, 4);

  assert.equal(serieDSlots.hasContinentalSlots, false);
  assert.equal(serieDSlots.promotionSlotsCount, 4);
  assert.equal(serieDSlots.relegationSlotsCount, 0);

  // Ordenação integrada com sortStandingsWithTieBreak mantém posição 1 no maior pontuador
  const shuffled = [...serieDRows].reverse();
  const sorted = sortStandingsWithTieBreak(shuffled, { deterministicSeed: 42 });
  assert.equal(sorted[0].clubId, 'd-01');
});

// ============================================================================
// FASE 6: TORCIDA CAUSAL & CONSELHOS DA DIRETORIA
// ============================================================================

test('6.1 evaluateFanReactionToTransfer is strictly causal, bounded, and explains every real factor', () => {
  const stateA = createTestState('clb-rubro', 'br-serie-a-2026', 20260601);
  const clubA = stateA.clubs.find((c) => c.id === stateA.userClubId)!;
  const rivalClub = stateA.clubs.find((c) => c.id !== clubA.id)!;
  const clubWithRival = { ...clubA, rivalries: [rivalClub.id] };

  const starPlayer = {
    ...[...clubA.players].sort((a, b) => b.overall - a.overall)[0],
    importance: 'Pilar' as const,
    overall: 85,
    marketValue: 30_000_000,
    appearances: 95,
  };

  // Cenário 1: venda de ídolo/Pilar para rival, abaixo do preço, sem substituto, em má fase e sem necessidade financeira
  const revoltReaction = evaluateFanReactionToTransfer({
    direction: 'sale',
    player: starPlayer,
    club: { ...clubWithRival, budget: 40_000_000, debt: 0 },
    transferFeeBrl: 18_000_000,
    counterpartyClub: rivalClub,
    isIdolOrLegend: true,
    hasAdequateReplacement: false,
    financialPressure: 'normal',
    recentForm: ['D', 'D', 'D', 'E', 'D'],
    previousSupporterConfidence: 70,
  });

  assert.ok(revoltReaction.supporterConfidenceDelta <= -8);
  assert.ok(revoltReaction.supporterConfidenceDelta >= FAN_TRANSFER_DELTA_MIN);
  assert.ok(revoltReaction.supporterConfidenceDelta <= FAN_TRANSFER_DELTA_MAX);
  assert.ok(revoltReaction.attendanceImpactPct >= FAN_ATTENDANCE_IMPACT_MIN);
  assert.ok(revoltReaction.attendanceImpactPct <= FAN_ATTENDANCE_IMPACT_MAX);
  assert.ok(revoltReaction.squadMoraleDelta >= FAN_MORALE_IMPACT_MIN);
  assert.ok(revoltReaction.squadMoraleDelta <= FAN_MORALE_IMPACT_MAX);
  assert.ok(revoltReaction.boardPressureDelta >= FAN_BOARD_PRESSURE_MIN);
  assert.ok(revoltReaction.boardPressureDelta <= FAN_BOARD_PRESSURE_MAX);
  assert.equal(revoltReaction.sentiment, 'revolta');
  assert.ok(revoltReaction.factors.length >= 5);
  assert.ok(revoltReaction.factors.some((f) => /rival/i.test(f)));
  assert.ok(revoltReaction.factors.some((f) => /abaixo do valor de mercado/i.test(f)));
  assert.ok(revoltReaction.factors.some((f) => /ídolo|lenda/i.test(f)));

  // Cenário 2: venda de jogador de rodízio/reserva com ágio, substituto pronto, necessidade financeira e boa fase
  const rotationPlayer = {
    ...[...clubA.players].sort((a, b) => a.overall - b.overall)[0],
    importance: 'Fora dos planos' as const,
    squadRole: 'Reserva' as const,
    overall: 68,
    marketValue: 4_000_000,
  };
  const smartSaleReaction = evaluateFanReactionToTransfer({
    direction: 'sale',
    player: rotationPlayer,
    club: { ...clubWithRival, budget: -500_000, debt: 20_000_000 },
    transferFeeBrl: 6_500_000,
    counterpartyClub: null,
    isIdolOrLegend: false,
    hasAdequateReplacement: true,
    financialPressure: 'corte_total',
    recentForm: ['V', 'V', 'V', 'V', 'E'],
    previousSupporterConfidence: 60,
  });

  assert.ok(smartSaleReaction.supporterConfidenceDelta > 0);
  assert.ok(smartSaleReaction.supporterConfidenceDelta > revoltReaction.supporterConfidenceDelta);
  assert.ok(smartSaleReaction.factors.some((f) => /acima do mercado|ágio/i.test(f)));
  assert.ok(smartSaleReaction.factors.some((f) => /corte de crédito|Necessidade financeira/i.test(f)));

  // Cenário 3: diferença real por divisão (Série D vs Série A isolando a divisão com elenco equivalente)
  const serieDSale = evaluateFanReactionToTransfer({
    direction: 'sale',
    player: { ...starPlayer, overall: 80, importance: 'Titular', squadRole: 'Titular' },
    club: { ...clubA, leagueId: 'br-serie-d-2026' },
    transferFeeBrl: 32_000_000,
    isIdolOrLegend: false,
    hasAdequateReplacement: true,
    financialPressure: 'normal',
    recentForm: ['V', 'E', 'V'],
  });
  const serieASale = evaluateFanReactionToTransfer({
    direction: 'sale',
    player: { ...starPlayer, overall: 80, importance: 'Titular', squadRole: 'Titular' },
    club: { ...clubA, leagueId: 'br-serie-a-2026' },
    transferFeeBrl: 32_000_000,
    isIdolOrLegend: false,
    hasAdequateReplacement: true,
    financialPressure: 'normal',
    recentForm: ['V', 'E', 'V'],
  });
  assert.ok(
    serieDSale.supporterConfidenceDelta > serieASale.supporterConfidenceDelta,
    'Série D fan reaction must reflect lower-division financial reality vs Série A title expectations'
  );
  assert.ok(serieDSale.factors.some((f) => /Série D/.test(f)));
  assert.ok(serieASale.factors.some((f) => /Série A/.test(f)));
});

test('6.1 computeFanMoodSnapshot reflects real supporter confidence, ticket fairness, and board pressure', () => {
  const base = createTestState('clb-d-portuguesa', 'br-serie-d-2026', 20260602);
  const happyState: GameState = {
    ...base,
    supporterConfidence: 84,
    boardConfidence: 78,
    clubs: base.clubs.map((c) =>
      c.id === base.userClubId ? { ...c, ticketPrice: 18, consecutiveWins: 4, consecutiveLosses: 0 } : c
    ),
  };
  const angryState: GameState = {
    ...base,
    supporterConfidence: 26,
    boardConfidence: 30,
    clubs: base.clubs.map((c) =>
      c.id === base.userClubId ? { ...c, ticketPrice: 80, consecutiveWins: 0, consecutiveLosses: 4 } : c
    ),
  };

  const happySnap = computeFanMoodSnapshot(happyState);
  const angrySnap = computeFanMoodSnapshot(angryState);

  assert.equal(happySnap.moodBand, 'em_festa');
  assert.equal(happySnap.boardPressureLevel, 'baixa');
  assert.ok(happySnap.expectedAttendanceModifierPct > angrySnap.expectedAttendanceModifierPct);
  assert.ok(happySnap.moraleCarryoverDelta > angrySnap.moraleCarryoverDelta);

  assert.equal(angrySnap.moodBand, 'em_protesto');
  assert.equal(angrySnap.boardPressureLevel, 'critica');
  assert.ok(angrySnap.factors.some((f) => /Ingresso em R\$ 80/.test(f)));
  assert.ok(angrySnap.factors.some((f) => /derrotas consecutivas/.test(f)));
});

test('6.2 buildPersonalizedBoardAdvice cites real save history (decisionsLog, signings, Sub-20, debt, objectives) and updates causally', () => {
  const base = createTestState('clb-rubro', 'br-serie-a-2026', 20260603);
  const userClub = base.clubs.find((c) => c.id === base.userClubId)!;

  const pressuredState: GameState = {
    ...base,
    boardConfidence: 38,
    promotedYouthCount: 0,
    coachHistory: {
      coachName: base.coach.name,
      reputation: 68,
      clubsManaged: [userClub.name],
      titles: 0,
      promotions: 0,
      dismissals: 1,
      formationsUsed: { '4-3-3': 10 },
      decisionsLog: [
        {
          day: 42,
          season: base.seasonYear,
          summary: 'Crise após venda precipitada do capitão sem reposição imediata',
        },
      ],
      seasons: [],
    },
    clubs: base.clubs.map((c) =>
      c.id === userClub.id
        ? {
            ...c,
            budget: -2_000_000,
            debt: 85_000_000,
          }
        : c
    ),
    finances: [
      {
        id: 'fin-buy-audit-1',
        day: 45,
        clubId: userClub.id,
        label: 'Compra de Atacante Lucas Prado',
        amount: -12_000_000,
        category: 'transferencia',
      },
      ...base.finances,
    ],
  };

  const report1 = buildPersonalizedBoardAdvice(pressuredState);
  const report1Repeat = buildPersonalizedBoardAdvice(pressuredState);
  assert.deepEqual(report1, report1Repeat, 'personalized board advice must be 100% deterministic');
  assert.equal(report1.overallTone, 'cobranca');
  assert.equal(report1.items.length, 5);

  for (const item of report1.items) {
    assert.ok(item.observedEvidence.trim().length > 15, `item ${item.category} must cite concrete evidence`);
    assert.ok(item.message.trim().length > 15);
    assert.ok(item.recommendedAction.trim().length > 10);
  }

  const decItem = report1.items.find((i) => i.category === 'decisoes_historicas')!;
  const mktItem = report1.items.find((i) => i.category === 'mercado')!;
  const youthItem = report1.items.find((i) => i.category === 'base_sub20')!;
  const finItem = report1.items.find((i) => i.category === 'financas_divida')!;

  assert.ok(decItem.observedEvidence.includes('Crise após venda precipitada do capitão'));
  assert.ok(mktItem.observedEvidence.includes('Compra de Atacante Lucas Prado'));
  assert.equal(mktItem.severity, 'urgente');
  assert.ok(youthItem.observedEvidence.includes('promotedYouthCount=0'));
  assert.equal(finItem.severity, 'urgente');
  assert.ok(finItem.observedEvidence.includes('85.000.000'));

  // Ao melhorar o save (quitar dívida, promover base e registrar boa decisão), os conselhos mudam causalmente
  const healthyState: GameState = {
    ...pressuredState,
    boardConfidence: 80,
    promotedYouthCount: 3,
    coachHistory: {
      ...pressuredState.coachHistory!,
      titles: 1,
      decisionsLog: [
        ...pressuredState.coachHistory!.decisionsLog,
        {
          day: 90,
          season: base.seasonYear,
          summary: 'Renovação dos pilares e integração de três joias do Sub-20',
        },
      ],
    },
    clubs: base.clubs.map((c) =>
      c.id === userClub.id
        ? {
            ...c,
            budget: 35_000_000,
            debt: 0,
          }
        : c
    ),
    finances: [
      {
        id: 'fin-sell-audit-2',
        day: 88,
        clubId: userClub.id,
        label: 'Venda lucrativa para o exterior',
        amount: 25_000_000,
        category: 'transferencia',
      },
    ],
  };

  const healthyReport = buildPersonalizedBoardAdvice(healthyState);
  assert.notEqual(healthyReport.overallTone, 'cobranca');
  const healthyYouth = healthyReport.items.find((i) => i.category === 'base_sub20')!;
  const healthyDec = healthyReport.items.find((i) => i.category === 'decisoes_historicas')!;
  assert.equal(healthyYouth.severity, 'elogio');
  assert.ok(healthyYouth.observedEvidence.includes('promotedYouthCount=3'));
  assert.ok(healthyDec.observedEvidence.includes('Renovação dos pilares'));
});

// ============================================================================
// AUDITORIA ESTÁTICA AUTOMÁTICA DOS 8 MÓDULOS DE BACK-END/DOMÍNIO
// ============================================================================

test('Static domain audit: zero Math.random(), zero Date.now(), zero silent catch {}, zero React/DOM/Capacitor/Tauri imports across all 8 new backend modules', () => {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const auditedModules = [
    'careerCommandBus.ts',
    'careerEventLog.ts',
    'saveMetadata.ts',
    'clubEconomyDepth.ts',
    'squadDepthAndLegacy.ts',
    'careerArchive.ts',
    'competitionsDepth.ts',
    'fanAndBoardCausality.ts',
  ];

  const forbiddenImportPattern =
    /(?:from\s+['"]|import\s*\(\s*['"]|require\s*\(\s*['"])(react|react-dom|react\/jsx-runtime|@capacitor\/[^'"]+|@tauri-apps\/[^'"]+)['"]/g;
  const domGlobalPattern = /\b(window|document|localStorage|sessionStorage|navigator)\s*\./g;
  const mathRandomPattern = /\bMath\.random\s*\(/g;
  const dateNowPattern = /\bDate\.now\s*\(/g;
  const silentCatchPattern = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/g;

  const violations: string[] = [];

  for (const filename of auditedModules) {
    const filePath = path.join(currentDir, filename);
    assert.equal(fs.existsSync(filePath), true, `Expected audited module to exist: ${filename}`);

    const rawSource = fs.readFileSync(filePath, 'utf8');
    const codeOnly = stripCommentsAndPreserveLineCount(rawSource);

    const mathRandomMatches = [...codeOnly.matchAll(mathRandomPattern)];
    if (mathRandomMatches.length > 0) {
      violations.push(`${filename}: found ${mathRandomMatches.length} Math.random() call(s)`);
    }

    const dateNowMatches = [...codeOnly.matchAll(dateNowPattern)];
    if (dateNowMatches.length > 0) {
      violations.push(`${filename}: found ${dateNowMatches.length} Date.now() call(s)`);
    }

    const silentCatchMatches = [...codeOnly.matchAll(silentCatchPattern)];
    if (silentCatchMatches.length > 0) {
      violations.push(`${filename}: found ${silentCatchMatches.length} silent catch {} block(s)`);
    }

    const forbiddenImports = [...codeOnly.matchAll(forbiddenImportPattern)];
    if (forbiddenImports.length > 0) {
      violations.push(
        `${filename}: forbidden runtime import(s): ${forbiddenImports.map((m) => m[1]).join(', ')}`
      );
    }

    const domGlobals = [...codeOnly.matchAll(domGlobalPattern)];
    if (domGlobals.length > 0) {
      violations.push(
        `${filename}: forbidden DOM global access: ${domGlobals.map((m) => m[1]).join(', ')}`
      );
    }
  }

  assert.deepEqual(violations, [], `Static backend audit failed:\n${violations.join('\n')}`);
});
