import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from '../sim';
import { computeStandings } from './matchEngine';
import {
  advanceDay,
  computeSeasonAwardsSummary,
  getUserClub,
  startNextSeason,
} from './simulationLoop';
import type { Club, MatchFixture } from './types';
import { createNewGameState } from './worldGenerator';

test('Phase 5: computeStandings resolves exact ties via head-to-head (H2H) before alphabetical order', () => {
  const base = createNewGameState({
    userClubId: 'clb-alviverde',
    leagueId: 'br-serie-a-2026',
    coach: { name: 'Tite', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 101,
  });

  // Pick 3 clubs where Club B ("Zeta") beats Club A ("Alfa") head-to-head while finishing with identical points, wins, GD, and GF
  const cA: Club = { ...base.clubs[0], id: 'club-a', name: 'Alfa FC', shortName: 'ALF', leagueId: 'h2h-test' };
  const cB: Club = { ...base.clubs[1], id: 'club-b', name: 'Zeta FC', shortName: 'ZET', leagueId: 'h2h-test' };
  const cC: Club = { ...base.clubs[2], id: 'club-c', name: 'Meio FC', shortName: 'MEI', leagueId: 'h2h-test' };

  // Zeta beats Alfa 2-0; Alfa beats Meio 3-1; Meio beats Zeta 1-0? Let's keep identical pts/wins/gd/gf:
  // Alfa: 1W 0D 1L, GF 2 GA 2 (GD 0, 3 pts) -> lost to Zeta 0-2, beat Meio 2-0
  // Zeta: 1W 0D 1L, GF 2 GA 2 (GD 0, 3 pts) -> beat Alfa 2-0, lost to Meio 0-2
  // Meio: 1W 0D 1L, GF 2 GA 2 (GD 0, 3 pts) -> wait, 3-way circular tie; let's use 4 clubs so only Alfa and Zeta are tied at 6 pts!
  const cD: Club = { ...base.clubs[3], id: 'club-d', name: 'Lanterna FC', shortName: 'LAN', leagueId: 'h2h-test' };

  const fixtures: MatchFixture[] = [
    // Zeta beats Alfa 1-0
    { id: 'f1', competitionId: 'h2h-test', round: 1, day: 3, homeClubId: 'club-b', awayClubId: 'club-a', played: true, homeGoals: 1, awayGoals: 0, events: [], stats: null },
    // Alfa beats Meio 2-0
    { id: 'f2', competitionId: 'h2h-test', round: 2, day: 7, homeClubId: 'club-a', awayClubId: 'club-c', played: true, homeGoals: 2, awayGoals: 0, events: [], stats: null },
    // Alfa beats Lanterna 1-0 -> Alfa total: 2W 0D 1L, 6 pts, GF 3, GA 1, GD +2
    { id: 'f3', competitionId: 'h2h-test', round: 3, day: 11, homeClubId: 'club-a', awayClubId: 'club-d', played: true, homeGoals: 1, awayGoals: 0, events: [], stats: null },
    // Zeta loses to Meio 0-1
    { id: 'f4', competitionId: 'h2h-test', round: 2, day: 7, homeClubId: 'club-c', awayClubId: 'club-b', played: true, homeGoals: 1, awayGoals: 0, events: [], stats: null },
    // Zeta beats Lanterna 2-0 -> Zeta total: 2W 0D 1L, 6 pts, GF 3, GA 1, GD +2
    { id: 'f5', competitionId: 'h2h-test', round: 3, day: 11, homeClubId: 'club-b', awayClubId: 'club-d', played: true, homeGoals: 2, awayGoals: 0, events: [], stats: null },
  ];

  const table = computeStandings([cA, cB, cC, cD], fixtures, 'h2h-test');
  assert.equal(table[0].points, 6);
  assert.equal(table[1].points, 6);
  assert.equal(table[0].won, table[1].won);
  assert.equal(table[0].goalDiff, table[1].goalDiff);
  assert.equal(table[0].goalsFor, table[1].goalsFor);
  // Zeta must rank ABOVE Alfa solely due to H2H victory despite alphabetical order ("Alfa" < "Zeta")
  assert.equal(table[0].clubId, 'club-b');
  assert.equal(table[1].clubId, 'club-a');
});

test('Phase 5: promotion of top 4 Série B, relegation of bottom 4 Série A, economic updates, and 3 consecutive season rollovers', () => {
  let state = createNewGameState({
    userClubId: 'clb-b-coxa', // Start in Série B so we can test user promotion!
    leagueId: 'br-serie-b-2026',
    coach: { name: 'Dorival', nationality: 'Brasil', philosophy: 'equilibrado' },
    seed: 5050,
  });

  // Verify monthly TV quota + operational maintenance occur at Day 30
  const budgetDay1 = getUserClub(state).budget;
  while (state.currentDay < 30) {
    state = advanceDay(state, () => createSeededRng(state.currentDay * 17 + 3).next());
  }
  assert.ok(state.finances.some((f) => f.category === 'transmissao'), 'Monthly TV quota should be recorded');
  assert.ok(state.finances.some((f) => f.category === 'operacional'), 'Monthly operational cost should be recorded');
  assert.notEqual(getUserClub(state).budget, budgetDay1);

  // Fast-resolve all Série A & Série B fixtures in season 2026 so user club finishes 1st in Série B
  const serieAComp = state.competitions!.find((c) => c.type === 'league' && c.tier === 1)!;
  const serieBComp = state.competitions!.find((c) => c.type === 'league' && c.tier === 2)!;
  const serieAClubIds = serieAComp.clubIds;
  const serieBClubIds = serieBComp.clubIds;

  const scriptedFixtures = state.fixtures.map((f) => {
    if (f.competitionId === serieBComp.id) {
      if (f.homeClubId === state.userClubId) {
        return { ...f, played: true, homeGoals: 3, awayGoals: 0 };
      }
      if (f.awayClubId === state.userClubId) {
        return { ...f, played: true, homeGoals: 0, awayGoals: 2 };
      }
      const hIdx = serieBClubIds.indexOf(f.homeClubId);
      const aIdx = serieBClubIds.indexOf(f.awayClubId);
      return { ...f, played: true, homeGoals: hIdx < aIdx ? 2 : 0, awayGoals: hIdx < aIdx ? 0 : 2 };
    }
    if (f.competitionId === serieAComp.id) {
      const hIdx = serieAClubIds.indexOf(f.homeClubId);
      const aIdx = serieAClubIds.indexOf(f.awayClubId);
      return { ...f, played: true, homeGoals: hIdx < aIdx ? 2 : 0, awayGoals: hIdx < aIdx ? 0 : 2 };
    }
    return { ...f, played: true, homeGoals: 1, awayGoals: 0 };
  });

  state = { ...state, fixtures: scriptedFixtures };

  const preTableA = computeStandings(state.clubs, state.fixtures, serieAComp.id, state.competitions);
  const preTableB = computeStandings(state.clubs, state.fixtures, serieBComp.id, state.competitions);
  const expectedRelegated = new Set(preTableA.slice(-4).map((r) => r.clubId));
  const expectedPromoted = new Set(preTableB.slice(0, 4).map((r) => r.clubId));

  assert.ok(expectedPromoted.has(state.userClubId), 'User club should finish in Série B G4');
  const awards2026 = computeSeasonAwardsSummary(state);
  assert.equal(awards2026.userPromoted, true);
  assert.equal(awards2026.promotedClubNames?.length, 4);
  assert.equal(awards2026.relegatedClubNames?.length, 4);

  const userSponsorBefore = getUserClub(state).sponsor!.monthlyIncome;
  const userRepBefore = getUserClub(state).reputation;

  // Rollover into 2027
  let s2027 = startNextSeason(state);
  assert.equal(s2027.seasonYear, 2027);
  assert.equal(s2027.clubs.length, 32);
  assert.equal(new Set(s2027.clubs.map((c) => c.id)).size, 32, 'No duplicated or lost clubs');
  assert.equal(s2027.leagueId, 'br-serie-a-2027', 'Promoted user club must now compete in Série A 2027');
  assert.equal(s2027.totalRounds, 38);

  const promotedClub2027 = getUserClub(s2027);
  assert.equal(promotedClub2027.leagueId, 'br-serie-a-2027');
  assert.ok(promotedClub2027.reputation > userRepBefore, 'Promotion boosts club reputation');
  assert.ok(promotedClub2027.sponsor!.monthlyIncome > userSponsorBefore, 'Promotion increases sponsor income');
  assert.ok(s2027.finances.some((f) => f.category === 'premiacao'));
  assert.ok(s2027.finances.some((f) => f.category === 'transmissao'));

  // Verify exact 4 promoted now in Série A 2027 and exact 4 relegated now in Série B 2027
  const s2027SerieA = s2027.clubs.filter((c) => c.leagueId === 'br-serie-a-2027');
  const s2027SerieB = s2027.clubs.filter((c) => c.leagueId === 'br-serie-b-2027');
  assert.equal(s2027SerieA.length, 20);
  assert.equal(s2027SerieB.length, 12);
  for (const pid of expectedPromoted) {
    assert.ok(s2027SerieA.some((c) => c.id === pid), `Promoted club ${pid} must be in Série A 2027`);
  }
  for (const rid of expectedRelegated) {
    assert.ok(s2027SerieB.some((c) => c.id === rid), `Relegated club ${rid} must be in Série B 2027`);
  }

  // Rollover 2 more consecutive seasons (2027 -> 2028 -> 2029) and verify structural integrity + zero calendar conflicts
  let rolling = s2027;
  for (const targetYear of [2028, 2029]) {
    rolling = {
      ...rolling,
      fixtures: rolling.fixtures.map((f, idx) => ({
        ...f,
        played: true,
        homeGoals: (idx % 3) + 1,
        awayGoals: idx % 2,
      })),
    };
    rolling = startNextSeason(rolling);
    assert.equal(rolling.seasonYear, targetYear);
    assert.equal(rolling.clubs.length, 32);
    assert.equal(new Set(rolling.clubs.map((c) => c.id)).size, 32);
    assert.equal(rolling.clubs.filter((c) => c.leagueId === `br-serie-a-${targetYear}`).length, 20);
    assert.equal(rolling.clubs.filter((c) => c.leagueId === `br-serie-b-${targetYear}`).length, 12);
    assert.ok(rolling.competitions!.some((c) => c.type === 'cup'));
    assert.ok(rolling.competitions!.some((c) => c.type === 'state'));

    // Zero same-day conflicts in newly generated season
    const seen = new Set<string>();
    for (const f of rolling.fixtures) {
      assert.equal(seen.has(`${f.day}:${f.homeClubId}`), false);
      assert.equal(seen.has(`${f.day}:${f.awayClubId}`), false);
      seen.add(`${f.day}:${f.homeClubId}`);
      seen.add(`${f.day}:${f.awayClubId}`);
    }
  }
});
