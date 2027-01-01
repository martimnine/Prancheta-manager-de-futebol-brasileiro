import type { PranchetaPlayer } from './types';
import type { Point2D } from './pitchDrag';

/** Estado de arrasto compartilhado entre a mesa tática e a lista de elenco. */
export interface ActiveDragState {
  player: PranchetaPlayer;
  source: 'pitch' | 'roster';
  sourceSlotIndex: number | null;
  startClientX: number;
  startClientY: number;
  clientX: number;
  clientY: number;
  isDragging: boolean;
  pitchPoint: Point2D | null;
  hoverPitchSlotIndex: number | null;
  hoverRosterPlayerId: string | null;
}
