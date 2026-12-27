import { useRef, useState } from 'react';
import { FileCode2, FileDown, FolderArchive, Upload } from 'lucide-react';
import { PRESETS_2016 } from '../data/presets2016';
import type { TargetConfig2026 } from '../types/apk';

interface ApkIntakeSidebarProps {
  activeId: string;
  isLoading: boolean;
  errorMessage: string | null;
  targetConfig: TargetConfig2026;
  onSelectFile: (file: File) => void;
  onAnalyzePastedText: (name: string, content: string) => void;
  onSelectPreset: (presetId: string) => void;
  onDownloadSampleApk: () => void;
  onUpdateConfig: (next: TargetConfig2026) => void;
}

export function ApkIntakeSidebar({
  activeId,
  isLoading,
  errorMessage,
  targetConfig,
  onSelectFile,
  onAnalyzePastedText,
  onSelectPreset,
  onDownloadSampleApk,
  onUpdateConfig,
}: ApkIntakeSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pastedText.trim();
    if (!trimmed) {
      setPasteError('Cole o conteúdo do AndroidManifest.xml ou build.gradle antes de analisar.');
      return;
    }
    setPasteError(null);
    const inferredName = trimmed.includes('<manifest') ? 'AndroidManifest.xml' : 'build.gradle';
    onAnalyzePastedText(inferredName, trimmed);
    setShowPasteBox(false);
  };

  return (
    <aside
      id="analisador"
      aria-label="Entrada de APK e configurações 2026"
      className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-[300px] lg:border-b-0 lg:border-r"
    >
      <div className="space-y-6 p-4 sm:p-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Entrada do Projeto</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Envie um arquivo <span className="font-mono text-slate-800">.apk</span> de 2016 para inspeção binária local no navegador.
          </p>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`mt-3 rounded-lg border border-dashed p-4 text-center transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/70'
                : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
            }`}
          >
            <input
              ref={fileInputRef}
              id="apk-file-input"
              type="file"
              accept=".apk,.zip,.xml,.gradle,.kts"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onSelectFile(file);
                e.currentTarget.value = '';
              }}
            />
            <FolderArchive className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-slate-700">
              Arraste o .apk ou manifesto aqui
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-700 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isLoading ? 'Lendo binário...' : 'Selecionar APK / XML'}</span>
            </button>
          </div>

          {errorMessage && (
            <p role="alert" className="mt-2 text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap shrink-0"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showPasteBox ? 'Fechar editor de texto' : 'Colar Manifest / Gradle'}</span>
            </button>

            <button
              type="button"
              onClick={onDownloadSampleApk}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Baixar APK teste</span>
            </button>
          </div>

          {showPasteBox && (
            <form onSubmit={handlePasteSubmit} className="mt-3 space-y-2 border-t border-slate-200 pt-3">
              <label htmlFor="paste-config-textarea" className="block text-xs font-medium text-slate-700">
                Cole seu AndroidManifest.xml ou build.gradle
              </label>
              <textarea
                id="paste-config-textarea"
                rows={5}
                value={pastedText}
                onChange={(e) => {
                  setPastedText(e.target.value);
                  if (pasteError) setPasteError(null);
                }}
                placeholder="<manifest package=&quot;com.seujogo.apk&quot; ...>"
                className="w-full rounded-md border border-slate-300 bg-white p-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              {pasteError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {pasteError}
                </p>
              )}
              <button
                type="submit"
                className="w-full rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                Analisar Código Colado
              </button>
            </form>
          )}
        </div>

        <div className="border-t border-slate-200 pt-5">
          <h2 className="text-sm font-semibold text-slate-900">Exemplos de Jogos 2016</h2>
          <p className="mt-1 text-xs text-slate-600">
            Carregue um perfil real da era 2016 para testar o diagnóstico.
          </p>
          <div className="mt-3 space-y-1.5">
            {PRESETS_2016.map((preset) => {
              const selected = activeId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? 'border-blue-700 bg-blue-50/60 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">{preset.label}</div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500">{preset.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5">
          <h2 className="text-sm font-semibold text-slate-900">Alvo de Compilação 2026</h2>

          <div className="mt-3 space-y-3">
            <div>
              <span className="block text-xs font-medium text-slate-700">Target &amp; Compile SDK</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                {([35, 36] as const).map((api) => (
                  <button
                    key={api}
                    type="button"
                    onClick={() =>
                      onUpdateConfig({ ...targetConfig, targetSdk: api, compileSdk: api })
                    }
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      targetConfig.targetSdk === api
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    API {api} ({api === 35 ? 'And. 15' : 'And. 16'})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="min-sdk-select" className="block text-xs font-medium text-slate-700">
                  minSdk 2026
                </label>
                <select
                  id="min-sdk-select"
                  value={targetConfig.minSdk}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...targetConfig,
                      minSdk: Number(e.target.value) as TargetConfig2026['minSdk'],
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value={23}>API 23 (6.0)</option>
                  <option value={24}>API 24 (7.0)</option>
                  <option value={26}>API 26 (8.0)</option>
                </select>
              </div>

              <div>
                <label htmlFor="format-select" className="block text-xs font-medium text-slate-700">
                  Formato Saída
                </label>
                <select
                  id="format-select"
                  value={targetConfig.outputFormat}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...targetConfig,
                      outputFormat: e.target.value as TargetConfig2026['outputFormat'],
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="aab">AAB (.aab)</option>
                  <option value="apk">APK (.apk)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={targetConfig.enable16KbAlignment}
                  onChange={(e) =>
                    onUpdateConfig({ ...targetConfig, enable16KbAlignment: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Forçar alinhamento ELF 16 KB</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={targetConfig.includeArmeabiV7a}
                  onChange={(e) =>
                    onUpdateConfig({ ...targetConfig, includeArmeabiV7a: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Incluir armeabi-v7a (32-bit fallback)</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={targetConfig.billingV7}
                  onChange={(e) =>
                    onUpdateConfig({ ...targetConfig, billingV7: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span>Incluir Play Billing 7+</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
