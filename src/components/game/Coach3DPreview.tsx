import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PortraitAvatar } from './PortraitAvatar';
import { RotateOrbitIcon } from './PranchetaIcons';
import {
  applyCoachAppearanceToGltf,
  disposeObject3D,
  isWebGLAvailable,
  normalizeGltfModel,
  resolveCharacterStyle,
  type ResolvedCharacterStyle,
  type StageCharacterAppearance,
} from './PressConference3DStage';

export interface Coach3DPreviewProps {
  appearance?: StageCharacterAppearance;
  clubPrimary: string;
  seed?: string | number;
  name?: string;
  className?: string;
}

type ViewPreset = 'front' | 'threeQuarter' | 'auto';

const FRONT_YAW = 0;
const THREE_QUARTER_YAW = 0.42;

export function Coach3DPreview({
  appearance,
  clubPrimary,
  seed = 12,
  name = 'Treinador',
  className = '',
}: Coach3DPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modelRef = useRef<THREE.Object3D | null>(null);
  const rimLightRef = useRef<THREE.SpotLight | null>(null);
  const pedestalRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const [webglFailed, setWebglFailed] = useState<boolean>(() => !isWebGLAvailable());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [viewPreset, setViewPreset] = useState<ViewPreset>('threeQuarter');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const appearanceKey = JSON.stringify(appearance ?? null);
  const stableAppearance = useMemo(
    () => (appearance ? { ...appearance } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [appearanceKey],
  );

  const resolvedStyleRef = useRef<ResolvedCharacterStyle>(
    resolveCharacterStyle(seed, stableAppearance),
  );
  const clubPrimaryRef = useRef<string>(clubPrimary);
  clubPrimaryRef.current = clubPrimary;

  // Interactive yaw & preset refs (avoid re-creating renderer)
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

  // Reactively update 3D coach appearance & club rim light WITHOUT recreating WebGLRenderer
  useEffect(() => {
    const resolved = resolveCharacterStyle(seed, stableAppearance);
    resolvedStyleRef.current = resolved;

    if (modelRef.current) {
      applyCoachAppearanceToGltf(modelRef.current, resolved, clubPrimary);
    }

    if (rimLightRef.current) {
      const nextRimColor = new THREE.Color(clubPrimary || '#1D4ED8').lerp(
        new THREE.Color('#FFFFFF'),
        0.22,
      );
      rimLightRef.current.color.copy(nextRimColor);
    }

    if (pedestalRingMatRef.current) {
      pedestalRingMatRef.current.color.set(clubPrimary || '#6CC4F5');
    }
  }, [seed, stableAppearance, clubPrimary]);

  // One-time Three.js studio setup & coach_3d.glb load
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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#08111F');
    scene.fog = new THREE.FogExp2('#08111F', 0.14);

    const initialW = container.clientWidth || 280;
    const initialH = container.clientHeight || 300;
    const camera = new THREE.PerspectiveCamera(31, initialW / Math.max(1, initialH), 0.1, 25);
    camera.position.set(0, 1.38, 1.72);
    camera.lookAt(0, 1.24, 0);
    renderer.setSize(initialW, initialH, false);

    // ================= STUDIO LIGHTING =================
    const hemiLight = new THREE.HemisphereLight('#DCEBFF', '#0E1729', 0.72);
    scene.add(hemiLight);

    // Soft warm key light (front-left)
    const keyLight = new THREE.SpotLight('#FFF4E2', 36, 12, Math.PI / 3.1, 0.65, 1.35);
    keyLight.position.set(-1.45, 2.95, 2.35);
    keyLight.target.position.set(0, 1.15, 0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight, keyLight.target);

    // Club-colored rim light (back-right separation)
    const initialRimColor = new THREE.Color(clubPrimaryRef.current || '#1D4ED8').lerp(
      new THREE.Color('#FFFFFF'),
      0.22,
    );
    const rimLight = new THREE.SpotLight(initialRimColor, 42, 10, Math.PI / 2.6, 0.7, 1.25);
    rimLight.position.set(1.65, 2.35, -1.55);
    rimLight.target.position.set(0, 1.22, 0);
    scene.add(rimLight, rimLight.target);
    rimLightRef.current = rimLight;

    // Subtle cool fill light (front-right)
    const fillLight = new THREE.DirectionalLight('#B8D4FF', 0.78);
    fillLight.position.set(2.1, 1.7, 1.85);
    scene.add(fillLight);

    // ================= STUDIO FLOOR & CONTACT SHADOW =================
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#091324',
      roughness: 0.78,
      metalness: 0.14,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle contact shadow disc beneath the coach
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 256;
    contactCanvas.height = 256;
    const cctx = contactCanvas.getContext('2d');
    if (cctx) {
      const grad = cctx.createRadialGradient(128, 128, 16, 128, 128, 124);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      cctx.fillStyle = grad;
      cctx.fillRect(0, 0, 256, 256);
    }
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), contactMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.004;
    scene.add(contactShadow);

    // Subtle glowing accent ring on studio floor
    const pedestalRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(clubPrimaryRef.current || '#6CC4F5'),
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    pedestalRingMatRef.current = pedestalRingMat;
    const pedestalRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.49, 48), pedestalRingMat);
    pedestalRing.rotation.x = -Math.PI / 2;
    pedestalRing.position.y = 0.006;
    scene.add(pedestalRing);

    // ================= COACH 3D PIVOT & GLB LOADER =================
    const coachPivot = new THREE.Group();
    coachPivot.rotation.y = currentYawRef.current;
    scene.add(coachPivot);

    let mixer: THREE.AnimationMixer | null = null;
    const loader = new GLTFLoader();

    loader.load(
      '/assets/models/coach_3d.glb',
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const model = gltf.scene;
        normalizeGltfModel(model, 1.68);
        applyCoachAppearanceToGltf(model, resolvedStyleRef.current, clubPrimaryRef.current);

        coachPivot.add(model);
        modelRef.current = model;

        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          const idleTalkClip =
            gltf.animations.find((clip) => clip.name === 'Idle_Talk') ?? gltf.animations[0];
          const action = mixer.clipAction(idleTalkClip);
          action.play();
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
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    // ================= ANIMATION LOOP =================
    let rafId = 0;
    const timer = new THREE.Timer();

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      timer.update();
      const delta = Math.min(Math.max(0, timer.getDelta()), 0.05);

      if (autoRotateRef.current && !dragStateRef.current.active) {
        targetYawRef.current += delta * 0.58;
      }

      const lerpAlpha = 1 - Math.exp(-10 * delta);
      currentYawRef.current = THREE.MathUtils.lerp(
        currentYawRef.current,
        targetYawRef.current,
        lerpAlpha,
      );
      coachPivot.rotation.y = currentYawRef.current;

      if (mixer) {
        mixer.update(delta);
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
  }, [webglFailed]);

  const handleSelectPreset = (preset: ViewPreset) => {
    setViewPreset(preset);
    if (preset === 'front') {
      autoRotateRef.current = false;
      targetYawRef.current = FRONT_YAW;
    } else if (preset === 'threeQuarter') {
      autoRotateRef.current = false;
      targetYawRef.current = THREE_QUARTER_YAW;
    } else {
      autoRotateRef.current = true;
    }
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
      autoRotateRef.current = false;
      if (viewPreset === 'auto') {
        setViewPreset('threeQuarter');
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
      autoRotateRef.current = false;
      if (viewPreset === 'auto') {
        setViewPreset('threeQuarter');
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
    targetYawRef.current += dx * 0.0115;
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

  // Automatic fallback to PortraitAvatar when WebGL is unavailable
  if (webglFailed) {
    return (
      <div
        className={`relative flex h-[240px] sm:h-[300px] w-full flex-col items-center justify-center overflow-hidden rounded-[10px] border border-white/15 bg-[#08111F] p-4 ${className}`}
      >
        <div className="rounded-[10px] p-1 ring-1 ring-[#6CC4F5]/45 shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
          <PortraitAvatar
            seed={seed}
            name={name}
            size={156}
            accentColor={clubPrimary}
            appearance={stableAppearance}
          />
        </div>
        <span className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-[#9EB2C9]">
          Modo 2D (3D indisponível)
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative h-[240px] sm:h-[300px] w-full overflow-hidden rounded-[10px] border border-white/15 bg-[#08111F] shadow-[0_14px_34px_rgba(0,0,0,0.52)] select-none ${className}`}
    >
      {/* Interactive 3D Viewport */}
      <div
        ref={containerRef}
        role="img"
        aria-label={`Pré-visualização 3D do treinador ${name}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{ touchAction: 'pan-y' }}
        className={`h-full w-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      />

      {/* Subtle top-left studio hint */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-[9px] border border-white/10 bg-[#08111F]/75 px-2 py-0.5 backdrop-blur-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#6CC4F5]" />
        <span className="text-[10px] font-semibold tracking-wide text-[#D9E2EA]">
          Arraste para girar
        </span>
      </div>

      {/* Loading overlay while coach_3d.glb streams in */}
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#08111F]/70">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6CC4F5]">
            Carregando modelo 3D...
          </span>
        </div>
      )}

      {/* Discreet camera angle controls on bottom bar */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-gradient-to-t from-[#050B16]/90 via-[#050B16]/55 to-transparent px-2.5 pb-2.5 pt-5">
        {(
          [
            { id: 'front' as ViewPreset, label: 'Frente' },
            { id: 'threeQuarter' as ViewPreset, label: '3/4' },
            { id: 'auto' as ViewPreset, label: 'Girar' },
          ] as const
        ).map((btn) => {
          const active = viewPreset === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => handleSelectPreset(btn.id)}
              className={`focus-ring inline-flex min-h-[30px] items-center gap-1 rounded-[9px] px-2.5 py-1 text-[10px] font-bold tabular-nums transition-colors ${
                active
                  ? 'bg-[#6CC4F5] text-[#08111F]'
                  : 'border border-white/15 bg-[#08111F]/80 text-[#D9E2EA] hover:border-[#6CC4F5]/60 hover:text-white'
              }`}
            >
              {btn.id === 'auto' && (
                <RotateOrbitIcon className={`h-3 w-3 ${active ? 'animate-spin' : ''}`} aria-hidden="true" />
              )}
              {btn.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
