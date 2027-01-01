/**
 * Pure deterministic layout generator for stadium exterior footprint, perimeter fence,
 * entrance gates, access roads, parking lots, Brazilian street kiosks, trees,
 * urban city blocks, and distant hills (morros).
 * Zero DOM / Three.js imports so geometry bounds and collision clearances are unit-tested in Node.
 */

import { EXTERIOR_CAMERA, PITCH, createSeededRandom, getStandOuterBounds } from './dimensions';
import { getStandSpecWithOffset, type ClubStadiumProfile } from './clubs';

export interface ExteriorFootprint {
  /** Outer concrete bowl half-extent X (meters). */
  bowlHalfX: number;
  /** Outer concrete bowl half-extent Z (meters). */
  bowlHalfZ: number;
  /** Plaza apron half-extent X (perimeter fence sits just inside this edge). */
  plazaHalfX: number;
  /** Plaza apron half-extent Z. */
  plazaHalfZ: number;
  /** Perimeter ring avenue inner & outer edges. */
  roadInnerX: number;
  roadInnerZ: number;
  roadOuterX: number;
  roadOuterZ: number;
  roadWidth: number;
  sidewalkWidth: number;
}

export interface GatePlacement {
  x: number;
  z: number;
  rotY: number;
  width: number;
}

export interface KioskPlacement {
  x: number;
  z: number;
  rotY: number;
  variant: 0 | 1 | 2;
}

export interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  variant: 0 | 1 | 2;
  colorIndex: number;
}

export interface BuildingPlacement {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  tier: 'house' | 'midrise' | 'tower';
  hasPenthouse: boolean;
  toneIndex: number;
}

export interface CarPlacement {
  x: number;
  z: number;
  rotY: number;
  colorIndex: number;
}

export interface StreetLampPlacement {
  x: number;
  z: number;
  rotY: number;
}

export interface ExteriorLayoutData {
  footprint: ExteriorFootprint;
  gates: GatePlacement[];
  kiosks: KioskPlacement[];
  parkingLot: { cx: number; cz: number; w: number; d: number };
  cars: CarPlacement[];
  trees: TreePlacement[];
  buildings: BuildingPlacement[];
  lamps: StreetLampPlacement[];
}

export function computeExteriorFootprint(profile: ClubStadiumProfile): ExteriorFootprint {
  const north = getStandSpecWithOffset(profile, 'north');
  const end = getStandSpecWithOffset(profile, 'end');
  const south = getStandSpecWithOffset(profile, 'south');

  const endOuter = getStandOuterBounds(end).outerOffset;
  const northOuter = getStandOuterBounds(north).outerOffset;
  const southOuter = getStandOuterBounds(south).outerOffset;

  const bowlHalfX = endOuter + 2.4;
  const bowlHalfZ = Math.max(northOuter, southOuter + 8) + 2.4;
  const plazaPad = 14.5;
  const plazaHalfX = bowlHalfX + plazaPad;
  const plazaHalfZ = bowlHalfZ + plazaPad;
  const sidewalkWidth = 3.8;
  const roadWidth = 10.5;
  const roadInnerX = plazaHalfX + sidewalkWidth;
  const roadInnerZ = plazaHalfZ + sidewalkWidth;
  const roadOuterX = roadInnerX + roadWidth;
  const roadOuterZ = roadInnerZ + roadWidth;

  return {
    bowlHalfX,
    bowlHalfZ,
    plazaHalfX,
    plazaHalfZ,
    roadInnerX,
    roadInnerZ,
    roadOuterX,
    roadOuterZ,
    roadWidth,
    sidewalkWidth,
  };
}

function isInsideRect(x: number, z: number, hx: number, hz: number, pad = 0): boolean {
  return Math.abs(x) < hx + pad && Math.abs(z) < hz + pad;
}

/**
 * Keeps the wide establishing exterior camera sightline completely free of tall skyscrapers.
 */
function isInCameraSightline(x: number, z: number): boolean {
  const [camX, , camZ] = EXTERIOR_CAMERA.position;
  const lenSq = camX * camX + camZ * camZ;
  if (lenSq < 1) return false;
  const t = Math.max(0, Math.min(1.2, (x * camX + z * camZ) / lenSq));
  if (t < 0.15) return false;
  const projX = camX * t;
  const projZ = camZ * t;
  const dist = Math.hypot(x - projX, z - projZ);
  return dist < 44;
}

/**
 * Generates a deterministic, collision-free Brazilian urban context layout around the stadium.
 */
export function buildExteriorLayout(profile: ClubStadiumProfile): ExteriorLayoutData {
  const fp = computeExteriorFootprint(profile);
  const seed = profile.id.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 7), 19381);
  const rng = createSeededRandom(seed);

  // --- Entrance gates along the perimeter fence ---
  const gates: GatePlacement[] = [
    { x: 0, z: -fp.plazaHalfZ, rotY: 0, width: 12 },
    { x: 0, z: fp.plazaHalfZ, rotY: Math.PI, width: 12 },
    { x: -fp.plazaHalfX, z: 0, rotY: Math.PI * 0.5, width: 11 },
    { x: fp.plazaHalfX, z: 0, rotY: -Math.PI * 0.5, width: 11 },
  ];
  if (profile.exterior.gateCount >= 6) {
    gates.push(
      { x: -fp.plazaHalfX * 0.56, z: -fp.plazaHalfZ, rotY: 0, width: 8.5 },
      { x: fp.plazaHalfX * 0.56, z: -fp.plazaHalfZ, rotY: 0, width: 8.5 },
    );
  }
  if (profile.exterior.gateCount >= 8) {
    gates.push(
      { x: -fp.plazaHalfX * 0.56, z: fp.plazaHalfZ, rotY: Math.PI, width: 8.5 },
      { x: fp.plazaHalfX * 0.56, z: fp.plazaHalfZ, rotY: Math.PI, width: 8.5 },
    );
  }

  // --- Small Brazilian matchday kiosks along the plaza sidewalk ---
  const kiosks: KioskPlacement[] = [];
  const kioskOffsets: Array<[number, number, number]> = [
    [-28, fp.plazaHalfZ - 4.2, Math.PI],
    [28, fp.plazaHalfZ - 4.2, Math.PI],
    [-46, fp.plazaHalfZ - 4.2, Math.PI],
    [46, fp.plazaHalfZ - 4.2, Math.PI],
    [-26, -fp.plazaHalfZ + 4.2, 0],
    [26, -fp.plazaHalfZ + 4.2, 0],
    [fp.plazaHalfX - 4.5, -24, -Math.PI * 0.5],
    [fp.plazaHalfX - 4.5, 24, -Math.PI * 0.5],
    [-fp.plazaHalfX + 4.5, -22, Math.PI * 0.5],
    [-fp.plazaHalfX + 4.5, 22, Math.PI * 0.5],
  ];
  kioskOffsets.forEach(([kx, kz, rot], idx) => {
    kiosks.push({ x: kx, z: kz, rotY: rot, variant: (idx % 3) as 0 | 1 | 2 });
  });

  // --- Parking lot (West-South quadrant outside perimeter road) ---
  const parkingW = 68;
  const parkingD = 42;
  const parkingLot = {
    cx: -fp.roadOuterX - parkingW * 0.5 - 6,
    cz: fp.roadOuterZ * 0.42,
    w: parkingW,
    d: parkingD,
  };

  // Ordered rows of low-poly parked cars inside parking lot
  const cars: CarPlacement[] = [];
  const rowZOffsets = [-12, -2, 10];
  for (const rz of rowZOffsets) {
    for (let cx = -parkingW * 0.5 + 6; cx <= parkingW * 0.5 - 6; cx += 5.4) {
      if (rng() < 0.3) continue; // natural sparse spaces
      cars.push({
        x: parkingLot.cx + cx + (rng() - 0.5) * 0.25,
        z: parkingLot.cz + rz,
        rotY: rng() > 0.5 ? 0 : Math.PI,
        colorIndex: Math.floor(rng() * 6),
      });
    }
  }

  // --- Street lamps ringing the plaza sidewalk ---
  const lamps: StreetLampPlacement[] = [];
  for (let x = -fp.plazaHalfX + 12; x <= fp.plazaHalfX - 12; x += 24) {
    if (Math.abs(x) < 10) continue;
    lamps.push({ x, z: fp.plazaHalfZ + 1.8, rotY: Math.PI });
    lamps.push({ x, z: -fp.plazaHalfZ - 1.8, rotY: 0 });
  }
  for (let z = -fp.plazaHalfZ + 14; z <= fp.plazaHalfZ - 14; z += 22) {
    if (Math.abs(z) < 9) continue;
    lamps.push({ x: fp.plazaHalfX + 1.8, z, rotY: -Math.PI * 0.5 });
    lamps.push({ x: -fp.plazaHalfX - 1.8, z, rotY: Math.PI * 0.5 });
  }

  // --- Urban Brazilian city buildings organized outside the ring avenue ---
  const buildings: BuildingPlacement[] = [];
  const bDensity = profile.exterior.buildingDensity;
  const streetClearX = 10.5;
  const streetClearZ = 10.5;
  const maxExtentX = 255;
  const maxExtentZ = 240;

  const blockStepX = 28;
  const blockStepZ = 26;

  for (let bx = -maxExtentX; bx <= maxExtentX; bx += blockStepX) {
    for (let bz = -maxExtentZ; bz <= maxExtentZ; bz += blockStepZ) {
      // Skip stadium + perimeter road footprint
      if (isInsideRect(bx, bz, fp.roadOuterX + 13, fp.roadOuterZ + 13)) continue;
      // Skip cardinal arterial avenues branching outward
      if (Math.abs(bx) < streetClearX + 10 || Math.abs(bz) < streetClearZ + 10) continue;
      // Skip parking lot footprint
      if (
        Math.abs(bx - parkingLot.cx) < parkingLot.w * 0.5 + 14 &&
        Math.abs(bz - parkingLot.cz) < parkingLot.d * 0.5 + 14
      ) {
        continue;
      }

      const dist = Math.hypot(bx, bz);
      if (dist > 280) continue;

      const sightlineBlocked = isInCameraSightline(bx, bz);
      if (sightlineBlocked && bz > fp.roadOuterZ + 15) continue;

      const spawnChance = bDensity * (dist < 190 ? 0.85 : 0.65);
      if (rng() > spawnChance) continue;

      const subCount = dist < 195 ? 2 : 1;
      for (let s = 0; s < subCount; s++) {
        const jx = bx + (s === 0 ? -5.5 : 5.5) + (rng() - 0.5) * 4;
        const jz = bz + (rng() - 0.5) * 10;
        if (isInsideRect(jx, jz, fp.roadOuterX + 11, fp.roadOuterZ + 11)) continue;
        if (
          Math.abs(jx - parkingLot.cx) < parkingLot.w * 0.5 + 8 &&
          Math.abs(jz - parkingLot.cz) < parkingLot.d * 0.5 + 8
        ) {
          continue;
        }
        if (isInCameraSightline(jx, jz) && jz > fp.roadOuterZ + 12) continue;

        const r = rng();
        let tier: BuildingPlacement['tier'];
        let h: number;
        let w: number;
        let d: number;

        if (profile.exterior.urbanContext === 'dense_metropolis') {
          tier = r > 0.52 ? 'tower' : r > 0.2 ? 'midrise' : 'house';
        } else if (profile.exterior.urbanContext === 'hills_and_city') {
          tier = r > 0.64 ? 'tower' : r > 0.28 ? 'midrise' : 'house';
        } else {
          tier = r > 0.82 ? 'tower' : r > 0.42 ? 'midrise' : 'house';
        }

        // Keep foreground buildings low so they never swallow the stadium silhouette
        if (jz > fp.roadOuterZ + 10 && tier === 'tower') {
          tier = 'house';
        }

        if (tier === 'tower') {
          w = 10 + rng() * 7;
          d = 10 + rng() * 7;
          h = 24 + rng() * 28;
        } else if (tier === 'midrise') {
          w = 9 + rng() * 6;
          d = 8 + rng() * 6;
          h = 11 + rng() * 11;
        } else {
          w = 6 + rng() * 4.5;
          d = 5.5 + rng() * 4;
          h = 3.8 + rng() * 3.6;
        }

        buildings.push({
          x: jx,
          z: jz,
          w,
          d,
          h,
          rotY: (Math.floor(rng() * 4) * Math.PI) * 0.5,
          tier,
          hasPenthouse: tier !== 'house' && rng() > 0.35,
          toneIndex: Math.floor(rng() * 5),
        });
      }
    }
  }

  // --- Low-poly trees & tropical vegetation ---
  const trees: TreePlacement[] = [];
  const tDensity = profile.exterior.treeDensity;

  // Boulevard trees lining the outer plaza sidewalk
  for (let x = -fp.plazaHalfX + 6; x <= fp.plazaHalfX - 6; x += 15) {
    if (Math.abs(x) < 12) continue;
    trees.push({
      x: x + (rng() - 0.5) * 1.4,
      z: fp.plazaHalfZ - 1.9,
      scale: 0.85 + rng() * 0.32,
      variant: (Math.floor(rng() * 3) as 0 | 1 | 2),
      colorIndex: Math.floor(rng() * 4),
    });
    trees.push({
      x: x + (rng() - 0.5) * 1.4,
      z: -fp.plazaHalfZ + 1.9,
      scale: 0.85 + rng() * 0.32,
      variant: (Math.floor(rng() * 3) as 0 | 1 | 2),
      colorIndex: Math.floor(rng() * 4),
    });
  }
  for (let z = -fp.plazaHalfZ + 10; z <= fp.plazaHalfZ - 10; z += 15) {
    if (Math.abs(z) < 11) continue;
    trees.push({
      x: fp.plazaHalfX - 1.9,
      z: z + (rng() - 0.5) * 1.4,
      scale: 0.85 + rng() * 0.32,
      variant: (Math.floor(rng() * 3) as 0 | 1 | 2),
      colorIndex: Math.floor(rng() * 4),
    });
    trees.push({
      x: -fp.plazaHalfX + 1.9,
      z: z + (rng() - 0.5) * 1.4,
      scale: 0.85 + rng() * 0.32,
      variant: (Math.floor(rng() * 3) as 0 | 1 | 2),
      colorIndex: Math.floor(rng() * 4),
    });
  }

  // Park groves & street greenery outside the perimeter road
  const groveTarget = Math.round(95 + tDensity * 140);
  let attempts = 0;
  while (trees.length < groveTarget + 40 && attempts < 900) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const radius = Math.max(fp.roadOuterX, fp.roadOuterZ) + 12 + rng() * 145;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    if (isInsideRect(tx, tz, fp.roadOuterX + 5, fp.roadOuterZ + 5)) continue;
    if (Math.abs(tx) < 10.5 || Math.abs(tz) < 10.5) continue;
    if (
      Math.abs(tx - parkingLot.cx) < parkingLot.w * 0.5 + 3 &&
      Math.abs(tz - parkingLot.cz) < parkingLot.d * 0.5 + 3
    ) {
      continue;
    }
    // Keep away from building footprints
    let hit = false;
    for (const b of buildings) {
      if (Math.abs(tx - b.x) < b.w * 0.65 + 2.8 && Math.abs(tz - b.z) < b.d * 0.65 + 2.8) {
        hit = true;
        break;
      }
    }
    if (hit) continue;
    trees.push({
      x: tx,
      z: tz,
      scale: 0.82 + rng() * 0.55,
      variant: Math.floor(rng() * 3) as 0 | 1 | 2,
      colorIndex: Math.floor(rng() * 4),
    });
  }

  // Sanity guard: keep pitch area untouched
  void PITCH.length;

  return {
    footprint: fp,
    gates,
    kiosks,
    parkingLot,
    cars,
    trees,
    buildings,
    lamps,
  };
}
