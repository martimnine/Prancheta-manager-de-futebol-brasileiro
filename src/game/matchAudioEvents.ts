import type { MatchEvent } from './types';

export type LiveMatchAudioCue =
  | 'whistle_start'
  | 'whistle_end'
  | 'goal_roar'
  | 'crowd_tension_surge'
  | 'card_alert'
  | 'save_gasp'
  | 'foul_boo'
  | 'kick'
  | 'substitution'
  | 'ui_click';

export type LiveMatchPhaseTransition = 'kickoff' | 'halftime' | 'fulltime' | null;

const SAVE_PATTERN = /defesa|salva|milagre|espalma|espalmou|defendeu/i;

const DANGEROUS_TENSION_PATTERN =
  /p[eê]nalti|falta perigosa|falta na entrada|entrada da [aá]rea|bola na [aá]rea|cara a cara|na trave|no travess[aã]o|trave|perigo|chance clara|grande chance|quase gol|escanteio perigoso|contra-ataque|press[aã]o na [aá]rea/i;

const KICK_PATTERN = /chut|finaliz|arremat|dispar|batida|cabece|solta a bomba/i;

function isTacticalNoteEvent(ev: MatchEvent): boolean {
  return (
    ev.playerName.startsWith('Instrução:') ||
    ev.playerName.startsWith('Tática Rival') ||
    ev.playerName.startsWith('Esquema:') ||
    ev.playerName.startsWith('Reorg.')
  );
}

/**
 * Single canonical resolver for live match sound effects (IMR-02).
 * Prevents duplicate sound dispatches by selecting at most one highest-priority
 * audio cue per simulation tick or match phase transition.
 *
 * Pure domain module: zero DOM or Web Audio dependencies.
 */
export function resolveLiveMatchAudioCue(
  events: readonly MatchEvent[],
  transition: LiveMatchPhaseTransition = null
): LiveMatchAudioCue | null {
  if (transition === 'fulltime') return 'whistle_end';
  if (transition === 'kickoff' || transition === 'halftime') return 'whistle_start';
  if (events.length === 0) return null;

  if (events.some((ev) => ev.type === 'goal')) {
    return 'goal_roar';
  }
  if (events.some((ev) => ev.type === 'penalty')) {
    return 'crowd_tension_surge';
  }
  if (events.some((ev) => ev.type === 'red' || ev.type === 'yellow')) {
    return 'card_alert';
  }
  if (
    events.some(
      (ev) =>
        ev.type === 'chance' &&
        !isTacticalNoteEvent(ev) &&
        SAVE_PATTERN.test(ev.text)
    )
  ) {
    return 'save_gasp';
  }
  if (
    events.some(
      (ev) =>
        ev.type === 'chance' &&
        !isTacticalNoteEvent(ev) &&
        DANGEROUS_TENSION_PATTERN.test(ev.text)
    )
  ) {
    return 'crowd_tension_surge';
  }
  if (
    events.some(
      (ev) =>
        ev.type === 'chance' &&
        !isTacticalNoteEvent(ev) &&
        KICK_PATTERN.test(ev.text)
    )
  ) {
    return 'kick';
  }
  if (events.some((ev) => ev.type === 'injury')) {
    return 'foul_boo';
  }
  if (events.some((ev) => ev.type === 'sub')) {
    return 'substitution';
  }
  return null;
}

/**
 * Pure helper mapping match tick events into a normalized crowd tension level (0..1)
 * suitable for driving live stadium atmosphere modulation without coupling to Web Audio.
 */
export function resolveCrowdTensionLevel(events: readonly MatchEvent[]): number {
  if (events.length === 0) return 0;
  if (events.some((ev) => ev.type === 'goal')) return 1;
  if (events.some((ev) => ev.type === 'penalty')) return 0.95;
  if (
    events.some(
      (ev) =>
        ev.type === 'chance' &&
        !isTacticalNoteEvent(ev) &&
        (DANGEROUS_TENSION_PATTERN.test(ev.text) || SAVE_PATTERN.test(ev.text))
    )
  ) {
    return 0.82;
  }
  if (events.some((ev) => ev.type === 'red')) return 0.65;
  if (events.some((ev) => ev.type === 'yellow' || ev.type === 'injury')) return 0.45;
  if (
    events.some(
      (ev) =>
        ev.type === 'chance' &&
        !isTacticalNoteEvent(ev) &&
        KICK_PATTERN.test(ev.text)
    )
  ) {
    return 0.35;
  }
  return 0;
}
