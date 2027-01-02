import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { TrophyRecord } from '../../game/types';
import { resolveTrophyModelUrl } from '../../game/trophyCatalog';
import { isWebGLAvailable } from './PressConference3DStage';
import { applyTrophyEnvironment, cloneTrophyModel, tintUnearnedTrophy } from './trophyGltf';

type TrophyStyleKind = 'continental' | 'league' | 'cup' | 'state';

function resolveTrophyStyle(t: { title: string; competition: string; tier: 1 | 2 | 3 | 4 }): TrophyStyleKind {
  const hay = `${t.title} ${t.competition}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (
    hay.includes('libertadores') ||
    hay.includes('sul-americana') ||
    hay.includes('continental') ||
    hay.includes('champions') ||
    hay.includes('mundial')
  ) {
    return 'continental';
  }
  if (hay.includes('copa')) return 'cup';
  if (hay.includes('paulist') || hay.includes('carioc') || hay.includes('mineir') || hay.includes('gauch') || hay.includes('estadual')) {
    return 'state';
  }
  return t.tier === 1 ? 'league' : 'state';
}

function createPlaqueTexture(year: number, title: string, earned: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = earned ? '#241B0F' : '#181C1A';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = earned ? '#E5B869' : '#4B5550';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 88);

    ctx.fillStyle = earned ? '#F5C451' : '#8B948E';
    ctx.font = '800 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(earned ? String(year) : 'VAGA ABERTA', 128, 34);

    ctx.fillStyle = earned ? '#F4EFE6' : '#64706A';
    ctx.font = '700 16px sans-serif';
    const clean = title.replace(/\s*&\s*/g, ' e ').trim().toUpperCase().slice(0, 20);
    ctx.fillText(earned ? clean : 'PRÓXIMA TAÇA', 128, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTrophyMesh(
  kind: TrophyStyleKind,
  tier: 1 | 2 | 3 | 4,
  clubPrimary: string,
  earned: boolean,
): THREE.Group {
  const g = new THREE.Group();

  const metalColor =
    !earned
      ? '#4A524E'
      : kind === 'continental'
        ? '#E5E7EB'
        : tier === 1 || kind === 'cup'
          ? '#F5C451'
          : tier === 2
            ? '#D1D5DB'
            : '#D9923B';

  const metalMat = new THREE.MeshStandardMaterial({
    color: metalColor,
    metalness: earned ? 0.86 : 0.25,
    roughness: earned ? 0.22 : 0.72,
    emissive: earned ? (tier === 1 ? '#452E06' : '#1E2421') : '#000000',
    emissiveIntensity: earned ? 0.22 : 0,
    transparent: !earned,
    opacity: earned ? 1 : 0.34,
    flatShading: true,
  });

  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: '#F5C451',
    metalness: 0.85,
    roughness: 0.2,
    transparent: !earned,
    opacity: earned ? 1 : 0.28,
    flatShading: true,
  });

  const woodBaseMat = new THREE.MeshStandardMaterial({
    color: earned ? '#2D1E14' : '#1A1E1C',
    roughness: 0.65,
    metalness: 0.15,
    flatShading: true,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: earned ? clubPrimary : '#3B423E',
    roughness: 0.55,
    flatShading: true,
  });

  // Base pedestal of trophy
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 8), woodBaseMat);
  base.position.y = 0.08;
  base.castShadow = true;
  g.add(base);

  if (kind === 'continental') {
    // Tall iconic Libertadores-inspired stepped base + silver-gold globe top
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.14, 8), woodBaseMat);
    tier2.position.y = 0.22;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.32, 8), metalMat);
    stem.position.y = 0.44;
    const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), metalMat);
    globe.position.y = 0.72;
    globe.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.14, 6), goldAccentMat);
    crown.position.y = 0.94;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 6, 16), goldAccentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.72;
    g.add(tier2, stem, globe, crown, ring);
  } else if (kind === 'cup') {
    // Classic wide chalice with twin curved handles + club ribbon
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, 0.26, 8), metalMat);
    stem.position.y = 0.28;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.1, 0.36, 10), metalMat);
    cup.position.y = 0.58;
    cup.castShadow = true;
    const handleL = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 12, Math.PI), metalMat);
    handleL.position.set(-0.18, 0.6, 0);
    handleL.rotation.z = Math.PI / 2;
    const handleR = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 12, Math.PI), metalMat);
    handleR.position.set(0.18, 0.6, 0);
    handleR.rotation.z = -Math.PI / 2;
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), ribbonMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.38;
    g.add(stem, cup, handleL, handleR, ribbon);
  } else if (kind === 'league') {
    // Modern golden league crown trophy with geometric rings
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.12, 8), goldAccentMat);
    collar.position.y = 0.22;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.09, 0.44, 8), metalMat);
    body.position.y = 0.5;
    body.castShadow = true;
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 18), goldAccentMat);
    ringA.position.y = 0.64;
    ringA.rotation.x = 0.35;
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 18), ribbonMat);
    ringB.position.y = 0.64;
    ringB.rotation.x = -0.35;
    g.add(collar, body, ringA, ringB);
  } else {
    // Elegant state / promotion goblet
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.24, 8), metalMat);
    stem.position.y = 0.28;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.07, 0.3, 8), metalMat);
    bowl.position.y = 0.54;
    bowl.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.14, 0.05, 8), ribbonMat);
    band.position.y = 0.62;
    g.add(stem, bowl, band);
  }

  return g;
}

function disposeObjectTree(root: THREE.Object3D): void {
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

export interface TrophyRoom3DStageProps {
  clubName: string;
  clubShortName: string;
  clubPrimary: string;
  clubSecondary: string;
  trophies: TrophyRecord[];
  onReplayCeremony?: (trophy: TrophyRecord) => void;
}

interface DisplaySlot {
  id: string;
  earned: boolean;
  year: number;
  title: string;
  competition: string;
  tier: 1 | 2 | 3 | 4;
  kind: TrophyStyleKind;
  record?: TrophyRecord;
}

const DEMO_SLOTS: DisplaySlot[] = [
  { id: 'demo-1', earned: true, year: 2026, title: 'Campeão Estadual', competition: 'Estadual', tier: 2, kind: 'state' },
  { id: 'demo-2', earned: true, year: 2027, title: 'Copa do Brasil', competition: 'Copa Nacional', tier: 1, kind: 'cup' },
  { id: 'demo-3', earned: true, year: 2028, title: 'Campeão Brasileiro', competition: 'Série A', tier: 1, kind: 'league' },
  { id: 'demo-4', earned: true, year: 2029, title: 'Glória Continental', competition: 'Libertadores', tier: 1, kind: 'continental' },
  { id: 'demo-5', earned: false, year: 2030, title: 'Próxima Conquista', competition: 'Em disputa', tier: 1, kind: 'league' },
];

export function TrophyRoom3DStage({
  clubName,
  clubShortName,
  clubPrimary,
  clubSecondary,
  trophies,
  onReplayCeremony,
}: TrophyRoom3DStageProps) {
  const [previewDreamCabinet, setPreviewDreamCabinet] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const yawRef = useRef<number>(0);
  const targetFocusXRef = useRef<number>(0);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  const slots: DisplaySlot[] = useMemo(() => {
    if (previewDreamCabinet && trophies.length === 0) {
      return DEMO_SLOTS;
    }
    const realSlots: DisplaySlot[] = trophies.slice(0, 7).map((t) => ({
      id: t.id,
      earned: true,
      year: t.year,
      title: t.title,
      competition: t.competition,
      tier: t.tier,
      kind: resolveTrophyStyle(t),
      record: t,
    }));
    const minSlots = Math.max(5, realSlots.length);
    const placeholderKinds: TrophyStyleKind[] = ['state', 'cup', 'league', 'continental', 'league'];
    while (realSlots.length < minSlots) {
      const idx = realSlots.length;
      realSlots.push({
        id: `empty-slot-${idx}`,
        earned: false,
        year: 0,
        title: 'Espaço Reservado',
        competition: 'Conquiste um título para inaugurar este pedestal',
        tier: idx === 2 ? 1 : 2,
        kind: placeholderKinds[idx % placeholderKinds.length],
      });
    }
    return realSlots;
  }, [previewDreamCabinet, trophies]);

  const safeIdx = Math.min(selectedIdx, Math.max(0, slots.length - 1));
  const activeSlot = slots[safeIdx];

  useEffect(() => {
    const spacing = 1.25;
    const center = ((slots.length - 1) * spacing) / 2;
    targetFocusXRef.current = safeIdx * spacing - center;
  }, [safeIdx, slots.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!isWebGLAvailable()) {
      setWebglFailed(true);
      return;
    }

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E1210');
    scene.fog = new THREE.FogExp2('#0E1210', 0.048);
    const envTarget = applyTrophyEnvironment(renderer, scene, 0.9);

    const initialW = container.clientWidth || 680;
    const initialH = container.clientHeight || 290;
    const camera = new THREE.PerspectiveCamera(34, initialW / Math.max(1, initialH), 0.1, 45);
    renderer.setSize(initialW, initialH, false);

    const primaryCol = new THREE.Color(clubPrimary || '#2EA043');
    const secondaryCol = new THREE.Color(clubSecondary || '#E8DFCE');

    // Warm Museum Lighting + Cool Fill + Club Wall Wash
    const hemi = new THREE.HemisphereLight('#E6F0FF', '#1F1812', 0.72);
    scene.add(hemi);

    const keyWarm = new THREE.DirectionalLight('#FFE7B8', 2.1);
    keyWarm.position.set(2.5, 5.5, 4.5);
    keyWarm.castShadow = true;
    keyWarm.shadow.mapSize.set(1024, 1024);
    keyWarm.shadow.bias = -0.0006;
    scene.add(keyWarm);

    const coolFill = new THREE.DirectionalLight('#93C5FD', 0.75);
    coolFill.position.set(-4.5, 3.2, 3.0);
    scene.add(coolFill);

    const clubWash = new THREE.PointLight(primaryCol, 10, 12);
    clubWash.position.set(0, 2.5, -1.35);
    scene.add(clubWash);

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const spacing = 1.25;
    const totalW = Math.max(6.8, slots.length * spacing + 2.2);

    // Back Museum Wall + Club Banner Strip + Noble Wood Wainscoting
    const wallMat = new THREE.MeshStandardMaterial({ color: '#171B19', roughness: 0.88, flatShading: true });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#2B1F17', roughness: 0.62, metalness: 0.1, flatShading: true });
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#1E2320', roughness: 0.25, metalness: 0.45, flatShading: true });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#121614', roughness: 0.22, metalness: 0.55 });
    const clubStripMat = new THREE.MeshStandardMaterial({
      color: primaryCol,
      emissive: primaryCol,
      emissiveIntensity: 0.32,
      roughness: 0.45,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#E5B869',
      metalness: 0.8,
      roughness: 0.25,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 8, 12), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(totalW + 4, 4.6, 0.2), wallMat);
    backWall.position.set(0, 2.3, -1.65);
    backWall.receiveShadow = true;
    roomGroup.add(backWall);

    const woodPanel = new THREE.Mesh(new THREE.BoxGeometry(totalW + 2, 1.05, 0.24), woodMat);
    woodPanel.position.set(0, 0.52, -1.62);
    roomGroup.add(woodPanel);

    const clubAccentBar = new THREE.Mesh(new THREE.BoxGeometry(totalW, 0.14, 0.08), clubStripMat);
    clubAccentBar.position.set(0, 2.85, -1.52);
    roomGroup.add(clubAccentBar);

    const secondaryLine = new THREE.Mesh(
      new THREE.BoxGeometry(totalW, 0.04, 0.08),
      new THREE.MeshBasicMaterial({ color: secondaryCol }),
    );
    secondaryLine.position.set(0, 2.75, -1.52);
    roomGroup.add(secondaryLine);

    // Main Display Cabinet Shelf
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(totalW - 0.6, 0.82, 1.45), woodMat);
    cabinet.position.set(0, 0.41, -0.55);
    cabinet.receiveShadow = true;
    roomGroup.add(cabinet);

    const cabinetTop = new THREE.Mesh(new THREE.BoxGeometry(totalW - 0.52, 0.06, 1.52), shelfMat);
    cabinetTop.position.set(0, 0.85, -0.55);
    cabinetTop.receiveShadow = true;
    roomGroup.add(cabinetTop);

    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(totalW - 0.5, 0.035, 0.04), goldTrimMat);
    goldEdge.position.set(0, 0.86, 0.22);
    roomGroup.add(goldEdge);

    // Render Each Trophy Pedestal + Trophy + Spotlight Cone
    const trophyGroups: THREE.Group[] = [];
    const centerOffset = ((slots.length - 1) * spacing) / 2;

    slots.forEach((slot, i) => {
      const px = i * spacing - centerOffset;
      const pz = -0.52;

      // Pedestal riser
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.12, 0.76),
        new THREE.MeshStandardMaterial({
          color: slot.earned ? '#242926' : '#181C1A',
          roughness: 0.4,
          metalness: 0.35,
          flatShading: true,
        }),
      );
      riser.position.set(px, 0.94, pz);
      riser.receiveShadow = true;
      roomGroup.add(riser);

      // Engraved Plaque
      const plaqueTex = createPlaqueTexture(slot.year, slot.title, slot.earned);
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.24),
        new THREE.MeshBasicMaterial({ map: plaqueTex }),
      );
      plaque.position.set(px, 0.64, 0.19);
      roomGroup.add(plaque);

      // Trophy Mesh: fallback procedural imediato, depois o GLB da competição
      const tMesh = new THREE.Group();
      tMesh.position.set(px, 1.0, pz);
      const fallback = createTrophyMesh(slot.kind, slot.tier, clubPrimary || '#2EA043', slot.earned);
      tMesh.add(fallback);
      roomGroup.add(tMesh);
      trophyGroups.push(tMesh);

      const modelUrl = resolveTrophyModelUrl({
        title: slot.title,
        competition: slot.competition,
        tier: slot.tier,
      });
      cloneTrophyModel(modelUrl)
        .then((model) => {
          if (disposed) return;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          const scale = 0.86 / Math.max(size.y, 0.001);
          model.scale.setScalar(scale);
          const scaled = new THREE.Box3().setFromObject(model);
          model.position.y -= scaled.min.y;
          if (!slot.earned) tintUnearnedTrophy(model);
          tMesh.remove(fallback);
          disposeObjectTree(fallback);
          tMesh.add(model);
        })
        .catch(() => {
          // Mantém o fallback procedural se o GLB falhar
        });

      // Soft overhead spotlight cone for earned trophies
      if (slot.earned) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 1.85, 14, 1, true),
          new THREE.MeshBasicMaterial({
            color: '#FFE5A0',
            transparent: true,
            opacity: 0.055,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        cone.position.set(px, 1.9, pz);
        roomGroup.add(cone);
      }
    });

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
    let currentFocusX = targetFocusXRef.current;
    let rafId = 0;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      timer.update();
      const dt = Math.min(0.05, Math.max(0, timer.getDelta()));

      currentFocusX = THREE.MathUtils.lerp(currentFocusX, targetFocusXRef.current, Math.min(1, dt * 5));
      for (let i = 0; i < trophyGroups.length; i++) {
        if (slots[i]?.earned) {
          trophyGroups[i].rotation.y += dt * (i === safeIdx ? 0.65 : 0.22);
        }
      }

      const yaw = yawRef.current;
      const dist = 4.65;
      camera.position.set(
        currentFocusX + Math.sin(yaw) * dist,
        1.92,
        -0.45 + Math.cos(yaw) * dist,
      );
      camera.lookAt(currentFocusX, 1.28, -0.55);
      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      disposeObjectTree(roomGroup);
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [clubPrimary, clubSecondary, safeIdx, slots]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, lastX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    yawRef.current = Math.max(-0.75, Math.min(0.75, yawRef.current - dx * 0.006));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <section
      aria-label="Sala de Troféus 3D"
      className="overflow-hidden rounded-[4px] border border-white/[0.1] bg-[#141816]"
    >
      {/* Topo da Vitrine */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#171B18] px-4 py-3">
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
            MEMORIAL · {clubShortName}
          </span>
          <h2 className="font-display text-lg font-extrabold uppercase leading-tight text-white sm:text-xl">
            Sala de Troféus 3D · {clubName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {trophies.length === 0 && (
            <button
              type="button"
              onClick={() => {
                setPreviewDreamCabinet((v) => !v);
                setSelectedIdx(0);
              }}
              className="focus-ring rounded-[2px] border border-[#E5B869]/45 bg-[#E5B869]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A] transition-colors hover:bg-[#E5B869] hover:text-[#111412]"
            >
              {previewDreamCabinet ? 'Ver Sala Atual' : 'Prévia Vitrine Campeã'}
            </button>
          )}
          <span className="rounded-[2px] border border-white/[0.1] border-l-[3px] border-l-[#2EA043] bg-[#141716] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#4ADE80]">
            {trophies.length} TAÇA(S) NA PRATELEIRA
          </span>
        </div>
      </div>

      {/* Viewport 3D */}
      <div className="relative bg-[#0E1210]">
        {webglFailed ? (
          <div className="flex h-[240px] flex-col items-center justify-center p-6 text-center">
            <div className="font-display text-lg font-extrabold uppercase text-[#E5B869]">
              Sala de Troféus · {clubName}
            </div>
            <p className="mt-1 text-xs text-[#9EA6A0]">
              {trophies.length > 0
                ? `${trophies.length} conquista(s) registrada(s) no memorial do clube.`
                : 'Sua primeira taça ganhará lugar de destaque na vitrine.'}
            </p>
          </div>
        ) : (
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="img"
            aria-label={`Vitrine 3D da Sala de Troféus do ${clubName}`}
            className="h-[250px] w-full cursor-grab touch-none select-none active:cursor-grabbing sm:h-[290px]"
          />
        )}

        <div className="pointer-events-none absolute right-3 bottom-2.5 rounded-[2px] border border-white/15 bg-[#141716]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9EA6A0]">
          Arraste para mover a câmera
        </div>
      </div>

      {/* Barra Inferior: Navegação de Pedestais + Ficha da Taça Focada */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#171B18] px-4 py-3 text-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-extrabold uppercase text-white">
              {activeSlot?.title}
            </span>
            {activeSlot?.earned && (
              <span className="rounded-[2px] bg-[#E5B869]/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#FDE68A]">
                {activeSlot.year}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[#9EA6A0]">
            {activeSlot?.competition}
            {previewDreamCabinet && trophies.length === 0 ? ' (simulação de vitrine)' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {slots.map((slot, idx) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`focus-ring rounded-[2px] border px-2 py-1 text-[10px] font-bold uppercase tracking-wider tabular-nums transition-colors ${
                idx === safeIdx
                  ? 'border-[#E5B869] bg-[#E5B869]/20 text-[#FDE68A]'
                  : slot.earned
                    ? 'border-[#2EA043]/40 bg-[#2EA043]/12 text-[#4ADE80] hover:border-[#2EA043]'
                    : 'border-white/10 bg-white/[0.03] text-[#8B948E] hover:text-white'
              }`}
            >
              {slot.earned ? `${slot.year}` : `#${idx + 1}`}
            </button>
          ))}
          {activeSlot?.record && onReplayCeremony && (
            <button
              type="button"
              onClick={() => onReplayCeremony(activeSlot.record!)}
              className="focus-ring ml-1 rounded-[2px] bg-[#E5B869] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#111412] transition-colors hover:bg-[#F5C451]"
            >
              Rever Cerimônia 3D
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
