import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSyntheticTestApkBytes } from '../data/presets2016';
import { analyzeApkBuffer, generate2026Artifacts } from './apkAnalyzer';

test('analyzeApkBuffer inspects synthetic 2016 APK ZIP end-to-end', async () => {
  const apkBytes = await buildSyntheticTestApkBytes();
  const result = await analyzeApkBuffer('space_blaster_2016.apk', apkBytes);

  assert.equal(result.manifest.packageName, 'com.retro2016.spaceblaster');
  assert.equal(result.manifest.targetSdkVersion, 23);
  assert.equal(result.engine.id, 'unity');
  assert.equal(result.abis.length, 1);
  assert.equal(result.abis[0].abi, 'armeabi-v7a');
  assert.equal(result.abis[0].is64Bit, false);
  assert.equal(result.dex.usesAndroidSupport, true);
  assert.equal(result.dex.usesApacheHttp, true);
  assert.equal(result.signature.hasV1JarSig, true);
  assert.equal(result.signature.hasV2OrV3Block, false);

  const findingIds = new Set(result.findings.map((f) => f.id));
  assert.equal(findingIds.has('target-sdk'), true);
  assert.equal(findingIds.has('missing-arm64'), true);
  assert.equal(findingIds.has('elf-16kb-alignment'), true);
  assert.equal(findingIds.has('android-exported'), true);
  assert.equal(findingIds.has('apk-signature-v2'), true);
});

test('generate2026Artifacts reflects targetSdk 35/36 and 16KB flags', async () => {
  const apkBytes = await buildSyntheticTestApkBytes();
  const analysis = await analyzeApkBuffer('space_blaster_2016.apk', apkBytes);

  const artifacts = generate2026Artifacts(analysis, {
    targetSdk: 36,
    compileSdk: 36,
    minSdk: 24,
    outputFormat: 'aab',
    enable16KbAlignment: true,
    includeArmeabiV7a: false,
    enableEdgeToEdge: true,
    billingV7: true,
  });

  assert.equal(artifacts.buildGradleKts.includes('compileSdk = 36'), true);
  assert.equal(artifacts.buildGradleKts.includes('targetSdk = 36'), true);
  assert.equal(artifacts.buildGradleKts.includes('max-page-size=16384'), true);
  assert.equal(artifacts.buildGradleKts.includes('listOf("arm64-v8a")'), true);
  assert.equal(artifacts.androidManifestXml.includes('android:exported="true"'), true);
  assert.equal(artifacts.androidManifestXml.includes('android:maxSdkVersion="29"'), true);
  assert.equal(artifacts.verify16KbScript.includes('com.retro2016.spaceblaster'), true);
});
