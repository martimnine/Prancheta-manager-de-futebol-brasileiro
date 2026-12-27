export type GameEngineId =
  | 'unity'
  | 'cocos2dx'
  | 'libgdx'
  | 'unreal'
  | 'adobe-air'
  | 'godot'
  | 'native';

export interface ElfInspection {
  path: string;
  name: string;
  elfClass: 'ELF32' | 'ELF64' | 'unknown';
  machine: string;
  maxPtLoadAlign: number;
  supports16Kb: boolean;
}

export interface AbiInfo {
  abi: string;
  is64Bit: boolean;
  libraries: ElfInspection[];
}

export interface ManifestComponent {
  tag: 'activity' | 'service' | 'receiver' | 'provider';
  name: string;
  hasIntentFilter: boolean;
  exported: boolean | null;
}

export interface ParsedManifest {
  packageName: string;
  versionCode: number | null;
  versionName: string;
  minSdkVersion: number | null;
  targetSdkVersion: number | null;
  compileSdkVersion: number | null;
  permissions: string[];
  glEsVersion: string | null;
  usesCleartextTraffic: boolean | null;
  components: ManifestComponent[];
  sourceFormat: 'binary-axml' | 'text-xml' | 'preset';
}

export interface EngineDetection {
  id: GameEngineId;
  label: string;
  detectedVersionHint: string;
  scriptingBackend: string;
  confidence: 'alta' | 'media' | 'baixa';
  evidence: string[];
}

export interface DexInspection {
  dexCount: number;
  dexVersions: string[];
  usesAndroidSupport: boolean;
  usesApacheHttp: boolean;
  usesAsyncTask: boolean;
  usesLegacyPlayServices: boolean;
  detectedPackages: string[];
}

export interface SignatureInspection {
  hasV1JarSig: boolean;
  hasV2OrV3Block: boolean;
  certFiles: string[];
}

export type AuditSeverity = 'critical' | 'high' | 'warning' | 'ok';
export type AuditCategory = 'abi' | 'manifest' | 'engine' | 'build';

export interface AuditFinding {
  id: string;
  title: string;
  category: AuditCategory;
  severity: AuditSeverity;
  currentValue: string;
  targetValue: string;
  impact: string;
  fixSummary: string;
  commandOrSnippet?: string;
}

export interface TargetConfig2026 {
  targetSdk: 35 | 36;
  compileSdk: 35 | 36;
  minSdk: 23 | 24 | 26;
  outputFormat: 'aab' | 'apk';
  enable16KbAlignment: boolean;
  includeArmeabiV7a: boolean;
  enableEdgeToEdge: boolean;
  billingV7: boolean;
}

export interface GeneratedArtifacts2026 {
  androidManifestXml: string;
  buildGradleKts: string;
  libsVersionsToml: string;
  engineRoadmapMd: string;
  verify16KbScript: string;
}

export interface ApkAnalysisResult {
  id: string;
  fileName: string;
  fileSizeBytes: number;
  releaseYearEstimate: string;
  manifest: ParsedManifest;
  abis: AbiInfo[];
  engine: EngineDetection;
  dex: DexInspection;
  signature: SignatureInspection;
  totalFilesInArchive: number;
  findings: AuditFinding[];
}
