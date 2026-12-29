import { useEffect, useRef } from 'react';
import type { AppPhase } from '../game/types';
import {
  dismissOverlay,
  findTopOverlay,
  overlayKind,
  previousWizardPhase,
  resolveBackAction,
} from '../platform/backNavigation';
import { attachNativeListener, getNativeApp } from '../platform/nativeApp';

interface AndroidBackOptions {
  phase: AppPhase;
  busy: boolean;
  canGoBack: boolean;
  setPhase: (phase: AppPhase) => void;
  goBack: () => void;
  openPause: () => void;
  closeStage: () => void;
  closePresentation: () => void;
}

let liveMatchPause: (() => void) | null = null;

/** A tela da partida informa que há um jogo ao vivo em andamento. */
export function useLiveMatchBackGuard(active: boolean, pauseMatch: () => void): void {
  const pauseRef = useRef(pauseMatch);
  pauseRef.current = pauseMatch;
  useEffect(() => {
    if (!active) return;
    const handler = () => pauseRef.current();
    liveMatchPause = handler;
    return () => {
      if (liveMatchPause === handler) liveMatchPause = null;
    };
  }, [active]);
}

export function useAndroidBack(options: AndroidBackOptions): void {
  const ref = useRef(options);
  ref.current = options;

  useEffect(() => {
    const app = getNativeApp();
    if (!app) return;
    return attachNativeListener(() =>
      app.onBack(() => {
        const opts = ref.current;
        const overlay = findTopOverlay();
        const action = resolveBackAction({
          phase: opts.phase,
          hasOverlay: overlay !== null,
          busy: opts.busy,
          canGoBack: opts.canGoBack,
          liveMatch: liveMatchPause !== null,
        });
        switch (action) {
          case 'close-overlay': {
            if (!overlay) return;
            const kind = overlayKind(overlay);
            if (kind === 'stage') opts.closeStage();
            else if (kind === 'presentation') opts.closePresentation();
            else dismissOverlay(overlay);
            return;
          }
          case 'wizard-back':
            opts.setPhase(previousWizardPhase(opts.phase));
            return;
          case 'exit-app':
            void app.exit();
            return;
          case 'previous-screen':
            opts.goBack();
            return;
          case 'pause':
            liveMatchPause?.();
            opts.openPause();
            return;
          case 'ignore':
            return;
        }
      })
    );
  }, []);
}
