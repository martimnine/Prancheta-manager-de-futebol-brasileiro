import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPrivateRealBlueprintPack } from '../data/packs/privateRealCatalog';
import { validateDataPack } from '../data/packs/validator';
import { createGameStateFromDataPack } from '../data/packs/loader';
import { computeDerivedRating, parseLocalPrivateRatingsCsv } from '../data/packs/derivedRatings';
import { parseOpenFootballTxt } from '../data/packs/openFootballParser';
import {
  autoPickNationalTeamSquad,
  getEligiblePlayersForNationalTeam,
  setNationalTeamNaturalizationRule,
  simulateInternationalWindow,
  toggleNationalTeamCallUp,
} from './nationalTeamsEngine';
import {
  computePlayerMatchDeepStatDeltas,
  computeSeasonAwardsReport,
  computeWorldRankings,
} from './awardsAndRankingsEngine';
import { createNewGameState } from './worldGenerator';
import { validateGameWorld } from './worldValidator';
import { migrateGameState } from './migration';
import { advanceToMatchdaySmart, simulateCurrentRound } from './simulationLoop';
import type { GameState, RegionId } from './types';

function mustCreateFromPack(
  region: RegionId,
  opts: Parameters<typeof createGameStateFromDataPack>[1]
): GameState {
  const pack = buildPrivateRealBlueprintPack(region, 2026);
  const res = createGameStateFromDataPack(pack, opts);
  assert.ok(res.state, `Expected GameState from pack, got error: ${res.error}`);
  return res.state;
}

test('1. Private Real Blueprint packs load cleanly for every region with zero empty leagues/clubs', () => {
  const regions: RegionId[] = ['brasil', 'america_sul', 'europa', 'mundo'];
  for (const region of regions) {
    const pack = buildPrivateRealBlueprintPack(region, 2026);
    assert.equal(pack.profile, 'private-real');
    assert.ok(pack.clubs.length >= 8, `Region ${region} must have clubs`);
    assert.ok(pack.competitions.length >= 1, `Region ${region} must have competitions`);
    assert.ok((pack.nationalTeams?.length ?? 0) >= 8, `Region ${region} must have national teams`);
    const validation = validateDataPack(pack);
    assert.equal(validation.valid, true, `Region ${region} failed validation: ${JSON.stringify(validation.errors)}`);
  }
});

test('2. Dual career from Private Real DataPack passes validateGameWorld cleanly', () => {
  const state = mustCreateFromPack('brasil', {
    userClubId: 'real-flamengo',
    leagueId: 'real-br-serie-a-2026',
    coach: { name: 'Treinador Teste', nationality: 'Brasil', philosophy: 'ofensivo' },
    careerMode: 'dual',
    regionId: 'brasil',
    userNationalTeamId: 'nat-bra',
  });

  assert.equal(state.dataProfile, 'private-real');
  assert.equal(state.careerMode, 'dual');
  assert.equal(state.userClubId, 'real-flamengo');
  assert.equal(state.userNationalTeamId, 'nat-bra');
  assert.ok((state.nationalTeams?.length ?? 0) >= 10);
  assert.ok((state.internationalFixtures?.length ?? 0) >= 8);
  assert.ok(state.worldRankings && state.worldRankings.clubs.length === state.clubs.length);

  const audit = validateGameWorld(state);
  assert.equal(audit.valid, true, `World audit errors: ${JSON.stringify(audit.errors)}`);
});

test('3. Fictional profile maintains strict isolation from private-real clubs & national teams', () => {
  const state = createNewGameState({
    userClubId: 'br-palmeiral',
    coach: { name: 'Técnico Fictício', nationality: 'Brasil', philosophy: 'equilibrado' },
  });

  assert.equal(state.dataProfile, 'fictional');
  assert.ok(state.clubs.every((c) => !c.id.startsWith('real-')));
  assert.ok((state.nationalTeams ?? []).every((nt) => nt.id.startsWith('nt-fic-')));

  const audit = validateGameWorld(state);
  assert.equal(audit.valid, true, `Fictional audit failed: ${JSON.stringify(audit.errors)}`);
});

test('4. OpenFootball Football.TXT parser parses squads and matches cleanly', () => {
  const sample = `
= Copa América 2026
» Rodada 1
Brasil 2-1 Uruguai
Argentina v Colômbia

@ Brasil
(1) GK Alisson Becker, b. 1992, Brasil
(10) LW Vinícius Júnior, b. 2000, Brasil
`;
  const parsed = parseOpenFootballTxt(sample);
  assert.equal(parsed.title, 'Copa América 2026');
  assert.equal(parsed.season, 2026);
  assert.equal(parsed.sourceLicense, 'CC0-1.0');
  assert.equal(parsed.matches.length, 2);
  assert.equal(parsed.matches[0].homeGoals, 2);
  assert.equal(parsed.matches[0].awayGoals, 1);
  assert.equal(parsed.players.length, 2);
  assert.equal(parsed.players[1].position, 'LW');
});

test('5. Auditable derived ratings and private CSV parser produce bounded ratingProvenance', () => {
  const prov = computeDerivedRating({
    sources: [
      { sourceId: 'a', sourceName: 'OpenFootball CC0', rawRating: 82, license: 'open-cc0' },
      { sourceId: 'b', sourceName: 'Modelo Local', rawRating: 86, license: 'derived-model' },
    ],
    age: 25,
    position: 'ST',
    seasonAppearances: 30,
    seasonGoals: 22,
    seasonAssists: 7,
    averageMatchRating: 7.4,
    leagueStrength: 86,
    origin: 'private-local',
  });

  assert.ok(prov.finalRating >= 45 && prov.finalRating <= 96);
  assert.equal(prov.sources.length, 2);
  assert.ok(prov.confidence > 0.5 && prov.confidence <= 0.96);

  const csvRows = parseLocalPrivateRatingsCsv(
    'name,club,position,sourceA,sourceB,age,nationality\nEstêvão Willian,SE Palmeiras,RW,81,85,19,Brasil\nPedro Guilherme,CR Flamengo,ST,82,84,28,Brasil'
  );
  assert.equal(csvRows.length, 2);
  assert.equal(csvRows[0].position, 'RW');
  assert.ok(csvRows[0].provenance.finalRating >= 75);
});

test('6. National Team eligibility, call-ups, naturalization toggle, and FIFA window simulation', () => {
  let state = mustCreateFromPack('brasil', {
    userClubId: 'real-flamengo',
    leagueId: 'real-br-serie-a-2026',
    coach: { name: 'Seleção Boss', nationality: 'Brasil', philosophy: 'ofensivo' },
    careerMode: 'dual',
    regionId: 'brasil',
    userNationalTeamId: 'nat-bra',
  });

  const bra = (state.nationalTeams ?? []).find((t) => t.id === 'nat-bra');
  assert.ok(bra, 'Seleção Brasileira should exist');
  assert.equal(bra.calledUpPlayerIds.length, 23);

  const strictPool = getEligiblePlayersForNationalTeam(state.clubs, state.freeAgents, bra);
  state = setNationalTeamNaturalizationRule(state, 'nat-bra', 'flexivel');
  const braFlex = (state.nationalTeams ?? []).find((t) => t.id === 'nat-bra')!;
  const flexPool = getEligiblePlayersForNationalTeam(state.clubs, state.freeAgents, braFlex);
  assert.ok(flexPool.length >= strictPool.length);

  // Cut 1 player and re-add via toggleNationalTeamCallUp
  const firstCalled = braFlex.calledUpPlayerIds[0];
  const cutRes = toggleNationalTeamCallUp(state, 'nat-bra', firstCalled);
  assert.equal(cutRes.error, undefined);
  assert.equal(
    (cutRes.state.nationalTeams ?? []).find((t) => t.id === 'nat-bra')!.calledUpPlayerIds.length,
    22
  );
  const reAddRes = toggleNationalTeamCallUp(cutRes.state, 'nat-bra', firstCalled);
  assert.equal(reAddRes.error, undefined);
  assert.equal(
    (reAddRes.state.nationalTeams ?? []).find((t) => t.id === 'nat-bra')!.calledUpPlayerIds.length,
    23
  );

  state = autoPickNationalTeamSquad(reAddRes.state, 'nat-bra');
  const sim = simulateInternationalWindow(state, 50);
  assert.ok(sim.playedCount > 0, 'Window 1 on day 42 should simulate matches');
  assert.ok(sim.highlights.length === sim.playedCount);

  const anyCap = sim.state.clubs.some((c) => c.players.some((p) => (p.internationalCaps ?? 0) > 0));
  assert.equal(anyCap, true, 'Called-up players should receive internationalCaps after FIFA window');
});

test('7. Deep stats delta helper & match simulation stay consistent (no negative/NaN stats)', () => {
  let state = mustCreateFromPack('brasil', {
    userClubId: 'real-palmeiras',
    leagueId: 'real-br-serie-a-2026',
    coach: { name: 'Analista xG', nationality: 'Brasil', philosophy: 'equilibrado' },
    careerMode: 'club',
    regionId: 'brasil',
  });

  const samplePlayer = state.clubs[0].players[0];
  const delta = computePlayerMatchDeepStatDeltas({
    player: samplePlayer,
    played: true,
    isStarter: true,
    goals: 2,
    assists: 1,
    matchRating: 8.6,
    goalsConceded: 0,
    isBigMatch: true,
  });
  assert.ok((delta.minutesPlayed ?? 0) >= 88);
  assert.ok((delta.xg ?? 0) > 0);
  assert.ok((delta.xa ?? 0) > 0);

  // Advance to first matchday and simulate a full real round
  const smart = advanceToMatchdaySmart(state);
  state = simulateCurrentRound(smart.state);
  const hasMinutes = state.clubs.some((c) => c.players.some((p) => (p.minutesPlayed ?? 0) > 0));
  const hasXG = state.clubs.some((c) => c.players.some((p) => (p.xg ?? 0) > 0));
  assert.equal(hasMinutes, true, 'Simulated matches must record minutesPlayed');
  assert.equal(hasXG, true, 'Simulated matches must record xG');
  assert.equal(validateGameWorld(state).valid, true);
});

test('8. Multi-factor weighted Awards (NOT overall-only) & World Rankings delta tracking', () => {
  const state = mustCreateFromPack('brasil', {
    userClubId: 'real-flamengo',
    leagueId: 'real-br-serie-a-2026',
    coach: { name: 'Prêmio Test', nationality: 'Brasil', philosophy: 'ofensivo' },
    careerMode: 'dual',
    regionId: 'brasil',
    userNationalTeamId: 'nat-bra',
  });

  // Boost a lower-overall player with massive real performance so weighted score beats higher-overall idle stars
  const boostClub = state.clubs[3];
  const underdog = boostClub.players.find((p) => p.position === 'ST') ?? boostClub.players[0];
  underdog.overall = 74;
  underdog.appearances = 34;
  underdog.goals = 29;
  underdog.assists = 12;
  underdog.xg = 24.5;
  underdog.xa = 10.2;
  underdog.averageRating = 8.4;
  underdog.bigMatchAppearances = 6;
  underdog.bigMatchAvgRating = 8.5;

  const report = computeSeasonAwardsReport(state);
  assert.ok(report.bestInWorld.winner, 'Bola de Ouro must have a winner');
  assert.equal(
    report.bestInWorld.winner.entityId,
    underdog.id,
    'Weighted performance must outweigh raw overall alone'
  );
  assert.equal(report.worldXI.length, 11, 'World XI must contain 11 players');
  assert.equal(report.teamOfSeason.length, 11, 'Team of Season must contain 11 players');

  const r1 = computeWorldRankings(state, null);
  const r2 = computeWorldRankings(state, r1);
  assert.ok(r2.clubs.length === state.clubs.length);
  assert.ok(r2.nationalTeams.length === (state.nationalTeams?.length ?? 0));
  assert.ok(r2.clubs.every((c) => typeof c.delta === 'number' && c.bestRank <= c.worstRank));
});

test('9. Save/reload migration preserves Mega Blueprint fields cleanly', () => {
  const state = mustCreateFromPack('brasil', {
    userClubId: 'real-flamengo',
    leagueId: 'real-br-serie-a-2026',
    coach: { name: 'Save Test', nationality: 'Brasil', philosophy: 'equilibrado' },
    careerMode: 'dual',
    regionId: 'brasil',
    userNationalTeamId: 'nat-bra',
  });

  const roundTrip = migrateGameState(JSON.parse(JSON.stringify(state)));
  assert.equal(roundTrip.careerMode, 'dual');
  assert.equal(roundTrip.userNationalTeamId, 'nat-bra');
  assert.equal(roundTrip.nationalTeams?.length, state.nationalTeams?.length);
  assert.equal(roundTrip.internationalFixtures?.length, state.internationalFixtures?.length);
  assert.equal(validateGameWorld(roundTrip).valid, true);
});
