import { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, FileCheck2, Layers, ShieldAlert } from 'lucide-react';
import type { ApkAnalysisResult, TargetConfig2026 } from '../types/apk';

interface OverviewSummaryProps {
  analysis: ApkAnalysisResult;
  targetConfig: TargetConfig2026;
  resolvedCount: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function OverviewSummary({
  analysis,
  targetConfig,
  resolvedCount,
}: OverviewSummaryProps) {
  const [showElfDetails, setShowElfDetails] = useState(false);

  const criticalCount = analysis.findings.filter((f) => f.severity === 'critical').length;
  const hasArm64 = analysis.abis.some((a) => a.abi === 'arm64-v8a');
  const allLibs = analysis.abis.flatMap((a) => a.libraries.map((lib) => ({ ...lib, abi: a.abi })));
  const aligned16KbCount = allLibs.filter((l) => l.supports16Kb).length;

  return (
    <section id="resumo-binario" aria-labelledby="overview-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 id="overview-heading" className="text-2xl font-bold tracking-tight text-slate-900">
            {analysis.manifest.packageName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-mono">{analysis.fileName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatBytes(analysis.fileSizeBytes)}</span>
            <span aria-hidden="true">·</span>
            <span>Versão {analysis.manifest.versionName} (código {analysis.manifest.versionCode ?? '?'})</span>
            <span aria-hidden="true">·</span>
            <span>{analysis.releaseYearEstimate}</span>
          </div>
        </div>

        <div className="text-right font-mono text-xs tabular-nums text-slate-600">
          <div>
            Progresso da migração:{' '}
            <span className="font-semibold text-slate-900">
              {resolvedCount}/{analysis.findings.length}
            </span>
          </div>
          <div className="mt-0.5">
            Bloqueadores críticos:{' '}
            <span className={criticalCount > 0 ? 'font-semibold text-red-700' : 'font-semibold text-emerald-700'}>
              {criticalCount}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Layers className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>SDK Original → Alvo</span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-slate-900">
            API {analysis.manifest.targetSdkVersion ?? '?'} → API {targetConfig.targetSdk}
          </div>
          <div className="mt-0.5 text-xs text-slate-600 tabular-nums">
            minSdk {analysis.manifest.minSdkVersion ?? '?'} → {targetConfig.minSdk} · {targetConfig.outputFormat.toUpperCase()}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Cpu className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Arquiteturas ABI</span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900">
            {analysis.abis.length === 0
              ? 'Java / Dalvik puro'
              : hasArm64
                ? '32-bit + 64-bit'
                : 'Somente 32-bit'}
          </div>
          <div className="mt-0.5 font-mono text-xs text-slate-600">
            {analysis.abis.length > 0 ? analysis.abis.map((a) => a.abi).join(', ') : 'Sem libs .so'}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldAlert className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Alinhamento ELF 16 KB</span>
          </div>
          <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-slate-900">
            {allLibs.length === 0
              ? 'N/A (sem .so)'
              : `${aligned16KbCount}/${allLibs.length} prontas`}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {allLibs.length === 0
              ? 'Nenhuma biblioteca nativa'
              : aligned16KbCount === allLibs.length
                ? 'PT_LOAD >= 16384 B'
                : 'Exige recompilação NDK r27+'}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <FileCheck2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Engine &amp; Assinatura</span>
          </div>
          <div className="mt-1.5 text-lg font-semibold text-slate-900">
            {analysis.engine.label}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {analysis.signature.hasV2OrV3Block
              ? 'Assinatura v2/v3 ativa'
              : analysis.signature.hasV1JarSig
                ? 'Somente JAR v1 (obsoleta)'
                : 'Sem assinatura detectada'}
          </div>
        </div>
      </div>

      {allLibs.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowElfDetails((prev) => !prev)}
            aria-expanded={showElfDetails}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <span>
              Inspeção binária ELF e permissões ({allLibs.length} bibliotecas .so · {analysis.manifest.permissions.length} permissões)
            </span>
            {showElfDetails ? (
              <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
            )}
          </button>

          {showElfDetails && (
            <div className="border-t border-slate-200 p-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Biblioteca</th>
                      <th className="py-2 pr-4 font-medium">ABI</th>
                      <th className="py-2 pr-4 font-medium">Classe ELF</th>
                      <th className="py-2 pr-4 font-medium text-right">PT_LOAD p_align</th>
                      <th className="py-2 font-medium text-right">Página 16 KB</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {allLibs.map((lib) => (
                      <tr key={lib.path} className="hover:bg-slate-50">
                        <td className="py-2 pr-4 text-slate-900">{lib.name}</td>
                        <td className="py-2 pr-4 text-slate-600">{lib.abi}</td>
                        <td className="py-2 pr-4 text-slate-600">
                          {lib.elfClass} · {lib.machine}
                        </td>
                        <td className="py-2 pr-4 text-right text-slate-700">
                          {lib.maxPtLoadAlign > 0 ? `${lib.maxPtLoadAlign} B` : 'N/D'}
                        </td>
                        <td className="py-2 text-right font-sans font-medium">
                          {lib.supports16Kb ? (
                            <span className="text-emerald-700">Compatível</span>
                          ) : (
                            <span className="text-red-700">Recompilar (4 KB)</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {analysis.manifest.permissions.length > 0 && (
                <div className="mt-4 border-t border-slate-200 pt-3">
                  <div className="text-xs font-medium text-slate-600">Permissões no AndroidManifest:</div>
                  <div className="mt-1.5 font-mono text-[11px] leading-relaxed text-slate-700">
                    {analysis.manifest.permissions.join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
