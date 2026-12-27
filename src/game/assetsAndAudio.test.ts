import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultClubAliases,
  detectVariants,
  filterManifestByProfile,
  inferAssetCategory,
  isPublicLicenseApproved,
  matchAssetToEntity,
  normalizeAssetKey,
} from '../assets/normalizer';
import { ASSET_CREDITS, auditAssetLicense } from '../assets/licenseRegistry';
import { WORKSPACE_ASSET_MANIFEST } from '../assets/workspaceCatalog';
import type { AssetManifestEntry } from '../assets/types';

test('Prompt 1: filename normalization, variant detection, and category inference', () => {
  assert.equal(normalizeAssetKey('Técnico_Clássico_Brasil (1).png'), 'tecnico-classico-brasil-1');
  const variants = detectVariants('coach_veterano_dark_mobile.png', '/Tecnicos/Retratos');
  assert.ok(variants.includes('veterano'));
  assert.ok(variants.includes('dark'));
  assert.ok(variants.includes('mobile'));

  const coachCat = inferAssetCategory('retrato_tecnico_01.png', '/tecnicos', 'image/png');
  assert.equal(coachCat.category, 'coach-portrait');
  assert.equal(coachCat.entityType, 'coach');

  const crestCat = inferAssetCategory('escudo_flamengo.png', '/escudos', 'image/png');
  assert.equal(crestCat.category, 'club-crest');
  assert.equal(crestCat.entityType, 'club');

  const htmlCat = inferAssetCategory('dashboard_mobile.html', '/telas', 'text/html');
  assert.equal(htmlCat.category, 'html-screen');
});

test('Prompt 1: entity alias matching and manual override precedence', () => {
  const aliases = buildDefaultClubAliases();
  const sampleClub = aliases[0];
  assert.ok(sampleClub, 'club aliases should be generated');

  const matched = matchAssetToEntity(
    {
      originalName: `${sampleClub.aliases[0]}_escudo.png`,
      normalizedKey: normalizeAssetKey(`${sampleClub.aliases[0]}_escudo.png`),
      category: 'club-crest',
      entityType: 'club',
    },
    aliases,
    {}
  );
  assert.equal(matched.entityId, sampleClub.entityId);
  assert.equal(matched.usageStatus, 'used');

  const overrideRes = matchAssetToEntity(
    {
      originalName: 'arquivo_generico_xyz.png',
      normalizedKey: 'arquivo-generico-xyz',
      category: 'club-crest',
      entityType: 'club',
    },
    aliases,
    {
      'arquivo_generico_xyz.png': {
        originalName: 'arquivo_generico_xyz.png',
        category: 'club-crest',
        entityType: 'club',
        entityId: sampleClub.entityId,
      },
    }
  );
  assert.equal(overrideRes.entityId, sampleClub.entityId);
  assert.equal(overrideRes.usageStatus, 'used');
});

test('Prompt 1 & 2: strict fictional vs private-real profile isolation and license gate', () => {
  const mixed: AssetManifestEntry[] = [
    ...WORKSPACE_ASSET_MANIFEST.slice(0, 3),
    {
      id: 'drive-private-coach',
      originalName: 'tecnico_real.png',
      normalizedKey: 'tecnico-real',
      driveFileId: 'drv-1',
      drivePath: '/tecnicos',
      mimeType: 'image/png',
      fileSize: 42000,
      hash: 'sha-demo-1',
      category: 'coach-portrait',
      entityType: 'coach',
      variants: ['retrato'],
      origin: 'google-drive',
      profile: 'private-real',
      license: 'private-drive',
      importStatus: 'imported',
      usageStatus: 'used',
    },
  ];

  const fictionalOnly = filterManifestByProfile(mixed, 'fictional');
  assert.ok(fictionalOnly.every((a) => a.origin !== 'google-drive'));
  assert.ok(fictionalOnly.every((a) => a.profile === 'fictional'));

  const privateCombined = filterManifestByProfile(mixed, 'private-real');
  assert.ok(privateCombined.some((a) => a.id === 'drive-private-coach'));

  // License rules (Prompt 2)
  assert.equal(isPublicLicenseApproved('own'), true);
  assert.equal(isPublicLicenseApproved('cc0'), true);
  assert.equal(isPublicLicenseApproved('cc-by'), true);
  assert.equal(isPublicLicenseApproved('cc-nc'), false);
  assert.equal(isPublicLicenseApproved('cc-nd'), false);
  assert.equal(isPublicLicenseApproved('gpl'), false);
  assert.equal(isPublicLicenseApproved('unknown'), false);

  assert.equal(auditAssetLicense('cc-nc', 'fictional').status, 'rejected');
  assert.equal(auditAssetLicense('gpl', 'fictional').status, 'rejected');
  assert.equal(auditAssetLicense('private-drive', 'fictional').status, 'rejected');
  assert.equal(auditAssetLicense('private-drive', 'private-real').status, 'approved');
  assert.ok(ASSET_CREDITS.length >= 4);
  assert.ok(WORKSPACE_ASSET_MANIFEST.length >= 30);
});
