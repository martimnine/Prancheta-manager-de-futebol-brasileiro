import { Download } from 'lucide-react';

interface TopBarProps {
  activeMode: 'squads' | 'compat';
  onExportZip: () => void;
  onSwitchMode: (mode: 'squads' | 'compat') => void;
  isExporting: boolean;
  hasAnalysis: boolean;
}

export function TopBar({
  activeMode,
  onExportZip,
  onSwitchMode,
  isExporting,
  hasAnalysis,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#topo"
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          ApkForge 26
        </a>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#elencos"
            onClick={(e) => {
              e.preventDefault();
              onSwitchMode('squads');
            }}
            className={`hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              activeMode === 'squads' ? 'text-slate-900 font-semibold' : ''
            }`}
          >
            Editor de Elencos
          </a>
          <a
            href="#compatibilidade"
            onClick={(e) => {
              e.preventDefault();
              onSwitchMode('compat');
            }}
            className={`hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              activeMode === 'compat' ? 'text-slate-900 font-semibold' : ''
            }`}
          >
            Compatibilidade Android
          </a>
          <a
            href="#diagnostico"
            onClick={() => onSwitchMode('compat')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Diagnóstico 2026
          </a>
          <a
            href="#artefatos-2026"
            onClick={() => onSwitchMode('compat')}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Artefatos Gradle
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onExportZip}
            disabled={!hasAnalysis || isExporting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isExporting ? 'Gerando ZIP...' : 'Exportar Kit .ZIP'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
