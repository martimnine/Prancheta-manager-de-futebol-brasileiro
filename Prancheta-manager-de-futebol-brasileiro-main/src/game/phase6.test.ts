import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import {
  advanceDay,
  answerPressConference,
  getNextUserFixture,
  getUserClub,
  promoteYouthPlayer,
  resolveCareerScene,
  signFreeAgent,
  simulateCurrentRound,
  startNextSeason,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';

test('Phase 6: transfers, youth promotions, press/scenes, and multi-season rollovers populate deep club/player/coach/world histories', () => {
  let state = createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Telê Santana', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 6060,
  });

  // 1. User press conference & career scene record decisionsLog
  if (state.pendingPress) {
    state = answerPressConference(state, state.pendingPress.options[0].id);
  }
  if (state.pendingScene) {
    state = resolveCareerScene(state, state.pendingScene.choices[0].id);
  }
  assert.ok(
    (state.coachHistory?.decisionsLog.length ?? 0) >= 2,
    'Press and career scene decisions should be logged in coachHistory'
  );

  // 2. Free agent signing & youth promotion record in playerHistory.transfers
  const fa = state.freeAgents[0];
  state = signFreeAgent(state, fa.id).state;
  assert.equal(state.playerHistory?.[fa.id]?.transfers.length, 1);
  assert.equal(state.playerHistory?.[fa.id]?.transfers[0].kind, 'free');

  const youth = getUserClub(state).youthAcademy[0];
  state = promoteYouthPlayer(state, youth.id).state;
  assert.equal(state.playerHistory?.[youth.id]?.transfers.length, 1);
  assert.equal(state.playerHistory?.[youth.id]?.transfers[0].kind, 'academy');

  // 3. Advance through Day 26 (Estaduais + Living World pulse on Day 12 & 24)
  const rng = createSeededRng(7777);
  let guard = 0;
  while (state.currentDay < 26 && guard < 60) {
    guard++;
    const nextFix = getNextUserFixture(state);
    if (nextFix && nextFix.day === state.currentDay) {
      state = simulateCurrentRound(state, () => rng.next());
    } else {
      state = advanceDay(state, () => rng.next());
    }
  }

  // Estaduais finished by Day 26 -> WorldHistoricalRecord should have Estadual champions!
  assert.ok(
    (state.historicalRecords?.length ?? 0) >= 4,
    'Finished Estaduais should be archived in historicalRecords'
  );
  // Check AI starters never include injured or suspended players
  for (const club of state.clubs) {
    if (club.id === state.userClubId) continue;
    const pMap = new Map(club.players.map((p) => [p.id, p]));
    for (const sid of club.startingIds) {
      const p = pMap.get(sid);
      assert.ok(p, `Starter ${sid} exists in ${club.name}`);
      assert.equal(p!.injuredDays, 0, `AI starter ${p!.name} must not be injured`);
      assert.equal(p!.suspensionMatches, 0, `AI starter ${p!.name} must not be suspended`);
    }
  }

  // 4. Simulate 3 consecutive season rollovers and verify deep persistent histories grow accurately
  let rolling = state;
  const trackedPlayerId = getUserClub(rolling).players[0].id;
  for (const expectedYear of [2027, 2028, 2029]) {
    rolling = {
      ...rolling,
      fixtures: rolling.fixtures.map((f, idx) =>
        f.played
          ? f
          : {
              ...f,
              played: true,
              homeGoals: (idx % 3) + 1,
              awayGoals: idx % 2,
            }
      ),
    };
    rolling = startNextSeason(rolling);
    assert.equal(rolling.seasonYear, expectedYear);
  }

  assert.equal(rolling.clubHistory?.['clb-alviverde']?.seasons.length, 3);
  assert.equal(rolling.coachHistory?.seasons.length, 3);
  assert.equal(rolling.playerHistory?.[trackedPlayerId]?.seasons.length, 3);
  assert.ok(
    (rolling.playerHistory?.[trackedPlayerId]?.overallProgression.length ?? 0) >= 3,
    'Player overall progression should track across 3 seasons'
  );
  assert.ok(
    (rolling.historicalRecords?.length ?? 0) >= 6,
    'World historical records should accumulate Série A & Série B champions across seasons'
  );
});

test('Phase 6: living world AI market and manager churn operate deterministically with identical seeds', () => {
  const runSim = (seed: number) => {
    let s = createNewGameState({
      userClubId: 'clb-rubro',
      leagueId: 'br-serie-a-2026',
      coach: { name: 'Muricy', nationality: 'Brasil', philosophy: 'equilibrado' },
      seed,
    });
    const rng = createSeededRng(seed + 99);
    for (let d = 0; d < 26; d++) {
      const next = getNextUserFixture(s);
      if (next && next.day === s.currentDay) {
        s = simulateCurrentRound(s, () => rng.next());
      } else {
        s = advanceDay(s, () => rng.next());
      }
    }
    return {
      day: s.currentDay,
      freeAgentsCount: s.freeAgents.length,
      histCount: s.historicalRecords?.length ?? 0,
      firstClubBudget: s.clubs[0].budget,
    };
  };

  const r1 = runSim(8181);
  const r2 = runSim(8181);
  assert.deepEqual(r1, r2, 'Identical seeds must produce identical living-world outcomes');
  assert.ok(r1.freeAgentsCount < 24, 'Living AI clubs should actively sign free agents by Day 26');
});
