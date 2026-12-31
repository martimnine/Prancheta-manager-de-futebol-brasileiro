import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { isWebGLAvailable } from './PressConference3DStage';

export type StadiumArchetypeId =
  | 'oval_classico'
  | 'caldeirao'
  | 'arena_moderna'
  | 'olimpico_arcos'
  | 'raiz_municipal';

export interface StadiumArchetypeMeta {
  id: StadiumArchetypeId;
  label: string;
  tagline: string;
}

const ARCHETYPE_CATALOG: Record<StadiumArchetypeId, StadiumArchetypeMeta> = {
  oval_classico: {
    id: 'oval_classico',
    label: 'Anel Oval Clássico',
    tagline: 'Arquibancada contínua em anel e marquise curva tradicional.',
  },
  caldeirao: {
    id: 'caldeirao',
    label: 'Caldeirão Retangular',
    tagline: 'Arquibancadas coladas ao gramado com pressão máxima na linha lateral.',
  },
  arena_moderna: {
    id: 'arena_moderna',
    label: 'Arena Moderna',
    tagline: 'Fachada geométrica iluminada, cobertura inclinada e telões nos topos.',
  },
  olimpico_arcos: {
    id: 'olimpico_arcos',
    label: 'Olímpico com Arcos',
    tagline: 'Silhueta monumental marcada por grandes arcos metálicos externos.',
  },
  raiz_municipal: {
    id: 'raiz_municipal',
    label: 'Estádio Raiz',
    tagline: 'Arquibancada central histórica com torres de refletores clássicas.',
  },
};

export const STADIUM_LEVEL_MILESTONES: ReadonlyArray<{
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  summary: string;
}> = [
  { level: 1, title: 'Nível 1 · Raiz', summary: 'Arquibancada central, alambrado e 4 torres de refletor' },
  { level: 2, title: 'Nível 2 · Consolidado', summary: '4 setores completos e cadeiras nas cores do clube' },
  { level: 3, title: 'Nível 3 · Cobertura', summary: 'Marquise metálica lateral e faixa LED perimetral' },
  { level: 4, title: 'Nível 4 · Série A', summary: '2º anel superior, cobertura total e 2 telões LED' },
  { level: 5, title: 'Nível 5 · Templo', summary: 'Camarotes VIP dourados, fachada LED e esplanada iluminada' },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveStadiumArchetype(params: {
  clubId: string;
  clubName: string;
  stadiumName: string;
  stadiumCapacity: number;
  tier?: string;
}): StadiumArchetypeMeta {
  const hay = `${params.clubId} ${params.clubName} ${params.stadiumName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (
    hay.includes('nilton santos') ||
    hay.includes('engenhao') ||
    hay.includes('olimpic') ||
    hay.includes('wembley') ||
    hay.includes('castelao')
  ) {
    return ARCHETYPE_CATALOG.olimpico_arcos;
  }

  if (
    hay.includes('maracana') ||
    hay.includes('morumbi') ||
    hay.includes('mineirao') ||
    hay.includes('beira-rio') ||
    hay.includes('beira rio') ||
    hay.includes('fonte nova') ||
    hay.includes('mane garrincha') ||
    hay.includes('serra dourada') ||
    hay.includes('bernabeu') ||
    hay.includes('camp nou') ||
    hay.includes('san siro') ||
    hay.includes('monumental')
  ) {
    return ARCHETYPE_CATALOG.oval_classico;
  }

  if (
    hay.includes('allianz') ||
    hay.includes('neo quimica') ||
    hay.includes('itaquera') ||
    hay.includes('arena mrv') ||
    hay.includes('arena do gremio') ||
    hay.includes('arena pantanal') ||
    hay.includes('emirates') ||
    hay.includes('etihad') ||
    hay.includes('arena ')
  ) {
    return ARCHETYPE_CATALOG.arena_moderna;
  }

  if (
    hay.includes('vila belmiro') ||
    hay.includes('sao januario') ||
    hay.includes('baixada') ||
    hay.includes('couto pereira') ||
    hay.includes('ilha do retiro') ||
    hay.includes('aflitos') ||
    hay.includes('bombonera') ||
    hay.includes('anfield') ||
    hay.includes('caldeirao')
  ) {
    return ARCHETYPE_CATALOG.caldeirao;
  }

  if (params.stadiumCapacity < 22000 || params.tier === 'pequeno' || params.tier === 'base') {
    return ARCHETYPE_CATALOG.raiz_municipal;
  }

  const pool: StadiumArchetypeId[] =
    params.stadiumCapacity >= 45000
      ? ['oval_classico', 'arena_moderna', 'olimpico_arcos']
      : ['caldeirao', 'arena_moderna', 'oval_classico'];
  const picked = pool[hashString(`${params.clubId}:${params.stadiumName}`) % pool.length];
  return ARCHETYPE_CATALOG[picked];
}

function createPitchCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const stripes = 12;
    const sw = canvas.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1C7B3A' : '#248E45';
      ctx.fillRect(i * sw, 0, sw + 1, canvas.height);
    }

    // Subtle turf texture
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 120; i++) {
      ctx.fillRect((i * 53) % canvas.width, (i * 37) % canvas.height, 14, 2);
    }

    // Pitch chalk lines
    ctx.strokeStyle = 'rgba(244, 246, 242, 0.92)';
    ctx.lineWidth = 4;
    const m = 24;
    const pw = canvas.width - m * 2;
    const ph = canvas.height - m * 2;
    ctx.strokeRect(m, m, pw, ph);

    // Halfway line + center circle
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, m);
    ctx.lineTo(canvas.width / 2, canvas.height - m);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 42, 0, Math.PI * 2);
    ctx.stroke();

    // Center spot
    ctx.fillStyle = '#F4F6F2';
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes (left & right)
    const boxW = 72;
    const boxH = 166;
    const boxY = (canvas.height - boxH) / 2;
    ctx.strokeRect(m, boxY, boxW, boxH);
    ctx.strokeRect(canvas.width - m - boxW, boxY, boxW, boxH);

    // 6-yard boxes
    const smallW = 28;
    const smallH = 80;
    const smallY = (canvas.height - smallH) / 2;
    ctx.strokeRect(m, smallY, smallW, smallH);
    ctx.strokeRect(canvas.width - m - smallW, smallY, smallW, smallH);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createFacadeSignTexture(
  label: string,
  accentHex: string,
  isNamingRights: boolean,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141816';
    ctx.fillRect(0, 0, 512, 96);

    ctx.fillStyle = isNamingRights ? '#E5B869' : accentHex;
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 86, 512, 10);

    ctx.fillStyle = isNamingRights ? '#FFF5D6' : '#F3F5F4';
    ctx.font = '800 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clean = label.replace(/\s*&\s*/g, ' e ').trim().toUpperCase().slice(0, 26);
    ctx.fillText(clean || 'ESTÁDIO DO CLUBE', 256, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScoreboardTexture(clubShortName: string, primaryHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0E1210';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.fillStyle = '#E5B869';
    ctx.font = '700 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(clubShortName.toUpperCase(), 128, 36);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 40px sans-serif';
    ctx.fillText('00:00', 128, 86);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeGroup(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry?.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      std.map?.dispose();
      mat.dispose();
    }
  });
}

function createLowPolyTree(seed: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.065, 0.28, 5),
    new THREE.MeshStandardMaterial({ color: '#5A402E', roughness: 0.9, flatShading: true }),
  );
  trunk.position.y = 0.14;
  trunk.castShadow = true;

  const greens = ['#2C6E3B', '#377E46', '#255B31'];
  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.22 + (seed % 3) * 0.03, 0),
    new THREE.MeshStandardMaterial({
      color: greens[seed % greens.length],
      roughness: 0.85,
      flatShading: true,
    }),
  );
  crown.position.y = 0.38;
  crown.castShadow = true;
  g.add(trunk, crown);
  return g;
}

function createConstructionCrane(): { group: THREE.Group; jibPivot: THREE.Group } {
  const group = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    roughness: 0.45,
    metalness: 0.35,
    flatShading: true,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#2B302D',
    roughness: 0.7,
    flatShading: true,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.45), darkMat);
  base.position.y = 0.08;
  base.castShadow = true;
  group.add(base);

  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), yellowMat);
  mast.position.y = 1.25;
  mast.castShadow = true;
  group.add(mast);

  const jibPivot = new THREE.Group();
  jibPivot.position.set(0, 2.42, 0);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.26), darkMat);
  cab.position.set(0, -0.06, 0);
  jibPivot.add(cab);

  const boom = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.1), yellowMat);
  boom.position.set(0.65, 0.08, 0);
  boom.castShadow = true;
  jibPivot.add(boom);

  const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.2), darkMat);
  counterWeight.position.set(-0.48, 0.06, 0);
  jibPivot.add(counterWeight);

  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 4), darkMat);
  cable.position.set(1.32, -0.38, 0);
  jibPivot.add(cable);

  const load = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.24), yellowMat);
  load.position.set(1.32, -0.84, 0);
  jibPivot.add(load);

  group.add(jibPivot);
  return { group, jibPivot };
}

function createLegendBustMonument(primaryHex: string): THREE.Group {
  const g = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#D9D2C5',
    roughness: 0.65,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F5C451',
    metalness: 0.82,
    roughness: 0.25,
    emissive: '#4D3206',
    emissiveIntensity: 0.25,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.5,
    flatShading: true,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.1, 8), marbleMat);
  plinth.position.y = 0.05;
  const column = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), marbleMat);
  column.position.y = 0.24;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), trimMat);
  trim.position.y = 0.39;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.14, 6), goldMat);
  torso.position.y = 0.48;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), goldMat);
  head.position.y = 0.6;
  head.castShadow = true;

  g.add(plinth, column, trim, torso, head);
  return g;
}

interface BuildStadiumSceneParams {
  archetype: StadiumArchetypeId;
  level: 1 | 2 | 3 | 4 | 5;
  primaryColor: string;
  secondaryColor: string;
  clubShortName: string;
  facadeLabel: string;
  hasNamingRights: boolean;
  underConstruction: boolean;
  hasLegendBust: boolean;
}

function buildLowPolyStadiumGroup(params: BuildStadiumSceneParams): {
  group: THREE.Group;
  cranePivots: THREE.Group[];
} {
  const {
    archetype,
    level,
    primaryColor,
    secondaryColor,
    clubShortName,
    facadeLabel,
    hasNamingRights,
    underConstruction,
    hasLegendBust,
  } = params;

  const root = new THREE.Group();
  const cranePivots: THREE.Group[] = [];

  const primaryCol = new THREE.Color(primaryColor || '#2EA043');
  const secondaryCol = new THREE.Color(secondaryColor || '#E8DFCE');

  // Shared tactile low-poly materials
  const plazaMat = new THREE.MeshStandardMaterial({
    color: '#2B312D',
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const turfPerimeterMat = new THREE.MeshStandardMaterial({
    color: '#194A2A',
    roughness: 0.92,
    flatShading: true,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#575E59',
    roughness: 0.86,
    metalness: 0.06,
    flatShading: true,
  });
  const concreteDarkMat = new THREE.MeshStandardMaterial({
    color: '#343A36',
    roughness: 0.84,
    metalness: 0.12,
    flatShading: true,
  });
  const seatsPrimaryMat = new THREE.MeshStandardMaterial({
    color: primaryCol,
    roughness: 0.68,
    metalness: 0.08,
    flatShading: true,
  });
  const seatsSecondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryCol.clone().lerp(primaryCol, 0.25),
    roughness: 0.72,
    metalness: 0.08,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#DCE2DE',
    roughness: 0.42,
    metalness: 0.38,
    flatShading: true,
  });
  const roofSteelMat = new THREE.MeshStandardMaterial({
    color: '#242A27',
    roughness: 0.45,
    metalness: 0.62,
    flatShading: true,
  });
  const clubGlowMat = new THREE.MeshStandardMaterial({
    color: primaryCol,
    emissive: primaryCol,
    emissiveIntensity: level >= 5 ? 0.95 : 0.62,
    roughness: 0.35,
  });
  const vipGoldMat = new THREE.MeshStandardMaterial({
    color: '#F5C451',
    emissive: '#E5B869',
    emissiveIntensity: 0.58,
    roughness: 0.22,
    metalness: 0.7,
  });

  // 1. Maquete Plinth + Esplanada
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.32, 8.2), concreteDarkMat);
  plinth.position.y = -0.18;
  plinth.receiveShadow = true;
  root.add(plinth);

  const esplanade = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.06, 7.8), plazaMat);
  esplanade.position.y = -0.01;
  esplanade.receiveShadow = true;
  root.add(esplanade);

  // Subtle green surround & main pitch
  const fieldSurround = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.85), turfPerimeterMat);
  fieldSurround.rotation.x = -Math.PI / 2;
  fieldSurround.position.y = 0.025;
  fieldSurround.receiveShadow = true;
  root.add(fieldSurround);

  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.1, 3.35),
    new THREE.MeshStandardMaterial({
      map: createPitchCanvasTexture(),
      roughness: 0.85,
      metalness: 0.03,
    }),
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.032;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);

  // Mini Goals (left & right)
  const postMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.3 });
  for (const sx of [-2.42, 2.42]) {
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.72), postMat);
    crossbar.position.set(sx, 0.24, 0);
    const postA = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), postMat);
    postA.position.set(sx, 0.12, -0.35);
    const postB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), postMat);
    postB.position.set(sx, 0.12, 0.35);
    root.add(crossbar, postA, postB);
  }

  // Helper to build a stepped low-poly stand block along X or Z
  const addRectStand = (opts: {
    length: number;
    depth: number;
    steps: number;
    baseY: number;
    posX: number;
    posZ: number;
    rotY: number;
    hasRoof: boolean;
    hasUpperTier: boolean;
    hasVipBand: boolean;
    isModernFacade: boolean;
  }) => {
    const sg = new THREE.Group();
    sg.position.set(opts.posX, opts.baseY, opts.posZ);
    sg.rotation.y = opts.rotY;

    // Stepped lower bowl (facing -Z in local space, rising toward +Z)
    const stepH = 0.15;
    const stepD = opts.depth / opts.steps;
    for (let s = 0; s < opts.steps; s++) {
      const h = (s + 1) * stepH;
      const z = -opts.depth / 2 + stepD * (s + 0.5);
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(opts.length, h, stepD + 0.01),
        s % 2 === 0 ? seatsPrimaryMat : seatsSecondaryMat,
      );
      riser.position.set(0, h / 2, z);
      riser.castShadow = true;
      riser.receiveShadow = true;
      sg.add(riser);
    }

    const lowerTopY = opts.steps * stepH;
    // Outer backing wall
    const outerH = opts.hasUpperTier ? lowerTopY + 0.85 : lowerTopY + 0.18;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(opts.length, outerH, 0.18),
      opts.isModernFacade ? concreteDarkMat : concreteMat,
    );
    wall.position.set(0, outerH / 2, opts.depth / 2 + 0.08);
    wall.castShadow = true;
    wall.receiveShadow = true;
    sg.add(wall);

    // Level 5 VIP Golden Glass Band between tiers
    if (opts.hasVipBand) {
      const vip = new THREE.Mesh(
        new THREE.BoxGeometry(opts.length - 0.16, 0.16, 0.16),
        vipGoldMat,
      );
      vip.position.set(0, lowerTopY + 0.08, opts.depth / 2 - 0.16);
      sg.add(vip);
    }

    // Level 4+ Upper Tier
    if (opts.hasUpperTier) {
      const upperSteps = 3;
      const uStepH = 0.16;
      const uDepth = opts.depth * 0.72;
      const uStepD = uDepth / upperSteps;
      const startY = lowerTopY + (opts.hasVipBand ? 0.18 : 0.06);
      for (let s = 0; s < upperSteps; s++) {
        const h = (s + 1) * uStepH;
        const z = opts.depth * 0.06 + uStepD * (s + 0.5);
        const riser = new THREE.Mesh(
          new THREE.BoxGeometry(opts.length - 0.08, h, uStepD + 0.01),
          s === 1 ? seatsSecondaryMat : seatsPrimaryMat,
        );
        riser.position.set(0, startY + h / 2, z);
        riser.castShadow = true;
        riser.receiveShadow = true;
        sg.add(riser);
      }
    }

    // Modern exterior club-colored light ribs (Level 4+)
    if (opts.isModernFacade && level >= 4) {
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(opts.length - 0.12, 0.07, 0.06),
        clubGlowMat,
      );
      ledStrip.position.set(0, outerH - 0.16, opts.depth / 2 + 0.18);
      sg.add(ledStrip);
    }

    // Level 3+ Roof / Marquise
    if (opts.hasRoof) {
      const roofY = outerH + 0.14;
      const roofDepth = opts.depth * 1.12;
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(opts.length + 0.08, 0.07, roofDepth),
        roofMat,
      );
      canopy.position.set(0, roofY, 0.08);
      canopy.rotation.x = archetype === 'arena_moderna' ? 0.09 : 0.04;
      canopy.castShadow = true;
      sg.add(canopy);

      // Front fascia lip in club color
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(opts.length + 0.08, 0.055, 0.05),
        level >= 4 ? clubGlowMat : roofSteelMat,
      );
      lip.position.set(0, roofY - 0.04, -roofDepth / 2 + 0.08);
      sg.add(lip);

      // Structural pillars along back
      const pillarCount = Math.max(3, Math.round(opts.length / 1.4));
      for (let p = 0; p < pillarCount; p++) {
        const px = -opts.length / 2 + 0.25 + (p / Math.max(1, pillarCount - 1)) * (opts.length - 0.5);
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, outerH + 0.2, 0.08),
          roofSteelMat,
        );
        pillar.position.set(px, (outerH + 0.2) / 2, opts.depth / 2 + 0.16);
        sg.add(pillar);
      }
    }

    root.add(sg);
  };

  // 2. Build Stadium Bowl by Archetype + Level
  const isOval = archetype === 'oval_classico';
  const isTight = archetype === 'caldeirao';
  const isModern = archetype === 'arena_moderna';
  const isOlimpico = archetype === 'olimpico_arcos';

  if (isOval) {
    // Segmented low-poly oval bowl (16 segments forming a classic Maracanã/Morumbi ring)
    const segCount = level === 1 ? 6 : 16;
    const rx = 3.55;
    const rz = 2.65;
    for (let i = 0; i < segCount; i++) {
      const startOffset = level === 1 ? Math.PI * 0.2 : 0;
      const span = level === 1 ? Math.PI * 0.6 : Math.PI * 2;
      const ang = startOffset + (i / segCount) * span;
      const px = Math.cos(ang) * rx;
      const pz = Math.sin(ang) * rz;
      const segLen = level === 1 ? 1.35 : 1.48;
      const hasRoof = level >= 3 && (level >= 4 || Math.abs(Math.sin(ang)) > 0.45);
      addRectStand({
        length: segLen,
        depth: 0.92,
        steps: level >= 2 ? 4 : 3,
        baseY: 0.02,
        posX: px,
        posZ: pz,
        rotY: -ang + Math.PI / 2,
        hasRoof,
        hasUpperTier: level >= 4,
        hasVipBand: level >= 5,
        isModernFacade: true,
      });
    }
  } else {
    const sideOffsetZ = isTight ? 2.15 : 2.38;
    const endOffsetX = isTight ? 3.18 : 3.45;
    const sideLen = isTight ? 5.6 : 5.4;
    const endLen = isTight ? 3.7 : 3.55;
    const depth = level >= 4 ? 1.05 : 0.88;

    // North Stand (Main Stand — always built from Level 1)
    addRectStand({
      length: sideLen,
      depth,
      steps: level >= 2 ? 4 : 3,
      baseY: 0.02,
      posX: 0,
      posZ: -sideOffsetZ,
      rotY: Math.PI,
      hasRoof: level >= 3 || (archetype === 'raiz_municipal' && level >= 2),
      hasUpperTier: level >= 4,
      hasVipBand: level >= 5,
      isModernFacade: isModern || level >= 4,
    });

    // South Stand (Front Stand — built from Level 2, or small wall at Level 1)
    if (level >= 2) {
      addRectStand({
        length: sideLen,
        depth,
        steps: 4,
        baseY: 0.02,
        posX: 0,
        posZ: sideOffsetZ,
        rotY: 0,
        hasRoof: level >= 3,
        hasUpperTier: level >= 4,
        hasVipBand: level >= 5,
        isModernFacade: isModern || level >= 4,
      });
    } else {
      // Low wall + bench at Level 1
      const lowWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 0.14), concreteMat);
      lowWall.position.set(0, 0.14, sideOffsetZ - 0.15);
      root.add(lowWall);
    }

    // West & East End Stands (Behind Goals — built from Level 2)
    if (level >= 2) {
      for (const sign of [-1, 1]) {
        addRectStand({
          length: endLen,
          depth: depth * 0.9,
          steps: level >= 3 ? 4 : 3,
          baseY: 0.02,
          posX: sign * endOffsetX,
          posZ: 0,
          rotY: sign > 0 ? Math.PI / 2 : -Math.PI / 2,
          hasRoof: level >= 4 || (isModern && level >= 3),
          hasUpperTier: level >= 4 && (isTight || isModern || level >= 5),
          hasVipBand: level >= 5,
          isModernFacade: isModern || level >= 4,
        });
      }
    }

    // Closed Corners for Caldeirão / Arena Moderna at Level 3+
    if ((isTight || isModern || level >= 4) && level >= 3) {
      const cornerH = level >= 4 ? 1.52 : 0.78;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const corner = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, cornerH, 0.95),
            level >= 4 ? concreteDarkMat : concreteMat,
          );
          corner.position.set(sx * (endOffsetX - 0.18), cornerH / 2 + 0.02, sz * (sideOffsetZ - 0.12));
          corner.castShadow = true;
          root.add(corner);

          if (level >= 4) {
            const cLed = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.98), clubGlowMat);
            cLed.position.set(corner.position.x, cornerH - 0.12, corner.position.z);
            root.add(cLed);
          }
        }
      }
    }
  }

  // 3. Signature Olympic Structural Arches (Engenhão / Olímpico archetype, Level 3+)
  if (isOlimpico && level >= 3) {
    const archMat = new THREE.MeshStandardMaterial({
      color: '#E5EAE7',
      roughness: 0.35,
      metalness: 0.65,
      flatShading: true,
    });
    for (const sz of [-2.45, 2.45]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(3.5, 0.085, 6, 20, Math.PI),
        archMat,
      );
      arch.position.set(0, 0.55, sz);
      arch.castShadow = true;
      root.add(arch);
    }
  }

  // 4. Perimeter LED Ad Ribbon around Pitch (Level 3+)
  if (level >= 3) {
    const ledMat = new THREE.MeshBasicMaterial({ color: primaryCol });
    const ledNorth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.09, 0.05), ledMat);
    ledNorth.position.set(0, 0.07, -1.78);
    const ledSouth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.09, 0.05), ledMat);
    ledSouth.position.set(0, 0.07, 1.78);
    root.add(ledNorth, ledSouth);
  }

  // 5. Giant LED Scoreboards (Level 4+)
  if (level >= 4) {
    const sbTex = createScoreboardTexture(clubShortName, `#${primaryCol.getHexString()}`);
    const sbBodyMat = new THREE.MeshStandardMaterial({ color: '#141716', roughness: 0.5 });
    const sbFaceMat = new THREE.MeshBasicMaterial({ map: sbTex });
    for (const sx of [-3.35, 3.35]) {
      const sbGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.12), sbBodyMat);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.48), sbFaceMat);
      face.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      face.position.x = sx > 0 ? -0.076 : 0.076;
      sbGroup.add(body, face);
      sbGroup.position.set(sx, 2.05, 0);
      root.add(sbGroup);
    }
  }

  // 6. Floodlight Towers (classic 4 corner towers at Levels 1-3, or Raiz archetype)
  if (level <= 3 || archetype === 'raiz_municipal') {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#47504B', metalness: 0.55, roughness: 0.5 });
    const lampMat = new THREE.MeshBasicMaterial({ color: '#FFF6DB' });
    const towerH = level >= 3 ? 2.65 : 2.15;
    for (const sx of [-3.85, 3.85]) {
      for (const sz of [-2.85, 2.85]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, towerH, 6), poleMat);
        pole.position.set(sx, towerH / 2, sz);
        pole.castShadow = true;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.12), lampMat);
        head.position.set(sx, towerH + 0.05, sz);
        head.lookAt(0, 0.1, 0);
        root.add(pole, head);
      }
    }
  }

  // 7. Main Entrance Facade Sign (Official Name or Active Naming Rights!)
  const signTex = createFacadeSignTexture(facadeLabel, `#${primaryCol.getHexString()}`, hasNamingRights);
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.46, 0.12),
    [
      concreteDarkMat,
      concreteDarkMat,
      concreteDarkMat,
      concreteDarkMat,
      new THREE.MeshBasicMaterial({ map: signTex }),
      concreteDarkMat,
    ],
  );
  const signZ = isOval ? 3.22 : 3.05;
  const signY = level >= 4 ? 1.82 : level >= 2 ? 0.96 : 0.42;
  signBoard.position.set(0, signY, signZ);
  signBoard.castShadow = true;
  root.add(signBoard);

  // 8. Legend Bust Monument on Front Esplanade (when club has consecrated legend!)
  if (hasLegendBust) {
    const monument = createLegendBustMonument(`#${primaryCol.getHexString()}`);
    monument.position.set(0, 0.02, 3.52);
    root.add(monument);
  }

  // 9. Low-Poly Trees around the Maquete Corners
  const treeCoords: Array<[number, number, number]> = [
    [-4.6, -3.3, 1],
    [-4.2, -3.5, 2],
    [4.6, -3.2, 3],
    [4.5, 3.3, 4],
    [-4.5, 3.3, 5],
    [-3.8, 3.5, 6],
  ];
  for (const [tx, tz, seed] of treeCoords) {
    const tree = createLowPolyTree(seed);
    tree.position.set(tx, 0.02, tz);
    root.add(tree);
  }

  // 10. Active Construction Cranes + Safety Barriers when Stadium Work is in progress!
  if (underConstruction) {
    const craneA = createConstructionCrane();
    craneA.group.position.set(-4.35, 0.02, -0.4);
    craneA.jibPivot.rotation.y = 0.4;
    root.add(craneA.group);
    cranePivots.push(craneA.jibPivot);

    const craneB = createConstructionCrane();
    craneB.group.position.set(4.35, 0.02, 0.9);
    craneB.jibPivot.rotation.y = -2.3;
    root.add(craneB.group);
    cranePivots.push(craneB.jibPivot);

    const barrierMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      roughness: 0.6,
      flatShading: true,
    });
    for (let i = 0; i < 4; i++) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), barrierMat);
      barrier.position.set(-1.9 + i * 0.52, 0.09, 3.45);
      root.add(barrier);
    }
  }

  return { group: root, cranePivots };
}

export interface Stadium3DPreviewProps {
  clubId: string;
  clubName: string;
  clubShortName: string;
  stadiumName: string;
  displayStadiumName: string;
  stadiumCapacity: number;
  stadiumLevel: number;
  clubPrimary: string;
  clubSecondary: string;
  tier?: string;
  hasNamingRights?: boolean;
  underConstruction?: boolean;
  workRemainingDays?: number;
  workDurationDays?: number;
  hasLegendBust?: boolean;
  economyMode?: boolean;
  reduceMotion?: boolean;
  nextUpgradeCostLabel?: string | null;
  canAffordUpgrade?: boolean;
  onUpgradeStadium?: () => void;
}

export function Stadium3DPreview({
  clubId,
  clubName,
  clubShortName,
  stadiumName,
  displayStadiumName,
  stadiumCapacity,
  stadiumLevel,
  clubPrimary,
  clubSecondary,
  tier,
  hasNamingRights = false,
  underConstruction = false,
  workRemainingDays = 0,
  workDurationDays = 14,
  hasLegendBust = false,
  economyMode = false,
  reduceMotion = false,
  nextUpgradeCostLabel,
  canAffordUpgrade = false,
  onUpgradeStadium,
}: Stadium3DPreviewProps) {
  const safeCurrentLevel = Math.max(1, Math.min(5, Math.round(stadiumLevel))) as 1 | 2 | 3 | 4 | 5;
  const [previewLevel, setPreviewLevel] = useState<1 | 2 | 3 | 4 | 5>(safeCurrentLevel);
  const [lightingMode, setLightingMode] = useState<'night' | 'dusk'>('night');
  const [webglFailed, setWebglFailed] = useState(false);
  const [manualLoad3D, setManualLoad3D] = useState(!economyMode);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef<number>(0.68);
  const pitchRef = useRef<number>(0.44);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    setPreviewLevel(safeCurrentLevel);
  }, [safeCurrentLevel, clubId]);

  const archetype = useMemo(
    () =>
      resolveStadiumArchetype({
        clubId,
        clubName,
        stadiumName,
        stadiumCapacity,
        tier,
      }),
    [clubId, clubName, stadiumName, stadiumCapacity, tier],
  );

  const isPreviewingOtherLevel = previewLevel !== safeCurrentLevel;
  const workProgressPct =
    underConstruction && workDurationDays > 0
      ? Math.max(5, Math.min(98, Math.round(((workDurationDays - workRemainingDays) / workDurationDays) * 100)))
      : 0;

  useEffect(() => {
    if (!manualLoad3D) return;
    const container = containerRef.current;
    if (!container) return;
    if (!isWebGLAvailable()) {
      setWebglFailed(true);
      return;
    }

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = lightingMode === 'dusk' ? 1.18 : 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = lightingMode === 'dusk' ? '#1E1A22' : '#0F1417';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.032);

    const initialW = container.clientWidth || 560;
    const initialH = container.clientHeight || 300;
    const camera = new THREE.PerspectiveCamera(36, initialW / Math.max(1, initialH), 0.1, 80);
    renderer.setSize(initialW, initialH, false);

    // 3-Point Architectural Maquete Lighting (warm key + cool fill + club accent rim)
    const hemi = new THREE.HemisphereLight(
      lightingMode === 'dusk' ? '#FFD7A8' : '#DCEEFF',
      '#18201B',
      lightingMode === 'dusk' ? 0.95 : 0.85,
    );
    scene.add(hemi);

    const keyDir = new THREE.DirectionalLight(
      lightingMode === 'dusk' ? '#FFBE78' : '#FFF3D6',
      lightingMode === 'dusk' ? 2.6 : 2.3,
    );
    keyDir.position.set(7.5, 9.5, 6.5);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.near = 1;
    keyDir.shadow.camera.far = 28;
    keyDir.shadow.camera.left = -7.5;
    keyDir.shadow.camera.right = 7.5;
    keyDir.shadow.camera.top = 7.5;
    keyDir.shadow.camera.bottom = -7.5;
    keyDir.shadow.bias = -0.0005;
    scene.add(keyDir);

    const coolFill = new THREE.DirectionalLight(
      lightingMode === 'dusk' ? '#93C5FD' : '#8AD0FF',
      0.95,
    );
    coolFill.position.set(-8, 5.5, -6);
    scene.add(coolFill);

    const clubRim = new THREE.PointLight(new THREE.Color(clubPrimary || '#2EA043'), 12, 16);
    clubRim.position.set(0, 3.2, 5.2);
    scene.add(clubRim);

    const { group: stadiumGroup, cranePivots } = buildLowPolyStadiumGroup({
      archetype: archetype.id,
      level: previewLevel,
      primaryColor: clubPrimary,
      secondaryColor: clubSecondary,
      clubShortName,
      facadeLabel: displayStadiumName,
      hasNamingRights,
      underConstruction: underConstruction && !isPreviewingOtherLevel,
      hasLegendBust,
    });
    scene.add(stadiumGroup);

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    const timer = new THREE.Timer();
    let rafId = 0;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      timer.update();
      const dt = Math.min(0.05, Math.max(0, timer.getDelta()));

      if (!dragRef.current.active && !reduceMotion) {
        yawRef.current += dt * 0.22;
      }
      for (let i = 0; i < cranePivots.length; i++) {
        cranePivots[i].rotation.y += Math.sin(performance.now() * 0.0007 + i * 2) * dt * 0.25;
      }

      const dist = 12.2;
      const yaw = yawRef.current;
      const pitch = pitchRef.current;
      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 0.5,
        Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      camera.lookAt(0, 0.55, 0);
      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      disposeGroup(stadiumGroup);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    archetype.id,
    clubPrimary,
    clubSecondary,
    clubShortName,
    displayStadiumName,
    hasLegendBust,
    hasNamingRights,
    isPreviewingOtherLevel,
    lightingMode,
    manualLoad3D,
    previewLevel,
    reduceMotion,
    underConstruction,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    yawRef.current -= dx * 0.009;
    pitchRef.current = Math.max(0.22, Math.min(0.95, pitchRef.current + dy * 0.006));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <section
      aria-label="Maquete 3D do Estádio"
      className="p-surface overflow-hidden rounded-[4px] border border-white/[0.08]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Coluna Esquerda (~62%): Viewport 3D Low-Poly Interativo */}
        <div className="relative flex flex-col border-b border-white/[0.08] bg-[#0F1417] lg:col-span-7 lg:border-r lg:border-b-0">
          {/* Topo sobreposto discreto */}
          <div className="pointer-events-none absolute top-2.5 right-2.5 left-2.5 z-10 flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-[2px] border border-white/15 border-l-[3px] border-l-[#2EA043] bg-[#141716]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
              <span>MAQUETE 3D · {archetype.label}</span>
            </div>

            <div className="pointer-events-auto flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLightingMode((m) => (m === 'night' ? 'dusk' : 'night'))}
                className="focus-ring rounded-[2px] border border-white/15 bg-[#141716]/90 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E5B869] backdrop-blur-sm transition-colors hover:border-[#E5B869]/60 hover:text-white"
              >
                {lightingMode === 'night' ? 'Noite de Jogo' : 'Crepúsculo'}
              </button>
            </div>
          </div>

          {/* Canvas 3D */}
          {!manualLoad3D ? (
            <div className="flex h-[280px] flex-col items-center justify-center gap-2.5 bg-[#121614] p-6 text-center sm:h-[320px]">
              <div className="font-display text-lg font-extrabold uppercase text-white">
                {displayStadiumName}
              </div>
              <p className="max-w-xs text-xs text-[#9EA6A0]">
                Modo leve ativo para economizar bateria. Clique abaixo se quiser renderizar a maquete 3D.
              </p>
              <button
                type="button"
                onClick={() => setManualLoad3D(true)}
                className="focus-ring rounded-[2px] border border-[#2EA043]/50 bg-[#2EA043]/15 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4ADE80] hover:bg-[#2EA043] hover:text-white"
              >
                Carregar Maquete 3D
              </button>
            </div>
          ) : webglFailed ? (
            <div className="flex h-[280px] flex-col items-center justify-center gap-1.5 bg-[#121614] p-6 text-center sm:h-[320px]">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                {archetype.label}
              </span>
              <div className="font-display text-xl font-extrabold uppercase text-white">
                {displayStadiumName}
              </div>
              <span className="text-xs tabular-nums text-[#9EA6A0]">
                Nível {safeCurrentLevel}/5 · {stadiumCapacity.toLocaleString('pt-BR')} lugares
              </span>
            </div>
          ) : (
            <div
              ref={containerRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              role="img"
              aria-label={`Maquete 3D do estádio ${displayStadiumName}, nível ${previewLevel} de 5`}
              className="h-[280px] w-full cursor-grab touch-none select-none active:cursor-grabbing sm:h-[320px]"
            />
          )}

          {/* Barra inferior do Viewport: Seletor de Prévia Nv. 1..5 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#141716] px-3 py-2 text-[10px]">
            <span className="font-semibold uppercase tracking-[0.1em] text-[#9EA6A0]">
              {isPreviewingOtherLevel
                ? `Prévia arquitetônica · Nível ${previewLevel}`
                : 'Arraste para girar 360°'}
            </span>
            <div className="flex items-center gap-1" role="group" aria-label="Prévia por nível do estádio">
              {([1, 2, 3, 4, 5] as const).map((lvl) => {
                const isSelected = previewLevel === lvl;
                const isCurrent = safeCurrentLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setPreviewLevel(lvl)}
                    className={`focus-ring rounded-[2px] border px-2 py-0.5 font-bold uppercase tracking-wider tabular-nums transition-colors ${
                      isSelected
                        ? 'border-[#E5B869] bg-[#E5B869]/20 text-[#FDE68A]'
                        : isCurrent
                          ? 'border-[#2EA043]/50 bg-[#2EA043]/15 text-[#4ADE80]'
                          : 'border-white/[0.1] bg-white/[0.03] text-[#9EA6A0] hover:border-white/25 hover:text-white'
                    }`}
                    title={isCurrent ? `Nível atual (${lvl})` : `Pré-visualizar Nível ${lvl}`}
                  >
                    Nv.{lvl}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Coluna Direita (~38%): Ficha Arquitetônica + Obras + Evolução */}
        <div className="flex flex-col justify-between gap-3.5 bg-[#171B18] p-4 lg:col-span-5">
          <div className="space-y-3">
            <div className="border-b border-white/[0.08] pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                  CASA DO CLUBE · PATRIMÔNIO
                </span>
                {underConstruction ? (
                  <span className="rounded-[2px] border border-[#F59E0B]/40 border-l-[3px] border-l-[#F59E0B] bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#FDE68A]">
                    EM OBRA · {workRemainingDays}D
                  </span>
                ) : (
                  <span className="rounded-[2px] border border-[#2EA043]/40 border-l-[3px] border-l-[#2EA043] bg-[#2EA043]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#4ADE80]">
                    NÍVEL {safeCurrentLevel}/5
                  </span>
                )}
              </div>

              <h3 className="font-display mt-1 text-xl font-extrabold uppercase leading-tight text-white">
                {displayStadiumName}
              </h3>
              <p className="mt-1 text-xs leading-snug text-[#9EA6A0]">
                {archetype.tagline}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs tabular-nums">
                <span className="text-[#CBD5E1]">
                  Capacidade:{' '}
                  <strong className="font-bold text-white">
                    {stadiumCapacity.toLocaleString('pt-BR')}
                  </strong>
                </span>
                {hasNamingRights && (
                  <span className="rounded-[2px] border border-[#E5B869]/35 bg-[#E5B869]/12 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    Naming Rights na fachada
                  </span>
                )}
                {hasLegendBust && (
                  <span className="rounded-[2px] border border-[#6CC4F5]/35 bg-[#6CC4F5]/12 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]">
                    Busto da Lenda na esplanada
                  </span>
                )}
              </div>
            </div>

            {/* Barra de Progresso quando houver Obra em Andamento */}
            {underConstruction && (
              <div className="rounded-[2px] border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-2.5 text-xs">
                <div className="flex items-center justify-between font-bold text-[#FDE68A] tabular-nums">
                  <span>Ampliação estrutural em andamento</span>
                  <span>{workProgressPct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-black/40">
                  <div
                    className="h-full bg-[#F59E0B] transition-all"
                    style={{ width: `${workProgressPct}%` }}
                  />
                </div>
                <div className="mt-1 text-[11px] text-[#E5D3B3]">
                  Guindastes ativos no setor · entrega prevista em {workRemainingDays} dia(s).
                </div>
              </div>
            )}

            {/* Linha do Tempo Estrutural (Níveis 1 a 5) */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/55">
                Evolução Arquitetônica
              </div>
              <ul className="divide-y divide-white/[0.06] border-t border-b border-white/[0.07] text-[11px]">
                {STADIUM_LEVEL_MILESTONES.map((item) => {
                  const built = item.level <= safeCurrentLevel;
                  const isPreviewed = item.level === previewLevel;
                  return (
                    <li key={item.level}>
                      <button
                        type="button"
                        onClick={() => setPreviewLevel(item.level)}
                        className={`focus-ring flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left transition-colors ${
                          isPreviewed
                            ? 'bg-white/[0.07] text-white'
                            : 'text-[#9EA6A0] hover:bg-white/[0.04] hover:text-white'
                        }`}
                      >
                        <span className="min-w-0 truncate">
                          <strong className={built ? 'text-[#4ADE80]' : 'text-[#E5B869]'}>
                            {built ? '●' : '○'}
                          </strong>{' '}
                          <span className="font-semibold text-white">{item.title}</span> — {item.summary}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* CTA de Expansão Direto */}
          {onUpgradeStadium && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {safeCurrentLevel < 5 && !underConstruction ? (
                <>
                  <button
                    type="button"
                    disabled={!canAffordUpgrade}
                    onClick={onUpgradeStadium}
                    className="focus-ring flex-1 rounded-[2px] bg-[#E5B869] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-[#111412] transition-colors hover:bg-[#F5C451] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Ampliar para Nível {safeCurrentLevel + 1} ({nextUpgradeCostLabel})
                  </button>
                  {previewLevel !== ((safeCurrentLevel + 1) as 1 | 2 | 3 | 4 | 5) && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewLevel((safeCurrentLevel + 1) as 1 | 2 | 3 | 4 | 5)
                      }
                      className="focus-ring rounded-[2px] border border-white/20 bg-white/[0.04] px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider text-[#F3F5F4] hover:bg-white/10"
                    >
                      Ver Nv.{safeCurrentLevel + 1}
                    </button>
                  )}
                </>
              ) : safeCurrentLevel >= 5 ? (
                <div className="w-full rounded-[2px] border border-[#2EA043]/35 bg-[#2EA043]/12 px-3 py-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#4ADE80]">
                  Estádio no Nível Máximo · Templo Consagrado
                </div>
              ) : (
                <div className="w-full rounded-[2px] border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-3 py-2 text-center text-[11px] font-bold uppercase tracking-wider tabular-nums text-[#FDE68A]">
                  Obra em andamento · {workRemainingDays} dia(s) para inauguração
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
