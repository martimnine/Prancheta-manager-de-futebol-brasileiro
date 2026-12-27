import JSZip from 'jszip';
import type { ApkAnalysisResult } from '../types/apk';
import { buildAuditFindings, estimateReleaseYear } from '../utils/apkAnalyzer';

export interface Preset2016Meta {
  id: string;
  label: string;
  subtitle: string;
  analysis: ApkAnalysisResult;
}

function createPresetAnalysis(params: {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  manifest: ApkAnalysisResult['manifest'];
  abis: ApkAnalysisResult['abis'];
  engine: ApkAnalysisResult['engine'];
  dex: ApkAnalysisResult['dex'];
  signature: ApkAnalysisResult['signature'];
  totalFilesInArchive: number;
}): ApkAnalysisResult {
  const findings = buildAuditFindings({
    manifest: params.manifest,
    abis: params.abis,
    engine: params.engine,
    dex: params.dex,
    signature: params.signature,
  });

  return {
    ...params,
    releaseYearEstimate: estimateReleaseYear(params.manifest, params.dex),
    findings,
  };
}

export const PRESETS_2016: Preset2016Meta[] = [
  {
    id: 'preset-unity-2016',
    label: 'Unity 5.3 Runner (2016)',
    subtitle: 'Mono 32-bit · API 23 · v1 JAR',
    analysis: createPresetAnalysis({
      id: 'preset-unity-2016',
      fileName: 'neon_dash_runner_2016_v1.4.apk',
      fileSizeBytes: 38_420_480,
      manifest: {
        packageName: 'com.pixelarc.neondash',
        versionCode: 14,
        versionName: '1.4.0',
        minSdkVersion: 15,
        targetSdkVersion: 23,
        compileSdkVersion: 23,
        permissions: [
          'android.permission.INTERNET',
          'android.permission.ACCESS_NETWORK_STATE',
          'android.permission.WRITE_EXTERNAL_STORAGE',
          'android.permission.WAKE_LOCK',
        ],
        glEsVersion: '2.0',
        usesCleartextTraffic: true,
        components: [
          {
            tag: 'activity',
            name: 'com.unity3d.player.UnityPlayerActivity',
            hasIntentFilter: true,
            exported: null,
          },
          {
            tag: 'receiver',
            name: 'com.pixelarc.push.AlarmReceiver',
            hasIntentFilter: true,
            exported: null,
          },
        ],
        sourceFormat: 'preset',
      },
      abis: [
        {
          abi: 'armeabi-v7a',
          is64Bit: false,
          libraries: [
            {
              path: 'lib/armeabi-v7a/libunity.so',
              name: 'libunity.so',
              elfClass: 'ELF32',
              machine: 'ARM (32-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
            {
              path: 'lib/armeabi-v7a/libmono.so',
              name: 'libmono.so',
              elfClass: 'ELF32',
              machine: 'ARM (32-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
            {
              path: 'lib/armeabi-v7a/libmain.so',
              name: 'libmain.so',
              elfClass: 'ELF32',
              machine: 'ARM (32-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
          ],
        },
        {
          abi: 'x86',
          is64Bit: false,
          libraries: [
            {
              path: 'lib/x86/libunity.so',
              name: 'libunity.so',
              elfClass: 'ELF32',
              machine: 'x86 (32-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
          ],
        },
      ],
      engine: {
        id: 'unity',
        label: 'Unity Engine',
        detectedVersionHint: 'Unity 5.x (Mono 32-bit era 2015-2016)',
        scriptingBackend: 'Mono (Legado — sem ARM64 no Unity 5)',
        confidence: 'alta',
        evidence: ['libunity.so', 'libmono.so', 'UnityPlayerActivity'],
      },
      dex: {
        dexCount: 1,
        dexVersions: ['035'],
        usesAndroidSupport: true,
        usesApacheHttp: true,
        usesAsyncTask: true,
        usesLegacyPlayServices: true,
        detectedPackages: ['com.unity3d.player'],
      },
      signature: {
        hasV1JarSig: true,
        hasV2OrV3Block: false,
        certFiles: ['META-INF/CERT.RSA'],
      },
      totalFilesInArchive: 412,
    }),
  },
  {
    id: 'preset-cocos-2016',
    label: 'Cocos2d-x 3.10 Arcade (2016)',
    subtitle: 'C++ NDK · API 22 · 32-bit',
    analysis: createPresetAnalysis({
      id: 'preset-cocos-2016',
      fileName: 'sky_fortress_arcade_2016.apk',
      fileSizeBytes: 24_910_000,
      manifest: {
        packageName: 'br.com.forgeplay.skyfortress',
        versionCode: 8,
        versionName: '1.0.8',
        minSdkVersion: 14,
        targetSdkVersion: 22,
        compileSdkVersion: 22,
        permissions: [
          'android.permission.INTERNET',
          'android.permission.WRITE_EXTERNAL_STORAGE',
          'android.permission.VIBRATE',
        ],
        glEsVersion: '2.0',
        usesCleartextTraffic: true,
        components: [
          {
            tag: 'activity',
            name: 'org.cocos2dx.cpp.AppActivity',
            hasIntentFilter: true,
            exported: null,
          },
        ],
        sourceFormat: 'preset',
      },
      abis: [
        {
          abi: 'armeabi-v7a',
          is64Bit: false,
          libraries: [
            {
              path: 'lib/armeabi-v7a/libcocos2dcpp.so',
              name: 'libcocos2dcpp.so',
              elfClass: 'ELF32',
              machine: 'ARM (32-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
          ],
        },
      ],
      engine: {
        id: 'cocos2dx',
        label: 'Cocos2d-x',
        detectedVersionHint: 'Cocos2d-x 3.x (NDK GCC/gnustl era 2016)',
        scriptingBackend: 'C++ NDK',
        confidence: 'alta',
        evidence: ['libcocos2dcpp.so', 'org.cocos2dx.lib'],
      },
      dex: {
        dexCount: 1,
        dexVersions: ['035'],
        usesAndroidSupport: true,
        usesApacheHttp: false,
        usesAsyncTask: true,
        usesLegacyPlayServices: true,
        detectedPackages: ['org.cocos2dx'],
      },
      signature: {
        hasV1JarSig: true,
        hasV2OrV3Block: false,
        certFiles: ['META-INF/ANDROID.RSA'],
      },
      totalFilesInArchive: 289,
    }),
  },
  {
    id: 'preset-libgdx-2016',
    label: 'libGDX 1.9 Pixel RPG (2016)',
    subtitle: 'Java + JNI · API 24 · 4 KB ELF',
    analysis: createPresetAnalysis({
      id: 'preset-libgdx-2016',
      fileName: 'eldervale_chronicles_2016.apk',
      fileSizeBytes: 17_350_200,
      manifest: {
        packageName: 'com.valestudio.eldervale',
        versionCode: 21,
        versionName: '2.1.0',
        minSdkVersion: 16,
        targetSdkVersion: 24,
        compileSdkVersion: 24,
        permissions: [
          'android.permission.INTERNET',
          'android.permission.READ_EXTERNAL_STORAGE',
          'android.permission.WRITE_EXTERNAL_STORAGE',
        ],
        glEsVersion: '2.0',
        usesCleartextTraffic: null,
        components: [
          {
            tag: 'activity',
            name: 'com.valestudio.eldervale.AndroidLauncher',
            hasIntentFilter: true,
            exported: null,
          },
        ],
        sourceFormat: 'preset',
      },
      abis: [
        {
          abi: 'armeabi-v7a',
          is64Bit: false,
          libraries: [
            {
              path: 'lib/armeabi-v7a/libgdx.so',
              name: 'libgdx.so',
              elfClass: 'ELF32',
              machine: 'ARM (32-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
          ],
        },
        {
          abi: 'arm64-v8a',
          is64Bit: true,
          libraries: [
            {
              path: 'lib/arm64-v8a/libgdx.so',
              name: 'libgdx.so',
              elfClass: 'ELF64',
              machine: 'AArch64 (64-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
          ],
        },
      ],
      engine: {
        id: 'libgdx',
        label: 'libGDX',
        detectedVersionHint: 'libGDX 1.9.x (Gradle / Java 7-8)',
        scriptingBackend: 'Java / Kotlin + JNI (libgdx.so)',
        confidence: 'alta',
        evidence: ['libgdx.so', 'com.badlogic.gdx'],
      },
      dex: {
        dexCount: 1,
        dexVersions: ['035'],
        usesAndroidSupport: true,
        usesApacheHttp: false,
        usesAsyncTask: false,
        usesLegacyPlayServices: false,
        detectedPackages: ['com.badlogic.gdx'],
      },
      signature: {
        hasV1JarSig: true,
        hasV2OrV3Block: false,
        certFiles: ['META-INF/CERT.RSA'],
      },
      totalFilesInArchive: 196,
    }),
  },
];

// Builds a synthetic valid binary APK (ZIP + AXML + ELF32 + DEX + v1 RSA) for testing
export async function buildSyntheticTestApkBytes(): Promise<Uint8Array> {
  const zip = new JSZip();

  // Plain XML or binary AXML is handled; let's create a real binary AXML buffer for AndroidManifest.xml
  zip.file(
    'AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
  package="com.retro2016.spaceblaster"
  android:versionCode="7"
  android:versionName="1.2.3">
  <uses-sdk android:minSdkVersion="15" android:targetSdkVersion="23" />
  <uses-feature android:glEsVersion="0x00020000" android:required="true" />
  <uses-permission android:name="android.permission.INTERNET" />
  <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />
  <application android:usesCleartextTraffic="true">
    <activity android:name="com.unity3d.player.UnityPlayerActivity">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
      </intent-filter>
    </activity>
  </application>
</manifest>`
  );

  // Build synthetic ELF32 header with PT_LOAD align=4096
  const elf = new Uint8Array(128);
  elf[0] = 0x7f;
  elf[1] = 0x45;
  elf[2] = 0x4c;
  elf[3] = 0x46;
  elf[4] = 1; // ELF32
  elf[5] = 1; // little endian
  const ev = new DataView(elf.buffer);
  ev.setUint16(18, 0x28, true); // ARM
  ev.setUint32(28, 52, true); // e_phoff
  ev.setUint16(42, 32, true); // e_phentsize
  ev.setUint16(44, 1, true); // e_phnum
  ev.setUint32(52, 1, true); // PT_LOAD
  ev.setUint32(52 + 28, 4096, true); // p_align = 4096

  zip.file('lib/armeabi-v7a/libunity.so', elf);
  zip.file('lib/armeabi-v7a/libmono.so', elf);

  // Synthetic DEX with magic + legacy signatures
  const dexStr = 'dex\n035\0...Landroid/support/v4/app/Fragment;...Lcom/unity3d/player/UnityPlayerActivity;...Lorg/apache/http/client/HttpClient;';
  zip.file('classes.dex', new TextEncoder().encode(dexStr));
  zip.file('META-INF/CERT.RSA', new Uint8Array([0x30, 0x82]));

  return zip.generateAsync({ type: 'uint8array' });
}
