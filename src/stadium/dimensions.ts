/**
 * Pure FIFA-proportioned pitch, stadium bowl, roof, and broadcast camera constants & math.
 * Zero DOM or Three.js dependencies so geometry and framing can be unit-tested in Node.
 */

export const PITCH = {
  /** Touchline length (X axis, meters). */
  length: 105,
  /** Goal line width (Z axis, meters). */
  width: 68,
  /** Half-length (X extent ±52.5m). */
  halfLength: 52.5,
  /** Half-width (Z extent ±34m). */
  halfWidth: 34,
  /** Turf apron runoff margin beyond goal lines (X). */
  runoffX: 6.2,
  /** Turf apron runoff margin beyond touchlines (Z). */
  runoffZ: 5.4,
  /** Regulation line width (slightly lifted for crisp readability from elevated camera). */
  lineWidth: 0.24,
  /** Number of mowed vertical turf stripes across the pitch length. */
  stripeCount: 18,
  /** Center circle radius. */
  centerCircleRadius: 9.15,
  /** Penalty area depth from goal line. */
  penaltyAreaDepth: 16.5,
  /** Penalty area width along goal line. */
  penaltyAreaWidth: 40.32,
  /** Goal area (6-yard box) depth from goal line. */
  goalAreaDepth: 5.5,
  /** Goal area width along goal line. */
  goalAreaWidth: 18.32,
  /** Penalty spot distance from goal line. */
  penaltySpotDistance: 11,
  /** Corner arc radius. */
  cornerArcRadius: 1.0,
  /** Goal inner width between posts. */
  goalWidth: 7.32,
  /** Goal crossbar height. */
  goalHeight: 2.44,
  /** Goal net depth behind the goal line. */
  goalDepth: 2.4,
  /** Goal post / crossbar tube radius. */
  goalPostRadius: 0.085,
} as const;

export const SURROUND = {
  /** Outer perimeter wall X distance from pitch center (where LED boards sit). */
  boardX: PITCH.halfLength + PITCH.runoffX,
  /** Outer perimeter wall Z distance from pitch center. */
  boardZ: PITCH.halfWidth + PITCH.runoffZ,
  /** LED perimeter board height. */
  boardHeight: 1.05,
  /** LED perimeter board thickness. */
  boardThickness: 0.34,
  /** Gap behind boards before first stand concrete plinth. */
  standOffset: 1.65,
  /** Low pitch-side concrete plinth height below row 0 of seats. */
  frontWallHeight: 1.35,
  /** Height of the dark structural track/apron plane. */
  apronY: -0.025,
} as const;

export interface StandSpec {
  /** Number of terraced rows. */
  rows: number;
  /** Depth (horizontal run) per row in meters. */
  rowDepth: number;
  /** Rise (vertical step) per row in meters. */
  rowRise: number;
  /** Distance from center to the front edge of row 0. */
  innerOffset: number;
  /** Clear height of the roof underside above row 0 base (front overhang). */
  roofFrontHeight: number;
  /** Height of the roof underside at the back wall. */
  roofBackHeight: number;
  /** How far the roof overhangs forward over the seating bowl (toward pitch). */
  roofOverhang: number;
}

export const STANDS = {
  north: {
    rows: 22,
    rowDepth: 0.92,
    rowRise: 0.56,
    innerOffset: SURROUND.boardZ + SURROUND.standOffset,
    roofFrontHeight: 19.6,
    roofBackHeight: 17.2,
    // Overhangs only the upper/rear rows so the dense crowd stays fully visible from broadcast view
    roofOverhang: -7.5,
  } satisfies StandSpec,
  end: {
    rows: 24,
    rowDepth: 0.92,
    rowRise: 0.58,
    innerOffset: SURROUND.boardX + SURROUND.standOffset,
    roofFrontHeight: 21.0,
    roofBackHeight: 18.2,
    roofOverhang: -8.2,
  } satisfies StandSpec,
  south: {
    rows: 4,
    rowDepth: 0.85,
    rowRise: 0.35,
    innerOffset: SURROUND.boardZ + SURROUND.standOffset,
    roofFrontHeight: 3.0,
    roofBackHeight: 2.6,
    roofOverhang: 0,
  } satisfies StandSpec,
} as const;

/**
 * Computes the world-space height and outward offset of a given seating row.
 */
export function getSeatRowMetrics(spec: StandSpec, rowIndex: number): {
  offset: number;
  y: number;
} {
  const safeRow = Math.max(0, Math.min(spec.rows - 1, rowIndex));
  return {
    offset: spec.innerOffset + safeRow * spec.rowDepth + spec.rowDepth * 0.5,
    y: SURROUND.frontWallHeight + safeRow * spec.rowRise,
  };
}

/**
 * Computes the total horizontal depth and top elevation of a stand.
 */
export function getStandOuterBounds(spec: StandSpec): {
  outerOffset: number;
  topY: number;
} {
  return {
    outerOffset: spec.innerOffset + spec.rows * spec.rowDepth,
    topY: SURROUND.frontWallHeight + spec.rows * spec.rowRise,
  };
}

export interface CameraPreset {
  fov: number;
  position: [number, number, number];
  target: [number, number, number];
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  maxAzimuthAngle: number;
}

/**
 * Elevated symmetric Football Manager match camera.
 * Near touchline sits close to the bottom frame edge and spans ~96% horizontally;
 * far touchline narrows gently (~66%) so left/right/far crowd-filled stands frame the pitch.
 */
export const DEFAULT_CAMERA: CameraPreset = {
  fov: 38,
  position: [0, 64, 118],
  target: [0, 1.0, -5.0],
  minDistance: 72,
  maxDistance: 162,
  minPolarAngle: 0.45,
  maxPolarAngle: 1.16,
  maxAzimuthAngle: 0.48,
};

/**
 * Inside-stadium TV Broadcast Gantry camera perched cleanly BELOW any roof
 * overhang/dome (y = 17.5m, z = 48m inside the bowl) so covered arenas
 * (e.g. Arena da Baixada, Allianz Parque, Neo Química Arena) never block the view.
 */
export const BROADCAST_CAMERA: CameraPreset = {
  fov: 46,
  position: [0, 17.5, 48.0],
  target: [0, 1.2, -4.0],
  minDistance: 28,
  maxDistance: 74,
  minPolarAngle: 0.72,
  maxPolarAngle: 1.42,
  maxAzimuthAngle: 0.68,
};

export type StadiumViewMode = 'maquette' | 'exterior' | 'interior' | 'broadcast' | 'shell';

/**
 * Wide elevated establishing shot showing the full stadium exterior shell,
 * entrance gates, access roads, parking, kiosks, trees, city skyline, and distant hills.
 */
export const EXTERIOR_CAMERA: CameraPreset = {
  fov: 40,
  position: [152, 86, 166],
  target: [0, 10, -4],
  minDistance: 95,
  maxDistance: 330,
  minPolarAngle: 0.28,
  maxPolarAngle: 1.32,
  maxAzimuthAngle: Math.PI,
};

/**
 * Locked 3/4 studio maquette camera shared across all 5 stadium evolution stages
 * so every level swaps cleanly with identical silhouette framing and perspective.
 */
export const MAQUETTE_CAMERA: CameraPreset = {
  fov: 37,
  position: [128, 76, 158],
  target: [0, 8.0, -2],
  minDistance: 85,
  maxDistance: 290,
  minPolarAngle: 0.22,
  maxPolarAngle: 1.35,
  maxAzimuthAngle: Math.PI,
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedPoint {
  ndcX: number;
  ndcY: number;
  depth: number;
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Projects a world-space point into normalized device coordinates [-1, 1]
 * using a symmetric perspective camera matching Three.js PerspectiveCamera.
 */
export function projectWorldPoint(
  point: Vec3,
  preset: CameraPreset = DEFAULT_CAMERA,
  aspect = 1440 / 900,
): ProjectedPoint {
  const cam: Vec3 = {
    x: preset.position[0],
    y: preset.position[1],
    z: preset.position[2],
  };
  const tgt: Vec3 = {
    x: preset.target[0],
    y: preset.target[1],
    z: preset.target[2],
  };
  const forward = normalize({
    x: tgt.x - cam.x,
    y: tgt.y - cam.y,
    z: tgt.z - cam.z,
  });
  const worldUp: Vec3 = { x: 0, y: 1, z: 0 };
  const right = normalize(cross(forward, worldUp));
  const up = normalize(cross(right, forward));

  const rel: Vec3 = {
    x: point.x - cam.x,
    y: point.y - cam.y,
    z: point.z - cam.z,
  };
  const depth = dot(rel, forward);
  const tanHalfFov = Math.tan(((preset.fov * Math.PI) / 180) * 0.5);
  const halfH = depth * tanHalfFov;
  const halfW = halfH * aspect;

  return {
    ndcX: dot(rel, right) / halfW,
    ndcY: dot(rel, up) / halfH,
    depth,
  };
}

/**
 * Deterministic pseudo-random generator (Mulberry32) so crowd placement & colors
 * are rich, varied, and reproducible across reloads.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Curated muted stadium spectator apparel palette (hex integers).
 * Keeps overall tone dark & cohesive with a premium sports management dark UI.
 */
export const CROWD_PALETTE: readonly number[] = [
  0x252d3a, // deep slate navy
  0x303947, // muted steel blue
  0x1f252f, // charcoal jacket
  0x3b414c, // graphite coat
  0x4b4642, // warm taupe-grey
  0x2a3137, // dark slate teal
  0x4f3538, // subdued oxblood / maroon
  0x2d4057, // deep royal denim
  0x575d66, // overcast heather grey
  0x39443e, // dark muted moss
  0x6b6761, // stone beige highlight
  0x1b2029, // obsidian coat
  0x5f463d, // muted brown leather
  0x3f546b, // dusty indigo
  0x7a7e86, // soft ash shirt
  0x2c3442, // midnight blue
];

/**
 * Subtle stylized skin / hair / cap tones for spectator heads (no individual faces visible).
 */
export const HEAD_PALETTE: readonly number[] = [
  0x3a322d,
  0x524237,
  0x262120,
  0x6e594a,
  0x443934,
  0x846c5a,
  0x2f3540, // dark beanie/cap
  0x4f3c32,
  0x604e42,
];

/**
 * Returns true if a seat column position should be kept empty for a radial concrete aisle
 * or central players' tunnel opening on the North stand.
 */
export function isAisleOrTunnel(
  lateralPos: number,
  rowIndex: number,
  aisleSpacing: number,
  aisleHalfWidth: number,
  hasCenterTunnel: boolean,
): boolean {
  if (hasCenterTunnel && rowIndex <= 4 && Math.abs(lateralPos) < 4.6) {
    return true;
  }
  const shifted = Math.abs(lateralPos);
  const mod = shifted % aisleSpacing;
  if (shifted > aisleSpacing * 0.4 && Math.min(mod, aisleSpacing - mod) < aisleHalfWidth) {
    return true;
  }
  // Vomitory entrance pockets in mid-tier
  if (rowIndex >= 7 && rowIndex <= 9 && shifted > aisleSpacing * 0.5) {
    const vomMod = Math.abs((shifted - aisleSpacing * 0.5) % (aisleSpacing * 2));
    if (Math.min(vomMod, aisleSpacing * 2 - vomMod) < 1.35) {
      return true;
    }
  }
  return false;
}
