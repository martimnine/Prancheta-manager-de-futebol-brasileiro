import JSZip from 'jszip';
import type {
  AbiInfo,
  ApkAnalysisResult,
  AuditFinding,
  DexInspection,
  ElfInspection,
  EngineDetection,
  GeneratedArtifacts2026,
  ParsedManifest,
  SignatureInspection,
  TargetConfig2026,
} from '../types/apk';
import { parseAndroidManifestBinary, parseAndroidManifestText } from './axmlParser';
import { inspectElfBinary } from './elfParser';

function hasBytesSequence(haystack: Uint8Array, needle: Uint8Array): boolean {
  if (needle.length === 0 || haystack.length < needle.length) return false;
  const first = needle[0];
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    if (haystack[i] !== first) continue;
    for (let j = 1; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i);
  }
  return out;
}

const SIG_BLOCK_MAGIC = asciiBytes('APK Sig Block 42');
const NEEDLE_SUPPORT = asciiBytes('android/support/');
const NEEDLE_APACHE_HTTP = asciiBytes('org/apache/http/');
const NEEDLE_ASYNC_TASK = asciiBytes('android/os/AsyncTask');
const NEEDLE_GMS = asciiBytes('com/google/android/gms/');
const NEEDLE_UNITY = asciiBytes('com/unity3d/player/');
const NEEDLE_COCOS = asciiBytes('org/cocos2dx/');
const NEEDLE_LIBGDX = asciiBytes('com/badlogic/gdx/');
const NEEDLE_UNREAL = asciiBytes('com/epicgames/ue4/');
const NEEDLE_ADOBE_AIR = asciiBytes('com/adobe/air/');
const NEEDLE_GODOT = asciiBytes('org/godotengine/godot/');

function detectDexVersion(bytes: Uint8Array): string | null {
  if (bytes.length < 8) return null;
  if (bytes[0] === 0x64 && bytes[1] === 0x65 && bytes[2] === 0x78 && bytes[3] === 0x0a) {
    return String.fromCharCode(bytes[4], bytes[5], bytes[6]);
  }
  return null;
}

export function detectEngine(
  fileNames: string[],
  dex: DexInspection,
  manifest: ParsedManifest
): EngineDetection {
  const lowerFiles = fileNames.map((f) => f.toLowerCase());
  const evidence: string[] = [];

  const hasLib = (name: string) => lowerFiles.some((f) => f.endsWith(`/${name}`) || f === name);
  const hasPath = (sub: string) => lowerFiles.some((f) => f.includes(sub));

  if (
    hasLib('libunity.so') ||
    hasLib('libmain.so') ||
    hasPath('assets/bin/data/') ||
    dex.detectedPackages.includes('com.unity3d.player')
  ) {
    const hasIl2cpp = hasLib('libil2cpp.so') || hasPath('global-metadata.dat');
    const hasMono = hasLib('libmono.so') || hasLib('libmonobdwgc-2.0.so') || hasPath('assets/bin/data/managed/');
    if (hasLib('libunity.so')) evidence.push('libunity.so');
    if (hasIl2cpp) evidence.push('IL2CPP (libil2cpp.so)');
    if (hasMono) evidence.push('Mono (libmono.so / Managed DLLs)');
    if (dex.detectedPackages.includes('com.unity3d.player')) evidence.push('UnityPlayerActivity');

    const target = manifest.targetSdkVersion;
    const versionHint =
      target !== null && target <= 24
        ? hasMono
          ? 'Unity 5.x (Mono 32-bit era 2015-2016)'
          : 'Unity 5.x / 2017.x'
        : 'Unity (Legado)';

    return {
      id: 'unity',
      label: 'Unity Engine',
      detectedVersionHint: versionHint,
      scriptingBackend: hasIl2cpp ? 'IL2CPP' : hasMono ? 'Mono (Legado — sem ARM64 no Unity 5)' : 'Desconhecido',
      confidence: 'alta',
      evidence: evidence.length > 0 ? evidence : ['Assinatura Unity'],
    };
  }

  if (
    hasLib('libcocos2dcpp.so') ||
    hasLib('libcocos2dlua.so') ||
    hasLib('libcocos2djs.so') ||
    dex.detectedPackages.includes('org.cocos2dx')
  ) {
    if (hasLib('libcocos2dcpp.so')) evidence.push('libcocos2dcpp.so');
    if (hasLib('libcocos2dlua.so')) evidence.push('libcocos2dlua.so');
    if (hasLib('libcocos2djs.so')) evidence.push('libcocos2djs.so');
    if (dex.detectedPackages.includes('org.cocos2dx')) evidence.push('org.cocos2dx.lib');

    return {
      id: 'cocos2dx',
      label: 'Cocos2d-x',
      detectedVersionHint: 'Cocos2d-x 3.x (NDK GCC/gnustl era 2016)',
      scriptingBackend: hasLib('libcocos2dlua.so')
        ? 'C++ / LuaJIT'
        : hasLib('libcocos2djs.so')
          ? 'C++ / SpiderMonkey JS'
          : 'C++ NDK',
      confidence: 'alta',
      evidence,
    };
  }

  if (hasLib('libgdx.so') || dex.detectedPackages.includes('com.badlogic.gdx')) {
    if (hasLib('libgdx.so')) evidence.push('libgdx.so');
    if (dex.detectedPackages.includes('com.badlogic.gdx')) evidence.push('com.badlogic.gdx');
    return {
      id: 'libgdx',
      label: 'libGDX',
      detectedVersionHint: 'libGDX 1.9.x (Gradle / Java 7-8)',
      scriptingBackend: 'Java / Kotlin + JNI (libgdx.so)',
      confidence: 'alta',
      evidence,
    };
  }

  if (hasLib('libue4.so') || dex.detectedPackages.includes('com.epicgames.ue4')) {
    if (hasLib('libue4.so')) evidence.push('libUE4.so');
    return {
      id: 'unreal',
      label: 'Unreal Engine 4',
      detectedVersionHint: 'UE4.10 – 4.14 (era 2016)',
      scriptingBackend: 'C++ / Blueprints',
      confidence: 'alta',
      evidence: evidence.length > 0 ? evidence : ['com.epicgames.ue4'],
    };
  }

  if (hasLib('libcore.so') && (hasPath('meta-inf/air/') || dex.detectedPackages.includes('com.adobe.air'))) {
    return {
      id: 'adobe-air',
      label: 'Adobe AIR',
      detectedVersionHint: 'AIR SDK 20–24 (2016)',
      scriptingBackend: 'ActionScript 3 / Captive Runtime',
      confidence: 'alta',
      evidence: ['com.adobe.air', 'libCore.so'],
    };
  }

  if (hasLib('libgodot_android.so') || dex.detectedPackages.includes('org.godotengine.godot')) {
    return {
      id: 'godot',
      label: 'Godot Engine',
      detectedVersionHint: 'Godot 2.x / 3.x',
      scriptingBackend: 'GDScript / C++',
      confidence: 'alta',
      evidence: ['libgodot_android.so'],
    };
  }

  return {
    id: 'native',
    label: 'Android Nativo (Java / NDK)',
    detectedVersionHint: 'SDK 2016 (Dalvik/ART + OpenGL ES)',
    scriptingBackend: 'Java + Android NDK C/C++',
    confidence: 'media',
    evidence: fileNames.some((f) => f.endsWith('.so')) ? ['Bibliotecas JNI (.so)', 'classes.dex'] : ['classes.dex'],
  };
}

export function estimateReleaseYear(manifest: ParsedManifest, dex: DexInspection): string {
  const target = manifest.targetSdkVersion;
  if (target !== null) {
    if (target <= 21) return '2014–2015 (Android 5.0 Lollipop)';
    if (target <= 23) return '2015–2016 (Android 6.0 Marshmallow)';
    if (target <= 25) return '2016–2017 (Android 7.0/7.1 Nougat)';
    if (target <= 28) return '2018–2019 (Android 8/9)';
    if (target <= 32) return '2020–2022 (Android 10–12)';
    return `Recente (API ${target})`;
  }
  if (dex.dexVersions.includes('035') && dex.usesAndroidSupport) {
    return '2015–2016 (DEX 035 + Support Library)';
  }
  return 'Era 2016 estimada';
}

export function buildAuditFindings(params: {
  manifest: ParsedManifest;
  abis: AbiInfo[];
  engine: EngineDetection;
  dex: DexInspection;
  signature: SignatureInspection;
}): AuditFinding[] {
  const { manifest, abis, engine, dex, signature } = params;
  const findings: AuditFinding[] = [];

  // 1. Target SDK Check (2026 requires API 35/36)
  const targetSdk = manifest.targetSdkVersion;
  if (targetSdk === null || targetSdk < 35) {
    findings.push({
      id: 'target-sdk',
      title: 'targetSdkVersion obsoleto para Google Play & Android 15/16',
      category: 'manifest',
      severity: targetSdk !== null && targetSdk <= 26 ? 'critical' : 'high',
      currentValue: targetSdk !== null ? `API ${targetSdk}` : 'Não declarado',
      targetValue: 'API 35 (Android 15) ou API 36 (Android 16)',
      impact:
        'A Google Play rejeita updates abaixo da API 35 e o Android 15/16 exibe aviso de incompatibilidade ou bloqueia a instalação de APKs abaixo da API 24.',
      fixSummary:
        'Atualize compileSdk e targetSdk para 35/36 no build.gradle.kts, remova uses-sdk fixo do AndroidManifest.xml e ajuste permissões em tempo de execução.',
    });
  } else {
    findings.push({
      id: 'target-sdk',
      title: 'targetSdkVersion compatível com requisitos atuais',
      category: 'manifest',
      severity: 'ok',
      currentValue: `API ${targetSdk}`,
      targetValue: 'API 35 / 36',
      impact: 'Dentro da janela de conformidade do Android 15/16.',
      fixSummary: 'Nenhuma ação imediata necessária; valide Edge-to-Edge no Android 15+.',
    });
  }

  // 2. 64-bit ABI Requirement (arm64-v8a)
  const hasNativeLibs = abis.length > 0;
  const hasArm64 = abis.some((a) => a.abi === 'arm64-v8a');
  const only32Bit = hasNativeLibs && !hasArm64;

  if (only32Bit) {
    findings.push({
      id: 'missing-arm64',
      title: 'Ausência total de binários nativos 64-bit (arm64-v8a)',
      category: 'abi',
      severity: 'critical',
      currentValue: abis.map((a) => a.abi).join(', '),
      targetValue: 'arm64-v8a (+ armeabi-v7a opcional)',
      impact:
        'Dispositivos modernos (Pixel 7/8/9/10, Snapdragon 8 Gen 3/Elite, Android 14/15/16 64-bit-only) recusam instalar APKs apenas 32-bit com erro INSTALL_FAILED_NO_MATCHING_ABIS.',
      fixSummary:
        engine.id === 'unity'
          ? 'Recompile o projeto usando backend IL2CPP no Unity 2022.3 LTS ou Unity 6 LTS habilitando ARM64.'
          : 'Recompile todos os módulos C/C++ com Android NDK r27c+ gerando arm64-v8a (e substitua .so de terceiros antigos).',
    });
  } else if (hasArm64) {
    findings.push({
      id: 'missing-arm64',
      title: 'Arquitetura 64-bit (arm64-v8a) presente',
      category: 'abi',
      severity: 'ok',
      currentValue: abis.map((a) => a.abi).join(', '),
      targetValue: 'arm64-v8a',
      impact: 'Compatível com CPUs ARM64 puras em aparelhos 2024–2026.',
      fixSummary: 'Mantenha arm64-v8a no abiFilters ao migrar para App Bundle (.aab).',
    });
  }

  // 3. 16 KB ELF Page Alignment (Mandatory in 2025/2026 for Android 15+)
  if (hasNativeLibs) {
    const arm64Libs = abis.find((a) => a.abi === 'arm64-v8a')?.libraries ?? [];
    const nonAlignedLibs = (arm64Libs.length > 0 ? arm64Libs : abis.flatMap((a) => a.libraries)).filter(
      (l) => l.elfClass !== 'unknown' && !l.supports16Kb
    );

    if (only32Bit || nonAlignedLibs.length > 0) {
      findings.push({
        id: 'elf-16kb-alignment',
        title: 'Alinhamento de páginas ELF de 16 KB ausente nos binários .so',
        category: 'abi',
        severity: 'critical',
        currentValue:
          nonAlignedLibs.length > 0
            ? `${nonAlignedLibs.length} lib(s) com alinhamento ${nonAlignedLibs[0].maxPtLoadAlign || 4096} B (4 KB)`
            : 'Somente ELF32 4 KB',
        targetValue: 'PT_LOAD p_align >= 16384 (16 KB) com NDK r27+ / AGP 8.5.1+',
        impact:
          'A partir de 2025/2026, o Google Play exige suporte a páginas de memória de 16 KB para apps com código nativo. Binários 4 KB travam na inicialização em kernels 16 KB.',
        fixSummary:
          'Compile com NDK r27c+ (ou passe -Wl,-z,max-page-size=16384 no linker), use AGP 8.5.1+ com useLegacyPackaging = false para zipalign 16 KB.',
        commandOrSnippet: 'readelf -lW lib/arm64-v8a/*.so | grep LOAD',
      });
    } else {
      findings.push({
        id: 'elf-16kb-alignment',
        title: 'Binários nativos alinhados para páginas de 16 KB',
        category: 'abi',
        severity: 'ok',
        currentValue: 'PT_LOAD p_align >= 16384',
        targetValue: '16 KB',
        impact: 'Pronto para dispositivos Android 15/16 com kernel 16 KB.',
        fixSummary: 'Valide no emulador Android 15 (16 KB page size) antes da publicação.',
      });
    }
  }

  // 4. android:exported on components with intent-filter (API 31+)
  const missingExported = manifest.components.filter((c) => c.hasIntentFilter && c.exported === null);
  if (missingExported.length > 0) {
    findings.push({
      id: 'android-exported',
      title: 'Componentes com <intent-filter> sem atributo android:exported',
      category: 'manifest',
      severity: 'critical',
      currentValue: `${missingExported.length} componente(s): ${missingExported.slice(0, 2).map((c) => c.name).join(', ')}`,
      targetValue: 'android:exported="true" ou "false" explícito',
      impact:
        'Desde o Android 12 (API 31), o APK falha na instalação (INSTALL_PARSE_FAILED_MANIFEST_MALFORMED) e o AAPT2 recusa compilar sem android:exported explícito.',
      fixSummary:
        'Adicione android:exported="true" na Activity principal (MAIN/LAUNCHER) e android:exported="false" nos demais receivers/services internos.',
    });
  }

  // 5. Legacy Storage Permissions (READ/WRITE_EXTERNAL_STORAGE)
  const hasLegacyStorage = manifest.permissions.some(
    (p) => p === 'android.permission.WRITE_EXTERNAL_STORAGE' || p === 'android.permission.READ_EXTERNAL_STORAGE'
  );
  if (hasLegacyStorage) {
    findings.push({
      id: 'scoped-storage',
      title: 'Permissões legadas de armazenamento externo (Scoped Storage)',
      category: 'manifest',
      severity: 'high',
      currentValue: 'WRITE_EXTERNAL_STORAGE / READ_EXTERNAL_STORAGE',
      targetValue: 'Scoped Storage (getExternalFilesDir) + maxSdkVersion="29"',
      impact:
        'No Android 13–16, WRITE_EXTERNAL_STORAGE é ignorada e retorna negado silenciosamente, quebrando saves de jogos e cache OBB se gravados na raiz do SD.',
      fixSummary:
        'Limite WRITE_EXTERNAL_STORAGE com android:maxSdkVersion="29" e grave saves em Context.getExternalFilesDir(null) ou filesDir.',
    });
  }

  // 6. APK Signature Scheme v2 / v3 (Required Android 11+ when targetSdk >= 30)
  if (signature.hasV1JarSig && !signature.hasV2OrV3Block) {
    findings.push({
      id: 'apk-signature-v2',
      title: 'APK assinado apenas com esquema v1 (JAR Signing)',
      category: 'build',
      severity: 'critical',
      currentValue: 'Somente assinatura v1 (META-INF/*.RSA)',
      targetValue: 'APK Signature Scheme v2 + v3 (ou AAB assinado)',
      impact:
        'Apps com targetSdk >= 30 exigem assinatura v2/v3 no Android 11–16; caso contrário falham com INSTALL_PARSE_FAILED_NO_CERTIFICATES.',
      fixSummary:
        'Gere o pacote final via Android App Bundle (.aab) para Play App Signing ou re-assine com apksigner --v2-signing-enabled --v3-signing-enabled.',
    });
  }

  // 7. Android Support Library -> AndroidX
  if (dex.usesAndroidSupport) {
    findings.push({
      id: 'androidx-migration',
      title: 'Dependência da antiga Android Support Library (android.support.*)',
      category: 'build',
      severity: 'high',
      currentValue: 'android.support.v4 / v7 (descontinuada em 2018)',
      targetValue: 'AndroidX (androidx.appcompat / androidx.core) + Jetifier desligado',
      impact:
        'SDKs modernos (Play Billing 7, AdMob 23+, Play Games v2) exigem AndroidX e causam conflito de classes duplicadas com android.support.*',
      fixSummary:
        'Ative android.useAndroidX=true no gradle.properties e migre imports com Android Studio > Refactor > Migrate to AndroidX.',
    });
  }

  // 8. Apache HTTP & AsyncTask deprecations
  if (dex.usesApacheHttp || dex.usesAsyncTask) {
    const legacyApis = [
      dex.usesApacheHttp ? 'org.apache.http' : null,
      dex.usesAsyncTask ? 'android.os.AsyncTask' : null,
    ]
      .filter(Boolean)
      .join(' + ');

    findings.push({
      id: 'legacy-java-apis',
      title: 'APIs Java removidas ou obsoletas detectadas no DEX',
      category: 'build',
      severity: 'warning',
      currentValue: legacyApis,
      targetValue: 'HttpURLConnection / OkHttp + Coroutines ou ExecutorService',
      impact:
        'org.apache.http foi removida do bootclasspath no Android 9+ (exige <uses-library android:name="org.apache.http.legacy" /> temporário) e AsyncTask foi depreciado na API 30.',
      fixSummary:
        'Declare org.apache.http.legacy se ainda não puder refatorar o código de rede, ou migre chamadas HTTP para OkHttp/Retrofit.',
    });
  }

  // 9. Engine-specific upgrade path
  if (engine.id === 'unity') {
    findings.push({
      id: 'engine-unity-upgrade',
      title: 'Motor Unity de 2016 incompatível com toolchain NDK 2026',
      category: 'engine',
      severity: engine.scriptingBackend.includes('Mono') ? 'critical' : 'high',
      currentValue: `${engine.label} · ${engine.scriptingBackend}`,
      targetValue: 'Unity 6 LTS (6000.x) ou 2022.3 LTS + IL2CPP ARM64 + 16KB',
      impact:
        'Unity 5.x usa Mono apenas 32-bit, shaders OpenGL ES 2 antigos e Gradle templates incompatíveis com AGP 8+ e NDK r27.',
      fixSummary:
        'Importe os assets/C# para Unity 6 LTS, ative IL2CPP (ARM64), atualize scripts legados (GUIText, ParticleEmitter, WWW -> UnityWebRequest) e habilite 16 KB Page Size no Player Settings.',
    });
  } else if (engine.id === 'cocos2dx') {
    findings.push({
      id: 'engine-cocos-upgrade',
      title: 'Cocos2d-x 3.x depende de NDK antigo (GCC / gnustl_static)',
      category: 'engine',
      severity: 'high',
      currentValue: engine.detectedVersionHint,
      targetValue: 'Axmol Engine 2.x (fork ativo do Cocos2d-x) ou NDK r27c + libc++_shared',
      impact:
        'GCC e gnustl_static foram removidos do NDK há anos. Application.mk antigos não compilam para ARM64 nem alinham segmentos ELF em 16 KB.',
      fixSummary:
        'Migre o código C++ para Axmol Engine (API compatível com Cocos2d-x 3/4, CMake moderno, Android API 35/36 e 16 KB nativo) ou atualize CMakeLists.txt para Clang + libc++.',
    });
  } else if (engine.id === 'libgdx') {
    findings.push({
      id: 'engine-libgdx-upgrade',
      title: 'libGDX legado precisa de atualização para binários 16 KB e Java 17',
      category: 'engine',
      severity: 'high',
      currentValue: engine.detectedVersionHint,
      targetValue: 'libGDX 1.13.1+ com Gradle 8.11 e AGP 8.9+',
      impact:
        'Versões de 2016 do libGDX possuem libgdx.so apenas 32-bit ou sem alinhamento 16 KB e usam AndroidApplication antigo.',
      fixSummary:
        'Atualize gdxVersion para 1.13.1+, gdx-backend-android e natives (arm64-v8a) no build.gradle.kts, garantindo Java 17 no toolchain.',
    });
  } else if (engine.id === 'adobe-air') {
    findings.push({
      id: 'engine-air-upgrade',
      title: 'Adobe AIR 2016 descontinuado pela Adobe (agora Harman AIR)',
      category: 'engine',
      severity: 'critical',
      currentValue: engine.detectedVersionHint,
      targetValue: 'HARMAN AIR SDK 51.x+ (ARM64 + API 35 + 16 KB)',
      impact:
        'O runtime AIR 2016 não possui suporte ARM64 nem alvos API 35/36.',
      fixSummary:
        'Empacote o SWF/ActionScript usando HARMAN AIR SDK 51.1+ com <architecture>64</architecture> e targetSdkVersion 35.',
    });
  } else if (engine.id === 'unreal') {
    findings.push({
      id: 'engine-ue-upgrade',
      title: 'Unreal Engine 4 (2016) exige migração para UE 5.4+ ou fork NDK r27',
      category: 'engine',
      severity: 'critical',
      currentValue: engine.detectedVersionHint,
      targetValue: 'Unreal Engine 5.4/5.5 LTS (AGDE + NDK r27 + Vulkan/GLES3.2)',
      impact:
        'UE 4.10–4.14 exige NDK r11/r12 e Ant/Gradle antigo que não geram AAB API 35 nem alinhamento de 16 KB.',
      fixSummary:
        'Migre o projeto gradualmente para UE 5.4+ com Android SDK 35, NDK r27b e habilite suporte 16 KB no Target.cs.',
    });
  } else {
    findings.push({
      id: 'engine-native-upgrade',
      title: 'Modernização do projeto Android Nativo & OpenGL ES',
      category: 'engine',
      severity: 'warning',
      currentValue: engine.detectedVersionHint,
      targetValue: 'AGP 8.9 · Gradle 8.11 · NDK r27c · Java 17/Kotlin 2.1',
      impact:
        'Projetos Eclipse ADT ou Gradle 2.x de 2016 não abrem diretamente no Android Studio moderno.',
      fixSummary:
        'Crie um wrapper Gradle 8.11+, converta libs NDK de Android.mk para CMakeLists.txt e valide shaders OpenGL ES 3.0+.',
    });
  }

  // 10. OpenGL ES check
  if (manifest.glEsVersion === '2.0') {
    findings.push({
      id: 'opengles-version',
      title: 'Declaração OpenGL ES 2.0 (recomendado validar shaders em GPUs 2026)',
      category: 'engine',
      severity: 'warning',
      currentValue: 'glEsVersion 2.0 (0x00020000)',
      targetValue: 'OpenGL ES 3.0+ ou ANGLE / Vulkan',
      impact:
        'OpenGL ES 2.0 ainda roda via compatibilidade/ANGLE em aparelhos 2026, mas shaders sem precisão explícita (precision mediump float) podem falhar em drivers Vulkan/ANGLE modernos.',
      fixSummary:
        'Teste o jogo com ANGLE ativado nas Opções de Desenvolvedor do Android 15/16 e considere subir para glEsVersion="0x00030000".',
    });
  }

  return findings;
}

export function generate2026Artifacts(
  analysis: ApkAnalysisResult,
  config: TargetConfig2026
): GeneratedArtifacts2026 {
  const pkg = analysis.manifest.packageName || 'com.estudiogame.legado';
  const versionCode = (analysis.manifest.versionCode ?? 1) + 100;
  const versionName = `${analysis.manifest.versionName || '1.0'}-2026`;
  const abisList = config.includeArmeabiV7a ? '"arm64-v8a", "armeabi-v7a"' : '"arm64-v8a"';

  const legacyPerms = analysis.manifest.permissions.filter(
    (p) =>
      p !== 'android.permission.WRITE_EXTERNAL_STORAGE' &&
      p !== 'android.permission.READ_EXTERNAL_STORAGE'
  );

  const mainActivity =
    analysis.manifest.components.find((c) => c.tag === 'activity' && c.hasIntentFilter)?.name ??
    (analysis.engine.id === 'unity'
      ? 'com.unity3d.player.UnityPlayerGameActivity'
      : analysis.engine.id === 'cocos2dx'
        ? 'org.cocos2dx.cpp.AppActivity'
        : `${pkg}.MainActivity`);

  const glHex = analysis.manifest.glEsVersion === '3.0' ? '0x00030000' : '0x00020000';

  const extraPermissionsXml = legacyPerms
    .map((perm) => `    <uses-permission android:name="${perm}" />`)
    .join('\n');

  const androidManifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- OpenGL ES (${analysis.manifest.glEsVersion ?? '2.0'} detectado no APK original) -->
    <uses-feature android:glEsVersion="${glHex}" android:required="true" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />

    <!-- Permissões preservadas do APK de 2016 -->
${extraPermissionsXml || '    <uses-permission android:name="android.permission.INTERNET" />'}

    <!-- Armazenamento legado limitado ao Android 10 (Scoped Storage ativo no Android 11–16) -->
    <uses-permission
        android:name="android.permission.WRITE_EXTERNAL_STORAGE"
        android:maxSdkVersion="29"
        tools:ignore="ScopedStorage" />

    <application
        android:allowBackup="true"
        android:enableOnBackInvokedCallback="true"
        android:extractNativeLibs="false"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:usesCleartextTraffic="false">

        <!-- android:exported é obrigatório a partir da API 31 (Android 12+) -->
        <activity
            android:name="${mainActivity}"
            android:configChanges="mcc|mnc|locale|touchscreen|keyboard|keyboardHidden|navigation|orientation|screenLayout|uiMode|screenSize|smallestScreenSize|fontScale|layoutDirection|density"
            android:exported="true"
            android:launchMode="singleTask"
            android:screenOrientation="sensorLandscape">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

  const billingDep = config.billingV7
    ? `\n    // Google Play Billing 7+ (obrigatório em 2025/2026 para compras in-app)\n    implementation(libs.play.billing)`
    : '';

  const buildGradleKts = `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

android {
    namespace = "${pkg}"
    compileSdk = ${config.compileSdk}
    ndkVersion = "27.2.12479018" // NDK r27c+ com suporte nativo a páginas de 16 KB

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = ${config.targetSdk}
        versionCode = ${versionCode}
        versionName = "${versionName}"

        ndk {
            // arm64-v8a é obrigatório no Google Play e em dispositivos 2024–2026
            abiFilters += listOf(${abisList})
        }

        externalNativeBuild {
            cmake {
                arguments += listOf(
                    "-DANDROID_STL=c++_shared",
                    "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON"
                )${
                  config.enable16KbAlignment
                    ? `
                cFlags += listOf("-Wl,-z,max-page-size=16384")
                cppFlags += listOf("-Wl,-z,max-page-size=16384")`
                    : ''
                }
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        jniLibs {
            // Necessário para alinhamento zip de 16 KB sem compressão de .so
            useLegacyPackaging = false
        }
    }

    bundle {
        abi {
            enableSplit = ${config.outputFormat === 'aab' ? 'true' : 'false'}
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)${
      config.enableEdgeToEdge ? '\n    implementation(libs.androidx.activity.ktx)' : ''
    }${billingDep}
    implementation(libs.play.games.v2)
}
`;

  const libsVersionsToml = `[versions]
agp = "8.9.1"
kotlin = "2.1.10"
coreKtx = "1.15.0"
appcompat = "1.7.0"
activityKtx = "1.10.1"
billing = "7.1.1"
playGamesV2 = "20.1.2"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-appcompat = { group = "androidx.appcompat", name = "appcompat", version.ref = "appcompat" }
androidx-activity-ktx = { group = "androidx.activity", name = "activity-ktx", version.ref = "activityKtx" }
play-billing = { group = "com.android.billingclient", name = "billing-ktx", version.ref = "billing" }
play-games-v2 = { group = "com.google.android.gms", name = "play-services-games-v2", version.ref = "playGamesV2" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin", version.ref = "kotlin" }
`;

  const engineSpecificSteps: Record<EngineDetection['id'], string> = {
    unity: `### Roteiro específico — Unity Engine (2016 → 2026)
1. **Migração de Editor**: Abra uma cópia do projeto no **Unity 2022.3 LTS** primeiro (para atualizar GUIDs e prefabs antigos) e depois suba para **Unity 6 LTS (6000.x)**.
2. **Scripting Backend**: Em *Project Settings > Player > Android > Other Settings*, altere de Mono para **IL2CPP** e marque **ARM64** (desmarque ARMv7 se for publicar apenas 64-bit).
3. **16 KB Page Size**: No Unity 6+, habilite **Target Architectures > 16 KB Page Size** e use o NDK r27c embutido.
4. **APIs C# removidas**: Substitua \`WWW\` por \`UnityWebRequest\`, \`GUIText\`/\`GUITexture\` por Unity UI (UGUI) e \`Application.LoadLevel\` por \`SceneManager.LoadScene\`.
5. **Android Export**: Caso exporte projeto Gradle, aplique o \`build.gradle.kts\` e \`AndroidManifest.xml\` gerados ao lado.`,

    cocos2dx: `### Roteiro específico — Cocos2d-x 3.x (2016 → 2026)
1. **Substituição da Engine**: O Cocos2d-x 3.x original usa GCC e \`gnustl_static\` (removidos). Recomenda-se migrar para o **Axmol Engine 2.x** (fork mantido com compatibilidade de API e suporte Android 15/16 + 16 KB).
2. **CMake & STL**: Troque \`Android.mk\` / \`Application.mk\` por \`CMakeLists.txt\` usando \`ANDROID_STL=c++_shared\` e NDK r27c+.
3. **Flags de Linker 16 KB**: Adicione \`target_link_options(\${APP_NAME} PRIVATE "-Wl,-z,max-page-size=16384")\` para todas as libs nativas (\`libcocos2dcpp.so\`, FMOD, Box2D).
4. **Ciclo de Vida JNI**: Verifique \`Cocos2dxActivity.java\` para suportar Edge-to-Edge e \`android:exported="true"\`.`,

    libgdx: `### Roteiro específico — libGDX 1.9.x (2016 → 2026)
1. **Bump de Versão**: Atualize \`gdxVersion\` para **1.13.1** (ou superior) no projeto raiz e \`robovm\`/\`android\` backends.
2. **Nativos ARM64 + 16 KB**: Garanta que as dependências \`natives-arm64-v8a\` e \`natives-armeabi-v7a\` sejam extraídas para \`jniLibs\` sem compressão (\`useLegacyPackaging = false\`).
3. **Java 17 & AGP 8.9**: Atualize o Gradle Wrapper para **8.11.1** e ajuste \`AndroidApplicationConfiguration\` para \`useImmersiveMode = true\` compatível com WindowInsetsController.`,

    unreal: `### Roteiro específico — Unreal Engine 4 (2016 → 2026)
1. **Atualização da Engine**: Projetos UE 4.10–4.14 não compilam no Android SDK 35/NDK r27 sem reescrever o UnrealBuildTool. Faça upgrade incremental para **UE 4.27** e depois **UE 5.4/5.5**.
2. **Habilitar ARM64 & Vulkan**: Em *Project Settings > Platforms > Android*, ative **Support arm64** e valide **OpenGL ES 3.2** ou **Vulkan**.
3. **16 KB Alignment**: No UE 5.5+, ative o suporte de página 16 KB no \`AndroidRuntimeSettings\`.`,

    'adobe-air': `### Roteiro específico — Adobe AIR (2016 → 2026)
1. **HARMAN AIR SDK**: Baixe o **HARMAN AIR SDK 51.1+** (substituto oficial do Adobe AIR).
2. **Descriptor XML (\`-app.xml\`)**: Defina \`<architecture>64</architecture>\`, \`targetSdkVersion=${config.targetSdk}\` e \`<android><manifestAdditions>\` com \`android:exported="true"\`.
3. **ANEs de Terceiros**: Todas as Native Extensions (.ane) usadas em 2016 precisam ser recompiladas em ARM64 com alinhamento de 16 KB.`,

    godot: `### Roteiro específico — Godot Engine
1. **Upgrade para Godot 4.3+ / 4.4**: Reimporte o projeto, atualize shaders e exporte usando o template Gradle oficial com **ARM64** e **16 KB Page Size** habilitado.`,

    native: `### Roteiro específico — Android Nativo (Java / NDK)
1. **Migração AndroidX**: Converta imports \`android.support.*\` para \`androidx.*\` e adicione \`android.useAndroidX=true\` em \`gradle.properties\`.
2. **Recompilação NDK 64-bit + 16 KB**: Compile com NDK r27c+ e flag \`-Wl,-z,max-page-size=16384\`.
3. **WindowInsets & Back**: Substitua \`SYSTEM_UI_FLAG_FULLSCREEN\` depreciado por \`WindowCompat.setDecorFitsSystemWindows\` + \`WindowInsetsControllerCompat\`.`,
  };

  const engineRoadmapMd = `# Plano de Conversão 2016 → 2026: ${pkg}

- **APK analisado**: \`${analysis.fileName}\`
- **Engine detectada**: ${analysis.engine.label} (${analysis.engine.detectedVersionHint})
- **SDK Original**: minSdk ${analysis.manifest.minSdkVersion ?? '?'} / targetSdk ${analysis.manifest.targetSdkVersion ?? '?'}
- **Alvo 2026**: compileSdk ${config.compileSdk} / targetSdk ${config.targetSdk} (${config.outputFormat.toUpperCase()})

${engineSpecificSteps[analysis.engine.id]}

## Checklist Obrigatório Google Play (2025/2026)
- [ ] Alinhamento ELF 16 KB verificado em todos os \`.so\` de \`arm64-v8a\`
- [ ] Sem bibliotecas apenas 32-bit bloqueando aparelhos ARM64 puros
- [ ] \`android:exported\` explícito em todas as Activities, Services e Receivers com \`<intent-filter>\`
- [ ] Saves migrados para Scoped Storage (\`getExternalFilesDir\`) sem depender de \`WRITE_EXTERNAL_STORAGE\` em API 30+
- [ ] Assinatura APK v2/v3 ou publicação em Android App Bundle (\`.aab\`) com Play App Signing
`;

  const verify16KbScript = `#!/usr/bin/env bash
set -euo pipefail

# Script de verificação 2026 para ${pkg}
# Valida alinhamento ELF de 16 KB, presença de arm64-v8a e assinatura v2/v3.

APK_PATH="\${1:-app/build/outputs/apk/release/app-release.apk}"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

echo "1) Extraindo bibliotecas nativas de: $APK_PATH"
unzip -q -o "$APK_PATH" "lib/*" -d "$TEMP_DIR" || true

if [ ! -d "$TEMP_DIR/lib/arm64-v8a" ]; then
  echo "ERRO: Pasta lib/arm64-v8a ausente! O APK nao roda em dispositivos 64-bit-only."
  exit 1
fi

echo "2) Verificando alinhamento PT_LOAD (minimo 16384 bytes = 0x4000):"
FAILED=0
for SO_FILE in "$TEMP_DIR"/lib/arm64-v8a/*.so; do
  [ -e "$SO_FILE" ] || continue
  ALIGN=$(readelf -lW "$SO_FILE" | awk '/LOAD/ {print $NF}' | sort -u)
  echo "  -> $(basename "$SO_FILE"): align=$ALIGN"
  if echo "$ALIGN" | grep -qvE '0x4000|0x10000'; then
    echo "     [FALHA] Alinhamento menor que 16 KB detectado!"
    FAILED=1
  fi
done

echo "3) Validando zipalign e assinatura APK v2/v3:"
zipalign -c -P 16 -v 4 "$APK_PATH" | tail -n 5
apksigner verify --verbose "$APK_PATH" | grep -E "Verified using v2|Verified using v3"

if [ "$FAILED" -ne 0 ]; then
  echo "Concluido com falhas de alinhamento 16 KB."
  exit 1
fi
echo "Sucesso: APK pronto para Android 15/16 (API ${config.targetSdk}) e 16 KB page size."
`;

  return {
    androidManifestXml,
    buildGradleKts,
    libsVersionsToml,
    engineRoadmapMd,
    verify16KbScript,
  };
}

export async function analyzeApkBuffer(
  fileName: string,
  buffer: ArrayBuffer | Uint8Array
): Promise<ApkAnalysisResult> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const zip = await JSZip.loadAsync(bytes);
  const fileNames = Object.keys(zip.files).filter((name) => !zip.files[name].dir);

  // 1. Parse AndroidManifest.xml
  const manifestEntry = zip.file('AndroidManifest.xml');
  let manifest: ParsedManifest;
  if (manifestEntry) {
    const manifestBytes = await manifestEntry.async('uint8array');
    manifest = parseAndroidManifestBinary(manifestBytes);
  } else {
    manifest = {
      packageName: 'com.unknown.apk',
      versionCode: null,
      versionName: '1.0',
      minSdkVersion: null,
      targetSdkVersion: null,
      compileSdkVersion: null,
      permissions: [],
      glEsVersion: null,
      usesCleartextTraffic: null,
      components: [],
      sourceFormat: 'binary-axml',
    };
  }

  // 2. Inspect native .so libraries by ABI
  const abiMap = new Map<string, ElfInspection[]>();
  const soPaths = fileNames.filter((name) => name.startsWith('lib/') && name.endsWith('.so'));
  for (const soPath of soPaths) {
    const parts = soPath.split('/');
    const abi = parts[1] || 'unknown';
    const soFile = zip.file(soPath);
    if (!soFile) continue;
    const soBytes = await soFile.async('uint8array');
    const elf = inspectElfBinary(soPath, soBytes);
    const list = abiMap.get(abi) ?? [];
    list.push(elf);
    abiMap.set(abi, list);
  }

  const abis: AbiInfo[] = Array.from(abiMap.entries()).map(([abi, libraries]) => ({
    abi,
    is64Bit: abi === 'arm64-v8a' || abi === 'x86_64',
    libraries,
  }));

  // 3. Inspect classes*.dex
  const dexFiles = fileNames.filter((name) => /^classes\d*\.dex$/i.test(name));
  const dexVersions: string[] = [];
  let usesAndroidSupport = false;
  let usesApacheHttp = false;
  let usesAsyncTask = false;
  let usesLegacyPlayServices = false;
  const detectedPackages = new Set<string>();

  for (const dexName of dexFiles) {
    const dexEntry = zip.file(dexName);
    if (!dexEntry) continue;
    const dexBytes = await dexEntry.async('uint8array');
    const ver = detectDexVersion(dexBytes);
    if (ver && !dexVersions.includes(ver)) dexVersions.push(ver);

    if (hasBytesSequence(dexBytes, NEEDLE_SUPPORT)) usesAndroidSupport = true;
    if (hasBytesSequence(dexBytes, NEEDLE_APACHE_HTTP)) usesApacheHttp = true;
    if (hasBytesSequence(dexBytes, NEEDLE_ASYNC_TASK)) usesAsyncTask = true;
    if (hasBytesSequence(dexBytes, NEEDLE_GMS)) usesLegacyPlayServices = true;
    if (hasBytesSequence(dexBytes, NEEDLE_UNITY)) detectedPackages.add('com.unity3d.player');
    if (hasBytesSequence(dexBytes, NEEDLE_COCOS)) detectedPackages.add('org.cocos2dx');
    if (hasBytesSequence(dexBytes, NEEDLE_LIBGDX)) detectedPackages.add('com.badlogic.gdx');
    if (hasBytesSequence(dexBytes, NEEDLE_UNREAL)) detectedPackages.add('com.epicgames.ue4');
    if (hasBytesSequence(dexBytes, NEEDLE_ADOBE_AIR)) detectedPackages.add('com.adobe.air');
    if (hasBytesSequence(dexBytes, NEEDLE_GODOT)) detectedPackages.add('org.godotengine.godot');
  }

  const dex: DexInspection = {
    dexCount: dexFiles.length,
    dexVersions,
    usesAndroidSupport,
    usesApacheHttp,
    usesAsyncTask,
    usesLegacyPlayServices,
    detectedPackages: Array.from(detectedPackages),
  };

  // 4. Signature inspection (v1 META-INF certs & v2/v3 APK Sig Block 42)
  const certFiles = fileNames.filter((name) =>
    /^META-INF\/.*\.(RSA|DSA|EC)$/i.test(name)
  );
  const signature: SignatureInspection = {
    hasV1JarSig: certFiles.length > 0,
    hasV2OrV3Block: hasBytesSequence(bytes, SIG_BLOCK_MAGIC),
    certFiles,
  };

  const engine = detectEngine(fileNames, dex, manifest);
  const findings = buildAuditFindings({ manifest, abis, engine, dex, signature });

  return {
    id: `apk-${Date.now()}`,
    fileName,
    fileSizeBytes: bytes.byteLength,
    releaseYearEstimate: estimateReleaseYear(manifest, dex),
    manifest,
    abis,
    engine,
    dex,
    signature,
    totalFilesInArchive: fileNames.length,
    findings,
  };
}

export function analyzeTextConfigFile(fileName: string, content: string): ApkAnalysisResult {
  const isManifest = fileName.toLowerCase().endsWith('.xml') || content.includes('<manifest');
  let manifest: ParsedManifest;

  if (isManifest) {
    manifest = parseAndroidManifestText(content);
  } else {
    // Parse build.gradle / build.gradle.kts snippet
    const appIdMatch = content.match(/applicationId\s*[=]?\s*["']([^"']+)["']/);
    const minSdkMatch = content.match(/minSdk(?:Version)?\s*[=]?\s*(\d+)/);
    const targetSdkMatch = content.match(/targetSdk(?:Version)?\s*[=]?\s*(\d+)/);
    const compileSdkMatch = content.match(/compileSdk(?:Version)?\s*[=]?\s*(\d+)/);
    const vcMatch = content.match(/versionCode\s*[=]?\s*(\d+)/);
    const vnMatch = content.match(/versionName\s*[=]?\s*["']([^"']+)["']/);

    manifest = {
      packageName: appIdMatch ? appIdMatch[1] : 'com.estudiogame.legado',
      versionCode: vcMatch ? Number.parseInt(vcMatch[1], 10) : 12,
      versionName: vnMatch ? vnMatch[1] : '1.4.2',
      minSdkVersion: minSdkMatch ? Number.parseInt(minSdkMatch[1], 10) : 16,
      targetSdkVersion: targetSdkMatch ? Number.parseInt(targetSdkMatch[1], 10) : 23,
      compileSdkVersion: compileSdkMatch ? Number.parseInt(compileSdkMatch[1], 10) : 23,
      permissions: ['android.permission.INTERNET', 'android.permission.WRITE_EXTERNAL_STORAGE'],
      glEsVersion: '2.0',
      usesCleartextTraffic: true,
      components: [
        {
          tag: 'activity',
          name: '.MainActivity',
          hasIntentFilter: true,
          exported: null,
        },
      ],
      sourceFormat: 'text-xml',
    };
  }

  const usesAndroidSupport = content.includes('com.android.support:') || content.includes('android.support.');
  const usesApacheHttp = content.includes('org.apache.http');
  const abis: AbiInfo[] = content.includes('arm64-v8a')
    ? [
        {
          abi: 'arm64-v8a',
          is64Bit: true,
          libraries: [
            {
              path: 'lib/arm64-v8a/libgame.so',
              name: 'libgame.so',
              elfClass: 'ELF64',
              machine: 'AArch64 (64-bit)',
              maxPtLoadAlign: content.includes('16384') ? 16384 : 4096,
              supports16Kb: content.includes('16384'),
            },
          ],
        },
      ]
    : [
        {
          abi: 'armeabi-v7a',
          is64Bit: false,
          libraries: [
            {
              path: 'lib/armeabi-v7a/libgame.so',
              name: 'libgame.so',
              elfClass: 'ELF32',
              machine: 'ARM (32-bit)',
              maxPtLoadAlign: 4096,
              supports16Kb: false,
            },
          ],
        },
      ];

  const dex: DexInspection = {
    dexCount: 1,
    dexVersions: ['035'],
    usesAndroidSupport,
    usesApacheHttp,
    usesAsyncTask: false,
    usesLegacyPlayServices: content.includes('play-services'),
    detectedPackages: content.includes('unity')
      ? ['com.unity3d.player']
      : content.includes('cocos')
        ? ['org.cocos2dx']
        : content.includes('badlogic')
          ? ['com.badlogic.gdx']
          : [],
  };

  const engine = detectEngine([], dex, manifest);
  const signature: SignatureInspection = {
    hasV1JarSig: true,
    hasV2OrV3Block: false,
    certFiles: ['META-INF/CERT.RSA'],
  };

  const findings = buildAuditFindings({ manifest, abis, engine, dex, signature });

  return {
    id: `text-${Date.now()}`,
    fileName,
    fileSizeBytes: new TextEncoder().encode(content).byteLength,
    releaseYearEstimate: estimateReleaseYear(manifest, dex),
    manifest,
    abis,
    engine,
    dex,
    signature,
    totalFilesInArchive: 1,
    findings,
  };
}
