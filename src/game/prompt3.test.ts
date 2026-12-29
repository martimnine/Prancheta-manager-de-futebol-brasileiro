import test from 'node:test';
import assert from 'node:assert/strict';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { createNewGameState } from './worldGenerator';
import { migrateGameState } from './migration';
import { computePlayerPersonality } from './deepSystems';
import {
  holdTeamMeeting,
  praisePlayerPublicly,
  criticizePlayerPublicly,
  registerPlayerPromise,
  setPlayerPositionRetraining,
  processDailyClubLife,
  applyDirectCompetitorReaction,
  applyIdolSaleReaction,
  RETRAINABLE_POSITIONS_BY_BASE,
} from './clubLifeEngine';
import {
  acceptMidSeasonManagerJob,
  applyForManagerJob,
  completeManagerInterview,
  refreshMidSeasonJobMarket,
} from './managerMarketEngine';
import { runLivingWorldPulse } from './historyEngine';
import {
  advanceDay,
  buyPlayerFromClub,
  promoteYouthPlayer,
  sellPlayerFromClub,
} from './simulationLoop';
import {
  createSeededRng,
  deriveDefaultAiCoachDetails,
  deriveDefaultClubProfile,
  evaluateBoardConfidence,
  evaluateClubFinanceBooks,
  recordHeadToHeadCoachMemory,
  selectOpponentLineup,
  type SimClub,
} from '../sim';

function makeBaseState() {
  return createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    coach: { name: 'Dorival Teste', nationality: 'Brasil', philosophy: 'equilibrado' },
  });
}

test('Club profiles and AI coach details differentiate finances, board tolerance, youth lineup, and H2H memory', () => {
  const state = makeBaseState();
  const baseClub = state.clubs[0];

  const richProfile = deriveDefaultClubProfile({
    ...baseClub,
    tier: 'grande',
    budget: 35_000_000,
    reputation: 85,
    clubProfile: undefined,
  } as unknown as Parameters<typeof deriveDefaultClubProfile>[0]);
  assert.ok(richProfile.archetypes.includes('rico'));

  const richClub = { ...baseClub, tier: 'grande', clubProfile: richProfile } as unknown as SimClub;
  const indebtedClub = {
    ...baseClub,
    tier: 'grande',
    budget: 500_000,
    clubProfile: {
      archetypes: ['endividado', 'dependente_premiacoes'],
      priorityCompetition: 'liga',
      youthQuotaBias: 1.0,
      wageDiscipline: 0.85,
    },
  } as unknown as SimClub;
  const smallerClub = [...state.clubs].sort((a, b) => a.stadiumCapacity - b.stadiumCapacity)[0];

  assert.ok(
    evaluateClubFinanceBooks(richClub).monthlyRevenue >
      evaluateClubFinanceBooks(smallerClub).monthlyRevenue
  );
  assert.ok((indebtedClub.budget ?? 0) < (richClub.budget ?? 0));

  // Board patience differs between troca_muito_treinador and protege_treinador on loss
  const impatientBoard = evaluateBoardConfidence({
    club: {
      ...richClub,
      clubProfile: { ...richProfile, archetypes: ['troca_muito_treinador'] },
    },
    opponent: { ...richClub, id: 'opp-x', reputation: baseClub.reputation },
    isHome: true,
    goalsFor: 0,
    goalsAgainst: 2,
    currentRank: 12,
    targetRankMax: 4,
    previousConfidence: 70,
    ultimatumRemaining: null,
  });
  const patientBoard = evaluateBoardConfidence({
    club: {
      ...richClub,
      clubProfile: { ...richProfile, archetypes: ['protege_treinador'] },
    },
    opponent: { ...richClub, id: 'opp-x', reputation: baseClub.reputation },
    isHome: true,
    goalsFor: 0,
    goalsAgainst: 2,
    currentRank: 12,
    targetRankMax: 4,
    previousConfidence: 70,
    ultimatumRemaining: null,
  });
  assert.ok(impatientBoard.value.confidence < patientBoard.value.confidence);

  // AI Coach details + Head-to-head memory update
  const coachDetails = deriveDefaultAiCoachDetails({
    ...baseClub,
    aiCoachDetails: undefined,
  } as unknown as Parameters<typeof deriveDefaultAiCoachDetails>[0]);
  assert.ok(coachDetails.preferredFormations.length >= 1);

  const mem1 = recordHeadToHeadCoachMemory(richClub, 'opp-1', 1, 3, 'equilibrado');
  assert.equal(mem1.headToHeadMemory?.['opp-1'].losses, 1);
  assert.equal(mem1.headToHeadMemory?.['opp-1'].lastGoalsAgainst, 3);

  // Formador lineup respects youthPreference
  const formadorClub = {
    ...richClub,
    coachProfile: 'formador' as const,
    players: richClub.players.map((p, idx) =>
      idx === 14 ? { ...p, age: 19, overall: 74, position: richClub.players[5].position } : p
    ),
  };
  const lineup = selectOpponentLineup(formadorClub);
  assert.equal(lineup.value.startingIds.length, 11);
});

test('AI manager change news names the outgoing coach instead of undefined', () => {
  const state = makeBaseState();
  const league = (state.competitions ?? []).find((comp) => comp.type === 'league' && comp.clubIds.includes(state.userClubId));
  assert.ok(league);
  const clubs = state.clubs.map((club) => ({
    ...club,
    players: club.players.map((player) => ({ ...player })),
    managerName: undefined,
    consecutiveLosses: club.id === state.userClubId ? 0 : 5,
  }));
  const fixtures = state.fixtures.map((fixture) => {
    if (fixture.competitionId !== league!.id) return fixture;
    const roundPlayed = fixture.round <= 6;
    return roundPlayed
      ? { ...fixture, played: true, homeGoals: 1, awayGoals: 0 }
      : fixture;
  });

  const pulse = runLivingWorldPulse({
    clubs,
    freeAgents: state.freeAgents.map((player) => ({ ...player })),
    fixtures,
    competitions: state.competitions ?? [],
    userClubId: state.userClubId,
    currentDay: 60,
    seasonYear: state.seasonYear,
    news: [],
    playerHistory: state.playerHistory,
    finances: [],
    loans: [],
    aiTransferLedger: [],
    worldMemory: [],
    rng: createSeededRng(60),
  });

  const changeNews = pulse.news.find((item) => item.title.startsWith('Troca de técnico'));
  assert.ok(changeNews, 'o pulso do dia 60 precisa registrar uma troca de técnico');
  assert.equal(changeNews!.title.includes('undefined'), false, changeNews!.title);
  assert.ok(changeNews!.title.includes('sai técnico interino'), changeNews!.title);
  assert.ok(/entra .+/.test(changeNews!.title), changeNews!.title);
});

test('runLivingWorldPulse is deterministic and records AI transfer ledger decisions', () => {
  const state = makeBaseState();
  const inputA = {
    clubs: state.clubs.map((c) => ({ ...c, players: c.players.map((p) => ({ ...p })) })),
    freeAgents: state.freeAgents.map((p) => ({ ...p })),
    fixtures: state.fixtures,
    competitions: state.competitions ?? [],
    userClubId: state.userClubId,
    currentDay: 20, // % 10 === 0 and % 20 === 0
    seasonYear: state.seasonYear,
    news: [],
    playerHistory: state.playerHistory,
    finances: [],
    loans: [],
    aiTransferLedger: [],
    worldMemory: [],
    rng: createSeededRng(12345),
  };
  const inputB = {
    ...inputA,
    clubs: state.clubs.map((c) => ({ ...c, players: c.players.map((p) => ({ ...p })) })),
    freeAgents: state.freeAgents.map((p) => ({ ...p })),
    rng: createSeededRng(12345),
  };

  const outA = runLivingWorldPulse(inputA);
  const outB = runLivingWorldPulse(inputB);

  assert.deepEqual(outA.aiTransferLedger, outB.aiTransferLedger);
  assert.ok(outA.aiTransferLedger.length >= 1, 'Day 20 should trigger AI market ledger entry');
  assert.ok(outA.aiTransferLedger.every((e) => e.reasons.length > 0));
});

test('Manager Market candidacy, 3-question interview (accept & reject), and mid-season club switch work end-to-end', () => {
  let state = makeBaseState();
  const clubIndex = new Map(state.clubs.map((c, idx) => [c.id, idx]));
  const midSeasonState = {
    ...state,
    currentDay: 22,
    currentRound: 6,
    fixtures: state.fixtures.map((f) => {
      if (f.round > 5) return f;
      const homeStronger = (clubIndex.get(f.homeClubId) ?? 0) < (clubIndex.get(f.awayClubId) ?? 1);
      return { ...f, played: true, homeGoals: homeStronger ? 2 : 0, awayGoals: homeStronger ? 0 : 2 };
    }),
  };
  const openings = refreshMidSeasonJobMarket(midSeasonState, { forceEmergency: false });
  assert.ok(openings.length >= 1);
  const openVacancy = openings.find((o) => o.kind === 'vaga_aberta') ?? openings[0];
  state = {
    ...state,
    managerJobOpenings: [
      { ...openVacancy, kind: 'vaga_aberta', minReputation: 50, applicationStatus: 'none' },
    ],
    coachHistory: {
      ...(state.coachHistory!),
      reputation: 72,
    },
  };

  const applied = applyForManagerJob(state, openVacancy.id);
  assert.equal(applied.error, undefined);
  assert.equal(applied.questions?.length, 3);
  state = applied.state;

  // Failing interview with low-scoring answers and lower reputation
  const lowState = {
    ...state,
    coachHistory: { ...(state.coachHistory!), reputation: 45, dismissals: 2 },
  };
  const badIds = applied.questions!.map((q) => q.options[2].id);
  const rejected = completeManagerInterview(lowState, openVacancy.id, badIds);
  assert.equal(rejected.accepted, false);
  assert.equal(
    rejected.state.managerJobOpenings?.find((o) => o.id === openVacancy.id)?.applicationStatus,
    'rejected'
  );

  // Passing interview with aligned answers
  const goodIds = applied.questions!.map((q) => q.options[0].id);
  const accepted = completeManagerInterview(state, openVacancy.id, goodIds);
  assert.equal(accepted.accepted, true);
  assert.ok(accepted.score >= 60);
  assert.equal(
    accepted.state.managerJobOpenings?.find((o) => o.id === openVacancy.id)?.applicationStatus,
    'offered'
  );

  // Mid-season switch resets transient club state and records manager_change memory
  const switched = acceptMidSeasonManagerJob(
    {
      ...accepted.state,
      sackedAlert: { clubName: 'Old', reason: 'test', day: 5 },
      activePromises: [
        {
          id: 'p1',
          playerId: 'x',
          playerName: 'X',
          kind: 'minutos',
          label: 'test',
          targetMatches: 3,
          matchesFulfilled: 0,
          createdDay: 1,
          deadlineDay: 30,
          status: 'ativa',
        },
      ],
    },
    openVacancy.id
  );
  assert.equal(switched.error, undefined);
  assert.equal(switched.state.userClubId, openVacancy.clubId);
  assert.equal(switched.state.sackedAlert, null);
  assert.equal(switched.state.activePromises?.length, 0);
  assert.ok((switched.state.worldMemory ?? []).some((m) => m.kind === 'manager_change'));
});

test('14-trait personality and 10 locker-room triggers respond deterministically', () => {
  let state = makeBaseState();
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const p = userClub.players[0];

  // Check 14-trait expansion
  const traits = computePlayerPersonality(p);
  assert.ok(typeof traits.patience === 'number');
  assert.ok(typeof traits.adaptation === 'number');
  assert.ok(typeof traits.coachRelation === 'number');
  assert.ok(typeof traits.teammateChemistry === 'number');

  // Trigger #8: Public praise
  const praised = praisePlayerPublicly(state, p.id);
  assert.equal(praised.error, undefined);
  const praisedP = praised.state.clubs.find((c) => c.id === state.userClubId)!.players[0];
  assert.ok(praisedP.morale >= p.morale);
  assert.ok((praisedP.personality?.coachRelation ?? 0) >= (traits.coachRelation ?? 68));

  // Trigger #9: Public criticism (after cooldown cleared)
  const targetP2 = userClub.players[1];
  const criticized = criticizePlayerPublicly(praised.state, targetP2.id);
  assert.equal(criticized.error, undefined);

  // Trigger #10: Team meeting
  const meeting = holdTeamMeeting(criticized.state, 'unir_decisao');
  assert.equal(meeting.error, undefined);
  assert.ok(meeting.cohesionDelta >= 2);

  // Trigger #6: Position retraining
  const retrainCandidate =
    userClub.players.find((pl) =>
      (RETRAINABLE_POSITIONS_BY_BASE[pl.position] ?? []).some(
        (pos) => !pl.secondaryPositions.includes(pos)
      )
    ) ?? userClub.players[5];
  const targetRetrainPos = (RETRAINABLE_POSITIONS_BY_BASE[retrainCandidate.position] ?? []).find(
    (pos) => !retrainCandidate.secondaryPositions.includes(pos)
  )!;
  const retrain = setPlayerPositionRetraining(meeting.state, retrainCandidate.id, targetRetrainPos);
  assert.equal(retrain.error, undefined);

  // Trigger #2: Broken promise after deadline
  const promState = registerPlayerPromise(retrain.state, retrainCandidate.id, 'titularidade');
  assert.equal(promState.error, undefined);
  const expiredState = processDailyClubLife({
    ...promState.state,
    currentDay: promState.state.currentDay + 35,
  });
  assert.equal(expiredState.activePromises?.[0]?.status, 'quebrada');

  // Trigger #3: Direct competitor signing reaction
  const compReaction = applyDirectCompetitorReaction(userClub.players, {
    id: 'new-comp',
    position: retrainCandidate.position,
    overall: retrainCandidate.overall,
  });
  assert.ok(compReaction.affectedNames.length >= 1);

  // Trigger #4: Idol sale reaction
  const idol = userClub.players.find((pl) => pl.importance === 'Pilar' || pl.id === userClub.captainId) ?? userClub.players[2];
  const idolReaction = applyIdolSaleReaction(userClub.players, idol, true);
  assert.equal(idolReaction.triggered, true);

  // Trigger #5: Delayed wages on weekly payday when budget < 0
  const paydayDay = 6; // advanceDay moves 6 -> 7 (% 7 === 0)
  const debtState = {
    ...state,
    currentDay: paydayDay,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId ? { ...c, budget: -2_500_000 } : c
    ),
  };
  const afterPayday = advanceDay(debtState);
  assert.ok(afterPayday.news.some((n) => n.id === 'news-wage-delay-7'));
});

test('worldMemory records academy_graduate, big_sale, and legacy migrateGameState stays compatible', () => {
  let state = makeBaseState();
  const userClub = state.clubs.find((c) => c.id === state.userClubId)!;

  // Academy graduate memory
  if (userClub.youthAcademy.length > 0) {
    const promoted = promoteYouthPlayer(state, userClub.youthAcademy[0].id);
    if (!promoted.error) {
      state = promoted.state;
      assert.ok((state.worldMemory ?? []).some((m) => m.kind === 'academy_graduate'));
    }
  }

  // Big sale memory
  const sellerClub = state.clubs.find((c) => c.id === state.userClubId)!;
  const valuable = [...sellerClub.players]
    .filter((p) => p.position !== 'GK')
    .sort((a, b) => b.marketValue - a.marketValue)[0];
  if (valuable) {
    const boostedState = {
      ...state,
      clubs: state.clubs.map((c) =>
        c.id === sellerClub.id
          ? {
              ...c,
              players: c.players.map((p) =>
                p.id === valuable.id ? { ...p, marketValue: Math.max(p.marketValue, 8_000_000) } : p
              ),
            }
          : c
      ),
    };
    const sold = sellPlayerFromClub(boostedState, valuable.id);
    if (!sold.error) {
      assert.ok((sold.state.worldMemory ?? []).some((m) => m.kind === 'big_sale'));
    }
  }

  // Legacy migration populates clubProfile, aiCoachDetails, worldMemory, aiTransferLedger
  const legacyRaw = {
    ...state,
    clubs: state.clubs.map((c) => ({
      ...c,
      clubProfile: undefined,
      aiCoachDetails: undefined,
    })),
    worldMemory: undefined,
    aiTransferLedger: undefined,
  };
  const migrated = migrateGameState(legacyRaw as unknown as typeof state);
  assert.ok(Array.isArray(migrated.worldMemory));
  assert.ok(Array.isArray(migrated.aiTransferLedger));
  assert.ok(migrated.clubs[0].clubProfile?.archetypes.length);
  assert.ok(migrated.clubs[0].aiCoachDetails?.preferredFormations.length);

  // Quick sanity check on buyPlayerFromClub export presence
  assert.equal(typeof buyPlayerFromClub, 'function');
});
