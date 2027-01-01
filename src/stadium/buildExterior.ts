import * as THREE from 'three';
import { createSeededRandom, getStandOuterBounds } from './dimensions';
import { getStandSpecWithOffset, type ClubStadiumProfile } from './clubs';
import { buildExteriorLayout, type ExteriorFootprint } from './exteriorLayout';
import type { StadiumTextures } from './textures';

/**
 * Builds the rhythmic architectural outer facade along one exterior wall of the stadium bowl.
 * Local origin at wall center on ground plane (y = 0), facing outward along +Z.
 */
function buildFacadeWall(
  length: number,
  height: number,
  profile: ClubStadiumProfile,
  facadeMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshStandardMaterial,
  warmStripMat: THREE.MeshBasicMaterial,
  isLowSide: boolean,
): THREE.Group {
  const wall = new THREE.Group();
  const style = profile.exterior.facadeStyle;

  // Base structural concrete wall backing (kept below interior sightline on South low rim)
  const coreH = isLowSide ? Math.min(height, 6.2) : height;
  const backing = new THREE.Mesh(new THREE.BoxGeometry(length, coreH, 2.2), facadeMat);
  backing.position.set(0, coreH * 0.5, -1.1);
  backing.castShadow = true;
  backing.receiveShadow = true;
  wall.add(backing);

  // Dark upper cornice coping
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(length + 1.2, 1.05, 3.2), steelMat);
  cornice.position.set(0, coreH - 0.35, -0.3);
  cornice.castShadow = true;
  wall.add(cornice);

  // Illuminated glass concourse ribbon midway up the facade
  const bandY = isLowSide ? coreH * 0.52 : coreH * 0.44;
  const bandH = isLowSide ? 1.55 : 3.2;
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(length - 1.5, bandH, 0.45), glassMat);
  glassBand.position.set(0, bandY, 0.12);
  wall.add(glassBand);

  const glowLine = new THREE.Mesh(new THREE.BoxGeometry(length - 2.0, 0.16, 0.14), warmStripMat);
  glowLine.position.set(0, bandY + bandH * 0.46, 0.34);
  wall.add(glowLine);

  // Subtle club accent rim ribbon
  const accentBar = new THREE.Mesh(new THREE.BoxGeometry(length + 0.6, 0.38, 0.32), accentMat);
  accentBar.position.set(0, coreH - 1.15, 0.85);
  wall.add(accentBar);

  if (style === 'brutalist_fins') {
    const spacing = 6.2;
    const count = Math.floor(length / spacing);
    const finDepth = isLowSide ? 1.35 : 3.2;
    const finHeight = isLowSide ? coreH : coreH + 1.2;
    const finGeo = new THREE.BoxGeometry(isLowSide ? 0.78 : 0.95, finHeight, finDepth);
    for (let i = 0; i <= count; i++) {
      const fx = -length * 0.5 + (i / Math.max(1, count)) * length;
      const fin = new THREE.Mesh(finGeo, facadeMat);
      fin.position.set(fx, isLowSide ? coreH * 0.5 : coreH * 0.5 + 0.4, isLowSide ? 0.32 : 0.9);
      fin.rotation.x = isLowSide ? -0.02 : -0.06;
      fin.castShadow = true;
      wall.add(fin);
    }
  } else if (style === 'metal_louver') {
    const bladeCount = isLowSide ? 3 : 6;
    const bladeGeo = new THREE.BoxGeometry(length - 0.6, 0.42, 1.35);
    for (let b = 0; b < bladeCount; b++) {
      const by = (isLowSide ? 1.2 : 2.2) + b * ((coreH - 2.6) / Math.max(1, bladeCount));
      const blade = new THREE.Mesh(bladeGeo, steelMat);
      blade.position.set(0, by, 0.72);
      blade.rotation.x = 0.28;
      wall.add(blade);
    }
    const ribCount = Math.floor(length / 10);
    const ribGeo = new THREE.BoxGeometry(0.65, coreH + 0.6, 1.9);
    for (let i = 0; i <= ribCount; i++) {
      const rx = -length * 0.5 + (i / Math.max(1, ribCount)) * length;
      const rib = new THREE.Mesh(ribGeo, facadeMat);
      rib.position.set(rx, coreH * 0.5, 0.45);
      wall.add(rib);
    }
  } else if (style === 'tension_membrane') {
    const bayCount = Math.max(4, Math.floor(length / 12));
    const bayW = length / bayCount;
    const panelGeo = new THREE.BoxGeometry(bayW - 1.1, coreH * 0.88, 0.55);
    const strutGeo = new THREE.CylinderGeometry(0.24, 0.34, coreH * 1.06, 6);
    for (let i = 0; i < bayCount; i++) {
      const bx = -length * 0.5 + bayW * (i + 0.5);
      const panel = new THREE.Mesh(panelGeo, steelMat);
      panel.position.set(bx, coreH * 0.48, 0.82);
      panel.rotation.x = i % 2 === 0 ? -0.09 : 0.09;
      wall.add(panel);

      const leftStrut = new THREE.Mesh(strutGeo, accentMat);
      leftStrut.position.set(bx - bayW * 0.45, coreH * 0.5, 1.25);
      leftStrut.rotation.z = 0.14;
      wall.add(leftStrut);
    }
  } else if (style === 'glass_curtain') {
    const mullionSpacing = 5.4;
    const count = Math.floor(length / mullionSpacing);
    const fullGlass = new THREE.Mesh(
      new THREE.BoxGeometry(length - 2, coreH * 0.72, 0.5),
      glassMat,
    );
    fullGlass.position.set(0, coreH * 0.48, 0.42);
    wall.add(fullGlass);
    const mullionGeo = new THREE.BoxGeometry(0.38, coreH * 0.9, 1.1);
    for (let i = 0; i <= count; i++) {
      const mx = -length * 0.5 + (i / Math.max(1, count)) * length;
      const mullion = new THREE.Mesh(mullionGeo, steelMat);
      mullion.position.set(mx, coreH * 0.46, 0.68);
      wall.add(mullion);
    }
  } else if (style === 'historic_columns') {
    const colSpacing = 6.8;
    const count = Math.floor(length / colSpacing);
    const colGeo = new THREE.BoxGeometry(1.35, coreH, 2.2);
    for (let i = 0; i <= count; i++) {
      const cx = -length * 0.5 + (i / Math.max(1, count)) * length;
      const col = new THREE.Mesh(colGeo, steelMat);
      col.position.set(cx, coreH * 0.5, 0.6);
      wall.add(col);
    }
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(length + 0.8, 1.8, 2.8), facadeMat);
    basePlinth.position.set(0, 0.9, 0.7);
    wall.add(basePlinth);
  } else {
    // open_ramps: stepped concrete concourse balconies
    const decks = isLowSide ? 2 : 3;
    for (let d = 1; d <= decks; d++) {
      const dy = (d / (decks + 0.35)) * coreH;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(length + 0.4, 0.65, 2.8), steelMat);
      slab.position.set(0, dy, 1.0);
      wall.add(slab);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(length + 0.2, 0.95, 0.22), accentMat);
      rail.position.set(0, dy + 0.62, 2.25);
      wall.add(rail);
    }
  }

  return wall;
}

/**
 * Builds an iconic sweeping Brazilian external access ramp drum at one stadium corner.
 */
function buildAccessRampDrum(
  height: number,
  concreteMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const ramp = new THREE.Group();
  const radius = 6.2;

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(radius - 1.6, radius - 1.6, height, 12),
    concreteMat,
  );
  core.position.y = height * 0.5;
  core.castShadow = true;
  ramp.add(core);

  const turns = Math.max(2, Math.floor(height / 5.2));
  for (let t = 1; t <= turns; t++) {
    const ty = (t / (turns + 0.2)) * height;
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.55, 16),
      steelMat,
    );
    deck.position.y = ty;
    ramp.add(deck);

    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(radius - 0.12, 0.16, 6, 18),
      accentMat,
    );
    rail.rotation.x = Math.PI * 0.5;
    rail.position.y = ty + 0.65;
    ramp.add(rail);
  }

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(radius - 0.4, radius + 0.15, 0.9, 16),
    steelMat,
  );
  cap.position.y = height + 0.45;
  ramp.add(cap);

  return ramp;
}

/**
 * Composite dark low-poly stadium entrance gate with concrete pylons, steel canopy, turnstiles, and warm downlight.
 */
function buildEntranceGate(
  width: number,
  concreteMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  warmStripMat: THREE.MeshBasicMaterial,
): THREE.Group {
  const gate = new THREE.Group();

  // Side concrete pylons
  const pylonGeo = new THREE.BoxGeometry(1.5, 5.2, 1.9);
  for (const s of [-1, 1] as const) {
    const pylon = new THREE.Mesh(pylonGeo, concreteMat);
    pylon.position.set(s * (width * 0.5), 2.6, 0);
    pylon.castShadow = true;
    gate.add(pylon);
  }

  // Overhanging gate canopy beam
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 3.2, 0.95, 3.6), steelMat);
  canopy.position.set(0, 5.2, 0.1);
  canopy.castShadow = true;
  gate.add(canopy);

  // Subtle club accent fascia stripe (zero text/logos)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 2.6, 0.28, 0.24), accentMat);
  stripe.position.set(0, 5.05, 1.85);
  gate.add(stripe);

  // Warm under-canopy lighting bar
  const light = new THREE.Mesh(new THREE.BoxGeometry(width - 1.2, 0.14, 0.3), warmStripMat);
  light.position.set(0, 4.65, 0.2);
  gate.add(light);

  // Turnstile booth divider bollards
  const bollardCount = Math.max(3, Math.floor(width / 2.2));
  const boothGeo = new THREE.BoxGeometry(0.42, 1.35, 1.25);
  for (let i = 1; i < bollardCount; i++) {
    const bx = -width * 0.5 + (i / bollardCount) * width;
    const booth = new THREE.Mesh(boothGeo, steelMat);
    booth.position.set(bx, 0.675, 0);
    gate.add(booth);
  }

  return gate;
}

/**
 * Small Brazilian matchday kiosk (food/drinks stand) with pitched corrugated roof & warm light.
 */
function buildKiosk(
  bodyMat: THREE.MeshStandardMaterial,
  roofMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  warmStripMat: THREE.MeshBasicMaterial,
): THREE.Group {
  const kiosk = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 3.6), roofMat);
  plinth.position.y = 0.11;
  kiosk.add(plinth);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.25, 2.7), bodyMat);
  counter.position.y = 0.84;
  counter.castShadow = true;
  kiosk.add(counter);

  const upperCore = new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.55, 1.65), roofMat);
  upperCore.position.set(0, 1.9, -0.45);
  kiosk.add(upperCore);

  const eave = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.26, 4.0), roofMat);
  eave.position.set(0, 2.86, 0.18);
  eave.rotation.x = 0.08;
  eave.castShadow = true;
  kiosk.add(eave);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(5.12, 0.22, 0.18), accentMat);
  fascia.position.set(0, 2.78, 2.15);
  kiosk.add(fascia);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.2), warmStripMat);
  lamp.position.set(0, 2.66, 0.85);
  kiosk.add(lamp);

  return kiosk;
}

/**
 * Generates perimeter steel fencing along all 4 plaza edges with clean gaps at every gate.
 */
function buildPerimeterFence(
  fp: ExteriorFootprint,
  gates: Array<{ x: number; z: number; rotY: number; width: number }>,
  steelMat: THREE.MeshStandardMaterial,
  concreteMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.28, 2.4, 0.28);

  const addRun = (axis: 'x' | 'z', fixedVal: number, halfSpan: number) => {
    const gapZones = gates
      .filter((g) => (axis === 'x' ? Math.abs(g.z - fixedVal) < 2 : Math.abs(g.x - fixedVal) < 2))
      .map((g) => ({
        center: axis === 'x' ? g.x : g.z,
        half: g.width * 0.5 + 0.8,
      }))
      .sort((a, b) => a.center - b.center);

    const segments: Array<[number, number]> = [];
    let cursor = -halfSpan;
    for (const gap of gapZones) {
      if (gap.center - gap.half > cursor + 1.5) {
        segments.push([cursor, gap.center - gap.half]);
      }
      cursor = Math.max(cursor, gap.center + gap.half);
    }
    if (halfSpan > cursor + 1.5) {
      segments.push([cursor, halfSpan]);
    }

    for (const [start, end] of segments) {
      const len = end - start;
      const mid = (start + end) * 0.5;
      const railTop = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? len : 0.16, 0.14, axis === 'x' ? 0.16 : len),
        steelMat,
      );
      const railMid = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? len : 0.12, 0.1, axis === 'x' ? 0.12 : len),
        steelMat,
      );
      const baseCurb = new THREE.Mesh(
        new THREE.BoxGeometry(axis === 'x' ? len : 0.4, 0.55, axis === 'x' ? 0.4 : len),
        concreteMat,
      );

      if (axis === 'x') {
        railTop.position.set(mid, 2.25, fixedVal);
        railMid.position.set(mid, 1.35, fixedVal);
        baseCurb.position.set(mid, 0.275, fixedVal);
      } else {
        railTop.position.set(fixedVal, 2.25, mid);
        railMid.position.set(fixedVal, 1.35, mid);
        baseCurb.position.set(fixedVal, 0.275, mid);
      }
      group.add(railTop, railMid, baseCurb);

      const postCount = Math.max(2, Math.floor(len / 6.5));
      for (let i = 0; i <= postCount; i++) {
        const p = start + (i / postCount) * len;
        const post = new THREE.Mesh(postGeo, steelMat);
        if (axis === 'x') post.position.set(p, 1.2, fixedVal);
        else post.position.set(fixedVal, 1.2, p);
        group.add(post);
      }
    }
  };

  addRun('x', -fp.plazaHalfZ, fp.plazaHalfX);
  addRun('x', fp.plazaHalfZ, fp.plazaHalfX);
  addRun('z', -fp.plazaHalfX, fp.plazaHalfZ);
  addRun('z', fp.plazaHalfX, fp.plazaHalfZ);

  return group;
}

/**
 * Generates faceted low-poly Brazilian hills (morros) wrapping the far horizon seamlessly.
 */
function buildDistantHills(profile: ClubStadiumProfile): THREE.Mesh {
  const rng = createSeededRandom(55109 + profile.id.length * 73);
  const segR = 14;
  const segA = 64;
  const innerR = 255;
  const outerR = 490;
  const maxH = profile.exterior.hillHeight;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseLow = new THREE.Color(profile.exterior.groundTintHex).lerp(new THREE.Color(0x203129), 0.52);
  const midColor = new THREE.Color(0x263831);
  const ridgeColor = new THREE.Color(0x2d3c4d);
  const tempColor = new THREE.Color();

  // Randomize 7 distinct hill peak azimuths for authentic non-uniform silhouettes (Sugarloaf/Morros feel)
  const peaks: Array<{ ang: number; amp: number; spread: number }> = [];
  for (let p = 0; p < 7; p++) {
    peaks.push({
      ang: (p / 7) * Math.PI * 2 + (rng() - 0.5) * 0.4,
      amp: 0.55 + rng() * 0.55,
      spread: 0.25 + rng() * 0.35,
    });
  }

  for (let r = 0; r <= segR; r++) {
    const t = r / segR;
    const rad = innerR + t * (outerR - innerR);
    // Rise steeply mid-ring then taper softly into horizon fog
    const radialEnv = Math.sin(t * Math.PI) * (0.68 + 0.32 * t);

    for (let a = 0; a <= segA; a++) {
      const ang = (a / segA) * Math.PI * 2;
      let peakSum = 0.24;
      for (const pk of peaks) {
        let d = Math.abs(ang - pk.ang);
        if (d > Math.PI) d = Math.PI * 2 - d;
        peakSum += pk.amp * Math.exp(-(d * d) / (2 * pk.spread * pk.spread));
      }
      const jitter = 0.78 + Math.sin(ang * 13 + r * 1.4) * 0.14 + (rng() - 0.5) * 0.16;
      const y = r === 0 ? -0.4 : Math.max(-0.2, peakSum * radialEnv * maxH * jitter * 0.72);

      positions.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad);

      const hNorm = Math.min(1, y / Math.max(10, maxH));
      tempColor.copy(baseLow).lerp(midColor, Math.min(1, hNorm * 1.5)).lerp(ridgeColor, Math.max(0, hNorm - 0.45));
      colors.push(tempColor.r, tempColor.g, tempColor.b);
    }
  }

  for (let r = 0; r < segR; r++) {
    for (let a = 0; a < segA; a++) {
      const i0 = r * (segA + 1) + a;
      const i1 = i0 + 1;
      const i2 = i0 + (segA + 1);
      const i3 = i2 + 1;
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
    envMapIntensity: 0.22,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'exterior_hills';
  return mesh;
}

/**
 * Builds the complete dark low-poly stadium exterior shell, entrance gates, perimeter fencing,
 * access roads, sidewalks, parking lot, Brazilian matchday kiosks, low-poly trees,
 * urban city blocks, and distant hills (morros).
 */
export function buildExteriorGroup(
  textures: StadiumTextures,
  profile: ClubStadiumProfile,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'stadium_exterior_and_surroundings';

  const layout = buildExteriorLayout(profile);
  const fp = layout.footprint;
  const northSpec = getStandSpecWithOffset(profile, 'north');
  const endSpec = getStandSpecWithOffset(profile, 'end');
  const northTop = getStandOuterBounds(northSpec).topY;
  const endTop = getStandOuterBounds(endSpec).topY;

  const facadeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.exterior.facadeHex),
    map: textures.concreteMap,
    roughness: 0.86,
    metalness: 0.1,
    envMapIntensity: 0.3,
  });
  // When using color map, brighten tint slightly so concrete texture shows cleanly
  facadeMat.color.lerp(new THREE.Color(0xffffff), 0.35);

  const steelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.roof.steelHex),
    roughness: 0.38,
    metalness: 0.65,
    envMapIntensity: 0.78,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.exterior.accentHex),
    roughness: 0.45,
    metalness: 0.35,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x2a313c,
    roughness: 0.88,
    metalness: 0.05,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0x232a34,
    roughness: 0.9,
    metalness: 0.04,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x313a46,
    roughness: 0.88,
    metalness: 0.04,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    roughness: 0.92,
    metalness: 0.05,
  });
  const linePaintMat = new THREE.MeshBasicMaterial({
    color: 0x7c8694,
    transparent: true,
    opacity: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x2a3f57,
    roughness: 0.16,
    metalness: 0.2,
    emissive: new THREE.Color(profile.exterior.nightWindowHex),
    emissiveIntensity: 0.22,
  });
  const warmStripMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(profile.exterior.nightWindowHex),
  });
  const kioskBodyMat = new THREE.MeshStandardMaterial({
    color: 0x2c3440,
    roughness: 0.78,
    metalness: 0.15,
  });

  // --- 1. Stadium Outer Architectural Shell (tightly hugs real stand bounds with zero gaps) ---
  const shellGroup = new THREE.Group();
  shellGroup.name = 'exterior_stadium_shell';

  const southSpec = getStandSpecWithOffset(profile, 'south');
  const northOuter = getStandOuterBounds(northSpec).outerOffset;
  const southOuter = getStandOuterBounds(southSpec).outerOffset;
  const endOuter = getStandOuterBounds(endSpec).outerOffset;

  const wallX = endOuter + 1.6;
  const wallNorthZ = -northOuter - 1.6;
  const wallSouthZ = southOuter + 1.6;
  const centerZ = (wallNorthZ + wallSouthZ) * 0.5;
  const sideSpanZ = wallSouthZ - wallNorthZ;

  const northShellH = Math.max(northTop + 1.8, northSpec.roofBackHeight + 0.8);
  const endShellH = Math.max(endTop + 1.8, endSpec.roofBackHeight + 0.8);
  const southShellH = 4.0; // Low exterior concourse so interior broadcast view stays unobstructed

  const northWall = buildFacadeWall(
    wallX * 2,
    northShellH,
    profile,
    facadeMat,
    steelMat,
    accentMat,
    glassMat,
    warmStripMat,
    false,
  );
  northWall.position.set(0, 0, wallNorthZ);
  northWall.rotation.y = Math.PI;
  shellGroup.add(northWall);

  const southWall = buildFacadeWall(
    wallX * 2,
    southShellH,
    profile,
    facadeMat,
    steelMat,
    accentMat,
    glassMat,
    warmStripMat,
    true,
  );
  southWall.position.set(0, 0, wallSouthZ);
  shellGroup.add(southWall);

  // Side walls step down smoothly near South low rim for a sculpted stadium profile
  const mainSideLen = sideSpanZ * 0.82;
  const mainSideCenterZ = wallNorthZ + mainSideLen * 0.5;
  const westWall = buildFacadeWall(
    mainSideLen,
    endShellH,
    profile,
    facadeMat,
    steelMat,
    accentMat,
    glassMat,
    warmStripMat,
    false,
  );
  westWall.position.set(-wallX, 0, mainSideCenterZ);
  westWall.rotation.y = -Math.PI * 0.5;
  shellGroup.add(westWall);

  const southWingLen = sideSpanZ - mainSideLen;
  const westLowWing = buildFacadeWall(
    southWingLen + 1.2,
    southShellH,
    profile,
    facadeMat,
    steelMat,
    accentMat,
    glassMat,
    warmStripMat,
    true,
  );
  westLowWing.position.set(-wallX, 0, wallSouthZ - southWingLen * 0.5);
  westLowWing.rotation.y = -Math.PI * 0.5;
  shellGroup.add(westLowWing);

  const eastH = profile.roof.style === 'horseshoe_open' ? Math.max(10.5, endShellH * 0.56) : endShellH;
  const eastWall = buildFacadeWall(
    mainSideLen,
    eastH,
    profile,
    facadeMat,
    steelMat,
    accentMat,
    glassMat,
    warmStripMat,
    profile.roof.style === 'horseshoe_open',
  );
  eastWall.position.set(wallX, 0, mainSideCenterZ);
  eastWall.rotation.y = Math.PI * 0.5;
  shellGroup.add(eastWall);

  const eastLowWing = buildFacadeWall(
    southWingLen + 1.2,
    southShellH,
    profile,
    facadeMat,
    steelMat,
    accentMat,
    glassMat,
    warmStripMat,
    true,
  );
  eastLowWing.position.set(wallX, 0, wallSouthZ - southWingLen * 0.5);
  eastLowWing.rotation.y = Math.PI * 0.5;
  shellGroup.add(eastLowWing);

  // Subtle paved apron linking South stand wall out to the perimeter fence
  void centerZ;

  // Corner architectural drums & sweeping Brazilian access ramps
  const cornerCoords: Array<[number, number, boolean]> = [
    [-wallX, wallNorthZ, true],
    [wallX, wallNorthZ, true],
    [-wallX, wallSouthZ, false],
    [wallX, wallSouthZ, false],
  ];
  for (const [cx, cz, isNorth] of cornerCoords) {
    const ch = isNorth ? northShellH - 0.8 : 5.8;
    if (profile.exterior.hasAccessRamps && (isNorth || cx < 0)) {
      const ramp = buildAccessRampDrum(isNorth ? Math.max(11, ch) : 8.2, concreteMat, steelMat, accentMat);
      ramp.position.set(cx + (cx < 0 ? -0.6 : 0.6), 0, cz + (isNorth ? -0.6 : 0.6));
      shellGroup.add(ramp);
    } else {
      const cornerPier = new THREE.Mesh(
        new THREE.CylinderGeometry(5.6, 6.2, ch, 10),
        facadeMat,
      );
      cornerPier.position.set(cx, ch * 0.5, cz);
      cornerPier.castShadow = true;
      shellGroup.add(cornerPier);

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(6.05, 6.05, 0.55, 10),
        accentMat,
      );
      collar.position.set(cx, ch - 0.15, cz);
      shellGroup.add(collar);

      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(6.2, 5.95, 0.72, 10),
        steelMat,
      );
      crown.position.set(cx, ch + 0.42, cz);
      shellGroup.add(crown);
    }
  }

  group.add(shellGroup);

  // --- 2. Plaza Apron, Sidewalks, Perimeter Ring Avenue & Arterial Streets ---
  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(fp.plazaHalfX * 2, 0.24, fp.plazaHalfZ * 2),
    plazaMat,
  );
  plaza.position.y = -0.14;
  plaza.receiveShadow = true;
  group.add(plaza);

  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(fp.roadInnerX * 2, 0.28, fp.roadInnerZ * 2),
    sidewalkMat,
  );
  sidewalk.position.y = -0.19;
  sidewalk.receiveShadow = true;
  group.add(sidewalk);

  // Asphalt perimeter ring avenue (4 clean non-overlapping bands)
  const ringTop = new THREE.Mesh(
    new THREE.BoxGeometry(fp.roadOuterX * 2, 0.12, fp.roadWidth),
    asphaltMat,
  );
  ringTop.position.set(0, -0.11, -(fp.roadInnerZ + fp.roadWidth * 0.5));
  ringTop.receiveShadow = true;
  group.add(ringTop);

  const ringBot = new THREE.Mesh(
    new THREE.BoxGeometry(fp.roadOuterX * 2, 0.12, fp.roadWidth),
    asphaltMat,
  );
  ringBot.position.set(0, -0.11, fp.roadInnerZ + fp.roadWidth * 0.5);
  ringBot.receiveShadow = true;
  group.add(ringBot);

  const ringLeft = new THREE.Mesh(
    new THREE.BoxGeometry(fp.roadWidth, 0.12, fp.roadInnerZ * 2),
    asphaltMat,
  );
  ringLeft.position.set(-(fp.roadInnerX + fp.roadWidth * 0.5), -0.11, 0);
  ringLeft.receiveShadow = true;
  group.add(ringLeft);

  const ringRight = new THREE.Mesh(
    new THREE.BoxGeometry(fp.roadWidth, 0.12, fp.roadInnerZ * 2),
    asphaltMat,
  );
  ringRight.position.set(fp.roadInnerX + fp.roadWidth * 0.5, -0.11, 0);
  ringRight.receiveShadow = true;
  group.add(ringRight);

  // 4 arterial streets leading out toward the Brazilian city grid
  const armLen = 195;
  const northRoad = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.11, armLen), asphaltMat);
  northRoad.position.set(0, -0.12, -(fp.roadOuterZ + armLen * 0.5));
  const southRoad = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.11, armLen), asphaltMat);
  southRoad.position.set(0, -0.12, fp.roadOuterZ + armLen * 0.5);
  const westRoad = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.11, 10.5), asphaltMat);
  westRoad.position.set(-(fp.roadOuterX + armLen * 0.5), -0.12, 0);
  const eastRoad = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.11, 10.5), asphaltMat);
  eastRoad.position.set(fp.roadOuterX + armLen * 0.5, -0.12, 0);
  group.add(northRoad, southRoad, westRoad, eastRoad);

  // Subtle dashed center lane markings along the ring avenue
  const dashGeoX = new THREE.BoxGeometry(4.2, 0.04, 0.24);
  for (let x = -fp.roadOuterX + 8; x <= fp.roadOuterX - 8; x += 9.5) {
    for (const zSign of [-1, 1] as const) {
      const dash = new THREE.Mesh(dashGeoX, linePaintMat);
      dash.position.set(x, -0.04, zSign * (fp.roadInnerZ + fp.roadWidth * 0.5));
      group.add(dash);
    }
  }
  const dashGeoZ = new THREE.BoxGeometry(0.24, 0.04, 4.2);
  for (let z = -fp.roadInnerZ + 6; z <= fp.roadInnerZ - 6; z += 9.5) {
    for (const xSign of [-1, 1] as const) {
      const dash = new THREE.Mesh(dashGeoZ, linePaintMat);
      dash.position.set(xSign * (fp.roadInnerX + fp.roadWidth * 0.5), -0.04, z);
      group.add(dash);
    }
  }

  // --- 3. Perimeter Fence, Entrance Gates & Brazilian Matchday Kiosks ---
  group.add(buildPerimeterFence(fp, layout.gates, steelMat, concreteMat));

  for (const g of layout.gates) {
    const gate = buildEntranceGate(g.width, concreteMat, steelMat, accentMat, warmStripMat);
    gate.position.set(g.x, 0, g.z);
    gate.rotation.y = g.rotY;
    group.add(gate);
  }

  for (const k of layout.kiosks) {
    const kiosk = buildKiosk(kioskBodyMat, steelMat, accentMat, warmStripMat);
    kiosk.position.set(k.x, 0, k.z);
    kiosk.rotation.y = k.rotY;
    group.add(kiosk);
  }

  // --- 4. Parking Lot & Low-Poly Parked Cars (InstancedMesh) ---
  const pl = layout.parkingLot;
  // Subtle raised concrete kerb framing the parking lot
  const lotKerb = new THREE.Mesh(
    new THREE.BoxGeometry(pl.w + 1.4, 0.2, pl.d + 1.4),
    sidewalkMat,
  );
  lotKerb.position.set(pl.cx, -0.14, pl.cz);
  lotKerb.receiveShadow = true;
  group.add(lotKerb);

  const lotSurface = new THREE.Mesh(
    new THREE.BoxGeometry(pl.w, 0.14, pl.d),
    asphaltMat,
  );
  lotSurface.position.set(pl.cx, -0.09, pl.cz);
  lotSurface.receiveShadow = true;
  group.add(lotSurface);

  // Parking bay divider stripes
  const bayLineGeo = new THREE.BoxGeometry(0.18, 0.04, 4.8);
  for (const rz of [-12, -2, 10]) {
    for (let x = -pl.w * 0.5 + 3.3; x <= pl.w * 0.5 - 3.3; x += 5.4) {
      const stripe = new THREE.Mesh(bayLineGeo, linePaintMat);
      stripe.position.set(pl.cx + x, -0.01, pl.cz + rz);
      group.add(stripe);
    }
  }

  if (layout.cars.length > 0) {
    const carPalette = [0x3a4350, 0x555f6e, 0x757f8c, 0x3a5270, 0x6e4848, 0x3b5248];
    const carBodyGeo = new THREE.BoxGeometry(2.1, 0.82, 4.2);
    const carCabinGeo = new THREE.BoxGeometry(1.82, 0.62, 2.2);
    const carMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.45,
    });
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x161c24,
      roughness: 0.22,
      metalness: 0.55,
    });
    const bodies = new THREE.InstancedMesh(carBodyGeo, carMat, layout.cars.length);
    const cabins = new THREE.InstancedMesh(carCabinGeo, cabinMat, layout.cars.length);
    const dummy = new THREE.Object3D();
    const cColor = new THREE.Color();

    layout.cars.forEach((car, i) => {
      dummy.position.set(car.x, 0.42, car.z);
      dummy.rotation.set(0, car.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      cColor.setHex(carPalette[car.colorIndex % carPalette.length]);
      bodies.setColorAt(i, cColor);

      dummy.position.set(car.x, 1.05, car.z - 0.15 * Math.cos(car.rotY));
      dummy.updateMatrix();
      cabins.setMatrixAt(i, dummy.matrix);
    });
    bodies.instanceMatrix.needsUpdate = true;
    cabins.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    bodies.computeBoundingSphere();
    cabins.computeBoundingSphere();
    group.add(bodies, cabins);
  }

  // --- 5. Perimeter Street Lamps ---
  const lampPoleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.6, 6);
  const lampHeadGeo = new THREE.BoxGeometry(0.65, 0.2, 1.15);
  const poles = new THREE.InstancedMesh(lampPoleGeo, steelMat, layout.lamps.length);
  const lampHeads = new THREE.InstancedMesh(lampHeadGeo, warmStripMat, layout.lamps.length);
  const lampDummy = new THREE.Object3D();
  layout.lamps.forEach((l, i) => {
    lampDummy.position.set(l.x, 3.8, l.z);
    lampDummy.rotation.set(0, l.rotY, 0);
    lampDummy.scale.set(1, 1, 1);
    lampDummy.updateMatrix();
    poles.setMatrixAt(i, lampDummy.matrix);

    lampDummy.position.set(l.x, 7.62, l.z);
    lampDummy.updateMatrix();
    lampHeads.setMatrixAt(i, lampDummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  lampHeads.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  lampHeads.computeBoundingSphere();
  group.add(poles, lampHeads);

  // --- 6. Low-Poly Trees & Vegetation (InstancedMesh trunks + faceted crowns) ---
  if (layout.trees.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 3.0, 6);
    const crownGeo = new THREE.IcosahedronGeometry(2.55, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x382c24,
      roughness: 0.94,
      metalness: 0.0,
    });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
      flatShading: true,
    });
    const treeColors = [0x1c3a28, 0x22442e, 0x1a3324, 0x2b4d33];
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, layout.trees.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, layout.trees.length);
    const tDummy = new THREE.Object3D();
    const tColor = new THREE.Color();

    layout.trees.forEach((tree, i) => {
      tDummy.position.set(tree.x, 1.45 * tree.scale, tree.z);
      tDummy.rotation.set(0, i * 1.13, 0);
      tDummy.scale.set(tree.scale, tree.scale, tree.scale);
      tDummy.updateMatrix();
      trunks.setMatrixAt(i, tDummy.matrix);

      tDummy.position.set(tree.x, 4.1 * tree.scale, tree.z);
      const tallFactor = tree.variant === 1 ? 1.3 : tree.variant === 2 ? 0.85 : 1.05;
      tDummy.scale.set(tree.scale * 0.98, tree.scale * tallFactor, tree.scale * 0.98);
      tDummy.updateMatrix();
      crowns.setMatrixAt(i, tDummy.matrix);

      tColor.setHex(treeColors[tree.colorIndex % treeColors.length]);
      crowns.setColorAt(i, tColor);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
  }

  // --- 7. Urban Brazilian City Buildings ---
  if (layout.buildings.length > 0) {
    const bMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.windowGridMap,
      roughness: 0.78,
      metalness: 0.14,
      emissive: new THREE.Color(profile.exterior.nightWindowHex),
      emissiveMap: textures.windowGridMap,
      emissiveIntensity: 0.34,
    });
    const roofCapMat = new THREE.MeshStandardMaterial({
      color: 0x181f29,
      roughness: 0.88,
      metalness: 0.1,
    });
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bTones = [0x6e7887, 0x5c6675, 0x807d79, 0x525d6d, 0x676f78];

    const bMesh = new THREE.InstancedMesh(bGeo, bMat, layout.buildings.length);
    const capCount = layout.buildings.filter((b) => b.hasPenthouse).length;
    const capMesh = new THREE.InstancedMesh(bGeo, roofCapMat, Math.max(1, capCount));

    const bDummy = new THREE.Object3D();
    const bColor = new THREE.Color();
    let capIdx = 0;

    layout.buildings.forEach((b, i) => {
      bDummy.position.set(b.x, b.h * 0.5 - 0.1, b.z);
      bDummy.rotation.set(0, b.rotY, 0);
      bDummy.scale.set(b.w, b.h, b.d);
      bDummy.updateMatrix();
      bMesh.setMatrixAt(i, bDummy.matrix);
      bColor.setHex(bTones[b.toneIndex % bTones.length]);
      bMesh.setColorAt(i, bColor);

      if (b.hasPenthouse) {
        bDummy.position.set(b.x, b.h + 1.0, b.z);
        bDummy.scale.set(b.w * 0.48, 2.2, b.d * 0.48);
        bDummy.updateMatrix();
        capMesh.setMatrixAt(capIdx++, bDummy.matrix);
      }
    });
    capMesh.count = capIdx;
    bMesh.instanceMatrix.needsUpdate = true;
    capMesh.instanceMatrix.needsUpdate = true;
    if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
    bMesh.computeBoundingSphere();
    capMesh.computeBoundingSphere();
    bMesh.castShadow = false;
    bMesh.receiveShadow = true;
    group.add(bMesh);
    if (capIdx > 0) group.add(capMesh);
  }

  // --- 8. Distant Low-Poly Hills (Morros) ---
  group.add(buildDistantHills(profile));

  return group;
}
