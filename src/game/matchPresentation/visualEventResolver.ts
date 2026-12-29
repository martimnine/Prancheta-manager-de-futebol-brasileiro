import type { MatchEvent } from '../types';

export type MatchVisualCueKind =
  | 'chance'
  | 'goal'
  | 'yellow-card'
  | 'red-card'
  | 'injury'
  | 'substitution'
  | 'shout';

export interface MatchVisualCue {
  kind: MatchVisualCueKind;
  label: string;
  tone: 'info' | 'goal' | 'yellow' | 'red' | 'medical' | 'substitution';
}

/** Maps only the current engine event to a visual cue; it does not infer a new event or its location. */
export function resolveMatchVisualCue(
  event: MatchEvent | null,
  currentMinute: number
): MatchVisualCue | null {
  if (!event || event.minute !== currentMinute) return null;

  if (event.type === 'chance' && event.playerName.startsWith('Instrução:')) {
    const shout = event.playerName.slice('Instrução:'.length).trim();
    return { kind: 'shout', label: shout ? `TÉCNICO · ${shout}` : 'INSTRUÇÃO DO TÉCNICO', tone: 'info' };
  }

  if (event.type === 'chance' && event.playerName.startsWith('Tática Rival')) {
    return { kind: 'shout', label: 'AJUSTE RIVAL', tone: 'yellow' };
  }

  switch (event.type) {
    case 'chance':
      return { kind: 'chance', label: 'CHANCE', tone: 'info' };
    case 'goal':
      return { kind: 'goal', label: 'GOL', tone: 'goal' };
    case 'penalty':
      return { kind: 'goal', label: 'PÊNALTI', tone: 'goal' };
    case 'yellow':
      return { kind: 'yellow-card', label: 'CARTÃO AMARELO', tone: 'yellow' };
    case 'red':
      return { kind: 'red-card', label: 'CARTÃO VERMELHO', tone: 'red' };
    case 'injury':
      return { kind: 'injury', label: 'ATENDIMENTO', tone: 'medical' };
    case 'sub':
      return { kind: 'substitution', label: 'SUBSTITUIÇÃO', tone: 'substitution' };
  }
}
