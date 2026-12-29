import { CheckCircleIcon, ExportFileIcon } from './PranchetaIcons';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled) {
    return compact ? null : (
      <span className="inline-flex items-center gap-1.5 rounded-[9px] border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
        <CheckCircleIcon className="h-3.5 w-3.5" />
        Aplicativo instalado
      </span>
    );
  }

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className="focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-[9px] border border-[#101828]/25 bg-[#101828] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#172235]"
      title="Instalar o Prancheta para jogar sem internet"
    >
      <ExportFileIcon className="h-3.5 w-3.5 text-[#6CC4F5]" />
      {compact ? 'Instalar' : 'Instalar jogo'}
    </button>
  );
}
