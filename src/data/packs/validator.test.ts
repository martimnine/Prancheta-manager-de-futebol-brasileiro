import assert from 'node:assert/strict';
import test from 'node:test';
import type { CoachProfile } from '../../game/types';
import { createGameStateFromDataPack } from './loader';
import { buildPrivateRealBlueprintPack } from './privateRealCatalog';
import {
  buildSamplePrivateDataPackTemplate2027,
  getActiveDataPack,
  getActiveDataProfile,
  isStorePublicBuild,
  listAvailablePacksForProfile,
  loadPrivateDataPack,
} from './storage';
import { validateDataPack } from './validator';

const testCoach: CoachProfile = {
  name: 'Rafael Mendes',
  nationality: 'Brasil',
  philosophy: 'equilibrado',
  outfit: 'agasalho',
  portraitUrl: '/assets/scenes/coach_tracksuit.jpg',
  avatarUrl: '/assets/scenes/coach_tracksuit.jpg',
  assetOrigin: 'workspace-local',
};

function buildPackWithPlayerName(name: string | undefined) {
  const pack = buildPrivateRealBlueprintPack('brasil', 2026);
  const player = pack.players.find((candidate) => !candidate.shortName);
  if (!player) throw new Error('O pacote de teste precisa de jogador sem shortName.');
  (player as unknown as { name: string | undefined }).name = name;
  return pack;
}

test('rejeita jogador sem nome antes de o loader chamar trim', () => {
  const pack = buildPackWithPlayerName(undefined);
  const validation = validateDataPack(pack, { allowIncompleteFallback: true });

  assert.equal(validation.valid, false);
  assert.ok(validation.errors.some((issue) => issue.code === 'INVALID_PLAYER_NAME'));

  const result = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach: testCoach,
    allowIncompleteFallback: true,
  });
  assert.equal(result.state, undefined);
  assert.match(result.error ?? '', /precisa ter um nome válido/);
});

test('rejeita nome de jogador vazio ou apenas com espaços', () => {
  for (const invalidName of ['', '   ']) {
    const validation = validateDataPack(buildPackWithPlayerName(invalidName), {
      allowIncompleteFallback: true,
    });
    assert.equal(validation.valid, false, `nome inválido: ${JSON.stringify(invalidName)}`);
    assert.ok(validation.errors.some((issue) => issue.code === 'INVALID_PLAYER_NAME'));
  }
});

test('modelo DataPack 2027.1 é importável com placeholders e fallback controlado', () => {
  const pack = JSON.parse(buildSamplePrivateDataPackTemplate2027());
  const validation = validateDataPack(pack, { allowIncompleteFallback: true });

  assert.equal(pack.season, 2027);
  assert.equal(pack.version, '2027.1');
  assert.equal(pack.clubs.length, 4);
  assert.equal(validation.valid, true);
  assert.equal(validation.summary.clubsNeedingFallback.length, 4);

  const result = createGameStateFromDataPack(pack, {
    userClubId: pack.clubs[0].id,
    leagueId: pack.competitions[0].id,
    coach: testCoach,
    allowIncompleteFallback: true,
  });
  assert.ok(result.state, result.error);
  assert.equal(result.state?.saveMetadata?.dataPackVersion, '2027.1');
});

test('flag jurídica VITE_STORE_PUBLIC_BUILD=true força 100% universo fictício', () => {
  const prev = process.env.VITE_STORE_PUBLIC_BUILD;
  try {
    process.env.VITE_STORE_PUBLIC_BUILD = 'true';
    assert.equal(isStorePublicBuild(), true);
    assert.equal(getActiveDataProfile(), 'fictional');
    assert.equal(loadPrivateDataPack('mundo').profile, 'fictional');
    const brasil = getActiveDataPack('brasil');
    assert.equal(brasil.profile, 'fictional');
    assert.equal(brasil.version, '2027.1');
    assert.equal(brasil.season, 2027);
    assert.equal(brasil.clubs.length, 118);
    assert.equal(loadPrivateDataPack('mundo').clubs.length, 250);
    const available = listAvailablePacksForProfile('private-real', 'mundo');
    assert.equal(available.length, 1);
    assert.equal(available[0].profile, 'fictional');
  } finally {
    if (prev === undefined) {
      delete process.env.VITE_STORE_PUBLIC_BUILD;
    } else {
      process.env.VITE_STORE_PUBLIC_BUILD = prev;
    }
  }
});

test('APK Capacitor nativo trava o universo fictício mesmo sem flag de loja', () => {
  const prevFlag = process.env.VITE_STORE_PUBLIC_BUILD;
  const globalWithCap = globalThis as {
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  const prevCap = globalWithCap.Capacitor;
  try {
    delete process.env.VITE_STORE_PUBLIC_BUILD;
    globalWithCap.Capacitor = { isNativePlatform: () => true };
    assert.equal(isStorePublicBuild(), true);
    assert.equal(getActiveDataProfile(), 'fictional');
    assert.equal(loadPrivateDataPack('brasil').profile, 'fictional');
    assert.equal(getActiveDataPack('brasil').profile, 'fictional');
  } finally {
    if (prevCap === undefined) {
      delete globalWithCap.Capacitor;
    } else {
      globalWithCap.Capacitor = prevCap;
    }
    if (prevFlag === undefined) {
      delete process.env.VITE_STORE_PUBLIC_BUILD;
    } else {
      process.env.VITE_STORE_PUBLIC_BUILD = prevFlag;
    }
  }
});
