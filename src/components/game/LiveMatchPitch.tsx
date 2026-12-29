import { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Users } from 'lucide-react';
import { FORMATION_PITCH_COORDS } from '../../sim';
import type { LiveHalftimeSnapshot } from '../../game/matchEngine';
import type { GameSettings, MatchEvent } from '../../game/types';
import { getBallMotionDurationMs, getPlayerMotionDurationMs } from '../../game/matchPresentation/motionProfiles';
import { resolveMatchVisualSettings, type MatchVisualProfile } from '../../game/matchPresentation/matchVisualSettings';
import { resolvePitchWeatherVisuals } from '../../game/matchPresentation/pitchWeatherVisuals';
import { resolveMatchEnvironment } from '../../sim/match/environment';
import { resolveMatchPlaybackConfig } from '../../game/deepSystems';
import {
  alinharEventoAoLance,
  atualizarPassoDoCampo,
  resolverAvisoDoPasso,
  type PassoDoCampo,
} from '../../game/matchPresentation/lancesDoCampo';
import { CampoCanvas } from './campoCanvas/CampoCanvas';
import './LiveMatchPitchEffects.css';

function pitchPlayerLabel(shortName: string): string {
  const parts = shortName.trim().split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? shortName;
  return last.length > 11 ? `${last.slice(0, 10)}.` : last;
}

interface LiveMatchPitchProps {
  snapshot: LiveHalftimeSnapshot;
  minute: number;
  latestEvent: MatchEvent | null;
  presentationProfile: MatchVisualProfile;
  matchSpeed: GameSettings['matchSpeed'];
  economyMode?: boolean;
  reduceMotion?: boolean;
  prefersReducedMotion?: boolean;
  activeShoutLabel?: string | null;
  onSelectPlayerToken?: (playerId: string, isUserSide: boolean) => void;
}

/**
 * Championship Manager 16-inspired animated 2D live tactical pitch + Action Zones + minute-by-minute momentum wave.
 * Renders all 22 active players shifting dynamically with possession, mentality, and ball location,
 * live stamina rings, card markers, pro SVG football, floating commentary strip, and Action Zones toggle.
 */
export function LiveMatchPitch({
  snapshot,
  minute,
  latestEvent,
  presentationProfile,
  matchSpeed,
  economyMode = false,
  reduceMotion = false,
  prefersReducedMotion = false,
  activeShoutLabel,
  onSelectPlayerToken,
}: LiveMatchPitchProps) {
  const [pitchMode, setPitchMode] = useState<'pitch' | 'zones'>('pitch');
  const [canvasIndisponivel, setCanvasIndisponivel] = useState(false);
  // O passo fica estável no mesmo minuto; a atualização é idempotente.
  const passoRef = useRef<PassoDoCampo | null>(null);
  const passo = atualizarPassoDoCampo(passoRef.current, snapshot, minute);
  passoRef.current = passo;
  const eventoDoPasso = alinharEventoAoLance(
    passo,
    snapshot.events,
    latestEvent,
    resolveMatchPlaybackConfig(matchSpeed).highlightsOnly
  );

  const homeCoords =
    FORMATION_PITCH_COORDS[snapshot.homeSide.tactics.formation] ?? FORMATION_PITCH_COORDS['4-3-3'];
  const awayCoords =
    FORMATION_PITCH_COORDS[snapshot.awaySide.tactics.formation] ?? FORMATION_PITCH_COORDS['4-3-3'];

  const ballPctX = snapshot.ballX ?? 50;
  const ballPctY = snapshot.ballY ?? 50;
  const ballSvgX = 24 + (ballPctX / 100) * 712;
  const ballSvgY = 24 + (ballPctY / 100) * 392;
  const visualSettings = resolveMatchVisualSettings(presentationProfile, {
    economyMode,
    reduceMotion,
    prefersReducedMotion,
  });
  const matchEnvironment = useMemo(
    () => resolveMatchEnvironment(snapshot.fixture),
    [snapshot.fixture]
  );
  const pitchWeather = useMemo(
    () =>
      resolvePitchWeatherVisuals(matchEnvironment, minute, {
        reducedMotion: visualSettings.reducedMotion,
        economyMode,
      }),
    [matchEnvironment, minute, visualSettings.reducedMotion, economyMode]
  );
  const ballMotionDuration = getBallMotionDurationMs(visualSettings, matchSpeed);
  const previousBallRef = useRef({ x: ballSvgX, y: ballSvgY });
  const hasEngineOrigin =
    typeof snapshot.ballOriginX === 'number' && typeof snapshot.ballOriginY === 'number';
  const trailStart = hasEngineOrigin
    ? {
        x: 24 + ((snapshot.ballOriginX ?? ballPctX) / 100) * 712,
        y: 24 + ((snapshot.ballOriginY ?? ballPctY) / 100) * 392,
      }
    : previousBallRef.current;
  const ballMoved = Math.hypot(ballSvgX - trailStart.x, ballSvgY - trailStart.y) > 5;
  const playType = snapshot.lastPlayType ?? 'pass';
  const isShotOrGoalVector = playType === 'goal' || playType === 'shot' || playType === 'save';
  useEffect(() => {
    previousBallRef.current = { x: ballSvgX, y: ballSvgY };
  }, [ballSvgX, ballSvgY]);
  const homeHasBall = snapshot.ballOwnerClubId === snapshot.homeClub.id;
  const usesCanvas = pitchMode === 'pitch' && !canvasIndisponivel;
  const possessionClub = (usesCanvas && passo.lance ? passo.lance.clubId === snapshot.homeClub.id : homeHasBall)
    ? snapshot.homeClub
    : snapshot.awayClub;
  const visualCue = resolverAvisoDoPasso(eventoDoPasso, passo);
  const isGoalFlash = visualCue?.kind === 'goal';

  const activeZone: 'def' | 'mid' | 'att' =
    ballPctX < 34 ? 'def' : ballPctX > 66 ? 'att' : 'mid';

  const homePMap = useMemo(
    () => new Map(snapshot.homeClub.players.map((p) => [p.id, p])),
    [snapshot.homeClub.players]
  );
  const awayPMap = useMemo(
    () => new Map(snapshot.awayClub.players.map((p) => [p.id, p])),
    [snapshot.awayClub.players]
  );

  // Calcula percentuais das 3 Zonas de Ação (Defesa / Meio / Ataque) a partir do momento + bola
  const actionZones = useMemo(() => {
    const mom = snapshot.momentum ?? [];
    const slice = mom.slice(0, Math.max(1, minute));
    let defScore = 24;
    let midScore = 44;
    let attScore = 24;

    if (slice.length > 0) {
      let defCount = 0;
      let midCount = 0;
      let attCount = 0;
      for (const val of slice) {
        if (val <= -22) defCount += 1;
        else if (val >= 22) attCount += 1;
        else midCount += 1;
      }
      const total = Math.max(1, slice.length);
      defScore = Math.round((defCount / total) * 65 + (ballPctX < 34 ? 14 : 6));
      attScore = Math.round((attCount / total) * 65 + (ballPctX > 66 ? 14 : 6));
      midScore = Math.max(18, 100 - defScore - attScore);
    } else {
      defScore = ballPctX < 34 ? 38 : 26;
      attScore = ballPctX > 66 ? 38 : 26;
      midScore = 100 - defScore - attScore;
    }

    const sum = defScore + midScore + attScore;
    const defPct = Math.max(10, Math.round((defScore / sum) * 100));
    const attPct = Math.max(10, Math.round((attScore / sum) * 100));
    const midPct = Math.max(10, 100 - defPct - attPct);
    return { defPct, midPct, attPct };
  }, [snapshot.momentum, minute, ballPctX]);

  // Público estimado determinístico para o rodapé esportivo
  const estimatedAttendance = useMemo(() => {
    const cap = snapshot.homeClub.stadiumCapacity || 32000;
    const repFactor = (snapshot.homeClub.reputation + snapshot.awayClub.reputation) / 200;
    const fanFactor = (snapshot.homeClub.fanBase ?? 70) / 100;
    const fill = Math.max(0.42, Math.min(0.97, 0.45 + repFactor * 0.32 + fanFactor * 0.22));
    return Math.round((cap * fill) / 50) * 50;
  }, [
    snapshot.homeClub.stadiumCapacity,
    snapshot.homeClub.reputation,
    snapshot.homeClub.fanBase,
    snapshot.awayClub.reputation,
  ]);

  const computeLivePos = (
    base: { x: number; y: number },
    idx: number,
    isHome: boolean,
    mentality: string
  ) => {
    // Map tactical SVG coords (x: 48..712, y: 42..416) into a clean compressed half, then shift dynamically
    const normX = (base.x - 40) / 680; // 0..1 from own goal to opp goal
    const normY = (base.y - 20) / 420; // 0..1 top..bottom
    const mentShift = mentality === 'ofensiva' ? 0.08 : mentality === 'defensiva' ? -0.07 : 0;
    const possShift = (isHome ? homeHasBall : !homeHasBall) ? 0.1 : -0.08;
    const ballPullX = ((isHome ? ballPctX : 100 - ballPctX) - 50) / 280;
    const ballPullY = (ballPctY - 50) / 360;

    let effNormX =
      idx === 0
        ? Math.max(0.03, Math.min(0.11, 0.05 + (possShift > 0 ? 0.025 : 0)))
        : Math.max(0.12, Math.min(0.92, normX * 0.72 + 0.08 + mentShift + possShift + ballPullX));
    const effNormY =
      idx === 0
        ? 0.5 + ballPullY * 0.25
        : Math.max(0.08, Math.min(0.92, normY + ballPullY * 0.35));

    // Tiny deterministic sway per minute so players visibly move on pitch
    const wave = Math.sin(minute * 0.9 + idx * 1.7 + (isHome ? 0 : 2.3)) * 0.018;
    effNormX = Math.max(0.04, Math.min(0.95, effNormX + wave));

    const worldX = isHome ? 28 + effNormX * 704 : 732 - effNormX * 704;
    const worldY = 28 + effNormY * 384;
    return { x: Math.round(worldX), y: Math.round(worldY) };
  };

  const momentum = snapshot.momentum ?? [];
  const currentMomentum = momentum[Math.min(Math.max(0, minute - 1), momentum.length - 1)] ?? 0;
  const pressureClub = currentMomentum === 0
    ? (homeHasBall ? snapshot.homeClub : snapshot.awayClub)
    : currentMomentum > 0 ? snapshot.homeClub : snapshot.awayClub;
  const pressureIntensity = Math.min(1, Math.abs(currentMomentum) / 100);
  const cueToneColor = visualCue?.tone === 'goal' || visualCue?.tone === 'yellow'
    ? '#FFC53D'
    : visualCue?.tone === 'red'
      ? '#F87171'
      : visualCue?.tone === 'medical'
        ? '#6CC4F5'
        : visualCue?.tone === 'substitution'
          ? '#4ADE80'
          : '#FFFFFF';
  const goalMinutesHome = useMemo(
    () =>
      new Set(
        snapshot.events
          .filter(
            (e) =>
              (e.type === 'goal' || e.type === 'penalty') &&
              e.clubId === snapshot.homeClub.id &&
              e.minute <= minute
          )
          .map((e) => e.minute)
      ),
    [snapshot.events, snapshot.homeClub.id, minute]
  );
  const goalMinutesAway = useMemo(
    () =>
      new Set(
        snapshot.events
          .filter(
            (e) =>
              (e.type === 'goal' || e.type === 'penalty') &&
              e.clubId === snapshot.awayClub.id &&
              e.minute <= minute
          )
          .map((e) => e.minute)
      ),
    [snapshot.events, snapshot.awayClub.id, minute]
  );

  const tokenOpacity = pitchMode === 'zones' ? 0.38 : 1;
  const pitchClassName = 'mx-auto block h-auto max-h-[min(46vh,420px)] w-full select-none';
  const pitchLabel = `Campo tático ao vivo: ${snapshot.homeClub.shortName} contra ${snapshot.awayClub.shortName} aos ${minute} minutos`;
  const hasEventBand =
    !visualSettings.reducedMotion &&
    !!visualCue &&
    ['yellow-card', 'red-card', 'injury', 'substitution'].includes(visualCue.kind);

  return (
    <div
      className="match-presentation__root space-y-2"
      data-reduced-motion={visualSettings.reducedMotion ? 'true' : 'false'}
    >
      {/* 2D Animated CM16 Tactical Pitch */}
      <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-white/15 bg-[#0E3422]">
        {usesCanvas ? (
          <CampoCanvas
            snapshot={snapshot}
            passo={passo}
            visual={visualSettings}
            velocidade={matchSpeed}
            ambiente={matchEnvironment}
            clima={pitchWeather}
            corPressao={pressureClub.colors.primary}
            intensidadePressao={pressureIntensity}
            corFaixaEvento={hasEventBand ? cueToneColor : null}
            rotulo={pitchLabel}
            className={pitchClassName}
            onSelectPlayerToken={onSelectPlayerToken}
            onIndisponivel={() => setCanvasIndisponivel(true)}
          />
        ) : (
        <svg
          viewBox="0 0 760 440"
          className={pitchClassName}
          role="img"
          aria-label={pitchLabel}
        >
          <defs>
            {/* Realistic Pro Football Gradients (Preserved) */}
            <radialGradient id="prancheta-ball-sphere" cx="35%" cy="30%" r="70%" fx="30%" fy="25%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="56%" stopColor="#EEF2F6" />
              <stop offset="100%" stopColor="#94A3B8" />
            </radialGradient>
            <clipPath id="prancheta-ball-clip">
              <circle cx="0" cy="0" r="8.5" />
            </clipPath>
            <radialGradient id="prancheta-ball-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#040F0A" stopOpacity="0.58" />
              <stop offset="65%" stopColor="#040F0A" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#040F0A" stopOpacity="0" />
            </radialGradient>

            {/* Polished Player Token Shadow & Gloss */}
            <radialGradient id="prancheta-token-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#020806" stopOpacity="0.62" />
              <stop offset="70%" stopColor="#020806" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#020806" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="prancheta-token-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
            </linearGradient>
            <radialGradient id="prancheta-presentation-focus" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>

            {/* Night Stadium Floodlight Vignette (depth on edges, clear center) */}
            <radialGradient id="prancheta-stadium-vignette" cx="50%" cy="48%" r="64%">
              <stop offset="52%" stopColor="#030A07" stopOpacity="0" />
              <stop offset="82%" stopColor="#030A07" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#020705" stopOpacity="0.48" />
            </radialGradient>
            <radialGradient id="prancheta-floodlight-sheen" cx="50%" cy="12%" r="55%">
              <stop offset="0%" stopColor="#DCFCE7" stopOpacity="0.07" />
              <stop offset="100%" stopColor="#DCFCE7" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="prancheta-wet-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.65" />
              <stop offset="48%" stopColor="#E0F2FE" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.45" />
            </linearGradient>
            <radialGradient id="prancheta-heat-glow" cx="76%" cy="16%" r="64%">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="prancheta-pitch-wear" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#4E3B22" stopOpacity="0.9" />
              <stop offset="70%" stopColor="#3F321D" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#3F321D" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Mowed Turf Stripes (adapted to simulated weather) */}
          <rect x="0" y="0" width="760" height="440" fill={pitchWeather.turfBase} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect
              key={i}
              x={i * 95}
              y="0"
              width="48"
              height="440"
              fill={pitchWeather.turfStripe}
            />
          ))}
          {/* Progressive midfield & goalmouth wear patina across 90' */}
          {pitchWeather.wearOpacity > 0.01 && (
            <g opacity={pitchWeather.wearOpacity} pointerEvents="none" aria-hidden="true">
              <ellipse cx="380" cy="220" rx="145" ry="72" fill="url(#prancheta-pitch-wear)" />
              <ellipse cx="64" cy="220" rx="34" ry="44" fill="url(#prancheta-pitch-wear)" />
              <ellipse cx="696" cy="220" rx="34" ry="44" fill="url(#prancheta-pitch-wear)" />
            </g>
          )}
          {pitchWeather.wetSheenOpacity > 0 && (
            <rect
              x="0"
              y="0"
              width="760"
              height="440"
              fill="url(#prancheta-wet-sheen)"
              fillOpacity={pitchWeather.wetSheenOpacity}
              pointerEvents="none"
              aria-hidden="true"
            />
          )}
          {pitchWeather.heatGlowOpacity > 0 && (
            <rect
              x="0"
              y="0"
              width="760"
              height="440"
              fill="url(#prancheta-heat-glow)"
              fillOpacity={pitchWeather.heatGlowOpacity}
              pointerEvents="none"
              aria-hidden="true"
            />
          )}
          {pitchWeather.cloudTintOpacity > 0 && (
            <rect
              x="0"
              y="0"
              width="760"
              height="440"
              fill="#0B192C"
              fillOpacity={pitchWeather.cloudTintOpacity}
              pointerEvents="none"
              aria-hidden="true"
            />
          )}
          {visualSettings.atmosphere && (
            <rect
              x="0"
              y="0"
              width="760"
              height="8"
              fill={snapshot.homeClub.colors.primary}
              fillOpacity="0.38"
              className="match-presentation__crowd-band"
              aria-hidden="true"
            />
          )}

          {/* Attacking zone subtle tint (Pitch mode) OR 3 CM16 Action Zones Overlay */}
          {pitchMode === 'pitch' ? (
            <rect
              x={homeHasBall ? 380 : 24}
              y="24"
              width="356"
              height="392"
              fill={homeHasBall ? snapshot.homeClub.colors.primary : snapshot.awayClub.colors.primary}
              fillOpacity="0.06"
            />
          ) : (
            <g>
              {/* Terço Defesa */}
              <rect
                x="24"
                y="24"
                width="237.3"
                height="392"
                fill="#1D4ED8"
                fillOpacity={activeZone === 'def' ? 0.34 : 0.12}
                stroke={activeZone === 'def' ? '#60A5FA' : 'rgba(255,255,255,0.18)'}
                strokeWidth={activeZone === 'def' ? 2.5 : 1}
              />
              {/* Terço Meio */}
              <rect
                x="261.3"
                y="24"
                width="237.3"
                height="392"
                fill="#157A3A"
                fillOpacity={activeZone === 'mid' ? 0.36 : 0.12}
                stroke={activeZone === 'mid' ? '#4ADE80' : 'rgba(255,255,255,0.18)'}
                strokeWidth={activeZone === 'mid' ? 2.5 : 1}
              />
              {/* Terço Ataque */}
              <rect
                x="498.6"
                y="24"
                width="237.4"
                height="392"
                fill="#B45309"
                fillOpacity={activeZone === 'att' ? 0.36 : 0.12}
                stroke={activeZone === 'att' ? '#FFC53D' : 'rgba(255,255,255,0.18)'}
                strokeWidth={activeZone === 'att' ? 2.5 : 1}
              />

              {/* Zone Labels & Percentages */}
              <g fontFamily="Plus Jakarta Sans, sans-serif" textAnchor="middle">
                <text x="142" y="196" fill="#FFFFFF" fillOpacity={activeZone === 'def' ? 1 : 0.72} fontSize="13" fontWeight="800">
                  DEFESA ({snapshot.homeClub.shortName})
                </text>
                <text x="142" y="232" fill="#93C5FD" fontSize="34" fontWeight="900">
                  {actionZones.defPct}%
                </text>

                <text x="380" y="196" fill="#FFFFFF" fillOpacity={activeZone === 'mid' ? 1 : 0.72} fontSize="13" fontWeight="800">
                  MEIO-CAMPO
                </text>
                <text x="380" y="232" fill="#4ADE80" fontSize="34" fontWeight="900">
                  {actionZones.midPct}%
                </text>

                <text x="617" y="196" fill="#FFFFFF" fillOpacity={activeZone === 'att' ? 1 : 0.72} fontSize="13" fontWeight="800">
                  ATAQUE ({snapshot.homeClub.shortName})
                </text>
                <text x="617" y="232" fill="#FFC53D" fontSize="34" fontWeight="900">
                  {actionZones.attPct}%
                </text>
              </g>
            </g>
          )}

          {/* Chalk Pitch Markings */}
          <g stroke="rgba(237,243,238,0.46)" strokeWidth="2" fill="none">
            <rect x="24" y="24" width="712" height="392" rx="3" />
            <line x1="380" y1="24" x2="380" y2="416" />
            <circle cx="380" cy="220" r="56" />
            <circle cx="380" cy="220" r="3" fill="rgba(237,243,238,0.7)" />
            {/* Left penalty area & goal */}
            <rect x="24" y="116" width="104" height="208" />
            <rect x="24" y="168" width="40" height="104" />
            <rect x="12" y="186" width="12" height="68" strokeOpacity="0.7" />
            {/* Right penalty area & goal */}
            <rect x="632" y="116" width="104" height="208" />
            <rect x="696" y="168" width="40" height="104" />
            <rect x="736" y="186" width="12" height="68" strokeOpacity="0.7" />
          </g>

          {/* Subtle Night-Stadium Floodlight Vignette (placed behind tokens for crisp players) */}
          <rect x="0" y="0" width="760" height="440" fill="url(#prancheta-floodlight-sheen)" pointerEvents="none" aria-hidden="true" />
          <rect x="0" y="0" width="760" height="440" fill="url(#prancheta-stadium-vignette)" pointerEvents="none" aria-hidden="true" />
          {visualSettings.pressureField && (
            <ellipse
              cx={ballSvgX}
              cy={ballSvgY}
              rx={38 + pressureIntensity * 24}
              ry={24 + pressureIntensity * 16}
              fill={pressureClub.colors.primary}
              fillOpacity={0.045 + pressureIntensity * 0.08}
              aria-hidden="true"
            />
          )}
          {visualSettings.cameraEmphasis && (
            <ellipse
              cx={ballSvgX}
              cy={ballSvgY}
              rx="82"
              ry="48"
              fill="url(#prancheta-presentation-focus)"
              aria-hidden="true"
            />
          )}
          {!visualSettings.reducedMotion && visualCue && ['yellow-card', 'red-card', 'injury', 'substitution'].includes(visualCue.kind) && (
            <rect
              key={`${latestEvent?.minute}-${latestEvent?.type}-${latestEvent?.playerName}`}
              x="24"
              y="24"
              width="712"
              height="5"
              fill={cueToneColor}
              className="match-presentation__event-band"
              aria-hidden="true"
            />
          )}
          {visualCue?.kind === 'goal' && visualSettings.goalImpact && (
            <rect
              key={`flash-${latestEvent?.minute}-${latestEvent?.type}-${latestEvent?.playerName}`}
              x="24"
              y="24"
              width="712"
              height="392"
              fill="#FFC53D"
              className="match-presentation__goal-flash"
              aria-hidden="true"
            />
          )}

          {/* Home Club 11 Tokens */}
          <g style={{ opacity: tokenOpacity, transition: 'opacity 220ms ease' }}>
            {snapshot.homeSide.onPitchIds.map((id, idx) => {
              if (snapshot.homeSide.redCardedIds.has(id)) return null;
              const p = homePMap.get(id);
              if (!p) return null;
              const coord = homeCoords[idx] ?? { x: 250, y: 220 };
              const pos = computeLivePos(coord, idx, true, snapshot.homeSide.tactics.mentality);
              const stam = Math.round(snapshot.homeSide.staminaById[id] ?? 80);
              const booked = snapshot.homeSide.yellowCardedIds.has(id);
              const isUser = snapshot.homeClub.id === snapshot.userClubId;
              const shortLabel = pitchPlayerLabel(p.shortName);
              const labelW = Math.max(36, shortLabel.length * 5.2 + 10);
              const labelY = idx % 2 === 0 ? 20.5 : 31;
              return (
                <g
                  key={`h-${id}`}
                  style={{
                    transform: `translate(${pos.x}px, ${pos.y}px)`,
                    transition: `transform ${getPlayerMotionDurationMs(visualSettings, stam, matchSpeed)}ms cubic-bezier(0.16, 1, 0.3, 1)`,
                  }}
                  onClick={() => onSelectPlayerToken?.(id, isUser)}
                  className={isUser ? 'cursor-pointer' : undefined}
                >
                  {/* Soft Ground Shadow */}
                  <ellipse cx={1.5} cy={12.5} rx={12.5} ry={4.2} fill="url(#prancheta-token-shadow)" />
                  {/* Shirt Disc Base */}
                  <circle
                    r={14}
                    fill={snapshot.homeClub.colors.primary}
                    stroke={idx === 0 ? '#FFC53D' : '#FFFFFF'}
                    strokeWidth={isUser ? 2.2 : 1.7}
                  />
                  {/* Subtle Top Specular Gloss */}
                  <circle r={12.8} fill="url(#prancheta-token-gloss)" />
                  {/* Crisp Inner Rim */}
                  <circle r={11.5} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.7" />
                  <text
                    y={4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}
                  >
                    {p.shirtNumber ?? idx + 1}
                  </text>
                  {/* Live Stamina Bar */}
                  <rect x={-14} y={16} width={28} height={3} rx={1.5} fill="rgba(0,0,0,0.75)" />
                  <rect
                    x={-14}
                    y={16}
                    width={Math.max(3, Math.round((stam / 100) * 28))}
                    height={3}
                    rx={1.5}
                    fill={stam >= 70 ? '#4ADE80' : stam >= 52 ? '#FFC53D' : '#EF4444'}
                  />
                  {/* Yellow Card Badge */}
                  {booked && (
                    <rect x={9} y={-15} width={6} height={8} rx={1} fill="#FFC53D" stroke="#0B1220" strokeWidth="1" />
                  )}
                  {/* Translucent Dark Label Pill behind Short Name */}
                  <rect
                    x={-labelW / 2}
                    y={labelY}
                    width={labelW}
                    height={11}
                    rx={3}
                    fill="rgba(7, 13, 24, 0.8)"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="0.6"
                  />
                  <text
                    y={labelY + 8}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="8.3"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}

            {/* Away Club 11 Tokens */}
            {snapshot.awaySide.onPitchIds.map((id, idx) => {
              if (snapshot.awaySide.redCardedIds.has(id)) return null;
              const p = awayPMap.get(id);
              if (!p) return null;
              const coord = awayCoords[idx] ?? { x: 250, y: 220 };
              const pos = computeLivePos(coord, idx, false, snapshot.awaySide.tactics.mentality);
              const stam = Math.round(snapshot.awaySide.staminaById[id] ?? 80);
              const booked = snapshot.awaySide.yellowCardedIds.has(id);
              const isUser = snapshot.awayClub.id === snapshot.userClubId;
              const shortLabel = pitchPlayerLabel(p.shortName);
              const labelW = Math.max(36, shortLabel.length * 5.2 + 10);
              const labelY = idx % 2 === 0 ? 20.5 : 31;
              return (
                <g
                  key={`a-${id}`}
                  style={{
                    transform: `translate(${pos.x}px, ${pos.y}px)`,
                    transition: `transform ${getPlayerMotionDurationMs(visualSettings, stam, matchSpeed)}ms cubic-bezier(0.16, 1, 0.3, 1)`,
                  }}
                  onClick={() => onSelectPlayerToken?.(id, isUser)}
                  className={isUser ? 'cursor-pointer' : undefined}
                >
                  {/* Soft Ground Shadow */}
                  <ellipse cx={1.5} cy={12.5} rx={12.5} ry={4.2} fill="url(#prancheta-token-shadow)" />
                  {/* Shirt Disc Base */}
                  <circle
                    r={14}
                    fill={snapshot.awayClub.colors.primary}
                    stroke={idx === 0 ? '#6CC4F5' : '#E2E8F0'}
                    strokeWidth={isUser ? 2.2 : 1.7}
                  />
                  {/* Subtle Top Specular Gloss */}
                  <circle r={12.8} fill="url(#prancheta-token-gloss)" />
                  {/* Crisp Inner Rim */}
                  <circle r={11.5} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.7" />
                  <text
                    y={4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}
                  >
                    {p.shirtNumber ?? idx + 1}
                  </text>
                  <rect x={-14} y={16} width={28} height={3} rx={1.5} fill="rgba(0,0,0,0.75)" />
                  <rect
                    x={-14}
                    y={16}
                    width={Math.max(3, Math.round((stam / 100) * 28))}
                    height={3}
                    rx={1.5}
                    fill={stam >= 70 ? '#4ADE80' : stam >= 52 ? '#FFC53D' : '#EF4444'}
                  />
                  {booked && (
                    <rect x={9} y={-15} width={6} height={8} rx={1} fill="#FFC53D" stroke="#0B1220" strokeWidth="1" />
                  )}
                  {/* Translucent Dark Label Pill behind Short Name */}
                  <rect
                    x={-labelW / 2}
                    y={labelY}
                    width={labelW}
                    height={11}
                    rx={3}
                    fill="rgba(7, 13, 24, 0.78)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="0.6"
                  />
                  <text
                    y={labelY + 8}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="8.3"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}
          </g>

          {visualSettings.ballTrail && ballMoved && (
            <g aria-hidden="true">
              <circle
                cx={trailStart.x}
                cy={trailStart.y}
                r={isShotOrGoalVector ? 4.5 : 3}
                fill={
                  playType === 'goal'
                    ? '#FFC53D'
                    : isShotOrGoalVector
                      ? '#F59E0B'
                      : homeHasBall
                        ? snapshot.homeClub.colors.primary
                        : snapshot.awayClub.colors.primary
                }
                fillOpacity={0.75}
              />
              <line
                key={`${minute}-${trailStart.x}-${trailStart.y}-${ballSvgX}-${ballSvgY}`}
                x1={trailStart.x}
                y1={trailStart.y}
                x2={ballSvgX}
                y2={ballSvgY}
                stroke={
                  playType === 'goal'
                    ? '#FFC53D'
                    : isShotOrGoalVector
                      ? '#F59E0B'
                      : homeHasBall
                        ? snapshot.homeClub.colors.primary
                        : snapshot.awayClub.colors.primary
                }
                strokeWidth={isShotOrGoalVector ? '4.5' : '6'}
                strokeDasharray={playType === 'corner' || isShotOrGoalVector ? '8 5' : undefined}
                strokeLinecap="round"
                className="match-presentation__ball-trail"
              />
            </g>
          )}
          {/* Animated Pro Football (Preserved) */}
          <g
            style={{
              transform: `translate(${Math.round(ballSvgX)}px, ${Math.round(ballSvgY)}px)`,
              transition: `transform ${ballMotionDuration}ms cubic-bezier(0.16, 1, 0.3, 1)`,
            }}
          >
            {/* Ground Contact Shadow */}
            <ellipse cx={2.5} cy={5.5} rx={8} ry={4.2} fill="url(#prancheta-ball-shadow)" />
            {/* 3D Lit Sphere Base */}
            <circle r={8.5} fill="url(#prancheta-ball-sphere)" />
            {/* Rotating Classic Panel Geometry Clipped to Sphere */}
            <g clipPath="url(#prancheta-ball-clip)">
              <g
                style={{
                  transform: `rotate(${visualSettings.reducedMotion ? 0 : (minute * 53 + Math.round(ballSvgX + ballSvgY)) % 360}deg)`,
                  transformOrigin: '0px 0px',
                  transition: `transform ${ballMotionDuration}ms cubic-bezier(0.16, 1, 0.3, 1)`,
                }}
              >
                {/* 5 Seam Lines + 5 Edge Pentagonal Panels */}
                {[0, 72, 144, 216, 288].map((angle) => (
                  <g key={angle} transform={`rotate(${angle})`}>
                    <line
                      x1="0"
                      y1="-3.25"
                      x2="0"
                      y2="-6.1"
                      stroke="#334155"
                      strokeWidth="0.65"
                      strokeLinecap="round"
                    />
                    <polygon
                      points="0,-6.05 -2.85,-7.75 -2.1,-9.6 2.1,-9.6 2.85,-7.75"
                      fill="#111827"
                    />
                  </g>
                ))}
                {/* Classic Center Pentagon */}
                <polygon
                  points="0,-3.25 3.09,-1 1.91,2.63 -1.91,2.63 -3.09,-1"
                  fill="#111827"
                />
              </g>
            </g>
            {/* Top-Left Specular Highlight */}
            <circle cx={-2.8} cy={-2.8} r={2.2} fill="#FFFFFF" fillOpacity="0.65" />
            {/* Crisp Outer Rim */}
            <circle r={8.5} fill="none" stroke="#0F172A" strokeWidth="0.9" />
          </g>

          {/* Deterministic rain overlay (disabled automatically on reducedMotion or economyMode) */}
          {pitchWeather.showRain && pitchWeather.rainStreaks.length > 0 && (
            <g pointerEvents="none" aria-hidden="true">
              {pitchWeather.rainStreaks.map((drop, idx) => (
                <line
                  key={idx}
                  x1={drop.x1}
                  y1={drop.y1}
                  x2={drop.x2}
                  y2={drop.y2}
                  stroke="#CFE9FF"
                  strokeWidth="1.15"
                  strokeOpacity={drop.opacity}
                  strokeLinecap="round"
                />
              ))}
            </g>
          )}
        </svg>
        )}

        {/* Compact TV Broadcast Scorebug — Top Left */}
        <div
          aria-label={`Placar ao vivo: ${minute} minutos, ${snapshot.homeClub.shortName} ${snapshot.homeGoals} a ${snapshot.awayGoals} ${snapshot.awayClub.shortName}`}
          className="pointer-events-none absolute left-2 top-1.5 z-10 flex items-center overflow-hidden rounded-[var(--radius-control)] border border-white/15 tabular-nums text-[10px] font-bold text-white shadow-lg sm:left-2.5 sm:top-2 sm:text-[11px]"
          style={{ backgroundColor: 'rgba(6, 13, 26, 0.94)' }}
        >
          <span
            className="px-1.5 py-0.5 tabular-nums sm:px-2 sm:py-1"
            style={{
              backgroundColor: isGoalFlash ? '#157A3A' : 'rgba(255, 255, 255, 0.08)',
              color: isGoalFlash ? '#FFFFFF' : '#FFC53D',
            }}
          >
            {minute}&apos;
          </span>
          <span className="h-4 w-px bg-white/15" aria-hidden="true" />
          <span className="flex items-center gap-1 px-1.5 py-0.5 sm:gap-1.5 sm:px-2 sm:py-1">
            <span
              className="inline-block h-3 w-[3px] shrink-0 rounded-[1px] sm:h-3.5"
              style={{ backgroundColor: snapshot.homeClub.colors.primary }}
              aria-hidden="true"
            />
            <span className="tracking-wide text-[#F8FAFC]">{snapshot.homeClub.shortName}</span>
            <span className="rounded-[3px] bg-black/55 px-1 py-0.5 text-[10px] font-extrabold tabular-nums text-white sm:px-1.5 sm:text-[11px]">
              {snapshot.homeGoals} - {snapshot.awayGoals}
            </span>
            <span className="tracking-wide text-[#F8FAFC]">{snapshot.awayClub.shortName}</span>
            <span
              className="inline-block h-3 w-[3px] shrink-0 rounded-[1px] sm:h-3.5"
              style={{ backgroundColor: snapshot.awayClub.colors.primary }}
              aria-hidden="true"
            />
          </span>
        </div>

        {/* Compact Formations Tag — Top Right (desktop/tablet so 390px phone keeps pitch clean) */}
        <div
          className="pointer-events-none absolute right-2.5 top-2 z-10 hidden items-center gap-2 rounded-[var(--radius-control)] border border-white/12 px-2 py-1 tabular-nums text-[10px] font-bold text-[#CBD5E1] sm:flex"
          style={{ backgroundColor: 'rgba(6, 13, 26, 0.88)' }}
        >
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: snapshot.homeClub.colors.primary }}
            />
            <span>{snapshot.homeSide.tactics.formation}</span>
          </span>
          <span className="text-white/30">·</span>
          <span className="inline-flex items-center gap-1">
            <span>{snapshot.awaySide.tactics.formation}</span>
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: snapshot.awayClub.colors.primary }}
            />
          </span>
        </div>

        {(visualSettings.pressureField || (visualSettings.eventLabels && visualCue) || activeShoutLabel) && (
          <div className="pointer-events-none absolute bottom-11 left-2.5 z-10 hidden max-w-[72%] flex-col items-start gap-1 sm:flex">
            {visualSettings.pressureField && (
              <span className="match-presentation__readout">
                ÍMPETO · {pressureClub.shortName} {currentMomentum > 0 ? '+' : ''}{currentMomentum} · POSSE {possessionClub.shortName}
              </span>
            )}
            {visualSettings.eventLabels && visualCue && (
              <span className="match-presentation__readout" style={{ borderColor: cueToneColor, color: cueToneColor }}>
                {eventoDoPasso?.minute}&apos; · {visualCue.label}
              </span>
            )}
            {activeShoutLabel && (
              <span className="match-presentation__readout match-presentation__readout--shout">
                BEIRA DE CAMPO · {activeShoutLabel}
              </span>
            )}
          </div>
        )}

        {/* Broadcast Clean Narration Strip — Bottom of Pitch */}
        <div className="pointer-events-none absolute bottom-1.5 left-2 right-[92px] z-10 sm:bottom-2 sm:left-2.5 sm:right-[132px]">
          <div
            className="flex items-center gap-2 truncate rounded-[var(--radius-control)] border px-2 py-1 font-sans text-[10px] font-semibold shadow-md sm:px-2.5 sm:text-[11px]"
            style={
              isGoalFlash
                ? {
                    backgroundColor: 'rgba(21, 122, 58, 0.94)',
                    borderColor: '#FFC53D',
                    color: '#FFFFFF',
                  }
                : {
                    backgroundColor: 'rgba(6, 13, 26, 0.88)',
                    borderColor: 'rgba(255, 255, 255, 0.14)',
                    color: '#F1F5F9',
                  }
            }
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: isGoalFlash ? '#FFC53D' : '#4ADE80' }}
              aria-hidden="true"
            />
            <span className="truncate">
              {eventoDoPasso
                ? `${eventoDoPasso.minute}' — ${eventoDoPasso.text}`
                : 'Bola rolando · Equipes se estudam no gramado'}
            </span>
          </div>
        </div>

        {/* Discreet Toggle Button: Campo 2D vs Zonas de Ação (CM16) */}
        <button
          type="button"
          onClick={() => setPitchMode((prev) => (prev === 'pitch' ? 'zones' : 'pitch'))}
          className="focus-ring absolute bottom-1.5 right-2 z-20 inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-control)] border border-white/20 bg-[#060D1A]/90 px-2 py-1 tabular-nums text-[10px] font-bold uppercase text-[#E2E8F0] shadow hover:border-[#6CC4F5] hover:text-white sm:bottom-2 sm:right-2.5 sm:min-h-0 sm:gap-1.5 sm:px-2.5"
          title="Alternar entre Campo 2D (22 jogadores) e Zonas de Ação (CM16)"
        >
          {pitchMode === 'pitch' ? (
            <>
              <Layers className="h-3 w-3 text-[#FFC53D]" aria-hidden="true" />
              <span>Zonas</span>
            </>
          ) : (
            <>
              <Users className="h-3 w-3 text-[#4ADE80]" aria-hidden="true" />
              <span>Campo 2D</span>
            </>
          )}
        </button>

        {/* Goal Flash Banner */}
        {isGoalFlash && eventoDoPasso && (
          <div className="pointer-events-none absolute inset-x-4 bottom-11 z-10 rounded-[var(--radius-control)] border border-[#FFC53D] bg-[#157A3A]/95 px-4 py-2 text-center shadow-lg">
            <div className="font-display text-lg font-bold uppercase tracking-wider text-white">
              {eventoDoPasso.minute}&apos; {eventoDoPasso.text}
            </div>
          </div>
        )}
      </div>

      {/* CM16 3-Zone Action Bar + Stadium & Attendance Sports Footer */}
      <div className="stadium-panel-alt space-y-2 px-3 py-2">
        {(visualSettings.pressureField || (visualSettings.eventLabels && visualCue) || activeShoutLabel) && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 pb-1.5 sm:hidden">
            {visualSettings.pressureField && (
              <span className="match-presentation__readout">
                ÍMPETO · {pressureClub.shortName} {currentMomentum > 0 ? '+' : ''}{currentMomentum} · POSSE {possessionClub.shortName}
              </span>
            )}
            {visualSettings.eventLabels && visualCue && (
              <span className="match-presentation__readout" style={{ borderColor: cueToneColor, color: cueToneColor }}>
                {eventoDoPasso?.minute}&apos; · {visualCue.label}
              </span>
            )}
            {activeShoutLabel && (
              <span className="match-presentation__readout match-presentation__readout--shout">
                BEIRA DE CAMPO · {activeShoutLabel}
              </span>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums text-[10px] font-bold uppercase tracking-wider">
          <span className="text-[#93C5FD]">Defesa {actionZones.defPct}%</span>
          <span className="text-[#4ADE80]">Meio {actionZones.midPct}%</span>
          <span className="text-[#FFC53D]">Ataque {actionZones.attPct}%</span>
        </div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-black/50">
          <div
            style={{ width: `${actionZones.defPct}%`, backgroundColor: '#1D4ED8' }}
            className="transition-all duration-300"
          />
          <div
            style={{ width: `${actionZones.midPct}%`, backgroundColor: '#157A3A' }}
            className="transition-all duration-300"
          />
          <div
            style={{ width: `${actionZones.attPct}%`, backgroundColor: '#B45309' }}
            className="transition-all duration-300"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 pt-1.5 tabular-nums text-[10px] text-[#9EB2C9]">
          <span className="truncate">
            Estádio: <strong className="text-white">{snapshot.homeClub.stadium}</strong>
          </span>
          <span className="truncate text-[#CBD5E1]" title={matchEnvironment.pitchLabel}>
            {pitchWeather.footerWeatherLabel} · {pitchWeather.footerPitchShort}
          </span>
          <span className="shrink-0 tabular-nums">
            Público:{' '}
            <strong className="text-[#E2E8F0]">
              {estimatedAttendance.toLocaleString('pt-BR')}
            </strong>
          </span>
        </div>
      </div>

      {/* CM16 Minute-by-Minute Momentum Chart */}
      <div className="stadium-panel-alt px-3 py-2">
        <div className="mb-1 flex items-center justify-between tabular-nums text-[10px] uppercase tracking-wider text-[#9EB2C9]">
          <span>
            Ímpeto · {snapshot.homeClub.shortName} (Cima) vs {snapshot.awayClub.shortName} (Baixo)
          </span>
          <span className="tabular-nums">0&apos; — 45&apos; — 90&apos;</span>
        </div>
        <svg viewBox="0 0 360 44" className="h-10 w-full" role="img" aria-label="Gráfico de ímpeto minuto a minuto">
          <line x1="0" y1="22" x2="360" y2="22" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          <line x1="180" y1="2" x2="180" y2="42" stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" strokeWidth="1" />
          {momentum.slice(0, 90).map((val, idx) => {
            const x = idx * 4;
            const h = Math.max(2, Math.round((Math.abs(val) / 100) * 19));
            const isHome = val >= 0;
            const isGoal = isHome ? goalMinutesHome.has(idx + 1) : goalMinutesAway.has(idx + 1);
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={isHome ? 22 - h : 22}
                  width={3}
                  height={h}
                  fill={isGoal ? '#FFC53D' : isHome ? '#157A3A' : '#6CC4F5'}
                  fillOpacity={isGoal ? 1 : 0.85}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
