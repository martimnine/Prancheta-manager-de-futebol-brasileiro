/**
 * Pure projective perspective geometry for the Prancheta luxury tactical board.
 * ViewBox coordinate system: 1200 x 640.
 *
 * Logical field coordinates:
 *  - u in [0, 1]: left touchline (0) -> right touchline (1)
 *  - v in [0, 1]: far/attacking goal line (0) -> near/defending goal line (1)
 */

export interface SvgPoint {
  x: number;
  y: number;
}

export const PITCH_VIEWBOX = {
  width: 1200,
  height: 640,
} as const;

/**
 * Outer machined tactical table chassis & beveled 3D base boundaries.
 */
export const BOARD_CHASSIS = {
  outerTopY: 8,
  outerBottomY: 582,
  outerTopLeftX: 152,
  outerTopRightX: 1048,
  outerBottomLeftX: 8,
  outerBottomRightX: 1192,
  /** Upper chamfered edge of the 3D table base */
  bevelLipY: 595,
  /** Thick front face of the luxury physical base */
  baseFaceY: 622,
  /** Bottom shadow foot */
  baseFootY: 638,
  baseInsetX: 14,
} as const;

/**
 * Recessed tactical mat (turf surface) inset inside the machined chassis.
 */
export const TURF_SLAB = {
  topY: 18,
  bottomY: 572,
  topLeftX: 168,
  topRightX: 1032,
  bottomLeftX: 24,
  bottomRightX: 1176,
  baseLipY: 595,
  baseBottomY: 622,
  baseInsetX: 14,
} as const;

/**
 * Inner crisp white touchline boundaries inside the recessed tactical surface.
 */
export const FIELD_BOUNDS = {
  topY: 33,
  bottomY: 556,
  topLeftX: 196,
  topRightX: 1004,
  bottomLeftX: 56,
  bottomRightX: 1144,
  /** Projective depth foreshortening factor (higher = stronger depth compression near top) */
  foreshorten: 0.22,
} as const;

/**
 * Projects normalized logical field coordinates (u, v) into SVG (x, y)
 * using true projective foreshortening along depth v.
 */
export function projectFieldPoint(u: number, v: number): SvgPoint {
  const p = FIELD_BOUNDS.foreshorten;
  const t = (v * (1 - p)) / (1 - p * v);

  const y = FIELD_BOUNDS.topY + (FIELD_BOUNDS.bottomY - FIELD_BOUNDS.topY) * t;
  const leftX =
    FIELD_BOUNDS.topLeftX + (FIELD_BOUNDS.bottomLeftX - FIELD_BOUNDS.topLeftX) * t;
  const rightX =
    FIELD_BOUNDS.topRightX + (FIELD_BOUNDS.bottomRightX - FIELD_BOUNDS.topRightX) * t;
  const x = leftX + (rightX - leftX) * u;

  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
  };
}

/**
 * Inverse of projectFieldPoint: maps an SVG point back to logical field
 * coordinates (u, v), clamped to [0, 1]. Used to convert the pointer
 * position over the 3D board into pitch percentages so a player dropped
 * at any visible grass spot lands exactly under the cursor.
 */
export function unprojectFieldPoint(svgX: number, svgY: number): { u: number; v: number } {
  const p = FIELD_BOUNDS.foreshorten;
  const spanY = FIELD_BOUNDS.bottomY - FIELD_BOUNDS.topY;
  const tRaw = spanY > 0 ? (svgY - FIELD_BOUNDS.topY) / spanY : 0;
  const t = Math.min(1, Math.max(0, tRaw));
  // Invert t = v(1-p)/(1-p·v)  ->  v = t / (1-p+p·t)
  const v = t / (1 - p + p * t);
  const leftX =
    FIELD_BOUNDS.topLeftX + (FIELD_BOUNDS.bottomLeftX - FIELD_BOUNDS.topLeftX) * t;
  const rightX =
    FIELD_BOUNDS.topRightX + (FIELD_BOUNDS.bottomRightX - FIELD_BOUNDS.topRightX) * t;
  const spanX = rightX - leftX;
  const uRaw = spanX > 0 ? (svgX - leftX) / spanX : 0.5;
  const u = Math.min(1, Math.max(0, uRaw));
  return { u, v };
}

/**
 * Converts logical pitch percentages (0..100, x = largura, y = profundidade
 * ataque→GK) into container percentages (0..100) through the same projective
 * projection used by the SVG markings, so cards sit exactly on the turf.
 */
export function pitchPctToDisplayPct(xPct: number, yPct: number): { x: number; y: number } {
  const pt = projectFieldPoint(xPct / 100, yPct / 100);
  return {
    x: Number(((pt.x / PITCH_VIEWBOX.width) * 100).toFixed(2)),
    y: Number(((pt.y / PITCH_VIEWBOX.height) * 100).toFixed(2)),
  };
}

/**
 * Formats an array of logical (u, v) vertices into an SVG polygon points attribute.
 */
export function projectPolygon(coords: readonly [number, number][]): string {
  return coords
    .map(([u, v]) => {
      const pt = projectFieldPoint(u, v);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');
}

/**
 * Samples a logical ellipse/arc on the flat pitch plane and projects every point
 * into true perspective SVG path commands.
 */
export function projectArcPath(
  centerU: number,
  centerV: number,
  radiusU: number,
  radiusV: number,
  startRad: number,
  endRad: number,
  segments = 32,
): string {
  const cmds: string[] = [];
  for (let i = 0; i <= segments; i++) {
    const angle = startRad + ((endRad - startRad) * i) / segments;
    const u = centerU + Math.cos(angle) * radiusU;
    const v = centerV + Math.sin(angle) * radiusV;
    const pt = projectFieldPoint(u, v);
    cmds.push(`${i === 0 ? 'M' : 'L'}${pt.x} ${pt.y}`);
  }
  return cmds.join(' ');
}

/**
 * Projects an alternating perspective mowing stripe across the recessed tactical surface.
 */
export function getTurfStripePolygon(
  stripeIndex: number,
  totalStripes: number,
): string {
  const u0 = stripeIndex / totalStripes;
  const u1 = (stripeIndex + 1) / totalStripes;

  const topX0 = TURF_SLAB.topLeftX + (TURF_SLAB.topRightX - TURF_SLAB.topLeftX) * u0;
  const topX1 = TURF_SLAB.topLeftX + (TURF_SLAB.topRightX - TURF_SLAB.topLeftX) * u1;
  const botX0 =
    TURF_SLAB.bottomLeftX + (TURF_SLAB.bottomRightX - TURF_SLAB.bottomLeftX) * u0;
  const botX1 =
    TURF_SLAB.bottomLeftX + (TURF_SLAB.bottomRightX - TURF_SLAB.bottomLeftX) * u1;

  return `${topX0.toFixed(1)},${TURF_SLAB.topY} ${topX1.toFixed(1)},${TURF_SLAB.topY} ${botX1.toFixed(1)},${TURF_SLAB.bottomY} ${botX0.toFixed(1)},${TURF_SLAB.bottomY}`;
}

/**
 * Precomputed static SVG geometry for the luxury tactical board chassis & field markings.
 */
export function buildPitchMarkings() {
  const touchline = projectPolygon([
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]);

  const halfwayLeft = projectFieldPoint(0, 0.5);
  const halfwayRight = projectFieldPoint(1, 0.5);
  const centerSpot = projectFieldPoint(0.5, 0.5);

  // Sleek smaller center circle matching precision tactical board proportions
  const centerCircle =
    projectArcPath(0.5, 0.5, 0.086, 0.092, 0, Math.PI * 2, 48) + ' Z';

  // Proportionally larger penalty areas
  const topPenaltyBox = projectPolygon([
    [0.19, 0],
    [0.81, 0],
    [0.81, 0.2],
    [0.19, 0.2],
  ]);
  const bottomPenaltyBox = projectPolygon([
    [0.19, 0.785],
    [0.81, 0.785],
    [0.81, 1],
    [0.19, 1],
  ]);

  // FIFA-proportioned 6-yard goal areas
  const topGoalArea = projectPolygon([
    [0.345, 0],
    [0.655, 0],
    [0.655, 0.078],
    [0.345, 0.078],
  ]);
  const bottomGoalArea = projectPolygon([
    [0.345, 0.918],
    [0.655, 0.918],
    [0.655, 1],
    [0.345, 1],
  ]);

  // Subtle architectural goal mouth indicators
  const topGoalMouth = projectPolygon([
    [0.44, -0.022],
    [0.56, -0.022],
    [0.56, 0],
    [0.44, 0],
  ]);
  const bottomGoalMouth = projectPolygon([
    [0.44, 1],
    [0.56, 1],
    [0.56, 1.02],
    [0.44, 1.02],
  ]);

  // Penalty spots
  const topPenaltySpot = projectFieldPoint(0.5, 0.135);
  const bottomPenaltySpot = projectFieldPoint(0.5, 0.858);

  // Perspective-projected penalty arcs (D)
  const topPenaltyArc = projectArcPath(
    0.5,
    0.135,
    0.09,
    0.092,
    Math.PI * 0.25,
    Math.PI * 0.75,
    24,
  );
  const bottomPenaltyArc = projectArcPath(
    0.5,
    0.858,
    0.09,
    0.092,
    Math.PI * 1.25,
    Math.PI * 1.75,
    24,
  );

  // Clean corner quadrant arcs
  const cornerArcs = [
    projectArcPath(0, 0, 0.02, 0.024, 0, Math.PI * 0.5, 10),
    projectArcPath(1, 0, 0.02, 0.024, Math.PI * 0.5, Math.PI, 10),
    projectArcPath(1, 1, 0.02, 0.024, Math.PI, Math.PI * 1.5, 10),
    projectArcPath(0, 1, 0.02, 0.024, Math.PI * 1.5, Math.PI * 2, 10),
  ];

  // Precision coaching board micro-ticks along left/right touchlines (quarter & third intervals)
  const boardTicks = [0.25, 0.5, 0.75].flatMap((v) => {
    const lOut = projectFieldPoint(-0.015, v);
    const lIn = projectFieldPoint(-0.004, v);
    const rIn = projectFieldPoint(1.004, v);
    const rOut = projectFieldPoint(1.015, v);
    return [
      [lOut, lIn],
      [rIn, rOut],
    ] as const;
  });

  // Optional 9-zone tactical overlay lines & labels
  const zoneLines = [
    [projectFieldPoint(1 / 3, 0), projectFieldPoint(1 / 3, 1)],
    [projectFieldPoint(2 / 3, 0), projectFieldPoint(2 / 3, 1)],
    [projectFieldPoint(0, 1 / 3), projectFieldPoint(1, 1 / 3)],
    [projectFieldPoint(0, 2 / 3), projectFieldPoint(1, 2 / 3)],
  ] as const;

  const zoneLabels = [
    { text: 'AE1', pt: projectFieldPoint(0.16, 0.16) },
    { text: 'AC1', pt: projectFieldPoint(0.5, 0.16) },
    { text: 'AD1', pt: projectFieldPoint(0.84, 0.16) },
    { text: 'ME1', pt: projectFieldPoint(0.16, 0.5) },
    { text: 'MC1', pt: projectFieldPoint(0.5, 0.5) },
    { text: 'MD1', pt: projectFieldPoint(0.84, 0.5) },
    { text: 'DE1', pt: projectFieldPoint(0.16, 0.83) },
    { text: 'DC2', pt: projectFieldPoint(0.5, 0.83) },
    { text: 'DD1', pt: projectFieldPoint(0.84, 0.83) },
  ];

  // Outer beveled chassis & 3D physical base polygons
  const chassisOuter = `${BOARD_CHASSIS.outerTopLeftX},${BOARD_CHASSIS.outerTopY} ${BOARD_CHASSIS.outerTopRightX},${BOARD_CHASSIS.outerTopY} ${BOARD_CHASSIS.outerBottomRightX},${BOARD_CHASSIS.outerBottomY} ${BOARD_CHASSIS.outerBottomLeftX},${BOARD_CHASSIS.outerBottomY}`;
  const turfRecess = `${TURF_SLAB.topLeftX},${TURF_SLAB.topY} ${TURF_SLAB.topRightX},${TURF_SLAB.topY} ${TURF_SLAB.bottomRightX},${TURF_SLAB.bottomY} ${TURF_SLAB.bottomLeftX},${TURF_SLAB.bottomY}`;
  const baseChamfer = `${BOARD_CHASSIS.outerBottomLeftX},${BOARD_CHASSIS.outerBottomY} ${BOARD_CHASSIS.outerBottomRightX},${BOARD_CHASSIS.outerBottomY} ${BOARD_CHASSIS.outerBottomRightX - 3},${BOARD_CHASSIS.bevelLipY} ${BOARD_CHASSIS.outerBottomLeftX + 3},${BOARD_CHASSIS.bevelLipY}`;
  const baseFrontFace = `${BOARD_CHASSIS.outerBottomLeftX + 3},${BOARD_CHASSIS.bevelLipY} ${BOARD_CHASSIS.outerBottomRightX - 3},${BOARD_CHASSIS.bevelLipY} ${BOARD_CHASSIS.outerBottomRightX - BOARD_CHASSIS.baseInsetX},${BOARD_CHASSIS.baseFaceY} ${BOARD_CHASSIS.outerBottomLeftX + BOARD_CHASSIS.baseInsetX},${BOARD_CHASSIS.baseFaceY}`;
  const baseContactShadow = `${BOARD_CHASSIS.outerBottomLeftX + 18},${BOARD_CHASSIS.baseFaceY - 2} ${BOARD_CHASSIS.outerBottomRightX - 18},${BOARD_CHASSIS.baseFaceY - 2} ${BOARD_CHASSIS.outerBottomRightX - 2},${BOARD_CHASSIS.baseFootY} ${BOARD_CHASSIS.outerBottomLeftX + 2},${BOARD_CHASSIS.baseFootY}`;

  return {
    chassisOuter,
    turfRecess,
    baseChamfer,
    baseFrontFace,
    baseContactShadow,
    touchline,
    halfwayLeft,
    halfwayRight,
    centerSpot,
    centerCircle,
    topPenaltyBox,
    bottomPenaltyBox,
    topGoalArea,
    bottomGoalArea,
    topGoalMouth,
    bottomGoalMouth,
    topPenaltySpot,
    bottomPenaltySpot,
    topPenaltyArc,
    bottomPenaltyArc,
    cornerArcs,
    boardTicks,
    zoneLines,
    zoneLabels,
  };
}
