import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  applyStudioEnvironment,
  createCharacterLifeController,
  createStudioContactShadow,
  type CharacterLifeController,
  type ClothUniforms,
} from '../../3d/stylizedPbrTextures';
import { resolvePlayer3DAppearance } from '../../game/playerAppearance';
import { loadSettings } from '../../game/storage';
import type { Player } from '../../game/types';
import { PortraitAvatar, type PortraitAppearance } from './PortraitAvatar';
import { RotateOrbitIcon } from './PranchetaIcons';
import {
  applyPlayerAppearanceToGltf,
  disposeObject3D,
  isWebGLAvailable,
  normalizeGltfModel,
  resolveCharacterStyle,
  resolveGoalkeeperKitColors,
  type Player3DAppearanceOptions,
  type ResolvedCharacterStyle,
} from './PressConference3DStage';

export interface Player3DPreviewProps {
  player: Player;
  clubPrimary: string;
  clubSecondary?: string;
  clubId?: string;
  clubName?: string;
  clubShortName?: string;
  clubBadgePattern?: string;
  shirtNumber?: number;
  isCaptain?: boolean;
  economyMode?: boolean;
  fullBodyBorderless?: boolean;
  className?: string;
}

interface ResolvedPlayer3DVisual {
  style: ResolvedCharacterStyle;
  hairStyleOverride: string;
  beardStyleOverride: string;
  faceShapeOverride: string;
  heightScale?: number;
  tattooStyle?: string;
  tattooSeed?: number;
  portraitAppearance: PortraitAppearance;
  isGoalkeeper: boolean;
  isCaptain: boolean;
}

const THREE_QUARTER_YAW = 0.32;

function resolveStudioRimColor(
  kitPrimary: string,
  kitSecondary: string,
  isGoalkeeper: boolean,
): THREE.Color {
  const secondary = new THREE.Color(kitSecondary || '#FFFFFF');
  const hsl = { h: 0, s: 0, l: 0 };
  secondary.getHSL(hsl);
  const base =
    !isGoalkeeper && hsl.l >= 0.28
      ? secondary
      : new THREE.Color(kitPrimary || '#6CC4F5').lerp(secondary, 0.35);
  return base.lerp(new THREE.Color('#FFFFFF'), 0.38);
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

function buildResolvedPlayerVisual(
  player: Player,
  isCaptain: boolean,
): ResolvedPlayer3DVisual {
  const appearance = resolvePlayer3DAppearance({
    id: player.id,
    name: player.name,
    nationality: player.nationality,
    age: player.age,
    position: player.position,
    heightCm: player.heightCm,
    isCaptain,
  });

  const extended = appearance as typeof appearance & {
    tattooStyle?: string;
    tattooSeed?: number;
    heightScale?: number;
  };

  const portraitHairStyle = toPortraitHairStyle(String(appearance.hairStyle));
  const portraitBeardStyle = toPortraitBeardStyle(String(appearance.beardStyle));
  const portraitFaceShape = toPortraitFaceShape(String(appearance.faceShape));

  const baseStyle = resolveCharacterStyle(player.id, {
    skinTone: appearance.skinTone,
    faceShape: portraitFaceShape,
    hairStyle: portraitHairStyle,
    hairColor: appearance.hairColor,
    beardStyle: portraitBeardStyle,
    eyeColor: appearance.eyeColor,
    faceWidth: appearance.faceWidth,
    headHeight: appearance.headHeight,
    shoulderWidth: appearance.shoulderWidth,
    outfit: 'camisa',
  });

  const portraitAppearance: PortraitAppearance = {
    skinTone: appearance.skinTone,
    faceShape: portraitFaceShape,
    hairStyle: portraitHairStyle,
    hairColor: appearance.hairColor,
    beardStyle: portraitBeardStyle,
    eyeColor: appearance.eyeColor,
    outfit: 'camisa',
  };

  return {
    style: baseStyle,
    hairStyleOverride: String(appearance.hairStyle),
    beardStyleOverride: String(appearance.beardStyle),
    faceShapeOverride: String(appearance.faceShape),
    heightScale: extended.heightScale,
    tattooStyle: extended.tattooStyle,
    tattooSeed: extended.tattooSeed,
    portraitAppearance,
    isGoalkeeper: appearance.isGoalkeeper,
    isCaptain: Boolean(appearance.isCaptain ?? isCaptain),
  };
}

export function Player3DPreview({
  player,
  clubPrimary,
  clubSecondary = '#FFFFFF',
  clubId,
  clubName,
  clubShortName,
  clubBadgePattern,
  shirtNumber,
  isCaptain = false,
  economyMode,
  fullBodyBorderless = false,
  className = '',
}: Player3DPreviewProps) {
  const isEconomyMode = economyMode ?? Boolean(loadSettings().economyMode);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modelRef = useRef<THREE.Object3D | null>(null);
  const rimLightRef = useRef<THREE.SpotLight | null>(null);
  const pedestalRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const [webglFailed, setWebglFailed] = useState<boolean>(() => !isWebGLAvailable());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const clothUniformsRef = useRef<ClothUniforms>({
    uClothTime: { value: 0 },
    uClothSpin: { value: 0 },
  });

  const resolvedVisual = useMemo(
    () => buildResolvedPlayerVisual(player, isCaptain),
    [player, isCaptain],
  );

  const activeKitPrimary = useMemo(
    () =>
      resolvedVisual.isGoalkeeper
        ? resolveGoalkeeperKitColors(clubPrimary).primary
        : clubPrimary || '#1D4ED8',
    [resolvedVisual.isGoalkeeper, clubPrimary],
  );

  const visualRef = useRef<ResolvedPlayer3DVisual>(resolvedVisual);
  visualRef.current = resolvedVisual;
  const effectiveShirtNumber = shirtNumber ?? player.shirtNumber;
  const shirtNumberRef = useRef<number | undefined>(effectiveShirtNumber);
  shirtNumberRef.current = effectiveShirtNumber;
  const playerAgeRef = useRef<number>(player.age);
  playerAgeRef.current = player.age;
  const clubPrimaryRef = useRef<string>(clubPrimary);
  clubPrimaryRef.current = clubPrimary;
  const clubSecondaryRef = useRef<string>(clubSecondary);
  clubSecondaryRef.current = clubSecondary;
  const clubHint = useMemo(
    () => ({
      id: clubId,
      name: clubName,
      shortName: clubShortName,
      badgePattern: clubBadgePattern,
    }),
    [clubId, clubName, clubShortName, clubBadgePattern],
  );
  const clubHintRef = useRef(clubHint);
  clubHintRef.current = clubHint;
  const activeKitPrimaryRef = useRef<string>(activeKitPrimary);
  activeKitPrimaryRef.current = activeKitPrimary;

  // Interactive 360° yaw refs (never recreate WebGLRenderer on player change)
  const targetYawRef = useRef<number>(THREE_QUARTER_YAW);
  const currentYawRef = useRef<number>(THREE_QUARTER_YAW);
  const autoRotateRef = useRef<boolean>(false);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    axis: 'none' | 'horizontal' | 'vertical';
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    axis: 'none',
  });

  // Instantaneous in-place player update WITHOUT recreating WebGLRenderer or reloading GLB
  useEffect(() => {
    const options: Player3DAppearanceOptions = {
      clubSecondary,
      clubHint,
      isGoalkeeper: resolvedVisual.isGoalkeeper,
      isCaptain: resolvedVisual.isCaptain,
      shirtNumber: effectiveShirtNumber,
      hairStyleOverride: resolvedVisual.hairStyleOverride,
      beardStyleOverride: resolvedVisual.beardStyleOverride,
      faceShapeOverride: resolvedVisual.faceShapeOverride,
      heightScale: resolvedVisual.heightScale,
      tattooStyle: resolvedVisual.tattooStyle,
      tattooSeed: resolvedVisual.tattooSeed,
      clothUniforms: clothUniformsRef.current,
      playerAge: player.age,
      heightCm: player.heightCm,
      weightKg: Math.round(
        ((player.heightCm ?? 180) / 100) ** 2 *
          (22.6 + (((player.attributes?.phy ?? 68) - 65) / 35) * 1.8),
      ),
      position: player.position,
    };

    if (modelRef.current) {
      applyPlayerAppearanceToGltf(
        modelRef.current,
        resolvedVisual.style,
        clubPrimary,
        options,
      );
    }

    if (rimLightRef.current) {
      const nextRim = resolveStudioRimColor(
        activeKitPrimary,
        clubSecondary,
        resolvedVisual.isGoalkeeper,
      );
      rimLightRef.current.color.copy(nextRim);
    }

    if (pedestalRingMatRef.current) {
      pedestalRingMatRef.current.color.set(activeKitPrimary);
    }
  }, [resolvedVisual, effectiveShirtNumber, clubPrimary, clubSecondary, clubHint, activeKitPrimary]);

  // One-time Three.js studio setup & player_3d.glb load
  useEffect(() => {
    if (isEconomyMode || webglFailed) return;
    const container = containerRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      setWebglFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: fullBodyBorderless,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    let disposed = false;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = fullBodyBorderless ? 1.18 : 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (fullBodyBorderless) {
      renderer.setClearColor(0x000000, 0);
    }
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    if (!fullBodyBorderless) {
      scene.background = new THREE.Color('#08111F');
      scene.fog = new THREE.FogExp2('#08111F', 0.13);
    }
    const disposeEnv = applyStudioEnvironment(renderer, scene, {
      intensity: 0.30,
      exposure: 1.08,
    });

    const initialW = container.clientWidth || 320;
    const initialH = container.clientHeight || (fullBodyBorderless ? 540 : 190);
    const initialAspect = initialW / Math.max(1, initialH);
    const camera = new THREE.PerspectiveCamera(
      fullBodyBorderless ? 26 : 30,
      initialAspect,
      0.1,
      25,
    );
    const applyCameraFraming = (aspect: number) => {
      if (fullBodyBorderless) {
        const halfFovRad = THREE.MathUtils.degToRad(13);
        const zForHeight = 0.96 / Math.tan(halfFovRad);
        const zForWidth = 0.44 / (Math.tan(halfFovRad) * Math.max(0.32, aspect));
        const camZ = Math.max(zForHeight, zForWidth);
        camera.position.set(0, 0.92, camZ);
        camera.lookAt(0, 0.85, 0);
      } else {
        camera.position.set(0, 1.32, 1.88);
        camera.lookAt(0, 1.18, 0);
      }
    };
    applyCameraFraming(initialAspect);
    renderer.setSize(initialW, initialH, false);

    // ================= STUDIO 3-POINT LIGHTING (HIGH-CONTRAST LOW-POLY) =================
    const hemiLight = new THREE.HemisphereLight('#CFE2FF', '#121A30', 0.40);
    scene.add(hemiLight);

    // Warm key light (front-left 45° for crisp sculpted low-poly planes)
    const keyLight = new THREE.SpotLight('#FFE8C8', 38, 12, Math.PI / 3.0, 0.45, 1.35);
    keyLight.position.set(-1.80, 2.90, 1.95);
    keyLight.target.position.set(0, 1.12, 0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight, keyLight.target);

    // Cool bluish rear rim light (#9BB8FF blended with studio club accent) to carve silhouette against dark UI
    const initialRimColor = resolveStudioRimColor(
      activeKitPrimaryRef.current,
      clubSecondaryRef.current,
      visualRef.current.isGoalkeeper,
    ).lerp(new THREE.Color('#9BB8FF'), 0.55);
    const rimLight = new THREE.SpotLight(
      initialRimColor,
      56,
      10.5,
      Math.PI / 2.5,
      0.58,
      1.2,
    );
    rimLight.position.set(1.55, 2.25, -1.65);
    rimLight.target.position.set(0, 1.16, 0);
    scene.add(rimLight, rimLight.target);
    rimLightRef.current = rimLight;

    // Subtle cool side fill light (keeps shadow planes rich, never washed out)
    const fillLight = new THREE.DirectionalLight('#6E9BE8', 0.34);
    fillLight.position.set(2.55, 1.20, 0.70);
    scene.add(fillLight);

    // ================= STUDIO FLOOR & PEDESTAL RING =================
    if (!fullBodyBorderless) {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(4.0, 48),
        new THREE.MeshStandardMaterial({
          color: '#151816',
          roughness: 0.78,
          metalness: 0.14,
        }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
    }

    const contactShadow = createStudioContactShadow(0.55, 0.50);
    scene.add(contactShadow);

    if (!fullBodyBorderless) {
      const pedestalRingMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(activeKitPrimaryRef.current),
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      });
      pedestalRingMatRef.current = pedestalRingMat;
      const pedestalRing = new THREE.Mesh(
        new THREE.RingGeometry(0.44, 0.47, 48),
        pedestalRingMat,
      );
      pedestalRing.rotation.x = -Math.PI / 2;
      pedestalRing.position.y = 0.006;
      scene.add(pedestalRing);
    }

    // ================= PLAYER 3D PIVOT & GLB LOADER =================
    const playerPivot = new THREE.Group();
    playerPivot.rotation.y = currentYawRef.current;
    scene.add(playerPivot);

    let mixer: THREE.AnimationMixer | null = null;
    let lifeCtrl: CharacterLifeController | null = null;
    let hasIdleClip = false;
    const loader = new GLTFLoader();

    loader.load(
      '/assets/models/player_3d.glb',
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const model = gltf.scene;
        normalizeGltfModel(model, 1.68);

        const v = visualRef.current;
        applyPlayerAppearanceToGltf(model, v.style, clubPrimaryRef.current, {
          clubSecondary: clubSecondaryRef.current,
          clubHint: clubHintRef.current,
          isGoalkeeper: v.isGoalkeeper,
          isCaptain: v.isCaptain,
          shirtNumber: shirtNumberRef.current,
          hairStyleOverride: v.hairStyleOverride,
          beardStyleOverride: v.beardStyleOverride,
          faceShapeOverride: v.faceShapeOverride,
          heightScale: v.heightScale,
          tattooStyle: v.tattooStyle,
          tattooSeed: v.tattooSeed,
          clothUniforms: clothUniformsRef.current,
        });

        playerPivot.add(model);
        modelRef.current = model;
        lifeCtrl = createCharacterLifeController(model, {
          blinkEnabled: true,
          headMicroMotion: true,
        });

        if (gltf.animations && gltf.animations.length > 0) {
          const idleClip =
            gltf.animations.find((clip) => clip.name === 'Idle_Breathing') ??
            gltf.animations.find((clip) => /^idle/i.test(clip.name));
          if (idleClip) {
            mixer = new THREE.AnimationMixer(model);
            const action = mixer.clipAction(idleClip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.play();
            hasIdleClip = true;
          }
        }

        setIsLoading(false);
      },
      undefined,
      () => {
        if (disposed) return;
        setIsLoading(false);
        setWebglFailed(true);
      },
    );

    // ================= RESIZE OBSERVER =================
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.round(entry.contentRect.width));
        const h = Math.max(1, Math.round(entry.contentRect.height));
        const nextAspect = w / h;
        camera.aspect = nextAspect;
        applyCameraFraming(nextAspect);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    // ================= ANIMATION LOOP =================
    let rafId = 0;
    let elapsed = 0;
    let prevYaw = currentYawRef.current;
    let clothSpinSpring = 0;
    let clothSpinVel = 0;
    const timer = new THREE.Timer();

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      timer.update();
      const delta = Math.min(Math.max(0, timer.getDelta()), 0.05);
      elapsed += delta;

      if (autoRotateRef.current && !dragStateRef.current.active) {
        targetYawRef.current += delta * 0.65;
      }

      const lerpAlpha = 1 - Math.exp(-10 * delta);
      currentYawRef.current = THREE.MathUtils.lerp(
        currentYawRef.current,
        targetYawRef.current,
        lerpAlpha,
      );
      playerPivot.rotation.y = currentYawRef.current;

      // Real-time cloth inertia driven by angular spin velocity + spring damping
      const spinVel = (currentYawRef.current - prevYaw) / Math.max(0.008, delta);
      prevYaw = currentYawRef.current;
      const targetSpin = THREE.MathUtils.clamp(spinVel, -5.5, 5.5);
      const springAccel = (targetSpin - clothSpinSpring) * 34.0 - clothSpinVel * 7.2;
      clothSpinVel += springAccel * delta;
      clothSpinSpring += clothSpinVel * delta;
      clothUniformsRef.current.uClothSpin.value = clothSpinSpring;
      clothUniformsRef.current.uClothTime.value = elapsed;

      if (mixer) {
        mixer.update(delta);
      } else if (!hasIdleClip && modelRef.current) {
        // Subtle procedural breathing fallback when GLB has no Idle* animation clip
        const breath = Math.sin(elapsed * 2.2);
        playerPivot.position.y = breath * 0.006;
        playerPivot.scale.y = 1 + breath * 0.005;
      }

      if (lifeCtrl) {
        lifeCtrl.update(delta, elapsed);
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      modelRef.current = null;
      rimLightRef.current = null;
      pedestalRingMatRef.current = null;
      lifeCtrl = null;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
      disposeEnv();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isEconomyMode, webglFailed, fullBodyBorderless]);

  const handleToggleRotate = () => {
    setAutoRotate((prev) => {
      const next = !prev;
      autoRotateRef.current = next;
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      axis: e.pointerType === 'mouse' ? 'horizontal' : 'none',
    };
    if (e.pointerType === 'mouse') {
      if (autoRotateRef.current) {
        autoRotateRef.current = false;
        setAutoRotate(false);
      }
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore if capture is unavailable
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    if (drag.axis === 'none') {
      const totalDx = Math.abs(e.clientX - drag.startX);
      const totalDy = Math.abs(e.clientY - drag.startY);
      if (totalDx < 5 && totalDy < 5) return;
      if (totalDy > totalDx * 1.15) {
        drag.axis = 'vertical';
        drag.active = false;
        drag.pointerId = null;
        return;
      }
      drag.axis = 'horizontal';
      drag.lastX = e.clientX;
      if (autoRotateRef.current) {
        autoRotateRef.current = false;
        setAutoRotate(false);
      }
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore if capture is unavailable
      }
      return;
    }

    if (drag.axis !== 'horizontal') return;
    const dx = e.clientX - drag.lastX;
    drag.lastX = e.clientX;
    targetYawRef.current += dx * 0.012;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (drag.pointerId !== e.pointerId) return;
    drag.active = false;
    drag.pointerId = null;
    drag.axis = 'none';
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  // Clean fallback to PortraitAvatar when WebGL is unavailable or Economy Mode is enabled
  if (isEconomyMode || webglFailed) {
    return (
      <div
        className={`relative flex h-[180px] w-full items-center justify-center overflow-hidden rounded-[6px] border border-white/10 bg-[#08111F] sm:h-[200px] ${className}`}
      >
        <div
          className="rounded-[6px] p-1 shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
          style={{
            boxShadow: `0 0 0 1px ${activeKitPrimary}66, 0 10px 24px rgba(0,0,0,0.45)`,
          }}
        >
          <PortraitAvatar
            seed={player.id}
            name={player.name}
            size={128}
            accentColor={activeKitPrimary}
            appearance={resolvedVisual.portraitAppearance}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        fullBodyBorderless
          ? `relative h-full w-full overflow-hidden bg-transparent select-none ${className}`
          : `relative h-[180px] w-full overflow-hidden rounded-[6px] border border-white/10 bg-[#08111F] select-none sm:h-[200px] ${className}`
      }
    >
      {/* Interactive 360° 3D Viewport */}
      <div
        ref={containerRef}
        role="img"
        aria-label={`Modelo 3D de ${player.name}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{ touchAction: 'pan-y' }}
        className={`h-full w-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      />

      {/* Loading overlay while player_3d.glb streams in */}
      {isLoading && (
        <div
          className={`pointer-events-none absolute inset-0 flex items-center justify-center ${
            fullBodyBorderless ? 'bg-transparent' : 'bg-[#08111F]/70'
          }`}
        >
          <span className="tabular-nums text-[10px] font-semibold uppercase tracking-wider text-white/60">
            Carregando 3D...
          </span>
        </div>
      )}

      {/* Discreet 'Girar' toggle button (bottom-right) */}
      <button
        type="button"
        onClick={handleToggleRotate}
        aria-pressed={autoRotate}
        title={autoRotate ? 'Parar rotação 360°' : 'Girar modelo 360°'}
        className={`focus-ring absolute bottom-2 right-2 inline-flex min-h-[28px] items-center gap-1 rounded-[8px] px-2.5 py-1 text-[10px] font-semibold tabular-nums transition-colors ${
          autoRotate
            ? 'bg-white text-[#121316]'
            : 'border border-white/12 bg-[#141517]/70 text-[#D9E2EA] hover:border-white/30 hover:text-white'
        }`}
      >
        <RotateOrbitIcon className={`h-3 w-3 ${autoRotate ? 'animate-spin' : ''}`} aria-hidden="true" />
        <span>Girar</span>
      </button>
    </div>
  );
}
