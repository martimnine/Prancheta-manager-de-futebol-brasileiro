import { useEffect, useState } from 'react';
import { Maximize2, RotateCw, Smartphone } from 'lucide-react';
import { GAME_TITLE } from '../../game/constants';
import { TacticsBoardIcon } from './PranchetaIcons';

interface LandscapeOrientationBannerProps {
  /** Mantido por compatibilidade; o bloqueio em mobile retrato é obrigatório. */
  dismissed?: boolean;
  onDismiss?: () => void;
}

function isTouchMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const hasTouchPoints = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none)').matches);
  return hasTouchPoints || coarsePointer;
}

function isMobilePortrait(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth >= window.innerHeight) return false;
  if (window.innerWidth >= 900) return false;
  return isTouchMobileDevice();
}

export function LandscapeOrientationBanner(_props: LandscapeOrientationBannerProps) {
  const [portraitMobile, setPortraitMobile] = useState<boolean>(() => isMobilePortrait());
  const [hintMessage, setHintMessage] = useState<string | null>(null);

  useEffect(() => {
    const update = () => {
      const next = isMobilePortrait();
      setPortraitMobile(next);
      if (!next) setHintMessage(null);
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  if (!portraitMobile) return null;

  const handleRequestFullscreenLandscape = async () => {
    setHintMessage(null);
    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (typeof docEl.requestFullscreen === 'function') {
        await docEl.requestFullscreen();
      } else if (typeof docEl.webkitRequestFullscreen === 'function') {
        await docEl.webkitRequestFullscreen();
      }
    } catch {
      // Silencioso: alguns navegadores móveis restringem fullscreen
    }

    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
        return;
      }
      setHintMessage('Vire o celular na horizontal para entrar na prancheta.');
    } catch {
      setHintMessage('Se o navegador bloquear o giro automático, basta virar o aparelho de lado.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="landscape-lock-title"
      className="tactical-grid-overlay fixed inset-0 z-[9999] flex select-none flex-col items-center justify-center overflow-hidden px-6 py-8 text-center"
      style={{
        background:
          'radial-gradient(circle at 50% 28%, rgba(21, 122, 58, 0.22) 0%, rgba(11, 18, 32, 0.98) 58%, #070C16 100%)',
        color: '#F5F7FA',
      }}
    >
      {/* Logo do Prancheta */}
      <div className="mb-8 flex items-center gap-2.5 rounded-[6px] border border-white/12 bg-white/5 px-3.5 py-2 backdrop-blur-sm">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-[5px]"
          style={{
            backgroundColor: 'rgba(108, 196, 245, 0.14)',
            border: '1px solid rgba(108, 196, 245, 0.4)',
          }}
        >
          <TacticsBoardIcon className="h-4.5 w-4.5" style={{ color: '#6CC4F5' }} aria-hidden={true} />
        </div>
        <div className="text-left leading-none">
          <div className="font-display text-lg font-bold uppercase tracking-[0.14em] text-white">
            {GAME_TITLE}
          </div>
          <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#6CC4F5]">
            Manager de Futebol
          </div>
        </div>
      </div>

      {/* Ícone animado de celular girando */}
      <div className="relative mb-7 flex h-28 w-28 items-center justify-center">
        <div
          className="absolute inset-0 rounded-full border border-dashed"
          style={{ borderColor: 'rgba(108, 196, 245, 0.35)' }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-3 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(108, 196, 245, 0.16) 0%, rgba(11, 18, 32, 0) 72%)',
          }}
          aria-hidden="true"
        />
        <div className="animate-rotate-phone relative flex items-center justify-center">
          <Smartphone
            className="h-14 w-14 stroke-[1.6]"
            style={{ color: '#6CC4F5', filter: 'drop-shadow(0 0 14px rgba(108, 196, 245, 0.45))' }}
            aria-hidden="true"
          />
        </div>
        <RotateCw
          className="absolute -right-1 -top-1 h-5 w-5"
          style={{ color: '#FFC53D' }}
          aria-hidden="true"
        />
      </div>

      {/* Mensagem principal */}
      <h1
        id="landscape-lock-title"
        className="font-display text-2xl font-bold uppercase tracking-wide text-white"
      >
        Gire o aparelho para a horizontal
      </h1>

      <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-[#B8C5D6]">
        O <strong className="text-white">{GAME_TITLE}</strong> funciona em tela paisagem para exibir
        a prancheta tática, estatísticas e a partida ao vivo sem cortes.
      </p>

      {/* Botão opcional de Fullscreen + Landscape */}
      <div className="mt-7 flex w-full max-w-xs flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => void handleRequestFullscreenLandscape()}
          className="btn-action focus-ring inline-flex w-full items-center justify-center gap-2 rounded-[6px] px-4 py-3 text-xs font-bold uppercase tracking-wider"
        >
          <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Ativar Tela Cheia + Horizontal</span>
        </button>

        {hintMessage && (
          <p className="text-xs font-medium text-[#FFC53D]" role="status">
            {hintMessage}
          </p>
        )}
      </div>

      <div className="mt-8 font-mono text-[10px] uppercase tracking-[0.2em] text-white/35">
        Modo Paisagem Obrigatório · Mobile
      </div>
    </div>
  );
}
