/** Radius of the drawn player token, in pitch viewBox units (760 x 460). */
export const TOKEN_RADIUS = 23;

/** About 45 px across on a 390 px wide phone, where the pitch is about 330 px wide. */
const MAX_TOUCH_RADIUS = 52;

/**
 * Touch radius for each pitch slot: as large as possible without two targets
 * overlapping, so each one stops halfway to its nearest neighbour.
 */
export function computeTouchRadii(slots: ReadonlyArray<{ x: number; y: number }>): number[] {
  return slots.map((slot, idx) => {
    let nearest = Infinity;
    slots.forEach((other, otherIdx) => {
      if (otherIdx !== idx) {
        nearest = Math.min(nearest, Math.hypot(slot.x - other.x, slot.y - other.y));
      }
    });
    return Math.min(MAX_TOUCH_RADIUS, nearest / 2);
  });
}
