import type { MatchEvent } from './types';

export type LiveMatchAudioCue =
  | 'whistle_start'
  | 'whistle_end'
  | 'goal_roar'
  | 'card_alert'
  | 'save_gasp'
  | 'foul_boo'
  | 'substitution'
  | 'ui_click';

export type LiveMatchPhaseTransition = 'kickoff' | 'halftime' | 'fulltime' | null;

/**
 * Single canonical resolver for live match sound effects (IMR-02).
 * Prevents duplicate sound dispatches by selecting at most one highest-priority
 * audio cue per simulation tick or match phase transition.
 */
export function resolveLiveMatchAudioCue(
  events: readonly MatchEvent[],
  transition: LiveMatchPhaseTransition = null
): LiveMatchAudioCue | null {
  if (transition === 'fulltime') return 'whistle_end';
  if (transition === 'kickoff' || transition === 'halftime') return 'whistle_start';
  if (events.length === 0) return null;

  if (events.some((ev) => ev.type === 'goal' || ev.type === 'penalty')) {
    return 'goal_roar';
  }
  if (events.some((ev) => ev.type === 'red' || ev.type === 'yellow')) {
    return 'card_alert';
  }
  if (
    events.some(
      (ev) =>
        ev.type === 'chance' &&
        !ev.playerName.startsWith('Instrução:') &&
        !ev.playerName.startsWith('Tática Rival') &&
        /defesa|salva|milagre|espalma|trave|perigo/i.test(ev.text)
    )
  ) {
    return 'save_gasp';
  }
  if (events.some((ev) => ev.type === 'injury')) {
    return 'foul_boo';
  }
  if (events.some((ev) => ev.type === 'sub')) {
    return 'substitution';
  }
  return null;
}
