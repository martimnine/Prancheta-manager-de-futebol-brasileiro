import { useCallback, useEffect, useRef, useState } from 'react';
import {
  confirmSlotSave,
  flushPendingCareerSaves,
  hydrateSettingsFromIndexedDb,
  listSaveSummaries,
  loadSettings,
  saveGameState,
  saveSettings,
  syncIndexedDbSlotsToLocal,
} from '../game/storage';
import { repairUnavailableUserStarters } from '../game/migration';
import { rememberActiveCareer } from '../game/saveRecovery';
import { attachNativeListener, getNativeApp } from '../platform/nativeApp';
import type {
  AppPhase,
  GameSettings,
  GameState,
  LayoutMode,
  SaveSlotSummary,
  ScreenId,
  ThemeMode,
} from '../game/types';

function detectUiMode(layoutMode: LayoutMode | undefined): 'desktop' | 'mobile' {
  if (layoutMode === 'desktop') return 'desktop';
  if (layoutMode === 'mobile') return 'mobile';
  if (typeof window === 'undefined') return 'desktop';
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const shortLandscape = window.innerWidth > window.innerHeight && window.innerHeight <= 540;
  if (window.innerWidth < 1024 || (coarsePointer && shortLandscape)) {
    return 'mobile';
  }
  return 'desktop';
}

function resolveDocumentTheme(mode: ThemeMode): 'stadium' | 'light' | 'dark' {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'stadium';
  }
  return mode;
}

export function useCareerSession(initialBoot: { phase: AppPhase; state: GameState | null }) {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [saveSummaries, setSaveSummaries] = useState<SaveSlotSummary[]>(() => listSaveSummaries());
  const [savesHydrated, setSavesHydrated] = useState(false);
  const [phase, setPhase] = useState<AppPhase>(initialBoot.phase);
  const [gameState, setGameState] = useState<GameState | null>(initialBoot.state);
  const latestGameStateRef = useRef<GameState | null>(initialBoot.state);
  latestGameStateRef.current = gameState;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [screenHistory, setScreenHistory] = useState<ScreenId[]>([]);
  const [paused, setPaused] = useState(false);
  const [seasonEndModalOpen, setSeasonEndModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const saveStatusTimerRef = useRef<number | null>(null);

  const persistLatestCareer = useCallback(() => {
    const latest = latestGameStateRef.current;
    if (!latest || phaseRef.current !== 'playing') return;
    const repaired = repairUnavailableUserStarters(latest);
    latestGameStateRef.current = repaired;
    saveGameState(repaired);
    void flushPendingCareerSaves();
  }, []);

  useEffect(() => {
    try {
      if (window.location.hash === '#diagnostico') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // ignore history errors
    }
    setSaveSummaries(listSaveSummaries());
    void hydrateSettingsFromIndexedDb()
      .then((idbSettings) => {
        if (idbSettings) setSettings(idbSettings);
      })
      .catch(() => {});
    void syncIndexedDbSlotsToLocal()
      .then((slots) => {
        const recovered = slots.auto;
        const local = latestGameStateRef.current;
        const recoveredIsNewer =
          recovered &&
          (!local || String(recovered.updatedAt ?? '') >= String(local.updatedAt ?? ''));
        if (recoveredIsNewer && phaseRef.current === 'playing' && !local) {
          latestGameStateRef.current = recovered;
          setGameState(recovered);
          setActiveScreen('dashboard');
          setScreenHistory([]);
          setPaused(false);
          setPhase('playing');
        }
        setSaveSummaries(listSaveSummaries());
        setSavesHydrated(true);
      })
      .catch(() => {
        setSavesHydrated(true);
      });

    const onHide = () => persistLatestCareer();
    const nativeApp = getNativeApp();
    const detachNativePause = nativeApp ? attachNativeListener(() => nativeApp.onPause(onHide)) : null;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') persistLatestCareer();
    };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      detachNativePause?.();
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
      if (saveStatusTimerRef.current !== null) {
        window.clearTimeout(saveStatusTimerRef.current);
      }
    };
  }, [persistLatestCareer]);

  useEffect(() => {
    const applyAppearance = () => {
      const resolved = resolveDocumentTheme(settings.theme);
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.textScale = settings.textSize;
      document.documentElement.dataset.reduceMotion = String(Boolean(settings.reduceMotion));
      document.documentElement.dataset.oneHand = String(Boolean(settings.oneHandMode));
      document.documentElement.dataset.economy = String(Boolean(settings.economyMode));
    };
    applyAppearance();

    if (settings.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyAppearance);
      return () => mq.removeEventListener('change', applyAppearance);
    }
    return undefined;
  }, [settings.theme, settings.textSize, settings.reduceMotion, settings.oneHandMode, settings.economyMode]);

  useEffect(() => {
    const applyUiMode = () => {
      document.documentElement.dataset.ui = detectUiMode(settings.layoutMode);
    };
    applyUiMode();
    window.addEventListener('resize', applyUiMode);
    window.addEventListener('orientationchange', applyUiMode);
    return () => {
      window.removeEventListener('resize', applyUiMode);
      window.removeEventListener('orientationchange', applyUiMode);
    };
  }, [settings.layoutMode]);

  useEffect(() => {
    if (phase === 'playing') {
      document.body.dataset.state = paused ? 'paused' : 'playing';
    } else {
      document.body.dataset.state = 'title';
    }
  }, [phase, paused]);

  useEffect(() => {
    rememberActiveCareer(phase === 'playing' ? gameState : null);
  }, [phase, gameState]);

  const showSaveStatus = useCallback((statusMsg: string) => {
    setSaveStatus(statusMsg);
    if (saveStatusTimerRef.current !== null) {
      window.clearTimeout(saveStatusTimerRef.current);
    }
    saveStatusTimerRef.current = window.setTimeout(() => {
      setSaveStatus(null);
      saveStatusTimerRef.current = null;
    }, 2300);
  }, []);

  const saveNow = useCallback(
    (state: GameState) => {
      saveGameState(state);
      setSaveSummaries(listSaveSummaries());
      void confirmSlotSave('auto').then((result) => {
        if (result.ok) showSaveStatus('Salvo manualmente');
        else setSaveStatus(null);
      });
    },
    [showSaveStatus]
  );

  const commitGameState = useCallback((next: GameState, statusMsg?: string) => {
    const repaired = repairUnavailableUserStarters(next);
    latestGameStateRef.current = repaired;
    setGameState((prev) => {
      if (!prev?.seasonFinished && repaired.seasonFinished) {
        setSeasonEndModalOpen(true);
      }
      return repaired;
    });
    saveGameState(repaired);
    setSaveSummaries(listSaveSummaries());
    if (statusMsg) showSaveStatus(statusMsg);
  }, [showSaveStatus]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const navigateScreen = useCallback((next: ScreenId) => {
    setActiveScreen((prev) => {
      if (prev !== next) {
        setScreenHistory((hist) => [...hist.slice(-11), prev]);
      }
      return next;
    });
  }, []);

  const goBackScreen = useCallback(() => {
    setScreenHistory((hist) => {
      if (hist.length === 0) return hist;
      const last = hist[hist.length - 1];
      setActiveScreen(last);
      return hist.slice(0, -1);
    });
  }, []);

  return {
    settings,
    saveSummaries,
    setSaveSummaries,
    savesHydrated,
    phase,
    setPhase,
    gameState,
    setGameState,
    latestGameStateRef,
    activeScreen,
    setActiveScreen,
    screenHistory,
    setScreenHistory,
    paused,
    setPaused,
    seasonEndModalOpen,
    setSeasonEndModalOpen,
    saveStatus,
    setSaveStatus,
    commitGameState,
    saveNow,
    showSaveStatus,
    handleUpdateSettings,
    navigateScreen,
    goBackScreen,
  };
}
