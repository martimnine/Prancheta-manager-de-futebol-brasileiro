import { useEffect, useRef, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';
import { shouldHoldKickoff, type TutorialLivePhase } from '../game/firstMatchTutorial';
import type { GameState } from '../game/types';

interface LiveMatchLike {
  phase: TutorialLivePhase;
  paused: boolean;
  pendingAlert: string | null;
}

export interface TutorialLiveSnapshot {
  phase: TutorialLivePhase | null;
  /** O tutorial segurou o início e o jogador soltou pelo controle da própria partida. */
  releasedByPlayer: boolean;
}

const IDLE: TutorialLiveSnapshot = { phase: null, releasedByPlayer: false };

let snapshot: TutorialLiveSnapshot = IDLE;
let releaseHold: (() => void) | null = null;
const listeners = new Set<() => void>();

function publish(next: TutorialLiveSnapshot) {
  if (next.phase === snapshot.phase && next.releasedByPlayer === snapshot.releasedByPlayer) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTutorialLiveSnapshot(): TutorialLiveSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => IDLE);
}

export function releaseTutorialKickoff() {
  releaseHold?.();
}

/** Liga a partida ao vivo ao tutorial sem levar o estado da tela para o App. */
export function useTutorialLiveMatch<L extends LiveMatchLike>(
  state: GameState,
  live: L | null,
  setLive: Dispatch<SetStateAction<L | null>>
) {
  const hold = useRef<'none' | 'requested' | 'held' | 'released'>('none');
  const phase = live?.phase ?? null;
  const paused = live?.paused ?? false;
  const wantsHold = phase === 'first_half' && shouldHoldKickoff(state);

  useEffect(() => {
    const resume = () =>
      setLive((prev) => (prev && prev.paused && !prev.pendingAlert ? { ...prev, paused: false } : prev));
    releaseHold = () => {
      if (hold.current === 'held' || hold.current === 'requested') {
        hold.current = 'released';
        resume();
      }
    };
    return () => {
      releaseHold = null;
      publish(IDLE);
    };
  }, [setLive]);

  useEffect(() => {
    if (!phase) {
      hold.current = 'none';
      publish(IDLE);
      return;
    }
    if (wantsHold && hold.current === 'none') {
      hold.current = 'requested';
      setLive((prev) => (prev ? { ...prev, paused: true } : prev));
    } else if (hold.current === 'requested' && paused) {
      hold.current = 'held';
    } else if (hold.current === 'held' && !paused) {
      hold.current = 'released';
      publish({ phase, releasedByPlayer: true });
      return;
    }
    publish({ phase, releasedByPlayer: snapshot.releasedByPlayer });
  }, [phase, paused, wantsHold, setLive]);
}
