import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { ArrowLeft } from 'lucide-react';
import { PRESETS_2016, buildSyntheticTestApkBytes } from '../data/presets2016';
import { GAME_TITLE } from '../game/constants';
import type { ApkAnalysisResult, TargetConfig2026 } from '../types/apk';
import {
  analyzeApkBuffer,
  analyzeTextConfigFile,
  generate2026Artifacts,
} from '../utils/apkAnalyzer';
import { ApkIntakeSidebar } from './ApkIntakeSidebar';
import { ArtifactGenerator } from './ArtifactGenerator';
import { DiagnosticsPanel } from './DiagnosticsPanel';
import { OverviewSummary } from './OverviewSummary';
import { SquadDataEditor } from './SquadDataEditor';
import { TopBar } from './TopBar';

const DEFAULT_TARGET_CONFIG: TargetConfig2026 = {
  targetSdk: 35,
  compileSdk: 35,
  minSdk: 24,
  outputFormat: 'aab',
  enable16KbAlignment: true,
  includeArmeabiV7a: true,
  enableEdgeToEdge: true,
  billingV7: true,
};

const STORAGE_PREFIX = 'apkforge26:checklist:';
const CONFIG_STORAGE_KEY = 'apkforge26:targetConfig';
const PRESET_STORAGE_KEY = 'apkforge26:activePresetId';
const MODE_STORAGE_KEY = 'apkforge26:workspaceMode';

function loadInitialPreset(): ApkAnalysisResult {
  try {
    const savedId = window.localStorage.getItem(PRESET_STORAGE_KEY);
    const match = PRESETS_2016.find((p) => p.id === savedId);
    if (match) return match.analysis;
  } catch {
    // Ignore storage errors
  }
  return PRESETS_2016[0].analysis;
}

function loadInitialMode(): 'squads' | 'compat' {
  try {
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'compat' || saved === 'squads') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'squads';
}

function loadChecklistForPackage(pkg: string): string[] {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${pkg}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadSavedTargetConfig(): TargetConfig2026 {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_TARGET_CONFIG;
    return { ...DEFAULT_TARGET_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_TARGET_CONFIG;
  }
}

interface LegacyWorkbenchProps {
  onBackToGame: () => void;
}

export function LegacyWorkbench({ onBackToGame }: LegacyWorkbenchProps) {
  const [workspaceMode, setWorkspaceMode] = useState<'squads' | 'compat'>(() => loadInitialMode());
  const [analysis, setAnalysis] = useState<ApkAnalysisResult>(() => loadInitialPreset());
  const [targetConfig, setTargetConfig] = useState<TargetConfig2026>(() => loadSavedTargetConfig());
  const [resolvedIds, setResolvedIds] = useState<string[]>(() =>
    loadChecklistForPackage(loadInitialPreset().manifest.packageName)
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setResolvedIds(loadChecklistForPackage(analysis.manifest.packageName));
  }, [analysis.manifest.packageName]);

  const handleSwitchMode = (mode: 'squads' | 'compat') => {
    setWorkspaceMode(mode);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const handleUpdateConfig = (next: TargetConfig2026) => {
    setTargetConfig(next);
    try {
      window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleToggleResolved = (findingId: string) => {
    setResolvedIds((prev) => {
      const next = prev.includes(findingId)
        ? prev.filter((id) => id !== findingId)
        : [...prev, findingId];
      try {
        window.localStorage.setItem(
          `${STORAGE_PREFIX}${analysis.manifest.packageName}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleSelectFile = async (file: File) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xml') || lower.endsWith('.gradle') || lower.endsWith('.kts')) {
        const text = await file.text();
        const result = analyzeTextConfigFile(file.name, text);
        setAnalysis(result);
      } else {
        const buffer = await file.arrayBuffer();
        const result = await analyzeApkBuffer(file.name, buffer);
        setAnalysis(result);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Não foi possível ler o arquivo: ${err.message}`
          : 'Arquivo inválido ou corrompido. Envie um .apk, .xml ou build.gradle válido.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyzePastedText = (name: string, content: string) => {
    setErrorMessage(null);
    const result = analyzeTextConfigFile(name, content);
    setAnalysis(result);
  };

  const handleSelectPreset = (presetId: string) => {
    const found = PRESETS_2016.find((p) => p.id === presetId);
    if (found) {
      setErrorMessage(null);
      setAnalysis(found.analysis);
      try {
        window.localStorage.setItem(PRESET_STORAGE_KEY, presetId);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handleDownloadSampleApk = async () => {
    const bytes = await buildSyntheticTestApkBytes();
    const copy = new Uint8Array(bytes);
    const blob = new Blob([copy], { type: 'application/vnd.android.package-archive' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'space_blaster_2016_teste.apk';
    a.click();
    URL.revokeObjectURL(url);
  };

  const artifacts = useMemo(
    () => generate2026Artifacts(analysis, targetConfig),
    [analysis, targetConfig]
  );

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();
      zip.file('app/src/main/AndroidManifest.xml', artifacts.androidManifestXml);
      zip.file('app/build.gradle.kts', artifacts.buildGradleKts);
      zip.file('gradle/libs.versions.toml', artifacts.libsVersionsToml);
      zip.file('MIGRATION_ROADMAP.md', artifacts.engineRoadmapMd);
      zip.file('scripts/verify_16kb_apk.sh', artifacts.verify16KbScript);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kit-2026-${analysis.manifest.packageName}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  const resolvedCount = analysis.findings.filter(
    (f) => f.severity === 'ok' || resolvedIds.includes(f.id)
  ).length;

  return (
    <div id="topo" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <div className="bg-[#0A1F16] px-4 py-2 text-xs text-emerald-100">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between">
          <button
            type="button"
            onClick={onBackToGame}
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voltar ao {GAME_TITLE}</span>
          </button>
          <span className="text-emerald-200/70">Utilitário técnico APK / SQLite preservado</span>
        </div>
      </div>

      <TopBar
        activeMode={workspaceMode}
        onSwitchMode={handleSwitchMode}
        onExportZip={handleExportZip}
        isExporting={isExporting}
        hasAnalysis={Boolean(analysis)}
      />

      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
          <div
            role="tablist"
            aria-label="Modo de trabalho"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === 'squads'}
              onClick={() => handleSwitchMode('squads')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                workspaceMode === 'squads'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Editor de Elencos &amp; Dados (Champ Man 16 / APK)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === 'compat'}
              onClick={() => handleSwitchMode('compat')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                workspaceMode === 'compat'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Compatibilidade Android 2026 (64-bit / API 35)
            </button>
          </div>

          <p className="text-xs text-slate-500">
            {workspaceMode === 'squads'
              ? 'Edite jogadores, clubes e temporada (2016 → 2026) em bancos SQLite, CSV ou JSON dentro do APK/OBB.'
              : 'Audite binários ELF, SDK alvo e assinaturas para rodar jogos de 2016 no Android 14–16.'}
          </p>
        </div>
      </div>

      {workspaceMode === 'squads' ? (
        <SquadDataEditor />
      ) : (
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
          <ApkIntakeSidebar
            activeId={analysis.id}
            isLoading={isLoading}
            errorMessage={errorMessage}
            targetConfig={targetConfig}
            onSelectFile={handleSelectFile}
            onAnalyzePastedText={handleAnalyzePastedText}
            onSelectPreset={handleSelectPreset}
            onDownloadSampleApk={handleDownloadSampleApk}
            onUpdateConfig={handleUpdateConfig}
          />

          <main className="min-w-0 flex-1 space-y-8 p-4 sm:p-6 lg:p-8">
            <OverviewSummary
              analysis={analysis}
              targetConfig={targetConfig}
              resolvedCount={resolvedCount}
            />

            <DiagnosticsPanel
              findings={analysis.findings}
              resolvedIds={resolvedIds}
              onToggleResolved={handleToggleResolved}
            />

            <ArtifactGenerator
              artifacts={artifacts}
              packageName={analysis.manifest.packageName}
            />
          </main>
        </div>
      )}

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        ApkForge 26 · Edição de bancos SQLite e análise binária executadas localmente no navegador.
      </footer>
    </div>
  );
}
