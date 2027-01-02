import type {
  FormationDefinition,
  LineSector,
  PitchSlot,
  PranchetaPosition,
} from './types';

export interface Point2D {
  x: number;
  y: number;
}

export type SlotCoordinateOverrides = Record<number, Point2D>;

/**
 * Clamps normalized pitch percentages (0..100, coordenadas lógicas do campo)
 * para dentro do gramado. Margens largas: o jogador pode ir para qualquer
 * posição do campo (inclusive perto das linhas); a perspectiva 3D é aplicada
 * só na exibição (pitchGeometry), nunca neste clamp.
 */
export function clampToPitchTrapezoid(
  rawX: number,
  rawY: number,
  isGk: boolean,
): Point2D {
  // Strictly 1 GK slot (locked to goal box); outfield players cannot enter the GK box
  const minY = isGk ? 84 : 3;
  const maxY = isGk ? 97 : 83;
  const y = Math.min(maxY, Math.max(minY, rawY));

  const minX = isGk ? 32 : 3;
  const maxX = isGk ? 68 : 97;

  const x = Math.min(maxX, Math.max(minX, rawX));

  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
  };
}

/**
 * Infers the tactical corridor, line sector, and Portuguese position label
 * from a player's live pitch position when moved freely.
 */
export function inferTacticalSlotFromPoint(
  x: number,
  y: number,
  isGk: boolean,
): { corridor: 'E' | 'C' | 'D'; sector: LineSector; label: PranchetaPosition } {
  if (isGk) {
    return { corridor: 'C', sector: 'GK', label: 'GOL' };
  }

  const corridor: 'E' | 'C' | 'D' = x < 36 ? 'E' : x > 64 ? 'D' : 'C';

  if (y < 33) {
    const label: PranchetaPosition =
      corridor === 'E' ? 'PE' : corridor === 'D' ? 'PD' : 'ATA';
    return { corridor, sector: 'ATQ', label };
  }

  if (y < 60) {
    const label: PranchetaPosition =
      corridor === 'C' && y >= 47 ? 'VOL' : 'MEI';
    return { corridor, sector: 'MEI', label };
  }

  const label: PranchetaPosition =
    corridor === 'E' ? 'LE' : corridor === 'D' ? 'LD' : 'ZAG';
  return { corridor, sector: 'DEF', label };
}

/**
 * Applies any user-dragged custom slot coordinates to a base formation,
 * recomputing tactical sectors, corridors, and structure label dynamically.
 */
export function applyCustomSlotOverrides(
  formation: FormationDefinition,
  overrides: SlotCoordinateOverrides,
): FormationDefinition {
  const keys = Object.keys(overrides);
  if (keys.length === 0) return formation;

  const slots: PitchSlot[] = formation.slots.map((slot) => {
    const custom = overrides[slot.index];
    if (!custom) return slot;

    const isGk = slot.index === 0 || slot.sector === 'GK';
    const clamped = clampToPitchTrapezoid(custom.x, custom.y, isGk);
    const inferred = inferTacticalSlotFromPoint(clamped.x, clamped.y, isGk);

    return {
      ...slot,
      x: clamped.x,
      y: clamped.y,
      corridor: inferred.corridor,
      sector: inferred.sector,
      label: inferred.label,
    };
  });

  const defCount = slots.filter((s) => s.sector === 'DEF').length;
  const meiCount = slots.filter((s) => s.sector === 'MEI').length;
  const atqCount = slots.filter((s) => s.sector === 'ATQ').length;

  return {
    ...formation,
    structureLabel: `${defCount} DEF · ${meiCount} MEI · ${atqCount} ATA`,
    slots,
  };
}

/**
 * Finds the closest starter slot within drop hit radius for drag-to-swap on pitch.
 */
export function findPitchSwapTarget(
  x: number,
  y: number,
  slots: readonly PitchSlot[],
  excludeSlotIndex: number | null,
  hitRadius = 11,
): number | null {
  let bestIndex: number | null = null;
  let bestDist = hitRadius;

  for (const slot of slots) {
    if (excludeSlotIndex !== null && slot.index === excludeSlotIndex) continue;
    // Slight horizontal compression because pitch container is wider than tall (~1.9:1)
    const dx = (slot.x - x) * 1.15;
    const dy = slot.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = slot.index;
    }
  }

  return bestIndex;
}
