import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateClubTacticalStrength,
  simulateFirstHalf,
  simulateMatch,
  simulateSecondHalf,
} from './matchEngine';
import {
  getUserClub,
  swapClubPlayersInLineup,
  updateUserTactics,
} from './simulationLoop';
import { createNewGameState, pickBestLineup } from './worldGenerator';
import type { FormationId } from './types';
import {
  FORMATION_PITCH_COORDS,
  SIM_FORMATION_SLOTS,
  buildPresetCustomSlots,
  computeTeamSectorRatings,
  inferRoleFromPitchCoords,
} from '../sim';
import type { SimClub } from '../sim';

const ALL_10_FORMATIONS: FormationId[] = [
  '4-3-3',
  '4-4-2',
  '3-5-2',
  '4-2-3-1',
  '5-4-1',
  '4-1-4-1',
  '3-4-3',
  '3-2-4-1',
  '4-2-2-2',
  '4-3-2-1',
];

test('Phase 2: all 10 tactical formations have 11 slots, coordinates, and pickBestLineup support', () => {
  const state = createNewGameState({
    userClubId: 'clb-alviverde',
    coach: { name: 'Tático', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 20262,
  });

  for (const fmt of ALL_10_FORMATIONS) {
    assert.equal(SIM_FORMATION_SLOTS[fmt].length, 11, `${fmt} slots length`);
    assert.equal(FORMATION_PITCH_COORDS[fmt].length, 11, `${fmt} coords length`);

    const next = updateUserTactics(state, { formation: fmt });
    const club = getUserClub(next);
    assert.equal(club.formation, fmt);
    assert.equal(club.customSlots, null);
    assert.equal(club.startingIds.length, 11);
    assert.equal(new Set(club.startingIds).size, 11);

    const best = pickBestLineup(club.players, fmt);
    assert.equal(best.length, 11);
  }
});

test('Phase 2: Prancheta Livre customSlots infers roles, impacts sector ratings, and persists across tactics & matches', () => {
  let state = createNewGameState({
    userClubId: 'clb-rubro',
    coach: { name: 'Livre', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 4411,
  });

  // Coordinate role inference
  assert.equal(inferRoleFromPitchCoords(76, 230, 0), 'GK');
  assert.equal(inferRoleFromPitchCoords(195, 220, 2), 'CB');
  assert.equal(inferRoleFromPitchCoords(210, 75, 1), 'LB');
  assert.equal(inferRoleFromPitchCoords(680, 230, 10), 'ST');

  // Create an ultra-attacking custom board vs deep defensive custom board
  const baseCustom = buildPresetCustomSlots('4-3-3');
  const aggressiveSlots = baseCustom.map((s, idx) =>
    idx === 0
      ? s
      : {
          x: Math.min(705, s.x + 115),
          y: s.y,
          role: inferRoleFromPitchCoords(Math.min(705, s.x + 115), s.y, idx),
        }
  );
  const defensiveSlots = baseCustom.map((s, idx) =>
    idx === 0
      ? s
      : {
          x: Math.max(165, s.x - 110),
          y: s.y,
          role: inferRoleFromPitchCoords(Math.max(165, s.x - 110), s.y, idx),
        }
  );

  const aggState = updateUserTactics(state, { customSlots: aggressiveSlots });
  const defState = updateUserTactics(state, { customSlots: defensiveSlots });

  const aggStr = evaluateClubTacticalStrength(getUserClub(aggState), false);
  const defStr = evaluateClubTacticalStrength(getUserClub(defState), false);
  assert.ok(aggStr.attack > defStr.attack);
  assert.ok(defStr.defense > aggStr.defense);

  // Switching to a preset formation resets customSlots
  const presetReset = updateUserTactics(aggState, { formation: '5-4-1' });
  assert.equal(getUserClub(presetReset).formation, '5-4-1');
  assert.equal(getUserClub(presetReset).customSlots, null);

  // Run full simulation with 3-2-4-1 formation and verify valid output
  state = updateUserTactics(state, { formation: '3-2-4-1' });
  const userClub = getUserClub(state);
  const oppClub = state.clubs.find((c) => c.id !== userClub.id)!;
  const simRes = simulateMatch(state.fixtures[0], userClub, oppClub, () => 0.42, userClub.id);
  assert.equal(simRes.fixture.played, true);
  assert.ok(simRes.fixture.stats);

  // Live 2-half flow with customSlots active
  const liveState = updateUserTactics(state, { customSlots: aggressiveSlots });
  const fix = liveState.fixtures.find(
    (f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id
  )!;
  const home = liveState.clubs.find((c) => c.id === fix.homeClubId)!;
  const away = liveState.clubs.find((c) => c.id === fix.awayClubId)!;
  const snap = simulateFirstHalf(fix, home, away, userClub.id, 1234, 1);
  const second = simulateSecondHalf(snap, { talkTone: 'motivar' }, 1);
  assert.equal(second.fixture.played, true);
});

test('Phase 2: positional improvisation lowers tactical effective score and injured/suspended bench players cannot swap into starters', () => {
  let state = createNewGameState({
    userClubId: 'clb-celeste',
    coach: { name: 'Firme', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 8822,
  });

  const club = getUserClub(state);
  const gkId = club.startingIds[0];
  const stId = club.startingIds[10];

  const normalRatings = computeTeamSectorRatings(club as unknown as SimClub);
  // Swap GK and ST in starters so both are wildly out of position
  const swappedOutPos = swapClubPlayersInLineup(state, gkId, stId);
  const badRatings = computeTeamSectorRatings(getUserClub(swappedOutPos) as unknown as SimClub);
  assert.ok(badRatings.cohesion < normalRatings.cohesion);
  assert.ok(badRatings.goalkeeper < normalRatings.goalkeeper);

  // Mark a bench player as injured and attempt to swap into starters
  const benchPlayer = club.players.find((p) => !club.startingIds.includes(p.id))!;
  state = {
    ...state,
    clubs: state.clubs.map((c) =>
      c.id === state.userClubId
        ? {
            ...c,
            players: c.players.map((p) =>
              p.id === benchPlayer.id ? { ...p, injuredDays: 6, status: 'injured' as const } : p
            ),
          }
        : c
    ),
  };

  const blockedAttempt = swapClubPlayersInLineup(state, club.startingIds[5], benchPlayer.id);
  assert.ok(!getUserClub(blockedAttempt).startingIds.includes(benchPlayer.id));
  assert.ok((blockedAttempt.lastAiReasons ?? []).some((r) => r.includes('indisponível')));

  // Verify captain/penalty taker stays valid inside startingIds after rotating starter to bench
  const healthyBench = getUserClub(state).players.find(
    (p) => !getUserClub(state).startingIds.includes(p.id) && p.injuredDays === 0
  )!;
  const currentCaptain = getUserClub(state).captainId!;
  const afterCaptainOut = swapClubPlayersInLineup(state, currentCaptain, healthyBench.id);
  const clubAfterCapOut = getUserClub(afterCaptainOut);
  assert.ok(clubAfterCapOut.startingIds.includes(clubAfterCapOut.captainId!));
  assert.ok(clubAfterCapOut.startingIds.includes(clubAfterCapOut.penaltyTakerId!));
});
