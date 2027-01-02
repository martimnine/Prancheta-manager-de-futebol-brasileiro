import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_HOLIDAY_CONFIG,
  applyHolidayStepToSummary,
  computeHolidayTargetDate,
  createInitialHolidaySummary,
  stepHolidayDay,
  type HolidayConfig,
  type HolidayDurationPreset,
  type HolidaySummary,
} from '../game/holidayEngine';
import type { GameState } from '../game/types';
import { isMatchDay } from '../game/simulationLoop';
import { formatCareerDate } from '../game/worldGenerator';

export interface HolidayProgress {
  daysSimulated: number;
  totalTargetDays: number;
  currentDay: number;
  targetDay: number;
  currentDateLabel: string;
  targetDateLabel: string;
  pct: number;
}

interface UseHolidaySimulationParams {
  latestGameStateRef: React.MutableRefObject<GameState | null>;
  commitGameState: (next: GameState, statusMessage?: string) => void;
  onSeasonEndedDuringHoliday?: () => void;
}

export function useHolidaySimulation({
  latestGameStateRef,
  commitGameState,
  onSeasonEndedDuringHoliday,
}: UseHolidaySimulationParams) {
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [config, setConfig] = useState<HolidayConfig>(DEFAULT_HOLIDAY_CONFIG);
  const [summary, setSummary] = useState<HolidaySummary | null>(null);

  const runningRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const configRef = useRef<HolidayConfig>(DEFAULT_HOLIDAY_CONFIG);
  const summaryRef = useRef<HolidaySummary | null>(null);
  const tickCountRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopLoopInternal = useCallback(() => {
    runningRef.current = false;
    clearTimer();
    setIsRunning(false);
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      runningRef.current = false;
      clearTimer();
    };
  }, [clearTimer]);

  const scheduleNextTick = useCallback(() => {
    clearTimer();
    if (!runningRef.current) return;

    const delay = Math.max(40, Math.min(1200, configRef.current.speedMs || 180));
    timerRef.current = window.setTimeout(() => {
      if (!runningRef.current) return;

      const currentState = latestGameStateRef.current;
      const currentSummary = summaryRef.current;
      if (!currentState || !currentSummary) {
        stopLoopInternal();
        return;
      }

      if (currentState.currentDay >= currentSummary.targetDay && !isMatchDay(currentState)) {
        const doneSummary: HolidaySummary = {
          ...currentSummary,
          completed: true,
          pauseReason: currentSummary.pauseReason ?? {
            code: 'target_reached',
            title: 'Período de férias concluído',
            detail: `Retorno ao comando em ${formatCareerDate(currentState.currentDay, currentState.seasonYear)}.`,
            targetScreen: 'dashboard',
          },
        };
        summaryRef.current = doneSummary;
        setSummary(doneSummary);
        setIsPaused(false);
        setIsMinimized(false);
        stopLoopInternal();
        commitGameState(currentState, 'Retorno das férias concluído');
        return;
      }

      const step = stepHolidayDay(currentState, configRef.current, {
        targetDay: currentSummary.targetDay,
      });
      const nextSummary = applyHolidayStepToSummary(currentSummary, step);
      summaryRef.current = nextSummary;
      setSummary(nextSummary);
      tickCountRef.current += 1;

      const shouldStop =
        Boolean(step.pauseReason) ||
        (step.nextState.currentDay >= nextSummary.targetDay && !isMatchDay(step.nextState)) ||
        (step.nextState.currentDay === currentState.currentDay && !step.matchPlayed);

      // Atualiza estado do jogo a cada passo (com status só ao finalizar para não poluir toast)
      if (shouldStop) {
        stopLoopInternal();
        setIsPaused(false);
        setIsMinimized(false);
        const finalSummary: HolidaySummary = {
          ...nextSummary,
          completed: true,
          pauseReason: nextSummary.pauseReason ?? {
            code: 'target_reached',
            title: 'Período de férias concluído',
            detail: `Retorno ao comando em ${formatCareerDate(step.nextState.currentDay, step.nextState.seasonYear)}.`,
            targetScreen: 'dashboard',
          },
        };
        summaryRef.current = finalSummary;
        setSummary(finalSummary);
        commitGameState(
          step.nextState,
          finalSummary.pauseReason?.title ?? 'Simulação concluída'
        );
        if (finalSummary.pauseReason?.code === 'season_end') {
          onSeasonEndedDuringHoliday?.();
        }
        return;
      }

      commitGameState(step.nextState);
      scheduleNextTick();
    }, delay);
  }, [clearTimer, commitGameState, latestGameStateRef, onSeasonEndedDuringHoliday, stopLoopInternal]);

  const startHoliday = useCallback(
    (
      preset: HolidayDurationPreset,
      nextConfig: HolidayConfig,
      options?: { startMinimized?: boolean }
    ) => {
      const currentState = latestGameStateRef.current;
      if (!currentState) return;

      const target = computeHolidayTargetDate(currentState, preset);
      const initialSummary = createInitialHolidaySummary(
        currentState,
        preset,
        target.targetDay
      );

      configRef.current = nextConfig;
      setConfig(nextConfig);
      summaryRef.current = initialSummary;
      setSummary(initialSummary);
      tickCountRef.current = 0;

      runningRef.current = true;
      setIsRunning(true);
      setIsPaused(false);
      setIsMinimized(Boolean(options?.startMinimized));

      scheduleNextTick();
    },
    [latestGameStateRef, scheduleNextTick]
  );

  const pauseHoliday = useCallback(() => {
    if (!runningRef.current) return;
    runningRef.current = false;
    clearTimer();
    setIsRunning(false);
    setIsPaused(true);
  }, [clearTimer]);

  const resumeHoliday = useCallback(() => {
    if (runningRef.current || !summaryRef.current || summaryRef.current.completed) return;
    runningRef.current = true;
    setIsRunning(true);
    setIsPaused(false);
    scheduleNextTick();
  }, [scheduleNextTick]);

  const stopHoliday = useCallback(() => {
    const currentState = latestGameStateRef.current;
    runningRef.current = false;
    clearTimer();
    setIsRunning(false);
    setIsPaused(false);
    setIsMinimized(false);

    if (summaryRef.current && !summaryRef.current.completed) {
      const stoppedSummary: HolidaySummary = {
        ...summaryRef.current,
        completed: true,
        pauseReason: {
          code: 'manual_stop',
          title: 'Férias interrompidas pelo técnico',
          detail: currentState
            ? `Você reassumiu o comando em ${formatCareerDate(currentState.currentDay, currentState.seasonYear)}.`
            : 'Simulação encerrada manualmente.',
          targetScreen: 'dashboard',
        },
      };
      summaryRef.current = stoppedSummary;
      setSummary(stoppedSummary);
      if (currentState) {
        commitGameState(currentState, 'Você reassumiu o comando do clube');
      }
    }
  }, [clearTimer, commitGameState, latestGameStateRef]);

  const clearSummary = useCallback(() => {
    if (runningRef.current) {
      runningRef.current = false;
      clearTimer();
      setIsRunning(false);
    }
    setIsPaused(false);
    setIsMinimized(false);
    summaryRef.current = null;
    setSummary(null);
  }, [clearTimer]);

  const progress: HolidayProgress | null = summary
    ? {
        daysSimulated: summary.daysSimulated,
        totalTargetDays: summary.totalTargetDays,
        currentDay: summary.currentDay,
        targetDay: summary.targetDay,
        currentDateLabel: formatCareerDate(summary.currentDay, summary.currentSeasonYear),
        targetDateLabel: formatCareerDate(summary.targetDay, summary.currentSeasonYear),
        pct: Math.min(
          100,
          Math.max(
            0,
            Math.round((summary.daysSimulated / Math.max(1, summary.totalTargetDays)) * 100)
          )
        ),
      }
    : null;

  return {
    isRunning,
    isPaused,
    isMinimized,
    config,
    setConfig,
    progress,
    summary,
    startHoliday,
    pauseHoliday,
    resumeHoliday,
    stopHoliday,
    setMinimized: setIsMinimized,
    clearSummary,
  };
}
