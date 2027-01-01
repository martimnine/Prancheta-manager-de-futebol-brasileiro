import * as THREE from 'three';
import {
  MAQUETTE_RING,
  ellipsePoint,
  ellipseTangentYaw,
  getMaquetteStage,
  getSectorAngleRange,
  type MaquetteStageId,
  type MaquetteStageSpec,
} from './maquetteStages';
import { createSeededRandom } from './dimensions';
import type { StadiumTextures } from './textures';

export interface MaquetteHandle {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

interface MovingCarEntry {
  mesh: THREE.Group;
  baseAngle: number;
  speed: number;
  laneRx: number;
  laneRz: number;
  direction: 1 | -1;
}

interface CranePivotEntry {
  pivot: THREE.Group;
  baseRot: number;
  phase: number;
  amp: number;
}

interface DustPuffEntry {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
  baseScale: number;
}

/**
 * Generates an intentional architectural board-formed concrete panel texture
 * (subtle tonal variation, panel seams, fine aggregate grain) so surfaces never look flat.
 */
function createConcretePanelTexture(seed = 17): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const rng = createSeededRandom(seed);

  actx.fillStyle = '#aeb6c2';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  // Board-formed horizontal/vertical architectural panels with subtle tone shifts
  const cols = 4;
  const rows = 4;
  const pw = size / cols;
  const ph = size / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const shade = Math.round(156 + (rng() - 0.5) * 28);
      actx.fillStyle = `rgb(${shade - 4}, ${shade}, ${shade + 6})`;
      actx.fillRect(c * pw, r * ph, pw, ph);

      const rShade = Math.round(205 + (rng() - 0.5) * 38);
      rctx.fillStyle = `rgb(${rShade}, ${rShade}, ${rShade})`;
      rctx.fillRect(c * pw, r * ph, pw, ph);

      // Tie-rod dimples
      actx.fillStyle = 'rgba(20, 26, 36, 0.25)';
      actx.fillRect(c * pw + 12, r * ph + 12, 3, 3);
      actx.fillRect(c * pw + pw - 15, r * ph + 12, 3, 3);
    }
  }

  // Crisp subtle panel seam lines
  actx.strokeStyle = 'rgba(18, 24, 34, 0.34)';
  actx.lineWidth = 2;
  for (let i = 0; i <= cols; i += 1) {
    actx.beginPath();
    actx.moveTo(i * pw, 0);
    actx.lineTo(i * pw, size);
    actx.stroke();
  }
  for (let j = 0; j <= rows; j += 1) {
    actx.beginPath();
    actx.moveTo(0, j * ph);
    actx.lineTo(size, j * ph);
    actx.stroke();
  }

  // Fine micro aggregate speckle
  for (let i = 0; i < 2200; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const alpha = 0.04 + rng() * 0.06;
    actx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(10,14,20,${alpha * 1.4})`;
    actx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.08, 0.08);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(0.08, 0.08);

  return { map, roughnessMap };
}

/**
 * Generates an intentional brushed anodized metal panel texture with subtle vertical ribbing
 * and tonal metallic sheen variation for the stadium roof, fins, and outer shell.
 */
function createBrushedMetalTexture(seed = 91): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const rng = createSeededRandom(seed);
  actx.fillStyle = '#9aa6b8';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#8a8a8a';
  rctx.fillRect(0, 0, size, size);

  // Anodized vertical panel bands & fine brushed streaks
  for (let x = 0; x < size; x += 2) {
    const tone = Math.round(145 + (rng() - 0.5) * 26);
    actx.fillStyle = `rgb(${tone - 5}, ${tone}, ${tone + 8})`;
    actx.fillRect(x, 0, 2, size);

    const rt = Math.round(115 + (rng() - 0.5) * 44);
    rctx.fillStyle = `rgb(${rt}, ${rt}, ${rt})`;
    rctx.fillRect(x, 0, 2, size);
  }

  // Subtle horizontal structural rib seams
  actx.fillStyle = 'rgba(15, 22, 32, 0.25)';
  for (let y = 0; y < size; y += 32) {
    actx.fillRect(0, y, size, 2);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.12, 0.12);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(rough);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(0.12, 0.12);

  return { map, roughnessMap };
}

/**
 * Generates the modern LED facade signage texture.
 * When a Naming Rights contract is active, paints the contracted arena name in crisp LED lettering.
 */
function createNamingRightsLedTexture(namingRightsLabel?: string): THREE.CanvasTexture {
  const width = 1024;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0b182a');
  bg.addColorStop(0.32, '#132d4c');
  bg.addColorStop(0.55, '#1a3d66');
  bg.addColorStop(0.78, '#122a47');
  bg.addColorStop(1, '#091424');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.fillStyle = 'rgba(125, 211, 252, 0.16)';
  ctx.beginPath();
  ctx.moveTo(width * 0.14, height);
  ctx.lineTo(width * 0.34, 0);
  ctx.lineTo(width * 0.49, 0);
  ctx.lineTo(width * 0.29, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(186, 230, 253, 0.12)';
  ctx.beginPath();
  ctx.moveTo(width * 0.56, height);
  ctx.lineTo(width * 0.72, 0);
  ctx.lineTo(width * 0.80, 0);
  ctx.lineTo(width * 0.64, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const topBar = ctx.createLinearGradient(0, 0, width, 0);
  topBar.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
  topBar.addColorStop(0.5, 'rgba(186, 230, 253, 0.96)');
  topBar.addColorStop(1, 'rgba(56, 189, 248, 0.18)');
  ctx.fillStyle = topBar;
  ctx.fillRect(28, 22, width - 56, 8);
  ctx.fillRect(28, height - 30, width - 56, 8);

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.fillStyle = 'rgba(6, 12, 20, 0.26)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 1.5);
  }
  for (let x = 0; x < width; x += 24) {
    ctx.fillRect(x, 0, 1, height);
  }

  const label = (namingRightsLabel ?? '').trim().toUpperCase();
  if (label.length > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle top kicker
    ctx.font = '700 22px "Barlow Condensed", "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.fillText('ARENA OFICIAL · NAMING RIGHTS', width * 0.5, height * 0.28);

    // Main LED arena name (auto-fits width cleanly)
    let fontSize = 78;
    ctx.font = `800 ${fontSize}px "Barlow Condensed", "Segoe UI", sans-serif`;
    while (ctx.measureText(label).width > width - 140 && fontSize > 34) {
      fontSize -= 4;
      ctx.font = `800 ${fontSize}px "Barlow Condensed", "Segoe UI", sans-serif`;
    }
    ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#F0F9FF';
    ctx.fillText(label, width * 0.5, height * 0.62);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSectorExtrudeGeometry(
  innerRx: number,
  innerRz: number,
  outerRx: number,
  outerRz: number,
  startAngle: number,
  endAngle: number,
  height: number,
  segments = 10,
  bevelSize = 0.0,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const a = startAngle + (endAngle - startAngle) * t;
    const p = ellipsePoint(a, outerRx, outerRz);
    if (i === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  }
  for (let i = segments; i >= 0; i -= 1) {
    const t = i / segments;
    const a = startAngle + (endAngle - startAngle) * t;
    const p = ellipsePoint(a, innerRx, innerRz);
    shape.lineTo(p.x, -p.z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: bevelSize > 0 ? 1 : 0,
    curveSegments: segments,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createEllipsePrismGeometry(
  rx: number,
  rz: number,
  height: number,
  segments = 96,
  bevel = 0.2,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const p = ellipsePoint(a, rx, rz);
    if (i === 0) shape.moveTo(p.x, -p.z);
    else shape.lineTo(p.x, -p.z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel > 0 ? 1 : 0,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedFacadePanelGeometry(
  rx: number,
  rz: number,
  startAngle: number,
  endAngle: number,
  yBottom: number,
  yTop: number,
  segments = 28,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    const a = startAngle + (endAngle - startAngle) * u;
    const p = ellipsePoint(a, rx, rz);

    positions.push(p.x, yBottom, p.z);
    uvs.push(1 - u, 0);
    positions.push(p.x, yTop, p.z);
    uvs.push(1 - u, 1);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface MaquetteMaterials {
  plinthDark: THREE.MeshStandardMaterial;
  plinthTrim: THREE.MeshStandardMaterial;
  roadAsphalt: THREE.MeshStandardMaterial;
  roadDash: THREE.MeshStandardMaterial;
  sidewalkMat: THREE.MeshStandardMaterial;
  innerVoid: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  concreteMid: THREE.MeshStandardMaterial;
  concreteLight: THREE.MeshStandardMaterial;
  facadeDark: THREE.MeshStandardMaterial;
  finSlate: THREE.MeshStandardMaterial;
  glassRibbon: THREE.MeshStandardMaterial;
  roofDeck: THREE.MeshStandardMaterial;
  roofSteel: THREE.MeshStandardMaterial;
  roofFasciaTrim: THREE.MeshStandardMaterial;
  roofRimLed: THREE.MeshStandardMaterial;
  dirtMound: THREE.MeshStandardMaterial;
  scaffoldSteel: THREE.MeshStandardMaterial;
  scaffoldBoard: THREE.MeshStandardMaterial;
  yellowMachinery: THREE.MeshStandardMaterial;
  blackMachinery: THREE.MeshStandardMaterial;
  drumStripe: THREE.MeshStandardMaterial;
  cabGlass: THREE.MeshStandardMaterial;
  beaconAmber: THREE.MeshStandardMaterial;
  headlightWarm: THREE.MeshStandardMaterial;
  taillightRed: THREE.MeshStandardMaterial;
  barrierOrange: THREE.MeshStandardMaterial;
  barrierWhite: THREE.MeshStandardMaterial;
  vestOrange: THREE.MeshStandardMaterial;
  vestYellow: THREE.MeshStandardMaterial;
  helmetWhite: THREE.MeshStandardMaterial;
  workerDark: THREE.MeshStandardMaterial;
  steelBeam: THREE.MeshStandardMaterial;
  woodPallet: THREE.MeshStandardMaterial;
  lampOn: THREE.MeshStandardMaterial;
  lampOff: THREE.MeshStandardMaterial;
  bezelDark: THREE.MeshStandardMaterial;
  ledPanel: THREE.MeshStandardMaterial;
  ledWashLine: THREE.MeshStandardMaterial;
  treeFoliageA: THREE.MeshStandardMaterial;
  treeFoliageB: THREE.MeshStandardMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
  kioskBody: THREE.MeshStandardMaterial;
  kioskGlow: THREE.MeshStandardMaterial;
  cityTower: THREE.MeshStandardMaterial;
  dustMat: THREE.MeshStandardMaterial;
  carPalettes: THREE.MeshStandardMaterial[];
}

function createMaterials(
  textures: StadiumTextures,
  ownedTextures: THREE.Texture[],
  namingRightsLabel?: string,
): MaquetteMaterials {
  const ledTex = createNamingRightsLedTexture(namingRightsLabel);
  const concrete = createConcretePanelTexture(17);
  const metal = createBrushedMetalTexture(91);
  ownedTextures.push(ledTex, concrete.map, concrete.roughnessMap, metal.map, metal.roughnessMap);

  const carColors = [0x94a3b8, 0x3b495c, 0x8a2428, 0x224670, 0xcbd5e1, 0x475263];

  return {
    plinthDark: new THREE.MeshStandardMaterial({
      color: 0x161d28,
      map: concrete.map,
      roughnessMap: concrete.roughnessMap,
      roughness: 0.86,
      metalness: 0.14,
    }),
    plinthTrim: new THREE.MeshStandardMaterial({
      color: 0x2c384b,
      map: metal.map,
      roughnessMap: metal.roughnessMap,
      roughness: 0.56,
      metalness: 0.48,
    }),
    roadAsphalt: new THREE.MeshStandardMaterial({
      color: 0x151a22,
      map: textures.asphaltMap,
      roughness: 0.94,
      metalness: 0.04,
    }),
    roadDash: new THREE.MeshStandardMaterial({
      color: 0x7c8ea6,
      roughness: 0.72,
      metalness: 0.06,
    }),
    sidewalkMat: new THREE.MeshStandardMaterial({
      color: 0x364152,
      map: concrete.map,
      roughnessMap: concrete.roughnessMap,
      roughness: 0.84,
      metalness: 0.08,
    }),
    innerVoid: new THREE.MeshStandardMaterial({
      color: 0x0d121a,
      roughness: 0.95,
      metalness: 0.05,
    }),
    concreteDark: new THREE.MeshStandardMaterial({
      color: 0x2c3544,
      map: concrete.map,
      roughnessMap: concrete.roughnessMap,
      roughness: 0.86,
      metalness: 0.1,
    }),
    concreteMid: new THREE.MeshStandardMaterial({
      color: 0x445063,
      map: concrete.map,
      roughnessMap: concrete.roughnessMap,
      roughness: 0.82,
      metalness: 0.1,
    }),
    concreteLight: new THREE.MeshStandardMaterial({
      color: 0x6b7788,
      map: concrete.map,
      roughness: 0.78,
      metalness: 0.08,
    }),
    facadeDark: new THREE.MeshStandardMaterial({
      color: 0x263142,
      map: metal.map,
      roughnessMap: metal.roughnessMap,
      roughness: 0.52,
      metalness: 0.52,
    }),
    finSlate: new THREE.MeshStandardMaterial({
      color: 0x48586e,
      map: metal.map,
      roughnessMap: metal.roughnessMap,
      roughness: 0.44,
      metalness: 0.62,
    }),
    glassRibbon: new THREE.MeshStandardMaterial({
      color: 0x1b344d,
      emissive: 0x0d2133,
      emissiveIntensity: 0.55,
      roughness: 0.16,
      metalness: 0.9,
    }),
    roofDeck: new THREE.MeshStandardMaterial({
      color: 0x1f2836,
      map: metal.map,
      roughnessMap: metal.roughnessMap,
      roughness: 0.54,
      metalness: 0.5,
      side: THREE.DoubleSide,
    }),
    roofSteel: new THREE.MeshStandardMaterial({
      color: 0x6c809c,
      map: metal.map,
      roughness: 0.38,
      metalness: 0.72,
    }),
    roofFasciaTrim: new THREE.MeshStandardMaterial({
      color: 0x8ea4c2,
      roughness: 0.36,
      metalness: 0.74,
    }),
    roofRimLed: new THREE.MeshStandardMaterial({
      color: 0xbce6ff,
      emissive: 0x5cc2ff,
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.2,
    }),
    dirtMound: new THREE.MeshStandardMaterial({
      color: 0x42382e,
      roughness: 0.96,
      metalness: 0.02,
      flatShading: true,
    }),
    scaffoldSteel: new THREE.MeshStandardMaterial({
      color: 0x7e8da3,
      roughness: 0.44,
      metalness: 0.68,
    }),
    scaffoldBoard: new THREE.MeshStandardMaterial({
      color: 0x8a6845,
      roughness: 0.88,
      metalness: 0.04,
    }),
    yellowMachinery: new THREE.MeshStandardMaterial({
      color: 0xebb51e,
      roughness: 0.4,
      metalness: 0.28,
    }),
    blackMachinery: new THREE.MeshStandardMaterial({
      color: 0x161a20,
      roughness: 0.55,
      metalness: 0.48,
    }),
    drumStripe: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.5,
      metalness: 0.22,
    }),
    cabGlass: new THREE.MeshStandardMaterial({
      color: 0x1e3247,
      roughness: 0.14,
      metalness: 0.86,
    }),
    beaconAmber: new THREE.MeshStandardMaterial({
      color: 0xffc021,
      emissive: 0xffa619,
      emissiveIntensity: 2.4,
      roughness: 0.18,
      metalness: 0.1,
    }),
    headlightWarm: new THREE.MeshStandardMaterial({
      color: 0xfff4cc,
      emissive: 0xffe6a6,
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.05,
    }),
    taillightRed: new THREE.MeshStandardMaterial({
      color: 0xff5a5f,
      emissive: 0xef233c,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.05,
    }),
    barrierOrange: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.56,
      metalness: 0.06,
    }),
    barrierWhite: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.64,
      metalness: 0.06,
    }),
    vestOrange: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.58,
      metalness: 0.05,
    }),
    vestYellow: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.58,
      metalness: 0.05,
    }),
    helmetWhite: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.34,
      metalness: 0.12,
    }),
    workerDark: new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.85,
      metalness: 0.08,
    }),
    steelBeam: new THREE.MeshStandardMaterial({
      color: 0x6e7c91,
      roughness: 0.42,
      metalness: 0.74,
    }),
    woodPallet: new THREE.MeshStandardMaterial({
      color: 0x8f6842,
      roughness: 0.9,
      metalness: 0.02,
    }),
    lampOn: new THREE.MeshStandardMaterial({
      color: 0xeef6ff,
      emissive: 0xd0e8ff,
      emissiveIntensity: 2.35,
      roughness: 0.14,
      metalness: 0.1,
    }),
    lampOff: new THREE.MeshStandardMaterial({
      color: 0x333c4a,
      roughness: 0.52,
      metalness: 0.54,
    }),
    bezelDark: new THREE.MeshStandardMaterial({
      color: 0x111720,
      map: metal.map,
      roughness: 0.34,
      metalness: 0.78,
    }),
    ledPanel: new THREE.MeshStandardMaterial({
      color: 0x0b1626,
      map: ledTex,
      emissive: 0x8ad8ff,
      emissiveMap: ledTex,
      emissiveIntensity: 1.48,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    ledWashLine: new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.7,
      roughness: 0.2,
      metalness: 0.1,
    }),
    treeFoliageA: new THREE.MeshStandardMaterial({
      color: 0x1e4730,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
    treeFoliageB: new THREE.MeshStandardMaterial({
      color: 0x265c3e,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
    treeTrunk: new THREE.MeshStandardMaterial({
      color: 0x3e2f24,
      roughness: 0.95,
      metalness: 0.0,
    }),
    kioskBody: new THREE.MeshStandardMaterial({
      color: 0x273242,
      map: metal.map,
      roughness: 0.62,
      metalness: 0.36,
    }),
    kioskGlow: new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xffc978,
      emissiveIntensity: 1.35,
      roughness: 0.35,
      metalness: 0.0,
    }),
    cityTower: new THREE.MeshStandardMaterial({
      color: 0x141b26,
      map: textures.windowGridMap,
      emissive: 0x26344a,
      emissiveMap: textures.windowGridMap,
      emissiveIntensity: 0.48,
      roughness: 0.76,
      metalness: 0.28,
    }),
    dustMat: new THREE.MeshStandardMaterial({
      color: 0xa89b8a,
      transparent: true,
      opacity: 0.16,
      roughness: 1.0,
      metalness: 0.0,
      depthWrite: false,
      flatShading: true,
    }),
    carPalettes: carColors.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.36,
          metalness: 0.52,
        }),
    ),
  };
}

function buildTowerCrane(
  m: MaquetteMaterials,
  height = 38,
  jibLen = 27,
): { group: THREE.Group; jibPivot: THREE.Group } {
  const g = new THREE.Group();
  g.name = 'construction_tower_crane';

  const pad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.3, 5.6), m.concreteMid);
  pad.position.y = 0.65;
  pad.castShadow = true;
  pad.receiveShadow = true;
  g.add(pad);

  const mastGeo = new THREE.BoxGeometry(0.38, height, 0.38);
  const legOff = 1.05;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(mastGeo, m.yellowMachinery);
      leg.position.set(sx * legOff, 1.3 + height * 0.5, sz * legOff);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  const tieCount = Math.floor(height / 4.2);
  const tieGeoX = new THREE.BoxGeometry(legOff * 2.2, 0.28, 0.28);
  const tieGeoZ = new THREE.BoxGeometry(0.28, 0.28, legOff * 2.2);
  for (let i = 1; i <= tieCount; i += 1) {
    const y = 1.3 + i * 4.0;
    for (const sz of [-1, 1]) {
      const tx = new THREE.Mesh(tieGeoX, m.blackMachinery);
      tx.position.set(0, y, sz * legOff);
      g.add(tx);
    }
    for (const sx of [-1, 1]) {
      const tz = new THREE.Mesh(tieGeoZ, m.blackMachinery);
      tz.position.set(sx * legOff, y, 0);
      g.add(tz);
    }
  }

  const topY = 1.3 + height;
  const jibPivot = new THREE.Group();
  jibPivot.position.y = topY;
  g.add(jibPivot);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.85, 8), m.blackMachinery);
  ring.position.y = 0.4;
  jibPivot.add(ring);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 2.2), m.yellowMachinery);
  cab.position.set(0.8, 2.0, 1.1);
  cab.castShadow = true;
  jibPivot.add(cab);

  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.2), m.cabGlass);
  cabWin.position.set(1.4, 2.1, 2.22);
  jibPivot.add(cabWin);

  const jib = new THREE.Mesh(new THREE.BoxGeometry(jibLen, 1.1, 1.35), m.yellowMachinery);
  jib.position.set(jibLen * 0.5 - 1.5, 1.55, 0);
  jib.castShadow = true;
  jibPivot.add(jib);

  const jibTopRail = new THREE.Mesh(new THREE.BoxGeometry(jibLen - 1.2, 0.26, 0.26), m.blackMachinery);
  jibTopRail.position.set(jibLen * 0.5 - 1.5, 2.6, 0);
  jibPivot.add(jibTopRail);

  const jibTipLight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), m.headlightWarm);
  jibTipLight.position.set(jibLen - 1.6, 2.2, 0);
  jibPivot.add(jibTipLight);

  const counterLen = 9.5;
  const counterJib = new THREE.Mesh(new THREE.BoxGeometry(counterLen, 0.95, 1.45), m.blackMachinery);
  counterJib.position.set(-counterLen * 0.5 - 1.2, 1.5, 0);
  jibPivot.add(counterJib);

  const cw = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 2.2), m.concreteLight);
  cw.position.set(-counterLen + 0.3, 2.0, 0);
  cw.castShadow = true;
  jibPivot.add(cw);

  const apex = new THREE.Mesh(new THREE.ConeGeometry(1.3, 6.2, 4), m.yellowMachinery);
  apex.position.y = 4.9;
  apex.rotation.y = Math.PI * 0.25;
  jibPivot.add(apex);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), m.beaconAmber);
  beacon.position.y = 8.2;
  jibPivot.add(beacon);

  const frontCableLen = Math.hypot(jibLen * 0.65, 6.0);
  const frontCable = new THREE.Mesh(new THREE.BoxGeometry(frontCableLen, 0.14, 0.14), m.blackMachinery);
  frontCable.position.set(jibLen * 0.32, 4.8, 0);
  frontCable.rotation.z = -Math.atan2(6.0, jibLen * 0.65);
  jibPivot.add(frontCable);

  const backCableLen = Math.hypot(counterLen, 6.0);
  const backCable = new THREE.Mesh(new THREE.BoxGeometry(backCableLen, 0.14, 0.14), m.blackMachinery);
  backCable.position.set(-counterLen * 0.5, 4.8, 0);
  backCable.rotation.z = Math.atan2(6.0, counterLen);
  jibPivot.add(backCable);

  const trolleyX = jibLen * 0.62;
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 1.7), m.blackMachinery);
  trolley.position.set(trolleyX, 0.75, 0);
  jibPivot.add(trolley);

  const drop = 11.5;
  const hoist = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, drop, 5), m.blackMachinery);
  hoist.position.set(trolleyX, 0.5 - drop * 0.5, 0);
  jibPivot.add(hoist);

  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.55), m.yellowMachinery);
  hook.position.set(trolleyX, 0.5 - drop, 0);
  jibPivot.add(hook);

  const beamLoad = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 0.65), m.steelBeam);
  beamLoad.position.set(trolleyX, -drop - 0.5, 0);
  beamLoad.rotation.y = 0.28;
  jibPivot.add(beamLoad);

  return { group: g, jibPivot };
}

function buildExcavator(m: MaquetteMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'construction_excavator';

  const trackGeo = new THREE.BoxGeometry(5.6, 1.05, 1.1);
  for (const sz of [-1, 1]) {
    const t = new THREE.Mesh(trackGeo, m.blackMachinery);
    t.position.set(0, 0.52, sz * 1.45);
    t.castShadow = true;
    g.add(t);
  }
  const undercarriage = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 2.2), m.blackMachinery);
  undercarriage.position.y = 1.05;
  g.add(undercarriage);

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.75, 3.0), m.yellowMachinery);
  body.position.set(-0.3, 2.2, 0);
  body.castShadow = true;
  g.add(body);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.65, 2.9), m.blackMachinery);
  counter.position.set(-2.35, 2.2, 0);
  g.add(counter);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.0, 1.35), m.yellowMachinery);
  cab.position.set(0.6, 3.45, 0.68);
  cab.castShadow = true;
  g.add(cab);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.4), m.cabGlass);
  win.position.set(0.82, 3.55, 0.68);
  g.add(win);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 5), m.beaconAmber);
  beacon.position.set(0.6, 4.65, 0.68);
  g.add(beacon);

  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.42), m.headlightWarm);
  hl.position.set(1.56, 2.75, 0.8);
  g.add(hl);

  const boom = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.72, 0.56), m.yellowMachinery);
  boom.position.set(2.9, 4.15, -0.2);
  boom.rotation.z = 0.58;
  boom.castShadow = true;
  g.add(boom);

  const stick = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.54, 0.48), m.yellowMachinery);
  stick.position.set(5.4, 3.9, -0.2);
  stick.rotation.z = -1.12;
  stick.castShadow = true;
  g.add(stick);

  const bucket = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.45), m.blackMachinery);
  bucket.position.set(6.4, 1.85, -0.2);
  bucket.rotation.z = 0.45;
  bucket.castShadow = true;
  g.add(bucket);

  return g;
}

function buildDumpTruck(m: MaquetteMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'construction_dump_truck';

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.72, 2.5), m.blackMachinery);
  chassis.position.set(0, 1.05, 0);
  chassis.castShadow = true;
  g.add(chassis);

  const wheelGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.55, 10);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-2.35, -0.55, 2.35]) {
    for (const wz of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(wheelGeo, m.blackMachinery);
      wheel.position.set(wx, 0.76, wz);
      wheel.castShadow = true;
      g.add(wheel);
    }
  }

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.25, 2.7), m.yellowMachinery);
  cab.position.set(2.55, 2.45, 0);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 2.2), m.cabGlass);
  windshield.position.set(3.62, 2.75, 0);
  g.add(windshield);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 5), m.beaconAmber);
  beacon.position.set(2.55, 3.75, 0);
  g.add(beacon);
  for (const sz of [-0.85, 0.85]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.44), m.headlightWarm);
    hl.position.set(3.68, 1.85, sz);
    g.add(hl);
  }

  const bed = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.9, 2.85), m.yellowMachinery);
  bed.position.set(-1.15, 2.35, 0);
  bed.castShadow = true;
  g.add(bed);

  const bedRim = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.3, 2.98), m.blackMachinery);
  bedRim.position.set(-1.15, 3.3, 0);
  g.add(bedRim);

  const dirtFill = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.45, 2.4), m.dirtMound);
  dirtFill.position.set(-1.15, 3.35, 0);
  g.add(dirtFill);

  return g;
}

function buildConcreteMixer(m: MaquetteMaterials): { group: THREE.Group; drumPivot: THREE.Group } {
  const g = new THREE.Group();
  g.name = 'construction_concrete_mixer';

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.72, 2.5), m.blackMachinery);
  chassis.position.set(0, 1.05, 0);
  chassis.castShadow = true;
  g.add(chassis);

  const wheelGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.55, 10);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-2.45, -0.75, 2.55]) {
    for (const wz of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(wheelGeo, m.blackMachinery);
      wheel.position.set(wx, 0.76, wz);
      wheel.castShadow = true;
      g.add(wheel);
    }
  }

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 2.65), m.yellowMachinery);
  cab.position.set(2.75, 2.45, 0);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 2.2), m.cabGlass);
  windshield.position.set(3.82, 2.75, 0);
  g.add(windshield);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 5), m.beaconAmber);
  beacon.position.set(2.75, 3.8, 0);
  g.add(beacon);

  for (const sz of [-0.85, 0.85]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.44), m.headlightWarm);
    hl.position.set(3.88, 1.85, sz);
    g.add(hl);
  }

  const drumPivot = new THREE.Group();
  drumPivot.position.set(-1.15, 3.05, 0);
  drumPivot.rotation.z = -0.22;
  g.add(drumPivot);

  const drumBody = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.18, 3.6, 10), m.yellowMachinery);
  drumBody.rotation.z = Math.PI * 0.5;
  drumBody.castShadow = true;
  drumPivot.add(drumBody);

  const stripeA = new THREE.Mesh(new THREE.CylinderGeometry(1.46, 1.38, 0.55, 10), m.drumStripe);
  stripeA.rotation.z = Math.PI * 0.5;
  stripeA.position.x = 0.65;
  drumPivot.add(stripeA);

  const stripeB = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.28, 0.45, 10), m.blackMachinery);
  stripeB.rotation.z = Math.PI * 0.5;
  stripeB.position.x = -0.7;
  drumPivot.add(stripeB);

  const chute = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.8), m.blackMachinery);
  chute.position.set(-3.3, 2.2, 0);
  chute.rotation.z = 0.5;
  g.add(chute);

  return { group: g, drumPivot };
}

function buildWorker(m: MaquetteMaterials, useYellowVest: boolean): THREE.Group {
  const g = new THREE.Group();
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.95, 0.38), m.workerDark);
  legs.position.y = 0.48;
  legs.castShadow = true;
  g.add(legs);

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.88, 0.44),
    useYellowVest ? m.vestYellow : m.vestOrange,
  );
  torso.position.y = 1.38;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 6), m.workerDark);
  head.position.y = 2.02;
  g.add(head);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.58),
    m.helmetWhite,
  );
  helmet.position.y = 2.08;
  g.add(helmet);

  return g;
}

function buildBarrier(m: MaquetteMaterials, striped: boolean): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.05, 0.52),
    striped ? m.barrierOrange : m.barrierWhite,
  );
  body.position.y = 0.52;
  body.castShadow = true;
  g.add(body);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.42, 0.56),
    striped ? m.barrierWhite : m.barrierOrange,
  );
  stripe.position.y = 0.72;
  g.add(stripe);

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.2, 0.85), m.blackMachinery);
  base.position.y = 0.1;
  g.add(base);
  return g;
}

function buildMaterialStack(m: MaquetteMaterials, variant: number): THREE.Group {
  const g = new THREE.Group();
  const pallet = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.32, 3.2), m.woodPallet);
  pallet.position.y = 0.16;
  pallet.receiveShadow = true;
  g.add(pallet);

  if (variant % 3 === 0) {
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const blk = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.9, 1.25), m.concreteLight);
        blk.position.set(-1.45 + c * 1.45, 0.77 + r * 0.95, 0);
        blk.castShadow = true;
        g.add(blk);
      }
    }
  } else if (variant % 3 === 1) {
    for (let i = 0; i < 4; i += 1) {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 0.48), m.steelBeam);
      girder.position.set(0, 0.55 + Math.floor(i / 2) * 0.46, i % 2 === 0 ? -0.45 : 0.45);
      girder.castShadow = true;
      g.add(girder);
    }
  } else {
    const stack1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.25, 2.2), m.woodPallet);
    stack1.position.set(-0.2, 0.95, 0);
    stack1.castShadow = true;
    g.add(stack1);

    const tarp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.95, 1.4), m.yellowMachinery);
    tarp.position.set(2.4, 0.48, 0.2);
    tarp.castShadow = true;
    g.add(tarp);
  }
  return g;
}

function buildLowPolyCar(m: MaquetteMaterials, colorIdx: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = m.carPalettes[colorIdx % m.carPalettes.length];

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.78, 1.72), bodyMat);
  base.position.y = 0.65;
  base.castShadow = true;
  g.add(base);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 1.46), m.cabGlass);
  cabin.position.set(-0.18, 1.3, 0);
  g.add(cabin);

  for (const sz of [-0.55, 0.55]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.34), m.headlightWarm);
    hl.position.set(1.82, 0.68, sz);
    g.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.34), m.taillightRed);
    tl.position.set(-1.82, 0.68, sz);
    g.add(tl);
  }

  return g;
}

function buildKiosk(m: MaquetteMaterials): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 2.8), m.kioskBody);
  body.position.y = 1.25;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const glowFront = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.22), m.kioskGlow);
  glowFront.position.set(0, 1.45, 1.42);
  g.add(glowFront);

  const glowBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.22), m.kioskGlow);
  glowBack.position.set(0, 1.45, -1.42);
  g.add(glowBack);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.36, 4.0), m.finSlate);
  canopy.position.set(0, 2.7, 0);
  canopy.castShadow = true;
  g.add(canopy);
  return g;
}

function buildTree(m: MaquetteMaterials, scale: number, alt: boolean): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 2.4, 6), m.treeTrunk);
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  g.add(trunk);

  const crown = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.1, 0),
    alt ? m.treeFoliageB : m.treeFoliageA,
  );
  crown.position.y = 3.6;
  crown.scale.set(1.0, 1.12, 1.0);
  crown.castShadow = true;
  g.add(crown);

  g.scale.setScalar(scale);
  return g;
}

function buildSectorScaffolding(
  m: MaquetteMaterials,
  startAngle: number,
  endAngle: number,
  levels: number,
): THREE.Group {
  const g = new THREE.Group();
  const rX = MAQUETTE_RING.outerRx + 2.4;
  const rZ = MAQUETTE_RING.outerRz + 2.4;
  const posts = 5;
  const levelH = 3.8;
  const totalH = levels * levelH;

  const postGeo = new THREE.CylinderGeometry(0.14, 0.14, totalH, 6);
  for (let i = 0; i <= posts; i += 1) {
    const a = startAngle + (endAngle - startAngle) * (i / posts);
    const p = ellipsePoint(a, rX, rZ);
    const post = new THREE.Mesh(postGeo, m.scaffoldSteel);
    post.position.set(p.x, totalH * 0.5, p.z);
    g.add(post);

    const pIn = ellipsePoint(a, rX - 1.5, rZ - 1.5);
    const postIn = new THREE.Mesh(postGeo, m.scaffoldSteel);
    postIn.position.set(pIn.x, totalH * 0.5, pIn.z);
    g.add(postIn);
  }

  for (let lvl = 1; lvl <= levels; lvl += 1) {
    const y = lvl * levelH;
    for (let i = 0; i < posts; i += 1) {
      const a0 = startAngle + (endAngle - startAngle) * (i / posts);
      const a1 = startAngle + (endAngle - startAngle) * ((i + 1) / posts);
      const p0 = ellipsePoint(a0, rX - 0.75, rZ - 0.75);
      const p1 = ellipsePoint(a1, rX - 0.75, rZ - 0.75);
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const midX = (p0.x + p1.x) * 0.5;
      const midZ = (p0.z + p1.z) * 0.5;
      const yaw = -Math.atan2(p1.z - p0.z, p1.x - p0.x);

      const plank = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 1.35), m.scaffoldBoard);
      plank.position.set(midX, y, midZ);
      plank.rotation.y = yaw;
      g.add(plank);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.12), m.scaffoldSteel);
      const rMid = ellipsePoint((a0 + a1) * 0.5, rX, rZ);
      rail.position.set(rMid.x, y + 1.05, rMid.z);
      rail.rotation.y = yaw;
      g.add(rail);
    }
  }

  return g;
}

function buildFloodlightTower(
  m: MaquetteMaterials,
  angle: number,
  state: 'partial' | 'unlit' | 'lit',
): THREE.Group {
  const g = new THREE.Group();
  const base = ellipsePoint(angle, MAQUETTE_RING.outerRx + 5.0, MAQUETTE_RING.outerRz + 5.0);
  g.position.set(base.x, 0, base.z);
  g.lookAt(0, 0, 0);

  const height = state === 'partial' ? 19.5 : 32.5;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.05, height, 6), m.finSlate);
  mast.position.y = height * 0.5;
  mast.castShadow = true;
  g.add(mast);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.9, 6), m.blackMachinery);
  collar.position.y = 3.0;
  g.add(collar);

  if (state !== 'partial') {
    const headFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.8, 0.95), m.bezelDark);
    headFrame.position.set(0, height + 1.2, 1.2);
    headFrame.rotation.x = 0.28;
    headFrame.castShadow = true;
    g.add(headFrame);

    const rearBrace = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.8, 0.36), m.finSlate);
    rearBrace.position.set(0, height + 1.15, 0.62);
    rearBrace.rotation.x = 0.28;
    g.add(rearBrace);

    const lampMat = state === 'lit' ? m.lampOn : m.lampOff;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.25), lampMat);
        lamp.position.set(-2.25 + c * 1.5, height + 0.35 + r * 1.55, 1.72);
        lamp.rotation.x = 0.28;
        g.add(lamp);
      }
    }
  } else {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 0.55), m.yellowMachinery);
    arm.position.set(0, height + 0.4, 0.2);
    g.add(arm);
  }

  return g;
}

function buildCompleteSector(
  m: MaquetteMaterials,
  startAngle: number,
  endAngle: number,
  hasRoof: boolean,
  includeRimLed: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const segs = 10;
  const eps = 0.004;
  const a0 = startAngle - eps;
  const a1 = endAngle + eps;

  const baseGeo = createSectorExtrudeGeometry(
    MAQUETTE_RING.innerRx,
    MAQUETTE_RING.innerRz,
    MAQUETTE_RING.outerRx - 2.1,
    MAQUETTE_RING.outerRz - 2.1,
    a0,
    a1,
    3.4,
    segs,
  );
  const baseMesh = new THREE.Mesh(baseGeo, m.concreteDark);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  g.add(baseMesh);

  const tierCount = 5;
  for (let i = 0; i < tierCount; i += 1) {
    const t = i / tierCount;
    const stepInRx = MAQUETTE_RING.innerRx + t * (MAQUETTE_RING.outerRx - MAQUETTE_RING.innerRx - 3.8);
    const stepInRz = MAQUETTE_RING.innerRz + t * (MAQUETTE_RING.outerRz - MAQUETTE_RING.innerRz - 3.8);
    const stepH = 3.4 + (i + 1) * ((MAQUETTE_RING.bowlTopY - 3.4) / tierCount);
    const tierGeo = createSectorExtrudeGeometry(
      stepInRx,
      stepInRz,
      MAQUETTE_RING.outerRx - 2.1,
      MAQUETTE_RING.outerRz - 2.1,
      a0,
      a1,
      stepH,
      segs,
    );
    const tierMesh = new THREE.Mesh(tierGeo, i % 2 === 0 ? m.concreteMid : m.concreteDark);
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    g.add(tierMesh);
  }

  const facadeGeo = createSectorExtrudeGeometry(
    MAQUETTE_RING.outerRx - 1.9,
    MAQUETTE_RING.outerRz - 1.9,
    MAQUETTE_RING.outerRx,
    MAQUETTE_RING.outerRz,
    a0,
    a1,
    MAQUETTE_RING.facadeTopY,
    segs,
  );
  const facadeMesh = new THREE.Mesh(facadeGeo, m.facadeDark);
  facadeMesh.castShadow = true;
  facadeMesh.receiveShadow = true;
  g.add(facadeMesh);

  const glassGeo = createSectorExtrudeGeometry(
    MAQUETTE_RING.outerRx + 0.08,
    MAQUETTE_RING.outerRz + 0.08,
    MAQUETTE_RING.outerRx + 0.42,
    MAQUETTE_RING.outerRz + 0.42,
    a0,
    a1,
    3.6,
    segs,
  );
  const glassMesh = new THREE.Mesh(glassGeo, m.glassRibbon);
  glassMesh.position.y = 8.4;
  g.add(glassMesh);

  const finCount = 4;
  for (let i = 0; i < finCount; i += 1) {
    const a = startAngle + ((i + 0.5) / finCount) * (endAngle - startAngle);
    const p = ellipsePoint(a, MAQUETTE_RING.outerRx + 0.65, MAQUETTE_RING.outerRz + 0.65);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.98, MAQUETTE_RING.facadeTopY + 1.2, 2.4), m.finSlate);
    fin.position.set(p.x, (MAQUETTE_RING.facadeTopY + 1.2) * 0.5, p.z);
    fin.lookAt(0, (MAQUETTE_RING.facadeTopY + 1.2) * 0.5, 0);
    fin.castShadow = true;
    fin.receiveShadow = true;
    g.add(fin);
  }

  if (hasRoof) {
    const roofGeo = createSectorExtrudeGeometry(
      MAQUETTE_RING.roofInnerRx,
      MAQUETTE_RING.roofInnerRz,
      MAQUETTE_RING.roofOuterRx,
      MAQUETTE_RING.roofOuterRz,
      a0,
      a1,
      1.18,
      segs,
      0.14,
    );
    const roofMesh = new THREE.Mesh(roofGeo, m.roofDeck);
    roofMesh.position.y = MAQUETTE_RING.roofY;
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    g.add(roofMesh);

    // Crisp metallic outer fascia trim ring catching the strong studio rim light
    const fasciaGeo = createSectorExtrudeGeometry(
      MAQUETTE_RING.roofOuterRx - 0.1,
      MAQUETTE_RING.roofOuterRz - 0.1,
      MAQUETTE_RING.roofOuterRx + 0.42,
      MAQUETTE_RING.roofOuterRz + 0.42,
      a0,
      a1,
      0.42,
      segs,
    );
    const fascia = new THREE.Mesh(fasciaGeo, m.roofFasciaTrim);
    fascia.position.y = MAQUETTE_RING.roofY + 0.92;
    g.add(fascia);

    const ribCount = 3;
    for (let i = 0; i < ribCount; i += 1) {
      const a = startAngle + ((i + 0.5) / ribCount) * (endAngle - startAngle);
      const pOut = ellipsePoint(a, MAQUETTE_RING.outerRx - 0.5, MAQUETTE_RING.outerRz - 0.5);
      const pIn = ellipsePoint(a, MAQUETTE_RING.roofInnerRx + 0.8, MAQUETTE_RING.roofInnerRz + 0.8);
      const span = Math.hypot(pOut.x - pIn.x, pOut.z - pIn.z);

      const rib = new THREE.Mesh(new THREE.BoxGeometry(span, 0.72, 0.68), m.roofSteel);
      rib.position.set((pOut.x + pIn.x) * 0.5, MAQUETTE_RING.roofY + 1.32, (pOut.z + pIn.z) * 0.5);
      rib.rotation.y = -Math.atan2(pOut.z - pIn.z, pOut.x - pIn.x);
      rib.castShadow = true;
      g.add(rib);

      const colH = MAQUETTE_RING.roofY - MAQUETTE_RING.facadeTopY + 0.4;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.85, colH, 0.85), m.roofSteel);
      col.position.set(pOut.x, MAQUETTE_RING.facadeTopY + colH * 0.5 - 0.2, pOut.z);
      col.castShadow = true;
      g.add(col);
    }

    if (includeRimLed) {
      const ledGeo = createSectorExtrudeGeometry(
        MAQUETTE_RING.roofInnerRx - 0.2,
        MAQUETTE_RING.roofInnerRz - 0.2,
        MAQUETTE_RING.roofInnerRx + 0.45,
        MAQUETTE_RING.roofInnerRz + 0.45,
        a0,
        a1,
        0.24,
        segs,
      );
      const ledMesh = new THREE.Mesh(ledGeo, m.roofRimLed);
      ledMesh.position.y = MAQUETTE_RING.roofY - 0.14;
      g.add(ledMesh);
    }
  }

  return g;
}

function buildPartialSector(m: MaquetteMaterials, startAngle: number, endAngle: number): THREE.Group {
  const g = new THREE.Group();
  const baseGeo = createSectorExtrudeGeometry(
    MAQUETTE_RING.innerRx,
    MAQUETTE_RING.innerRz,
    MAQUETTE_RING.outerRx,
    MAQUETTE_RING.outerRz,
    startAngle,
    endAngle,
    2.2,
    8,
  );
  const baseMesh = new THREE.Mesh(baseGeo, m.concreteMid);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  g.add(baseMesh);

  for (let i = 0; i < 2; i += 1) {
    const t = (i + 1) / 4;
    const tierGeo = createSectorExtrudeGeometry(
      MAQUETTE_RING.innerRx + t * 13,
      MAQUETTE_RING.innerRz + t * 11,
      MAQUETTE_RING.outerRx - 1.5,
      MAQUETTE_RING.outerRz - 1.5,
      startAngle + 0.02,
      endAngle - 0.02,
      2.2 + (i + 1) * 3.1,
      8,
    );
    const tier = new THREE.Mesh(tierGeo, m.concreteDark);
    tier.castShadow = true;
    tier.receiveShadow = true;
    g.add(tier);
  }

  for (let i = 0; i < 4; i += 1) {
    const a = startAngle + ((i + 0.5) / 4) * (endAngle - startAngle);
    const pOut = ellipsePoint(a, MAQUETTE_RING.outerRx - 1.2, MAQUETTE_RING.outerRz - 1.2);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 16.5, 0.95), m.steelBeam);
    col.position.set(pOut.x, 8.25, pOut.z);
    col.castShadow = true;
    g.add(col);
  }

  return g;
}

function buildFoundationSector(m: MaquetteMaterials, startAngle: number, endAngle: number): THREE.Group {
  const g = new THREE.Group();
  const footingGeo = createSectorExtrudeGeometry(
    MAQUETTE_RING.innerRx + 1.5,
    MAQUETTE_RING.innerRz + 1.5,
    MAQUETTE_RING.outerRx - 0.5,
    MAQUETTE_RING.outerRz - 0.5,
    startAngle + 0.005,
    endAngle - 0.005,
    0.85,
    8,
  );
  const footing = new THREE.Mesh(footingGeo, m.concreteMid);
  footing.receiveShadow = true;
  g.add(footing);

  for (let i = 0; i < 4; i += 1) {
    const a = startAngle + ((i + 0.5) / 4) * (endAngle - startAngle);
    const pOut = ellipsePoint(a, MAQUETTE_RING.outerRx - 2.2, MAQUETTE_RING.outerRz - 2.2);
    const h = 4.2 + (i % 2) * 3.8;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.9), m.concreteLight);
    col.position.set(pOut.x, h * 0.5, pOut.z);
    col.castShadow = true;
    g.add(col);

    const pIn = ellipsePoint(a, MAQUETTE_RING.innerRx + 5.2, MAQUETTE_RING.innerRz + 4.4);
    const colIn = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.8, 0.75), m.steelBeam);
    colIn.position.set(pIn.x, 1.4, pIn.z);
    colIn.castShadow = true;
    g.add(colIn);
  }

  return g;
}

function buildNamingRightsFacade(m: MaquetteMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'naming_rights_led_facade';

  const startAngle = Math.PI * 0.5 - 0.58;
  const endAngle = Math.PI * 0.5 + 0.58;
  const yBottom = 6.2;
  const yTop = 16.0;

  const bezelGeo = createSectorExtrudeGeometry(
    MAQUETTE_RING.outerRx + 0.4,
    MAQUETTE_RING.outerRz + 0.4,
    MAQUETTE_RING.outerRx + 1.95,
    MAQUETTE_RING.outerRz + 1.95,
    startAngle - 0.03,
    endAngle + 0.03,
    yTop - yBottom + 1.3,
    24,
    0.15,
  );
  const bezel = new THREE.Mesh(bezelGeo, m.bezelDark);
  bezel.position.y = yBottom - 0.65;
  bezel.castShadow = true;
  g.add(bezel);

  const panelGeo = createCurvedFacadePanelGeometry(
    MAQUETTE_RING.outerRx + 2.18,
    MAQUETTE_RING.outerRz + 2.18,
    startAngle,
    endAngle,
    yBottom,
    yTop,
    28,
  );
  const panel = new THREE.Mesh(panelGeo, m.ledPanel);
  g.add(panel);

  const washGeo = createSectorExtrudeGeometry(
    MAQUETTE_RING.outerRx + 2.2,
    MAQUETTE_RING.outerRz + 2.2,
    MAQUETTE_RING.outerRx + 3.0,
    MAQUETTE_RING.outerRz + 3.0,
    startAngle - 0.05,
    endAngle + 0.05,
    0.26,
    24,
  );
  const washStrip = new THREE.Mesh(washGeo, m.ledWashLine);
  washStrip.position.y = 0.08;
  g.add(washStrip);

  for (const a of [startAngle + 0.18, Math.PI * 0.5, endAngle - 0.18]) {
    const p = ellipsePoint(a, MAQUETTE_RING.outerRx + 11.5, MAQUETTE_RING.outerRz + 11.5);
    const light = new THREE.PointLight(0x7dd3fc, 28, 38, 1.6);
    light.position.set(p.x, 2.8, p.z);
    g.add(light);
  }

  return g;
}

function buildPlinthAndBoulevard(m: MaquetteMaterials, stage: MaquetteStageSpec): THREE.Group {
  const g = new THREE.Group();
  g.name = 'maquette_plinth_and_streets';

  const lower = new THREE.Mesh(
    createEllipsePrismGeometry(MAQUETTE_RING.plinthRx, MAQUETTE_RING.plinthRz, 1.8, 96, 0.2),
    m.plinthDark,
  );
  lower.position.y = -3.8;
  lower.receiveShadow = true;
  g.add(lower);

  const upper = new THREE.Mesh(
    createEllipsePrismGeometry(MAQUETTE_RING.plinthRx - 2.2, MAQUETTE_RING.plinthRz - 2.0, 1.5, 96, 0.16),
    m.plinthTrim,
  );
  upper.position.y = -1.68;
  upper.receiveShadow = true;
  g.add(upper);

  const deck = new THREE.Mesh(
    createEllipsePrismGeometry(MAQUETTE_RING.plinthRx - 3.6, MAQUETTE_RING.plinthRz - 3.2, 0.08, 96, 0),
    m.plinthDark,
  );
  deck.position.y = -0.04;
  deck.receiveShadow = true;
  g.add(deck);

  const outerSidewalk = new THREE.Mesh(
    createSectorExtrudeGeometry(
      MAQUETTE_RING.roadOuterRx,
      MAQUETTE_RING.roadOuterRz,
      MAQUETTE_RING.plinthRx - 3.8,
      MAQUETTE_RING.plinthRz - 3.4,
      0,
      Math.PI * 2,
      0.24,
      96,
    ),
    m.sidewalkMat,
  );
  outerSidewalk.position.y = 0.02;
  outerSidewalk.receiveShadow = true;
  g.add(outerSidewalk);

  const innerSidewalk = new THREE.Mesh(
    createSectorExtrudeGeometry(
      MAQUETTE_RING.outerRx + 2.0,
      MAQUETTE_RING.outerRz + 2.0,
      MAQUETTE_RING.roadInnerRx,
      MAQUETTE_RING.roadInnerRz,
      0,
      Math.PI * 2,
      0.16,
      96,
    ),
    m.sidewalkMat,
  );
  innerSidewalk.position.y = 0.02;
  innerSidewalk.receiveShadow = true;
  g.add(innerSidewalk);

  const roadRing = new THREE.Mesh(
    createSectorExtrudeGeometry(
      MAQUETTE_RING.roadInnerRx,
      MAQUETTE_RING.roadInnerRz,
      MAQUETTE_RING.roadOuterRx,
      MAQUETTE_RING.roadOuterRz,
      0,
      Math.PI * 2,
      0.12,
      96,
    ),
    m.roadAsphalt,
  );
  roadRing.position.y = 0.02;
  roadRing.receiveShadow = true;
  g.add(roadRing);

  const midRx = (MAQUETTE_RING.roadInnerRx + MAQUETTE_RING.roadOuterRx) * 0.5;
  const midRz = (MAQUETTE_RING.roadInnerRz + MAQUETTE_RING.roadOuterRz) * 0.5;
  const dashCount = 46;
  for (let i = 0; i < dashCount; i += 1) {
    const a = (i / dashCount) * Math.PI * 2;
    const p = ellipsePoint(a, midRx, midRz);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.05, 0.36), m.roadDash);
    dash.position.set(p.x, 0.16, p.z);
    dash.rotation.y = ellipseTangentYaw(a, midRx, midRz, 1);
    g.add(dash);
  }

  const voidFloor = new THREE.Mesh(
    createEllipsePrismGeometry(MAQUETTE_RING.voidRx, MAQUETTE_RING.voidRz, 0.18, 72, 0),
    m.innerVoid,
  );
  voidFloor.position.y = 0.02;
  voidFloor.receiveShadow = true;
  g.add(voidFloor);

  if (stage.id === 'level-5' || stage.id === 'naming-rights') {
    const rimColor = stage.hasNamingRights ? 0x38bdf8 : 0x64748b;
    const rimMat = new THREE.MeshStandardMaterial({
      color: rimColor,
      emissive: rimColor,
      emissiveIntensity: stage.hasNamingRights ? 1.1 : 0.45,
      roughness: 0.35,
      metalness: 0.35,
    });
    const rimGeo = createSectorExtrudeGeometry(
      MAQUETTE_RING.plinthRx - 2.6,
      MAQUETTE_RING.plinthRz - 2.4,
      MAQUETTE_RING.plinthRx - 2.0,
      MAQUETTE_RING.plinthRz - 1.8,
      0,
      Math.PI * 2,
      0.34,
      96,
    );
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = 0.02;
    g.add(rim);
  }

  return g;
}

function buildDistantCitySkyline(m: MaquetteMaterials, count: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'distant_city_elements';
  const rng = createSeededRandom(2027);

  for (let i = 0; i < count; i += 1) {
    const t = i / Math.max(1, count - 1);
    const angle = Math.PI * 1.08 + t * Math.PI * 0.78;
    const distScale = 1.16 + rng() * 0.24;
    const p = ellipsePoint(angle, MAQUETTE_RING.plinthRx * distScale, MAQUETTE_RING.plinthRz * distScale);
    const w = 9 + rng() * 10;
    const d = 9 + rng() * 10;
    const h = 14 + rng() * 32;

    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m.cityTower);
    tower.position.set(p.x, h * 0.5 - 3.8, p.z);
    g.add(tower);
  }

  return g;
}

export function buildMaquetteStage(
  stageId: MaquetteStageId,
  textures: StadiumTextures,
  namingRightsLabel?: string,
): MaquetteHandle {
  const stage = getMaquetteStage(stageId);
  const ownedTextures: THREE.Texture[] = [];
  const mats = createMaterials(textures, ownedTextures, namingRightsLabel);
  const group = new THREE.Group();
  group.name = `stadium_maquette_${stage.id}`;

  const movingCars: MovingCarEntry[] = [];
  const cranePivots: CranePivotEntry[] = [];
  const mixerDrums: THREE.Group[] = [];
  const dustPuffs: DustPuffEntry[] = [];

  group.add(buildPlinthAndBoulevard(mats, stage));
  group.add(buildDistantCitySkyline(mats, stage.cityBlockCount));

  const completeSet = new Set(stage.completeSectors);
  const partialSet = new Set(stage.partialSectors);
  const roofSet = new Set(stage.roofSectors);
  const scaffoldSet = new Set(stage.scaffoldSectors);

  for (let i = 0; i < MAQUETTE_RING.sectorCount; i += 1) {
    const { start, end } = getSectorAngleRange(i);
    if (completeSet.has(i)) {
      group.add(
        buildCompleteSector(
          mats,
          start,
          end,
          roofSet.has(i),
          stage.id === 'level-5' || stage.id === 'naming-rights',
        ),
      );
    } else if (partialSet.has(i)) {
      group.add(buildPartialSector(mats, start, end));
    } else {
      group.add(buildFoundationSector(mats, start, end));
    }

    if (scaffoldSet.has(i)) {
      const levels = stage.id === 'level-4' ? 3 : 4;
      group.add(buildSectorScaffolding(mats, start + 0.03, end - 0.03, levels));
    }
  }

  if (stage.id === 'level-1-2' || stage.id === 'level-3') {
    const mound1 = new THREE.Mesh(new THREE.ConeGeometry(8.5, 4.4, 7), mats.dirtMound);
    mound1.position.set(16, 2.0, 20);
    mound1.scale.set(1.2, 0.72, 0.9);
    mound1.castShadow = true;
    mound1.receiveShadow = true;
    group.add(mound1);

    if (stage.id === 'level-1-2') {
      const mound2 = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.6, 6), mats.dirtMound);
      mound2.position.set(-18, 1.6, 12);
      mound2.scale.set(1.1, 0.65, 1.0);
      mound2.castShadow = true;
      group.add(mound2);
    }
  }

  const cranePlacements: Array<{ x: number; z: number; rot: number; h: number }> = [
    { x: 63, z: 16, rot: 2.35, h: 39 },
    { x: -16, z: 48, rot: -0.78, h: 36 },
  ];
  for (let i = 0; i < stage.craneCount; i += 1) {
    const cfg = cranePlacements[i];
    if (!cfg) continue;
    const { group: crane, jibPivot } = buildTowerCrane(mats, cfg.h, 27);
    crane.position.set(cfg.x, 0, cfg.z);
    jibPivot.rotation.y = cfg.rot;
    cranePivots.push({ pivot: jibPivot, baseRot: cfg.rot, phase: i * 1.9, amp: 0.24 });
    group.add(crane);
  }

  const excavatorPlacements: Array<{ x: number; z: number; rot: number }> = [
    { x: 18, z: 8, rot: -0.9 },
    { x: -10, z: -2, rot: 0.45 },
  ];
  for (let i = 0; i < stage.excavatorCount; i += 1) {
    const cfg = excavatorPlacements[i];
    if (!cfg) continue;
    const exc = buildExcavator(mats);
    exc.position.set(cfg.x, 0.14, cfg.z);
    exc.rotation.y = cfg.rot;
    group.add(exc);
  }

  const truckPlacements: Array<{ x: number; z: number; rot: number }> = [
    { x: 46, z: 34, rot: -0.68 },
    { x: -41, z: 36, rot: 0.52 },
  ];
  for (let i = 0; i < stage.truckCount; i += 1) {
    const cfg = truckPlacements[i];
    if (!cfg) continue;
    const truck = buildDumpTruck(mats);
    truck.position.set(cfg.x, 0.0, cfg.z);
    truck.rotation.y = cfg.rot;
    group.add(truck);
  }

  const mixerPlacements: Array<{ x: number; z: number; rot: number }> = [
    { x: 24, z: 45, rot: 0.18 },
    { x: -58, z: 14, rot: 1.45 },
  ];
  for (let i = 0; i < stage.mixerCount; i += 1) {
    const cfg = mixerPlacements[i];
    if (!cfg) continue;
    const { group: mixer, drumPivot } = buildConcreteMixer(mats);
    mixer.position.set(cfg.x, 0.0, cfg.z);
    mixer.rotation.y = cfg.rot;
    mixerDrums.push(drumPivot);
    group.add(mixer);
  }

  if (stage.barrierCount > 0) {
    for (let i = 0; i < stage.barrierCount; i += 1) {
      const a = 0.06 + (i / Math.max(1, stage.barrierCount)) * Math.PI * 1.1;
      const p = ellipsePoint(a, MAQUETTE_RING.outerRx + 5.6, MAQUETTE_RING.outerRz + 5.6);
      const barrier = buildBarrier(mats, i % 2 === 0);
      barrier.position.set(p.x, 0.0, p.z);
      barrier.rotation.y = ellipseTangentYaw(a, MAQUETTE_RING.outerRx + 5.6, MAQUETTE_RING.outerRz + 5.6);
      group.add(barrier);
    }
  }

  if (stage.hasMaterials) {
    const stacks =
      stage.id === 'level-4'
        ? [{ x: 58, z: -12, r: 0.25, v: 1 }]
        : [
            { x: 34, z: 44, r: 0.4, v: 0 },
            { x: 60, z: -10, r: 1.25, v: 1 },
            { x: -30, z: 44, r: -0.35, v: 2 },
            { x: 2, z: 49, r: 0.08, v: 0 },
          ];
    for (const st of stacks) {
      const mesh = buildMaterialStack(mats, st.v);
      mesh.position.set(st.x, 0.0, st.z);
      mesh.rotation.y = st.r;
      group.add(mesh);
    }
  }

  if (stage.workerCount > 0) {
    const rng = createSeededRandom(stage.id === 'level-1-2' ? 102 : stage.id === 'level-3' ? 303 : 404);
    const workerAnchors: Array<[number, number]> = [
      [36, 36],
      [40, 33],
      [25, 42],
      [12, 44],
      [-6, 46],
      [-24, 42],
      [56, 22],
      [59, 8],
      [22, 16],
      [10, 18],
      [-14, 18],
      [52, -4],
      [-48, 22],
      [4, 41],
    ];
    for (let i = 0; i < Math.min(stage.workerCount, workerAnchors.length); i += 1) {
      const [wx, wz] = workerAnchors[i];
      const w = buildWorker(mats, i % 2 === 0);
      w.position.set(wx + (rng() - 0.5) * 1.6, 0.08, wz + (rng() - 0.5) * 1.6);
      w.rotation.y = rng() * Math.PI * 2;
      group.add(w);
    }
  }

  if (stage.workersOnStructure > 0) {
    const structRng = createSeededRandom(stage.id === 'level-1-2' ? 511 : 622);
    const elevSlots: Array<{ angle: number; rx: number; rz: number; y: number }> =
      stage.id === 'level-1-2'
        ? [
            { angle: 0.4, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 7.7 },
            { angle: 0.9, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 11.5 },
            { angle: 1.5, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 7.7 },
            { angle: 2.1, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 11.5 },
            { angle: 3.1, rx: MAQUETTE_RING.innerRx + 10, rz: MAQUETTE_RING.innerRz + 8, y: 5.3 },
            { angle: 3.6, rx: MAQUETTE_RING.innerRx + 14, rz: MAQUETTE_RING.innerRz + 11, y: 8.5 },
            { angle: 4.5, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 7.7 },
            { angle: 5.4, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 11.5 },
          ]
        : stage.id === 'level-3'
          ? [
              { angle: 0.35, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 11.5 },
              { angle: 1.1, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 7.7 },
              { angle: 1.85, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 11.5 },
              { angle: 2.6, rx: MAQUETTE_RING.innerRx + 14, rz: MAQUETTE_RING.innerRz + 12, y: 16.9 },
              { angle: 3.4, rx: MAQUETTE_RING.roofInnerRx + 8, rz: MAQUETTE_RING.roofInnerRz + 6, y: 24.0 },
              { angle: 4.1, rx: MAQUETTE_RING.roofInnerRx + 8, rz: MAQUETTE_RING.roofInnerRz + 6, y: 24.0 },
              { angle: 5.7, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 7.7 },
            ]
          : [
              { angle: 0.16, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 7.7 },
              { angle: 0.38, rx: MAQUETTE_RING.outerRx + 1.6, rz: MAQUETTE_RING.outerRz + 1.6, y: 11.5 },
              { angle: 0.65, rx: MAQUETTE_RING.roofOuterRx - 2, rz: MAQUETTE_RING.roofOuterRz - 2, y: 24.0 },
            ];

    for (let i = 0; i < Math.min(stage.workersOnStructure, elevSlots.length); i += 1) {
      const slot = elevSlots[i];
      const p = ellipsePoint(slot.angle, slot.rx, slot.rz);
      const w = buildWorker(mats, i % 2 === 1);
      w.position.set(p.x, slot.y, p.z);
      w.rotation.y = structRng() * Math.PI * 2;
      group.add(w);
    }
  }

  if (stage.dustCount > 0) {
    const dustRng = createSeededRandom(8842);
    const dustOrigins: Array<[number, number]> = [
      [16, 20],
      [18, 8],
      [-10, -2],
      [-18, 12],
      [24, 45],
      [46, 34],
    ];
    for (let i = 0; i < stage.dustCount; i += 1) {
      const [ox, oz] = dustOrigins[i % dustOrigins.length];
      const size = 1.05 + dustRng() * 1.25;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 1), mats.dustMat);
      const bx = ox + (dustRng() - 0.5) * 7.5;
      const bz = oz + (dustRng() - 0.5) * 7.5;
      const by = 1.6 + dustRng() * 3.8;
      puff.position.set(bx, by, bz);
      dustPuffs.push({
        mesh: puff,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        phase: dustRng() * Math.PI * 2,
        speed: 0.45 + dustRng() * 0.45,
        driftX: (dustRng() - 0.5) * 3.5,
        driftZ: (dustRng() - 0.5) * 3.5,
        baseScale: 0.8 + dustRng() * 0.55,
      });
      group.add(puff);
    }
  }

  const kioskAngles = [0.22, 0.96, 1.88, 2.75, 3.65, 5.28];
  for (let i = 0; i < Math.min(stage.kioskCount, kioskAngles.length); i += 1) {
    const a = kioskAngles[i];
    const p = ellipsePoint(a, MAQUETTE_RING.roadOuterRx + 4.2, MAQUETTE_RING.roadOuterRz + 4.2);
    const kiosk = buildKiosk(mats);
    kiosk.position.set(p.x, 0.14, p.z);
    kiosk.lookAt(0, 0.14, 0);
    group.add(kiosk);
  }

  const treeRng = createSeededRandom(31415);
  for (let i = 0; i < stage.treeCount; i += 1) {
    const a = (i / stage.treeCount) * Math.PI * 2 + 0.12;
    const tooCloseToKiosk = kioskAngles
      .slice(0, stage.kioskCount)
      .some((ka) => Math.abs(Math.sin((a - ka) * 0.5)) < 0.09);
    if (tooCloseToKiosk) continue;

    const rScale = 0.52 + treeRng() * 0.35;
    const p = ellipsePoint(a, MAQUETTE_RING.roadOuterRx + 4.8 + rScale * 2, MAQUETTE_RING.roadOuterRz + 4.8 + rScale * 2);
    const tree = buildTree(mats, 0.85 + treeRng() * 0.48, i % 2 === 0);
    tree.position.set(p.x, 0.14, p.z);
    group.add(tree);
  }

  for (let i = 0; i < stage.carCount; i += 1) {
    const laneIdx = i % 2;
    const direction: 1 | -1 = laneIdx === 0 ? 1 : -1;
    const laneRx = laneIdx === 0 ? MAQUETTE_RING.roadInnerRx + 2.6 : MAQUETTE_RING.roadOuterRx - 2.6;
    const laneRz = laneIdx === 0 ? MAQUETTE_RING.roadInnerRz + 2.6 : MAQUETTE_RING.roadOuterRz - 2.6;
    const car = buildLowPolyCar(mats, i);
    const baseAngle = (i / stage.carCount) * Math.PI * 2;
    movingCars.push({
      mesh: car,
      baseAngle,
      speed: (0.09 + (i % 3) * 0.018) * direction,
      laneRx,
      laneRz,
      direction,
    });
    group.add(car);
  }

  if (stage.floodlightState !== 'none') {
    const cornerAngles = [0.68, 2.46, 3.82, 5.6];
    cornerAngles.forEach((angle, idx) => {
      const towerState =
        stage.floodlightState === 'lit'
          ? 'lit'
          : idx === 0
            ? 'partial'
            : idx === 3
              ? 'unlit'
              : 'lit';
      group.add(buildFloodlightTower(mats, angle, towerState));
    });
  }

  if (stage.hasNamingRights) {
    group.add(buildNamingRightsFacade(mats));
  }

  const update = (elapsedSec: number) => {
    for (const c of movingCars) {
      const a = c.baseAngle + elapsedSec * c.speed;
      const p = ellipsePoint(a, c.laneRx, c.laneRz);
      c.mesh.position.set(p.x, 0.14, p.z);
      c.mesh.rotation.y = ellipseTangentYaw(a, c.laneRx, c.laneRz, c.direction);
    }

    for (const cr of cranePivots) {
      cr.pivot.rotation.y = cr.baseRot + Math.sin(elapsedSec * 0.22 + cr.phase) * cr.amp;
    }

    for (let i = 0; i < mixerDrums.length; i += 1) {
      mixerDrums[i].rotation.x = elapsedSec * 1.4 + i * 0.9;
    }

    for (const d of dustPuffs) {
      const cycle = ((elapsedSec * d.speed + d.phase) % (Math.PI * 2)) / (Math.PI * 2);
      d.mesh.position.set(
        d.baseX + d.driftX * cycle,
        d.baseY + cycle * 4.2,
        d.baseZ + d.driftZ * cycle,
      );
      const s = d.baseScale * (0.75 + Math.sin(cycle * Math.PI) * 0.55);
      d.mesh.scale.setScalar(s);
    }

    const pulse = 1.4 + Math.sin(elapsedSec * 4.6) * 0.95;
    mats.beaconAmber.emissiveIntensity = pulse;
  };

  update(0);

  return {
    group,
    update,
    dispose: () => {
      const geos = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          geos.add(obj.geometry);
          const list = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of list) materials.add(m);
        }
      });
      geos.forEach((geo) => geo.dispose());
      materials.forEach((mat) => mat.dispose());
      ownedTextures.forEach((t) => t.dispose());
    },
  };
}
