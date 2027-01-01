import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { FORMATION_PITCH_COORDS } from '../../sim';
import type { LiveHalftimeSnapshot } from '../../game/matchEngine';
import type { MatchEvent } from '../../game/types';
import { StadiumScene } from '../../stadium/StadiumScene';
import { PITCH } from '../../stadium/dimensions';
import { resolveClubStadiumProfile } from '../../stadium/resolveClubStadiumProfile';

export interface LiveMatchStadium3DHomeClub {
  id: string;
  name: string;
  shortName: string;
  stadiumName?: string;
  stadiumCapacity?: number;
  colors: {
    primary: string;
    secondary: string;
  };
}

export interface LiveMatchStadium3DAwayClub {
  name: string;
  shortName: string;
  colors: {
    primary: string;
    secondary: string;
  };
}

export interface LiveMatchStadium3DProps {
  homeClub: LiveMatchStadium3DHomeClub;
  awayClub: LiveMatchStadium3DAwayClub;
  snapshot: LiveHalftimeSnapshot;
  minute: number;
  latestEvent: MatchEvent | null;
  activeShoutLabel?: string | null;
  economyMode?: boolean;
  reduceMotion?: boolean;
}

type LiveCameraMode = 'interior' | 'exterior';

interface PlayerToken3D {
  group: THREE.Group;
  targetX: number;
  targetZ: number;
  currentX: number;
  currentZ: number;
  visible: boolean;
}

interface BallActor3D {
  ballMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  currentX: number;
  currentZ: number;
  arcPeak: number;
  arcProgress: number;
}

interface LiveMotionTarget {
  ballX: number;
  ballZ: number;
  arcPeak: number;
  eventNonce: string;
  homeTargets: Array<{ x: number; z: number; visible: boolean }>;
  awayTargets: Array<{ x: number; z: number; visible: boolean }>;
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function parseHexToRgb(hex: string, fallback = '#2563EB'): [number, number, number] {
  const clean = (hex || '').trim().replace(/^#/, '');
  const expanded =
    /^[0-9a-fA-F]{6}$/.test(clean)
      ? clean
      : /^[0-9a-fA-F]{3}$/.test(clean)
        ? clean
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : fallback.replace(/^#/, '');
  const num = parseInt(expanded, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = parseHexToRgb(hexA);
  const [r2, g2, b2] = parseHexToRgb(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function resolveAwayKitColor(
  homePrimary: string,
  awayPrimary: string,
  awaySecondary: string,
): string {
  if (colorDistance(homePrimary, awayPrimary) >= 105) {
    return awayPrimary;
  }
  if (colorDistance(homePrimary, awaySecondary) >= 105) {
    return awaySecondary;
  }
  const [hr, hg, hb] = parseHexToRgb(homePrimary);
  const homeLuminance = (0.2126 * hr + 0.7152 * hg + 0.0722 * hb) / 255;
  return homeLuminance > 0.55 ? '#1D4ED8' : '#F8FAFC';
}

function createFootballTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#111827';
    const spots: Array<[number, number, number]> = [
      [16, 16, 7],
      [48, 16, 7],
      [80, 16, 7],
      [112, 16, 7],
      [32, 34, 8],
      [64, 34, 8],
      [96, 34, 8],
      [16, 52, 7],
      [48, 52, 7],
      [80, 52, 7],
      [112, 52, 7],
    ];
    for (const [cx, cy, r] of spots) {
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const ang = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function computePitchWorldTargets(
  snapshot: LiveHalftimeSnapshot,
  minute: number,
  latestEvent: MatchEvent | null,
): LiveMotionTarget {
  const homeCoords =
    FORMATION_PITCH_COORDS[snapshot.homeSide.tactics.formation] ?? FORMATION_PITCH_COORDS['4-3-3'];
  const awayCoords =
    FORMATION_PITCH_COORDS[snapshot.awaySide.tactics.formation] ?? FORMATION_PITCH_COORDS['4-3-3'];

  const totalPoss = Math.max(1, snapshot.homePossMinutes + snapshot.awayPossMinutes);
  const homePossRatio = snapshot.homePossMinutes / totalPoss;
  const homeHasBall = snapshot.ballOwnerClubId
    ? snapshot.ballOwnerClubId === snapshot.homeClub.id
    : homePossRatio >= 0.5;

  let ballPctX = snapshot.ballX ?? 50;
  let ballPctY = snapshot.ballY ?? 50;
  let arcPeak = 0.7;

  const isRecentEvent = latestEvent !== null && Math.abs(minute - latestEvent.minute) <= 1;
  const playType = snapshot.lastPlayType ?? 'pass';

  if (isRecentEvent && latestEvent) {
    const eventByHome = latestEvent.clubId === snapshot.homeClub.id;
    if (latestEvent.type === 'goal' || latestEvent.type === 'penalty') {
      ballPctX = eventByHome ? 97 : 3;
      ballPctY = 47 + ((minute * 7) % 7);
      arcPeak = 2.9;
    } else if (latestEvent.type === 'chance') {
      ballPctX = eventByHome ? 90 : 10;
      ballPctY = 38 + ((minute * 11) % 24);
      arcPeak = 3.2;
    }
  } else if (playType === 'goal') {
    arcPeak = 2.6;
  } else if (playType === 'shot' || playType === 'save') {
    arcPeak = 2.8;
  } else if (playType === 'corner') {
    arcPeak = 4.2;
  } else if (playType === 'pass') {
    arcPeak = 0.9;
  }

  const clampPct = (v: number) => Math.max(2, Math.min(98, v));
  const safeBallX = clampPct(ballPctX);
  const safeBallY = clampPct(ballPctY);

  const worldBallX = ((safeBallX / 100) - 0.5) * (PITCH.length - 3.5);
  const worldBallZ = ((safeBallY / 100) - 0.5) * (PITCH.width - 3.5);

  const mapTeam = (
    coords: ReadonlyArray<{ x: number; y: number }>,
    isHome: boolean,
    mentality: string,
    onPitchIds: string[],
    redCardedIds: Set<string>,
  ) => {
    const possBias = (isHome ? homePossRatio - 0.5 : 0.5 - homePossRatio) * 0.16;
    const mentShift = mentality === 'ofensiva' ? 0.08 : mentality === 'defensiva' ? -0.07 : 0;
    const possShift = (isHome ? homeHasBall : !homeHasBall) ? 0.09 : -0.07;
    const ballPullX = ((isHome ? safeBallX : 100 - safeBallX) - 50) / 260;
    const ballPullZ = (safeBallY - 50) / 310;

    return Array.from({ length: 11 }, (_, idx) => {
      const base = coords[idx] ?? { x: 360, y: 220 };
      const playerId = onPitchIds[idx];
      const visible = !playerId || !redCardedIds.has(playerId);

      const normX = (base.x - 40) / 680;
      const normY = (base.y - 20) / 420;

      let effNormX =
        idx === 0
          ? Math.max(0.03, Math.min(0.11, 0.05 + (possShift > 0 ? 0.024 : 0)))
          : Math.max(
              0.11,
              Math.min(0.92, normX * 0.72 + 0.08 + mentShift + possShift + possBias + ballPullX),
            );

      const effNormZ =
        idx === 0
          ? 0.5 + ballPullZ * 0.28
          : Math.max(0.07, Math.min(0.93, normY + ballPullZ * 0.38));

      const waveX = Math.sin(minute * 0.85 + idx * 1.65 + (isHome ? 0 : 2.1)) * 0.018;
      const waveZ = Math.cos(minute * 0.7 + idx * 1.2 + (isHome ? 0.4 : 1.9)) * 0.014;
      effNormX = Math.max(0.035, Math.min(0.95, effNormX + waveX));
      const clampedZ = Math.max(0.06, Math.min(0.94, effNormZ + waveZ));

      const pitchNormX = isHome ? effNormX : 1 - effNormX;
      const x = (pitchNormX - 0.5) * (PITCH.length - 4);
      const z = (clampedZ - 0.5) * (PITCH.width - 4);
      return { x, z, visible };
    });
  };

  const homeTargets = mapTeam(
    homeCoords,
    true,
    snapshot.homeSide.tactics.mentality,
    snapshot.homeSide.onPitchIds,
    snapshot.homeSide.redCardedIds,
  );
  const awayTargets = mapTeam(
    awayCoords,
    false,
    snapshot.awaySide.tactics.mentality,
    snapshot.awaySide.onPitchIds,
    snapshot.awaySide.redCardedIds,
  );

  const eventNonce = `${minute}:${safeBallX.toFixed(1)}:${safeBallY.toFixed(1)}:${latestEvent?.type ?? ''}:${latestEvent?.minute ?? -1}`;

  return {
    ballX: worldBallX,
    ballZ: worldBallZ,
    arcPeak,
    eventNonce,
    homeTargets,
    awayTargets,
  };
}

function getBannerMeta(
  latestEvent: MatchEvent | null,
  minute: number,
): { badge: string; toneClass: string; text: string; eventMinute: number } | null {
  if (!latestEvent) return null;
  if (Math.abs(minute - latestEvent.minute) > 2) return null;

  if (latestEvent.type === 'goal') {
    return {
      badge: 'GOL',
      toneClass: 'border-[#FACC15]/60 bg-[#1B170A]/90 text-[#FDE047]',
      text: latestEvent.text,
      eventMinute: latestEvent.minute,
    };
  }
  if (latestEvent.type === 'penalty') {
    return {
      badge: 'PÊNALTI',
      toneClass: 'border-[#F59E0B]/60 bg-[#1C1409]/90 text-[#FCD34D]',
      text: latestEvent.text,
      eventMinute: latestEvent.minute,
    };
  }
  if (latestEvent.type === 'red') {
    return {
      badge: 'CARTÃO VERMELHO',
      toneClass: 'border-[#F87171]/60 bg-[#220E10]/90 text-[#FCA5A5]',
      text: latestEvent.text,
      eventMinute: latestEvent.minute,
    };
  }
  if (latestEvent.type === 'yellow') {
    return {
      badge: 'CARTÃO AMARELO',
      toneClass: 'border-[#FBBF24]/50 bg-[#1F1A0C]/90 text-[#FDE68A]',
      text: latestEvent.text,
      eventMinute: latestEvent.minute,
    };
  }
  if (latestEvent.type === 'chance') {
    return {
      badge: 'GRANDE CHANCE',
      toneClass: 'border-[#38BDF8]/50 bg-[#0B1722]/90 text-[#BAE6FD]',
      text: latestEvent.text,
      eventMinute: latestEvent.minute,
    };
  }
  return null;
}

export function LiveMatchStadium3D({
  homeClub,
  awayClub,
  snapshot,
  minute,
  latestEvent,
  activeShoutLabel,
  economyMode = false,
  reduceMotion = false,
}: LiveMatchStadium3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<StadiumScene | null>(null);
  const homeTokensRef = useRef<PlayerToken3D[]>([]);
  const awayTokensRef = useRef<PlayerToken3D[]>([]);
  const ballActorRef = useRef<BallActor3D | null>(null);
  const lastEventNonceRef = useRef<string>('');
  const reduceMotionRef = useRef<boolean>(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  const [cameraMode, setCameraMode] = useState<LiveCameraMode>('interior');
  const [webglFailed, setWebglFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const stadiumProfile = useMemo(
    () =>
      resolveClubStadiumProfile({
        clubId: homeClub.id,
        clubName: homeClub.name,
        clubShortName: homeClub.shortName,
        stadiumName: homeClub.stadiumName || snapshot.homeClub.stadium || 'Estádio Municipal',
        stadiumCapacity: homeClub.stadiumCapacity || snapshot.homeClub.stadiumCapacity || 30000,
        clubPrimary: homeClub.colors.primary,
        clubSecondary: homeClub.colors.secondary,
      }),
    [
      homeClub.id,
      homeClub.name,
      homeClub.shortName,
      homeClub.stadiumName,
      homeClub.stadiumCapacity,
      homeClub.colors.primary,
      homeClub.colors.secondary,
      snapshot.homeClub.stadium,
      snapshot.homeClub.stadiumCapacity,
    ],
  );

  const awayKitHex = useMemo(
    () =>
      resolveAwayKitColor(
        homeClub.colors.primary,
        awayClub.colors.primary,
        awayClub.colors.secondary,
      ),
    [homeClub.colors.primary, awayClub.colors.primary, awayClub.colors.secondary],
  );

  const motionTargets = useMemo(
    () => computePitchWorldTargets(snapshot, minute, latestEvent),
    [snapshot, minute, latestEvent],
  );

  // Mount StadiumScene and build 22 player markers + 3D ball on dynamicOverlayGroup
  useEffect(() => {
    if (economyMode) return;
    const container = containerRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      setWebglFailed(true);
      return;
    }

    let instance: StadiumScene;
    try {
      instance = new StadiumScene(container, {
        initialProfile: stadiumProfile,
        initialViewMode: 'interior',
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    sceneRef.current = instance;
    setWebglFailed(false);
    setContextLost(false);

    const overlay = instance.getDynamicOverlayGroup();
    overlay.clear();

    // Shared geometries for lightweight 60fps rendering
    const shadowGeo = new THREE.CircleGeometry(1.15, 16);
    shadowGeo.rotateX(-Math.PI / 2);
    const ringGeo = new THREE.RingGeometry(0.88, 1.22, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const torsoGeo = new THREE.CylinderGeometry(0.55, 0.72, 1.55, 12);
    const headGeo = new THREE.SphereGeometry(0.42, 10, 8);

    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x050b07,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xd9b38c,
      roughness: 0.72,
      metalness: 0.04,
    });

    const homeShirtMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(homeClub.colors.primary),
      roughness: 0.48,
      metalness: 0.08,
    });
    const homeRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(homeClub.colors.secondary || '#FFFFFF'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const homeGkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#EAB308'),
      roughness: 0.46,
      metalness: 0.08,
    });

    const awayShirtMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(awayKitHex),
      roughness: 0.48,
      metalness: 0.08,
    });
    const awayRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#E2E8F0'),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const awayGkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38BDF8'),
      roughness: 0.46,
      metalness: 0.08,
    });

    const createTeamTokens = (
      isHome: boolean,
      initialCoords: Array<{ x: number; z: number; visible: boolean }>,
    ): PlayerToken3D[] => {
      const tokens: PlayerToken3D[] = [];
      const shirtMat = isHome ? homeShirtMat : awayShirtMat;
      const gkMat = isHome ? homeGkMat : awayGkMat;
      const ringMat = isHome ? homeRingMat : awayRingMat;

      for (let i = 0; i < 11; i += 1) {
        const init = initialCoords[i] ?? { x: isHome ? -15 : 15, z: 0, visible: true };
        const group = new THREE.Group();
        group.name = `${isHome ? 'home' : 'away'}_player_${i}`;

        const shadow = new THREE.Mesh(shadowGeo, shadowMat);
        shadow.position.y = 0.04;
        group.add(shadow);

        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = 0.07;
        group.add(ring);

        const torso = new THREE.Mesh(torsoGeo, i === 0 ? gkMat : shirtMat);
        torso.position.y = 0.92;
        torso.castShadow = true;
        group.add(torso);

        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 2.02;
        head.castShadow = true;
        group.add(head);

        group.position.set(init.x, 0, init.z);
        group.visible = init.visible;
        overlay.add(group);

        tokens.push({
          group,
          targetX: init.x,
          targetZ: init.z,
          currentX: init.x,
          currentZ: init.z,
          visible: init.visible,
        });
      }
      return tokens;
    };

    const homeTokens = createTeamTokens(true, motionTargets.homeTargets);
    const awayTokens = createTeamTokens(false, motionTargets.awayTargets);
    homeTokensRef.current = homeTokens;
    awayTokensRef.current = awayTokens;

    // 3D Football + turf shadow
    const ballTexture = createFootballTexture();
    const ballGeo = new THREE.SphereGeometry(0.52, 16, 12);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTexture,
      roughness: 0.36,
      metalness: 0.06,
      emissive: new THREE.Color(0x222222),
      emissiveIntensity: 0.25,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    ballMesh.position.set(motionTargets.ballX, 0.54, motionTargets.ballZ);
    overlay.add(ballMesh);

    const ballShadowGeo = new THREE.CircleGeometry(0.68, 16);
    ballShadowGeo.rotateX(-Math.PI / 2);
    const ballShadowMat = new THREE.MeshBasicMaterial({
      color: 0x040906,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const ballShadowMesh = new THREE.Mesh(ballShadowGeo, ballShadowMat);
    ballShadowMesh.position.set(motionTargets.ballX, 0.05, motionTargets.ballZ);
    overlay.add(ballShadowMesh);

    ballActorRef.current = {
      ballMesh,
      shadowMesh: ballShadowMesh,
      startX: motionTargets.ballX,
      startZ: motionTargets.ballZ,
      targetX: motionTargets.ballX,
      targetZ: motionTargets.ballZ,
      currentX: motionTargets.ballX,
      currentZ: motionTargets.ballZ,
      arcPeak: 0,
      arcProgress: 1,
    };
    lastEventNonceRef.current = motionTargets.eventNonce;

    instance.requestRender();

    // Smooth lightweight interpolation loop
    let animId = 0;
    let lastMs = performance.now();

    const tick = (nowMs: number) => {
      animId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
      lastMs = nowMs;

      const lerpAlpha = reduceMotionRef.current ? 1 : 1 - Math.exp(-4.8 * dt);
      let moved = false;

      const updateTokens = (tokens: PlayerToken3D[]) => {
        for (let i = 0; i < tokens.length; i += 1) {
          const t = tokens[i];
          if (t.group.visible !== t.visible) {
            t.group.visible = t.visible;
            moved = true;
          }
          const dx = t.targetX - t.currentX;
          const dz = t.targetZ - t.currentZ;
          if (Math.abs(dx) > 0.015 || Math.abs(dz) > 0.015) {
            t.currentX += dx * lerpAlpha;
            t.currentZ += dz * lerpAlpha;
            t.group.position.set(t.currentX, 0, t.currentZ);
            moved = true;
          }
        }
      };

      updateTokens(homeTokensRef.current);
      updateTokens(awayTokensRef.current);

      const ball = ballActorRef.current;
      if (ball) {
        if (ball.arcProgress < 1) {
          const speed = reduceMotionRef.current ? 1 : 1.55;
          ball.arcProgress = Math.min(1, ball.arcProgress + dt * speed);
          const eased = 1 - Math.pow(1 - ball.arcProgress, 3);
          ball.currentX = ball.startX + (ball.targetX - ball.startX) * eased;
          ball.currentZ = ball.startZ + (ball.targetZ - ball.startZ) * eased;
          const arcY = reduceMotionRef.current
            ? 0
            : Math.sin(ball.arcProgress * Math.PI) * ball.arcPeak;
          ball.ballMesh.position.set(ball.currentX, 0.54 + arcY, ball.currentZ);
          ball.ballMesh.rotation.x += dt * 7.5;
          ball.ballMesh.rotation.z -= dt * 5.2;

          const shadowScale = Math.max(0.45, 1 - arcY * 0.11);
          ball.shadowMesh.position.set(ball.currentX, 0.05, ball.currentZ);
          ball.shadowMesh.scale.set(shadowScale, 1, shadowScale);
          moved = true;
        } else {
          const bdx = ball.targetX - ball.currentX;
          const bdz = ball.targetZ - ball.currentZ;
          if (Math.abs(bdx) > 0.01 || Math.abs(bdz) > 0.01) {
            ball.currentX += bdx * lerpAlpha;
            ball.currentZ += bdz * lerpAlpha;
            ball.ballMesh.position.set(ball.currentX, 0.54, ball.currentZ);
            ball.shadowMesh.position.set(ball.currentX, 0.05, ball.currentZ);
            ball.shadowMesh.scale.set(1, 1, 1);
            moved = true;
          }
        }
      }

      if (moved) {
        instance.requestRender();
      }
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      ballTexture.dispose();
      homeTokensRef.current = [];
      awayTokensRef.current = [];
      ballActorRef.current = null;
      instance.dispose();
      if (sceneRef.current === instance) {
        sceneRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [economyMode, homeClub.id, awayKitHex, homeClub.colors.primary, homeClub.colors.secondary]);

  // Sync stadium profile if homeClub changes without recreating WebGL
  useEffect(() => {
    sceneRef.current?.loadStadium(stadiumProfile);
  }, [stadiumProfile]);

  // Sync camera mode
  useEffect(() => {
    sceneRef.current?.setViewMode(cameraMode);
  }, [cameraMode]);

  // Push new player + ball target positions whenever minute/snapshot/event changes
  useEffect(() => {
    const homeTokens = homeTokensRef.current;
    const awayTokens = awayTokensRef.current;
    for (let i = 0; i < homeTokens.length; i += 1) {
      const next = motionTargets.homeTargets[i];
      if (next) {
        homeTokens[i].targetX = next.x;
        homeTokens[i].targetZ = next.z;
        homeTokens[i].visible = next.visible;
      }
    }
    for (let i = 0; i < awayTokens.length; i += 1) {
      const next = motionTargets.awayTargets[i];
      if (next) {
        awayTokens[i].targetX = next.x;
        awayTokens[i].targetZ = next.z;
        awayTokens[i].visible = next.visible;
      }
    }

    const ball = ballActorRef.current;
    if (ball && lastEventNonceRef.current !== motionTargets.eventNonce) {
      const dist = Math.hypot(
        motionTargets.ballX - ball.currentX,
        motionTargets.ballZ - ball.currentZ,
      );
      ball.startX = ball.currentX;
      ball.startZ = ball.currentZ;
      ball.targetX = motionTargets.ballX;
      ball.targetZ = motionTargets.ballZ;
      ball.arcPeak = dist > 6 ? motionTargets.arcPeak : Math.min(0.6, motionTargets.arcPeak);
      ball.arcProgress = 0;
      lastEventNonceRef.current = motionTargets.eventNonce;
    }

    sceneRef.current?.requestRender();
  }, [motionTargets]);

  const banner = getBannerMeta(latestEvent, minute);

  if (economyMode || webglFailed) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center rounded-[var(--radius-card)] border border-white/15 bg-[#101613] px-4 py-8 text-center">
        <p className="font-display text-sm font-bold uppercase tracking-wide text-white">
          {economyMode ? 'Estádio 3D desativado no Modo Econômico' : 'Visualização 3D indisponível neste dispositivo'}
        </p>
        <p className="mt-1 max-w-md text-xs text-[#9EB2C9]">
          Alterne para um modo 2D na barra acima para acompanhar o campo tático sem perda de desempenho.
        </p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-white/15 bg-[#0A0F14]">
      {/* Canvas 3D do Estádio */}
      <div
        ref={containerRef}
        className="h-[min(46vh,420px)] min-h-[280px] w-full select-none [@media(max-height:540px)]:h-[min(56dvh,225px)]"
        aria-label={`Estádio 3D ao vivo: ${stadiumProfile.stadium}, ${homeClub.shortName} contra ${awayClub.shortName} aos ${minute} minutos`}
      />

      {/* Overlay Superior Esquerdo: Identidade do Estádio + Indicador Ao Vivo */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex max-w-[62%] flex-col gap-1">
        <div className="rounded-[4px] border border-white/15 bg-[#0C1116]/82 px-2.5 py-1.5 backdrop-blur-sm">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full bg-[#4ADE80] ${reduceMotion ? '' : 'animate-pulse'}`}
              aria-hidden
            />
            <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#4ADE80]">
              ESTÁDIO 3D AO VIVO
            </span>
          </div>
          <div className="mt-0.5 truncate font-display text-xs font-extrabold uppercase tracking-wide text-white sm:text-sm">
            {homeClub.stadiumName || stadiumProfile.stadium}
          </div>
          <div className="truncate text-[10px] text-[#9EB2C9]">
            {stadiumProfile.city} · {stadiumProfile.architectureNote}
          </div>
        </div>

        {activeShoutLabel && (
          <div className="w-fit rounded-[4px] border border-[#4ADE80]/35 bg-[#0F1E16]/88 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#86EFAC]">
            Beira do campo: {activeShoutLabel}
          </div>
        )}
      </div>

      {/* Overlay Superior Direito: Controles de Câmera */}
      <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
        <div
          role="group"
          aria-label="Modo de câmera do estádio 3D"
          className="flex overflow-hidden rounded-[4px] border border-white/15 bg-[#0C1116]/85 backdrop-blur-sm"
        >
          <button
            type="button"
            aria-pressed={cameraMode === 'interior'}
            onClick={() => setCameraMode('interior')}
            className={`focus-ring px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
              cameraMode === 'interior'
                ? 'bg-[#222A25] text-white'
                : 'text-[#9EB2C9] hover:text-white'
            }`}
          >
            Câmera TV
          </button>
          <button
            type="button"
            aria-pressed={cameraMode === 'exterior'}
            onClick={() => setCameraMode('exterior')}
            className={`focus-ring border-l border-white/10 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
              cameraMode === 'exterior'
                ? 'bg-[#222A25] text-white'
                : 'text-[#9EB2C9] hover:text-white'
            }`}
          >
            Exterior
          </button>
        </div>
        <button
          type="button"
          onClick={() => sceneRef.current?.resetCamera()}
          className="focus-ring rounded-[4px] border border-white/15 bg-[#0C1116]/85 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#D8DDD9] backdrop-blur-sm transition-colors hover:border-white/30 hover:text-white"
        >
          Resetar Câmera
        </button>
      </div>

      {/* Legenda discreta de cores no canto inferior esquerdo (quando sem banner) */}
      {!banner && (
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex items-center gap-3 rounded-[4px] border border-white/10 bg-[#0C1116]/75 px-2.5 py-1 text-[10px] font-semibold text-[#D8DDD9] backdrop-blur-sm">
          <span className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/40"
              style={{ backgroundColor: homeClub.colors.primary }}
              aria-hidden
            />
            <span>{homeClub.shortName}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/40"
              style={{ backgroundColor: awayKitHex }}
              aria-hidden
            />
            <span>{awayClub.shortName}</span>
          </span>
        </div>
      )}

      {/* Banner Editorial Estilo Transmissão TV para lances decisivos recentes */}
      {banner && (
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex justify-center">
          <div
            role="status"
            className={`flex max-w-full items-center gap-2.5 rounded-[4px] border px-3 py-1.5 shadow-lg backdrop-blur-md ${banner.toneClass}`}
          >
            <span className="shrink-0 font-display text-[11px] font-extrabold uppercase tracking-[0.12em]">
              {banner.badge}
            </span>
            <span className="shrink-0 text-[11px] font-bold tabular-nums opacity-85">
              {banner.eventMinute}&apos;
            </span>
            <span className="truncate text-xs font-medium text-white">
              {banner.text}
            </span>
          </div>
        </div>
      )}

      {/* Aviso se o contexto WebGL for perdido */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0A0F14]/85 text-xs font-semibold text-white">
          Restaurando contexto gráfico do estádio 3D...
        </div>
      )}
    </div>
  );
}
