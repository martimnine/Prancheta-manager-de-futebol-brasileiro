import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AutoSparkIcon,
  AwardsLaurelIcon,
  ChampionCrownIcon,
  SkipForwardIcon,
} from './PranchetaIcons';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { resolvePlayer3DAppearance } from '../../game/playerAppearance';
import { loadSettings } from '../../game/storage';
import type { Club, Player, PlayerPosition } from '../../game/types';
import type { PortraitAppearance } from './PortraitAvatar';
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
  applyStylizedPbrToMaterial,
  createCharacterLifeController,
  createStudioContactShadow,
  isCachedStylizedTexture,
  type CharacterLifeController,
} from '../../3d/stylizedPbrTextures';

export type CeremonyMode = 'trophy' | 'gala';

export interface CeremonyPlayerInfo {
  id: string;
  name: string;
  nationality?: string;
  age?: number;
  position?: PlayerPosition;
  heightCm?: number;
  isCaptain?: boolean;
}

export interface Ceremony3DStageProps {
  mode: CeremonyMode;
  title: string;
  competitionOrSubtitle?: string;
  seasonYear: number;
  clubName: string;
  clubShortName?: string;
  clubPrimary: string;
  clubSecondary?: string;
  isUserClub?: boolean;
  player: CeremonyPlayerInfo;
  statsSummary?: string;
  voteShare?: number;
  onClose: () => void;
}

function sanitizeUiText(value?: string | null): string {
  if (!value) return '';
  return value.replace(/\s*&\s*/g, ' e ');
}

export function pickClubCaptainOrStar(club: Club): CeremonyPlayerInfo {
  const byCaptain = club.captainId
    ? club.players.find((p) => p.id === club.captainId)
    : undefined;
  if (byCaptain) {
    return {
      id: byCaptain.id,
      name: byCaptain.name,
      nationality: byCaptain.nationality,
      age: byCaptain.age,
      position: byCaptain.position,
      heightCm: byCaptain.heightCm,
      isCaptain: true,
    };
  }
  const sorted = [...club.players].sort(
    (a, b) => b.overall - a.overall || b.averageRating - a.averageRating,
  );
  const star: Player | undefined = sorted[0];
  if (star) {
    return {
      id: star.id,
      name: star.name,
      nationality: star.nationality,
      age: star.age,
      position: star.position,
      heightCm: star.heightCm,
      isCaptain: true,
    };
  }
  return {
    id: `${club.id}-captain`,
    name: `Capitão ${club.shortName}`,
    nationality: 'Brasil',
    age: 27,
    position: 'CM',
    heightCm: 180,
    isCaptain: true,
  };
}

function toPortraitHairStyle(hairStyle: string): PortraitAppearance['hairStyle'] {
  switch (hairStyle) {
    case 'curto':
    case 'degrade_fade':
      return 'curto';
    case 'moicano':
    case 'topete':
      return 'moicano';
    case 'preso':
    case 'trancas':
    case 'longo_faixa':
      return 'preso';
    case 'calvo':
      return 'calvo';
    case 'ondulado':
    case 'afro':
    case 'dreads':
    case 'mullet':
    default:
      return 'ondulado';
  }
}

function toPortraitBeardStyle(beardStyle: string): PortraitAppearance['beardStyle'] {
  switch (beardStyle) {
    case 'nenhuma':
      return 'nenhuma';
    case 'cheia':
      return 'cheia';
    case 'cavanhaque':
      return 'cavanhaque';
    case 'por_fazer':
    case 'curta':
    default:
      return 'curta';
  }
}

function toPortraitFaceShape(faceShape: string): PortraitAppearance['faceShape'] {
  if (faceShape === 'quadrado' || faceShape === 'largo') return 'quadrado';
  if (faceShape === 'afilado') return 'afilado';
  return 'oval';
}

interface ResolvedCeremonyVisual {
  style: ResolvedCharacterStyle;
  options: Player3DAppearanceOptions;
}

function buildCeremonyPlayerVisual(
  player: CeremonyPlayerInfo,
  clubSecondary: string,
  clubHint?: { name?: string; shortName?: string },
): ResolvedCeremonyVisual {
  const appearance = resolvePlayer3DAppearance({
    id: player.id,
    name: player.name,
    nationality: player.nationality,
    age: player.age,
    position: player.position,
    heightCm: player.heightCm,
    isCaptain: player.isCaptain,
  });

  const extended = appearance as typeof appearance & {
    tattooStyle?: string;
    tattooSeed?: number;
    heightScale?: number;
  };

  const style = resolveCharacterStyle(player.id, {
    skinTone: appearance.skinTone,
    faceShape: toPortraitFaceShape(String(appearance.faceShape)),
    hairStyle: toPortraitHairStyle(String(appearance.hairStyle)),
    hairColor: appearance.hairColor,
    beardStyle: toPortraitBeardStyle(String(appearance.beardStyle)),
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
      clubHint,
      isGoalkeeper: appearance.isGoalkeeper,
      isCaptain: Boolean(player.isCaptain ?? appearance.isCaptain),
      hairStyleOverride: String(appearance.hairStyle),
      beardStyleOverride: String(appearance.beardStyle),
      faceShapeOverride: String(appearance.faceShape),
      heightScale: extended.heightScale,
      tattooStyle: extended.tattooStyle,
      tattooSeed: extended.tattooSeed,
    },
  };
}

function findMatchingClip(
  clips: readonly THREE.AnimationClip[],
  preferredNames: readonly string[],
): THREE.AnimationClip | null {
  if (!clips || clips.length === 0) return null;
  for (const target of preferredNames) {
    const t = target.toLowerCase();
    const exact = clips.find((c) => {
      const n = (c.name || '').toLowerCase();
      return n === t || n.endsWith(`|${t}`) || n.endsWith(`/${t}`) || n.endsWith(`.${t}`);
    });
    if (exact) return exact;
  }
  for (const target of preferredNames) {
    const t = target.toLowerCase();
    const partial = clips.find((c) => (c.name || '').toLowerCase().includes(t));
    if (partial) return partial;
  }
  return clips[0] ?? null;
}

function disposeCeremonyObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry?.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      const texList = [
        std.map,
        std.roughnessMap,
        std.bumpMap,
        std.normalMap,
        std.emissiveMap,
        std.metalnessMap,
        std.aoMap,
      ];
      for (const tex of texList) {
        if (tex && !isCachedStylizedTexture(tex) && !tex.userData?.__cachedTattooTexture) {
          tex.dispose();
        }
      }
      mat.dispose();
    }
  });
}

function isGoldOrMetallicTrophyMaterial(mat: THREE.MeshStandardMaterial): boolean {
  const name = (mat.name || '').toLowerCase();
  if (/(gold|trophy|cup|metal|brass|bronze|ball|ring|plaque|chrome|silver)/.test(name)) {
    return true;
  }
  if (mat.metalness >= 0.5) {
    return true;
  }
  const c = mat.color;
  if (c && c.r > 0.6 && c.g > 0.42 && c.b < 0.52) {
    return true;
  }
  return false;
}

/**
 * Handcrafted Low Poly 3D Trophy Cup fallback when trophy_cup_3d.glb is unavailable.
 */
function createProceduralTrophyCup(clubPrimary: string): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Trophy_Cup';

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F5C451',
    metalness: 0.88,
    roughness: 0.22,
    emissive: '#4D3206',
    emissiveIntensity: 0.22,
    flatShading: true,
  });
  applyStylizedPbrToMaterial(goldMat, 'metal');

  const darkBaseMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    metalness: 0.45,
    roughness: 0.35,
    flatShading: true,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: clubPrimary || '#10B981',
    metalness: 0.2,
    roughness: 0.55,
    flatShading: true,
  });

  // Base plinth
  const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.055, 8), darkBaseMat);
  baseLower.position.y = 0.0275;
  baseLower.castShadow = true;
  group.add(baseLower);

  const basePlaque = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.014), goldMat);
  basePlaque.position.set(0, 0.03, 0.115);
  group.add(basePlaque);

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 0.04, 8), goldMat);
  baseCollar.position.y = 0.075;
  group.add(baseCollar);

  // Fluted stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.11, 8), goldMat);
  stem.position.y = 0.145;
  stem.castShadow = true;
  group.add(stem);

  // Club ribbon ring
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.028, 8), ribbonMat);
  ribbon.position.y = 0.18;
  group.add(ribbon);

  // Faceted chalice bowl
  const bowlBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.046, 0.11, 10), goldMat);
  bowlBottom.position.y = 0.25;
  bowlBottom.castShadow = true;
  group.add(bowlBottom);

  const bowlTop = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.105, 0.14, 10), goldMat);
  bowlTop.position.y = 0.37;
  bowlTop.castShadow = true;
  group.add(bowlTop);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 6, 12), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.44;
  group.add(rim);

  // Twin ceremonial handles
  const handleGeo = new THREE.TorusGeometry(0.078, 0.013, 6, 10, Math.PI * 1.15);
  const leftHandle = new THREE.Mesh(handleGeo, goldMat);
  leftHandle.position.set(-0.125, 0.34, 0);
  leftHandle.rotation.z = Math.PI * 0.42;
  group.add(leftHandle);

  const rightHandle = new THREE.Mesh(handleGeo, goldMat);
  rightHandle.position.set(0.125, 0.34, 0);
  rightHandle.rotation.z = -Math.PI * 1.42;
  group.add(rightHandle);

  return group;
}

/**
 * Handcrafted Low Poly 3D Ballon d'Or fallback when trophy_cup_3d.glb is unavailable.
 */
function createProceduralBallonDor(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Ballon_Dor';

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FFC53D',
    metalness: 0.92,
    roughness: 0.18,
    emissive: '#5C3A06',
    emissiveIntensity: 0.28,
    flatShading: true,
  });
  applyStylizedPbrToMaterial(goldMat, 'metal');

  const crystalBaseMat = new THREE.MeshStandardMaterial({
    color: '#1A2438',
    metalness: 0.65,
    roughness: 0.26,
    flatShading: true,
  });

  // Faceted pyrite/obsidian base
  const rockBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.125, 0), crystalBaseMat);
  rockBase.scale.set(1.05, 0.62, 1.05);
  rockBase.position.y = 0.075;
  rockBase.castShadow = true;
  group.add(rockBase);

  const goldRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.032, 8), goldMat);
  goldRing.position.y = 0.145;
  group.add(goldRing);

  // Golden low-poly football
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.132, 1), goldMat);
  ball.position.y = 0.28;
  ball.castShadow = true;
  group.add(ball);

  // Subtle orbiting golden halo
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.006, 6, 20),
    new THREE.MeshBasicMaterial({
      color: '#FFE08A',
      transparent: true,
      opacity: 0.65,
    }),
  );
  halo.position.y = 0.28;
  halo.rotation.x = Math.PI * 0.38;
  group.add(halo);

  return group;
}

export function Ceremony3DStage({
  mode,
  title,
  competitionOrSubtitle,
  seasonYear,
  clubName,
  clubShortName,
  clubPrimary,
  clubSecondary = '#FFFFFF',
  isUserClub = false,
  player,
  statsSummary,
  voteShare,
  onClose,
}: Ceremony3DStageProps) {
  const displaySettings = loadSettings();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const use2DFallback = Boolean(
    displaySettings.economyMode || displaySettings.reduceMotion || prefersReducedMotion,
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState<boolean>(() => !isWebGLAvailable());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const resolvedVisual = useMemo(
    () => buildCeremonyPlayerVisual(player, clubSecondary, { name: clubName, shortName: clubShortName }),
    [player, clubSecondary, clubName, clubShortName],
  );

  // Escape key closes/skips ceremony
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (use2DFallback || webglFailed) {
      setIsLoading(false);
      return;
    }
    const container = containerRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      setWebglFailed(true);
      setIsLoading(false);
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
      setIsLoading(false);
      return;
    }

    let disposed = false;
    let rafId = 0;
    let mixer: THREE.AnimationMixer | null = null;
    let lifeController: CharacterLifeController | null = null;
    let playerModel: THREE.Object3D | null = null;
    let trophyObject: THREE.Object3D | null = null;
    let leftHandBone: THREE.Object3D | null = null;
    let rightHandBone: THREE.Object3D | null = null;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 180);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E110F');
    scene.fog = new THREE.FogExp2('#0E110F', 0.056);

    const disposeEnv = applyStudioEnvironment(renderer, scene, {
      intensity: 0.65,
      exposure: 1.12,
    });

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
    camera.position.set(0.25, 1.32, 3.65);
    camera.lookAt(0, 1.08, 0);

    const primaryColor = new THREE.Color(clubPrimary || '#1D4ED8');
    const secondaryColor = new THREE.Color(clubSecondary || '#FFFFFF');
    const goldColor = new THREE.Color('#F5C451');

    // --- Reinforced 3-Point Gala Lighting + Dual Rim (TV broadcast studio) ---
    const ambient = new THREE.HemisphereLight('#E6F0FF', '#191D1A', 0.88);
    scene.add(ambient);

    const keyGoldSpot = new THREE.SpotLight('#FFE4A8', 9.2, 16, Math.PI / 4.0, 0.46, 1.12);
    keyGoldSpot.position.set(0.45, 4.9, 2.4);
    keyGoldSpot.target.position.set(0, 1.05, 0);
    keyGoldSpot.castShadow = true;
    keyGoldSpot.shadow.mapSize.set(1024, 1024);
    keyGoldSpot.shadow.bias = -0.0005;
    scene.add(keyGoldSpot);
    scene.add(keyGoldSpot.target);

    const coolFillLight = new THREE.DirectionalLight('#B9D7FF', 1.15);
    coolFillLight.position.set(-2.4, 2.1, 2.8);
    scene.add(coolFillLight);

    const leftRimSpot = new THREE.SpotLight(
      mode === 'trophy' ? primaryColor : goldColor,
      6.4,
      14,
      Math.PI / 3.7,
      0.56,
      1.15,
    );
    leftRimSpot.position.set(-2.9, 3.25, -1.35);
    leftRimSpot.target.position.set(0, 1.18, 0);
    scene.add(leftRimSpot);
    scene.add(leftRimSpot.target);

    const rightRimSpot = new THREE.SpotLight(
      mode === 'trophy' ? secondaryColor.clone().lerp(goldColor, 0.45) : primaryColor,
      5.8,
      14,
      Math.PI / 3.7,
      0.56,
      1.15,
    );
    rightRimSpot.position.set(2.9, 3.05, -1.25);
    rightRimSpot.target.position.set(0, 1.18, 0);
    scene.add(rightRimSpot);
    scene.add(rightRimSpot.target);

    // Subtle press camera flash light
    const flashLight = new THREE.PointLight('#FFFFFF', 0, 10, 2);
    flashLight.position.set(-1.6, 2.1, 2.8);
    scene.add(flashLight);

    // --- Volumetric Golden Spotlight Cone ---
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#FFE08A',
      transparent: true,
      opacity: 0.065,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.55, 4.8, 24, 1, true), coneMat);
    cone.position.set(0, 2.4, 0);
    scene.add(cone);

    // --- Reflective Ceremony Floor & Stepped Podium ---
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(7.5, 48),
      new THREE.MeshStandardMaterial({
        color: '#141816',
        roughness: 0.22,
        metalness: 0.56,
      }),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    stageGroup.add(floorMesh);

    // Reflective podium disc with warm slate contrast
    const podiumMat = new THREE.MeshStandardMaterial({
      color: '#202622',
      roughness: 0.28,
      metalness: 0.52,
    });
    const podiumBase = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.38, 0.12, 32), podiumMat);
    podiumBase.position.y = 0.06;
    podiumBase.receiveShadow = true;
    stageGroup.add(podiumBase);

    const outerGoldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.34, 0.018, 8, 48),
      new THREE.MeshBasicMaterial({ color: '#FFC53D' }),
    );
    outerGoldRing.rotation.x = Math.PI / 2;
    outerGoldRing.position.y = 0.125;
    stageGroup.add(outerGoldRing);

    const innerClubRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.016, 8, 48),
      new THREE.MeshBasicMaterial({ color: primaryColor }),
    );
    innerClubRing.rotation.x = Math.PI / 2;
    innerClubRing.position.y = 0.126;
    stageGroup.add(innerClubRing);

    // --- Club-colored / Gala Ceremonial Backdrop Pillars ---
    const pillarOffsets = [-2.55, -1.55, 1.55, 2.55];
    for (let i = 0; i < pillarOffsets.length; i++) {
      const px = pillarOffsets[i];
      const pz = -2.2 - Math.abs(px) * 0.28;
      const isOuter = Math.abs(px) > 2;

      const pillarBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 3.8, 0.14),
        new THREE.MeshStandardMaterial({
          color: '#0B1426',
          roughness: 0.32,
          metalness: 0.55,
        }),
      );
      pillarBody.position.set(px, 1.9, pz);
      stageGroup.add(pillarBody);

      const lightStripColor =
        mode === 'trophy'
          ? isOuter
            ? primaryColor
            : goldColor
          : isOuter
            ? goldColor
            : primaryColor;

      const lightStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 3.5, 0.03),
        new THREE.MeshBasicMaterial({ color: lightStripColor }),
      );
      lightStrip.position.set(px, 1.9, pz + 0.08);
      stageGroup.add(lightStrip);
    }

    // Gala pedestal (right side) when in gala mode
    let galaPedestalTopY = 0.94;
    if (mode === 'gala') {
      const galaPedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.26, 0.82, 12),
        new THREE.MeshStandardMaterial({
          color: '#0D172A',
          roughness: 0.25,
          metalness: 0.65,
          flatShading: true,
        }),
      );
      galaPedestal.position.set(0.62, 0.53, 0.18);
      galaPedestal.castShadow = true;
      galaPedestal.receiveShadow = true;
      stageGroup.add(galaPedestal);

      const pedestalCrown = new THREE.Mesh(
        new THREE.TorusGeometry(0.225, 0.012, 6, 20),
        new THREE.MeshBasicMaterial({ color: '#FFC53D' }),
      );
      pedestalCrown.rotation.x = Math.PI / 2;
      pedestalCrown.position.set(0.62, 0.945, 0.18);
      stageGroup.add(pedestalCrown);
      galaPedestalTopY = 0.95;
    }

    // --- 3D Falling Confetti (InstancedMesh) ---
    const CONFETTI_COUNT = 160;
    const confettiGeo = new THREE.PlaneGeometry(0.048, 0.026);
    const confettiMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.32,
      metalness: 0.55,
      side: THREE.DoubleSide,
    });
    const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
    const confettiPalette =
      mode === 'trophy'
        ? [goldColor, new THREE.Color('#FFF3C4'), primaryColor, secondaryColor]
        : [goldColor, new THREE.Color('#FDE68A'), new THREE.Color('#FFFFFF'), primaryColor];

    interface ConfettiPiece {
      x: number;
      y: number;
      z: number;
      vy: number;
      swayPhase: number;
      swaySpeed: number;
      rx: number;
      ry: number;
      rz: number;
      vrx: number;
      vry: number;
    }
    const confettiData: ConfettiPiece[] = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const piece: ConfettiPiece = {
        x: (Math.random() - 0.5) * 4.8,
        y: 0.3 + Math.random() * 4.2,
        z: (Math.random() - 0.5) * 3.4,
        vy: 0.28 + Math.random() * 0.35,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 1.2 + Math.random() * 1.6,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 4.5,
        vry: (Math.random() - 0.5) * 4.5,
      };
      confettiData.push(piece);
      confettiMesh.setColorAt(i, confettiPalette[i % confettiPalette.length]);
    }
    if (confettiMesh.instanceColor) {
      confettiMesh.instanceColor.needsUpdate = true;
    }
    scene.add(confettiMesh);

    // --- Trophy / Ballon d'Or Mount ---
    const trophyRig = new THREE.Group();
    if (mode === 'trophy') {
      trophyRig.position.set(0, 2.02, 0.14);
    } else {
      trophyRig.position.set(0.62, galaPedestalTopY, 0.18);
    }
    scene.add(trophyRig);

    const mountTrophyVisual = (obj: THREE.Object3D) => {
      if (disposed) {
        disposeCeremonyObject3D(obj);
        return;
      }
      if (trophyObject) {
        trophyRig.remove(trophyObject);
        disposeCeremonyObject3D(trophyObject);
      }
      const targetHeight = mode === 'trophy' ? 0.48 : 0.36;
      normalizeGltfModel(obj, targetHeight);
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const mat of mats) {
            if (mat instanceof THREE.MeshStandardMaterial && isGoldOrMetallicTrophyMaterial(mat)) {
              applyStylizedPbrToMaterial(mat, 'metal');
            }
          }
        }
      });
      trophyObject = obj;
      trophyRig.add(obj);
    };

    // Mount procedural trophy immediately so the stage is never empty while GLB loads
    mountTrophyVisual(
      mode === 'trophy'
        ? createProceduralTrophyCup(clubPrimary)
        : createProceduralBallonDor(),
    );

    const loader = new GLTFLoader();

    // Attempt loading trophy_cup_3d.glb (uses Trophy_Cup or Ballon_Dor sub-node if present)
    loader.load(
      '/assets/models/trophy_cup_3d.glb',
      (gltf) => {
        if (disposed) return;
        const cloned = SkeletonUtils.clone(gltf.scene);
        const wantedName = mode === 'trophy' ? 'Trophy_Cup' : 'Ballon_Dor';
        const specific = cloned.getObjectByName(wantedName);
        if (specific) {
          const wrapper = new THREE.Group();
          wrapper.add(specific);
          mountTrophyVisual(wrapper);
        } else if (mode === 'trophy') {
          mountTrophyVisual(cloned);
        }
      },
      undefined,
      () => {
        // Fallback procedural Trophy_Cup / Ballon_Dor is already mounted
      },
    );

    // Load player_3d.glb
    const playerAnchor = new THREE.Group();
    playerAnchor.position.set(mode === 'gala' ? -0.22 : 0, 0.12, 0);
    scene.add(playerAnchor);

    const playerContactShadow = createStudioContactShadow(0.62, 0.46);
    playerAnchor.add(playerContactShadow);

    loader.load(
      '/assets/models/player_3d.glb',
      (gltf) => {
        if (disposed) return;
        const cloned = SkeletonUtils.clone(gltf.scene);
        normalizeGltfModel(cloned, 1.82);

        applyPlayerAppearanceToGltf(
          cloned,
          resolvedVisual.style,
          clubPrimary,
          resolvedVisual.options,
        );

        cloned.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
          const lower = (child.name || '').toLowerCase();
          if (!leftHandBone && (lower.includes('hand_l') || lower.includes('lefthand'))) {
            leftHandBone = child;
          }
          if (!rightHandBone && (lower.includes('hand_r') || lower.includes('righthand'))) {
            rightHandBone = child;
          }
        });

        playerModel = cloned;
        lifeController = createCharacterLifeController(cloned, { blinkEnabled: true });
        playerAnchor.add(cloned);

        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(cloned);
          const clip =
            mode === 'trophy'
              ? findMatchingClip(gltf.animations, [
                  'Lift_Trophy',
                  'Celebrate_Goal',
                  'Celebrate',
                  'Victory',
                  'Idle',
                ])
              : findMatchingClip(gltf.animations, [
                  'Hold_Award',
                  'Celebrate_Goal',
                  'Idle',
                  'Talk',
                ]);
          if (clip) {
            const action = mixer.clipAction(clip);
            action.reset().fadeIn(0.25).play();
          }
        }

        setIsLoading(false);
      },
      undefined,
      () => {
        if (!disposed) {
          setIsLoading(false);
        }
      },
    );

    // --- Resize Observer ---
    const handleResize = () => {
      if (disposed || !container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 180);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // --- Animation Loop ---
    const timer = new THREE.Timer();
    const handPosL = new THREE.Vector3();
    const handPosR = new THREE.Vector3();
    let elapsed = 0;
    let nextFlashAt = 1.4;

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);

      timer.update();
      const delta = Math.min(Math.max(0, timer.getDelta()), 0.05);
      elapsed += delta;

      if (mixer) {
        mixer.update(delta);
      }
      if (lifeController) {
        lifeController.update(delta, elapsed);
      }

      // Smooth cinematic dolly-in + gentle orbit sway
      const introProgress = Math.min(elapsed / 2.6, 1);
      const easeOut = 1 - Math.pow(1 - introProgress, 3);
      const camZ = 3.75 - easeOut * 0.62;
      const camX = Math.sin(elapsed * 0.34) * 0.38;
      const camY = 1.24 + Math.sin(elapsed * 0.45) * 0.04;
      camera.position.set(camX, camY, camZ);
      camera.lookAt(0, mode === 'trophy' ? 1.26 : 1.08, 0);

      // Subtle camera flash pulses
      if (elapsed >= nextFlashAt) {
        flashLight.intensity = 6.5;
        flashLight.position.set((Math.random() - 0.5) * 3.6, 1.4 + Math.random() * 1.2, 2.6);
        nextFlashAt = elapsed + 2.2 + Math.random() * 2.8;
      } else if (flashLight.intensity > 0.05) {
        flashLight.intensity *= Math.pow(0.06, delta * 3.2);
      } else {
        flashLight.intensity = 0;
      }

      // Animate Trophy / Ballon d'Or
      if (mode === 'trophy') {
        let targetY = 2.02 + Math.sin(elapsed * 2.2) * 0.045;
        let targetX = 0;
        let targetZ = 0.12;
        if (leftHandBone && rightHandBone) {
          leftHandBone.getWorldPosition(handPosL);
          rightHandBone.getWorldPosition(handPosR);
          const avgY = (handPosL.y + handPosR.y) * 0.5;
          if (avgY > 1.55) {
            targetX = (handPosL.x + handPosR.x) * 0.5;
            targetY = avgY + 0.04;
            targetZ = (handPosL.z + handPosR.z) * 0.5;
          }
        }
        trophyRig.position.x += (targetX - trophyRig.position.x) * Math.min(1, delta * 8);
        trophyRig.position.y += (targetY - trophyRig.position.y) * Math.min(1, delta * 8);
        trophyRig.position.z += (targetZ - trophyRig.position.z) * Math.min(1, delta * 8);
        trophyRig.rotation.y = Math.sin(elapsed * 0.9) * 0.28;
      } else {
        trophyRig.rotation.y += delta * 0.85;
        trophyRig.position.y = galaPedestalTopY + Math.sin(elapsed * 2.0) * 0.015;
      }

      // Gentle player turn when in gala mode
      if (playerModel && mode === 'gala') {
        playerModel.rotation.y = 0.18 + Math.sin(elapsed * 0.5) * 0.08;
      }

      // Update falling 3D confetti
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const p = confettiData[i];
        p.y -= p.vy * delta;
        p.rx += p.vrx * delta;
        p.ry += p.vry * delta;
        if (p.y < 0.04) {
          p.y = 4.35;
          p.x = (Math.random() - 0.5) * 4.8;
          p.z = (Math.random() - 0.5) * 3.4;
        }
        const swayX = Math.sin(elapsed * p.swaySpeed + p.swayPhase) * 0.14;
        dummy.position.set(p.x + swayX, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, dummy.matrix);
      }
      confettiMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
      if (playerModel) {
        disposeCeremonyObject3D(playerModel);
      }
      if (trophyObject) {
        disposeCeremonyObject3D(trophyObject);
      }
      disposeCeremonyObject3D(playerContactShadow);
      disposeCeremonyObject3D(stageGroup);
      confettiGeo.dispose();
      confettiMat.dispose();
      cone.geometry.dispose();
      coneMat.dispose();
      disposeEnv();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [use2DFallback, webglFailed, mode, clubPrimary, clubSecondary, resolvedVisual]);

  const cleanTitle = sanitizeUiText(title);
  const cleanSubtitle = sanitizeUiText(competitionOrSubtitle);
  const cleanClubName = sanitizeUiText(clubName);
  const cleanStats = sanitizeUiText(statsSummary);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={cleanTitle}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#030711]/92 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="relative aspect-video max-h-[92dvh] w-full max-w-[1160px] overflow-hidden rounded-[14px] border border-white/12 bg-[#050A14] shadow-2xl [@media(max-height:540px)]:h-[92dvh] [@media(max-height:540px)]:aspect-auto">
        {/* 3D Canvas or Clean Fallback */}
        {use2DFallback || webglFailed ? (
          <div
            className="flex h-full w-full flex-col items-center justify-center p-6 text-center"
            style={{
              background: `radial-gradient(circle at 50% 25%, rgba(255, 197, 61, 0.24), transparent 55%), radial-gradient(circle at 50% 85%, ${clubPrimary}44, #050A14 70%)`,
            }}
          >
            {mode === 'trophy' ? (
              <AwardsLaurelIcon className="h-16 w-16 text-[#FFC53D] sm:h-20 sm:w-20" aria-hidden="true" />
            ) : (
              <ChampionCrownIcon className="h-16 w-16 text-[#FFC53D] sm:h-20 sm:w-20" aria-hidden="true" />
            )}
            <div className="mt-4 font-display text-3xl font-bold uppercase tracking-wide text-white sm:text-4xl">
              {cleanTitle}
            </div>
            <div className="mt-1 text-sm font-semibold text-[#FFC53D]">
              {player.name} · {cleanClubName}
            </div>
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}

        {/* Subtle cinematic vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,8,18,0.68) 0%, rgba(4,8,18,0.06) 28%, rgba(4,8,18,0.08) 62%, rgba(4,8,18,0.88) 100%)',
          }}
        />

        {/* Top Broadcast Bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4 sm:p-6 [@media(max-height:540px)]:p-3">
          <div className="flex items-center gap-2.5">
            <span
              className="h-8 w-1 rounded-full"
              style={{ backgroundColor: mode === 'trophy' ? clubPrimary : '#FFC53D' }}
              aria-hidden="true"
            />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FFC53D]">
                {mode === 'trophy' ? 'Cerimônia Oficial de Premiação' : 'Gala Anual de Prêmios'}
              </div>
              <div className="text-xs font-medium tabular-nums text-white/70">
                {cleanSubtitle ? `${cleanSubtitle} · ` : ''}
                Temporada {seasonYear}
              </div>
            </div>
          </div>

          {mode === 'gala' && isUserClub && (
            <div className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/[0.10] border-l-[3px] border-l-[#22C55E] bg-[#191C1A]/90 px-3 py-1.5 text-[11px] font-bold uppercase leading-none tracking-[0.12em] text-[#4ADE80] backdrop-blur-md">
              <AutoSparkIcon className="h-3.5 w-3.5 shrink-0 text-[#FFC53D]" aria-hidden="true" />
              <span>Destaque do Seu Clube</span>
            </div>
          )}
        </div>

        {/* Loading indicator */}
        {isLoading && !use2DFallback && !webglFailed && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-[2px] border border-white/10 border-l-[3px] border-l-[#A9C7FF] bg-[#191C1A]/85 px-4 py-1.5 text-xs font-semibold text-white/80 backdrop-blur-md">
              Preparando palco 3D...
            </div>
          </div>
        )}

        {/* Bottom Broadcast Lower-Third & Controls */}
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4 sm:p-6 [@media(max-height:540px)]:p-3">
          <div className="flex items-end gap-3 sm:gap-4">
            <button
              type="button"
              onClick={onClose}
              className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-[9px] border border-white/15 bg-[#1D201E]/75 px-3 py-2 text-xs font-semibold text-white/75 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white"
            >
              <SkipForwardIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pular</span>
            </button>

            <div className="min-w-0">
              <div className="font-display text-2xl font-bold uppercase leading-none tracking-wide text-[#FFC53D] sm:text-4xl">
                {cleanTitle}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm">
                <span className="font-bold text-white">{player.name}</span>
                <span className="text-white/40">·</span>
                <span className="font-semibold text-[#6CC4F5]">
                  {clubShortName ? `${cleanClubName} (${clubShortName})` : cleanClubName}
                </span>
                {typeof voteShare === 'number' && (
                  <>
                    <span className="text-white/40">·</span>
                    <span className="font-semibold tabular-nums text-[#FFC53D]">
                      {voteShare}% dos votos
                    </span>
                  </>
                )}
              </div>
              {cleanStats && (
                <div className="mt-1 text-xs tabular-nums text-white/70">{cleanStats}</div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-confirm focus-ring inline-flex items-center gap-2 rounded-[9px] px-5 py-2.5 text-xs font-bold uppercase tracking-wider sm:text-sm"
          >
            <span>Continuar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
