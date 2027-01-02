import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { resolvePlayer3DAppearance } from '../../game/playerAppearance';
import {
  applyPlayerAppearanceToGltf,
  isWebGLAvailable,
  normalizeGltfModel,
  resolveCharacterStyle,
  type Player3DAppearanceOptions,
  type ResolvedCharacterStyle,
} from './PressConference3DStage';
import {
  applyStudioEnvironment,
  getTurfPbrMaps,
  isCachedStylizedTexture,
} from '../../3d/stylizedPbrTextures';

const PLAYER_MODEL_URL = '/assets/models/player_3d.glb';
let cachedPlayerModelPromise: Promise<GLTF> | null = null;
const cachedTemplateGeometries = new WeakSet<THREE.BufferGeometry>();
const cachedTemplateTextures = new WeakSet<THREE.Texture>();

function registerCachedGltfAssets(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) {
      cachedTemplateGeometries.add(obj.geometry);
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) cachedTemplateTextures.add(std.map);
      if (std.roughnessMap) cachedTemplateTextures.add(std.roughnessMap);
      if (std.bumpMap) cachedTemplateTextures.add(std.bumpMap);
      if (std.normalMap) cachedTemplateTextures.add(std.normalMap);
      if (std.emissiveMap) cachedTemplateTextures.add(std.emissiveMap);
    }
  });
}

function disposeHighlightScene(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry && !cachedTemplateGeometries.has(obj.geometry)) {
      obj.geometry.dispose();
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (
        std.map &&
        !cachedTemplateTextures.has(std.map) &&
        !isCachedStylizedTexture(std.map) &&
        !std.map.userData?.__cachedTattooTexture
      ) {
        std.map.dispose();
      }
      if (std.roughnessMap && !cachedTemplateTextures.has(std.roughnessMap) && !isCachedStylizedTexture(std.roughnessMap)) {
        std.roughnessMap.dispose();
      }
      if (std.bumpMap && !cachedTemplateTextures.has(std.bumpMap) && !isCachedStylizedTexture(std.bumpMap)) {
        std.bumpMap.dispose();
      }
      if (std.normalMap && !cachedTemplateTextures.has(std.normalMap) && !isCachedStylizedTexture(std.normalMap)) {
        std.normalMap.dispose();
      }
      if (std.emissiveMap && !cachedTemplateTextures.has(std.emissiveMap) && !isCachedStylizedTexture(std.emissiveMap)) {
        std.emissiveMap.dispose();
      }
      mat.dispose();
    }
  });
}

export function preloadMatchHighlightPlayerModel(): Promise<GLTF> {
  if (!cachedPlayerModelPromise) {
    const loader = new GLTFLoader();
    cachedPlayerModelPromise = new Promise<GLTF>((resolve, reject) => {
      loader.load(
        PLAYER_MODEL_URL,
        (gltf) => {
          registerCachedGltfAssets(gltf.scene);
          resolve(gltf);
        },
        undefined,
        (err) => {
          cachedPlayerModelPromise = null;
          reject(err);
        },
      );
    });
  }
  return cachedPlayerModelPromise;
}

export type MatchHighlight3DKind = 'goal' | 'penalty' | 'chance' | 'sub';

export interface MatchHighlight3DData {
  id: string;
  kind: MatchHighlight3DKind;
  minute: number;
  clubShortName: string;
  clubPrimary: string;
  clubSecondary: string;
  primaryPlayerName: string;
  secondaryPlayerName?: string;
  subtitle: string;
}

export interface MatchHighlight3DStageProps {
  highlight: MatchHighlight3DData;
  durationMs?: number;
  onFinish: () => void;
}

const DEFAULT_DURATION_MS = 2800;

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

interface AnimatedActor {
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  currentAction: THREE.AnimationAction | null;
  currentClipName: string | null;
}

function cloneActorWithUniqueMaterials(source: THREE.Object3D): THREE.Object3D {
  const cloned = SkeletonUtils.clone(source);
  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material) {
      obj.material = Array.isArray(obj.material)
        ? obj.material.map((m) => m.clone())
        : obj.material.clone();
    }
  });
  return cloned;
}

function createAnimatedActor(
  model: THREE.Object3D,
  clips: THREE.AnimationClip[],
): AnimatedActor {
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const clip of clips) {
    if (!clip?.name) continue;
    actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
  }
  return {
    mixer,
    actions,
    currentAction: null,
    currentClipName: null,
  };
}

function findActorAction(
  actor: AnimatedActor,
  clipName: string,
): THREE.AnimationAction | null {
  const key = clipName.toLowerCase();
  const exact = actor.actions.get(key);
  if (exact) return exact;
  for (const [name, action] of actor.actions.entries()) {
    if (name.includes(key)) return action;
  }
  return null;
}

function playActorClip(
  actor: AnimatedActor | null,
  clipName: string,
  options?: { fadeSec?: number; loopOnce?: boolean; timeScale?: number },
): boolean {
  if (!actor) return false;
  const key = clipName.toLowerCase();
  if (actor.currentClipName === key) return true;

  const nextAction = findActorAction(actor, clipName);
  if (!nextAction) return false;

  const fadeSec = options?.fadeSec ?? 0.2;
  const timeScale = options?.timeScale ?? 1.0;

  nextAction.reset();
  nextAction.setEffectiveTimeScale(timeScale);
  nextAction.setEffectiveWeight(1);
  if (options?.loopOnce) {
    nextAction.setLoop(THREE.LoopOnce, 1);
    nextAction.clampWhenFinished = true;
  } else {
    nextAction.setLoop(THREE.LoopRepeat, Infinity);
    nextAction.clampWhenFinished = false;
  }
  nextAction.play();

  if (actor.currentAction && actor.currentAction !== nextAction) {
    actor.currentAction.crossFadeTo(nextAction, fadeSec, true);
  }

  actor.currentAction = nextAction;
  actor.currentClipName = key;
  return true;
}

function buildHighlightPlayerAppearance(
  seedId: string,
  playerName: string,
  clubSecondary: string,
  isGoalkeeper: boolean,
): { style: ResolvedCharacterStyle; options: Player3DAppearanceOptions } {
  const appearance = resolvePlayer3DAppearance({
    id: seedId,
    name: playerName || 'Jogador',
    position: isGoalkeeper ? 'GK' : 'ST',
  });

  const extended = appearance as typeof appearance & {
    tattooStyle?: string;
    tattooSeed?: number;
    heightScale?: number;
  };

  const rawFaceShape = String(appearance.faceShape);
  const safeFaceShape: 'oval' | 'quadrado' | 'afilado' =
    rawFaceShape === 'quadrado' || rawFaceShape === 'largo'
      ? 'quadrado'
      : rawFaceShape === 'afilado'
        ? 'afilado'
        : 'oval';

  const style = resolveCharacterStyle(seedId, {
    skinTone: appearance.skinTone,
    faceShape: safeFaceShape,
    hairColor: appearance.hairColor,
    eyeColor: appearance.eyeColor,
    faceWidth: appearance.faceWidth,
    headHeight: appearance.headHeight,
    shoulderWidth: appearance.shoulderWidth,
    outfit: 'camisa',
  });

  return {
    style,
    options: {
      clubSecondary,
      isGoalkeeper,
      hairStyleOverride: String(appearance.hairStyle),
      beardStyleOverride: String(appearance.beardStyle),
      faceShapeOverride: String(appearance.faceShape),
      heightScale: extended.heightScale,
      tattooStyle: extended.tattooStyle,
      tattooSeed: extended.tattooSeed,
    },
  };
}

function createPitchTexture(kind: MatchHighlight3DKind): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const stripes = 10;
    const stripeH = canvas.height / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#157235' : '#1B8640';
      ctx.fillRect(0, i * stripeH, canvas.width, stripeH + 1);
    }

    // Subtle grass grain
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < 140; i++) {
      const gx = (i * 73) % canvas.width;
      const gy = (i * 137) % canvas.height;
      ctx.fillRect(gx, gy, 18, 2);
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;

    if (kind === 'sub') {
      // Touchline + technical area box
      ctx.beginPath();
      ctx.moveTo(0, 340);
      ctx.lineTo(512, 340);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.setLineDash([12, 10]);
      ctx.strokeRect(140, 360, 232, 95);
      ctx.setLineDash([]);
    } else {
      // Goal line, penalty box, six-yard box & penalty spot
      ctx.beginPath();
      ctx.moveTo(20, 74);
      ctx.lineTo(492, 74);
      ctx.stroke();

      // Penalty area
      ctx.strokeRect(72, 74, 368, 235);
      // Six-yard box
      ctx.strokeRect(166, 74, 180, 92);

      // Penalty spot
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(256, 236, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Penalty arc
      ctx.beginPath();
      ctx.arc(256, 236, 92, 0.28 * Math.PI, 0.72 * Math.PI);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(235, 245, 255, 0.65)';
    ctx.lineWidth = 2.2;
    const step = 16;
    for (let x = 0; x <= 256; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y <= 256; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  return tex;
}

function createBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#111827';
    const spots = [
      [24, 28, 14],
      [92, 24, 15],
      [60, 64, 17],
      [22, 98, 14],
      [102, 94, 15],
    ];
    for (const [cx, cy, r] of spots) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSubBoardTexture(
  inName: string,
  outName: string,
  minute: number,
  clubShortName: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Dark LED chassis
    ctx.fillStyle = '#070B12';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle LED scanline grid
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 512, 2);
    }

    // Outer frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 240);

    // Header bar
    ctx.fillStyle = '#111C2E';
    ctx.fillRect(16, 16, 480, 44);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 20px monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(`4º ÁRBITRO · ${clubShortName.toUpperCase()}`, 28, 38);
    ctx.fillStyle = '#FFC53D';
    ctx.textAlign = 'right';
    ctx.fillText(`${minute}'`, 484, 38);
    ctx.textAlign = 'left';

    // IN player (Green LED)
    ctx.fillStyle = '#052E16';
    ctx.fillRect(24, 76, 464, 72);
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 76, 464, 72);

    ctx.fillStyle = '#4ADE80';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('↑', 40, 113);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(inName.slice(0, 18).toUpperCase(), 78, 113);

    // OUT player (Red LED)
    ctx.fillStyle = '#2B0B0E';
    ctx.fillRect(24, 162, 464, 72);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 162, 464, 72);

    ctx.fillStyle = '#F87171';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('↓', 40, 199);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText((outName || 'TITULAR').slice(0, 18).toUpperCase(), 78, 199);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildLowPolyGoal(): { group: THREE.Group; backNet: THREE.Mesh } {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: '#F1F5F9',
    roughness: 0.35,
    metalness: 0.4,
  });

  const width = 5.4;
  const height = 2.3;
  const depth = 1.65;
  const postRadius = 0.065;

  const leftPost = new THREE.Mesh(
    new THREE.CylinderGeometry(postRadius, postRadius, height, 10),
    postMat,
  );
  leftPost.position.set(-width / 2, height / 2, 0);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(
    new THREE.CylinderGeometry(postRadius, postRadius, height, 10),
    postMat,
  );
  rightPost.position.set(width / 2, height / 2, 0);
  rightPost.castShadow = true;

  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(postRadius, postRadius, width + postRadius * 2, 10),
    postMat,
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, height, 0);
  crossbar.castShadow = true;

  // Back support stanchions
  const strutMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    roughness: 0.45,
    metalness: 0.35,
  });
  for (const side of [-1, 1]) {
    const topStrut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, depth, 8),
      strutMat,
    );
    topStrut.rotation.x = Math.PI / 2;
    topStrut.position.set((side * width) / 2, height, -depth / 2);
    group.add(topStrut);

    const backStrut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, height, 8),
      strutMat,
    );
    backStrut.position.set((side * width) / 2, height / 2, -depth);
    group.add(backStrut);
  }

  // Netting
  const netTex = createNetTexture();
  const netMat = new THREE.MeshBasicMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 10, 6), netMat);
  backNet.position.set(0, height / 2, -depth);

  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), netMat);
  topNet.rotation.x = Math.PI / 2;
  topNet.position.set(0, height, -depth / 2);

  const leftNet = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), netMat);
  leftNet.rotation.y = Math.PI / 2;
  leftNet.position.set(-width / 2, height / 2, -depth / 2);

  const rightNet = new THREE.Mesh(new THREE.PlaneGeometry(depth, height), netMat);
  rightNet.rotation.y = Math.PI / 2;
  rightNet.position.set(width / 2, height / 2, -depth / 2);

  group.add(leftPost, rightPost, crossbar, backNet, topNet, leftNet, rightNet);
  return { group, backNet };
}

function buildFallbackLowPolyPlayer(primaryHex: string, secondaryHex: string): THREE.Group {
  const g = new THREE.Group();
  const jerseyMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.72 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: secondaryHex, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#D49B72', roughness: 0.75 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.24), jerseyMat);
  torso.position.y = 1.12;
  torso.castShadow = true;

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), skinMat);
  head.position.y = 1.58;
  head.castShadow = true;

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.23), shortsMat);
  shorts.position.y = 0.72;
  shorts.castShadow = true;

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.15), skinMat);
  legL.position.set(-0.12, 0.3, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.15), skinMat);
  legR.position.set(0.12, 0.3, 0);

  g.add(torso, head, shorts, legL, legR);
  return g;
}

function buildStadiumBackdrop(scene: THREE.Scene, clubPrimary: string) {
  const clubCol = new THREE.Color(clubPrimary || '#2EA043');

  // 3-tier stepped low-poly stadium stands in layered dark slate
  const tierColors = ['#141917', '#1B221E', '#222A25'];
  for (let i = 0; i < 3; i++) {
    const tier = new THREE.Mesh(
      new THREE.BoxGeometry(30, 1.55, 1.65),
      new THREE.MeshStandardMaterial({
        color: tierColors[i],
        roughness: 0.88,
        metalness: 0.08,
        flatShading: true,
      }),
    );
    tier.position.set(0, 0.9 + i * 1.45, -8.3 - i * 1.35);
    scene.add(tier);
  }

  // Stylized low-poly crowd canvas texture with club-colored + warm jersey speckles
  const crowdCanvas = document.createElement('canvas');
  crowdCanvas.width = 512;
  crowdCanvas.height = 128;
  const cctx = crowdCanvas.getContext('2d');
  if (cctx) {
    cctx.fillStyle = '#131816';
    cctx.fillRect(0, 0, 512, 128);
    const primaryHex = `#${clubCol.getHexString()}`;
    const palette = [primaryHex, primaryHex, '#E8DFCE', '#D4A359', '#64748B', '#2A332E'];
    for (let row = 0; row < 6; row++) {
      const y = 12 + row * 19;
      for (let col = 0; col < 64; col++) {
        const idx = (row * 31 + col * 17) % palette.length;
        cctx.fillStyle = palette[idx];
        cctx.fillRect(col * 8 + ((row % 2) * 3), y, 5, 11);
      }
    }
  }
  const crowdTex = new THREE.CanvasTexture(crowdCanvas);
  crowdTex.colorSpace = THREE.SRGBColorSpace;
  const crowdBand = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 3.8),
    new THREE.MeshBasicMaterial({ map: crowdTex }),
  );
  crowdBand.position.set(0, 2.75, -7.42);
  crowdBand.rotation.x = -0.22;
  scene.add(crowdBand);

  // LED Advertising boards along goal line with warm gold + club color strip
  const adBoardMat = new THREE.MeshStandardMaterial({
    color: '#151917',
    emissive: clubCol,
    emissiveIntensity: 0.45,
    roughness: 0.45,
  });
  const adBoard = new THREE.Mesh(new THREE.BoxGeometry(24, 0.72, 0.2), adBoardMat);
  adBoard.position.set(0, 0.36, -7.15);
  scene.add(adBoard);

  const adGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.08, 0.22),
    new THREE.MeshBasicMaterial({ color: '#E5B869' }),
  );
  adGoldTrim.position.set(0, 0.74, -7.15);
  scene.add(adGoldTrim);

  // Stadium floodlight towers (left & right) with subtle volumetric cones
  const poleMat = new THREE.MeshStandardMaterial({
    color: '#2B332F',
    roughness: 0.58,
    metalness: 0.48,
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#FFF8E1' });
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#FFF3D1',
    transparent: true,
    opacity: 0.048,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (const xPos of [-9.5, 9.5]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 10.5, 6), poleMat);
    pole.position.set(xPos, 5.25, -10.5);
    scene.add(pole);

    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.3), lampMat);
    lampHead.position.set(xPos, 10.3, -10.2);
    lampHead.lookAt(0, 0.5, 0);
    scene.add(lampHead);

    const beam = new THREE.Mesh(new THREE.ConeGeometry(3.4, 12.5, 16, 1, true), beamMat);
    beam.position.set(xPos * 0.58, 5.4, -6.2);
    beam.rotation.z = xPos < 0 ? 0.52 : -0.52;
    beam.rotation.x = 0.32;
    scene.add(beam);
  }
}

function getHeadlineMeta(highlight: MatchHighlight3DData): {
  badge: string;
  title: string;
  accent: string;
} {
  switch (highlight.kind) {
    case 'goal':
      return {
        badge: 'GOL!',
        title: `GOL! ${highlight.primaryPlayerName} · ${highlight.minute}'`,
        accent: '#4ADE80',
      };
    case 'penalty':
      return {
        badge: 'PÊNALTI!',
        title: `PÊNALTI! ${highlight.primaryPlayerName} · ${highlight.minute}'`,
        accent: '#FFC53D',
      };
    case 'chance':
      return {
        badge: 'PERIGO',
        title: `LANCE PERIGOSO · ${highlight.minute}'`,
        accent: '#6CC4F5',
      };
    case 'sub':
      return {
        badge: 'SUBSTITUIÇÃO',
        title: `SUBSTITUIÇÃO · ${highlight.minute}'`,
        accent: '#4ADE80',
      };
  }
}

export function MatchHighlight3DStage({
  highlight,
  durationMs = DEFAULT_DURATION_MS,
  onFinish,
}: MatchHighlight3DStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !isWebGLAvailable());
  const [progress, setProgress] = useState<number>(0);
  const [flashOpacity, setFlashOpacity] = useState<number>(0);
  const [fadingOut, setFadingOut] = useState<boolean>(false);

  const triggerFinish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  }, [onFinish]);

  // Escape key to skip immediately
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        triggerFinish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerFinish]);

  // Auto-close timer + smooth progress bar (works for both WebGL & fallback)
  useEffect(() => {
    finishedRef.current = false;
    setFadingOut(false);
    setProgress(0);
    setFlashOpacity(0);

    const startTime = performance.now();
    let rafId = 0;

    const tickProgress = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(1, elapsed / durationMs);
      setProgress(pct);

      if (elapsed >= durationMs - 240) {
        setFadingOut(true);
      }

      if (elapsed >= durationMs) {
        triggerFinish();
        return;
      }
      rafId = window.requestAnimationFrame(tickProgress);
    };

    rafId = window.requestAnimationFrame(tickProgress);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [highlight.id, durationMs, triggerFinish]);

  // Three.js Low Poly Micro-Scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container || webglFailed) return;

    if (!isWebGLAvailable()) {
      setWebglFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    let disposed = false;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E1315');
    scene.fog = new THREE.FogExp2('#0E1315', 0.025);

    const disposeEnv = applyStudioEnvironment(renderer, scene, {
      intensity: 0.48,
      exposure: 1.06,
    });

    const initialW = container.clientWidth || 640;
    const initialH = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(42, initialW / Math.max(1, initialH), 0.1, 60);
    renderer.setSize(initialW, initialH, false);

    // ================= STADIUM LIGHTING (Warm vs Cool Contrast + Club Rim) =================
    const hemiLight = new THREE.HemisphereLight('#E4F0FF', '#12291A', 0.92);
    scene.add(hemiLight);

    const floodLeft = new THREE.SpotLight('#FFF2D6', 84, 40, Math.PI / 3.1, 0.52, 1.05);
    floodLeft.position.set(-8.5, 9.5, 4.5);
    floodLeft.target.position.set(0, 0.5, -2.5);
    floodLeft.castShadow = true;
    floodLeft.shadow.mapSize.set(512, 512);
    floodLeft.shadow.bias = -0.0006;
    scene.add(floodLeft, floodLeft.target);

    const floodRight = new THREE.SpotLight('#CFE8FF', 72, 40, Math.PI / 3.1, 0.52, 1.05);
    floodRight.position.set(8.5, 9.5, 5.0);
    floodRight.target.position.set(0, 0.5, -2.5);
    scene.add(floodRight, floodRight.target);

    const clubRimLight = new THREE.PointLight(
      new THREE.Color(highlight.clubPrimary || '#2EA043'),
      20,
      15,
    );
    clubRimLight.position.set(0, 3.2, -5.5);
    scene.add(clubRimLight);

    // ================= PITCH & BACKDROP =================
    const pitchTex = createPitchTexture(highlight.kind);
    const turfMaps = getTurfPbrMaps();
    turfMaps.bumpMap.repeat.set(6, 6);
    turfMaps.roughnessMap.repeat.set(6, 6);
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      bumpMap: turfMaps.bumpMap,
      bumpScale: 0.045,
      roughnessMap: turfMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.45,
    });
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    scene.add(pitch);

    buildStadiumBackdrop(scene, highlight.clubPrimary);

    // ================= GOAL + BALL + PLAYERS =================
    let goalBackNet: THREE.Mesh | null = null;
    if (highlight.kind !== 'sub') {
      const builtGoal = buildLowPolyGoal();
      builtGoal.group.position.set(0, 0, -4.6);
      scene.add(builtGoal.group);
      goalBackNet = builtGoal.backNet;
    }

    // Ball + ground shadow
    const ballGroup = new THREE.Group();
    const ballMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.15, 1),
      new THREE.MeshStandardMaterial({
        map: createBallTexture(),
        roughness: 0.42,
        metalness: 0.08,
      }),
    );
    ballMesh.castShadow = true;
    ballGroup.add(ballMesh);

    const ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 16),
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.42 }),
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.01;

    if (highlight.kind !== 'sub') {
      scene.add(ballGroup, ballShadow);
    }

    // Primary Player pivot (mantido invisível até o clone do player_3d.glb montar; zero boneco palito)
    const playerPivot = new THREE.Group();
    playerPivot.visible = false;
    scene.add(playerPivot);

    // Optional Goalkeeper pivot for penalty and chance
    let gkPivot: THREE.Group | null = null;
    if (highlight.kind === 'penalty' || highlight.kind === 'chance') {
      gkPivot = new THREE.Group();
      gkPivot.visible = false;
      gkPivot.position.set(0, 0, -4.15);
      scene.add(gkPivot);
    }

    // Optional Outgoing Player pivot for 'sub' (walks in opposite direction beside the 4th official board)
    let outgoingPivot: THREE.Group | null = null;
    if (highlight.kind === 'sub') {
      outgoingPivot = new THREE.Group();
      outgoingPivot.visible = false;
      outgoingPivot.position.set(0.25, 0, -1.1);
      scene.add(outgoingPivot);
    }

    // 4th Official Electronic Substitution Board for 'sub'
    let subBoardGroup: THREE.Group | null = null;
    if (highlight.kind === 'sub') {
      subBoardGroup = new THREE.Group();
      const boardTex = createSubBoardTexture(
        highlight.primaryPlayerName,
        highlight.secondaryPlayerName ?? 'TITULAR',
        highlight.minute,
        highlight.clubShortName,
      );

      const boardBody = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 1.18, 0.1),
        new THREE.MeshStandardMaterial({ color: '#141716', roughness: 0.5, metalness: 0.45 }),
      );
      const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(2.26, 1.1),
        new THREE.MeshBasicMaterial({ map: boardTex }),
      );
      boardFace.position.z = 0.056;

      // Handles
      const handleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
      const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), handleMat);
      handleL.position.set(-1.24, 0, 0);
      const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), handleMat);
      handleR.position.set(1.24, 0, 0);

      subBoardGroup.add(boardBody, boardFace, handleL, handleR);
      subBoardGroup.position.set(-1.15, 1.72, 1.35);
      subBoardGroup.rotation.y = 0.24;
      scene.add(subBoardGroup);
    }

    // Reuse cached /assets/models/player_3d.glb in RAM and clone per actor via SkeletonUtils.clone
    const mixers: THREE.AnimationMixer[] = [];
    let primaryActor: AnimatedActor | null = null;
    let gkActor: AnimatedActor | null = null;
    let outgoingActor: AnimatedActor | null = null;
    let gkHasDiveClip = false;

    const primaryAppearance = buildHighlightPlayerAppearance(
      `${highlight.id}-primary-${highlight.primaryPlayerName}`,
      highlight.primaryPlayerName,
      highlight.clubSecondary || '#FFFFFF',
      false,
    );

    void preloadMatchHighlightPlayerModel()
      .then((gltf) => {
        if (disposed) return;
        const clips = gltf.animations ?? [];

        // 1. Primary actor (scorer / kicker / attacker / incoming sub)
        const primaryModel = cloneActorWithUniqueMaterials(gltf.scene);
        normalizeGltfModel(primaryModel, 1.72);
        applyPlayerAppearanceToGltf(
          primaryModel,
          primaryAppearance.style,
          highlight.clubPrimary || '#1D4ED8',
          primaryAppearance.options,
        );
        playerPivot.add(primaryModel);
        playerPivot.visible = true;

        if (clips.length > 0) {
          primaryActor = createAnimatedActor(primaryModel, clips);
          mixers.push(primaryActor.mixer);

          if (highlight.kind === 'sub') {
            playActorClip(primaryActor, 'Walk_Sub', { fadeSec: 0.15 });
          } else {
            // Start with Run_Sprint (or Idle_Breathing fallback)
            if (!playActorClip(primaryActor, 'Run_Sprint', { fadeSec: 0.1 })) {
              playActorClip(primaryActor, 'Idle_Breathing', { fadeSec: 0.1 });
            }
          }
        }

        // 2. Goalkeeper actor (for penalty and chance)
        if (gkPivot) {
          const gkModel = cloneActorWithUniqueMaterials(gltf.scene);
          normalizeGltfModel(gkModel, 1.78);
          const gkAppearance = buildHighlightPlayerAppearance(
            `${highlight.id}-gk`,
            `Goleiro ${highlight.clubShortName}`,
            highlight.clubSecondary || '#FFFFFF',
            true,
          );
          applyPlayerAppearanceToGltf(
            gkModel,
            gkAppearance.style,
            highlight.clubPrimary || '#1D4ED8',
            gkAppearance.options,
          );
          gkPivot.add(gkModel);
          gkPivot.visible = true;

          if (clips.length > 0) {
            gkActor = createAnimatedActor(gkModel, clips);
            mixers.push(gkActor.mixer);
            gkHasDiveClip = Boolean(findActorAction(gkActor, 'GK_Dive'));
            playActorClip(gkActor, 'Idle_Breathing', { fadeSec: 0.1 });
          }
        }

        // 3. Outgoing player actor (for sub)
        if (outgoingPivot) {
          const outgoingModel = cloneActorWithUniqueMaterials(gltf.scene);
          normalizeGltfModel(outgoingModel, 1.72);
          const outName = highlight.secondaryPlayerName ?? 'Titular';
          const outAppearance = buildHighlightPlayerAppearance(
            `${highlight.id}-outgoing-${outName}`,
            outName,
            highlight.clubSecondary || '#FFFFFF',
            false,
          );
          applyPlayerAppearanceToGltf(
            outgoingModel,
            outAppearance.style,
            highlight.clubPrimary || '#1D4ED8',
            outAppearance.options,
          );
          outgoingPivot.add(outgoingModel);
          outgoingPivot.visible = true;

          if (clips.length > 0) {
            outgoingActor = createAnimatedActor(outgoingModel, clips);
            mixers.push(outgoingActor.mixer);
            playActorClip(outgoingActor, 'Walk_Sub', { fadeSec: 0.15, timeScale: 0.92 });
          }
        }
      })
      .catch(() => {
        if (disposed) return;
        playerPivot.add(
          buildFallbackLowPolyPlayer(
            highlight.clubPrimary || '#1D4ED8',
            highlight.clubSecondary || '#FFFFFF',
          ),
        );
        playerPivot.visible = true;

        if (gkPivot) {
          gkPivot.add(buildFallbackLowPolyPlayer('#FACC15', '#111827'));
          gkPivot.visible = true;
        }

        if (outgoingPivot) {
          outgoingPivot.add(
            buildFallbackLowPolyPlayer(
              highlight.clubPrimary || '#1D4ED8',
              highlight.clubSecondary || '#FFFFFF',
            ),
          );
          outgoingPivot.visible = true;
        }
      });

    // ResizeObserver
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

    // ================= ANIMATION LOOP =================
    const timer = new THREE.Timer();
    const startMs = performance.now();
    let flashTriggered = false;
    let rafId = 0;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      timer.update();
      const dt = Math.min(0.05, Math.max(0, timer.getDelta()));
      for (const m of mixers) m.update(dt);

      const elapsed = performance.now() - startMs;
      const elapsedSec = elapsed / 1000;
      const t = Math.min(1, elapsed / durationMs);

      if (highlight.kind === 'goal') {
        // Animation timeline: Run_Sprint (0–0.8s) -> crossfade to Celebrate_Goal (0.8–2.8s)
        if (elapsedSec < 0.8) {
          playActorClip(primaryActor, 'Run_Sprint', { fadeSec: 0.12 });
        } else {
          playActorClip(primaryActor, 'Celebrate_Goal', { fadeSec: 0.24 });
        }

        // Phase 1 (0..0.46): Ball arcs into top-right corner of the net
        const shotT = easeOutCubic(Math.min(1, t / 0.46));
        const bx = THREE.MathUtils.lerp(-1.6, 1.75, shotT);
        const by = 0.2 + Math.sin(shotT * Math.PI * 0.82) * 1.95;
        const bz = THREE.MathUtils.lerp(4.2, -5.25, shotT);
        ballGroup.position.set(bx, Math.max(0.16, by), bz);
        ballMesh.rotation.x -= dt * 15;
        ballMesh.rotation.z -= dt * 9;
        ballShadow.position.set(bx, 0.01, bz);

        // Net ripple & stadium flash right at goal impact
        if (t >= 0.44) {
          if (!flashTriggered) {
            flashTriggered = true;
            setFlashOpacity(0.55);
            window.setTimeout(() => {
              if (!disposed) setFlashOpacity(0);
            }, 190);
          }
          if (goalBackNet) {
            const impactWave = Math.sin((t - 0.44) * 32) * Math.exp(-(t - 0.44) * 5) * 0.24;
            goalBackNet.position.z = -1.65 - Math.abs(impactWave);
          }
          clubRimLight.intensity = 28 + Math.sin(t * 28) * 10;
        }

        // Scorer sprints forward (0..0.8s) then celebrates facing camera
        const runT = easeOutCubic(Math.min(1, elapsedSec / 0.85));
        const px = THREE.MathUtils.lerp(-1.7, -0.25, runT);
        const pz = THREE.MathUtils.lerp(3.5, 0.75, runT);
        const hasCelebrateClip = primaryActor?.currentClipName === 'celebrate_goal';
        const fallbackJump =
          !hasCelebrateClip && elapsedSec >= 0.8
            ? Math.abs(Math.sin((elapsedSec - 0.8) * Math.PI * 2.4)) * 0.28
            : 0;
        playerPivot.position.set(px, fallbackJump, pz);
        playerPivot.rotation.y = THREE.MathUtils.lerp(Math.PI * 0.85, 0.22, runT);

        // Camera follows ball into top corner, then orbits scorer cinematically
        if (t < 0.42) {
          const camT = easeInOutQuad(t / 0.42);
          camera.position.set(
            THREE.MathUtils.lerp(-3.1, 0.85, camT),
            THREE.MathUtils.lerp(1.75, 1.85, camT),
            THREE.MathUtils.lerp(6.2, 1.55, camT),
          );
          camera.lookAt(bx * 0.65, Math.max(0.9, by * 0.8), bz * 0.8);
        } else {
          const orbitT = easeOutCubic((t - 0.42) / 0.58);
          const orbitAngle = THREE.MathUtils.lerp(-0.45, 0.95, orbitT);
          const orbitRadius = THREE.MathUtils.lerp(2.75, 2.25, orbitT);
          camera.position.set(
            px + Math.sin(orbitAngle) * orbitRadius,
            THREE.MathUtils.lerp(1.62, 1.44, orbitT),
            pz + Math.cos(orbitAngle) * orbitRadius,
          );
          camera.lookAt(px, 1.18 + fallbackJump * 0.4, pz);
        }
      } else if (highlight.kind === 'penalty') {
        // Kicker: Run_Sprint approach -> Kick_Shot synchronized with ball strike
        if (t < 0.22) {
          playActorClip(primaryActor, 'Run_Sprint', { fadeSec: 0.1 });
        } else {
          playActorClip(primaryActor, 'Kick_Shot', { fadeSec: 0.1, loopOnce: true, timeScale: 1.15 });
        }

        // Goalkeeper dives at the exact kick moment
        if (t >= 0.3) {
          playActorClip(gkActor, 'GK_Dive', { fadeSec: 0.08, loopOnce: true });
        }

        // Low camera behind penalty spot aiming straight at goal
        const runupT = Math.min(1, t / 0.32);
        const kickT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.32) / 0.42)));

        // Kicker approaches spot and strikes
        playerPivot.position.set(
          THREE.MathUtils.lerp(-0.95, -0.22, easeOutCubic(runupT)),
          0,
          THREE.MathUtils.lerp(4.45, 2.35, easeOutCubic(runupT)),
        );
        playerPivot.rotation.y = Math.PI - 0.14;

        // Ball fires from penalty spot (z=2.0) to top-left corner
        const bx = THREE.MathUtils.lerp(0, -1.95, kickT);
        const by = 0.15 + Math.sin(kickT * Math.PI * 0.72) * 1.65;
        const bz = THREE.MathUtils.lerp(2.0, -5.35, kickT);
        ballGroup.position.set(bx, Math.max(0.15, by), bz);
        if (t > 0.32) {
          ballMesh.rotation.x -= dt * 18;
        }
        ballShadow.position.set(bx, 0.01, bz);

        // Goalkeeper dives opposite side (right)
        if (gkPivot) {
          const diveT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.32) / 0.42)));
          gkPivot.position.set(
            THREE.MathUtils.lerp(0, 1.55, diveT),
            gkHasDiveClip ? diveT * 0.12 : diveT * 0.35,
            -4.15,
          );
          gkPivot.rotation.z = gkHasDiveClip ? -diveT * 0.32 : -diveT * 1.18;
        }

        // Net impact & flash
        if (t >= 0.7) {
          if (!flashTriggered) {
            flashTriggered = true;
            setFlashOpacity(0.45);
            window.setTimeout(() => {
              if (!disposed) setFlashOpacity(0);
            }, 180);
          }
          if (goalBackNet) {
            goalBackNet.position.z = -1.65 - Math.sin((t - 0.7) * 35) * 0.18;
          }
        }

        const camPush = easeInOutQuad(t);
        camera.position.set(
          THREE.MathUtils.lerp(0.35, -0.45, camPush),
          THREE.MathUtils.lerp(1.08, 1.38, camPush),
          THREE.MathUtils.lerp(5.85, 2.65, camPush),
        );
        camera.lookAt(THREE.MathUtils.lerp(0, -0.9, kickT), 1.15, -4.5);
      } else if (highlight.kind === 'chance') {
        // Attacker: Run_Sprint -> Kick_Shot toward goal; GK reacts with GK_Dive
        if (t < 0.24) {
          playActorClip(primaryActor, 'Run_Sprint', { fadeSec: 0.1 });
        } else {
          playActorClip(primaryActor, 'Kick_Shot', { fadeSec: 0.12, loopOnce: true, timeScale: 1.15 });
        }

        if (t >= 0.24) {
          playActorClip(gkActor, 'GK_Dive', { fadeSec: 0.08, loopOnce: true });
        }

        // Attacker strides into shooting position
        const runT = easeOutCubic(Math.min(1, t / 0.28));
        playerPivot.position.set(
          THREE.MathUtils.lerp(3.25, 2.25, runT),
          0,
          THREE.MathUtils.lerp(3.55, 2.45, runT),
        );
        playerPivot.rotation.y = Math.PI + 0.45;

        // Dynamic diagonal shot + diving save / deflection over the bar
        const shotT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.18) / 0.42)));
        const deflectT = easeOutCubic(Math.max(0, (t - 0.6) / 0.4));

        let bx = THREE.MathUtils.lerp(2.1, -0.85, shotT);
        let by = 0.2 + Math.sin(shotT * Math.PI * 0.78) * 1.85;
        let bz = THREE.MathUtils.lerp(2.25, -4.15, shotT);

        if (t > 0.6) {
          // Deflected wide/over by goalkeeper
          bx = THREE.MathUtils.lerp(-0.85, -3.4, deflectT);
          by = THREE.MathUtils.lerp(1.85, 3.1, deflectT);
          bz = THREE.MathUtils.lerp(-4.15, -5.8, deflectT);
        }

        ballGroup.position.set(bx, Math.max(0.15, by), bz);
        if (t > 0.18) {
          ballMesh.rotation.x -= dt * 16;
          ballMesh.rotation.y += dt * 10;
        }
        ballShadow.position.set(bx, 0.01, bz);

        if (gkPivot) {
          const diveT = easeOutCubic(Math.max(0, Math.min(1, (t - 0.24) / 0.44)));
          gkPivot.position.set(
            THREE.MathUtils.lerp(0, -1.35, diveT),
            gkHasDiveClip ? Math.sin(diveT * Math.PI) * 0.22 : Math.sin(diveT * Math.PI) * 0.65,
            -4.15,
          );
          gkPivot.rotation.z = gkHasDiveClip ? diveT * 0.3 : diveT * 1.12;
        }

        camera.position.set(
          THREE.MathUtils.lerp(4.4, 0.8, easeInOutQuad(t)),
          THREE.MathUtils.lerp(1.85, 1.55, easeInOutQuad(t)),
          THREE.MathUtils.lerp(4.9, 0.35, easeInOutQuad(t)),
        );
        camera.lookAt(bx * 0.55, 1.25, THREE.MathUtils.lerp(-1.5, -4.2, shotT));
      } else {
        // 'sub': Two players walking in opposite directions with Walk_Sub beside the 4th official LED board
        playActorClip(primaryActor, 'Walk_Sub', { fadeSec: 0.15 });
        playActorClip(outgoingActor, 'Walk_Sub', { fadeSec: 0.15, timeScale: 0.92 });

        const walkT = easeInOutQuad(t);
        const primaryHasWalk = primaryActor?.currentClipName === 'walk_sub';
        const outgoingHasWalk = outgoingActor?.currentClipName === 'walk_sub';

        // Incoming player walks from sideline onto the pitch
        const inBob = primaryHasWalk ? 0 : Math.abs(Math.sin(t * Math.PI * 8)) * 0.07;
        playerPivot.position.set(
          THREE.MathUtils.lerp(1.75, 1.05, walkT),
          inBob,
          THREE.MathUtils.lerp(2.95, -1.05, walkT),
        );
        playerPivot.rotation.y = Math.PI + 0.18;

        // Outgoing player walks off the pitch toward the sideline in opposite direction
        if (outgoingPivot) {
          const outBob = outgoingHasWalk ? 0 : Math.abs(Math.sin(t * Math.PI * 7.5 + 1.2)) * 0.06;
          outgoingPivot.position.set(
            THREE.MathUtils.lerp(0.25, 0.85, walkT),
            outBob,
            THREE.MathUtils.lerp(-1.05, 2.95, walkT),
          );
          outgoingPivot.rotation.y = 0.16;
        }

        if (subBoardGroup) {
          subBoardGroup.position.y = 1.72 + Math.sin(t * Math.PI * 2) * 0.04;
        }

        camera.position.set(
          THREE.MathUtils.lerp(-0.55, 0.45, easeInOutQuad(t)),
          1.55,
          THREE.MathUtils.lerp(4.85, 4.15, easeInOutQuad(t)),
        );
        camera.lookAt(0.15, 1.32, 0.55);
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      for (const m of mixers) {
        m.stopAllAction();
      }
      disposeHighlightScene(scene);
      disposeEnv();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [highlight, durationMs, webglFailed]);

  const headline = getHeadlineMeta(highlight);

  return (
    <div
      role="dialog"
      aria-label={headline.title}
      className={`absolute inset-0 z-30 flex flex-col justify-between overflow-hidden rounded-[4px] border border-white/15 bg-[#0E1315] transition-opacity duration-200 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* 3D WebGL Canvas OR Clean Broadcast Fallback */}
      {!webglFailed ? (
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      ) : (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${highlight.clubPrimary}55, #0E1315 72%)`,
          }}
        >
          <div className="text-center">
            <div className="tabular-nums text-xs font-bold uppercase tracking-widest text-[#9EA6A0]">
              {highlight.clubShortName} · {highlight.minute}&apos;
            </div>
            <div className="mt-1 font-display text-3xl font-extrabold uppercase text-white">
              {headline.badge}
            </div>
          </div>
        </div>
      )}

      {/* Stadium Flash Overlay (on goal / penalty net impact) */}
      <div
        className="pointer-events-none absolute inset-0 bg-[#FFF8E7] transition-opacity duration-150"
        style={{ opacity: flashOpacity }}
      />

      {/* Subtle Broadcast Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(14,19,21,0.52) 0%, rgba(14,19,21,0.02) 34%, rgba(14,19,21,0.12) 68%, rgba(14,19,21,0.88) 100%)',
        }}
      />

      {/* Top Broadcast Bar: Live 3D Tag + Skip Button */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/15 bg-[#141716]/90 px-2.5 py-1 tabular-nums text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: headline.accent }}
          />
          <span>REPLAY 3D · {highlight.clubShortName}</span>
        </div>

        <button
          type="button"
          onClick={triggerFinish}
          className="focus-ring inline-flex items-center gap-1 rounded-[2px] border border-white/20 bg-[#141716]/90 px-2.5 py-1 tabular-nums text-[11px] font-bold text-white backdrop-blur-sm transition-colors hover:border-[#E5B869] hover:text-[#E5B869]"
        >
          <span>Pular ›</span>
        </button>
      </div>

      {/* Bottom Broadcast Lower-Third Banner + Thin Progress Bar */}
      <div className="relative z-10">
        <div className="mx-3 mb-2.5 overflow-hidden rounded-[2px] border border-white/15 bg-[#141716]/92 backdrop-blur-md">
          <div className="flex items-stretch">
            <div
              className="w-1.5 shrink-0"
              style={{ backgroundColor: highlight.clubPrimary || headline.accent }}
            />
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <div
                  className="truncate font-display text-base font-extrabold uppercase tracking-wide sm:text-lg"
                  style={{ color: headline.accent }}
                >
                  {headline.title}
                </div>
                {highlight.kind === 'sub' ? (
                  <div className="mt-0.5 flex flex-wrap items-center gap-3 tabular-nums text-[11px] font-bold">
                    <span className="text-[#4ADE80]">↑ {highlight.primaryPlayerName}</span>
                    {highlight.secondaryPlayerName && (
                      <span className="text-[#F87171]">↓ {highlight.secondaryPlayerName}</span>
                    )}
                  </div>
                ) : (
                  <div className="truncate text-[11px] text-[#CBD5E1]">{highlight.subtitle}</div>
                )}
              </div>

              <span
                className="shrink-0 rounded-[3px] px-2 py-0.5 tabular-nums text-[10px] font-extrabold uppercase"
                style={{
                  backgroundColor: `${highlight.clubPrimary || '#1D4ED8'}33`,
                  border: `1px solid ${highlight.clubPrimary || '#6CC4F5'}88`,
                  color: '#FFFFFF',
                }}
              >
                {highlight.clubShortName}
              </span>
            </div>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="h-[3px] w-full bg-white/15">
          <div
            className="h-full"
            style={{
              width: `${Math.min(100, Math.round(progress * 100))}%`,
              backgroundColor: headline.accent,
              transition: 'width 60ms linear',
            }}
          />
        </div>
      </div>
    </div>
  );
}
