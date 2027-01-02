import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { isWebGLAvailable } from './PressConference3DStage';
import {
  applyStudioEnvironment,
  getTurfPbrMaps,
  isCachedStylizedTexture,
} from '../../3d/stylizedPbrTextures';

export interface MatchEntrance3DData {
  homeName: string;
  homeShortName: string;
  awayName: string;
  awayShortName: string;
  stadiumName: string;
  competitionLabel: string;
  homePrimary: string;
  homeSecondary: string;
  isDerby: boolean;
  isFinalOrKnockout: boolean;
}

export interface MatchEntrance3DStageProps {
  entrance: MatchEntrance3DData;
  durationMs?: number;
  onFinish: () => void;
}

const DEFAULT_ENTRANCE_MS = 2700;

function disposeEntranceScene(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry?.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      const texList = [
        std.map,
        std.bumpMap,
        std.roughnessMap,
        std.normalMap,
        std.emissiveMap,
      ];
      for (const tex of texList) {
        if (tex && !isCachedStylizedTexture(tex)) {
          tex.dispose();
        }
      }
      mat.dispose();
    }
  });
}

function createMosaicBannerTexture(shortName: string, primaryHex: string, secondaryHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(0, 12, 512, 10);
    ctx.fillRect(0, 106, 512, 10);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortName.toUpperCase(), 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function MatchEntrance3DStage({
  entrance,
  durationMs = DEFAULT_ENTRANCE_MS,
  onFinish,
}: MatchEntrance3DStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [progress, setProgress] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const triggerFinish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => onFinish(), 180);
  }, [onFinish]);

  useEffect(() => {
    const startAt = performance.now();
    const tick = window.setInterval(() => {
      const pct = Math.min(1, (performance.now() - startAt) / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        window.clearInterval(tick);
        triggerFinish();
      }
    }, 55);
    return () => window.clearInterval(tick);
  }, [durationMs, triggerFinish]);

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
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E1315');
    scene.fog = new THREE.FogExp2('#0E1315', 0.028);

    const disposeEnv = applyStudioEnvironment(renderer, scene, {
      intensity: 0.46,
      exposure: 1.05,
    });

    const initialW = container.clientWidth || 640;
    const initialH = container.clientHeight || 360;
    const camera = new THREE.PerspectiveCamera(44, initialW / Math.max(1, initialH), 0.1, 70);
    renderer.setSize(initialW, initialH, false);

    const primaryCol = new THREE.Color(entrance.homePrimary || '#2EA043');
    const secondaryCol = new THREE.Color(entrance.homeSecondary || '#E8DFCE');
    const accentGold = new THREE.Color('#E5B869');

    // Stadium Night Lighting
    scene.add(new THREE.HemisphereLight('#E4F0FF', '#14261A', 0.9));

    const spotL = new THREE.SpotLight('#FFF2D6', 78, 42, Math.PI / 3.2, 0.5, 1.1);
    spotL.position.set(-9, 10, 6);
    scene.add(spotL, spotL.target);

    const spotR = new THREE.SpotLight('#CFE8FF', 68, 42, Math.PI / 3.2, 0.5, 1.1);
    spotR.position.set(9, 10, 6);
    scene.add(spotR, spotR.target);

    const flareGlow = new THREE.PointLight(primaryCol, 28, 18);
    flareGlow.position.set(0, 2.2, -5.2);
    scene.add(flareGlow);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Pitch foreground with stylized PBR turf maps (mowed stripes + grass micro-bump)
    const turfMaps = getTurfPbrMaps();
    turfMaps.bumpMap.repeat.set(6, 6);
    turfMaps.roughnessMap.repeat.set(6, 6);
    if (turfMaps.detailMap) {
      turfMaps.detailMap.repeat.set(6, 6);
    }
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 18),
      new THREE.MeshStandardMaterial({
        color: '#1B7B3A',
        map: turfMaps.detailMap ?? null,
        bumpMap: turfMaps.bumpMap,
        bumpScale: 0.048,
        roughnessMap: turfMaps.roughnessMap,
        roughness: 1.0,
        metalness: 0.02,
        envMapIntensity: 0.45,
      }),
    );
    pitch.rotation.x = -Math.PI / 2;
    stageGroup.add(pitch);

    // Stepped Grandstand Backdrop
    const standBase = new THREE.Mesh(
      new THREE.BoxGeometry(26, 6.2, 3.6),
      new THREE.MeshStandardMaterial({ color: '#141917', roughness: 0.9, flatShading: true }),
    );
    standBase.position.set(0, 3.1, -9.2);
    stageGroup.add(standBase);

    // Animated 3D Crowd Mosaic (24 columns x 7 rows of raising colored cards!)
    const cols = 24;
    const rows = 7;
    const mosaicTiles: Array<{ mesh: THREE.Mesh; col: number; row: number; baseY: number }> = [];
    const tileGeo = new THREE.BoxGeometry(0.84, 0.52, 0.08);
    const matPrimary = new THREE.MeshStandardMaterial({
      color: primaryCol,
      emissive: primaryCol,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      flatShading: true,
    });
    const matSecondary = new THREE.MeshStandardMaterial({
      color: secondaryCol,
      emissive: secondaryCol,
      emissiveIntensity: 0.25,
      roughness: 0.5,
      flatShading: true,
    });
    const matGold = new THREE.MeshStandardMaterial({
      color: accentGold,
      emissive: accentGold,
      emissiveIntensity: 0.42,
      roughness: 0.4,
      flatShading: true,
    });

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Mosaic design: club vertical/horizontal pattern + center gold crest diamond
        const distCenter = Math.abs(c - (cols - 1) / 2) + Math.abs(r - (rows - 1) / 2) * 1.6;
        const mat =
          distCenter < 3.6
            ? matGold
            : (c + Math.floor(r / 2)) % 3 === 0
              ? matSecondary
              : matPrimary;
        const tile = new THREE.Mesh(tileGeo, mat);
        const tx = (c - (cols - 1) / 2) * 0.92;
        const ty = 1.2 + r * 0.62;
        const tz = -7.25 - r * 0.22;
        tile.position.set(tx, ty - 0.5, tz);
        tile.rotation.x = -Math.PI / 2.2;
        stageGroup.add(tile);
        mosaicTiles.push({ mesh: tile, col: c, row: r, baseY: ty });
      }
    }

    // Center Club Banner raised in front of the stand
    const bannerTex = createMosaicBannerTexture(
      entrance.homeShortName,
      entrance.homePrimary || '#2EA043',
      entrance.homeSecondary || '#E8DFCE',
    );
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.4),
      new THREE.MeshBasicMaterial({ map: bannerTex }),
    );
    banner.position.set(0, 0.72, -6.55);
    stageGroup.add(banner);

    // Rising Low-Poly Stadium Flare Smoke Plumes in Club Colors
    interface SmokePuff {
      mesh: THREE.Mesh;
      baseX: number;
      speed: number;
      phase: number;
    }
    const puffs: SmokePuff[] = [];
    const puffGeo = new THREE.IcosahedronGeometry(0.42, 0);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? secondaryCol : primaryCol,
        emissive: i % 3 === 0 ? secondaryCol : primaryCol,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.42,
        flatShading: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(puffGeo, mat);
      const baseX = -7.5 + (i % 6) * 3.0 + ((i % 2) * 0.4 - 0.2);
      mesh.position.set(baseX, 0.4, -6.2);
      stageGroup.add(mesh);
      puffs.push({ mesh, baseX, speed: 1.1 + (i % 4) * 0.25, phase: i * 0.45 });
    }

    // Sweeping Volumetric Stadium Spotlights
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FFF4D2',
      transparent: true,
      opacity: 0.06,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamL = new THREE.Mesh(new THREE.ConeGeometry(2.6, 13, 14, 1, true), beamMat);
    beamL.position.set(-5.8, 5.2, -4.5);
    const beamR = new THREE.Mesh(new THREE.ConeGeometry(2.6, 13, 14, 1, true), beamMat);
    beamR.position.set(5.8, 5.2, -4.5);
    stageGroup.add(beamL, beamR);

    // Falling Confetti / Papel Picado
    const confettiCount = 70;
    const confettiPieces: Array<{ mesh: THREE.Mesh; vx: number; vy: number; rot: number }> = [];
    const confGeo = new THREE.PlaneGeometry(0.14, 0.08);
    for (let i = 0; i < confettiCount; i++) {
      const col = i % 3 === 0 ? primaryCol : i % 3 === 1 ? secondaryCol : accentGold;
      const m = new THREE.Mesh(
        confGeo,
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
      );
      m.position.set(((i * 37) % 16) - 8, 2.5 + ((i * 19) % 6), -4 + ((i * 23) % 8));
      stageGroup.add(m);
      confettiPieces.push({
        mesh: m,
        vx: (((i % 5) - 2) * 0.25),
        vy: 1.15 + (i % 4) * 0.28,
        rot: 3 + (i % 5),
      });
    }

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
    const startMs = performance.now();
    let rafId = 0;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      timer.update();
      const dt = Math.min(0.05, Math.max(0, timer.getDelta()));
      const elapsedSec = (performance.now() - startMs) / 1000;
      const t = Math.min(1, (performance.now() - startMs) / durationMs);

      // Wave raise of the 168 mosaic cards across the stand
      for (const item of mosaicTiles) {
        const waveDelay = (item.col / cols) * 0.55 + (item.row / rows) * 0.25;
        const localT = Math.max(0, Math.min(1, (elapsedSec - waveDelay) / 0.45));
        const eased = 1 - Math.pow(1 - localT, 3);
        const pulse = localT >= 1 ? Math.sin(elapsedSec * 4.2 + item.col * 0.45) * 0.05 : 0;
        item.mesh.position.y = item.baseY - (1 - eased) * 0.45 + pulse;
        item.mesh.rotation.x = THREE.MathUtils.lerp(-Math.PI / 2.2, 0.08, eased);
      }

      // Rising flare smoke plumes
      for (const p of puffs) {
        const cycle = (elapsedSec * p.speed + p.phase) % 2.6;
        p.mesh.position.y = 0.5 + cycle * 1.65;
        p.mesh.position.x = p.baseX + Math.sin(elapsedSec * 1.8 + p.phase) * 0.35;
        const s = 0.55 + cycle * 0.55;
        p.mesh.scale.set(s, s, s);
        const mat = p.mesh.material as THREE.MeshStandardMaterial;
        mat.opacity = Math.max(0, 0.46 * (1 - cycle / 2.6));
      }

      // Sweeping floodlight beams
      beamL.rotation.z = 0.45 + Math.sin(elapsedSec * 1.6) * 0.25;
      beamR.rotation.z = -0.45 - Math.cos(elapsedSec * 1.5) * 0.25;
      flareGlow.intensity = 22 + Math.sin(elapsedSec * 11) * 7;

      // Falling confetti
      for (const c of confettiPieces) {
        c.mesh.position.y -= c.vy * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.rotation.x += c.rot * dt;
        c.mesh.rotation.y += c.rot * 0.7 * dt;
        if (c.mesh.position.y < 0.1) c.mesh.position.y = 6.8;
      }

      // Heroic Tunnel-to-Stand Camera Sweep
      camera.position.set(
        THREE.MathUtils.lerp(-2.2, 1.4, t),
        THREE.MathUtils.lerp(1.35, 3.25, t),
        THREE.MathUtils.lerp(6.8, 3.6, t),
      );
      camera.lookAt(0, 2.75, -7.5);
      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      disposeEntranceScene(stageGroup);
      disposeEnv();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [durationMs, entrance.homePrimary, entrance.homeSecondary, entrance.homeShortName]);

  const accentHex = entrance.isFinalOrKnockout ? '#E5B869' : '#EF4444';
  const badgeTitle = entrance.isFinalOrKnockout
    ? 'DECISÃO EM CAMPO · MATA-MATA'
    : 'NOITE DE CLÁSSICO · MOSAICO NA ARQUIBANCADA';

  return (
    <div
      role="dialog"
      aria-label={`Entrada em campo: ${entrance.homeName} contra ${entrance.awayName}`}
      className={`absolute inset-0 z-30 flex flex-col justify-between overflow-hidden rounded-[4px] border border-white/15 bg-[#0E1315] transition-opacity duration-200 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {!webglFailed ? (
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      ) : (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 50% 40%, ${entrance.homePrimary}55, #0E1315 72%)`,
          }}
        >
          <div className="text-center">
            <div className="text-xs font-bold uppercase tracking-widest text-[#E5B869]">
              {entrance.stadiumName}
            </div>
            <div className="mt-1 font-display text-3xl font-extrabold uppercase text-white">
              {entrance.homeShortName} × {entrance.awayShortName}
            </div>
          </div>
        </div>
      )}

      {/* Vignette cinematográfica */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(14,19,21,0.58) 0%, rgba(14,19,21,0.05) 36%, rgba(14,19,21,0.12) 66%, rgba(14,19,21,0.9) 100%)',
        }}
      />

      {/* Barra Superior */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-2.5">
        <div
          className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/15 border-l-[3px] bg-[#141716]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm"
          style={{ borderLeftColor: accentHex }}
        >
          <span>{badgeTitle}</span>
        </div>

        <button
          type="button"
          onClick={triggerFinish}
          className="focus-ring inline-flex items-center gap-1 rounded-[2px] border border-white/20 bg-[#141716]/90 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm transition-colors hover:border-[#E5B869] hover:text-[#E5B869]"
        >
          <span>Ir para o apito ›</span>
        </button>
      </div>

      {/* Lower-Third de Entrada em Campo */}
      <div className="relative z-10">
        <div className="mx-3 mb-2.5 overflow-hidden rounded-[2px] border border-white/15 bg-[#141716]/92 backdrop-blur-md">
          <div className="flex items-stretch">
            <div
              className="w-1.5 shrink-0"
              style={{ backgroundColor: entrance.homePrimary || accentHex }}
            />
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B869]">
                  {entrance.competitionLabel} · {entrance.stadiumName}
                </div>
                <div className="font-display truncate text-lg font-extrabold uppercase tracking-wide text-white sm:text-xl">
                  {entrance.homeName} × {entrance.awayName}
                </div>
              </div>
              <span className="shrink-0 rounded-[2px] border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white">
                ARQUIBANCADA PULSANDO
              </span>
            </div>
          </div>
        </div>

        <div className="h-[3px] w-full bg-white/15">
          <div
            className="h-full"
            style={{
              width: `${Math.min(100, Math.round(progress * 100))}%`,
              backgroundColor: accentHex,
              transition: 'width 60ms linear',
            }}
          />
        </div>
      </div>
    </div>
  );
}
