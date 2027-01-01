import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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
  const clubPrimaryRef = useRef<string>(clubPrimary);
  clubPrimaryRef.current = clubPrimary;
  const clubSecondaryRef = useRef<string>(clubSecondary);
  clubSecondaryRef.current = clubSecondary;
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
      isGoalkeeper: resolvedVisual.isGoalkeeper,
      isCaptain: resolvedVisual.isCaptain,
      hairStyleOverride: resolvedVisual.hairStyleOverride,
      beardStyleOverride: resolvedVisual.beardStyleOverride,
      faceShapeOverride: resolvedVisual.faceShapeOverride,
      heightScale: resolvedVisual.heightScale,
      tattooStyle: resolvedVisual.tattooStyle,
      tattooSeed: resolvedVisual.tattooSeed,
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
      const nextRim = new THREE.Color(activeKitPrimary).lerp(
        new THREE.Color('#FFFFFF'),
        0.24,
      );
      rimLightRef.current.color.copy(nextRim);
    }

    if (pedestalRingMatRef.current) {
      pedestalRingMatRef.current.color.set(activeKitPrimary);
    }
  }, [resolvedVisual, clubPrimary, clubSecondary, activeKitPrimary]);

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

    // ================= STUDIO LIGHTING =================
    const hemiLight = new THREE.HemisphereLight('#E0EEFF', '#0D1729', 0.78);
    scene.add(hemiLight);

    // Soft warm key light (front-left)
    const keyLight = new THREE.SpotLight('#FFF4E4', 34, 12, Math.PI / 3.0, 0.65, 1.35);
    keyLight.position.set(-1.45, 2.85, 2.25);
    keyLight.target.position.set(0, 1.12, 0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight, keyLight.target);

    // Kit-colored rim light (back-right separation)
    const initialRimColor = new THREE.Color(activeKitPrimaryRef.current).lerp(
      new THREE.Color('#FFFFFF'),
      0.24,
    );
    const rimLight = new THREE.SpotLight(
      initialRimColor,
      40,
      10,
      Math.PI / 2.6,
      0.7,
      1.25,
    );
    rimLight.position.set(1.6, 2.3, -1.5);
    rimLight.target.position.set(0, 1.18, 0);
    scene.add(rimLight, rimLight.target);
    rimLightRef.current = rimLight;

    // Cool fill light (front-right)
    const fillLight = new THREE.DirectionalLight('#B8D6FF', 0.82);
    fillLight.position.set(2.0, 1.65, 1.8);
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

    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 256;
    contactCanvas.height = 256;
    const cctx = contactCanvas.getContext('2d');
    if (cctx) {
      const grad = cctx.createRadialGradient(128, 128, 14, 128, 128, 124);
      grad.addColorStop(0, fullBodyBorderless ? 'rgba(0, 0, 0, 0.52)' : 'rgba(0, 0, 0, 0.65)');
      grad.addColorStop(0.55, fullBodyBorderless ? 'rgba(0, 0, 0, 0.18)' : 'rgba(0, 0, 0, 0.25)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      cctx.fillStyle = grad;
      cctx.fillRect(0, 0, 256, 256);
    }
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(fullBodyBorderless ? 1.05 : 1.2, fullBodyBorderless ? 0.75 : 1.2),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.004;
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
          isGoalkeeper: v.isGoalkeeper,
          isCaptain: v.isCaptain,
          hairStyleOverride: v.hairStyleOverride,
          beardStyleOverride: v.beardStyleOverride,
          faceShapeOverride: v.faceShapeOverride,
          heightScale: v.heightScale,
          tattooStyle: v.tattooStyle,
          tattooSeed: v.tattooSeed,
        });

        playerPivot.add(model);
        modelRef.current = model;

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

      if (mixer) {
        mixer.update(delta);
      } else if (!hasIdleClip && modelRef.current) {
        // Subtle procedural breathing fallback when GLB has no Idle* animation clip
        const breath = Math.sin(elapsed * 2.2);
        playerPivot.position.y = breath * 0.006;
        playerPivot.scale.y = 1 + breath * 0.005;
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      modelRef.current = null;
      rimLightRef.current = null;
      pedestalRingMatRef.current = null;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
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
