/**
 * Pure data & geometry specification for the 5-stage low-poly 3D stadium evolution maquettes.
 * Zero DOM / Three.js imports so Node unit tests and frontends can consume stage rules directly.
 */

export type MaquetteStageId =
  | 'level-1-2'
  | 'level-3'
  | 'level-4'
  | 'level-5'
  | 'naming-rights';

export type FloodlightState = 'none' | 'installing' | 'lit';

export interface MaquetteStageSpec {
  id: MaquetteStageId;
  label: string;
  shortLabel: string;
  subtitle: string;
  /** Number of 30° angular sectors (out of 12) with complete stands & outer facade. */
  sectorsComplete: number;
  /** Angular sector indices [0..11] that are completely built. */
  completeSectors: readonly number[];
  /** Angular sector indices [0..11] with low partial stand risers started. */
  partialSectors: readonly number[];
  /** Angular sector indices [0..11] covered by roof canopy + steel trusses. */
  roofSectors: readonly number[];
  /** Angular sector indices [0..11] wrapped in tubular scaffolding. */
  scaffoldSectors: readonly number[];
  /** Number of active yellow/black tower cranes. */
  craneCount: number;
  /** Number of yellow/black excavators. */
  excavatorCount: number;
  /** Number of yellow/black dump trucks. */
  truckCount: number;
  /** Number of yellow/black concrete mixer trucks. */
  mixerCount: number;
  /** Number of low-poly workers at ground / apron level. */
  workerCount: number;
  /** Number of low-poly workers actively working up on the structure / scaffolding / roof edge. */
  workersOnStructure: number;
  /** Number of orange/white safety barriers marking construction zones. */
  barrierCount: number;
  /** Number of subtle low-poly dust activity puffs near digging/mixers. */
  dustCount: number;
  /** Number of low-poly cars driving along the surrounding perimeter avenue. */
  carCount: number;
  /** Number of small urban kiosks along the outer sidewalks. */
  kioskCount: number;
  /** Number of stylized low-poly trees framing the stadium boulevard. */
  treeCount: number;
  /** Number of subtle dark distant city skyline blocks behind the stadium. */
  cityBlockCount: number;
  /** Whether stacked construction materials (beams, concrete blocks, pallets) are present. */
  hasMaterials: boolean;
  /** Floodlight tower construction state. */
  floodlightState: FloodlightState;
  /** Whether the large modern LED facade signage panel is installed (no text/logos). */
  hasNamingRights: boolean;
  /** Subtle upward facade wash lighting along the main stand. */
  hasFacadeWash: boolean;
}

/**
 * Shared classic oval ring geometry constants used across all 5 evolution stages.
 * Keeping every value constant guarantees zero silhouette shift when swapping stages.
 */
export const MAQUETTE_RING = {
  sectorCount: 12,
  /** Inner empty bowl floor ellipse radii (no pitch, no lines, no players). */
  voidRx: 33.5,
  voidRz: 22.8,
  /** Stand base inner radii. */
  innerRx: 35.0,
  innerRz: 24.0,
  /** Outer shell facade radii. */
  outerRx: 57.5,
  outerRz: 43.5,
  /** Inner/outer bounds of the surrounding low-poly asphalt ring street. */
  roadInnerRx: 67.0,
  roadInnerRz: 52.5,
  roadOuterRx: 77.0,
  roadOuterRz: 62.0,
  /** Stepped studio maquette plinth radii enclosing boulevard, kiosks, and trees. */
  plinthRx: 88.0,
  plinthRz: 71.5,
  plinthHeight: 3.8,
  /** Main structural elevations. */
  bowlTopY: 16.8,
  facadeTopY: 18.2,
  roofY: 22.8,
  roofInnerRx: 38.2,
  roofInnerRz: 27.0,
  roofOuterRx: 59.5,
  roofOuterRz: 45.2,
} as const;

export const MAQUETTE_STAGES: readonly MaquetteStageSpec[] = [
  {
    id: 'level-1-2',
    label: 'Nível 1-2',
    shortLabel: 'N1-2',
    subtitle: 'Fundações, andaimes pesados, máquinas, betoneiras e poeira de obra',
    sectorsComplete: 0,
    completeSectors: [],
    partialSectors: [5, 6, 7],
    roofSectors: [],
    scaffoldSectors: [4, 5, 6, 7, 8, 9, 10, 11, 0],
    craneCount: 2,
    excavatorCount: 2,
    truckCount: 2,
    mixerCount: 2,
    workerCount: 14,
    workersOnStructure: 8,
    barrierCount: 18,
    dustCount: 12,
    carCount: 8,
    kioskCount: 4,
    treeCount: 18,
    cityBlockCount: 14,
    hasMaterials: true,
    floodlightState: 'none',
    hasNamingRights: false,
    hasFacadeWash: false,
  },
  {
    id: 'level-3',
    label: 'Nível 3',
    shortLabel: 'N3',
    subtitle: 'Metade construída, cobertura parcial, operários na estrutura e tráfego ativo',
    sectorsComplete: 6,
    completeSectors: [4, 5, 6, 7, 8, 9],
    partialSectors: [3, 10],
    roofSectors: [5, 6, 7, 8],
    scaffoldSectors: [0, 1, 2, 3, 10, 11],
    craneCount: 2,
    excavatorCount: 1,
    truckCount: 2,
    mixerCount: 1,
    workerCount: 9,
    workersOnStructure: 7,
    barrierCount: 12,
    dustCount: 7,
    carCount: 10,
    kioskCount: 5,
    treeCount: 20,
    cityBlockCount: 14,
    hasMaterials: true,
    floodlightState: 'none',
    hasNamingRights: false,
    hasFacadeWash: false,
  },
  {
    id: 'level-4',
    label: 'Nível 4',
    shortLabel: 'N4',
    subtitle: 'Quase concluído, refletores em instalação e últimos ajustes',
    sectorsComplete: 11,
    completeSectors: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    partialSectors: [0],
    roofSectors: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    scaffoldSectors: [0],
    craneCount: 1,
    excavatorCount: 0,
    truckCount: 1,
    mixerCount: 1,
    workerCount: 4,
    workersOnStructure: 3,
    barrierCount: 6,
    dustCount: 2,
    carCount: 10,
    kioskCount: 6,
    treeCount: 24,
    cityBlockCount: 14,
    hasMaterials: true,
    floodlightState: 'installing',
    hasNamingRights: false,
    hasFacadeWash: false,
  },
  {
    id: 'level-5',
    label: 'Nível 5',
    shortLabel: 'N5',
    subtitle: 'Estádio concluído, fachada limpa e vida urbana tranquila ao redor',
    sectorsComplete: 12,
    completeSectors: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    partialSectors: [],
    roofSectors: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    scaffoldSectors: [],
    craneCount: 0,
    excavatorCount: 0,
    truckCount: 0,
    mixerCount: 0,
    workerCount: 0,
    workersOnStructure: 0,
    barrierCount: 0,
    dustCount: 0,
    carCount: 12,
    kioskCount: 6,
    treeCount: 28,
    cityBlockCount: 14,
    hasMaterials: false,
    floodlightState: 'lit',
    hasNamingRights: false,
    hasFacadeWash: false,
  },
  {
    id: 'naming-rights',
    label: 'Naming Rights',
    shortLabel: 'NR',
    subtitle: 'Fachada principal com painel LED moderno e iluminação arquitetônica',
    sectorsComplete: 12,
    completeSectors: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    partialSectors: [],
    roofSectors: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    scaffoldSectors: [],
    craneCount: 0,
    excavatorCount: 0,
    truckCount: 0,
    mixerCount: 0,
    workerCount: 0,
    workersOnStructure: 0,
    barrierCount: 0,
    dustCount: 0,
    carCount: 12,
    kioskCount: 6,
    treeCount: 28,
    cityBlockCount: 14,
    hasMaterials: false,
    floodlightState: 'lit',
    hasNamingRights: true,
    hasFacadeWash: true,
  },
] as const;

export const DEFAULT_MAQUETTE_STAGE: MaquetteStageId = 'level-1-2';

export function getMaquetteStage(id: MaquetteStageId): MaquetteStageSpec {
  return MAQUETTE_STAGES.find((stage) => stage.id === id) ?? MAQUETTE_STAGES[0];
}

/**
 * Returns the start and end angles (radians, CCW from +X) for a given sector index [0..11].
 */
export function getSectorAngleRange(sectorIndex: number): {
  start: number;
  end: number;
  mid: number;
} {
  const step = (Math.PI * 2) / MAQUETTE_RING.sectorCount;
  const start = sectorIndex * step;
  const end = start + step;
  return { start, end, mid: start + step * 0.5 };
}

/**
 * Projects an angular coordinate onto the stadium ellipse at a given radius pair.
 */
export function ellipsePoint(angle: number, rx: number, rz: number): { x: number; z: number } {
  return {
    x: Math.cos(angle) * rx,
    z: Math.sin(angle) * rz,
  };
}

/**
 * Computes tangent yaw (Y rotation) along the ellipse for oriented cars and barriers.
 */
export function ellipseTangentYaw(angle: number, rx: number, rz: number, direction: 1 | -1 = 1): number {
  const dx = -Math.sin(angle) * rx * direction;
  const dz = Math.cos(angle) * rz * direction;
  return -Math.atan2(dz, dx);
}

/**
 * Returns true if a point sits safely outside the inner stadium void (no pitch/interior intrusion)
 * and inside the studio maquette plinth boundary.
 */
export function isOnMaquetteApron(x: number, z: number, margin = 2.0): boolean {
  const innerNorm =
    (x / (MAQUETTE_RING.outerRx + margin)) ** 2 +
    (z / (MAQUETTE_RING.outerRz + margin)) ** 2;
  const outerNorm =
    (x / (MAQUETTE_RING.plinthRx - margin)) ** 2 +
    (z / (MAQUETTE_RING.plinthRz - margin)) ** 2;
  return innerNorm >= 1.0 && outerNorm <= 1.0;
}
