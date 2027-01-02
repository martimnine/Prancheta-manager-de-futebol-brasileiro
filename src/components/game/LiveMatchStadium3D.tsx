import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { resolveFormationPitchCoords } from '../../sim';
import type { LiveHalftimeSnapshot } from '../../game/matchEngine';
import type { MatchEvent } from '../../game/types';
import { StadiumScene } from '../../stadium/StadiumScene';
import { PITCH } from '../../stadium/dimensions';
import { resolveClubStadiumProfile } from '../../stadium/resolveClubStadiumProfile';
import {
  MATCH_PLAYER_VISUAL_SCALE,
  buildMatchPlayerPes6,
  createBallCarrierNameplate,
  createMatchPlayerAssetPool,
  resolveClubJerseyPattern,
  updateMatchPlayerPose,
  type MatchKitPalette,
  type MatchPlayerActor,
} from '../../stadium/buildMatchPlayerPes6';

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

type LiveCameraMode = 'broadcast' | 'interior' | 'exterior';

interface PlayerRuntime3D {
  actor: MatchPlayerActor;
  baseTargetX: number;
  baseTargetZ: number;
  targetX: number;
  targetZ: number;
  currentX: number;
  currentZ: number;
  vx: number;
  vz: number;
  heading: number;
  angularVelocity: number;
  phase: number;
  runSeed: number;
  kickTimer: number;
  kickDuration: number;
  passTimer: number;
  passDuration: number;
  headerTimer: number;
  headerDuration: number;
  tackleTimer: number;
  tackleDuration: number;
  trapTimer: number;
  trapDuration: number;
  gkDiveDir: -1 | 0 | 1;
  gkDiveTimer: number;
  gkDiveDuration: number;
  celebrateTimer: number;
  displayLabel: string;
  clubAccentHex: string;
  visible: boolean;
}

interface RefereeRuntime3D {
  actor: MatchPlayerActor;
  currentX: number;
  currentZ: number;
  vx: number;
  vz: number;
  heading: number;
  angularVelocity: number;
  phase: number;
  cardType: 'yellow' | 'red' | null;
  cardTimer: number;
}

interface GoalCelebrationState {
  scorer: PlayerRuntime3D | null;
  spotX: number;
  spotZ: number;
  mates: PlayerRuntime3D[];
}

type BallFlowMode = 'dribble' | 'pass' | 'shot';

interface BallActor3D {
  ballMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  trailMeshes: THREE.Mesh[];
  trailHistory: Array<{ x: number; y: number; z: number }>;
  mode: BallFlowMode;
  owner: PlayerRuntime3D | null;
  passReceiver: PlayerRuntime3D | null;
  lastPasser: PlayerRuntime3D | null;
  passCooldown: number;
  launchDelay: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  currentX: number;
  currentZ: number;
  currentY: number;
  arcPeak: number;
  arcProgress: number;
  flightSpeed: number;
  curveOffset: number;
  bounceFactor: number;
  isGoalShot: boolean;
  netBounceTimer: number;
  netBounceDuration: number;
  netBounceDirX: number;
  netBounceOriginX: number;
  netBounceOriginZ: number;
  prevHomeHasBall: boolean;
  pendingGkDive: { gk: PlayerRuntime3D; dir: -1 | 1; delay: number } | null;
  pendingHeader: { players: PlayerRuntime3D[]; delay: number } | null;
}

interface LiveMotionTarget {
  ballX: number;
  ballZ: number;
  arcPeak: number;
  homeHasBall: boolean;
  isKickEvent: boolean;
  isShotEvent: boolean;
  isGoalEvent: boolean;
  isCornerEvent: boolean;
  isPenaltyEvent: boolean;
  isCardEvent: boolean;
  cardType: 'yellow' | 'red' | null;
  isAerialCrossEvent: boolean;
  attackingSide: 'home' | 'away';
  scoringSide: 'home' | 'away' | null;
  eventNonce: string;
  homeTargets: Array<{ x: number; z: number; visible: boolean }>;
  awayTargets: Array<{ x: number; z: number; visible: boolean }>;
  homeLabels: string[];
  awayLabels: string[];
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

function resolveShortsColor(
  jerseyHex: string,
  secondaryHex: string,
  avoidHex?: string,
): string {
  const candidates = [secondaryHex, '#111827', '#F8FAFC', '#1E293B', '#E2E8F0'];
  for (const cand of candidates) {
    if (!cand) continue;
    const okJersey = colorDistance(jerseyHex, cand) >= 85;
    const okAvoid = !avoidHex || colorDistance(avoidHex, cand) >= 75;
    if (okJersey && okAvoid) return cand;
  }
  const [r, g, b] = parseHexToRgb(jerseyHex);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.55 ? '#111827' : '#F8FAFC';
}

function resolveGoalkeeperJersey(
  outfieldA: string,
  outfieldB: string,
  candidates: readonly string[],
  avoidGk?: string,
): string {
  for (const cand of candidates) {
    const farA = colorDistance(cand, outfieldA) >= 110;
    const farB = colorDistance(cand, outfieldB) >= 110;
    const farGk = !avoidGk || colorDistance(cand, avoidGk) >= 120;
    if (farA && farB && farGk) return cand;
  }
  return candidates[0];
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  return current + shortestAngleDiff(current, target) * alpha;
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

function formatBroadcastPlayerLabel(
  players: ReadonlyArray<{ id: string; name: string; shortName?: string }>,
  playerId: string | undefined,
  slotIndex: number,
): string {
  const num = slotIndex + 1;
  const found = playerId ? players.find((p) => p.id === playerId) : undefined;
  const raw = (found?.shortName || found?.name || `ATLETA ${num}`).trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  let concise = raw;
  if (raw.length > 13 && parts.length >= 2) {
    concise = `${parts[0][0]}. ${parts[parts.length - 1]}`;
  }
  return `${num} · ${concise.toUpperCase().slice(0, 14)}`;
}

function computePitchWorldTargets(
  snapshot: LiveHalftimeSnapshot,
  minute: number,
  latestEvent: MatchEvent | null,
): LiveMotionTarget {
  const homeCoords = resolveFormationPitchCoords(
    snapshot.homeSide.tactics.formation,
    snapshot.homeSide.tactics.customSlots,
  );
  const awayCoords = resolveFormationPitchCoords(
    snapshot.awaySide.tactics.formation,
    snapshot.awaySide.tactics.customSlots,
  );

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
  const isPenaltyEvent = Boolean(isRecentEvent && latestEvent && latestEvent.type === 'penalty');
  const isCornerEvent = playType === 'corner';
  const isCardEvent = Boolean(
    isRecentEvent && latestEvent && (latestEvent.type === 'yellow' || latestEvent.type === 'red'),
  );
  const cardType: 'yellow' | 'red' | null =
    isCardEvent && latestEvent && (latestEvent.type === 'yellow' || latestEvent.type === 'red')
      ? latestEvent.type
      : null;

  if (isRecentEvent && latestEvent) {
    const eventByHome = latestEvent.clubId === snapshot.homeClub.id;
    if (latestEvent.type === 'goal' || latestEvent.type === 'penalty') {
      ballPctX = eventByHome ? 97 : 3;
      ballPctY = latestEvent.type === 'penalty' ? 50 : 47 + ((minute * 7) % 7);
      arcPeak = latestEvent.type === 'penalty' ? 2.1 : 2.9;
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
  const isGoalEvent = Boolean(
    (isRecentEvent && latestEvent && latestEvent.type === 'goal') || playType === 'goal',
  );
  const isShotEvent = Boolean(
    (isRecentEvent &&
      latestEvent &&
      (latestEvent.type === 'goal' ||
        latestEvent.type === 'penalty' ||
        latestEvent.type === 'chance')) ||
      playType === 'shot' ||
      playType === 'goal' ||
      playType === 'save',
  );
  const isKickEvent = Boolean(isShotEvent || isCornerEvent);

  const eventByHome =
    isRecentEvent && latestEvent ? latestEvent.clubId === snapshot.homeClub.id : homeHasBall;
  const attackingSide: 'home' | 'away' = eventByHome ? 'home' : 'away';
  const scoringSide: 'home' | 'away' | null = isGoalEvent ? attackingSide : null;
  const isAerialCrossEvent = Boolean(
    isCornerEvent ||
      (!isPenaltyEvent &&
        ((isRecentEvent && latestEvent?.type === 'chance' && minute % 2 === 0) ||
          (isGoalEvent && arcPeak >= 2.8 && minute % 3 === 0))),
  );

  // Authentic penalty kick choreography: taker on penalty spot, GK on goal line, everyone else outside the box
  if (isPenaltyEvent) {
    const attackingHome = attackingSide === 'home';
    const dir = attackingHome ? 1 : -1;
    const spotX = dir * (PITCH.halfLength - PITCH.penaltySpotDistance);
    const gkLineX = dir * (PITCH.halfLength - 0.9);
    const outsideBoxX = dir * (PITCH.halfLength - PITCH.penaltyAreaDepth - 2.4);

    const atkTargets = attackingHome ? homeTargets : awayTargets;
    const defTargets = attackingHome ? awayTargets : homeTargets;
    const atkIds = attackingHome ? snapshot.homeSide.onPitchIds : snapshot.awaySide.onPitchIds;
    const penaltyTakerId = attackingHome
      ? snapshot.homeClub.penaltyTakerId
      : snapshot.awayClub.penaltyTakerId;
    let takerIdx = penaltyTakerId ? atkIds.indexOf(penaltyTakerId) : -1;
    if (takerIdx <= 0 || !atkTargets[takerIdx]?.visible) {
      takerIdx = 9;
      for (let i = 10; i >= 1; i -= 1) {
        if (atkTargets[i]?.visible) {
          takerIdx = i;
          break;
        }
      }
    }

    if (defTargets[0]) {
      defTargets[0].x = gkLineX;
      defTargets[0].z = 0;
    }
    if (atkTargets[takerIdx]) {
      atkTargets[takerIdx].x = spotX - dir * 1.4;
      atkTargets[takerIdx].z = 0;
    }

    let edgeSlot = 0;
    for (let i = 1; i < 11; i += 1) {
      if (i !== takerIdx && atkTargets[i]) {
        const spreadZ = ((edgeSlot % 2 === 0 ? 1 : -1) * (3.2 + Math.floor(edgeSlot / 2) * 3.1));
        atkTargets[i].x = outsideBoxX - dir * (1.2 + (edgeSlot % 3) * 1.4);
        atkTargets[i].z = Math.max(-22, Math.min(22, spreadZ));
        edgeSlot += 1;
      }
      if (defTargets[i]) {
        const spreadZ = ((i % 2 === 0 ? -1 : 1) * (2.6 + Math.floor(i / 2) * 2.9));
        defTargets[i].x = outsideBoxX - dir * (0.4 + (i % 3) * 1.1);
        defTargets[i].z = Math.max(-22, Math.min(22, spreadZ));
      }
    }
  }

  const homeLabels = Array.from({ length: 11 }, (_, idx) =>
    formatBroadcastPlayerLabel(snapshot.homeClub.players, snapshot.homeSide.onPitchIds[idx], idx),
  );
  const awayLabels = Array.from({ length: 11 }, (_, idx) =>
    formatBroadcastPlayerLabel(snapshot.awayClub.players, snapshot.awaySide.onPitchIds[idx], idx),
  );

  return {
    ballX: worldBallX,
    ballZ: worldBallZ,
    arcPeak,
    homeHasBall,
    isKickEvent,
    isShotEvent,
    isGoalEvent,
    isCornerEvent,
    isPenaltyEvent,
    isCardEvent,
    cardType,
    isAerialCrossEvent,
    attackingSide,
    scoringSide,
    eventNonce,
    homeTargets,
    awayTargets,
    homeLabels,
    awayLabels,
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
  const homePlayersRef = useRef<PlayerRuntime3D[]>([]);
  const awayPlayersRef = useRef<PlayerRuntime3D[]>([]);
  const refereeRef = useRef<RefereeRuntime3D | null>(null);
  const celebrationRef = useRef<GoalCelebrationState>({
    scorer: null,
    spotX: 0,
    spotZ: 0,
    mates: [],
  });
  const ballActorRef = useRef<BallActor3D | null>(null);
  const lastEventNonceRef = useRef<string>('');
  const reduceMotionRef = useRef<boolean>(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  const [cameraMode, setCameraMode] = useState<LiveCameraMode>('broadcast');
  const [followBall, setFollowBall] = useState<boolean>(true);
  const cameraModeRef = useRef<LiveCameraMode>(cameraMode);
  cameraModeRef.current = cameraMode;
  const followBallRef = useRef<boolean>(followBall);
  followBallRef.current = followBall;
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

  const kitPalette = useMemo<MatchKitPalette>(() => {
    const homeJersey = homeClub.colors.primary;
    const homeShorts = resolveShortsColor(homeJersey, homeClub.colors.secondary);
    const homeSocks =
      colorDistance(homeJersey, homeClub.colors.secondary) >= 65
        ? homeClub.colors.secondary
        : homeJersey;
    const homeCollar = homeClub.colors.secondary || '#F8FAFC';

    const awayJersey = awayKitHex;
    const awayAltSecondary =
      colorDistance(awayJersey, awayClub.colors.secondary) >= 80
        ? awayClub.colors.secondary
        : awayClub.colors.primary;
    const awayShorts = resolveShortsColor(awayJersey, awayAltSecondary, homeShorts);
    const awaySocks =
      colorDistance(awayJersey, awayAltSecondary) >= 65 ? awayAltSecondary : awayJersey;
    const awayCollar =
      colorDistance(awayJersey, '#F8FAFC') >= 80 ? '#F8FAFC' : '#111827';

    const homeGkJersey = resolveGoalkeeperJersey(homeJersey, awayJersey, [
      '#EAB308',
      '#84CC16',
      '#F97316',
      '#EC4899',
    ]);
    const awayGkJersey = resolveGoalkeeperJersey(
      homeJersey,
      awayJersey,
      ['#38BDF8', '#22D3EE', '#A855F7', '#F43F5E'],
      homeGkJersey,
    );

    const homePattern = resolveClubJerseyPattern(homeClub.id, homeClub.shortName, homeClub.name);
    const awayPattern = resolveClubJerseyPattern(
      snapshot.awayClub.id,
      awayClub.shortName,
      awayClub.name,
    );

    return {
      homeJersey,
      homeShorts,
      homeSocks,
      homeCollar,
      homeGkJersey,
      homeGkShorts: '#111827',
      awayJersey,
      awayShorts,
      awaySocks,
      awayCollar,
      awayGkJersey,
      awayGkShorts: '#0F172A',
      homePattern,
      awayPattern,
      homeSecondary: homeClub.colors.secondary,
      awaySecondary: awayAltSecondary,
    };
  }, [
    homeClub.id,
    homeClub.name,
    homeClub.shortName,
    homeClub.colors.primary,
    homeClub.colors.secondary,
    snapshot.awayClub.id,
    awayClub.name,
    awayClub.shortName,
    awayClub.colors.primary,
    awayClub.colors.secondary,
    awayKitHex,
  ]);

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
        initialViewMode: 'broadcast',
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

    // Soft dedicated fill light so the 22 athletes remain crisp under night stadium atmospheres
    const athleteFillLight = new THREE.HemisphereLight('#FFF7EA', '#1E293B', 0.42);
    athleteFillLight.name = 'athlete_fill_hemisphere_light';
    athleteFillLight.position.set(0, 42, 0);
    overlay.add(athleteFillLight);

    // Shared PES 6 articulated athlete pool (geometries & materials reused across all 22 players)
    const playerPool = createMatchPlayerAssetPool(kitPalette);
    const nameplate = createBallCarrierNameplate();
    overlay.add(nameplate.sprite);

    const createTeamPlayers = (
      isHome: boolean,
      initialCoords: Array<{ x: number; z: number; visible: boolean }>,
      initialLabels: string[],
    ): PlayerRuntime3D[] => {
      const list: PlayerRuntime3D[] = [];
      const defaultHeading = isHome ? Math.PI / 2 : -Math.PI / 2;
      const clubAccentHex = isHome ? kitPalette.homeJersey : kitPalette.awayJersey;

      for (let i = 0; i < 11; i += 1) {
        const init = initialCoords[i] ?? { x: isHome ? -15 : 15, z: 0, visible: true };
        const actor = buildMatchPlayerPes6(playerPool, {
          isHome,
          slotIndex: i,
          scale: MATCH_PLAYER_VISUAL_SCALE,
        });
        actor.root.position.set(init.x, 0, init.z);
        actor.root.rotation.y = defaultHeading;
        actor.root.visible = init.visible;
        overlay.add(actor.root);

        list.push({
          actor,
          baseTargetX: init.x,
          baseTargetZ: init.z,
          targetX: init.x,
          targetZ: init.z,
          currentX: init.x,
          currentZ: init.z,
          vx: 0,
          vz: 0,
          heading: defaultHeading,
          angularVelocity: 0,
          phase: i * 0.9 + (isHome ? 0 : 1.7),
          runSeed: i * 1.37 + (isHome ? 0.5 : 4.2),
          kickTimer: 0,
          kickDuration: 0.68,
          passTimer: 0,
          passDuration: 0.38,
          headerTimer: 0,
          headerDuration: 0.74,
          tackleTimer: 0,
          tackleDuration: 0.78,
          trapTimer: 0,
          trapDuration: 0.42,
          gkDiveDir: 0,
          gkDiveTimer: 0,
          gkDiveDuration: 1.05,
          celebrateTimer: 0,
          displayLabel: initialLabels[i] ?? `${i + 1}`,
          clubAccentHex,
          visible: init.visible,
        });
      }
      return list;
    };

    const homePlayers = createTeamPlayers(true, motionTargets.homeTargets, motionTargets.homeLabels);
    const awayPlayers = createTeamPlayers(false, motionTargets.awayTargets, motionTargets.awayLabels);
    homePlayersRef.current = homePlayers;
    awayPlayersRef.current = awayPlayers;
    const allPlayers: PlayerRuntime3D[] = [...homePlayers, ...awayPlayers];

    // Articulated FIFA Referee using the same shared asset pool
    const refActor = buildMatchPlayerPes6(playerPool, {
      isHome: true,
      slotIndex: 0,
      role: 'referee',
      scale: MATCH_PLAYER_VISUAL_SCALE,
    });
    const initRefX = Math.max(-38, Math.min(38, motionTargets.ballX * 0.72));
    const initRefZ = Math.max(-22, Math.min(22, motionTargets.ballX * 0.42 + 10.5));
    refActor.root.position.set(initRefX, 0, initRefZ);
    overlay.add(refActor.root);
    refereeRef.current = {
      actor: refActor,
      currentX: initRefX,
      currentZ: initRefZ,
      vx: 0,
      vz: 0,
      heading: Math.atan2(motionTargets.ballX - initRefX, motionTargets.ballZ - initRefZ),
      angularVelocity: 0,
      phase: 0.4,
      cardType: null,
      cardTimer: 0,
    };

    const findInitialOwner = (): PlayerRuntime3D | null => {
      const pool = motionTargets.homeHasBall ? homePlayers : awayPlayers;
      let best: PlayerRuntime3D | null = null;
      let bestDistSq = Infinity;
      for (let i = 1; i < pool.length; i += 1) {
        const p = pool[i];
        if (!p.visible) continue;
        const dSq =
          (p.currentX - motionTargets.ballX) ** 2 + (p.currentZ - motionTargets.ballZ) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = p;
        }
      }
      return best;
    };

    // 3D Football (0.42m radius for crisp TV-camera legibility) + shadow + subtle motion trail
    const ballRadius = 0.42;
    const ballTexture = createFootballTexture();
    const ballGeo = new THREE.SphereGeometry(ballRadius, 16, 12);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTexture,
      roughness: 0.34,
      metalness: 0.06,
      emissive: new THREE.Color(0x222222),
      emissiveIntensity: 0.28,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    ballMesh.position.set(motionTargets.ballX, ballRadius + 0.02, motionTargets.ballZ);
    overlay.add(ballMesh);

    const ballShadowGeo = new THREE.CircleGeometry(0.62, 16);
    ballShadowGeo.rotateX(-Math.PI / 2);
    const ballShadowMat = new THREE.MeshBasicMaterial({
      color: 0x040906,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const ballShadowMesh = new THREE.Mesh(ballShadowGeo, ballShadowMat);
    ballShadowMesh.position.set(motionTargets.ballX, 0.05, motionTargets.ballZ);
    overlay.add(ballShadowMesh);

    const trailCount = 4;
    const trailGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const trailMats: THREE.MeshBasicMaterial[] = [];
    const trailMeshes: THREE.Mesh[] = [];
    const trailHistory: Array<{ x: number; y: number; z: number }> = [];
    for (let i = 0; i < trailCount; i += 1) {
      const tMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.34 - i * 0.075,
        depthWrite: false,
      });
      trailMats.push(tMat);
      const tMesh = new THREE.Mesh(trailGeo, tMat);
      const s = 1 - i * 0.18;
      tMesh.scale.setScalar(s);
      tMesh.visible = false;
      overlay.add(tMesh);
      trailMeshes.push(tMesh);
      trailHistory.push({
        x: motionTargets.ballX,
        y: ballRadius + 0.02,
        z: motionTargets.ballZ,
      });
    }

    const initialOwner = findInitialOwner();
    ballActorRef.current = {
      ballMesh,
      shadowMesh: ballShadowMesh,
      trailMeshes,
      trailHistory,
      mode: 'dribble',
      owner: initialOwner,
      passReceiver: null,
      lastPasser: null,
      passCooldown: 1.8,
      launchDelay: 0,
      startX: motionTargets.ballX,
      startZ: motionTargets.ballZ,
      targetX: motionTargets.ballX,
      targetZ: motionTargets.ballZ,
      currentX: motionTargets.ballX,
      currentZ: motionTargets.ballZ,
      currentY: ballRadius + 0.02,
      arcPeak: 0,
      arcProgress: 1,
      flightSpeed: 1.7,
      curveOffset: 0,
      bounceFactor: 0,
      isGoalShot: false,
      netBounceTimer: 0,
      netBounceDuration: 0.55,
      netBounceDirX: 0,
      netBounceOriginX: motionTargets.ballX,
      netBounceOriginZ: motionTargets.ballZ,
      prevHomeHasBall: motionTargets.homeHasBall,
      pendingGkDive: null,
      pendingHeader: null,
    };
    lastEventNonceRef.current = motionTargets.eventNonce;

    instance.requestRender();

    // Pre-allocated vectors for zero-GC 60fps ball roll
    const rollAxis = new THREE.Vector3();
    const halfPitchLen = PITCH.length * 0.5 - 1.8;
    const halfPitchWid = PITCH.width * 0.5 - 1.8;

    const pickPassReceiver = (
      passer: PlayerRuntime3D,
      teammates: PlayerRuntime3D[],
      lastPasser: PlayerRuntime3D | null,
      supportRunner: PlayerRuntime3D | null,
      timeSec: number,
    ): PlayerRuntime3D | null => {
      const attackDir = passer.actor.isHome ? 1 : -1;
      let best: PlayerRuntime3D | null = null;
      let bestScore = -Infinity;

      for (let i = 1; i < teammates.length; i += 1) {
        const cand = teammates[i];
        if (!cand.visible || cand === passer) continue;
        const dx = cand.currentX - passer.currentX;
        const dz = cand.currentZ - passer.currentZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 5.5 || dist > 34) continue;

        const idealDistScore = 1 - Math.abs(dist - 15) / 20;
        const forwardBias = (dx * attackDir) / 26;
        const repeatPenalty = cand === lastPasser ? -0.58 : 0;
        const runnerBonus = cand === supportRunner ? 0.55 : 0;
        const variety = Math.sin(timeSec * 1.7 + cand.runSeed * 2.3) * 0.3;
        const score = idealDistScore + forwardBias * 0.5 + repeatPenalty + runnerBonus + variety;

        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      return best;
    };

    const resetTrailAtBall = (ball: BallActor3D) => {
      for (let i = 0; i < ball.trailHistory.length; i += 1) {
        ball.trailHistory[i].x = ball.currentX;
        ball.trailHistory[i].y = ball.currentY;
        ball.trailHistory[i].z = ball.currentZ;
      }
    };

    // Smooth 60fps procedural locomotion, dribble, organic passing & ball-flight loop
    let animId = 0;
    let lastMs = performance.now();

    const tick = (nowMs: number) => {
      animId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
      lastMs = nowMs;
      const timeSec = nowMs * 0.001;

      const isReduced = reduceMotionRef.current;
      const headingAlpha = isReduced ? 1 : 1 - Math.exp(-10.0 * dt);
      let needsRender = !isReduced;

      const ball = ballActorRef.current;
      let activeSupportRunner: PlayerRuntime3D | null = null;
      if (ball) {
        const prevBallX = ball.currentX;
        const prevBallZ = ball.currentZ;

        // Pick an active attacking desmarque runner ahead of the carrier
        if (!isReduced && ball.owner && ball.owner.visible) {
          const team = ball.owner.actor.isHome ? homePlayersRef.current : awayPlayersRef.current;
          const atkDir = ball.owner.actor.isHome ? 1 : -1;
          let bestRunnerScore = -Infinity;
          for (let i = 1; i < team.length; i += 1) {
            const mate = team[i];
            if (!mate.visible || mate === ball.owner) continue;
            const fwdDelta = (mate.baseTargetX - ball.owner.currentX) * atkDir;
            const d = Math.hypot(mate.currentX - ball.owner.currentX, mate.currentZ - ball.owner.currentZ);
            if (d < 7 || d > 34) continue;
            const score = fwdDelta * 0.14 - Math.abs(d - 16) * 0.08 + Math.sin(timeSec * 0.9 + mate.runSeed) * 0.5;
            if (score > bestRunnerScore) {
              bestRunnerScore = score;
              activeSupportRunner = mate;
            }
          }
        }

        // Pending goalkeeper dive synced just after shot launch
        if (ball.pendingGkDive) {
          ball.pendingGkDive.delay -= dt;
          if (ball.pendingGkDive.delay <= 0) {
            const { gk, dir } = ball.pendingGkDive;
            gk.gkDiveDir = dir;
            gk.gkDiveDuration = 1.05;
            gk.gkDiveTimer = 1.05;
            ball.pendingGkDive = null;
          }
        }

        // Pending aerial header duel synced near cross/corner arrival
        if (ball.pendingHeader) {
          ball.pendingHeader.delay -= dt;
          if (ball.pendingHeader.delay <= 0) {
            for (const jumper of ball.pendingHeader.players) {
              if (!jumper.visible) continue;
              jumper.headerDuration = 0.74;
              jumper.headerTimer = 0.74;
              jumper.heading = Math.atan2(
                ball.targetX - jumper.currentX,
                ball.targetZ - jumper.currentZ,
              );
            }
            ball.pendingHeader = null;
          }
        }

        if (ball.launchDelay > 0) {
          // Hold ball briefly at striker's feet during kick wind-up (0.00 -> 0.32)
          ball.launchDelay = Math.max(0, ball.launchDelay - dt);
          if (ball.owner && ball.owner.visible) {
            const fwdX = Math.sin(ball.owner.heading);
            const fwdZ = Math.cos(ball.owner.heading);
            ball.currentX = ball.owner.currentX + fwdX * 1.05;
            ball.currentZ = ball.owner.currentZ + fwdZ * 1.05;
            ball.startX = ball.currentX;
            ball.startZ = ball.currentZ;
            ball.currentY = ballRadius + 0.02;
            ball.ballMesh.position.set(ball.currentX, ball.currentY, ball.currentZ);
            ball.shadowMesh.position.set(ball.currentX, 0.05, ball.currentZ);
            ball.shadowMesh.scale.set(1, 1, 1);
            resetTrailAtBall(ball);
          }
          needsRender = true;
        } else if (ball.mode === 'pass' || ball.mode === 'shot') {
          if (ball.arcProgress < 1) {
            const speed = isReduced ? 1 : ball.flightSpeed;
            ball.arcProgress = Math.min(1, ball.arcProgress + dt * speed);
            const p = ball.arcProgress;
            // Shots decelerate naturally in air (1 - (1 - p)^1.35); passes glide cleanly
            const eased =
              ball.mode === 'shot'
                ? 1 - Math.pow(1 - p, 1.35)
                : 1 - Math.pow(1 - p, 1.85);

            // Track moving teammate slightly during organic pass
            if (ball.mode === 'pass' && ball.passReceiver && ball.passReceiver.visible) {
              const recv = ball.passReceiver;
              ball.targetX += (recv.currentX - ball.targetX) * (1 - Math.exp(-5.0 * dt));
              ball.targetZ += (recv.currentZ - ball.targetZ) * (1 - Math.exp(-5.0 * dt));
            }

            const segX = ball.targetX - ball.startX;
            const segZ = ball.targetZ - ball.startZ;
            const segLen = Math.max(0.01, Math.hypot(segX, segZ));
            const perpX = -segZ / segLen;
            const perpZ = segX / segLen;
            const curve = isReduced ? 0 : Math.sin(p * Math.PI) * ball.curveOffset;

            ball.currentX = ball.startX + segX * eased + perpX * curve;
            ball.currentZ = ball.startZ + segZ * eased + perpZ * curve;

            // True turf bounce on aerial launches/passes: primary arc touches turf at p = 0.72, then bounces 0.72..1.0
            let arcY = 0;
            if (!isReduced) {
              if (ball.mode === 'pass' && ball.bounceFactor > 0.01 && ball.arcPeak > 0.35) {
                if (p <= 0.72) {
                  arcY = Math.sin((p / 0.72) * Math.PI) * ball.arcPeak;
                } else {
                  arcY = Math.sin(((p - 0.72) / 0.28) * Math.PI) * ball.arcPeak * 0.26;
                }
              } else {
                arcY = Math.sin(p * Math.PI) * ball.arcPeak;
              }
            }
            ball.currentY = ballRadius + 0.02 + arcY;
            ball.ballMesh.position.set(ball.currentX, ball.currentY, ball.currentZ);

            const shadowScale = Math.max(0.45, 1 - arcY * 0.11);
            ball.shadowMesh.position.set(ball.currentX, 0.05, ball.currentZ);
            ball.shadowMesh.scale.set(shadowScale, 1, shadowScale);

            // Update motion trail (visible on shots and long passes)
            const showTrail = !isReduced && (ball.mode === 'shot' || ball.arcPeak > 0.45);
            if (showTrail) {
              for (let i = ball.trailHistory.length - 1; i > 0; i -= 1) {
                ball.trailHistory[i].x = ball.trailHistory[i - 1].x;
                ball.trailHistory[i].y = ball.trailHistory[i - 1].y;
                ball.trailHistory[i].z = ball.trailHistory[i - 1].z;
              }
              ball.trailHistory[0].x = ball.currentX;
              ball.trailHistory[0].y = ball.currentY;
              ball.trailHistory[0].z = ball.currentZ;
              for (let i = 0; i < ball.trailMeshes.length; i += 1) {
                const pt = ball.trailHistory[i];
                ball.trailMeshes[i].position.set(pt.x, pt.y, pt.z);
                ball.trailMeshes[i].visible = p < 0.96;
              }
            } else {
              for (let i = 0; i < ball.trailMeshes.length; i += 1) {
                ball.trailMeshes[i].visible = false;
              }
            }

            // Trigger goal net rebound as soon as a goal shot reaches the back of the net
            if (ball.arcProgress >= 1 && ball.mode === 'shot' && ball.isGoalShot && !isReduced) {
              ball.netBounceDuration = 0.56;
              ball.netBounceTimer = 0.56;
              ball.netBounceDirX = ball.targetX >= 0 ? -1 : 1;
              ball.netBounceOriginX = ball.currentX;
              ball.netBounceOriginZ = ball.currentZ;
              ball.isGoalShot = false;
            }
            needsRender = true;
          } else {
            // Flight finished -> hand off to pass receiver or settle / net-bounce on goal
            if (ball.mode === 'pass' && ball.passReceiver && ball.passReceiver.visible) {
              ball.owner = ball.passReceiver;
              if (!isReduced && ball.owner.headerTimer <= 0 && ball.owner.kickTimer <= 0) {
                ball.owner.trapDuration = 0.42;
                ball.owner.trapTimer = 0.42;
              }
              ball.passReceiver = null;
              ball.mode = 'dribble';
              ball.passCooldown = 1.35 + Math.random() * 1.15;
            } else if (ball.mode === 'shot') {
              if (ball.netBounceTimer > 0 && !isReduced) {
                ball.netBounceTimer = Math.max(0, ball.netBounceTimer - dt);
                const t = 1 - ball.netBounceTimer / Math.max(0.01, ball.netBounceDuration);
                const damped = 1 - Math.pow(1 - t, 2.2);
                ball.currentX = ball.netBounceOriginX + ball.netBounceDirX * (1.15 * damped);
                ball.currentZ = ball.netBounceOriginZ;
                const hopY = Math.sin(t * Math.PI) * 0.62;
                ball.currentY = ballRadius + 0.02 + hopY;
                ball.ballMesh.position.set(ball.currentX, ball.currentY, ball.currentZ);
                const shadowScale = Math.max(0.65, 1 - hopY * 0.14);
                ball.shadowMesh.position.set(ball.currentX, 0.05, ball.currentZ);
                ball.shadowMesh.scale.set(shadowScale, 1, shadowScale);
                needsRender = true;
              } else {
                ball.passCooldown -= dt;
                if (ball.passCooldown <= 0) {
                  ball.mode = 'dribble';
                  ball.passCooldown = 1.6 + Math.random() * 1.0;
                }
              }
            }
            for (let i = 0; i < ball.trailMeshes.length; i += 1) {
              if (ball.trailMeshes[i].visible) {
                ball.trailMeshes[i].visible = false;
                needsRender = true;
              }
            }
          }
        } else {
          // Dribble mode: carrier guides the ball ~1.1m ahead with light rhythmic touches
          const owner = ball.owner;
          if (owner && owner.visible && owner.celebrateTimer <= 0) {
            const fwdX = Math.sin(owner.heading);
            const fwdZ = Math.cos(owner.heading);
            const touchPush = isReduced ? 1.1 : 1.02 + Math.abs(Math.sin(owner.phase)) * 0.28;
            const desiredX = Math.max(-halfPitchLen, Math.min(halfPitchLen, owner.currentX + fwdX * touchPush));
            const desiredZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, owner.currentZ + fwdZ * touchPush));
            const dribbleAlpha = isReduced ? 1 : 1 - Math.exp(-11.0 * dt);
            ball.currentX += (desiredX - ball.currentX) * dribbleAlpha;
            ball.currentZ += (desiredZ - ball.currentZ) * dribbleAlpha;
            const touchHop = isReduced ? 0 : Math.max(0, Math.sin(owner.phase * 2)) * 0.055;
            ball.currentY = ballRadius + 0.02 + touchHop;
            ball.ballMesh.position.set(ball.currentX, ball.currentY, ball.currentZ);
            ball.shadowMesh.position.set(ball.currentX, 0.05, ball.currentZ);
            ball.shadowMesh.scale.set(1, 1, 1);

            // Organic inter-event passing every 1.35 - 2.5 seconds
            if (!isReduced && owner.kickTimer <= 0 && owner.passTimer <= 0 && owner.tackleTimer <= 0) {
              ball.passCooldown -= dt;
              if (ball.passCooldown <= 0) {
                const team = owner.actor.isHome ? homePlayersRef.current : awayPlayersRef.current;
                const receiver = pickPassReceiver(
                  owner,
                  team,
                  ball.lastPasser,
                  activeSupportRunner,
                  timeSec,
                );
                if (receiver) {
                  const dist = Math.hypot(
                    receiver.currentX - ball.currentX,
                    receiver.currentZ - ball.currentZ,
                  );
                  owner.passDuration = 0.36;
                  owner.passTimer = 0.36;
                  owner.heading = Math.atan2(
                    receiver.currentX - owner.currentX,
                    receiver.currentZ - owner.currentZ,
                  );
                  ball.mode = 'pass';
                  ball.lastPasser = owner;
                  ball.passReceiver = receiver;
                  const isLongLaunch = dist > 16;
                  ball.launchDelay = isLongLaunch ? 0.17 : 0.09;
                  ball.startX = ball.currentX;
                  ball.startZ = ball.currentZ;
                  ball.targetX = receiver.currentX;
                  ball.targetZ = receiver.currentZ;
                  ball.arcProgress = 0;
                  const speedMps = isLongLaunch ? 17 : 21;
                  const duration = Math.max(0.24, Math.min(2.1, dist / speedMps));
                  ball.flightSpeed = 1 / duration;
                  ball.arcPeak = isLongLaunch ? 0.65 + Math.min(1.4, (dist - 16) * 0.07) : 0.14;
                  ball.curveOffset =
                    (Math.sin(timeSec * 3.1 + owner.runSeed) >= 0 ? 1 : -1) *
                    Math.min(0.9, dist * 0.032);
                  ball.bounceFactor = isLongLaunch ? 0.26 : 0;
                  ball.isGoalShot = false;
                  ball.netBounceTimer = 0;
                  resetTrailAtBall(ball);
                } else {
                  ball.passCooldown = 1.4;
                }
              }
            }
          }
          for (let i = 0; i < ball.trailMeshes.length; i += 1) {
            if (ball.trailMeshes[i].visible) {
              ball.trailMeshes[i].visible = false;
              needsRender = true;
            }
          }
        }

        // Physically accurate 3D ball rolling rotation perpendicular to ground velocity
        const moveX = ball.currentX - prevBallX;
        const moveZ = ball.currentZ - prevBallZ;
        const moveDist = Math.hypot(moveX, moveZ);
        if (moveDist > 0.0005) {
          rollAxis.set(moveZ / moveDist, 0, -moveX / moveDist);
          const spinMult = ball.mode === 'shot' ? 1.45 : ball.mode === 'pass' ? 1.15 : 1.0;
          ball.ballMesh.rotateOnWorldAxis(rollAxis, (moveDist / ballRadius) * spinMult);
        }
      }

      const ballX = ball ? ball.currentX : 0;
      const ballZ = ball ? ball.currentZ : 0;

      let carrier: PlayerRuntime3D | null = ball?.mode === 'dribble' ? ball.owner : null;
      let carrierDistSq = carrier ? 0 : Infinity;

      // Pressing & Cover: closest opposing defender steps out to press ~2.2m ahead of carrier,
      // while a second opposing defender drops into cover behind the presser.
      const focusCarrier =
        ball?.mode === 'dribble' ? ball.owner : ball?.mode === 'pass' ? ball.passReceiver : null;
      let presser: PlayerRuntime3D | null = null;
      let coverDefender: PlayerRuntime3D | null = null;
      if (!isReduced && focusCarrier && focusCarrier.visible && focusCarrier.celebrateTimer <= 0) {
        const oppTeam = focusCarrier.actor.isHome ? awayPlayersRef.current : homePlayersRef.current;
        let bestD1 = Infinity;
        let bestD2 = Infinity;
        for (let i = 1; i < oppTeam.length; i += 1) {
          const opp = oppTeam[i];
          if (!opp.visible || opp.celebrateTimer > 0) continue;
          const dSq =
            (opp.baseTargetX - focusCarrier.currentX) ** 2 +
            (opp.baseTargetZ - focusCarrier.currentZ) ** 2;
          if (dSq < bestD1) {
            bestD2 = bestD1;
            coverDefender = presser;
            bestD1 = dSq;
            presser = opp;
          } else if (dSq < bestD2) {
            bestD2 = dSq;
            coverDefender = opp;
          }
        }
        // Only engage pressing when defender is within realistic tactical range (<= 24m)
        if (bestD1 > 24 * 24) {
          presser = null;
          coverDefender = null;
        }
      }

      const celState = celebrationRef.current;

      const updateTeam = (players: PlayerRuntime3D[]) => {
        for (let i = 0; i < players.length; i += 1) {
          const p = players[i];
          if (p.actor.root.visible !== p.visible) {
            p.actor.root.visible = p.visible;
            needsRender = true;
          }
          if (!p.visible) {
            p.actor.possessionRing.visible = false;
            continue;
          }

          // Organic off-ball desmarque, active pressing/cover, collective celebration & GK dive lock
          if (!isReduced) {
            if (p.actor.isGoalKeeper) {
              if (p.gkDiveTimer > 0) {
                // Lock GK position & targetZ during dive (no mid-air sliding/helicopter spin)
                p.targetX = p.currentX;
                p.targetZ = p.currentZ;
                p.vx = 0;
                p.vz = 0;
              } else {
                p.targetX = p.baseTargetX;
                p.targetZ = Math.max(-4.8, Math.min(4.8, ballZ * 0.34));
              }
            } else if (p.celebrateTimer > 0) {
              if (celState.scorer === p) {
                // Scorer sprints toward nearest sideline/corner with arms open
                p.targetX = celState.spotX;
                p.targetZ = celState.spotZ;
              } else {
                const mateIdx = celState.mates.indexOf(p);
                if (mateIdx >= 0 && celState.scorer && celState.scorer.visible) {
                  // 3-4 nearest teammates converge around scorer (1.6 - 2.4m radius)
                  const angle = (mateIdx / Math.max(1, celState.mates.length)) * Math.PI * 2 + 0.55;
                  const radius = 1.7 + (mateIdx % 3) * 0.32;
                  p.targetX = Math.max(
                    -halfPitchLen,
                    Math.min(halfPitchLen, celState.scorer.currentX + Math.cos(angle) * radius),
                  );
                  p.targetZ = Math.max(
                    -halfPitchWid,
                    Math.min(halfPitchWid, celState.scorer.currentZ + Math.sin(angle) * radius),
                  );
                } else {
                  const celAngle = timeSec * 1.45 + p.runSeed;
                  p.targetX = Math.max(
                    -halfPitchLen,
                    Math.min(halfPitchLen, p.baseTargetX + Math.cos(celAngle) * 3.2),
                  );
                  p.targetZ = Math.max(
                    -halfPitchWid,
                    Math.min(halfPitchWid, p.baseTargetZ + Math.sin(celAngle) * 2.8),
                  );
                }
              }
            } else if (p === presser && focusCarrier) {
              const ownGoalX = p.actor.isHome ? -halfPitchLen : halfPitchLen;
              const toGoalX = ownGoalX - focusCarrier.currentX;
              const toGoalZ = 0 - focusCarrier.currentZ;
              const len = Math.max(0.01, Math.hypot(toGoalX, toGoalZ));
              const pressX = focusCarrier.currentX + (toGoalX / len) * 2.25;
              const pressZ = focusCarrier.currentZ + (toGoalZ / len) * 2.25;
              p.targetX = Math.max(-halfPitchLen, Math.min(halfPitchLen, pressX));
              p.targetZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, pressZ));
            } else if (p === coverDefender && focusCarrier) {
              const ownGoalX = p.actor.isHome ? -halfPitchLen : halfPitchLen;
              const toGoalX = ownGoalX - focusCarrier.currentX;
              const toGoalZ = 0 - focusCarrier.currentZ;
              const len = Math.max(0.01, Math.hypot(toGoalX, toGoalZ));
              const sideSign = p.baseTargetZ >= focusCarrier.currentZ ? 1 : -1;
              const covX = focusCarrier.currentX + (toGoalX / len) * 5.6;
              const covZ = focusCarrier.currentZ + (toGoalZ / len) * 4.2 + sideSign * 2.4;
              p.targetX = Math.max(-halfPitchLen, Math.min(halfPitchLen, covX));
              p.targetZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, covZ));
            } else if (p === ball?.owner && ball.mode === 'dribble') {
              const attackDir = p.actor.isHome ? 1 : -1;
              const driftX = Math.sin(timeSec * 1.15 + p.runSeed) * 2.4 + attackDir * 1.4;
              const driftZ = Math.cos(timeSec * 0.92 + p.runSeed * 1.3) * 2.2;
              p.targetX = Math.max(-halfPitchLen, Math.min(halfPitchLen, p.baseTargetX + driftX));
              p.targetZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, p.baseTargetZ + driftZ));
            } else if (p === activeSupportRunner) {
              const attackDir = p.actor.isHome ? 1 : -1;
              const sprintX = attackDir * (3.6 + Math.sin(timeSec * 1.5 + p.runSeed) * 1.4);
              const sprintZ = Math.cos(timeSec * 1.2 + p.runSeed) * 2.8;
              p.targetX = Math.max(-halfPitchLen, Math.min(halfPitchLen, p.baseTargetX + sprintX));
              p.targetZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, p.baseTargetZ + sprintZ));
            } else {
              const offX =
                Math.sin(timeSec * 0.82 + p.runSeed) * 2.1 +
                Math.cos(timeSec * 0.41 + p.runSeed * 1.7) * 0.9;
              const offZ =
                Math.cos(timeSec * 0.74 + p.runSeed * 1.2) * 1.9 +
                Math.sin(timeSec * 0.38 + p.runSeed * 0.8) * 0.8;
              p.targetX = Math.max(-halfPitchLen, Math.min(halfPitchLen, p.baseTargetX + offX));
              p.targetZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, p.baseTargetZ + offZ));
            }
          } else {
            p.targetX = p.baseTargetX;
            p.targetZ = p.baseTargetZ;
          }

          // Inertia-based locomotion (vx, vz) with smooth acceleration (16 m/s^2) and firm braking (22 m/s^2)
          let speed = 0;
          if (isReduced) {
            if (p.currentX !== p.targetX || p.currentZ !== p.targetZ) {
              p.currentX = p.targetX;
              p.currentZ = p.targetZ;
              p.actor.root.position.set(p.currentX, 0, p.currentZ);
              needsRender = true;
            }
            p.vx = 0;
            p.vz = 0;
          } else if (!(p.actor.isGoalKeeper && p.gkDiveTimer > 0)) {
            const dx = p.targetX - p.currentX;
            const dz = p.targetZ - p.currentZ;
            const dist = Math.hypot(dx, dz);
            const isSprintRole =
              p === presser || p === activeSupportRunner || p.celebrateTimer > 0;
            const maxSpeed = p.actor.isGoalKeeper ? 6.8 : isSprintRole ? 9.8 : 8.2;

            let desVx = 0;
            let desVz = 0;
            if (dist > 0.08) {
              const desiredSpeed = Math.min(maxSpeed, dist * 3.5);
              desVx = (dx / dist) * desiredSpeed;
              desVz = (dz / dist) * desiredSpeed;
            }

            const dvx = desVx - p.vx;
            const dvz = desVz - p.vz;
            const dvLen = Math.hypot(dvx, dvz);
            if (dvLen > 0.0001) {
              const curSpeedSq = p.vx * p.vx + p.vz * p.vz;
              const desSpeedSq = desVx * desVx + desVz * desVz;
              const isBraking = desSpeedSq < curSpeedSq || dvx * p.vx + dvz * p.vz < 0;
              const rate = isBraking ? 22.0 : 16.0;
              const maxDv = rate * dt;
              if (dvLen <= maxDv) {
                p.vx = desVx;
                p.vz = desVz;
              } else {
                p.vx += (dvx / dvLen) * maxDv;
                p.vz += (dvz / dvLen) * maxDv;
              }
            }

            speed = Math.hypot(p.vx, p.vz);
            if (speed > maxSpeed) {
              const inv = maxSpeed / speed;
              p.vx *= inv;
              p.vz *= inv;
              speed = maxSpeed;
            }

            if (speed > 0.01) {
              p.currentX = Math.max(-halfPitchLen, Math.min(halfPitchLen, p.currentX + p.vx * dt));
              p.currentZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, p.currentZ + p.vz * dt));
              p.actor.root.position.set(p.currentX, 0, p.currentZ);
              needsRender = true;
            } else {
              p.vx = 0;
              p.vz = 0;
            }
          }

          const toBallX = ballX - p.currentX;
          const toBallZ = ballZ - p.currentZ;
          const distToBallSq = toBallX * toBallX + toBallZ * toBallZ;

          if (ball?.mode !== 'dribble' && distToBallSq < carrierDistSq) {
            carrierDistSq = distToBallSq;
            carrier = p;
          }

          // Face running direction while moving, or lock heading during actions & GK dive
          const isLockedAction =
            p.kickTimer > 0 ||
            p.passTimer > 0 ||
            p.tackleTimer > 0 ||
            p.headerTimer > 0 ||
            p.gkDiveTimer > 0;
          const desiredHeading = isLockedAction
            ? p.heading
            : p === presser && distToBallSq < 25
              ? Math.atan2(toBallX, toBallZ)
              : speed > 0.45 && !p.actor.isGoalKeeper
                ? Math.atan2(p.vx, p.vz)
                : Math.atan2(toBallX, toBallZ);

          const prevHeading = p.heading;
          p.heading = isLockedAction ? p.heading : lerpAngle(p.heading, desiredHeading, headingAlpha);
          const rawAngVel = shortestAngleDiff(prevHeading, p.heading) / dt;
          p.angularVelocity += (rawAngVel - p.angularVelocity) * (1 - Math.exp(-10 * dt));
          p.actor.root.rotation.y = p.heading;

          if (!isReduced) {
            p.phase += dt * (speed > 0.35 ? 4.8 + Math.min(9.6, speed * 1.18) : 2.2);
          }

          // Advance action timers
          if (p.kickTimer > 0) {
            p.kickTimer = Math.max(0, p.kickTimer - dt);
            needsRender = true;
          }
          if (p.passTimer > 0) {
            p.passTimer = Math.max(0, p.passTimer - dt);
            needsRender = true;
          }
          if (p.headerTimer > 0) {
            p.headerTimer = Math.max(0, p.headerTimer - dt);
            needsRender = true;
          }
          if (p.tackleTimer > 0) {
            p.tackleTimer = Math.max(0, p.tackleTimer - dt);
            needsRender = true;
          }
          if (p.trapTimer > 0) {
            p.trapTimer = Math.max(0, p.trapTimer - dt);
            needsRender = true;
          }
          if (p.gkDiveTimer > 0) {
            p.gkDiveTimer = Math.max(0, p.gkDiveTimer - dt);
            if (p.gkDiveTimer <= 0) {
              p.gkDiveDir = 0;
            }
            needsRender = true;
          }
          if (p.celebrateTimer > 0) {
            p.celebrateTimer = Math.max(0, p.celebrateTimer - dt);
            needsRender = true;
          }

          const kickProgress =
            p.kickTimer > 0 && p.kickDuration > 0 ? 1 - p.kickTimer / p.kickDuration : 0;
          const passProgress =
            p.passTimer > 0 && p.passDuration > 0 ? 1 - p.passTimer / p.passDuration : 0;
          const headerProgress =
            p.headerTimer > 0 && p.headerDuration > 0 ? 1 - p.headerTimer / p.headerDuration : 0;
          const tackleProgress =
            p.tackleTimer > 0 && p.tackleDuration > 0 ? 1 - p.tackleTimer / p.tackleDuration : 0;
          const trapProgress =
            p.trapTimer > 0 && p.trapDuration > 0 ? 1 - p.trapTimer / p.trapDuration : 0;
          const gkDiveProgress =
            p.gkDiveTimer > 0 && p.gkDiveDuration > 0 ? 1 - p.gkDiveTimer / p.gkDiveDuration : 0;

          updateMatchPlayerPose(p.actor, {
            speed,
            phase: p.phase,
            angularVelocity: p.angularVelocity,
            kickProgress,
            passProgress,
            headerProgress,
            tackleProgress,
            trapProgress,
            gkDiveDir: p.gkDiveDir,
            gkDiveProgress,
            celebrateTimer: p.celebrateTimer,
            isGoalKeeper: p.actor.isGoalKeeper,
            dt,
          });
        }
      };

      updateTeam(homePlayersRef.current);
      updateTeam(awayPlayersRef.current);

      // Lightweight O(n^2) anti-clipping separation (< 1.6m), exempting goal celebration hugs & diving GK
      if (!isReduced) {
        const minSep = 1.6;
        const minSepSq = minSep * minSep;
        for (let i = 0; i < allPlayers.length; i += 1) {
          const a = allPlayers[i];
          if (!a.visible || a.gkDiveTimer > 0) continue;
          for (let j = i + 1; j < allPlayers.length; j += 1) {
            const b = allPlayers[j];
            if (!b.visible || b.gkDiveTimer > 0) continue;
            if (a.celebrateTimer > 0 && b.celebrateTimer > 0) continue;
            const sx = b.currentX - a.currentX;
            const sz = b.currentZ - a.currentZ;
            const dSq = sx * sx + sz * sz;
            if (dSq < minSepSq && dSq > 0.00001) {
              const d = Math.sqrt(dSq);
              const push = (minSep - d) * 0.22;
              const nx = sx / d;
              const nz = sz / d;
              a.currentX = Math.max(-halfPitchLen, Math.min(halfPitchLen, a.currentX - nx * push));
              a.currentZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, a.currentZ - nz * push));
              b.currentX = Math.max(-halfPitchLen, Math.min(halfPitchLen, b.currentX + nx * push));
              b.currentZ = Math.max(-halfPitchWid, Math.min(halfPitchWid, b.currentZ + nz * push));
              a.actor.root.position.set(a.currentX, 0, a.currentZ);
              b.actor.root.position.set(b.currentX, 0, b.currentZ);
            }
          }
        }
      }

      // Articulated FIFA Referee moving on the tactical diagonal (9 - 14m from ball, always watching play)
      const ref = refereeRef.current;
      if (ref) {
        let refTargetX = Math.max(-38, Math.min(38, ballX * 0.72));
        let refTargetZ = Math.max(-22, Math.min(22, ballX * 0.42));
        const rdx = refTargetX - ballX;
        const rdz = refTargetZ - ballZ;
        const rDist = Math.hypot(rdx, rdz);
        if (rDist < 9) {
          const dirX = rDist > 0.05 ? rdx / rDist : 0.6;
          const dirZ = rDist > 0.05 ? rdz / rDist : 0.8;
          refTargetX = Math.max(-38, Math.min(38, ballX + dirX * 10.8));
          refTargetZ = Math.max(-22, Math.min(22, ballZ + dirZ * 10.8));
        } else if (rDist > 14) {
          const dirX = rdx / rDist;
          const dirZ = rdz / rDist;
          refTargetX = Math.max(-38, Math.min(38, ballX + dirX * 13.5));
          refTargetZ = Math.max(-22, Math.min(22, ballZ + dirZ * 13.5));
        }

        let refSpeed = 0;
        if (isReduced) {
          ref.currentX = refTargetX;
          ref.currentZ = refTargetZ;
          ref.vx = 0;
          ref.vz = 0;
          ref.actor.root.position.set(ref.currentX, 0, ref.currentZ);
        } else {
          const dx = refTargetX - ref.currentX;
          const dz = refTargetZ - ref.currentZ;
          const dist = Math.hypot(dx, dz);
          const refMaxSpeed = 7.4;
          const desSpeed = dist > 0.12 ? Math.min(refMaxSpeed, dist * 3.0) : 0;
          const desVx = dist > 0.12 ? (dx / dist) * desSpeed : 0;
          const desVz = dist > 0.12 ? (dz / dist) * desSpeed : 0;
          const dvx = desVx - ref.vx;
          const dvz = desVz - ref.vz;
          const dvLen = Math.hypot(dvx, dvz);
          if (dvLen > 0.0001) {
            const rate = dvx * ref.vx + dvz * ref.vz < 0 ? 20.0 : 14.0;
            const maxDv = rate * dt;
            if (dvLen <= maxDv) {
              ref.vx = desVx;
              ref.vz = desVz;
            } else {
              ref.vx += (dvx / dvLen) * maxDv;
              ref.vz += (dvz / dvLen) * maxDv;
            }
          }
          refSpeed = Math.hypot(ref.vx, ref.vz);
          if (refSpeed > 0.01) {
            ref.currentX = Math.max(-38, Math.min(38, ref.currentX + ref.vx * dt));
            ref.currentZ = Math.max(-22, Math.min(22, ref.currentZ + ref.vz * dt));
            ref.actor.root.position.set(ref.currentX, 0, ref.currentZ);
            needsRender = true;
          }
          ref.phase += dt * (refSpeed > 0.35 ? 4.6 + Math.min(8.5, refSpeed * 1.15) : 2.0);
        }

        const prevRefHeading = ref.heading;
        const desiredRefHeading = Math.atan2(ballX - ref.currentX, ballZ - ref.currentZ);
        ref.heading = lerpAngle(ref.heading, desiredRefHeading, headingAlpha);
        const refAngVel = shortestAngleDiff(prevRefHeading, ref.heading) / dt;
        ref.angularVelocity += (refAngVel - ref.angularVelocity) * (1 - Math.exp(-10 * dt));
        ref.actor.root.rotation.y = ref.heading;

        if (ref.cardTimer > 0) {
          ref.cardTimer = Math.max(0, ref.cardTimer - dt);
          if (ref.cardTimer <= 0) {
            ref.cardType = null;
          }
          needsRender = true;
        }

        updateMatchPlayerPose(ref.actor, {
          speed: refSpeed,
          phase: ref.phase,
          angularVelocity: ref.angularVelocity,
          cardType: ref.cardType,
          cardTimer: ref.cardTimer,
          isGoalKeeper: false,
          dt,
        });
      }

      // Highlight only the active ball carrier with the tactical possession ring + TV nameplate
      const ringPulse = isReduced ? 1 : 1 + Math.sin(nowMs * 0.0065) * 0.075;
      const syncRings = (players: PlayerRuntime3D[]) => {
        for (let i = 0; i < players.length; i += 1) {
          const p = players[i];
          const active = p === carrier && carrierDistSq < 18 * 18;
          p.actor.possessionRing.visible = active;
          if (active) {
            p.actor.possessionRing.scale.set(ringPulse, 1, ringPulse);
          }
        }
      };
      syncRings(homePlayersRef.current);
      syncRings(awayPlayersRef.current);

      if (carrier && carrier.visible && carrierDistSq < 18 * 18) {
        nameplate.update(carrier.displayLabel, carrier.clubAccentHex);
        nameplate.setPosition(carrier.currentX, 4.85, carrier.currentZ);
        nameplate.setVisible(true);
      } else {
        nameplate.setVisible(false);
      }

      // Gentle TV-broadcast camera pan following the ball when enabled
      if (
        followBallRef.current &&
        !isReduced &&
        (cameraModeRef.current === 'broadcast' || cameraModeRef.current === 'interior')
      ) {
        instance.panMatchCamera(ballX, ballZ, dt);
      }

      if (needsRender) {
        instance.requestRender();
      }
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      overlay.remove(athleteFillLight);
      athleteFillLight.dispose();
      nameplate.dispose();
      playerPool.dispose();
      ballTexture.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      ballShadowGeo.dispose();
      ballShadowMat.dispose();
      trailGeo.dispose();
      for (const tMat of trailMats) tMat.dispose();
      homePlayersRef.current = [];
      awayPlayersRef.current = [];
      refereeRef.current = null;
      celebrationRef.current = { scorer: null, spotX: 0, spotZ: 0, mates: [] };
      ballActorRef.current = null;
      instance.dispose();
      if (sceneRef.current === instance) {
        sceneRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [economyMode, homeClub.id, kitPalette]);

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
    const homePlayers = homePlayersRef.current;
    const awayPlayers = awayPlayersRef.current;
    for (let i = 0; i < homePlayers.length; i += 1) {
      const next = motionTargets.homeTargets[i];
      if (next) {
        homePlayers[i].baseTargetX = next.x;
        homePlayers[i].baseTargetZ = next.z;
        homePlayers[i].visible = next.visible;
      }
      if (motionTargets.homeLabels[i]) {
        homePlayers[i].displayLabel = motionTargets.homeLabels[i];
      }
    }
    for (let i = 0; i < awayPlayers.length; i += 1) {
      const next = motionTargets.awayTargets[i];
      if (next) {
        awayPlayers[i].baseTargetX = next.x;
        awayPlayers[i].baseTargetZ = next.z;
        awayPlayers[i].visible = next.visible;
      }
      if (motionTargets.awayLabels[i]) {
        awayPlayers[i].displayLabel = motionTargets.awayLabels[i];
      }
    }

    const ball = ballActorRef.current;
    if (ball && lastEventNonceRef.current !== motionTargets.eventNonce) {
      const dist = Math.hypot(
        motionTargets.ballX - ball.currentX,
        motionTargets.ballZ - ball.currentZ,
      );

      const findNearest = (list: PlayerRuntime3D[], refX: number, refZ: number, skipGk: boolean) => {
        let best: PlayerRuntime3D | null = null;
        let bestDistSq = Infinity;
        for (let i = skipGk ? 1 : 0; i < list.length; i += 1) {
          const p = list[i];
          if (!p.visible) continue;
          const dSq = (p.currentX - refX) ** 2 + (p.currentZ - refZ) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = p;
          }
        }
        return best;
      };

      const attackingTeam = motionTargets.attackingSide === 'home' ? homePlayers : awayPlayers;
      const defendingTeam = motionTargets.attackingSide === 'home' ? awayPlayers : homePlayers;
      const possessionTeam = motionTargets.homeHasBall ? homePlayers : awayPlayers;
      const turnoverOccurred = ball.prevHomeHasBall !== motionTargets.homeHasBall;
      ball.prevHomeHasBall = motionTargets.homeHasBall;

      // Trigger referee yellow/red card raise for 2.2s on card events
      if (motionTargets.isCardEvent && motionTargets.cardType && refereeRef.current) {
        refereeRef.current.cardType = motionTargets.cardType;
        refereeRef.current.cardTimer = 2.2;
      }

      // Trigger defensive slide tackle on possession turnover or yellow/red card fouls
      if (!reduceMotionRef.current && (turnoverOccurred || motionTargets.isCardEvent)) {
        const tacklerTeam = motionTargets.isCardEvent ? defendingTeam : possessionTeam;
        const tackler = findNearest(tacklerTeam, ball.currentX, ball.currentZ, true);
        if (tackler && tackler.kickTimer <= 0) {
          tackler.heading = Math.atan2(
            ball.currentX - tackler.currentX,
            ball.currentZ - tackler.currentZ,
          );
          tackler.tackleDuration = 0.78;
          tackler.tackleTimer = 0.78;
        }
      }

      if (motionTargets.isShotEvent) {
        // Full 3-phase cinematic shot + goalkeeper lateral dive + collective goal celebration
        const shooter = motionTargets.isPenaltyEvent
          ? findNearest(
              attackingTeam,
              (motionTargets.attackingSide === 'home' ? 1 : -1) *
                (PITCH.halfLength - PITCH.penaltySpotDistance),
              0,
              true,
            )
          : findNearest(attackingTeam, ball.currentX, ball.currentZ, true);

        if (motionTargets.isPenaltyEvent && shooter) {
          const dir = motionTargets.attackingSide === 'home' ? 1 : -1;
          const spotX = dir * (PITCH.halfLength - PITCH.penaltySpotDistance);
          ball.currentX = spotX;
          ball.currentZ = 0;
          shooter.currentX = spotX - dir * 1.3;
          shooter.currentZ = 0;
          shooter.actor.root.position.set(shooter.currentX, 0, shooter.currentZ);
        }

        if (shooter) {
          shooter.heading = Math.atan2(
            motionTargets.ballX - shooter.currentX,
            motionTargets.ballZ - shooter.currentZ,
          );
          if (!reduceMotionRef.current) {
            shooter.kickDuration = 0.68;
            shooter.kickTimer = 0.68;
            shooter.passTimer = 0;
          }
          ball.owner = shooter;
        }

        const shotDist = Math.hypot(
          motionTargets.ballX - ball.currentX,
          motionTargets.ballZ - ball.currentZ,
        );
        const shotDuration = Math.max(0.32, Math.min(1.45, shotDist / 32));

        ball.mode = 'shot';
        ball.passReceiver = null;
        ball.launchDelay = reduceMotionRef.current ? 0 : 0.18;
        ball.startX = ball.currentX;
        ball.startZ = ball.currentZ;
        ball.targetX = motionTargets.ballX;
        ball.targetZ = motionTargets.ballZ;
        ball.arcPeak = motionTargets.isAerialCrossEvent
          ? Math.max(3.6, motionTargets.arcPeak)
          : Math.max(2.1, motionTargets.arcPeak);
        ball.arcProgress = 0;
        ball.flightSpeed = 1 / shotDuration;
        ball.curveOffset = motionTargets.isPenaltyEvent
          ? 0.25
          : (motionTargets.ballZ >= 0 ? 1 : -1) * 0.85;
        ball.bounceFactor = 0;
        ball.isGoalShot = motionTargets.isGoalEvent;
        ball.netBounceTimer = 0;
        ball.passCooldown = 1.1;

        for (let i = 0; i < ball.trailHistory.length; i += 1) {
          ball.trailHistory[i].x = ball.currentX;
          ball.trailHistory[i].y = ball.currentY;
          ball.trailHistory[i].z = ball.currentZ;
        }

        // Aerial header duel on high cross chances/goals
        if (motionTargets.isAerialCrossEvent && !reduceMotionRef.current) {
          const atkHeader = findNearest(attackingTeam, motionTargets.ballX, motionTargets.ballZ, true);
          const defHeader = findNearest(defendingTeam, motionTargets.ballX, motionTargets.ballZ, true);
          const duelists: PlayerRuntime3D[] = [];
          if (atkHeader && atkHeader !== shooter) duelists.push(atkHeader);
          if (defHeader) duelists.push(defHeader);
          ball.pendingHeader = duelists.length > 0 ? { players: duelists, delay: 0.42 } : null;
        } else {
          ball.pendingHeader = null;
        }

        // Defending goalkeeper lateral dive toward the shot's local X side
        const defendingGk = defendingTeam[0];
        if (defendingGk && defendingGk.visible && !reduceMotionRef.current) {
          const toShotX = motionTargets.ballX - defendingGk.currentX;
          const toShotZ = motionTargets.ballZ - defendingGk.currentZ;
          const localX =
            toShotX * Math.cos(defendingGk.heading) - toShotZ * Math.sin(defendingGk.heading);
          const diveDir: -1 | 1 = localX >= 0 ? -1 : 1;
          ball.pendingGkDive = { gk: defendingGk, dir: diveDir, delay: 0.24 };
        }

        // Collective goal celebration: scorer sprints to nearest corner/sideline, 3-4 nearest teammates converge!
        if (motionTargets.isGoalEvent && motionTargets.scoringSide && !reduceMotionRef.current) {
          const celebratingTeam = motionTargets.scoringSide === 'home' ? homePlayers : awayPlayers;
          const scorer =
            shooter && celebratingTeam.includes(shooter)
              ? shooter
              : findNearest(celebratingTeam, motionTargets.ballX, motionTargets.ballZ, true);
          const halfLen = PITCH.length * 0.5 - 1.8;
          const halfWid = PITCH.width * 0.5 - 1.8;
          const spotX =
            motionTargets.scoringSide === 'home' ? halfLen - 4.5 : -(halfLen - 4.5);
          const spotZ =
            ((scorer?.currentZ ?? motionTargets.ballZ) >= 0 ? 1 : -1) * (halfWid - 3.2);

          const teammates = celebratingTeam
            .slice(1)
            .filter((m) => m.visible && m !== scorer)
            .sort((a, b) => {
              const da =
                (a.currentX - (scorer?.currentX ?? 0)) ** 2 +
                (a.currentZ - (scorer?.currentZ ?? 0)) ** 2;
              const db =
                (b.currentX - (scorer?.currentX ?? 0)) ** 2 +
                (b.currentZ - (scorer?.currentZ ?? 0)) ** 2;
              return da - db;
            });
          const closestMates = teammates.slice(0, 4);

          celebrationRef.current = {
            scorer,
            spotX,
            spotZ,
            mates: closestMates,
          };

          if (scorer) {
            scorer.celebrateTimer = 3.25;
          }
          for (let i = 0; i < closestMates.length; i += 1) {
            closestMates[i].celebrateTimer = 3.05 + i * 0.08;
          }
          for (let i = 4; i < teammates.length; i += 1) {
            teammates[i].celebrateTimer = 2.45 + (i % 3) * 0.08;
          }
        }
      } else if (motionTargets.isCornerEvent || motionTargets.isKickEvent || dist > 9.5) {
        // Long pass / switch of play / corner cross into the box
        const passer =
          ball.owner && ball.owner.visible
            ? ball.owner
            : findNearest(possessionTeam, ball.currentX, ball.currentZ, true);
        const receiver = findNearest(possessionTeam, motionTargets.ballX, motionTargets.ballZ, true);

        if (passer && !reduceMotionRef.current) {
          passer.heading = Math.atan2(
            motionTargets.ballX - passer.currentX,
            motionTargets.ballZ - passer.currentZ,
          );
          if (motionTargets.isKickEvent || motionTargets.isCornerEvent) {
            passer.kickDuration = 0.64;
            passer.kickTimer = 0.64;
          } else {
            passer.passDuration = 0.38;
            passer.passTimer = 0.38;
          }
        }

        const isAerialLaunch = motionTargets.isCornerEvent || motionTargets.isKickEvent || dist > 16;
        const speedMps = isAerialLaunch ? 17 : 21;
        const passDuration = Math.max(0.28, Math.min(2.2, dist / speedMps));

        ball.mode = 'pass';
        ball.lastPasser = passer;
        ball.passReceiver = receiver;
        ball.launchDelay = reduceMotionRef.current ? 0 : isAerialLaunch ? 0.17 : 0.09;
        ball.startX = ball.currentX;
        ball.startZ = ball.currentZ;
        ball.targetX = motionTargets.ballX;
        ball.targetZ = motionTargets.ballZ;
        ball.arcPeak = motionTargets.isCornerEvent
          ? 4.2
          : dist > 16
            ? Math.max(1.1, motionTargets.arcPeak)
            : Math.min(0.42, motionTargets.arcPeak);
        ball.arcProgress = 0;
        ball.flightSpeed = 1 / passDuration;
        ball.curveOffset =
          (motionTargets.ballZ >= ball.currentZ ? 1 : -1) * Math.min(1.15, dist * 0.032);
        ball.bounceFactor = isAerialLaunch ? 0.26 : 0;
        ball.isGoalShot = false;
        ball.netBounceTimer = 0;
        ball.pendingGkDive = null;

        // Corner kick aerial duel in the penalty area
        if (motionTargets.isCornerEvent && !reduceMotionRef.current) {
          const atkHeader = findNearest(attackingTeam, motionTargets.ballX, motionTargets.ballZ, true);
          const defHeader = findNearest(defendingTeam, motionTargets.ballX, motionTargets.ballZ, true);
          const duelists: PlayerRuntime3D[] = [];
          if (atkHeader) duelists.push(atkHeader);
          if (defHeader) duelists.push(defHeader);
          ball.pendingHeader = duelists.length > 0 ? { players: duelists, delay: 0.45 } : null;
        } else {
          ball.pendingHeader = null;
        }

        for (let i = 0; i < ball.trailHistory.length; i += 1) {
          ball.trailHistory[i].x = ball.currentX;
          ball.trailHistory[i].y = ball.currentY;
          ball.trailHistory[i].z = ball.currentZ;
        }
      } else {
        // Short possession switch (dist <= 9.5): fire a crisp 0.28s short pass instead of teleporting!
        const desiredOwner = findNearest(possessionTeam, motionTargets.ballX, motionTargets.ballZ, true);
        if (desiredOwner && ball.mode === 'dribble') {
          if (
            ball.owner &&
            ball.owner.visible &&
            ball.owner !== desiredOwner &&
            !reduceMotionRef.current
          ) {
            const passer = ball.owner;
            passer.heading = Math.atan2(
              desiredOwner.currentX - passer.currentX,
              desiredOwner.currentZ - passer.currentZ,
            );
            passer.passDuration = 0.34;
            passer.passTimer = 0.34;
            ball.mode = 'pass';
            ball.lastPasser = passer;
            ball.passReceiver = desiredOwner;
            ball.launchDelay = 0.09;
            ball.startX = ball.currentX;
            ball.startZ = ball.currentZ;
            ball.targetX = desiredOwner.currentX;
            ball.targetZ = desiredOwner.currentZ;
            ball.arcPeak = 0.12;
            ball.arcProgress = 0;
            ball.flightSpeed = 1 / 0.28;
            ball.curveOffset = 0;
            ball.bounceFactor = 0;
            ball.isGoalShot = false;
            ball.netBounceTimer = 0;
          } else {
            ball.owner = desiredOwner;
          }
        }
      }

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
      <div className="absolute right-2.5 top-2.5 z-10 flex flex-wrap items-center justify-end gap-1.5">
        <div
          role="group"
          aria-label="Modo de câmera do estádio 3D"
          className="flex overflow-hidden rounded-[4px] border border-white/15 bg-[#0C1116]/85 backdrop-blur-sm"
        >
          <button
            type="button"
            aria-pressed={cameraMode === 'broadcast'}
            onClick={() => setCameraMode('broadcast')}
            title="Câmera de Transmissão TV interna (abaixo da cobertura)"
            className={`focus-ring px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
              cameraMode === 'broadcast'
                ? 'bg-[#222A25] text-white'
                : 'text-[#9EB2C9] hover:text-white'
            }`}
          >
            Transmissão
          </button>
          <button
            type="button"
            aria-pressed={cameraMode === 'interior'}
            onClick={() => setCameraMode('interior')}
            title="Câmera Tática Alta (visão geral do campo)"
            className={`focus-ring border-l border-white/10 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
              cameraMode === 'interior'
                ? 'bg-[#222A25] text-white'
                : 'text-[#9EB2C9] hover:text-white'
            }`}
          >
            Tática Alta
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
        {(cameraMode === 'broadcast' || cameraMode === 'interior') && (
          <button
            type="button"
            aria-pressed={followBall}
            onClick={() => setFollowBall((prev) => !prev)}
            className={`focus-ring rounded-[4px] border px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm transition-colors ${
              followBall
                ? 'border-[#4ADE80]/45 bg-[#12231A]/88 text-[#86EFAC]'
                : 'border-white/15 bg-[#0C1116]/85 text-[#9EB2C9] hover:border-white/30 hover:text-white'
            }`}
          >
            {followBall ? 'Seguir Bola' : 'Câmera Fixa'}
          </button>
        )}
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
