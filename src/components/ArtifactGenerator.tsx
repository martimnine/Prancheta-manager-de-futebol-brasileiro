import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { GeneratedArtifacts2026 } from '../types/apk';

interface ArtifactGeneratorProps {
  artifacts: GeneratedArtifacts2026;
  packageName: string;
}

type ArtifactTabId = 'manifest' | 'gradle' | 'toml' | 'roadmap' | 'script';

const ARTIFACT_TABS: Array<{
  id: ArtifactTabId;
  label: string;
  fileName: string;
  key: keyof GeneratedArtifacts2026;
}> = [
  {
    id: 'manifest',
    label: 'AndroidManifest.xml',
    fileName: 'AndroidManifest.xml',
    key: 'androidManifestXml',
  },
  {
    id: 'gradle',
    label: 'build.gradle.kts',
    fileName: 'app/build.gradle.kts',
    key: 'buildGradleKts',
  },
  {
    id: 'toml',
    label: 'libs.versions.toml',
    fileName: 'gradle/libs.versions.toml',
    key: 'libsVersionsToml',
  },
  {
    id: 'roadmap',
    label: 'Roteiro Engine',
    fileName: 'MIGRATION_ROADMAP.md',
    key: 'engineRoadmapMd',
  },
  {
    id: 'script',
    label: 'Verificar 16 KB',
    fileName: 'verify_16kb_apk.sh',
    key: 'verify16KbScript',
  },
];

export function ArtifactGenerator({ artifacts, packageName }: ArtifactGeneratorProps) {
  const [activeTab, setActiveTab] = useState<ArtifactTabId>('gradle');
  const [copiedTab, setCopiedTab] = useState<ArtifactTabId | null>(null);

  const currentTab = ARTIFACT_TABS.find((t) => t.id === activeTab) ?? ARTIFACT_TABS[0];
  const currentContent = artifacts[currentTab.key];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentContent);
      setCopiedTab(activeTab);
      setTimeout(() => {
        setCopiedTab((prev) => (prev === activeTab ? null : prev));
      }, 2000);
    } catch {
      // Fallback if clipboard API is restricted
      const textarea = document.createElement('textarea');
      textarea.value = currentContent;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedTab(activeTab);
      setTimeout(() => setCopiedTab(null), 2000);
    }
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([currentContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const cleanName = currentTab.fileName.split('/').pop() ?? currentTab.fileName;
    a.href = url;
    a.download = cleanName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="artefatos-2026" aria-labelledby="artifacts-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="artifacts-heading" className="text-lg font-bold text-slate-900">
            02. Artefatos &amp; Código Modernizado (2026)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Templates gerados dinamicamente para <span className="font-mono text-slate-800">{packageName}</span> com base no alvo selecionado.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copiedTab === activeTab ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copiar código</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadSingle}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Baixar arquivo</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div
          role="tablist"
          aria-label="Arquivos gerados para 2026"
          className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2"
        >
          {ARTIFACT_TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-blue-700 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="bg-slate-950 p-4">
          <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2 text-[11px] font-mono text-slate-400">
            <span>{currentTab.fileName}</span>
            <span className="tabular-nums">{currentContent.split('\n').length} linhas</span>
          </div>
          <pre
            data-testid="artifact-code-preview"
            className="max-h-[440px] overflow-auto font-mono text-xs leading-relaxed text-slate-100"
          >
            <code>{currentContent}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
