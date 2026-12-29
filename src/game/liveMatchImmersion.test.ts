import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveLiveMatchAudioCue } from './matchAudioEvents';
import { resolvePitchWeatherVisuals } from './matchPresentation/pitchWeatherVisuals';
import { buildAssistantLiveTip, pickSmartLiveSubPair } from './liveTacticalInsights';
import { advanceLiveMatchMinutes, createLiveMatchState } from './matchEngine';
import { createNewGameState } from './worldGenerator';
import { CLUB_TEMPLATES, LEAGUE_TEMPLATES } from '../data/seed/clubs';
import { resolveMatchEnvironment } from '../sim/match/environment';
import { resolveMatchVisualCue } from './matchPresentation/visualEventResolver';

function makeTestState(seed: number) {
  return createNewGameState({
    userClubId: CLUB_TEMPLATES[0].id,
    leagueId: LEAGUE_TEMPLATES[0].id,
    seed,
    coach: {
      name: 'Teste Técnico',
      nationality: 'Brasil',
      philosophy: 'equilibrado',
      outfit: 'agasalho',
    },
  });
}

test('IMR-02: resolveLiveMatchAudioCue chooses one canonical cue with deterministic priority', () => {
  assert.equal(resolveLiveMatchAudioCue([], 'kickoff'), 'whistle_start');
  assert.equal(resolveLiveMatchAudioCue([], 'halftime'), 'whistle_start');
  assert.equal(resolveLiveMatchAudioCue([], 'fulltime'), 'whistle_end');
  assert.equal(resolveLiveMatchAudioCue([]), null);
  assert.equal(
    resolveLiveMatchAudioCue([
      { minute: 61, type: 'sub', clubId: 'c1', playerName: 'A', text: 'Substituição' },
    ]),
    'substitution',
  );

  // Goal outranks cards, saves, and subs within the same tick
  const mixedEvents = [
    { minute: 30, type: 'sub' as const, clubId: 'c1', playerName: 'A', text: 'Substituição' },
    { minute: 30, type: 'yellow' as const, clubId: 'c1', playerName: 'B', text: 'Amarelo' },
    { minute: 30, type: 'goal' as const, clubId: 'c1', playerName: 'C', text: 'GOOOL!' },
  ];
  assert.equal(resolveLiveMatchAudioCue(mixedEvents), 'goal_roar');

  // Fulltime whistle overrides events on the final tick
  assert.equal(resolveLiveMatchAudioCue(mixedEvents, 'fulltime'), 'whistle_end');

  // Card outranks save and injury
  assert.equal(
    resolveLiveMatchAudioCue([
      { minute: 41, type: 'chance', clubId: 'c1', playerName: 'D', text: 'Grande defesa do goleiro!' },
      { minute: 41, type: 'yellow', clubId: 'c2', playerName: 'E', text: 'Cartão amarelo' },
    ]),
    'card_alert'
  );

  // Dangerous save triggers save_gasp, while touchline shout / rival tactic event stays silent
  assert.equal(
    resolveLiveMatchAudioCue([
      { minute: 52, type: 'chance', clubId: 'c1', playerName: 'D', text: 'Grande defesa! O goleiro salva.' },
    ]),
    'save_gasp'
  );
  assert.equal(
    resolveLiveMatchAudioCue([
      { minute: 52, type: 'chance', clubId: 'c1', playerName: 'Instrução: Pressão!', text: 'Técnico pede pressão.' },
    ]),
    null
  );
  assert.equal(
    resolveLiveMatchAudioCue([
      { minute: 65, type: 'chance', clubId: 'c2', playerName: 'Tática Rival · Ofensiva', text: 'Ajuste tático no rival' },
    ]),
    null
  );
});

test('IMR-02: resolvePitchWeatherVisuals is deterministic and respects reducedMotion/economyMode', () => {
  const rainEnv = {
    ...resolveMatchEnvironment({ id: 'fix-rain', day: 12 }),
    id: 'moderate_rain' as const,
    weatherLabel: 'Chuva moderada · 17°C · vento 22 km/h',
    pitchLabel: 'Gramado encharcado · maior resistência no contato',
    temperatureC: 17,
    windSpeedKph: 22,
    windDirectionDeg: 45,
    precipitationMmPerHour: 4.5,
    surfaceWetness: 0.96,
    rollingResistance: 0.24,
  };

  const full0 = resolvePitchWeatherVisuals(rainEnv, 0, { reducedMotion: false, economyMode: false });
  const full80 = resolvePitchWeatherVisuals(rainEnv, 80, { reducedMotion: false, economyMode: false });
  const full80Again = resolvePitchWeatherVisuals(rainEnv, 80, { reducedMotion: false, economyMode: false });
  const reduced = resolvePitchWeatherVisuals(rainEnv, 80, { reducedMotion: true, economyMode: false });
  const eco = resolvePitchWeatherVisuals(rainEnv, 80, { reducedMotion: false, economyMode: true });

  assert.deepEqual(full80, full80Again);
  assert.equal(full80.showRain, true);
  assert.ok(full80.rainStreaks.length > 0);
  assert.ok(full80.wearOpacity > full0.wearOpacity, 'Pitch wear should increase from minute 0 to 80');
  assert.ok(full80.wetSheenOpacity > 0, 'Wet pitch should have non-zero specular sheen');

  // Reduced motion and economy mode must suppress animated rain streaks while keeping static turf palette
  assert.equal(reduced.showRain, false);
  assert.equal(reduced.rainStreaks.length, 0);
  assert.equal(eco.showRain, false);
  assert.equal(eco.rainStreaks.length, 0);
  assert.equal(reduced.turfBase, full80.turfBase);
});

test('IMR-01: AI opponent live tactical shift surfaces in snapshot, events, visual cue, and assistant tip', () => {
  const state = makeTestState(202607);
  const home = state.clubs.find((c) => c.id === state.userClubId)!;
  const away = state.clubs.find((c) => c.id !== state.userClubId)!;
  const fixture = {
    id: 'test-imr01-fix',
    round: 1,
    day: 12,
    homeClubId: home.id,
    awayClubId: away.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };

  const snap = createLiveMatchState(fixture, home, away, home.id, 9101);
  // Force scenario: user leads 2-0 at minute 59 while away AI is balanced/defensive
  snap.currentMinute = 59;
  snap.homeGoals = 2;
  snap.awayGoals = 0;
  snap.awaySide.tactics.mentality = 'equilibrada';
  snap.awaySide.tactics.pressing = 'medio';

  const advanced = advanceLiveMatchMinutes(snap, 61, 1);

  assert.equal(advanced.awaySide.tactics.mentality, 'ofensiva');
  assert.equal(advanced.awaySide.tactics.pressing, 'alto');
  assert.equal(advanced.awaySide.tactics.tempo, 'rapido');
  assert.ok(advanced.lastOpponentTacticalShift, 'Opponent tactical shift should be recorded');
  assert.equal(advanced.lastOpponentTacticalShift?.clubId, away.id);
  assert.equal(advanced.lastOpponentTacticalShift?.mentality, 'ofensiva');

  const rivalEv = advanced.events.find((e) => e.playerName.startsWith('Tática Rival'));
  assert.ok(rivalEv, 'Opponent tactical shift should emit a live commentary event');
  const visualCue = resolveMatchVisualCue(rivalEv!, rivalEv!.minute);
  assert.equal(visualCue?.label, 'AJUSTE RIVAL');

  const tip = buildAssistantLiveTip(advanced, 62, 52, home.id);
  assert.equal(tip.tag, 'RESPOSTA RIVAL');
  assert.ok(tip.message.includes('Ofensiva'), `Expected assistant tip to react to offensive shift, got: ${tip.message}`);
});

test('pickSmartLiveSubPair never pairs a Goalkeeper to replace a tired outfield starter', () => {
  const state = makeTestState(202608);
  const home = state.clubs.find((c) => c.id === state.userClubId)!;
  const away = state.clubs.find((c) => c.id !== state.userClubId)!;
  const snap = createLiveMatchState(
    {
      id: 'test-sub-pair',
      round: 1,
      day: 12,
      homeClubId: home.id,
      awayClubId: away.id,
      played: false,
      homeGoals: null,
      awayGoals: null,
      events: [],
      stats: null,
    },
    home,
    away,
    home.id,
    4242
  );

  // Put a high-OVR GK at index 0 of benchIds to replicate the old bug
  const gkBench = home.players.find((p) => p.position === 'GK' && snap.homeSide.benchIds.includes(p.id));
  if (gkBench) {
    snap.homeSide.benchIds = [gkBench.id, ...snap.homeSide.benchIds.filter((id) => id !== gkBench.id)];
  }
  // Make an outfield player clearly the most fatigued
  const tiredOutfieldId = snap.homeSide.onPitchIds[snap.homeSide.onPitchIds.length - 1];
  snap.homeSide.staminaById[tiredOutfieldId] = 48;

  const pair = pickSmartLiveSubPair(snap.homeSide, home);
  const outP = home.players.find((p) => p.id === pair.outPlayerId);
  const inP = home.players.find((p) => p.id === pair.inPlayerId);

  assert.equal(pair.outPlayerId, tiredOutfieldId);
  assert.ok(outP && outP.position !== 'GK');
  assert.ok(inP && inP.position !== 'GK', `Expected outfield sub, got ${inP?.position}`);
});
