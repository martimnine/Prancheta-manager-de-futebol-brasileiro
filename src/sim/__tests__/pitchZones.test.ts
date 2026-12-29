import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng, runMatchSimulation } from '../index';
import { computeTeamSectorRatings, buildPresetCustomSlots } from '../match/ratings';
import {
  computePitchZoneOccupancy,
  computePitchZoneRatingModifiers,
  formatPitchSectorHeader,
  resolvePitchZone,
} from '../match/pitchZones';
import { buildCalibrationClub } from './calibrate';
import type { SimFormationId } from '../types';

const FORMATIONS: SimFormationId[] = [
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

test('pitch zones map goalkeeper, thirds and lanes from formation coordinates', () => {
  assert.equal(resolvePitchZone(76, 230, 'GK', 0), 'gol');
  assert.equal(resolvePitchZone(205, 78, 'LB', 1), 'defesa_esquerda');
  assert.equal(resolvePitchZone(190, 175, 'CB', 2), 'defesa_centro');
  assert.equal(resolvePitchZone(445, 320, 'CM', 7), 'meio_direita');
  assert.equal(resolvePitchZone(685, 230, 'ST', 9), 'ataque_centro');
});

test('each preset formation occupies a distinct zone fingerprint', () => {
  const fingerprints = new Map<string, string>();
  for (const formation of FORMATIONS) {
    const occupancy = computePitchZoneOccupancy(
      formation,
      buildPresetCustomSlots(formation),
      Array.from({ length: 11 }, (_, idx) => `p${idx}`)
    );
    const fingerprint = occupancy.cells
      .map((cell) => `${cell.id}:${cell.occupants.length}`)
      .join('|');
    fingerprints.set(formation, fingerprint);
    assert.equal(
      occupancy.cells.reduce((sum, cell) => sum + cell.occupants.length, 0),
      11,
      `${formation} should place all 11 starters`
    );
  }

  assert.notEqual(fingerprints.get('4-3-3'), fingerprints.get('5-4-1'));
  assert.notEqual(fingerprints.get('4-3-3'), fingerprints.get('3-5-2'));
  assert.notEqual(fingerprints.get('4-4-2'), fingerprints.get('4-2-3-1'));

  const wide = computePitchZoneOccupancy('4-3-3', buildPresetCustomSlots('4-3-3'), []);
  const packed = computePitchZoneOccupancy('5-4-1', buildPresetCustomSlots('5-4-1'), []);
  const twin = computePitchZoneOccupancy('3-5-2', buildPresetCustomSlots('3-5-2'), []);
  assert.equal(wide.attackLaneCoverage, 3);
  assert.ok(packed.thirdCounts.defesa >= 5);
  assert.ok(twin.thirdCounts.meio >= 4);

  const shape4231 = computePitchZoneOccupancy('4-2-3-1', buildPresetCustomSlots('4-2-3-1'), []);
  assert.equal(shape4231.thirdCounts.defesa, 4);
  assert.equal(shape4231.thirdCounts.meio, 2);
  assert.equal(shape4231.thirdCounts.ataque, 4);
  assert.equal(formatPitchSectorHeader(shape4231), '4 DEF · 2 MEI · 4 ATA');
  assert.match(shape4231.summary, /Defesa 4 · Meio 2 · Ataque 4/);
});

test('zone occupancy changes sector ratings according to the chosen formation', () => {
  const club = buildCalibrationClub(21, 78, 'equilibrado', 2121);
  const ratings433 = computeTeamSectorRatings({ ...club, formation: '4-3-3', customSlots: null });
  const ratings541 = computeTeamSectorRatings({ ...club, formation: '5-4-1', customSlots: null });
  const ratings352 = computeTeamSectorRatings({ ...club, formation: '3-5-2', customSlots: null });

  assert.ok(ratings541.defense > ratings433.defense);
  assert.ok(ratings433.attack > ratings541.attack);
  assert.notEqual(ratings352.midfield, ratings433.midfield);

  const occ433 = computePitchZoneOccupancy('4-3-3', buildPresetCustomSlots('4-3-3'), club.startingIds);
  const mods433 = computePitchZoneRatingModifiers(occ433, club.shortName);
  assert.equal(mods433.attack, 1);
  assert.equal(mods433.midfield, 1);
  assert.equal(mods433.defense, 1);
});

test('custom board coordinates move players across zones and keep match simulation deterministic', () => {
  const home = buildCalibrationClub(22, 80, 'ofensivo', 2222);
  const away = buildCalibrationClub(23, 76, 'reativo', 2323);
  const advanced = buildPresetCustomSlots('4-3-3').map((slot, idx) =>
    idx === 0 ? slot : { ...slot, x: Math.min(705, slot.x + 115) }
  );
  const occupancy = computePitchZoneOccupancy('4-3-3', advanced, home.startingIds);
  assert.ok(occupancy.thirdCounts.ataque > 3);

  const fixture = {
    id: 'zone-det-1',
    round: 1,
    day: 4,
    homeClubId: home.id,
    awayClubId: away.id,
    played: false,
    homeGoals: null,
    awayGoals: null,
    events: [],
    stats: null,
  };

  const wideHome = { ...home, formation: '4-3-3' as const, customSlots: null };
  const packedHome = { ...home, formation: '5-4-1' as const, customSlots: null };
  const first = runMatchSimulation(fixture, wideHome, away, { seed: 9090 });
  const second = runMatchSimulation(fixture, wideHome, away, { seed: 9090 });
  const packed = runMatchSimulation(fixture, packedHome, away, { seed: 9090 });

  assert.equal(first.fixture.homeGoals, second.fixture.homeGoals);
  assert.deepEqual(first.fixture.events, second.fixture.events);
  assert.ok(
    first.fixture.stats!.homeShots !== packed.fixture.stats!.homeShots ||
      first.fixture.homeGoals !== packed.fixture.homeGoals ||
      first.reasons.join('|') !== packed.reasons.join('|'),
    'Changing formation zones should be able to change the simulated match trace'
  );
  assert.equal(createSeededRng(1).next(), createSeededRng(1).next());
});
