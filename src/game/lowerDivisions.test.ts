import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStandings } from './matchEngine';
import {
  computeSeasonAwardsSummary,
  getUserClub,
  startNextSeason,
} from './simulationLoop';
import { createNewGameState } from './worldGenerator';

test('Série D career builds full 4-tier Brazilian pyramid (56 clubs) with zero calendar conflicts and Copa inclusion', () => {
  const state = createNewGameState({
    userClubId: 'clb-d-santacruz',
    leagueId: 'br-serie-d-2026',
    coach: { name: 'Givanildo', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 202604,
  });

  assert.equal(state.clubs.length, 56);
  assert.equal(state.clubs.filter((c) => c.leagueId === 'br-serie-a-2026').length, 20);
  assert.equal(state.clubs.filter((c) => c.leagueId === 'br-serie-b-2026').length, 12);
  assert.equal(state.clubs.filter((c) => c.leagueId === 'br-serie-c-2026').length, 12);
  assert.equal(state.clubs.filter((c) => c.leagueId === 'br-serie-d-2026').length, 12);
  assert.equal(state.leagueId, 'br-serie-d-2026');
  assert.equal(state.totalRounds, 22);

  const comps = state.competitions ?? [];
  const serieA = comps.find((c) => c.id === 'br-serie-a-2026');
  const serieB = comps.find((c) => c.id === 'br-serie-b-2026');
  const serieC = comps.find((c) => c.id === 'br-serie-c-2026');
  const serieD = comps.find((c) => c.id === 'br-serie-d-2026');
  const copa = comps.find((c) => c.type === 'cup');
  const states = comps.filter((c) => c.type === 'state');

  assert.ok(serieA && serieB && serieC && serieD, 'All 4 national divisions must exist');
  assert.equal(serieA!.rules.promotedCount, 0);
  assert.equal(serieA!.rules.relegatedCount, 4);
  assert.equal(serieB!.rules.promotedCount, 4);
  assert.equal(serieB!.rules.relegatedCount, 4);
  assert.equal(serieC!.rules.promotedCount, 4);
  assert.equal(serieC!.rules.relegatedCount, 4);
  assert.equal(serieD!.rules.promotedCount, 4);
  assert.equal(serieD!.rules.relegatedCount, 0);

  assert.ok(copa, 'Copa do Brasil must exist');
  assert.equal(copa!.clubIds.length, 32);
  assert.ok(
    copa!.clubIds.includes('clb-d-santacruz'),
    'User club starting in Série D must be guaranteed a Copa do Brasil berth'
  );

  // Every club participates in exactly one Estadual/Regional
  const stateMembers = new Set<string>();
  for (const st of states) {
    for (const cid of st.clubIds) {
      assert.equal(stateMembers.has(cid), false, `Club ${cid} duplicated across state cups`);
      stateMembers.add(cid);
    }
  }
  assert.equal(stateMembers.size, 56);

  // Zero same-day conflicts across ALL fixtures of all 56 clubs
  const seen = new Set<string>();
  for (const f of state.fixtures) {
    const kHome = `${f.day}:${f.homeClubId}`;
    const kAway = `${f.day}:${f.awayClubId}`;
    assert.equal(seen.has(kHome), false, `Same-day conflict for ${f.homeClubId} on day ${f.day}`);
    assert.equal(seen.has(kAway), false, `Same-day conflict for ${f.awayClubId} on day ${f.day}`);
    seen.add(kHome);
    seen.add(kAway);
  }
});

test('4-tier promotion/relegation pyramid (Série D -> C -> B -> A) rolls over cleanly across consecutive seasons', () => {
  let state = createNewGameState({
    userClubId: 'clb-d-santacruz',
    leagueId: 'br-serie-d-2026',
    coach: { name: 'Lisca', nationality: 'Brasil', philosophy: 'ofensivo' },
    seed: 7777,
  });

  // Script 2026 so user club wins Série D and deterministic standings emerge across A, B, C, D
  const leagueComps2026 = state.competitions!.filter((c) => c.type === 'league');
  const clubOrderByComp = new Map(leagueComps2026.map((c) => [c.id, c.clubIds]));

  state = {
    ...state,
    fixtures: state.fixtures.map((f) => {
      const order = f.competitionId ? clubOrderByComp.get(f.competitionId) : undefined;
      if (order) {
        if (f.homeClubId === state.userClubId) return { ...f, played: true, homeGoals: 3, awayGoals: 0 };
        if (f.awayClubId === state.userClubId) return { ...f, played: true, homeGoals: 0, awayGoals: 2 };
        const hIdx = order.indexOf(f.homeClubId);
        const aIdx = order.indexOf(f.awayClubId);
        return { ...f, played: true, homeGoals: hIdx < aIdx ? 2 : 0, awayGoals: hIdx < aIdx ? 0 : 2 };
      }
      return { ...f, played: true, homeGoals: 1, awayGoals: 0 };
    }),
  };

  const preTableC = computeStandings(state.clubs, state.fixtures, 'br-serie-c-2026', state.competitions);
  const preTableD = computeStandings(state.clubs, state.fixtures, 'br-serie-d-2026', state.competitions);
  const expectedPromotedD = new Set(preTableD.slice(0, 4).map((r) => r.clubId));
  const expectedRelegatedC = new Set(preTableC.slice(-4).map((r) => r.clubId));
  const expectedPromotedC = new Set(preTableC.slice(0, 4).map((r) => r.clubId));

  const awards2026 = computeSeasonAwardsSummary(state);
  assert.equal(awards2026.userPromoted, true);
  assert.ok(awards2026.statusBanner.includes('Série C'));

  // Rollover 2026 -> 2027
  const s2027 = startNextSeason(state);
  assert.equal(s2027.seasonYear, 2027);
  assert.equal(s2027.clubs.length, 56);
  assert.equal(new Set(s2027.clubs.map((c) => c.id)).size, 56);
  assert.equal(s2027.leagueId, 'br-serie-c-2027');
  assert.equal(getUserClub(s2027).leagueId, 'br-serie-c-2027');

  assert.equal(s2027.clubs.filter((c) => c.leagueId === 'br-serie-a-2027').length, 20);
  assert.equal(s2027.clubs.filter((c) => c.leagueId === 'br-serie-b-2027').length, 12);
  assert.equal(s2027.clubs.filter((c) => c.leagueId === 'br-serie-c-2027').length, 12);
  assert.equal(s2027.clubs.filter((c) => c.leagueId === 'br-serie-d-2027').length, 12);

  for (const pid of expectedPromotedD) {
    assert.ok(
      s2027.clubs.some((c) => c.id === pid && c.leagueId === 'br-serie-c-2027'),
      `Série D promoted club ${pid} must be in Série C 2027`
    );
  }
  for (const rid of expectedRelegatedC) {
    assert.ok(
      s2027.clubs.some((c) => c.id === rid && c.leagueId === 'br-serie-d-2027'),
      `Série C relegated club ${rid} must be in Série D 2027`
    );
  }
  for (const pid of expectedPromotedC) {
    assert.ok(
      s2027.clubs.some((c) => c.id === pid && c.leagueId === 'br-serie-b-2027'),
      `Série C promoted club ${pid} must be in Série B 2027`
    );
  }

  // Zero same-day conflicts in 2027
  const seen2027 = new Set<string>();
  for (const f of s2027.fixtures) {
    assert.equal(seen2027.has(`${f.day}:${f.homeClubId}`), false);
    assert.equal(seen2027.has(`${f.day}:${f.awayClubId}`), false);
    seen2027.add(`${f.day}:${f.homeClubId}`);
    seen2027.add(`${f.day}:${f.awayClubId}`);
  }
});
