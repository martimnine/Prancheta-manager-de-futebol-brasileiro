import { useEffect, useState } from 'react';
import { Award, FastForward, Flag, Sparkles, Trophy, TrendingDown, TrendingUp } from 'lucide-react';
import type { GameSettings } from '../../game/types';

export interface ContextualCutsceneData {
  id: string;
  kind:
    | 'career_start'
    | 'title'
    | 'promotion'
    | 'relegation'
    | 'signing'
    | 'big_signing'
    | 'derby'
    | 'call_up'
    | 'awards'
    | 'board_meeting';
  title: string;
  subtitle: string;
  badgeText?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

interface ContextualCutsceneOverlayProps {
  cutscene: ContextualCutsceneData | null | undefined;
  settings: GameSettings;
  onDismiss: () => void;
}

const CUTSCENE_DURATION_MS = 7500;

export function ContextualCutsceneOverlay({
  cutscene,
  settings,
  onDismiss,
}: ContextualCutsceneOverlayProps) {
  const [progress, setProgress] = useState(0);

  const disabledBySettings =
    settings.videosEnabled === false || settings.economyMode === true || settings.reduceMotion === true;

  useEffect(() => {
    if (!cutscene) return;
    if (disabledBySettings) {
      onDismiss();
      return;
    }
    setProgress(0);
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / CUTSCENE_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(interval);
        onDismiss();
      }
    }, 80);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('keydown', onKey);
    };
  }, [cutscene, disabledBySettings, onDismiss]);

  if (!cutscene || disabledBySettings) return null;

  const accent =
    cutscene.kind === 'title' || cutscene.kind === 'awards'
      ? '#FFC53D'
      : cutscene.kind === 'promotion' || cutscene.kind === 'big_signing' || cutscene.kind === 'call_up'
        ? '#4ADE80'
        : cutscene.kind === 'relegation'
          ? '#D66666'
          : '#6CC4F5';

  const Icon =
    cutscene.kind === 'title' || cutscene.kind === 'awards'
      ? Trophy
      : cutscene.kind === 'promotion'
        ? TrendingUp
        : cutscene.kind === 'relegation'
          ? TrendingDown
          : cutscene.kind === 'call_up'
            ? Flag
            : cutscene.kind === 'big_signing'
              ? Sparkles
              : Award;

  const bannerPrimary = cutscene.primaryColor ?? accent;
  const bannerSecondary = cutscene.secondaryColor ?? '#172235';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={cutscene.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <div className="relative max-h-full w-full max-w-xl overflow-x-hidden overflow-y-auto rounded-xl border border-[#2C4261] bg-[#0B1220] shadow-2xl">
        <div
          className="relative h-36 w-full [@media(max-height:540px)]:h-16 overflow-hidden border-b border-white/10"
          style={{
            backgroundImage: `linear-gradient(135deg, ${bannerPrimary}44 0%, #0B1220 60%, ${bannerSecondary}44 100%)`,
          }}
        >
          <svg
            viewBox="0 0 600 160"
            className="h-full w-full opacity-20"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <rect x="20" y="16" width="560" height="128" fill="none" stroke="#D9E2EA" strokeWidth="1.5" />
            <line x1="300" y1="16" x2="300" y2="144" stroke="#D9E2EA" strokeWidth="1.5" />
            <circle cx="300" cy="80" r="34" fill="none" stroke="#D9E2EA" strokeWidth="1.5" />
            <rect x="20" y="44" width="68" height="72" fill="none" stroke="#D9E2EA" strokeWidth="1.5" />
            <rect x="512" y="44" width="68" height="72" fill="none" stroke="#D9E2EA" strokeWidth="1.5" />
          </svg>
          <div className="absolute left-4 top-3 rounded border border-white/15 bg-[#0B1220]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D9E2EA]">
            {cutscene.badgeText ?? 'PRANCHETA 2026'}
          </div>
        </div>

        <div className="flex flex-col items-center px-6 py-5 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full border-2 -mt-10 relative z-20"
            style={{ borderColor: accent, backgroundColor: '#0B1220', color: accent }}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="mt-2 font-mono text-[11px] font-bold uppercase tracking-widest" style={{ color: accent }}>
            Momento Histórico · {cutscene.badgeText ?? 'Prancheta'}
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white sm:text-3xl">
            {cutscene.title}
          </h2>
          <p className="mt-1.5 max-w-lg text-sm text-[#D9E2EA]">
            {cutscene.subtitle}
          </p>

          <div className="mt-4 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full"
              style={{ width: `${progress}%`, backgroundColor: accent }}
            />
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="btn-action focus-ring mt-4 inline-flex items-center gap-1.5 rounded-[4px] px-5 py-2 text-xs font-bold"
          >
            <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pular cena</span>
          </button>
        </div>
      </div>
    </div>
  );
}
