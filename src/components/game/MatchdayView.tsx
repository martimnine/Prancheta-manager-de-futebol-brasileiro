import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancePlayIcon,
  AwardsLaurelIcon,
  CalendarMatchIcon,
  CheckMarkIcon,
  MedalRibbonIcon,
  PauseBarsIcon,
  PlayArrowIcon,
  RefreshCycleIcon,
  SkipForwardIcon,
  VolumeMuteIcon,
  VolumeOnIcon,
} from './PranchetaIcons';
import {
  buildClubNarrativeSnapshot,
  buildPostMatchStory,
} from '../../game/careerNarrativeEngine';
import {
  advanceLiveMatchMinutes,
  applyHalftimeLockerRoomChoices,
  applyLiveRedCardReorg,
  applyLiveSubstitution,
  applyLiveTacticalChange,
  applyLiveTouchlineShout,
  computeLiveStandingsSnapshot,
  computeStandings,
  createLiveMatchState,
  finalizeLiveMatch,
  validateLiveSubstitution,
  type HalftimeTalkTone,
  type LiveHalftimeSnapshot,
} from '../../game/matchEngine';
import { deriveFixtureMatchSeed } from '../../sim';
import {
  computeLiveOtherFixtureDetail,
  LIVE_FORMATION_OPTIONS,
  summarizeUserLiveTablePosition,
  type RedCardReorgPosture,
} from '../../game/liveFormationEngine';
import {
  buildOppositionScoutReport,
  TOUCHLINE_SHOUTS,
} from '../../game/cm16Systems';
import {
  advanceDay,
  commitLiveUserMatchResult,
  getNextUserFixture,
  getUserClub,
  isMatchDay,
  scheduleFriendlyMatch,
  simulateCurrentRoundAsync,
} from '../../game/simulationLoop';
import { soundEngine } from '../../audio/soundEngine';
import {
  clearBroadcastDisplay,
  mapPranchetaEventToAddonType,
  pranchetaBroadcastAddon,
  resolveVoiceRoleBadge,
  subscribeBroadcastCrowd,
  subscribeBroadcastSubtitle,
  type BroadcastSubtitleState,
} from '../../audio/pranchetaBroadcastAddon';
import type { CrowdStateSnapshot } from '../../prancheta-audio-addon/runtime/PranchetaCrowdEngine';
import {
  computePreMatchBriefing,
  filterMatchEventsByPresentation,
  resolveMatchPlaybackConfig,
  type MatchPlaybackSpeed,
} from '../../game/deepSystems';
import {
  buildCausalPostMatchReport,
  type ScreenNavigationIntent,
} from '../../game/careerGuidance';
import { resolveLiveMatchAudioCue } from '../../game/matchAudioEvents';
import { buildAssistantLiveTip, pickSmartLiveSubPair } from '../../game/liveTacticalInsights';
import { getDisplayStadiumName } from '../../game/clubEconomyDepth';
import type {
  DefensiveLine,
  FieldWidth,
  FormationId,
  GameSettings,
  GameState,
  MatchEvent,
  MatchFixture,
  MatchTempo,
  Mentality,
  OnboardingProgressState,
  OpponentMatchInstruction,
  Pressing,
  ScreenId,
  TacticalStyle,
  TouchlineShoutId,
  TrainingFocus,
} from '../../game/types';
import type { MatchVisualProfile } from '../../game/matchPresentation/matchVisualSettings';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import { LiveMatchPitch } from './LiveMatchPitch';
import type { MatchHighlight3DData } from './MatchHighlight3DStage';
import type { MatchEntrance3DData } from './MatchEntrance3DStage';
import { PostMatchXRayPanel, PreMatchDossierCard } from './MatchPrepAndXRayPanels';
import { DeepAnalysisSection, StateButton, StatusPill } from '../ui/PranchetaUI';

const LazyMatchHighlight3DStage = React.lazy(() =>
  import('./MatchHighlight3DStage').then((m) => ({ default: m.MatchHighlight3DStage }))
);

const LazyMatchEntrance3DStage = React.lazy(() =>
  import('./MatchEntrance3DStage').then((m) => ({ default: m.MatchEntrance3DStage }))
);

const LazyLiveMatchStadium3D = React.lazy(() =>
  import('./LiveMatchStadium3D').then((m) => ({ default: m.LiveMatchStadium3D }))
);

interface MatchdayViewProps {
  state: GameState;
  settings: GameSettings;
  onCommitSimulatedState: (next: GameState) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onAdvanceToNextEvent?: () => void;
  onOnboardingEvent?: (patch: Partial<OnboardingProgressState>) => void;
  onNavigate: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onUpdateOpponentInstruction?: (next: OpponentMatchInstruction | null) => void;
  onApplyCounterTactic?: (patch: {
    tacticalStyle?: TacticalStyle;
    mentality?: Mentality;
    pressing?: Pressing;
    defensiveLine?: DefensiveLine;
    tempo?: MatchTempo;
    width?: FieldWidth;
  }) => void;
  onApplyTrainingAdjustment?: (patch: {
    focus?: TrainingFocus;
    intensity?: 'leve' | 'media' | 'alta';
  }) => void;
  onToggleSound?: () => void;
  onUpdateSettings?: (next: GameSettings) => void;
  onLiveMatchActiveChange?: (active: boolean) => void;
}

type BroadcastTab = 'geral' | 'numeros' | 'notas' | 'subs' | 'tabela';

function getAiDifficultyMult(diff?: GameSettings['aiDifficulty']): number {
  if (diff === 'desafiadora') return 1.05;
  if (diff === 'lendaria') return 1.1;
  return 1.0;
}

type CrowdTensionAudioEngine = {
  setCrowdTension?: (level: number) => void;
};

function triggerCrowdTensionSafe(level: number): void {
  const engine = soundEngine as unknown as CrowdTensionAudioEngine;
  if (typeof engine.setCrowdTension === 'function') {
    engine.setCrowdTension(Math.max(0, Math.min(1, level)));
  }
}

function BroadcastStatRing({
  label,
  homeValue,
  awayValue,
  homeColor,
  awayColor,
}: {
  label: string;
  homeValue: number;
  awayValue: number;
  homeColor: string;
  awayColor: string;
}) {
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const total = homeValue + awayValue;
  const gap = total > 0 && homeValue > 0 && awayValue > 0 ? 3 : 0;
  const homeLen = total > 0 ? Math.max(0, (homeValue / total) * circumference - gap / 2) : 0;
  const awayLen = total > 0 ? Math.max(0, (awayValue / total) * circumference - gap / 2) : 0;
  const awayOffset = -(homeLen + gap);

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-14 w-14">
        <svg viewBox="0 0 56 56" className="h-14 w-14" aria-hidden="true">
          <circle
            cx="28"
            cy="28"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="4.5"
          />
          {total > 0 && (
            <g transform="rotate(-90 28 28)">
              {homeValue > 0 && (
                <circle
                  cx="28"
                  cy="28"
                  r={radius}
                  fill="none"
                  stroke={homeColor}
                  strokeWidth="4.5"
                  strokeLinecap="butt"
                  strokeDasharray={`${homeLen} ${circumference}`}
                  strokeDashoffset={0}
                  style={{ transition: 'stroke-dasharray 260ms ease' }}
                />
              )}
              {awayValue > 0 && (
                <circle
                  cx="28"
                  cy="28"
                  r={radius}
                  fill="none"
                  stroke={awayColor}
                  strokeWidth="4.5"
                  strokeLinecap="butt"
                  strokeDasharray={`${awayLen} ${circumference}`}
                  strokeDashoffset={awayOffset}
                  style={{ transition: 'stroke-dasharray 260ms ease, stroke-dashoffset 260ms ease' }}
                />
              )}
            </g>
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-extrabold tabular-nums text-white">
          <span>{homeValue}</span>
          <span className="mx-0.5 text-[9px] text-white/35">-</span>
          <span className="text-[#CBD5E1]">{awayValue}</span>
        </div>
      </div>
      <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#9EB2C9]">
        {label}
      </span>
    </div>
  );
}

export function MatchdayView({
  state,
  settings,
  onCommitSimulatedState,
  onAdvanceDay,
  onAdvanceToMatchday,
  onAdvanceToNextEvent,
  onOnboardingEvent,
  onNavigate,
  onUpdateOpponentInstruction,
  onApplyCounterTactic,
  onApplyTrainingAdjustment,
  onToggleSound,
  onUpdateSettings,
  onLiveMatchActiveChange,
}: MatchdayViewProps) {
  const userClub = getUserClub(state);
  const nextFix = getNextUserFixture(state);
  const matchToday = isMatchDay(state);
  const aiDifficultyMult = getAiDifficultyMult(settings.aiDifficulty);

  const [liveSim, setLiveSim] = useState<{
    phase: 'first_half' | 'halftime' | 'second_half';
    fixture: MatchFixture;
    snapshot: LiveHalftimeSnapshot;
    minute: number;
    speed: Exclude<MatchPlaybackSpeed, 'instant'>;
    paused: boolean;
    pendingAlert: string | null;
    seed: number;
  } | null>(null);
  const [matchVisualProfile, setMatchVisualProfile] = useState<MatchVisualProfile>('broadcast');
  const [pitchViewMode, setPitchViewMode] = useState<'2d' | '3d'>(() =>
    !settings.economyMode ? '3d' : '2d'
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [show3DHighlights, setShow3DHighlights] = useState<boolean>(
    () => !settings.economyMode && settings.match3DEnabled !== false
  );
  const [active3DHighlight, setActive3DHighlight] = useState<MatchHighlight3DData | null>(null);
  const [activeEntrance3D, setActiveEntrance3D] = useState<MatchEntrance3DData | null>(null);
  const [broadcastEnabled, setBroadcastEnabled] = useState<boolean>(
    () => settings.narrationEnabled !== false
  );
  const [broadcastVolume, setBroadcastVolume] = useState<number>(
    () => settings.narrationVolume ?? 85
  );
  const [broadcastSubtitle, setBroadcastSubtitle] = useState<BroadcastSubtitleState | null>(null);
  const [broadcastCrowd, setBroadcastCrowd] = useState<CrowdStateSnapshot | null>(null);
  const lastShownHighlightKeyRef = useRef<string>('');
  const lastChance3DMinuteRef = useRef<number>(-99);
  const hadFirstAttackRef = useRef<boolean>(false);

  useEffect(() => {
    const unsubSub = subscribeBroadcastSubtitle(setBroadcastSubtitle);
    const unsubCrowd = subscribeBroadcastCrowd(setBroadcastCrowd);
    return () => {
      unsubSub();
      unsubCrowd();
    };
  }, []);

  const livePitchRef = useRef<HTMLDivElement>(null);
  const isLiveMatchOnPitch = liveSim !== null && liveSim.phase !== 'halftime';
  // Each half opens with pause and pitch on screen. A landscape phone has no room for the scoreboard too.
  useEffect(() => {
    if (!isLiveMatchOnPitch || document.documentElement.dataset.ui !== 'mobile') return;
    const pitch = livePitchRef.current;
    if (window.matchMedia('(orientation: landscape) and (max-height: 540px)').matches) {
      pitch?.scrollIntoView({ block: 'start' });
    } else {
      pitch?.closest('main')?.scrollTo({ top: 0 });
    }
  }, [isLiveMatchOnPitch]);

  useEffect(() => {
    const next3D = !settings.economyMode && settings.match3DEnabled !== false;
    setShow3DHighlights(next3D);
    if (!next3D) {
      setActive3DHighlight(null);
      setActiveEntrance3D(null);
    }
  }, [settings.economyMode, settings.match3DEnabled]);

  useEffect(() => {
    const nextEnabled = settings.narrationEnabled !== false;
    const nextVol = settings.narrationVolume ?? 85;
    setBroadcastEnabled(nextEnabled);
    setBroadcastVolume(nextVol);
    pranchetaBroadcastAddon.setMuted(!nextEnabled || !settings.soundEnabled);
    pranchetaBroadcastAddon.setBusVolume(
      'vozes',
      (nextVol / 100) * ((settings.masterVolume ?? 75) / 100)
    );
  }, [settings.narrationEnabled, settings.narrationVolume, settings.soundEnabled, settings.masterVolume]);

  useEffect(() => {
    if (settings.economyMode) {
      setShow3DHighlights(false);
      setPitchViewMode('2d');
      setActive3DHighlight(null);
      setActiveEntrance3D(null);
      return;
    }
    void import('./MatchHighlight3DStage')
      .then((m) => m.preloadMatchHighlightPlayerModel())
      .catch(() => undefined);
  }, [settings.economyMode]);

  const canShow3DHighlights =
    show3DHighlights && !settings.economyMode && !settings.reduceMotion && !prefersReducedMotion;

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotionPreference = () => setPrefersReducedMotion(motionPreference.matches);
    updateMotionPreference();
    motionPreference.addEventListener('change', updateMotionPreference);
    return () => motionPreference.removeEventListener('change', updateMotionPreference);
  }, []);

  useEffect(() => {
    if (!liveSim || liveSim.phase === 'halftime') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON' || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      setLiveSim((prev) => (prev ? { ...prev, paused: !prev.paused, pendingAlert: null } : null));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [liveSim]);

  const [pauseOnDecisiveMoments, setPauseOnDecisiveMoments] = useState<boolean>(false);
  const fatigueAlertedIdsRef = useRef<Set<string>>(new Set());
  const lastTensionPeakMinRef = useRef<number>(-99);

  const [halftimeTalk, setHalftimeTalk] = useState<HalftimeTalkTone>('manter');
  const [halftimeFormation, setHalftimeFormation] = useState<FormationId>(userClub.formation);
  const [halftimeMentality, setHalftimeMentality] = useState<Mentality>(userClub.mentality);
  const [halftimePressing, setHalftimePressing] = useState<Pressing>(userClub.pressing);
  const [halftimeSubOut, setHalftimeSubOut] = useState<string>('');
  const [halftimeSubIn, setHalftimeSubIn] = useState<string>('');
  const [halftimeSubs, setHalftimeSubs] = useState<Array<{ outPlayerId: string; inPlayerId: string }>>([]);

  // Live in-play substitution state (CM16 style: sub at ANY minute!)
  const [liveSubOutId, setLiveSubOutId] = useState<string>('');
  const [liveSubInId, setLiveSubInId] = useState<string>('');
  const [liveSubFeedback, setLiveSubFeedback] = useState<string | null>(null);

  const [broadcastTab, setBroadcastTab] = useState<BroadcastTab>('geral');
  const [preMatchPace, setPreMatchPace] = useState<'1x' | 'highlights' | 'summary' | 'instant'>(
    () =>
      settings.matchSpeed === 'highlights' ||
      settings.matchSpeed === 'summary' ||
      settings.matchSpeed === 'instant'
        ? settings.matchSpeed
        : '1x'
  );

  useEffect(() => {
    onLiveMatchActiveChange?.(Boolean(liveSim));
    return () => {
      onLiveMatchActiveChange?.(false);
    };
  }, [liveSim, onLiveMatchActiveChange]);

  // Preload player_3d.glb in RAM as soon as the user enters Matchday so 3D goal/penalty replays open with zero pop-in delay
  useEffect(() => {
    if (settings.economyMode || settings.reduceMotion || settings.videosEnabled === false) return;
    void import('./MatchHighlight3DStage')
      .then((m) => m.preloadMatchHighlightPlayerModel())
      .catch(() => {
        // Fallback will handle gracefully if WebGL/GLB is unavailable
      });
  }, [settings.economyMode, settings.reduceMotion, settings.videosEnabled]);
  const [isStartingSim, setIsStartingSim] = useState(false);
  const [calendarFilter, setCalendarFilter] = useState<string>('all');
  const [friendlyOppId, setFriendlyOppId] = useState<string>(
    () => state.clubs.find((c) => c.id !== userClub.id)?.id ?? ''
  );
  const [friendlyFeedback, setFriendlyFeedback] = useState<string | null>(null);
  const [counterAppliedMsg, setCounterAppliedMsg] = useState<string | null>(null);
  const [appliedCausalFixtureId, setAppliedCausalFixtureId] = useState<string | null>(null);

  const narrative = useMemo(() => buildClubNarrativeSnapshot(state), [state]);

  const compNameMap = useMemo(
    () =>
      new Map(
        (state.competitions ?? []).map((c) => [c.id, c.shortName ?? c.name])
      ),
    [state.competitions]
  );

  const fullCompNameMap = useMemo(
    () => new Map((state.competitions ?? []).map((c) => [c.id, c.name])),
    [state.competitions]
  );

  const clubById = useMemo(
    () => new Map(state.clubs.map((c) => [c.id, c])),
    [state.clubs]
  );

  const userPMap = useMemo(
    () => new Map(userClub.players.map((p) => [p.id, p])),
    [userClub.players]
  );

  const getCompLabel = (compId?: string) =>
    (compId ? compNameMap.get(compId) : undefined) ?? state.leagueName;

  const getFullCompLabel = (compId?: string) =>
    (compId ? fullCompNameMap.get(compId) : undefined) ?? state.leagueName;

  const lastUserFix = state.lastMatchId
    ? state.fixtures.find((f) => f.id === state.lastMatchId) ?? null
    : null;

  useEffect(() => {
    return () => {
      soundEngine.stopAmbience();
      pranchetaBroadcastAddon.pauseAmbience();
      pranchetaBroadcastAddon.stopSpeech();
    };
  }, []);

  useEffect(() => {
    const presentationAudioScale = settings.economyMode || settings.reduceMotion ? 0.55 : 1;
    const masterScale = (settings.masterVolume ?? 75) / 100;
    const crowdScale = ((settings.crowdVolume ?? 70) / 100) * presentationAudioScale;
    const sfxScale = ((settings.sfxVolume ?? 80) / 100) * presentationAudioScale;
    const voiceScale = Math.max(0, Math.min(1, (broadcastVolume / 100) * masterScale));
    const addonActive = Boolean(
      liveSim && liveSim.phase !== 'halftime' && !liveSim.paused && settings.soundEnabled && broadcastEnabled
    );

    soundEngine.configure({
      enabled: settings.soundEnabled,
      masterVolume: masterScale,
      uiVolume: (settings.uiVolume ?? 65) / 100,
      sfxVolume: sfxScale,
      ambienceVolume: addonActive ? crowdScale * 0.35 : crowdScale,
    });

    pranchetaBroadcastAddon.setBusVolume('vozes', voiceScale);
    pranchetaBroadcastAddon.setBusVolume('torcida', crowdScale * masterScale);
    pranchetaBroadcastAddon.setBusVolume('hinosBateria', crowdScale * masterScale * 0.9);
    pranchetaBroadcastAddon.setBusVolume('arquibancadaVozes', crowdScale * masterScale * 0.72);
    pranchetaBroadcastAddon.setBusVolume('gramado', sfxScale * masterScale);
    pranchetaBroadcastAddon.setBusVolume('clima', crowdScale * masterScale * 0.55);
    pranchetaBroadcastAddon.setMuted(!settings.soundEnabled || !broadcastEnabled);

    if (liveSim && liveSim.phase !== 'halftime' && !liveSim.paused && settings.soundEnabled) {
      soundEngine.startAmbience();
      if (broadcastEnabled) {
        pranchetaBroadcastAddon.resumeAmbience();
      } else {
        pranchetaBroadcastAddon.pauseAmbience();
      }
    } else {
      soundEngine.stopAmbience();
      pranchetaBroadcastAddon.pauseAmbience();
      // Só interrompe a fala se saiu da partida ou mutou; pausar em lance decisivo deixa o narrador concluir a frase
      if (!liveSim || !settings.soundEnabled || !broadcastEnabled) {
        pranchetaBroadcastAddon.stopSpeech();
      }
    }
  }, [
    liveSim?.phase,
    liveSim?.paused,
    settings.soundEnabled,
    settings.masterVolume,
    settings.uiVolume,
    settings.sfxVolume,
    settings.crowdVolume,
    settings.economyMode,
    settings.reduceMotion,
    broadcastEnabled,
    broadcastVolume,
  ]);

  useEffect(() => {
    if (!liveSim) return;
    if (liveSim.phase === 'halftime' || liveSim.paused || active3DHighlight || activeEntrance3D) return;

    if (liveSim.phase === 'first_half' && liveSim.minute >= 45) {
      setActive3DHighlight(null);
      lastTensionPeakMinRef.current = -99;
      pranchetaBroadcastAddon.pauseAmbience();
      if (settings.soundEnabled) {
        triggerCrowdTensionSafe(0.25);
      }
      const halftimeCue = resolveLiveMatchAudioCue([], 'halftime');
      if (settings.soundEnabled && halftimeCue) {
        soundEngine.play(halftimeCue);
      }
      const userSide =
        liveSim.snapshot.homeClub.id === userClub.id
          ? liveSim.snapshot.homeSide
          : liveSim.snapshot.awaySide;
      const smartPair = pickSmartLiveSubPair(userSide, userClub);
      setHalftimeSubOut(smartPair.outPlayerId);
      setHalftimeSubIn(smartPair.inPlayerId);
      setHalftimeSubs([]);
      setHalftimeTalk('manter');
      setHalftimeFormation(userSide.tactics.formation as FormationId);
      setHalftimeMentality(userSide.tactics.mentality);
      setHalftimePressing(userSide.tactics.pressing);
      window.scrollTo({ top: 0, behavior: 'auto' });
      setLiveSim((prev) => (prev ? { ...prev, phase: 'halftime', minute: 45, pendingAlert: null } : null));
      return;
    }

    if (liveSim.phase === 'second_half' && liveSim.minute >= 90) {
      const doneTimer = window.setTimeout(() => {
        if (settings.soundEnabled) {
          triggerCrowdTensionSafe(0.25);
        }
        const fulltimeCue = resolveLiveMatchAudioCue([], 'fulltime');
        if (settings.soundEnabled && fulltimeCue) {
          soundEngine.play(fulltimeCue);
        }
        const stageLow = String(liveSim.fixture.stageLabel ?? '').toLowerCase();
        const isFinalMatch = stageLow.includes('final') && !stageLow.includes('semi') && !stageLow.includes('quart') && !stageLow.includes('oitav');
        const outcomeType =
          liveSim.snapshot.homeGoals === liveSim.snapshot.awayGoals
            ? ('empate' as const)
            : isFinalMatch
              ? ('titulo' as const)
              : stageLow.includes('semi') || stageLow.includes('quart') || stageLow.includes('oitav') || stageLow.includes('mata')
                ? liveSim.snapshot.homeGoals > liveSim.snapshot.awayGoals
                  ? ('classificacao' as const)
                  : ('eliminacao' as const)
                : undefined;
        pranchetaBroadcastAddon.stopSpeech();
        pranchetaBroadcastAddon.endMatch({
          scoreHome: liveSim.snapshot.homeGoals,
          scoreAway: liveSim.snapshot.awayGoals,
          outcomeType,
        });
        pranchetaBroadcastAddon.evaluateSituations({
          matchId: liveSim.fixture.id,
          minute: 90,
          scoreHome: liveSim.snapshot.homeGoals,
          scoreAway: liveSim.snapshot.awayGoals,
          isFullTime: true,
          decidedTitle: isFinalMatch,
          seasonRound: liveSim.fixture.round,
        });
        const finalRes = finalizeLiveMatch(liveSim.snapshot, aiDifficultyMult);
        const nextState = commitLiveUserMatchResult(
          state,
          finalRes,
          liveSim.seed + 99,
          aiDifficultyMult
        );
        onCommitSimulatedState(nextState);
        window.scrollTo({ top: 0, behavior: 'auto' });
        setLiveSim(null);
      }, 450);
      return () => window.clearTimeout(doneTimer);
    }

    const playback = resolveMatchPlaybackConfig(liveSim.speed);
    const paceScale = Math.max(0.25, Math.min(2.0, settings.matchPaceScale ?? 0.75));
    const delay = Math.max(60, Math.round(playback.tickDelayMs / paceScale));
    const step = playback.minutesPerTick;
    const limit = liveSim.phase === 'first_half' ? 45 : 90;

    const timer = window.setTimeout(() => {
      const nextMin = Math.min(limit, liveSim.minute + step);
      const prevEventsLen = liveSim.snapshot.events.length;
      const prevHomeGoals = liveSim.snapshot.homeGoals;
      const prevAwayGoals = liveSim.snapshot.awayGoals;
      const prevShiftMin = liveSim.snapshot.lastOpponentTacticalShift?.minute ?? -1;
      const nextSnap = advanceLiveMatchMinutes(liveSim.snapshot, nextMin, aiDifficultyMult);
      const justOccurred = nextSnap.events.slice(prevEventsLen);

      const totalShots = Math.max(1, nextSnap.homeShots + nextSnap.awayShots);
      const homePerf = Math.round(
        40 + (nextSnap.homeShots / totalShots) * 35 + Math.max(-15, Math.min(20, (nextSnap.homeGoals - nextSnap.awayGoals) * 10))
      );
      const seasonPhase =
        liveSim.fixture.round >= 34
          ? 'decisao'
          : liveSim.fixture.round >= 26
            ? 'reta_final'
            : liveSim.fixture.round <= 8
              ? 'inicio'
              : 'meio';

      pranchetaBroadcastAddon.updateTelemetry({
        minute: nextMin,
        scoreHome: nextSnap.homeGoals,
        scoreAway: nextSnap.awayGoals,
        homePerformance: Math.max(15, Math.min(95, homePerf)),
        seasonPhase,
      });

      const homeStamVals = Object.values(nextSnap.homeSide.staminaById);
      const avgHomeStamina =
        homeStamVals.length > 0
          ? Math.round(homeStamVals.reduce((acc, v) => acc + v, 0) / homeStamVals.length)
          : 85;
      const hadPenaltyThisTick = justOccurred.some((ev) => ev.type === 'penalty');
      const stageLowerTick = String(liveSim.fixture.stageLabel ?? '').toLowerCase();
      pranchetaBroadcastAddon.evaluateSituations({
        matchId: liveSim.fixture.id,
        minute: nextMin,
        scoreHome: nextSnap.homeGoals,
        scoreAway: nextSnap.awayGoals,
        isDerby: nextSnap.homeClub.state === nextSnap.awayClub.state,
        isKnockout:
          stageLowerTick.includes('final') ||
          stageLowerTick.includes('semi') ||
          stageLowerTick.includes('quart') ||
          stageLowerTick.includes('oitav') ||
          stageLowerTick.includes('mata'),
        isContinental: /libertadores|sul-americana|champions|conmebol/i.test(
          getCompLabel(liveSim.fixture.competitionId)
        ),
        homeMentality: nextSnap.homeSide.tactics.mentality,
        homePressing: nextSnap.homeSide.tactics.pressing,
        avgStamina: avgHomeStamina,
        seasonRound: liveSim.fixture.round,
        hadVarOrPenalty: hadPenaltyThisTick,
      });

      if (justOccurred.length > 0 && liveSim.speed !== 'summary') {
        for (const ev of justOccurred) {
          const isHomeSide = ev.clubId === nextSnap.homeClub.id;
          const mappedType = mapPranchetaEventToAddonType(ev, {
            scoreHome: nextSnap.homeGoals,
            scoreAway: nextSnap.awayGoals,
            prevScoreHome: prevHomeGoals,
            prevScoreAway: prevAwayGoals,
            isHomeSide,
            hadFirstAttack: hadFirstAttackRef.current,
          });
          if (mappedType) {
            if (mappedType === 'primeiro_ataque') hadFirstAttackRef.current = true;
            pranchetaBroadcastAddon.emitEvent({
              type: mappedType,
              minute: ev.minute,
              scoreHome: nextSnap.homeGoals,
              scoreAway: nextSnap.awayGoals,
              teamSide: isHomeSide ? 'home' : 'away',
              playerName: ev.playerName,
              ballX: isHomeSide ? 0.55 : -0.55,
            });
          }
        }
      }

      if (settings.soundEnabled) {
        if (justOccurred.length > 0) {
          const cue = resolveLiveMatchAudioCue(justOccurred);
          if (cue) soundEngine.play(cue);

          const hasPenalty = justOccurred.some((ev) => ev.type === 'penalty');
          const hasGoal = justOccurred.some((ev) => ev.type === 'goal');
          const hasRed = justOccurred.some((ev) => ev.type === 'red');
          const hasDangerousChance = justOccurred.some(
            (ev) =>
              ev.type === 'chance' ||
              /pênalti|penalti|trave|defesa|espalma|quase|milagre|cara a cara|perig|bomba|cabeçada/i.test(
                ev.text
              )
          );

          if (hasPenalty) {
            lastTensionPeakMinRef.current = nextMin;
            triggerCrowdTensionSafe(1.0);
          } else if (hasGoal) {
            lastTensionPeakMinRef.current = nextMin;
            triggerCrowdTensionSafe(0.95);
          } else if (hasRed) {
            lastTensionPeakMinRef.current = nextMin;
            triggerCrowdTensionSafe(0.85);
          } else if (hasDangerousChance) {
            lastTensionPeakMinRef.current = nextMin;
            triggerCrowdTensionSafe(0.8);
          }
        } else if (nextMin - lastTensionPeakMinRef.current >= 3) {
          const scoreDiff = Math.abs(nextSnap.homeGoals - nextSnap.awayGoals);
          const baselineTension = nextMin >= 80 && scoreDiff <= 1 ? 0.62 : 0.35;
          triggerCrowdTensionSafe(baselineTension);
        }
      }

      let pauseAlert: string | null = null;
      if (liveSim.speed !== 'summary' && pauseOnDecisiveMoments) {
        const criticalEvent = justOccurred.find(
          (ev) =>
            (ev.clubId === userClub.id && (ev.type === 'red' || ev.type === 'injury')) ||
            ev.type === 'goal' ||
            ev.type === 'penalty' ||
            ev.type === 'red'
        );
        if (criticalEvent) {
          pauseAlert = `${criticalEvent.minute}' — ${criticalEvent.text} (Partida pausada para decisão)`;
        } else if (
          nextSnap.lastOpponentTacticalShift &&
          nextSnap.lastOpponentTacticalShift.minute !== prevShiftMin
        ) {
          pauseAlert = `${nextSnap.lastOpponentTacticalShift.minute}' — Rival ajustou a postura: ${nextSnap.lastOpponentTacticalShift.summary}`;
        } else if (nextMin >= 55) {
          const uSide = nextSnap.homeClub.id === userClub.id ? nextSnap.homeSide : nextSnap.awaySide;
          if (uSide.subsUsed < uSide.maxSubs) {
            const tiredId = uSide.onPitchIds.find(
              (id) =>
                !uSide.redCardedIds.has(id) &&
                !fatigueAlertedIdsRef.current.has(id) &&
                (uSide.staminaById[id] ?? 100) < 55
            );
            if (tiredId) {
              fatigueAlertedIdsRef.current.add(tiredId);
              const tiredPlayer = userPMap.get(tiredId);
              if (tiredPlayer) {
                pauseAlert = `${nextMin}' — Desgaste severo em ${tiredPlayer.shortName} (${Math.round(uSide.staminaById[tiredId] ?? 54)}% fôlego). Considere substituir.`;
              }
            }
          }
        }
      }

      setLiveSim((prev) =>
        prev
          ? {
              ...prev,
              snapshot: nextSnap,
              minute: nextMin,
              paused: pauseAlert ? true : prev.paused,
              pendingAlert: pauseAlert ?? prev.pendingAlert,
            }
          : null
      );
    }, delay);

    return () => window.clearTimeout(timer);
  }, [liveSim, state, userClub.id, aiDifficultyMult, onCommitSimulatedState, settings.soundEnabled, settings.matchPaceScale, active3DHighlight, activeEntrance3D, pauseOnDecisiveMoments, userPMap]);

  // Trigger 3D micro-scenes for key live match events (goal, penalty, highlighted chance)
  useEffect(() => {
    if (!liveSim || liveSim.phase === 'halftime' || !canShow3DHighlights) return;
    if (liveSim.speed === 'summary') return;

    const events = liveSim.snapshot.events;
    if (events.length === 0) return;

    const evIndex = events.length - 1;
    const ev = events[evIndex];
    if (!ev) return;

    const eventKey = `${liveSim.fixture.id}:${evIndex}:${ev.minute}:${ev.type}:${ev.clubId}:${ev.playerName}`;
    if (lastShownHighlightKeyRef.current === eventKey) return;

    const isGoalOrPenalty = ev.type === 'goal' || ev.type === 'penalty';
    const isHighlightedChance =
      ev.type === 'chance' &&
      !active3DHighlight &&
      ev.minute - lastChance3DMinuteRef.current >= 14 &&
      (/trave|defesa|espalma|quase|milagre|cara a cara|perig|bomba|cabeçada/i.test(ev.text) ||
        liveSim.speed === '1x' ||
        liveSim.speed === 'highlights');

    if (!isGoalOrPenalty && !isHighlightedChance) return;

    const evClub =
      ev.clubId === liveSim.snapshot.homeClub.id
        ? liveSim.snapshot.homeClub
        : liveSim.snapshot.awayClub;

    lastShownHighlightKeyRef.current = eventKey;
    if (ev.type === 'chance') {
      lastChance3DMinuteRef.current = ev.minute;
    }

    setActive3DHighlight({
      id: eventKey,
      kind: ev.type as 'goal' | 'penalty' | 'chance',
      minute: ev.minute,
      clubShortName: evClub.shortName,
      clubPrimary: evClub.colors.primary,
      clubSecondary: evClub.colors.secondary,
      primaryPlayerName: ev.playerName || evClub.shortName,
      secondaryPlayerName: ev.assistName,
      subtitle: ev.text,
    });
  }, [liveSim, canShow3DHighlights, active3DHighlight]);

  const startLiveMatch = async (mode: MatchPlaybackSpeed) => {
    if (!nextFix || isStartingSim) return;
    if (mode !== 'instant' && mode !== 'summary') {
      onOnboardingEvent?.({ liveOrHighlightsWatched: true });
    }
    setIsStartingSim(true);
    try {
      const roundSeed = state.currentDay * 1000 + nextFix.round * 17;
      if (mode === 'instant') {
        let simulated: GameState;
        if (aiDifficultyMult !== 1.0) {
          const homeClubInstant = state.clubs.find((c) => c.id === nextFix.homeClubId);
          const awayClubInstant = state.clubs.find((c) => c.id === nextFix.awayClubId);
          if (homeClubInstant && awayClubInstant) {
            const matchSeedInstant = deriveFixtureMatchSeed(roundSeed, nextFix.id);
            const snapInstant = createLiveMatchState(
              nextFix,
              homeClubInstant,
              awayClubInstant,
              state.userClubId,
              matchSeedInstant,
              state.opponentInstruction ?? null
            );
            const finalInstant = finalizeLiveMatch(snapInstant, aiDifficultyMult);
            simulated = commitLiveUserMatchResult(
              state,
              finalInstant,
              matchSeedInstant + 99,
              aiDifficultyMult
            );
          } else {
            simulated = await simulateCurrentRoundAsync(state, roundSeed);
          }
        } else {
          simulated = await simulateCurrentRoundAsync(state, roundSeed);
        }
        const instantCue = resolveLiveMatchAudioCue([], 'fulltime');
        if (settings.soundEnabled && instantCue) {
          soundEngine.play(instantCue);
        }
        onCommitSimulatedState(simulated);
        return;
      }

      const homeClub = state.clubs.find((c) => c.id === nextFix.homeClubId);
      const awayClub = state.clubs.find((c) => c.id === nextFix.awayClubId);
      if (!homeClub || !awayClub) return;

      const matchSeed = deriveFixtureMatchSeed(roundSeed, nextFix.id);
      const snap = createLiveMatchState(
        nextFix,
        homeClub,
        awayClub,
        state.userClubId,
        matchSeed,
        state.opponentInstruction ?? null
      );
      fatigueAlertedIdsRef.current.clear();
      lastTensionPeakMinRef.current = -99;
      if (settings.soundEnabled) {
        triggerCrowdTensionSafe(0.35);
      }
      const uSide = snap.homeClub.id === userClub.id ? snap.homeSide : snap.awaySide;
      const smartLivePair = pickSmartLiveSubPair(uSide, userClub);
      setLiveSubOutId(smartLivePair.outPlayerId);
      setLiveSubInId(smartLivePair.inPlayerId);
      setLiveSubFeedback(null);
      setActive3DHighlight(null);
      lastShownHighlightKeyRef.current = '';
      lastChance3DMinuteRef.current = -99;

      const stageStr = String(nextFix.stageLabel ?? '').toLowerCase();
      const isFinalOrKnockout =
        stageStr.includes('final') ||
        stageStr.includes('semi') ||
        stageStr.includes('quart') ||
        stageStr.includes('oitav') ||
        stageStr.includes('mata');
      const isDerbyMatch =
        homeClub.state === awayClub.state ||
        (homeClub.reputation >= 80 && awayClub.reputation >= 80);

      if (mode !== 'summary' && canShow3DHighlights && (isDerbyMatch || isFinalOrKnockout)) {
        if (settings.soundEnabled) {
          triggerCrowdTensionSafe(0.88);
        }
        setActiveEntrance3D({
          homeName: homeClub.name,
          homeShortName: homeClub.shortName,
          awayName: awayClub.name,
          awayShortName: awayClub.shortName,
          stadiumName: getDisplayStadiumName(homeClub, state.currentDay),
          competitionLabel: getCompLabel(nextFix.competitionId),
          homePrimary: homeClub.colors.primary,
          homeSecondary: homeClub.colors.secondary,
          isDerby: isDerbyMatch,
          isFinalOrKnockout,
        });
      } else {
        setActiveEntrance3D(null);
      }

      window.scrollTo({ top: 0, behavior: 'auto' });

      const kickoffCue = resolveLiveMatchAudioCue([], 'kickoff');
      if (settings.soundEnabled && kickoffCue) {
        soundEngine.play(kickoffCue);
      }

      hadFirstAttackRef.current = false;
      clearBroadcastDisplay();
      pranchetaBroadcastAddon.resetSituations(nextFix.id);
      pranchetaBroadcastAddon.unlockAudio();
      const importance: 'normal' | 'classico' | 'final' | 'rebaixamento' =
        stageStr.includes('final') && !stageStr.includes('semi') && !stageStr.includes('quart') && !stageStr.includes('oitav')
          ? 'final'
          : isDerbyMatch
            ? 'classico'
            : 'normal';
      const weatherChoice: 'clear' | 'rain' | 'wind' =
        matchSeed % 9 === 0 ? 'rain' : matchSeed % 7 === 0 ? 'wind' : 'clear';
      pranchetaBroadcastAddon.startMatch({
        homeClubName: homeClub.name,
        awayClubName: awayClub.name,
        stadium: getDisplayStadiumName(homeClub, state.currentDay),
        capacity: homeClub.stadiumCapacity,
        isRival: isDerbyMatch,
        competition: getCompLabel(nextFix.competitionId),
        importance,
        weather: weatherChoice,
        attendancePct: isDerbyMatch || isFinalOrKnockout ? 94 : 78,
      });
      pranchetaBroadcastAddon.emitEvent({
        type: 'saida_de_bola',
        minute: 1,
        scoreHome: 0,
        scoreAway: 0,
        teamSide: 'home',
      });
      setLiveSim({
        phase: 'first_half',
        fixture: nextFix,
        snapshot: snap,
        minute: 0,
        speed: mode,
        paused: false,
        pendingAlert: null,
        seed: matchSeed,
      });
    } finally {
      setIsStartingSim(false);
    }
  };

  const handleStartSecondHalf = () => {
    if (!liveSim || liveSim.phase !== 'halftime') return;
    const updatedSnap = applyHalftimeLockerRoomChoices(liveSim.snapshot, {
      talkTone: halftimeTalk,
      substitutions: halftimeSubs,
      tacticsPatch: {
        formation: halftimeFormation,
        mentality: halftimeMentality,
        pressing: halftimePressing,
      },
    });
    const kickoffCue = resolveLiveMatchAudioCue([], 'kickoff');
    if (settings.soundEnabled && kickoffCue) soundEngine.play(kickoffCue);
    pranchetaBroadcastAddon.stopSpeech();
    pranchetaBroadcastAddon.unlockAudio();
    pranchetaBroadcastAddon.resumeAmbience();
    const uSidePrev = liveSim.snapshot.homeClub.id === userClub.id ? liveSim.snapshot.homeSide : liveSim.snapshot.awaySide;
    const madeHalftimeChanges =
      halftimeSubs.length > 0 ||
      halftimeFormation !== uSidePrev.tactics.formation ||
      halftimeMentality !== uSidePrev.tactics.mentality ||
      halftimePressing !== uSidePrev.tactics.pressing;
    if (madeHalftimeChanges) {
      pranchetaBroadcastAddon.evaluateSituations({
        matchId: liveSim.fixture.id,
        minute: 46,
        scoreHome: updatedSnap.homeGoals,
        scoreAway: updatedSnap.awayGoals,
        changedFormationAtHalftime: true,
        seasonRound: liveSim.fixture.round,
      });
    }
    const uSide = updatedSnap.homeClub.id === userClub.id ? updatedSnap.homeSide : updatedSnap.awaySide;
    const smartPair = pickSmartLiveSubPair(uSide, userClub);
    setLiveSubOutId(smartPair.outPlayerId);
    setLiveSubInId(smartPair.inPlayerId);
    window.scrollTo({ top: 0, behavior: 'auto' });
    setLiveSim({
      ...liveSim,
      phase: 'second_half',
      snapshot: updatedSnap,
      minute: 45,
      paused: false,
    });
  };

  const renderSpeedButton = (sp: Exclude<MatchPlaybackSpeed, 'instant'>) => (
    <button
      key={sp}
      type="button"
      aria-pressed={liveSim?.speed === sp}
      onClick={() => setLiveSim((prev) => (prev ? { ...prev, speed: sp } : null))}
      className="focus-ring min-h-[40px] rounded-[var(--radius-control)] px-2.5 py-1.5 font-bold tabular-nums sm:min-h-0 [@media(max-height:540px)]:min-h-[36px] [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-1"
      style={
        liveSim?.speed === sp
          ? { backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }
          : { backgroundColor: 'var(--color-panel-alt)' }
      }
    >
      {sp === 'summary' ? 'Resumo' : sp === 'highlights' ? 'Lances' : sp}
    </button>
  );

  const handleSkipLive = () => {
    if (!liveSim) return;
    setActive3DHighlight(null);
    setActiveEntrance3D(null);
    const endCue = resolveLiveMatchAudioCue([], 'fulltime');
    if (settings.soundEnabled && endCue) soundEngine.play(endCue);
    let baseSnap = liveSim.snapshot;
    if (liveSim.phase === 'halftime') {
      baseSnap = applyHalftimeLockerRoomChoices(baseSnap, {
        talkTone: halftimeTalk,
        substitutions: halftimeSubs,
        tacticsPatch: {
          formation: halftimeFormation,
          mentality: halftimeMentality,
          pressing: halftimePressing,
        },
      });
    }
    const finalResult = finalizeLiveMatch(baseSnap, aiDifficultyMult);
    pranchetaBroadcastAddon.stopSpeech();
    pranchetaBroadcastAddon.endMatch({
      scoreHome: finalResult.fixture.homeGoals ?? baseSnap.homeGoals,
      scoreAway: finalResult.fixture.awayGoals ?? baseSnap.awayGoals,
    });
    const committed = commitLiveUserMatchResult(state, finalResult, liveSim.seed + 99, aiDifficultyMult);
    onCommitSimulatedState(committed);
    window.scrollTo({ top: 0, behavior: 'auto' });
    setLiveSim(null);
  };

  const handleLiveShout = (shoutId: TouchlineShoutId) => {
    if (!liveSim || liveSim.phase === 'halftime') return;
    setLiveSim((prev) =>
      prev ? { ...prev, snapshot: applyLiveTouchlineShout(prev.snapshot, shoutId) } : null
    );
  };

  const handleLiveTacticPatch = (patch: {
    formation?: FormationId;
    mentality?: Mentality;
    pressing?: Pressing;
    defensiveLine?: DefensiveLine;
    tempo?: MatchTempo;
    width?: FieldWidth;
  }) => {
    if (!liveSim || liveSim.phase === 'halftime') return;
    setLiveSim((prev) =>
      prev ? { ...prev, snapshot: applyLiveTacticalChange(prev.snapshot, patch) } : null
    );
  };

  const handleLiveOpponentInstructionPatch = (nextInst: OpponentMatchInstruction | null) => {
    onUpdateOpponentInstruction?.(nextInst);
    if (!liveSim) return;
    setLiveSim((prev) =>
      prev ? { ...prev, snapshot: { ...prev.snapshot, opponentInstruction: nextInst } } : null
    );
  };

  const handleRedCardReorg = (posture: RedCardReorgPosture) => {
    if (!liveSim || liveSim.phase === 'halftime') return;
    setLiveSim((prev) =>
      prev ? { ...prev, snapshot: applyLiveRedCardReorg(prev.snapshot, posture) } : null
    );
  };

  const handleExecuteLiveSub = () => {
    if (!liveSim || !liveSubOutId || !liveSubInId) return;
    const outPlayer = userPMap.get(liveSubOutId);
    const inPlayer = userPMap.get(liveSubInId);
    const res = applyLiveSubstitution(liveSim.snapshot, liveSubOutId, liveSubInId, false);
    if (res.error) {
      setLiveSubFeedback(res.error);
      return;
    }
    const uSide =
      res.snapshot.homeClub.id === userClub.id ? res.snapshot.homeSide : res.snapshot.awaySide;
    const nextPair = pickSmartLiveSubPair(uSide, userClub);
    setLiveSubOutId(nextPair.outPlayerId);
    setLiveSubInId(nextPair.inPlayerId);
    const warnNote = res.warnings && res.warnings.length > 0 ? ` · ${res.warnings[0]}` : '';
    setLiveSubFeedback(
      `Substituição realizada aos ${liveSim.minute}' (${uSide.subsUsed}/${uSide.maxSubs})${warnNote}`
    );
    setLiveSim((prev) => (prev ? { ...prev, snapshot: res.snapshot } : null));

    if (canShow3DHighlights && liveSim.speed !== 'summary') {
      const subKey = `${liveSim.fixture.id}:sub:${liveSim.minute}:${liveSubOutId}:${liveSubInId}`;
      if (lastShownHighlightKeyRef.current !== subKey) {
        lastShownHighlightKeyRef.current = subKey;
        setActive3DHighlight({
          id: subKey,
          kind: 'sub',
          minute: liveSim.minute,
          clubShortName: userClub.shortName,
          clubPrimary: userClub.colors.primary,
          clubSecondary: userClub.colors.secondary,
          primaryPlayerName: inPlayer?.shortName ?? 'Reserva',
          secondaryPlayerName: outPlayer?.shortName ?? 'Titular',
          subtitle: `Substituição · ${userClub.name}`,
        });
      }
    }
  };

  const userCalendar = useMemo(
    () =>
      state.fixtures.filter(
        (f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id
      ),
    [state.fixtures, userClub.id]
  );

  const allLiveEvents: MatchEvent[] = liveSim ? liveSim.snapshot.events : [];

  const visibleEvents: MatchEvent[] = liveSim
    ? filterMatchEventsByPresentation(
        allLiveEvents,
        liveSim.minute,
        resolveMatchPlaybackConfig(liveSim.speed).highlightsOnly
      )
    : [];

  const liveHomeGoals = liveSim ? liveSim.snapshot.homeGoals : 0;
  const liveAwayGoals = liveSim ? liveSim.snapshot.awayGoals : 0;

  const liveHomePossPct = useMemo(() => {
    if (!liveSim) return 50;
    const total = Math.max(
      1,
      liveSim.snapshot.homePossMinutes + liveSim.snapshot.awayPossMinutes
    );
    return Math.max(30, Math.min(70, Math.round((liveSim.snapshot.homePossMinutes / total) * 100)));
  }, [liveSim]);

  const liveRoundOtherFixtures = useMemo(() => {
    if (!liveSim) return [];
    const targetComp = liveSim.fixture.competitionId ?? state.leagueId;
    return state.fixtures
      .filter(
        (f) =>
          f.id !== liveSim.fixture.id &&
          f.round === liveSim.fixture.round &&
          (f.competitionId ?? state.leagueId) === targetComp
      )
      .slice(0, 9);
  }, [liveSim, state.fixtures, state.leagueId]);

  const liveOtherScoresDetails = useMemo(() => {
    if (!liveSim) return [];
    return liveRoundOtherFixtures.map((fix) => {
      const h = clubById.get(fix.homeClubId);
      const a = clubById.get(fix.awayClubId);
      return computeLiveOtherFixtureDetail(
        fix,
        liveSim.minute,
        liveSim.seed,
        h?.reputation ?? 70,
        a?.reputation ?? 70
      );
    });
  }, [liveSim, liveRoundOtherFixtures, clubById]);

  const liveStandingsRows = useMemo(() => {
    if (!liveSim) return [];
    const otherScoresMap: Record<string, { home: number; away: number }> = {};
    for (const item of liveOtherScoresDetails) {
      otherScoresMap[item.fixtureId] = { home: item.home, away: item.away };
    }
    return computeLiveStandingsSnapshot(
      state.clubs,
      state.fixtures,
      state.leagueId,
      state.competitions,
      liveSim.fixture,
      liveHomeGoals,
      liveAwayGoals,
      otherScoresMap
    );
  }, [
    state.clubs,
    state.fixtures,
    state.leagueId,
    state.competitions,
    liveSim,
    liveHomeGoals,
    liveAwayGoals,
    liveOtherScoresDetails,
  ]);

  const userLiveTableSummary = useMemo(
    () => summarizeUserLiveTablePosition(liveStandingsRows, userClub.id),
    [liveStandingsRows, userClub.id]
  );

  const activeMatch = matchToday ? nextFix : nextFix;
  const activeHome = activeMatch
    ? state.clubs.find((c) => c.id === activeMatch.homeClubId)
    : null;
  const activeAway = activeMatch
    ? state.clubs.find((c) => c.id === activeMatch.awayClubId)
    : null;

  const resultFixture = liveSim ? liveSim.fixture : lastUserFix;
  const resultHome = resultFixture
    ? state.clubs.find((c) => c.id === resultFixture.homeClubId)
    : null;
  const resultAway = resultFixture
    ? state.clubs.find((c) => c.id === resultFixture.awayClubId)
    : null;

  const latestEvent = visibleEvents[visibleEvents.length - 1] ?? null;

  const resultRoundOtherFixtures = useMemo(() => {
    if (liveSim || !resultFixture) return [];
    const targetComp = resultFixture.competitionId ?? state.leagueId;
    return state.fixtures
      .filter(
        (f) =>
          f.id !== resultFixture.id &&
          f.round === resultFixture.round &&
          (f.competitionId ?? state.leagueId) === targetComp &&
          f.played
      )
      .slice(0, 9);
  }, [liveSim, resultFixture, state.fixtures, state.leagueId]);

  const recordedOpponentRef = useRef<string | null>(null);
  const recordedPostMatchRef = useRef<string | null>(null);

  useEffect(() => {
    if (!liveSim && activeMatch && !state.seasonFinished) {
      if (recordedOpponentRef.current !== activeMatch.id) {
        recordedOpponentRef.current = activeMatch.id;
        onOnboardingEvent?.({ opponentReportOpened: true });
      }
    }
    if (!liveSim && resultFixture && resultFixture.played) {
      if (recordedPostMatchRef.current !== resultFixture.id) {
        recordedPostMatchRef.current = resultFixture.id;
        onOnboardingEvent?.({ postMatchReportViewed: true });
      }
    }
  }, [liveSim, activeMatch, resultFixture, state.seasonFinished, onOnboardingEvent]);

  const starterStaminaAvg = useMemo(() => {
    const starters = userClub.startingIds
      .map((id) => userClub.players.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    if (starters.length === 0) return null;
    return starters.reduce((sum, p) => sum + p.stamina, 0) / starters.length;
  }, [userClub]);

  const resultCard =
    !liveSim && resultFixture && resultHome && resultAway ? (() => {
      const oppClubForReport =
        resultFixture.homeClubId === userClub.id ? resultAway : resultHome;
      const causalReport = buildCausalPostMatchReport(
        resultFixture,
        userClub.id,
        state.clubs,
        {
          userFormation: userClub.formation,
          oppFormation: oppClubForReport.formation,
          avgStarterStamina: starterStaminaAvg,
        }
      );

      const userIsHome = resultFixture.homeClubId === userClub.id;
      const homeGoalsVal = resultFixture.homeGoals ?? 0;
      const awayGoalsVal = resultFixture.awayGoals ?? 0;
      const userGoalsVal = userIsHome ? homeGoalsVal : awayGoalsVal;
      const oppGoalsVal = userIsHome ? awayGoalsVal : homeGoalsVal;

      let outcomeLabel = 'Empate';
      let outcomeColor = '#FFC53D';
      let outcomeBg = 'rgba(255, 197, 61, 0.14)';
      let pointsEarned = 1;

      if (resultFixture.decidedByPenalties) {
        const userPen = userIsHome ? (resultFixture.penaltyHome ?? 0) : (resultFixture.penaltyAway ?? 0);
        const oppPen = userIsHome ? (resultFixture.penaltyAway ?? 0) : (resultFixture.penaltyHome ?? 0);
        if (userPen > oppPen) {
          outcomeLabel = 'Classificado nos Pênaltis';
          outcomeColor = '#22C55E';
          outcomeBg = 'rgba(34, 197, 94, 0.15)';
          pointsEarned = 3;
        } else {
          outcomeLabel = 'Derrota nos Pênaltis';
          outcomeColor = '#F87171';
          outcomeBg = 'rgba(248, 113, 113, 0.15)';
          pointsEarned = 0;
        }
      } else if (userGoalsVal > oppGoalsVal) {
        outcomeLabel = 'Vitória';
        outcomeColor = '#22C55E';
        outcomeBg = 'rgba(34, 197, 94, 0.15)';
        pointsEarned = 3;
      } else if (userGoalsVal < oppGoalsVal) {
        outcomeLabel = 'Derrota';
        outcomeColor = '#F87171';
        outcomeBg = 'rgba(248, 113, 113, 0.15)';
        pointsEarned = 0;
      }

      // Craque do Jogo + Nota real
      const allMatchPlayers = [...resultHome.players, ...resultAway.players];
      const ratingsMap = resultFixture.playerRatings ?? {};
      const rawMotmName = resultFixture.stats?.manOfTheMatch ?? '';
      const matchedMotmPlayer = rawMotmName
        ? allMatchPlayers.find(
            (p) =>
              p.name.toLowerCase() === rawMotmName.toLowerCase() ||
              p.shortName.toLowerCase() === rawMotmName.toLowerCase() ||
              rawMotmName.toLowerCase().includes(p.shortName.toLowerCase()) ||
              p.name.toLowerCase().includes(rawMotmName.toLowerCase())
          )
        : undefined;
      const ratingEntries = Object.entries(ratingsMap);
      const bestRatingEntry =
        ratingEntries.length > 0
          ? ratingEntries.reduce((best, cur) => (cur[1] > best[1] ? cur : best))
          : null;
      const fallbackMotmPlayer = bestRatingEntry
        ? allMatchPlayers.find((p) => p.id === bestRatingEntry[0])
        : undefined;
      const motmDisplayName =
        rawMotmName || fallbackMotmPlayer?.shortName || fallbackMotmPlayer?.name || 'Destaque coletivo';
      const motmRating =
        (matchedMotmPlayer && typeof ratingsMap[matchedMotmPlayer.id] === 'number'
          ? ratingsMap[matchedMotmPlayer.id]
          : null) ?? (bestRatingEntry ? bestRatingEntry[1] : null);
      const motmRatingColor =
        motmRating === null
          ? '#6CC4F5'
          : motmRating >= 7.6
            ? '#22C55E'
            : motmRating >= 6.8
              ? '#6CC4F5'
              : '#FFC53D';

      // Impacto imediato na tabela
      const isLeagueMatch = (resultFixture.competitionId ?? state.leagueId) === state.leagueId;
      const currentStandings = computeStandings(
        state.clubs,
        state.fixtures,
        state.leagueId,
        state.competitions
      );
      const userStandingsIdx = currentStandings.findIndex((row) => row.clubId === userClub.id);
      const userRank = userStandingsIdx >= 0 ? userStandingsIdx + 1 : 1;
      const userStandingRow = userStandingsIdx >= 0 ? currentStandings[userStandingsIdx] : null;
      const userPoints = userStandingRow?.points ?? 0;
      const userGoalDiff = userStandingRow?.goalDiff ?? 0;
      const totalLeagueClubs = currentStandings.length;
      const tableZone =
        totalLeagueClubs >= 18
          ? userRank <= 4
            ? { label: 'G4 · Libertadores', color: '#22C55E' }
            : userRank <= 6
              ? { label: 'G6 · Pré-Lib.', color: '#6CC4F5' }
              : userRank <= 12
                ? { label: 'Sul-Americana', color: '#FFC53D' }
                : userRank >= 17
                  ? { label: 'Z4 · Rebaixamento', color: '#F87171' }
                  : { label: 'Meio de Tabela', color: '#CBD5E1' }
          : userRank <= 4
            ? { label: 'G4 · Acesso', color: '#22C55E' }
            : userRank >= Math.max(10, totalLeagueClubs - 1)
              ? { label: 'Zona de Risco', color: '#F87171' }
              : { label: 'Zona Neutra', color: '#CBD5E1' };

      const postMatchStory = buildPostMatchStory(state, resultFixture);

      const handleQuickContinueCareer = () => {
        if (!state.seasonFinished && resultFixture.day === state.currentDay) {
          onCommitSimulatedState(advanceDay(state));
        }
        onNavigate('dashboard');
      };

      const deepAnalysisSummary = resultFixture.stats
        ? `Posse ${resultFixture.stats.homePossession}% x ${resultFixture.stats.awayPossession}% · Chutes ${resultFixture.stats.homeShots} x ${resultFixture.stats.awayShots} · ${resultFixture.events.length} lances`
        : `${resultFixture.events.length} lances registrados`;

      return (
      <section
        aria-label="Card Pós-Jogo de Transmissão"
        className="p-surface-hero p-3.5 sm:p-5 [@media(max-height:540px)]:p-2.5"
        style={{ borderTopColor: outcomeColor }}
      >
        {/* Ato 3 · Camada 1: Competição completa + Status + Botão 1-Clique */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.07] pb-2.5 [@media(max-height:540px)]:pb-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <StatusPill tone={postMatchStory.tone} size="xs" dot>
              {outcomeLabel}
            </StatusPill>
            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-white sm:text-base">
              {getFullCompLabel(resultFixture.competitionId)} · {resultFixture.stageLabel ?? `Rodada ${resultFixture.round}`}
            </h2>
            <span className="hidden text-[11px] font-semibold uppercase tabular-nums text-[var(--color-text-secondary)] sm:inline">
              {resultFixture.decidedByPenalties
                ? `Pênaltis ${resultFixture.penaltyHome}x${resultFixture.penaltyAway}`
                : resultFixture.extraTime
                  ? 'Prorrogação'
                  : 'Fim de jogo'}
            </span>
          </div>

          <StateButton
            variant="match"
            size="md"
            onClick={handleQuickContinueCareer}
            className="min-h-[42px] w-full px-4 text-xs font-extrabold uppercase tracking-wide shadow-[0_6px_20px_rgba(34,197,94,0.34)] sm:min-h-[38px] sm:w-auto [@media(max-height:540px)]:min-h-[34px] [@media(max-height:540px)]:w-auto [@media(max-height:540px)]:px-3 [@media(max-height:540px)]:py-1"
          >
            {state.seasonFinished
              ? 'Voltar ao Gabinete ›'
              : 'Voltar ao Gabinete / Próxima Rodada ›'}
          </StateButton>
        </div>

        {/* Placar de Transmissão em Barlow Condensed + Escudos */}
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[10px] border border-white/[0.07] bg-black/35 px-3 py-3 sm:gap-4 sm:px-5 sm:py-4 [@media(max-height:540px)]:mt-2 [@media(max-height:540px)]:py-2">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <ClubCrest
              shortName={resultHome.shortName}
              colors={resultHome.colors}
              pattern={resultHome.badgePattern}
              shape={resultHome.badgeShape}
              tier={resultHome.tier}
              reputation={resultHome.reputation}
              size="md"
            />
            <div className="min-w-0">
              <div className="font-display truncate text-base font-bold uppercase leading-tight tracking-wide text-white sm:text-xl">
                <span className="sm:hidden">{resultHome.shortName}</span>
                <span className="hidden sm:inline">{resultHome.name}</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                {resultHome.id === userClub.id ? 'Seu Clube · Casa' : 'Mandante'}
              </div>
            </div>
          </div>

          <div className="px-1 text-center sm:px-3">
            <div
              className="font-display text-4xl font-bold leading-none tracking-tight tabular-nums text-white sm:text-5xl [@media(max-height:540px)]:text-3xl"
              aria-label={`Placar final ${homeGoalsVal} a ${awayGoalsVal}`}
            >
              {homeGoalsVal} <span className="text-white/35">-</span> {awayGoalsVal}
            </div>
            {resultFixture.decidedByPenalties ? (
              <div className="mt-1 text-[11px] font-bold uppercase tabular-nums text-[#FFC53D]">
                Pênaltis {resultFixture.penaltyHome} x {resultFixture.penaltyAway}
              </div>
            ) : (
              typeof resultFixture.stats?.homeXG === 'number' &&
              typeof resultFixture.stats?.awayXG === 'number' && (
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[var(--color-text-secondary)]">
                  xG {resultFixture.stats.homeXG.toFixed(2)} — {resultFixture.stats.awayXG.toFixed(2)}
                </div>
              )
            )}
          </div>

          <div className="flex min-w-0 items-center justify-end gap-2 text-right sm:gap-3">
            <div className="min-w-0">
              <div className="font-display truncate text-base font-bold uppercase leading-tight tracking-wide text-white sm:text-xl">
                <span className="sm:hidden">{resultAway.shortName}</span>
                <span className="hidden sm:inline">{resultAway.name}</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                {resultAway.id === userClub.id ? 'Seu Clube · Fora' : 'Visitante'}
              </div>
            </div>
            <ClubCrest
              shortName={resultAway.shortName}
              colors={resultAway.colors}
              pattern={resultAway.badgePattern}
              shape={resultAway.badgeShape}
              tier={resultAway.tier}
              reputation={resultAway.reputation}
              size="md"
            />
          </div>
        </div>

        {/* Narrativa Pós-Jogo Tátil: Relatório da Comissão + Recorte Diário da Bola + Fala do Capitão */}
        {(() => {
          const captainPlayer =
            userClub.players.find((p) => p.id === userClub.captainId) ??
            userClub.players.find((p) => p.status === 'active');
          const captainName = captainPlayer?.shortName ?? 'Capitão';
          const captainQuote =
            pointsEarned === 3
              ? `"A gente sabia que a leitura do banco ia fazer diferença. Esse grupo tem casca para brigar lá em cima."`
              : pointsEarned === 1
                ? `"Pontuar fora ou em jogo duro conta lá na frente. Vamos ajustar os detalhes na semana e voltar mais fortes."`
                : `"Resultado doído, mas ninguém larga a mão de ninguém aqui dentro. É fechar o vestiário e responder já no próximo jogo."`;
          const whatDecided =
            causalReport?.verdict ||
            resultFixture.stats?.tacticalSummary ||
            postMatchStory.consequence;

          return (
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 lg:grid-cols-12 [@media(max-height:540px)]:mt-2">
              {/* Esquerda (7 cols): Relatório Tático da Comissão + Fala do Capitão */}
              <div className="space-y-2 lg:col-span-7">
                <div
                  aria-label="Relatório tático da comissão"
                  className="p-surface-elevated px-3 py-2.5 sm:px-4 [@media(max-height:540px)]:py-1.5"
                  style={{
                    borderLeftWidth: '3px',
                    borderLeftColor: outcomeColor,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.11em] text-[var(--color-info)]">
                      Relatório Tático da Comissão · O que decidiu o jogo
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                      Análise interna
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-[#E1E3DF] sm:text-[13px]">
                    {whatDecided}
                  </p>
                </div>

                <div className="hidden rounded-[6px] border border-white/[0.08] bg-[#191C1A]/90 px-3.5 py-2.5 sm:block [@media(max-height:540px)]:hidden">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#E6B84C]">
                      Fala do Capitão no Vestiário · {captainName}
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--color-text-secondary)]">
                      Voz do grupo
                    </span>
                  </div>
                  <p className="mt-1 text-xs italic leading-snug text-[#E1E3DF]">{captainQuote}</p>
                </div>
              </div>

              {/* Direita (5 cols): Recorte de Imprensa Diário da Bola (.p-paper-aged) */}
              <article
                aria-label="Recorte do Diário da Bola"
                className="p-paper-aged flex flex-col justify-between p-3 sm:p-3.5 lg:col-span-5 [@media(max-height:540px)]:p-2.5"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 border-b-2 border-double border-[#1C1E1C]/25 pb-1.5">
                    <span className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-[#1C1E1C]">
                      DIÁRIO DA BOLA
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#585D59]">
                      Recorte Pós-Jogo
                    </span>
                  </div>
                  <p className="mt-2 font-display text-base font-bold leading-snug tracking-[0.01em] text-[#1C1E1C] sm:text-lg">
                    {postMatchStory.headline}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-[#2C302C] sm:text-xs">
                    {postMatchStory.consequence}
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-[#1C1E1C]/15 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#585D59]">
                  <span>Coluna Tática</span>
                  <span className="text-[#2B4C7E]">
                    {pointsEarned === 3
                      ? 'Repercussão positiva'
                      : pointsEarned === 1
                        ? 'Olho na tabela'
                        : 'Pressão em alta'}
                  </span>
                </div>
              </article>
            </div>
          );
        })()}

        {/* Camada 2: Craque do Jogo com Nota + Impacto Imediato na Tabela */}
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 [@media(max-height:540px)]:mt-2 [@media(max-height:540px)]:grid-cols-2">
          <div className="p-surface-elevated flex items-center justify-between gap-2.5 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <MedalRibbonIcon className="h-4 w-4 shrink-0 text-[#FFC53D]" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  Craque do Jogo
                </div>
                <div className="truncate text-xs font-bold text-white sm:text-sm">
                  {motmDisplayName}
                </div>
              </div>
            </div>
            {motmRating !== null && (
              <span
                className="font-display shrink-0 rounded-md border px-2 py-0.5 text-lg font-bold leading-none tabular-nums"
                style={{
                  color: motmRatingColor,
                  borderColor: `${motmRatingColor}55`,
                  backgroundColor: `${motmRatingColor}18`,
                }}
              >
                {motmRating.toFixed(1)}
              </span>
            )}
          </div>

          <div className="p-surface-elevated flex items-center justify-between gap-2.5 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <AwardsLaurelIcon className="h-4 w-4 shrink-0 text-[#6CC4F5]" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {isLeagueMatch ? 'Impacto na Tabela' : 'Situação na Liga'}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-1.5 text-xs font-bold tabular-nums text-white sm:text-sm">
                  <span className="font-display text-base leading-none">{userRank}º</span>
                  <span>{userPoints} pts</span>
                  <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
                    SG {userGoalDiff > 0 ? `+${userGoalDiff}` : userGoalDiff}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
              {isLeagueMatch && (
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums"
                  style={{
                    color: outcomeColor,
                    backgroundColor: outcomeBg,
                  }}
                >
                  {pointsEarned > 0 ? `+${pointsEarned} pt${pointsEarned > 1 ? 's' : ''}` : '0 pts'}
                </span>
              )}
              <span className="text-[10px] font-semibold" style={{ color: tableZone.color }}>
                {tableZone.label}
              </span>
            </div>
          </div>
        </div>

        {/* Ações secundárias imediatas pós-jogo */}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
          <StateButton
            variant="ghost"
            size="sm"
            onClick={() => onNavigate('standings')}
            icon={<AwardsLaurelIcon className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Ver Classificação
          </StateButton>

          {!state.seasonFinished && (
            <StateButton
              variant="action"
              size="sm"
              onClick={() => onCommitSimulatedState(advanceDay(state))}
              icon={<SkipForwardIcon className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Próximo dia
            </StateButton>
          )}
        </div>

        {/* Camada 3 — Análise Detalhada da Partida e Notas (1 clique) */}
        <DeepAnalysisSection
          title="Análise Detalhada da Partida e Notas"
          summary={deepAnalysisSummary}
          defaultOpen={false}
          className="mt-3.5"
        >
        {resultFixture.stats && (
          <>
            <div className="stadium-panel-alt p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold" style={{ color: 'var(--color-info)' }}>
                  Leitura Tática da Partida
                </div>
                {typeof resultFixture.stats.homeXG === 'number' && typeof resultFixture.stats.awayXG === 'number' && (
                  <div className="font-bold tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                    xG {resultFixture.stats.homeXG.toFixed(2)} x {resultFixture.stats.awayXG.toFixed(2)}
                  </div>
                )}
              </div>
              <p className="mt-1">{resultFixture.stats.tacticalSummary}</p>
              {(() => {
                const stats = resultFixture.stats;
                if (!stats) return null;
                const extraReasons = (stats.reasons ?? [])
                  .filter((r) => r.trim() !== stats.tacticalSummary.trim())
                  .slice(0, 4);
                return extraReasons.length > 0 ? (
                  <ul className="mt-2 space-y-1 border-t border-white/10 pt-2 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                    {extraReasons.map((reason, rIdx) => (
                      <li key={rIdx}>• {reason}</li>
                    ))}
                  </ul>
                ) : null;
              })()}
              <div className="mt-2 inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--color-action)' }}>
                <MedalRibbonIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Craque do Jogo: {resultFixture.stats.manOfTheMatch}</span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 text-center text-xs sm:grid-cols-4 sm:gap-3">
              <div className="stadium-panel-alt p-2.5 sm:p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>Posse</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homePossession}% · {resultFixture.stats.awayPossession}%
                </div>
              </div>
              <div className="stadium-panel-alt p-2.5 sm:p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>Finalizações</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homeShots} · {resultFixture.stats.awayShots}
                </div>
              </div>
              <div className="stadium-panel-alt p-2.5 sm:p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>No Alvo</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homeShotsOnTarget} · {resultFixture.stats.awayShotsOnTarget}
                </div>
              </div>
              <div className="stadium-panel-alt p-2.5 sm:p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>Escanteios</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homeCorners} · {resultFixture.stats.awayCorners}
                </div>
              </div>
            </div>

            {causalReport && (
              <div
                aria-label="Diagnóstico causal pós-jogo"
                className="stadium-panel-alt mt-3.5 space-y-2.5 p-3.5 text-xs sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#6CC4F5]">O que decidiu a partida</span>
                  <span className="text-[11px] text-[#9EB2C9]">Análise pós-jogo</span>
                </div>
                <p className="text-xs leading-relaxed text-white">{causalReport.verdict}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {causalReport.factors.map((factor) => {
                    const impactText =
                      factor.impact === 'positive'
                        ? '+ Ponto forte'
                        : factor.impact === 'negative'
                          ? '- Atenção'
                          : '· Contexto';
                    const impactColor =
                      factor.impact === 'positive'
                        ? '#10B981'
                        : factor.impact === 'negative'
                          ? '#EF4444'
                          : '#9EB2C9';
                    return (
                      <div
                        key={factor.label}
                        className="rounded-[8px] border border-white/10 bg-black/25 p-2.5"
                      >
                        <div className="text-[10px] font-bold" style={{ color: impactColor }}>
                          {impactText}
                        </div>
                        <div className="mt-0.5 font-semibold text-white">{factor.label}</div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[#CBD5E1]">
                          {factor.detail}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <div
                  aria-label="7 pilares causais pós-jogo"
                  className="grid grid-cols-1 gap-1.5 border-t border-white/10 pt-2.5 text-[11px] sm:grid-cols-2"
                >
                  {causalReport.sevenPoints.map((pt) => (
                    <div key={pt.key}>
                      <strong className="text-[#6CC4F5]">{pt.title}:</strong>{' '}
                      <span className="text-white">{pt.detail}</span>
                    </div>
                  ))}
                </div>
                <div
                  aria-label="10 leituras do relatório pós-jogo"
                  className="grid grid-cols-1 gap-1.5 border-t border-white/10 pt-2.5 text-[11px] sm:grid-cols-2"
                >
                  <div><strong className="text-[#8FA4BE]">Placar e desfecho:</strong> <span className="text-white">{causalReport.qa.scoreAndResult}</span></div>
                  <div><strong className="text-[#8FA4BE]">xG comparado:</strong> <span className="text-white">{causalReport.qa.expectedGoalsComparison}</span></div>
                  <div><strong className="text-[#8FA4BE]">Posse e volume:</strong> <span className="text-white">{causalReport.qa.possessionAndTerritorial}</span></div>
                  <div><strong className="text-[#8FA4BE]">Eficiência no alvo:</strong> <span className="text-white">{causalReport.qa.shotEfficiency}</span></div>
                  <div><strong className="text-[#8FA4BE]">Solidez defensiva:</strong> <span className="text-white">{causalReport.qa.defensiveSolidity}</span></div>
                  <div><strong className="text-[#8FA4BE]">Ponto de virada:</strong> <span className="text-white">{causalReport.qa.turningPoint}</span></div>
                  <div><strong className="text-[#8FA4BE]">Destaque individual:</strong> <span className="text-white">{causalReport.qa.standoutPlayer}</span></div>
                  <div><strong className="text-[#8FA4BE]">Fôlego e disciplina:</strong> <span className="text-white">{causalReport.qa.fatigueAndDiscipline}</span></div>
                  <div><strong className="text-[#8FA4BE]">Impacto tático:</strong> <span className="text-white">{causalReport.qa.tacticalImpactSummary}</span></div>
                  <div><strong className="text-[#8FA4BE]">Foco da semana:</strong> <span className="text-white">{causalReport.qa.nextWeekFocus}</span></div>
                </div>
                <div className="flex flex-col gap-2.5 border-t border-white/10 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[11px] text-[#9EB2C9]">
                    {appliedCausalFixtureId === resultFixture.id && causalReport.suggestedAction.appliedConfirmation
                      ? causalReport.suggestedAction.appliedConfirmation
                      : causalReport.suggestedAction.reason}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(causalReport.suggestedAction.tacticalPatch || causalReport.suggestedAction.trainingPatch) &&
                      (onApplyCounterTactic || onApplyTrainingAdjustment) && (
                        <button
                          type="button"
                          disabled={appliedCausalFixtureId === resultFixture.id}
                          onClick={() => {
                            if (causalReport.suggestedAction.tacticalPatch) {
                              onApplyCounterTactic?.(causalReport.suggestedAction.tacticalPatch);
                            }
                            if (causalReport.suggestedAction.trainingPatch) {
                              onApplyTrainingAdjustment?.(causalReport.suggestedAction.trainingPatch);
                            }
                            onOnboardingEvent?.({ postMatchAdjustmentApplied: true });
                            setAppliedCausalFixtureId(resultFixture.id);
                          }}
                          className={`focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-[36px] ${
                            appliedCausalFixtureId === resultFixture.id
                              ? 'border border-[#10B981]/45 bg-[#10B981]/15 text-[#10B981]'
                              : 'btn-confirm'
                          }`}
                        >
                          {appliedCausalFixtureId === resultFixture.id ? (
                            <>
                              <CheckMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Ajuste aplicado</span>
                            </>
                          ) : (
                            <span>{causalReport.suggestedAction.applyLabel ?? 'Aplicar ajuste'}</span>
                          )}
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          causalReport.suggestedAction.targetScreen,
                          causalReport.suggestedAction.navigationIntent
                        )
                      }
                      className="focus-ring inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[8px] border border-[#A9C7FF]/35 bg-[#1D201E] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#282B28] sm:min-h-[36px]"
                    >
                      {causalReport.suggestedAction.label}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div className="mt-4 space-y-1.5 border-t border-white/[0.07] pt-3 text-xs">
          <div className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
            Lances da Partida
          </div>
          {resultFixture.events.length === 0 ? (
            <p style={{ color: 'var(--color-text-secondary)' }}>Partida fechada sem lances capitais.</p>
          ) : (
            resultFixture.events.map((ev, idx) => (
              <div key={`${ev.minute}-${idx}`} className="flex items-start gap-2.5">
                <span className="w-8 shrink-0 font-bold tabular-nums" style={{ color: 'var(--color-info)' }}>
                  {ev.minute}&apos;
                </span>
                <span
                  className="font-medium"
                  style={ev.type === 'goal' || ev.type === 'penalty' ? { color: 'var(--color-accent)', fontWeight: 700 } : undefined}
                >
                  {ev.text}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="mt-4">
          <PostMatchXRayPanel
            fixture={resultFixture}
            homeClub={resultHome}
            awayClub={resultAway}
            userClubId={userClub.id}
          />
        </div>
        </DeepAnalysisSection>

        {resultRoundOtherFixtures.length > 0 && (
          <div className="mt-3.5 rounded-[9px] border border-white/[0.07] bg-[#151816]/90 p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#FFC53D]">
              <span>
                Placares da Rodada · {getCompLabel(resultFixture.competitionId)} R{resultFixture.round}
              </span>
              <span className="text-[#9EB2C9]">Encerrados</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums sm:grid-cols-3">
              {resultRoundOtherFixtures.map((fix) => {
                const h = clubById.get(fix.homeClubId);
                const a = clubById.get(fix.awayClubId);
                if (!h || !a) return null;
                return (
                  <div
                    key={fix.id}
                    className="flex items-center justify-between rounded bg-[#191C1A] px-2 py-1 border border-white/5"
                  >
                    <span className="truncate font-bold text-[#E2E8F0]">{h.shortName}</span>
                    <span className="mx-1 shrink-0 rounded bg-black/40 px-1.5 py-0.5 font-extrabold text-[#4ADE80] tabular-nums">
                      {fix.homeGoals ?? 0}-{fix.awayGoals ?? 0}
                    </span>
                    <span className="truncate text-right font-bold text-[#E2E8F0]">{a.shortName}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
      );
    })() : null;

  const showResultFirst = Boolean(
    resultCard && resultFixture && resultFixture.day === state.currentDay && !matchToday
  );

  const userLiveSide = liveSim
    ? liveSim.snapshot.homeClub.id === userClub.id
      ? liveSim.snapshot.homeSide
      : liveSim.snapshot.awaySide
    : null;

  const queuedOutSet = new Set(halftimeSubs.map((s) => s.outPlayerId));
  const queuedInSet = new Set(halftimeSubs.map((s) => s.inPlayerId));
  const maxAllowedHtSubs = userLiveSide ? Math.max(0, userLiveSide.maxSubs - userLiveSide.subsUsed) : 5;

  return (
    <div className="space-y-6">
      {showResultFirst && resultCard}

      {/* Broadcast Live Match Console OR Halftime Locker Room */}
      {liveSim && resultHome && resultAway ? (
        liveSim.phase === 'halftime' && userLiveSide ? (
          <section className="stadium-panel cut-corner-card overflow-hidden p-3.5 sm:p-5" aria-label="Intervalo de Vestiário">
            <div className="relative mb-4 min-h-32 overflow-hidden rounded-[6px] border border-white/15">
              <img
                src="/assets/aistudio/fundo_vesti_rio_16_9_14630806.jpeg"
                alt="Vestiário no intervalo da partida"
                className="absolute inset-0 h-full w-full object-cover opacity-45"
              />
              <div
                className="relative z-10 flex min-h-32 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                style={{ background: 'linear-gradient(90deg, rgba(21,24,22,0.94), rgba(21,24,22,0.72))' }}
              >
                <div>
                  <div className="text-xs font-bold uppercase tabular-nums" style={{ color: 'var(--color-action)' }}>
                    45&apos; INTERVALO · VESTIÁRIO
                  </div>
                  <h2 className="font-display text-2xl font-bold uppercase tabular-nums">
                    {resultHome.shortName} {liveSim.snapshot.homeGoals} x {liveSim.snapshot.awayGoals} {resultAway.shortName}
                  </h2>
                </div>
                <div className="text-left text-xs tabular-nums sm:text-right" style={{ color: 'var(--color-text-secondary)' }}>
                  <div>Posse: {liveHomePossPct}% vs {100 - liveHomePossPct}%</div>
                  <div>Chutes: {liveSim.snapshot.homeShots} x {liveSim.snapshot.awayShots}</div>
                  <div>xG: {liveSim.snapshot.homeXG.toFixed(2)} x {liveSim.snapshot.awayXG.toFixed(2)}</div>
                </div>
              </div>
            </div>

            {/* Immediate action bar so 2nd half CTA stays reachable without scrolling past the locker room */}
            <div className="sticky top-0 z-20 mb-3.5 flex items-center gap-2 bg-[rgba(17,20,18,0.95)] py-1">
              <button
                type="button"
                onClick={handleStartSecondHalf}
                className="btn-confirm focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3.5 py-2 text-xs font-bold"
              >
                <PlayArrowIcon className="h-3.5 w-3.5" filled aria-hidden="true" />
                <span>Iniciar 2º Tempo</span>
              </button>
              <button
                type="button"
                onClick={handleSkipLive}
                className="stadium-panel-alt focus-ring min-h-[44px] rounded-[var(--radius-control)] px-3 py-2 text-xs font-semibold"
              >
                Simular 90&apos;
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Team Talk + 2nd Half Tactics */}
              <div className="space-y-4 lg:col-span-5">
                <div className="stadium-panel-alt p-4 text-xs">
                  <h3 className="font-display text-sm font-bold uppercase" style={{ color: 'var(--color-info)' }}>
                    1. Palestra no Vestiário
                  </h3>
                  <div className="mt-2.5 space-y-2">
                    {([
                      { id: 'manter', label: 'Manter plano tático', desc: 'Sem intervenção extra; recupera +4% naturais no vestiário' },
                      { id: 'elogiar', label: 'Elogiar organização', desc: 'Mantém foco e reduz erros (+3% fôlego)' },
                      { id: 'motivar', label: 'Motivar grupo', desc: 'Injeta energia para virar o ritmo (+5% fôlego)' },
                      { id: 'cobrar', label: 'Cobrar intensidade', desc: 'Ativa pressão alta imediata no 2º tempo' },
                    ] as const).map((talk) => (
                      <button
                        key={talk.id}
                        type="button"
                        onClick={() => setHalftimeTalk(talk.id)}
                        className="focus-ring w-full rounded-[var(--radius-control)] border px-3 py-2 text-left"
                        style={{
                          borderColor: halftimeTalk === talk.id ? 'var(--color-info)' : 'rgba(255,255,255,0.1)',
                          backgroundColor: halftimeTalk === talk.id ? 'rgba(108,196,245,0.16)' : 'rgba(21,24,22,0.72)',
                        }}
                      >
                        <div className="font-bold">{talk.label}</div>
                        <div className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>{talk.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stadium-panel-alt space-y-2.5 p-4 text-xs">
                  <h3 className="font-display text-sm font-bold uppercase" style={{ color: 'var(--color-action)' }}>
                    2. Ajustes para o 2º Tempo
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <label className="block">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Esquema</span>
                      <select
                        aria-label="Formação para o 2º tempo"
                        value={halftimeFormation}
                        onChange={(e) => setHalftimeFormation(e.target.value as FormationId)}
                        className="stadium-panel mt-1 w-full px-2 py-1.5 text-xs"
                      >
                        {LIVE_FORMATION_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label} · {opt.tag}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Mentalidade</span>
                      <select
                        value={halftimeMentality}
                        onChange={(e) => setHalftimeMentality(e.target.value as Mentality)}
                        className="stadium-panel mt-1 w-full px-2 py-1.5 text-xs"
                      >
                        <option value="defensiva">Defensiva</option>
                        <option value="equilibrada">Equilibrada</option>
                        <option value="ofensiva">Ofensiva</option>
                      </select>
                    </label>
                    <label className="block">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Pressão</span>
                      <select
                        value={halftimePressing}
                        onChange={(e) => setHalftimePressing(e.target.value as Pressing)}
                        className="stadium-panel mt-1 w-full px-2 py-1.5 text-xs"
                      >
                        <option value="baixo">Bloco Baixo</option>
                        <option value="medio">Pressão Média</option>
                        <option value="alto">Pressão Alta</option>
                      </select>
                    </label>
                  </div>
                </div>
              </div>

              {/* Halftime Substitutions */}
              <div className="stadium-panel-alt flex flex-col justify-between p-4 text-xs lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-1.5 border-b border-white/10 pb-2">
                    <h3 className="font-display text-sm font-bold uppercase" style={{ color: 'var(--color-success)' }}>
                      3. Substituições no Intervalo ({maxAllowedHtSubs - halftimeSubs.length} disponíveis · {halftimeSubs.length}/{maxAllowedHtSubs} usadas)
                    </h3>
                    <span className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                      Não consome paradas de 2º tempo
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Sai (Titular · Condição)</span>
                      <select
                        value={halftimeSubOut}
                        onChange={(e) => setHalftimeSubOut(e.target.value)}
                        className="stadium-panel mt-1 w-full px-2 py-1.5 text-xs"
                      >
                        {userLiveSide.onPitchIds
                          .filter((id) => !queuedOutSet.has(id) && !userLiveSide.redCardedIds.has(id))
                          .map((id) => {
                            const p = userPMap.get(id);
                            if (!p) return null;
                            const stam = Math.round(userLiveSide.staminaById[id] ?? p.stamina);
                            return (
                              <option key={id} value={id}>
                                {POSITION_LABEL_PT[p.position]} · {p.shortName} ({stam}%)
                              </option>
                            );
                          })}
                      </select>
                    </label>

                    <label className="block">
                      <span style={{ color: 'var(--color-text-secondary)' }}>Entra (Banco de Reservas)</span>
                      <select
                        value={halftimeSubIn}
                        onChange={(e) => setHalftimeSubIn(e.target.value)}
                        className="stadium-panel mt-1 w-full px-2 py-1.5 text-xs"
                      >
                        {userLiveSide.benchIds
                          .filter((id) => !queuedInSet.has(id))
                          .map((id) => {
                            const p = userPMap.get(id);
                            if (!p) return null;
                            return (
                              <option key={id} value={id}>
                                {POSITION_LABEL_PT[p.position]} · {p.shortName} (GER {p.overall})
                              </option>
                            );
                          })}
                      </select>
                    </label>
                  </div>

                  {(() => {
                    const htValidation =
                      halftimeSubOut && halftimeSubIn
                        ? validateLiveSubstitution(liveSim.snapshot, halftimeSubOut, halftimeSubIn, true)
                        : null;
                    return (
                      <>
                        {htValidation && (htValidation.error || htValidation.warnings.length > 0) && (
                          <div
                            className="mt-2 rounded border px-2.5 py-1.5 text-[11px] font-semibold"
                            style={
                              htValidation.error
                                ? { borderColor: 'rgba(239,68,68,0.45)', backgroundColor: 'rgba(153,27,27,0.22)', color: '#FCA5A5' }
                                : { borderColor: 'rgba(255,197,61,0.45)', backgroundColor: 'rgba(146,64,14,0.22)', color: '#FDE68A' }
                            }
                          >
                            {htValidation.error ?? htValidation.warnings[0]}
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={
                            !halftimeSubOut ||
                            !halftimeSubIn ||
                            halftimeSubs.length >= maxAllowedHtSubs ||
                            Boolean(htValidation && !htValidation.valid)
                          }
                          onClick={() => {
                            if (!halftimeSubOut || !halftimeSubIn || (htValidation && !htValidation.valid)) return;
                            const nextSubs = [...halftimeSubs, { outPlayerId: halftimeSubOut, inPlayerId: halftimeSubIn }];
                            setHalftimeSubs(nextSubs);
                            const nextPair = pickSmartLiveSubPair(
                              userLiveSide,
                              userClub,
                              new Set(nextSubs.map((s) => s.outPlayerId)),
                              new Set(nextSubs.map((s) => s.inPlayerId))
                            );
                            setHalftimeSubOut(nextPair.outPlayerId);
                            setHalftimeSubIn(nextPair.inPlayerId);
                          }}
                          className="stadium-panel focus-ring mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 font-bold hover:brightness-110 disabled:opacity-45 sm:min-h-0"
                        >
                          <RefreshCycleIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Confirmar Troca no Intervalo</span>
                        </button>
                      </>
                    );
                  })()}

                  {halftimeSubs.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2">
                      {halftimeSubs.map((sub, idx) => {
                        const outP = userPMap.get(sub.outPlayerId);
                        const inP = userPMap.get(sub.inPlayerId);
                        return (
                          <div key={`${sub.outPlayerId}-${idx}`} className="flex items-center justify-between rounded bg-black/30 px-2.5 py-1.5">
                            <span>
                              Sai <strong>{outP?.shortName}</strong> → Entra <strong style={{ color: 'var(--color-success)' }}>{inP?.shortName}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => setHalftimeSubs((prev) => prev.filter((_, i) => i !== idx))}
                              className="font-bold hover:underline"
                              style={{ color: 'var(--color-danger)' }}
                            >
                              Desfazer
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col-reverse gap-2 border-t border-white/10 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={handleSkipLive}
                    className="stadium-panel focus-ring min-h-[44px] w-full rounded-[var(--radius-control)] px-4 py-2 font-semibold sm:min-h-0 sm:w-auto"
                  >
                    Simular Direto até 90&apos;
                  </button>
                  <button
                    type="button"
                    onClick={handleStartSecondHalf}
                    className="btn-confirm focus-ring inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-control)] px-5 py-2.5 font-bold sm:min-h-0 sm:w-auto"
                  >
                    <PlayArrowIcon className="h-4 w-4" filled aria-hidden="true" />
                    <span>Iniciar 2º Tempo</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
        <section className="stadium-panel cut-corner-card p-3.5 sm:p-5 [@media(max-height:540px)]:p-2.5" aria-live="polite">
          <div className="live-match-hud sticky top-0 z-20 -mx-3.5 mb-3 border-b border-white/10 bg-[rgba(17,20,18,0.96)] px-3.5 pb-3 pt-1 sm:-mx-5 sm:px-5 [@media(max-height:540px)]:-mx-2.5 [@media(max-height:540px)]:mb-2 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:pb-1.5">
          {/* Broadcast Top Scoreboard */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 text-xs sm:pb-3 [@media(max-height:540px)]:pb-1.5">
            <span className="font-bold uppercase tabular-nums" style={{ color: 'var(--color-info)' }}>
              {getCompLabel(liveSim.fixture.competitionId)} · R{liveSim.fixture.round} ·{' '}
              <span className="hidden sm:inline">{getDisplayStadiumName(resultHome, state.currentDay)} · </span>
              {liveSim.phase === 'first_half' ? '1º Tempo' : '2º Tempo'}
            </span>
            <div className="flex flex-wrap items-center gap-2 tabular-nums sm:gap-3">
              {onToggleSound && (
                <button
                  type="button"
                  aria-pressed={settings.soundEnabled}
                  aria-label={settings.soundEnabled ? 'Silenciar áudio da partida' : 'Ativar áudio da partida'}
                  title={settings.soundEnabled ? 'Silenciar áudio da partida' : 'Ativar áudio da partida'}
                  onClick={onToggleSound}
                  className={`focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-control)] border px-2 py-0.5 text-[10px] font-bold uppercase transition-colors sm:min-h-0 ${
                    settings.soundEnabled
                      ? 'border-[#6CC4F5]/55 bg-[#1E2520] text-[#E9EBE7]'
                      : 'border-white/15 bg-[#151816]/85 text-[#A6ACA7] hover:border-white/30'
                  }`}
                >
                  {settings.soundEnabled ? (
                    <VolumeOnIcon className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden="true" />
                  ) : (
                    <VolumeMuteIcon className="h-3.5 w-3.5 text-[#9EB2C9]" aria-hidden="true" />
                  )}
                  <span>{settings.soundEnabled ? 'Som' : 'Mudo'}</span>
                </button>
              )}
              <div className="inline-flex items-center gap-1.5 rounded-[2px] border border-white/15 bg-[#151816]/90 px-2 py-0.5">
                <button
                  type="button"
                  aria-pressed={broadcastEnabled && settings.soundEnabled}
                  title={broadcastEnabled ? 'Silenciar narração e comentários' : 'Ligar narração e comentários'}
                  onClick={() => {
                    pranchetaBroadcastAddon.unlockAudio();
                    const next = !broadcastEnabled;
                    setBroadcastEnabled(next);
                    pranchetaBroadcastAddon.setMuted(!next || !settings.soundEnabled);
                    onUpdateSettings?.({ ...settings, narrationEnabled: next });
                  }}
                  className={`focus-ring text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    broadcastEnabled && settings.soundEnabled
                      ? 'text-[#22C55E]'
                      : 'text-[#9EB2C9] hover:text-white'
                  }`}
                >
                  {broadcastEnabled && settings.soundEnabled ? 'Narração ON' : 'Narração OFF'}
                </button>
                {broadcastEnabled && settings.soundEnabled && (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={broadcastVolume}
                    aria-label="Volume da narração"
                    title={`Volume da narração: ${broadcastVolume}%`}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value);
                      setBroadcastVolume(nextVal);
                      pranchetaBroadcastAddon.setBusVolume(
                        'vozes',
                        (nextVal / 100) * ((settings.masterVolume ?? 75) / 100)
                      );
                      onUpdateSettings?.({ ...settings, narrationVolume: nextVal });
                    }}
                    className="h-1 w-14 cursor-pointer accent-[#22C55E]"
                  />
                )}
              </div>
              <button
                type="button"
                aria-pressed={pitchViewMode === '3d' && !settings.economyMode}
                disabled={settings.economyMode}
                title={
                  settings.economyMode
                    ? 'Desativado automaticamente no Modo Econômico'
                    : 'Alternar entre Estádio 3D ao vivo e campo tático 2D'
                }
                onClick={() => setPitchViewMode((prev) => (prev === '3d' ? '2d' : '3d'))}
                className={`focus-ring min-h-[36px] rounded-[var(--radius-control)] border px-2 py-0.5 text-[10px] font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 ${
                  pitchViewMode === '3d' && !settings.economyMode
                    ? 'border-[#4ADE80]/70 bg-[#16231C] text-[#4ADE80]'
                    : 'border-white/15 bg-[#151816]/85 text-[#A6ACA7] hover:border-white/30'
                }`}
              >
                {pitchViewMode === '3d' && !settings.economyMode ? 'Estádio 3D' : 'Campo 2D'}
              </button>
              <button
                type="button"
                aria-pressed={show3DHighlights && !settings.economyMode}
                disabled={settings.economyMode}
                title={
                  settings.economyMode
                    ? 'Desativado automaticamente no Modo Econômico'
                    : 'Ativar ou desativar micro-cenas 3D de gols, pênaltis, grandes chances e substituições'
                }
                onClick={() => {
                  const next = !show3DHighlights;
                  setShow3DHighlights(next);
                  if (!next) {
                    setActive3DHighlight(null);
                    setActiveEntrance3D(null);
                  }
                  onUpdateSettings?.({ ...settings, match3DEnabled: next });
                }}
                className={`focus-ring min-h-[36px] rounded-[var(--radius-control)] border px-2 py-0.5 text-[10px] font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0 ${
                  show3DHighlights && !settings.economyMode
                    ? 'border-[#4ADE80]/60 bg-[#16231C] text-[#4ADE80]'
                    : 'border-white/15 bg-[#151816]/85 text-[#A6ACA7] hover:border-white/30'
                }`}
              >
                Cenas 3D
              </button>
              <span className="text-[11px] font-medium text-[#9EB2C9]">
                xG {liveSim.snapshot.homeXG.toFixed(2)} — {liveSim.snapshot.awayXG.toFixed(2)}
              </span>
              <span className="font-display text-base font-bold tracking-wide sm:text-lg" style={{ color: 'var(--color-accent)' }}>
                {String(liveSim.minute).padStart(2, '0')}:00 / 90:00
              </span>
            </div>
          </div>

          {/* Score Strip */}
          <div className="live-match-score stadium-panel-alt mt-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-2.5 py-2 sm:mt-3 sm:grid-cols-3 sm:gap-3 sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
              <ClubCrest
                shortName={resultHome.shortName}
                colors={resultHome.colors}
                pattern={resultHome.badgePattern}
                tier={resultHome.tier}
                size="sm"
              />
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold uppercase sm:text-lg">
                  <span className="sm:hidden">{resultHome.shortName}</span>
                  <span className="hidden sm:inline">{resultHome.name}</span>
                </div>
                <div className="truncate text-[10px] tabular-nums text-[#9EB2C9] sm:text-[11px]">
                  {liveHomePossPct}% · {liveSim.snapshot.homeShots} ch
                </div>
              </div>
            </div>

            <div className="px-1 text-center sm:px-0">
              <div
                className="font-display font-bold leading-none tabular-nums"
                style={{ fontSize: 'var(--text-score)' }}
                aria-label={`Placar ${liveHomeGoals} a ${liveAwayGoals}`}
              >
                {liveHomeGoals} - {liveAwayGoals}
              </div>
              <div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-black/40 sm:mt-1.5">
                <div style={{ width: `${liveHomePossPct}%`, backgroundColor: '#157A3A' }} />
                <div style={{ width: `${100 - liveHomePossPct}%`, backgroundColor: '#6CC4F5' }} />
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-2 text-right sm:gap-2.5">
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-bold uppercase sm:text-lg">
                  <span className="sm:hidden">{resultAway.shortName}</span>
                  <span className="hidden sm:inline">{resultAway.name}</span>
                </div>
                <div className="truncate text-[10px] tabular-nums text-[#9EB2C9] sm:text-[11px]">
                  {liveSim.snapshot.awayShots} ch · {100 - liveHomePossPct}%
                </div>
              </div>
              <ClubCrest
                shortName={resultAway.shortName}
                colors={resultAway.colors}
                pattern={resultAway.badgePattern}
                tier={resultAway.tier}
                size="sm"
              />
            </div>
          </div>

          {/* Barra de Transmissão Ao Vivo (Narração 5 Vozes + Telemetria de Torcida) */}
          {(broadcastSubtitle || broadcastCrowd) && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#141816]/95 px-3 py-1.5 text-xs">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {broadcastSubtitle ? (
                  <>
                    <span className="shrink-0 bg-[#22C55E]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4ADE80]">
                      {resolveVoiceRoleBadge(broadcastSubtitle.voiceRole)}
                    </span>
                    <span className="shrink-0 font-bold text-[#E9EBE7]">
                      {broadcastSubtitle.speakerName}:
                    </span>
                    <span className="truncate text-[#C9D2CC]">
                      {broadcastSubtitle.text}
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-[#9EB2C9]">
                    Cabine de transmissão conectada — aguardando o próximo lance.
                  </span>
                )}
              </div>
              {broadcastCrowd && (
                <div className="flex shrink-0 items-center gap-2 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[#9EB2C9]">
                  <span className="hidden md:inline text-[#E9EBE7]/85">
                    {broadcastCrowd.arquibancadaGrito
                      ? `"${broadcastCrowd.arquibancadaGrito}"`
                      : broadcastCrowd.estadoDominante}
                  </span>
                  <span className="border-l border-white/15 pl-2 text-[#F59E0B]">
                    {broadcastCrowd.decibeisEstimados} dB
                  </span>
                </div>
              )}
            </div>
          )}

              {liveSim.pendingAlert && (
                <div
                  role="alert"
                  className="live-match-alert mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-xs font-bold"
                  style={{
                    borderColor: 'rgba(214,102,102,0.55)',
                    backgroundColor: 'rgba(155,28,28,0.28)',
                    color: '#FECACA',
                  }}
                >
                  <span>{liveSim.pendingAlert}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setLiveSim((prev) => (prev ? { ...prev, paused: false, pendingAlert: null } : null))
                    }
                    className="btn-action min-h-[40px] rounded-[var(--radius-control)] px-3 py-1 text-[11px] font-bold sm:min-h-0"
                  >
                    Ciente · Retomar
                  </button>
                </div>
              )}

              <div className="live-match-controls mt-2.5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between [@media(max-height:540px)]:mt-1.5 [@media(max-height:540px)]:flex-row [@media(max-height:540px)]:items-center [@media(max-height:540px)]:gap-1.5">
                <div className="live-match-speeds flex flex-wrap gap-1.5 text-xs [@media(max-height:540px)]:gap-1">
                  <div className="live-match-playback contents">
                  <button
                    type="button"
                    aria-pressed={liveSim.paused}
                    onClick={() =>
                      setLiveSim((prev) =>
                        prev ? { ...prev, paused: !prev.paused, pendingAlert: null } : null
                      )
                    }
                    className="stadium-panel-alt focus-ring inline-flex min-h-[40px] items-center justify-center gap-1 rounded-[var(--radius-control)] px-3 py-1.5 font-bold sm:min-h-0 [@media(max-height:540px)]:min-h-[36px] [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1"
                  >
                    {liveSim.paused ? (
                      <>
                        <PlayArrowIcon className="h-3.5 w-3.5" filled aria-hidden="true" />
                        <span>Retomar</span>
                      </>
                    ) : (
                      <>
                        <PauseBarsIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pausar</span>
                      </>
                    )}
                  </button>
                  {(['1x', '2x', '4x', '8x'] as const).map(renderSpeedButton)}
                  </div>
                  <div className="live-match-modes contents">
                    {(['highlights', 'summary'] as const).map(renderSpeedButton)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSkipLive}
                  className="btn-danger focus-ring inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-4 py-2 text-xs font-bold sm:min-h-0 sm:w-auto [@media(max-height:540px)]:min-h-[36px] [@media(max-height:540px)]:w-auto [@media(max-height:540px)]:px-3 [@media(max-height:540px)]:py-1"
                >
                  <AdvancePlayIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ir até o fim (90&apos;)</span>
                </button>
              </div>
              <p className="mt-1.5 text-[11px] sm:hidden pointer-coarse:hidden" style={{ color: 'var(--color-text-secondary)' }}>
                Espaço pausa ou retoma a partida.
              </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left 8 Cols: Animated 2D Pitch or Live 3D Stadium + Momentum + Touchline Shouts */}
            <div className="live-match-main space-y-3.5 lg:col-span-8">
              {(pitchViewMode === '2d' || settings.economyMode) && (
              <div className="stadium-panel-alt flex flex-col gap-2.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                    Visual da partida
                  </div>
                  <div className="text-[11px] text-[#E2E8F0]">
                    Ajusta só a apresentação; a simulação não muda.
                  </div>
                </div>
                <div role="group" aria-label="Perfil visual da partida" className="flex flex-wrap gap-1.5">
                  {([
                    ['compact', 'Compacto'],
                    ['broadcast', 'Transmissão'],
                    ['cinematic', 'Cinemático'],
                    ['tactical', 'Tático'],
                  ] as const).map(([profile, label]) => (
                    <button
                      key={profile}
                      type="button"
                      aria-pressed={pitchViewMode === '2d' && matchVisualProfile === profile}
                      onClick={() => {
                        setMatchVisualProfile(profile);
                        setPitchViewMode('2d');
                      }}
                      className={`focus-ring min-h-9 rounded-[var(--radius-control)] border px-2.5 text-[10px] font-bold uppercase ${
                        pitchViewMode === '2d' && matchVisualProfile === profile
                          ? 'border-[#A9C7FF] bg-[#222623] text-white'
                          : 'border-white/15 bg-[#151816]/85 text-[#D8DDD9] hover:border-white/30'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={pitchViewMode === '3d' && !settings.economyMode}
                    disabled={settings.economyMode}
                    title={
                      settings.economyMode
                        ? 'Desativado automaticamente no Modo Econômico'
                        : 'Alternar entre campo tático 2D e Estádio 3D ao vivo'
                    }
                    onClick={() => setPitchViewMode((prev) => (prev === '3d' ? '2d' : '3d'))}
                    className={`focus-ring min-h-9 rounded-[var(--radius-control)] border px-2.5 text-[10px] font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      pitchViewMode === '3d' && !settings.economyMode
                        ? 'border-[#4ADE80]/70 bg-[#16231C] text-[#4ADE80]'
                        : 'border-white/15 bg-[#151816]/85 text-[#D8DDD9] hover:border-white/30'
                    }`}
                  >
                    Estádio 3D
                  </button>
                </div>
                {(settings.economyMode || settings.reduceMotion || prefersReducedMotion) && (
                  <span role="status" className="text-[10px] font-semibold text-[#FFC53D]">
                    {settings.economyMode
                      ? 'Modo econômico: renderização Compacta.'
                      : 'Movimento reduzido ativo.'}
                  </span>
                )}
              </div>
              )}
              <div ref={livePitchRef} className="live-match-pitch relative isolate overflow-hidden rounded-[6px]">
                {pitchViewMode === '3d' && !settings.economyMode ? (
                  <React.Suspense
                    fallback={
                      <div className="flex h-[min(46vh,420px)] min-h-[280px] items-center justify-center rounded-[var(--radius-card)] border border-white/15 bg-[#0A0F14] text-xs font-semibold text-[#D8DDD9]">
                        Carregando Estádio 3D ao vivo...
                      </div>
                    }
                  >
                    <LazyLiveMatchStadium3D
                      homeClub={{
                        id: resultHome.id,
                        name: resultHome.name,
                        shortName: resultHome.shortName,
                        stadiumName: getDisplayStadiumName(resultHome),
                        stadiumCapacity: resultHome.stadiumCapacity,
                        colors: resultHome.colors,
                      }}
                      awayClub={{
                        name: resultAway.name,
                        shortName: resultAway.shortName,
                        colors: resultAway.colors,
                      }}
                      snapshot={liveSim.snapshot}
                      minute={liveSim.minute}
                      latestEvent={latestEvent}
                      activeShoutLabel={
                        TOUCHLINE_SHOUTS.find((shout) => shout.id === liveSim.snapshot.activeShoutId)?.shortLabel ?? null
                      }
                      economyMode={settings.economyMode}
                      reduceMotion={settings.reduceMotion || prefersReducedMotion}
                    />
                  </React.Suspense>
                ) : (
                  <LiveMatchPitch
                    snapshot={liveSim.snapshot}
                    minute={liveSim.minute}
                    latestEvent={latestEvent}
                    presentationProfile={matchVisualProfile}
                    matchSpeed={liveSim.speed}
                    economyMode={settings.economyMode}
                    reduceMotion={settings.reduceMotion}
                    prefersReducedMotion={prefersReducedMotion}
                    activeShoutLabel={
                      TOUCHLINE_SHOUTS.find((shout) => shout.id === liveSim.snapshot.activeShoutId)?.shortLabel ?? null
                    }
                    onSelectPlayerToken={(playerId, isUserSide) => {
                      if (isUserSide) {
                        setLiveSubOutId(playerId);
                        setBroadcastTab('subs');
                      }
                    }}
                  />
                )}
                {activeEntrance3D && (
                  <React.Suspense
                    fallback={
                      <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 text-xs font-semibold text-white">
                        Preparando mosaico da arquibancada...
                      </div>
                    }
                  >
                    <LazyMatchEntrance3DStage
                      entrance={activeEntrance3D}
                      onFinish={() => {
                        setActiveEntrance3D(null);
                        if (settings.soundEnabled) {
                          triggerCrowdTensionSafe(0.45);
                        }
                      }}
                    />
                  </React.Suspense>
                )}
                {active3DHighlight && !activeEntrance3D && (
                  <React.Suspense
                    fallback={
                      <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 text-xs font-semibold text-white">
                        Carregando replay 3D do lance...
                      </div>
                    }
                  >
                    <LazyMatchHighlight3DStage
                      highlight={active3DHighlight}
                      onFinish={() => setActive3DHighlight(null)}
                    />
                  </React.Suspense>
                )}
              </div>

              {/* Painel Tático de Transmissão (Soccer Manager 2027 Broadcast Telemetry + Auxiliar Técnico) */}
              {(() => {
                const assistantTip = buildAssistantLiveTip(
                  liveSim.snapshot,
                  liveSim.minute,
                  liveHomePossPct,
                  userClub.id
                );
                const homeRingColor = resultHome.colors.primary;
                const awayRingColor =
                  resultAway.colors.primary.toLowerCase() === resultHome.colors.primary.toLowerCase()
                    ? '#6CC4F5'
                    : resultAway.colors.primary;

                return (
                  <div
                    aria-label="Painel Tático de Transmissão"
                    className="grid grid-cols-1 gap-3 rounded-[6px] border border-white/12 p-3.5 md:grid-cols-12"
                    style={{ backgroundColor: 'rgba(17, 20, 18, 0.94)' }}
                  >
                    {/* Bloco Esquerdo: Posse de Bola + 4 Anéis Circulares SVG */}
                    <div className="space-y-3 md:col-span-7 md:border-r md:border-white/10 md:pr-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#9EB2C9]">
                          Estatísticas ao Vivo
                        </span>
                        <div className="flex items-center gap-2.5 text-[10px] font-bold">
                          <span className="inline-flex items-center gap-1 text-[#F1F5F9]">
                            <span
                              className="inline-block h-2.5 w-[3px] rounded-[1px]"
                              style={{ backgroundColor: homeRingColor }}
                            />
                            {resultHome.shortName}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
                            <span
                              className="inline-block h-2.5 w-[3px] rounded-[1px]"
                              style={{ backgroundColor: awayRingColor }}
                            />
                            {resultAway.shortName}
                          </span>
                        </div>
                      </div>

                      {/* Barra de Posse de Bola */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                          <span className="text-white">{liveHomePossPct}%</span>
                          <span className="text-[10px] uppercase tracking-wider text-[#9EB2C9]">
                            Posse de Bola
                          </span>
                          <span className="text-[#CBD5E1]">{100 - liveHomePossPct}%</span>
                        </div>
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full transition-all duration-300"
                            style={{ width: `${liveHomePossPct}%`, backgroundColor: homeRingColor }}
                          />
                          <div className="h-full w-[2px] shrink-0 bg-[#111412]" />
                          <div
                            className="h-full transition-all duration-300"
                            style={{ width: `${100 - liveHomePossPct}%`, backgroundColor: awayRingColor }}
                          />
                        </div>
                      </div>

                      {/* 4 Anéis Circulares SVG */}
                      <div className="grid grid-cols-4 gap-2 pt-0.5">
                        <BroadcastStatRing
                          label="Chutes"
                          homeValue={liveSim.snapshot.homeShots}
                          awayValue={liveSim.snapshot.awayShots}
                          homeColor={homeRingColor}
                          awayColor={awayRingColor}
                        />
                        <BroadcastStatRing
                          label="No Alvo"
                          homeValue={liveSim.snapshot.homeShotsOnTarget}
                          awayValue={liveSim.snapshot.awayShotsOnTarget}
                          homeColor={homeRingColor}
                          awayColor={awayRingColor}
                        />
                        <BroadcastStatRing
                          label="Escanteios"
                          homeValue={liveSim.snapshot.homeCorners}
                          awayValue={liveSim.snapshot.awayCorners}
                          homeColor={homeRingColor}
                          awayColor={awayRingColor}
                        />
                        <BroadcastStatRing
                          label="Faltas"
                          homeValue={liveSim.snapshot.homeFouls}
                          awayValue={liveSim.snapshot.awayFouls}
                          homeColor={homeRingColor}
                          awayColor={awayRingColor}
                        />
                      </div>
                    </div>

                    {/* Bloco Direito: Card do Auxiliar Técnico com Dicas Táticas ao Vivo */}
                    <div className="flex flex-col justify-between gap-2.5 md:col-span-5">
                      <div className="flex items-start gap-2.5">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border bg-[#1D201E]/90"
                          style={{ borderColor: `${assistantTip.tagColor}40` }}
                          aria-hidden="true"
                        >
                          <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none">
                            <rect
                              x="4"
                              y="3"
                              width="20"
                              height="22"
                              rx="3"
                              stroke={assistantTip.tagColor}
                              strokeWidth="1.6"
                              strokeOpacity="0.9"
                            />
                            <line
                              x1="9"
                              y1="3"
                              x2="19"
                              y2="3"
                              stroke="#FFFFFF"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <circle cx="9.5" cy="11" r="1.6" fill={assistantTip.tagColor} />
                            <circle cx="18.5" cy="11" r="1.6" fill="#FFFFFF" fillOpacity="0.85" />
                            <circle cx="14" cy="18.5" r="1.6" fill={assistantTip.tagColor} />
                            <path
                              d="M11 12.2 L13.2 16.5 M17 12.2 L14.8 16.5"
                              stroke="#FFFFFF"
                              strokeWidth="1.2"
                              strokeOpacity="0.55"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white">
                              Auxiliar Técnico
                            </span>
                            <span
                              className="rounded-[var(--radius-control)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                              style={{
                                backgroundColor: 'rgba(255,255,255,0.06)',
                                color: assistantTip.tagColor,
                                border: `1px solid ${assistantTip.tagColor}40`,
                              }}
                            >
                              {assistantTip.tag}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-snug text-[#E2E8F0]">
                            &ldquo;{assistantTip.message}&rdquo;
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] tabular-nums text-[#9EB2C9]">
                        <span>{assistantTip.telemetry}</span>
                        <span className="font-semibold text-[#6CC4F5]">{liveSim.minute}&apos;</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* PLACARES DA RODADA (CM16 + Brasfoot Live Round Scores & Live Table Shift) */}
              {liveOtherScoresDetails.length > 0 && (
                <div
                  aria-label="Placares da Rodada ao Vivo"
                  className="rounded-[5px] border border-white/15 bg-[#151816]/95 px-3 py-2"
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-[#FFC53D]">
                      Placares da Rodada · {getCompLabel(liveSim.fixture.competitionId)} R{liveSim.fixture.round}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      {userLiveTableSummary && (
                        <button
                          type="button"
                          onClick={() => setBroadcastTab('tabela')}
                          className="focus-ring rounded-[var(--radius-control)] border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-bold text-[#E2E8F0] hover:bg-white/10"
                        >
                          Tabela: {userLiveTableSummary.rank}º{' '}
                          {userLiveTableSummary.rankDelta > 0
                            ? `▲+${userLiveTableSummary.rankDelta}`
                            : userLiveTableSummary.rankDelta < 0
                              ? `▼${userLiveTableSummary.rankDelta}`
                              : '·'}{' '}
                          {userLiveTableSummary.zoneLabel}
                        </button>
                      )}
                      <span className="text-[#9EB2C9]">
                        AO VIVO {liveSim.minute}&apos;
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums sm:grid-cols-3">
                    {liveOtherScoresDetails.map((score) => {
                      const h = clubById.get(score.homeClubId);
                      const a = clubById.get(score.awayClubId);
                      if (!h || !a) return null;
                      const isGoalFlash = score.recentGoalSide !== null;
                      return (
                        <div
                          key={score.fixtureId}
                          className="flex items-center justify-between gap-1 rounded bg-[#1D201E] px-2 py-1 border"
                          style={{
                            borderColor: isGoalFlash ? 'rgba(255,197,61,0.55)' : 'rgba(255,255,255,0.06)',
                          }}
                        >
                          <span className="flex min-w-0 items-center gap-1">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: h.colors.primary }}
                            />
                            <span className="truncate font-bold text-[#E2E8F0]">{h.shortName}</span>
                          </span>
                          <span className="shrink-0 rounded bg-black/50 px-1.5 py-0.5 font-extrabold tabular-nums" style={{ color: isGoalFlash ? '#22C55E' : '#FFC53D' }}>
                            {score.home}-{score.away}
                            {isGoalFlash ? ' !' : ''}
                          </span>
                          <span className="flex min-w-0 items-center justify-end gap-1">
                            <span className="truncate font-bold text-[#E2E8F0]">{a.shortName}</span>
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: a.colors.primary }}
                            />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Commentary Ticker */}
              <div
                className="rounded-[var(--radius-control)] px-3 py-2 text-center text-xs font-bold tabular-nums"
                style={{
                  backgroundColor:
                    latestEvent?.type === 'goal' || latestEvent?.type === 'penalty'
                      ? 'var(--color-confirm)'
                      : 'rgba(21,24,22,0.9)',
                  color: '#FFFFFF',
                }}
              >
                {latestEvent
                  ? `${latestEvent.minute}' — ${latestEvent.text}`
                  : 'Bola rolando! Clique em qualquer jogador seu no campo para preparar substituição.'}
              </div>

              {/* CM16 Touchline Shouts & Instant Live Tactical Switches */}
              {userLiveSide && (
                <div className="stadium-panel-alt space-y-2.5 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold uppercase text-[#6CC4F5]">
                      Beira de Campo · Instruções ao Vivo
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <label className="inline-flex items-center gap-1">
                        <span className="text-[#9EB2C9]">Esq:</span>
                        <select
                          aria-label="Formação ao vivo"
                          value={userLiveSide.tactics.formation}
                          onChange={(e) => handleLiveTacticPatch({ formation: e.target.value as FormationId })}
                          className="stadium-panel px-1.5 py-0.5 text-[11px] font-bold"
                        >
                          {LIVE_FORMATION_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-[#9EB2C9]">Ment:</span>
                        <select
                          aria-label="Mentalidade ao vivo"
                          value={userLiveSide.tactics.mentality}
                          onChange={(e) => handleLiveTacticPatch({ mentality: e.target.value as Mentality })}
                          className="stadium-panel px-1.5 py-0.5 text-[11px] font-bold"
                        >
                          <option value="defensiva">Defensiva</option>
                          <option value="equilibrada">Equilibrada</option>
                          <option value="ofensiva">Ofensiva</option>
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-[#9EB2C9]">Press:</span>
                        <select
                          aria-label="Pressão ao vivo"
                          value={userLiveSide.tactics.pressing}
                          onChange={(e) => handleLiveTacticPatch({ pressing: e.target.value as Pressing })}
                          className="stadium-panel px-1.5 py-0.5 text-[11px] font-bold"
                        >
                          <option value="baixo">Baixa</option>
                          <option value="medio">Média</option>
                          <option value="alto">Alta</option>
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-[#9EB2C9]">Linha:</span>
                        <select
                          aria-label="Linha defensiva ao vivo"
                          value={userLiveSide.tactics.defensiveLine}
                          onChange={(e) => handleLiveTacticPatch({ defensiveLine: e.target.value as DefensiveLine })}
                          className="stadium-panel px-1.5 py-0.5 text-[11px] font-bold"
                        >
                          <option value="baixa">Baixa</option>
                          <option value="media">Média</option>
                          <option value="alta">Alta</option>
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-[#9EB2C9]">Larg:</span>
                        <select
                          aria-label="Largura ao vivo"
                          value={userLiveSide.tactics.width ?? 'normal'}
                          onChange={(e) => handleLiveTacticPatch({ width: e.target.value as FieldWidth })}
                          className="stadium-panel px-1.5 py-0.5 text-[11px] font-bold"
                        >
                          <option value="fechada">Fechada</option>
                          <option value="normal">Normal</option>
                          <option value="aberta">Aberta</option>
                        </select>
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-[#9EB2C9]">Ritmo:</span>
                        <select
                          aria-label="Ritmo ao vivo"
                          value={userLiveSide.tactics.tempo}
                          onChange={(e) => handleLiveTacticPatch({ tempo: e.target.value as MatchTempo })}
                          className="stadium-panel px-1.5 py-0.5 text-[11px] font-bold"
                        >
                          <option value="lento">Cadenciado</option>
                          <option value="medio">Médio</option>
                          <option value="rapido">Acelerado</option>
                        </select>
                      </label>
                      {onUpdateOpponentInstruction && (() => {
                        const oppSide = liveSim.snapshot.homeClub.id === userClub.id ? liveSim.snapshot.awaySide : liveSim.snapshot.homeSide;
                        const oppOnPitch = oppSide.club.players.filter((p) => oppSide.onPitchIds.includes(p.id) && p.position !== 'GK');
                        const curInst = liveSim.snapshot.opponentInstruction;
                        return (
                          <label className="inline-flex items-center gap-1">
                            <span className="text-[#9EB2C9]">Marcar:</span>
                            <select
                              aria-label="Alvo de marcação ao vivo"
                              value={curInst?.markTargetPlayerId ?? ''}
                              onChange={(e) => {
                                const targetId = e.target.value || null;
                                handleLiveOpponentInstructionPatch(
                                  targetId
                                    ? {
                                        targetFixtureId: liveSim.fixture.id,
                                        markTargetPlayerId: targetId,
                                        targetPressing: curInst?.targetPressing ?? 'duro',
                                        blockFlank: curInst?.blockFlank ?? 'nenhum',
                                      }
                                    : null
                                );
                              }}
                              className="stadium-panel max-w-[130px] px-1.5 py-0.5 text-[11px] font-bold"
                            >
                              <option value="">Sem alvo fixo</option>
                              {oppOnPitch.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.position} {p.shortName} ({p.overall})
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      })()}
                      <button
                        type="button"
                        aria-pressed={pauseOnDecisiveMoments}
                        onClick={() => setPauseOnDecisiveMoments((p) => !p)}
                        className={`focus-ring rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          pauseOnDecisiveMoments
                            ? 'border-[#FFC53D]/60 bg-[#3B2A0C] text-[#FFC53D]'
                            : 'border-white/15 bg-[#151816]/80 text-[#A6ACA7]'
                        }`}
                      >
                        Pausa decisiva: {pauseOnDecisiveMoments ? 'Ativa' : 'Desligada'}
                      </button>
                    </div>
                  </div>

                  {userLiveSide.redCardedIds.size > 0 && (
                    <div
                      role="region"
                      aria-label="Reorganização após expulsão"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[#FFC53D]/40 bg-[#FFC53D]/10 px-2.5 py-2 text-[11px]"
                    >
                      <span className="font-bold text-[#FFC53D]">
                        Time com {Math.max(7, 11 - userLiveSide.redCardedIds.size)} em campo · Reorganizar agora:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRedCardReorg('fechar_linha')}
                          className="focus-ring min-h-[36px] rounded-[var(--radius-control)] border border-white/20 bg-[#151816] px-2.5 py-1 font-bold text-white hover:brightness-110 sm:min-h-0"
                        >
                          Fechar linha (5-4-1)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRedCardReorg('contra_ataque')}
                          className="focus-ring min-h-[36px] rounded-[var(--radius-control)] border border-white/20 bg-[#151816] px-2.5 py-1 font-bold text-[#6CC4F5] hover:brightness-110 sm:min-h-0"
                        >
                          Contra-ataque (4-4-2)
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                    {TOUCHLINE_SHOUTS.map((shout) => {
                      const active = liveSim.snapshot.activeShoutId === shout.id;
                      return (
                        <button
                          key={shout.id}
                          type="button"
                          title={shout.desc}
                          onClick={() => handleLiveShout(shout.id)}
                          className="focus-ring min-h-[40px] rounded-[var(--radius-control)] border px-2 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap sm:min-h-0 [@media(max-height:540px)]:min-h-[36px] [@media(max-height:540px)]:py-1"
                          style={
                            active
                              ? {
                                  backgroundColor: '#FFC53D',
                                  color: '#111412',
                                  borderColor: '#FFC53D',
                                }
                              : {
                                  backgroundColor: 'rgba(21,24,22,0.78)',
                                  borderColor: 'rgba(255,255,255,0.12)',
                                  color: '#E2E8F0',
                                }
                          }
                        >
                          {shout.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>

            {/* Right 4 Cols: CM16 Matchday Tabs (Lances, Números, Notas, Subs ao Vivo, Tabela ao Vivo) */}
            <aside className="stadium-panel-alt flex flex-col p-3 sm:p-3.5 lg:sticky lg:top-[15.5rem] lg:col-span-4 lg:self-start">
              <div role="tablist" aria-label="Abas do centro de jogo" className="grid grid-cols-5 gap-1 text-[11px]">
                {([
                  { id: 'geral', label: 'Lances' },
                  { id: 'subs', label: `Subs (${userLiveSide?.subsUsed ?? 0}/5)` },
                  { id: 'notas', label: 'Notas' },
                  { id: 'numeros', label: 'Números' },
                  { id: 'tabela', label: 'Tabela' },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={broadcastTab === tab.id}
                    onClick={() => setBroadcastTab(tab.id)}
                    className="focus-ring min-h-[44px] rounded-[var(--radius-control)] px-1.5 py-1.5 font-bold truncate sm:min-h-0"
                    style={
                      broadcastTab === tab.id
                        ? { backgroundColor: 'var(--color-info)', color: 'var(--color-on-info)' }
                        : { backgroundColor: 'rgba(21,24,22,0.72)', color: 'var(--color-text-secondary)' }
                    }
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 max-h-[540px] flex-1 overflow-y-auto text-xs">
                {broadcastTab === 'geral' && (
                  <div className="space-y-1.5">
                    {visibleEvents.length === 0 ? (
                      <p className="py-4 text-center text-[#9EB2C9]">Aguardando lances importantes...</p>
                    ) : (
                      [...visibleEvents].reverse().map((ev, i) => (
                        <div key={`${ev.minute}-${i}`} className="flex gap-2 border-b border-white/5 pb-1.5">
                          <span className="w-7 shrink-0 font-bold tabular-nums text-[#FFC53D]">
                            {ev.minute}&apos;
                          </span>
                          <span
                            style={
                              ev.type === 'goal' || ev.type === 'penalty'
                                ? { fontWeight: 700, color: '#4ADE80' }
                                : ev.type === 'red'
                                  ? { fontWeight: 700, color: '#F87171' }
                                  : undefined
                            }
                          >
                            {ev.text}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {broadcastTab === 'subs' && userLiveSide && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px] tabular-nums text-[#9EB2C9]">
                      <span>Trocas: <strong className="text-white">{userLiveSide.subsUsed}/{userLiveSide.maxSubs}</strong></span>
                      <span>Paradas: <strong className="text-white">{userLiveSide.subStopsUsed}/{userLiveSide.maxSubStops}</strong></span>
                    </div>

                    <label className="block">
                      <span className="text-[11px] text-[#9EB2C9]">Sai (Em campo · Fôlego · Nota)</span>
                      <select
                        aria-label="Jogador que sai na substituição ao vivo"
                        value={liveSubOutId}
                        onChange={(e) => setLiveSubOutId(e.target.value)}
                        className="stadium-panel mt-1 w-full px-2 py-1.5 text-xs"
                      >
                        {userLiveSide.onPitchIds
                          .filter((id) => !userLiveSide.redCardedIds.has(id))
                          .map((id) => {
                            const p = userPMap.get(id);
                            if (!p) return null;
                            const stam = Math.round(userLiveSide.staminaById[id] ?? 80);
                            const r = liveSim.snapshot.liveRatings?.[id] ?? 6.5;
                            return (
                              <option key={id} value={id}>
                                {POSITION_LABEL_PT[p.position]} · {p.shortName} ({stam}% · {r.toFixed(1)})
                              </option>
                            );
                          })}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-[11px] text-[#9EB2C9]">Entra (Banco de Reservas)</span>
                      <select
                        aria-label="Jogador que entra na substituição ao vivo"
                        value={liveSubInId}
                        onChange={(e) => setLiveSubInId(e.target.value)}
                        className="stadium-panel mt-1 w-full px-2 py-1.5 text-xs"
                      >
                        {userLiveSide.benchIds.map((id) => {
                          const p = userPMap.get(id);
                          if (!p) return null;
                          return (
                            <option key={id} value={id}>
                              {POSITION_LABEL_PT[p.position]} · {p.shortName} (GER {p.overall})
                            </option>
                          );
                        })}
                      </select>
                    </label>

                    {(() => {
                      const liveValidation =
                        liveSubOutId && liveSubInId
                          ? validateLiveSubstitution(liveSim.snapshot, liveSubOutId, liveSubInId, false)
                          : null;
                      return (
                        <>
                          {liveValidation && (liveValidation.error || liveValidation.warnings.length > 0) && (
                            <div
                              className="rounded border px-2.5 py-1.5 text-[11px] font-semibold"
                              style={
                                liveValidation.error
                                  ? { borderColor: 'rgba(239,68,68,0.45)', backgroundColor: 'rgba(153,27,27,0.22)', color: '#FCA5A5' }
                                  : { borderColor: 'rgba(255,197,61,0.45)', backgroundColor: 'rgba(146,64,14,0.22)', color: '#FDE68A' }
                              }
                            >
                              {liveValidation.error ?? liveValidation.warnings[0]}
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={
                              !liveSubOutId ||
                              !liveSubInId ||
                              Boolean(liveValidation && !liveValidation.valid)
                            }
                            onClick={handleExecuteLiveSub}
                            className="btn-confirm focus-ring inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] px-3 py-2 text-xs font-bold disabled:opacity-45"
                          >
                            <RefreshCycleIcon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Executar Substituição Agora</span>
                          </button>

                          {liveSubFeedback && (
                            <div className="rounded bg-[#151816] px-2.5 py-1.5 text-[11px] font-semibold text-[#6CC4F5]">
                              {liveSubFeedback}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                {broadcastTab === 'notas' && userLiveSide && (
                  <div className="space-y-1 text-[11px] tabular-nums">
                    <div className="mb-1 text-[11px] font-bold uppercase text-[#6CC4F5]">
                      {userClub.name} · Em Campo
                    </div>
                    {userLiveSide.onPitchIds.map((id) => {
                      const p = userPMap.get(id);
                      if (!p) return null;
                      const stam = Math.round(userLiveSide.staminaById[id] ?? 80);
                      const rating = liveSim.snapshot.liveRatings?.[id] ?? 6.5;
                      return (
                        <div key={id} className="flex items-center justify-between border-b border-white/5 py-1">
                          <span className="truncate">
                            <strong className="mr-1.5 text-[#9EB2C9]">{POSITION_LABEL_PT[p.position]}</strong>
                            {p.shortName}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            <span style={{ color: stam < 62 ? '#FFC53D' : '#9EB2C9' }}>{stam}%</span>
                            <strong style={{ color: rating >= 7.2 ? '#4ADE80' : rating < 6.0 ? '#F87171' : '#FFFFFF' }}>
                              {rating.toFixed(1)}
                            </strong>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {broadcastTab === 'numeros' && (
                  <div className="space-y-2.5 text-xs tabular-nums">
                    {([
                      { label: 'Posse', h: `${liveHomePossPct}%`, a: `${100 - liveHomePossPct}%` },
                      { label: 'xG', h: liveSim.snapshot.homeXG.toFixed(2), a: liveSim.snapshot.awayXG.toFixed(2) },
                      { label: 'Finalizações', h: liveSim.snapshot.homeShots, a: liveSim.snapshot.awayShots },
                      { label: 'No Alvo', h: liveSim.snapshot.homeShotsOnTarget, a: liveSim.snapshot.awayShotsOnTarget },
                      { label: 'Escanteios', h: liveSim.snapshot.homeCorners, a: liveSim.snapshot.awayCorners },
                      { label: 'Faltas', h: liveSim.snapshot.homeFouls, a: liveSim.snapshot.awayFouls },
                    ]).map((row) => (
                      <div key={row.label} className="grid grid-cols-3 items-center border-b border-white/5 pb-1.5 text-center">
                        <span className="font-bold text-white">{row.h}</span>
                        <span className="text-[11px] text-[#9EB2C9]">{row.label}</span>
                        <span className="font-bold text-white">{row.a}</span>
                      </div>
                    ))}
                  </div>
                )}

                {broadcastTab === 'tabela' && (
                  <div className="space-y-1 text-[11px] tabular-nums">
                    <div className="mb-1 text-[11px] font-bold uppercase text-[#FFC53D]">
                      Tabela em Tempo Real (Com Placar Atual)
                    </div>
                    {liveStandingsRows.slice(0, 12).map((row) => {
                      const isUser = row.clubId === userClub.id;
                      const isOpp = row.clubId === resultHome.id || row.clubId === resultAway.id;
                      return (
                        <div
                          key={row.clubId}
                          className="flex items-center justify-between rounded px-1.5 py-1"
                          style={
                            isUser
                              ? { backgroundColor: 'rgba(108,196,245,0.2)', fontWeight: 700 }
                              : isOpp
                                ? { backgroundColor: 'rgba(255,197,61,0.12)' }
                                : undefined
                          }
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <span className="w-5 text-[#9EB2C9]">{row.rank}º</span>
                            <span className="truncate">{row.shortName}</span>
                            {row.rankDelta > 0 && <span className="text-[#4ADE80]">▲{row.rankDelta}</span>}
                            {row.rankDelta < 0 && <span className="text-[#F87171]">▼{Math.abs(row.rankDelta)}</span>}
                          </span>
                          <span>
                            <strong>{row.points}</strong> pts · SG {row.goalDiff >= 0 ? `+${row.goalDiff}` : row.goalDiff}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </section>
        )
      ) : activeMatch && activeHome && activeAway && !state.seasonFinished ? (() => {
        const briefing = computePreMatchBriefing(state, activeMatch);
        const oppClub = activeHome.id === userClub.id ? activeAway : activeHome;
        const standings = computeStandings(
          state.clubs,
          state.fixtures,
          activeMatch.competitionId ?? state.leagueId,
          state.competitions
        );
        const scout = buildOppositionScoutReport(userClub, oppClub, standings);
        const stadiumName = getDisplayStadiumName(activeHome, state.currentDay);

        return (
        <section
          aria-label="Vestíbulo pré-jogo"
          className="p-surface-hero p-3.5 sm:p-5 [@media(max-height:540px)]:p-3"
        >
          {/* Ato 1 · Camada 1: Competição completa sem truncar + Pílulas de Clima e Importância */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.07] pb-2.5 sm:pb-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusPill tone={matchToday ? 'positive' : 'club'} size="xs" dot>
                  {matchToday ? 'Dia de Jogo' : 'Próximo Confronto'}
                </StatusPill>
                <StatusPill tone="club" size="xs">
                  {narrative.nextMatch.stakesLabel}
                </StatusPill>
                <StatusPill tone="info" size="xs" dot>
                  {briefing.weatherLabel} · {briefing.pitchLabel}
                </StatusPill>
              </div>
              <h1 className="mt-1.5 font-display text-lg font-bold uppercase leading-tight tracking-[0.02em] text-white sm:text-2xl">
                {getFullCompLabel(activeMatch.competitionId)} ·{' '}
                {activeMatch.stageLabel ?? `Rodada ${activeMatch.round}`}
              </h1>
            </div>

            <div className="flex shrink-0 flex-col items-start text-[11px] tabular-nums text-[var(--color-text-secondary)] sm:items-end sm:text-xs">
              <span className="font-semibold text-white">
                {formatCareerDate(activeMatch.day, state.seasonYear)}
              </span>
              {!matchToday && (
                <span>Hoje: {formatCareerDate(state.currentDay, state.seasonYear)}</span>
              )}
            </div>
          </div>

          {/* Escudos frente a frente + Estádio com Naming Rights */}
          <div className="p-surface-elevated mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 p-3 sm:mt-3.5 sm:grid-cols-3 sm:gap-4 sm:p-4">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <div className="hero-crest-slot shrink-0">
                <ClubCrest
                  shortName={activeHome.shortName}
                  colors={activeHome.colors}
                  pattern={activeHome.badgePattern}
                  shape={activeHome.badgeShape}
                  tier={activeHome.tier}
                  reputation={activeHome.reputation}
                  size="md"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {activeHome.id === userClub.id ? 'Seu Clube · Casa' : 'Mandante'}
                </div>
                <div className="font-display text-base font-bold uppercase leading-tight text-white sm:text-xl">
                  {activeHome.name}
                </div>
                <div className="text-[11px] font-semibold tabular-nums text-[var(--color-text-secondary)] sm:text-xs">
                  {activeHome.formation}
                </div>
              </div>
            </div>

            <div className="px-1 text-center text-[11px] sm:px-2 sm:text-xs">
              <div className="font-display text-xl font-bold tracking-wider text-white sm:text-2xl">
                VS
              </div>
              <div className="mt-0.5 font-medium text-[var(--color-text-secondary)]">
                {stadiumName}
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-2 text-right sm:gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {activeAway.id === userClub.id ? 'Seu Clube · Fora' : 'Visitante'}
                </div>
                <div className="font-display text-base font-bold uppercase leading-tight text-white sm:text-xl">
                  {activeAway.name}
                </div>
                <div className="text-[11px] font-semibold tabular-nums text-[var(--color-text-secondary)] sm:text-xs">
                  {activeAway.formation}
                </div>
              </div>
              <div className="hero-crest-slot shrink-0">
                <ClubCrest
                  shortName={activeAway.shortName}
                  colors={activeAway.colors}
                  pattern={activeAway.badgePattern}
                  shape={activeAway.badgeShape}
                  tier={activeAway.tier}
                  reputation={activeAway.reputation}
                  size="md"
                />
              </div>
            </div>
          </div>

          {/* História do Confronto */}
          <div
            aria-label="História do confronto"
            className="mt-3 flex items-start gap-2.5 rounded-[10px] border border-white/[0.07] bg-black/25 px-3 py-2.5 sm:px-3.5"
            style={{ borderLeftWidth: '3px', borderLeftColor: 'var(--club-primary)' }}
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold leading-snug text-white sm:text-sm">
                {narrative.nextMatch.headline}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--color-text-secondary)] sm:text-xs">
                {narrative.nextMatch.opponentSummary}
              </p>
            </div>
          </div>

          {/* Ato 1 · Camada 2: Seletor limpo de ritmo + CTA protagonista imediatamente acima da dobra */}
          <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            {matchToday ? (
              <>
                <div
                  role="group"
                  aria-label="Ritmo da transmissão"
                  className="p-surface-elevated grid w-full grid-cols-4 gap-1 p-1 sm:inline-flex sm:w-auto"
                >
                  {(
                    [
                      { id: '1x', label: 'Ao Vivo' },
                      { id: 'highlights', label: 'Destaques' },
                      { id: 'summary', label: 'Resumo' },
                      { id: 'instant', label: 'Instantâneo' },
                    ] as const
                  ).map((opt) => {
                    const active = preMatchPace === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPreMatchPace(opt.id)}
                        className={`p-interactive focus-ring min-h-[38px] rounded-[7px] border px-2 py-1.5 text-[11px] font-bold transition-colors sm:min-h-[34px] sm:px-3 sm:text-xs ${
                          active
                            ? 'p-selected text-white'
                            : 'border-transparent text-[var(--color-text-secondary)] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <StateButton
                  variant="match"
                  size="md"
                  disabled={isStartingSim}
                  onClick={() => startLiveMatch(preMatchPace)}
                  icon={<PlayArrowIcon className="h-4 w-4" filled aria-hidden="true" />}
                  className="min-h-[44px] w-full px-5 font-display text-base font-bold uppercase tracking-[0.06em] shadow-[0_8px_24px_rgba(34,197,94,0.34)] sm:min-h-[42px] sm:w-auto"
                >
                  ENTRAR EM CAMPO ›
                </StateButton>
              </>
            ) : (
              <div className="flex w-full flex-wrap items-center gap-2 sm:gap-2.5">
                <StateButton
                  variant="action"
                  size="md"
                  onClick={onAdvanceDay}
                  className="min-h-[42px] sm:min-h-[38px]"
                >
                  +1 dia
                </StateButton>
                {onAdvanceToNextEvent && (
                  <StateButton
                    variant="ghost"
                    size="md"
                    onClick={onAdvanceToNextEvent}
                    className="min-h-[42px] text-[#6CC4F5] sm:min-h-[38px]"
                  >
                    Próximo evento
                  </StateButton>
                )}
                <StateButton
                  variant="match"
                  size="md"
                  onClick={onAdvanceToMatchday}
                  icon={<CalendarMatchIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                  className="min-h-[42px] flex-1 sm:ml-auto sm:min-h-[38px] sm:flex-initial"
                >
                  Até o jogo ({formatCareerDate(activeMatch.day, state.seasonYear)}) ›
                </StateButton>
              </div>
            )}
          </div>

          {/* Ato 1 · Camada 3: Análise Pré-Jogo e Marcação Individual (1 clique) */}
          <DeepAnalysisSection
            title="Análise Pré-Jogo e Marcação Individual"
            summary={`${scout.opponentShort} (${scout.opponentFormation}) · Sugestão: ${scout.counterRecommendation.headline.replace(/\s*&\s*/g, ' e ')}`}
            defaultOpen={false}
            className="mt-3.5"
          >
            <div className="space-y-2.5 text-xs sm:space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-2.5">
                <div className="stadium-panel-alt p-2.5 sm:p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6CC4F5]">
                    Clima e Importância
                  </div>
                  <div className="mt-1 font-semibold">{briefing.importanceLabel}</div>
                  <div className="mt-0.5 text-[11px] text-[#9EB2C9]">
                    {briefing.weatherLabel} · {briefing.pitchLabel}
                  </div>
                </div>
                <div className="stadium-panel-alt p-2.5 sm:p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#FFC53D]">
                    Dossiê do Olheiro · {scout.opponentShort} ({scout.opponentRank}º · {scout.opponentFormation})
                  </div>
                  <div className="mt-1 font-semibold">{scout.strengths[0]}</div>
                  <div className="mt-0.5 text-[11px] text-[#9EB2C9]">
                    Ponto fraco: {scout.weaknesses[0]}
                  </div>
                </div>
                <div className="stadium-panel-alt p-2.5 sm:p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#4ADE80]">
                    Contramedida Tática Sugerida
                  </div>
                  <div className="mt-1 font-semibold">
                    {scout.counterRecommendation.headline.replace(/\s*&\s*/g, ' e ')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#9EB2C9]">
                    {scout.counterRecommendation.detail.replace(/\s*&\s*/g, ' e ')}
                  </div>
                  {onApplyCounterTactic && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyCounterTactic({
                          tacticalStyle: scout.counterRecommendation.suggestedStyle,
                          mentality: scout.counterRecommendation.suggestedMentality,
                          pressing: scout.counterRecommendation.suggestedPressing,
                          width: scout.counterRecommendation.suggestedWidth,
                        });
                        setCounterAppliedMsg(
                          `Plano "${scout.counterRecommendation.headline.replace(/\s*&\s*/g, ' e ')}" aplicado!`
                        );
                      }}
                      className="focus-ring mt-1.5 inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1 text-xs font-bold leading-none text-[#A9C7FF] transition-colors hover:bg-white/[0.06] hover:text-white sm:mt-2 sm:min-h-0"
                    >
                      Aplicar contramedida agora →
                    </button>
                  )}
                  {counterAppliedMsg && (
                    <div className="mt-1 text-[10px] font-semibold text-[#4ADE80]">
                      {counterAppliedMsg}
                    </div>
                  )}
                </div>
              </div>

              {onUpdateOpponentInstruction && (
                <PreMatchDossierCard
                  userClub={userClub}
                  opponent={oppClub}
                  fixture={activeMatch}
                  allFixtures={state.fixtures}
                  instruction={state.opponentInstruction}
                  onUpdateInstruction={onUpdateOpponentInstruction}
                  onApplyCounterTactic={(patch) => {
                    onApplyCounterTactic?.({
                      mentality: patch.mentality,
                      pressing: patch.pressing,
                      defensiveLine: patch.defensiveLine,
                      tempo: patch.tempo,
                    });
                    onUpdateOpponentInstruction(patch.instruction);
                  }}
                />
              )}
            </div>
          </DeepAnalysisSection>
        </section>
        );
      })() : null}

      {!showResultFirst && resultCard}

      {/* Unified Multi-Competition Calendar & Friendly Scheduler (Camada 3 no Dia de Jogo para manter foco no Vestíbulo) */}
      {!liveSim && (
      <DeepAnalysisSection
        title={`Calendário da Temporada e Amistosos · ${userClub.shortName}`}
        summary="Marcar amistoso internacional ou consultar todas as rodadas"
        count={`${userCalendar.length} jogos`}
        defaultOpen={!nextFix}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.07] pb-3 sm:gap-3">
          <div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setCalendarFilter('all')}
                className="focus-ring min-h-[36px] rounded-[var(--radius-control)] px-2.5 py-1 font-bold sm:min-h-0"
                style={
                  calendarFilter === 'all'
                    ? { backgroundColor: 'var(--color-info)', color: 'var(--color-on-info)' }
                    : { backgroundColor: 'var(--color-panel-alt)', color: 'var(--color-text-secondary)' }
                }
              >
                Todas ({userCalendar.length})
              </button>
              {Array.from(
                new Set(userCalendar.map((f) => f.competitionId ?? state.leagueId))
              ).map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setCalendarFilter(cid)}
                  className="focus-ring min-h-[36px] rounded-[var(--radius-control)] px-2.5 py-1 font-bold sm:min-h-0"
                  style={
                    calendarFilter === cid
                      ? { backgroundColor: 'var(--color-info)', color: 'var(--color-on-info)' }
                      : { backgroundColor: 'var(--color-panel-alt)', color: 'var(--color-text-secondary)' }
                  }
                >
                  {getCompLabel(cid)}
                </button>
              ))}
            </div>
          </div>

          {!state.seasonFinished && (
            <div className="flex w-full flex-wrap items-center gap-2 text-xs sm:w-auto">
              <select
                aria-label="Adversário para amistoso"
                value={friendlyOppId}
                onChange={(e) => setFriendlyOppId(e.target.value)}
                className="stadium-panel-alt min-h-[40px] flex-1 px-2.5 py-1.5 text-xs sm:min-h-0 sm:flex-initial"
              >
                {state.clubs
                  .filter((c) => c.id !== userClub.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName} · {c.name}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const res = scheduleFriendlyMatch(state, friendlyOppId);
                  if (res.error) {
                    setFriendlyFeedback(res.error);
                  } else {
                    setFriendlyFeedback(
                      `Amistoso confirmado para ${formatCareerDate(res.fixture!.day, state.seasonYear)}!`
                    );
                    onCommitSimulatedState(res.state);
                  }
                }}
                className="stadium-panel-alt focus-ring min-h-[40px] rounded-[var(--radius-control)] px-3 py-1.5 font-bold hover:brightness-110 sm:min-h-0"
              >
                + Marcar Amistoso
              </button>
            </div>
          )}
        </div>

        {friendlyFeedback && (
          <div className="mt-2 text-xs font-medium" style={{ color: 'var(--color-info)' }}>
            {friendlyFeedback}
          </div>
        )}

        <div className="mt-3 grid max-h-96 grid-cols-1 gap-2 overflow-y-auto text-xs sm:grid-cols-2 lg:grid-cols-3">
          {userCalendar
            .filter(
              (f) => calendarFilter === 'all' || (f.competitionId ?? state.leagueId) === calendarFilter
            )
            .map((fix) => {
              const h = state.clubs.find((c) => c.id === fix.homeClubId);
              const a = state.clubs.find((c) => c.id === fix.awayClubId);
              const isNext = nextFix?.id === fix.id;
              return (
                <div
                  key={fix.id}
                  className="p-surface-elevated flex items-center justify-between gap-2 px-3 py-2"
                  style={isNext ? { borderColor: 'var(--color-info)' } : undefined}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-semibold tabular-nums" style={{ color: 'var(--color-info)' }}>
                      {getCompLabel(fix.competitionId)} · {fix.stageLabel ?? `R${fix.round}`}
                    </div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                      {formatCareerDate(fix.day, state.seasonYear)}
                    </div>
                    <div className="mt-1 flex min-w-0 items-center gap-1.5 font-semibold text-white">
                      {h && (
                        <ClubCrest
                          shortName={h.shortName}
                          colors={h.colors}
                          pattern={h.badgePattern}
                          shape={h.badgeShape}
                          tier={h.tier}
                          size="xs"
                        />
                      )}
                      <span className="truncate">{h?.shortName}</span>
                      <span className="text-[10px] text-[var(--color-text-secondary)]">x</span>
                      {a && (
                        <ClubCrest
                          shortName={a.shortName}
                          colors={a.colors}
                          pattern={a.badgePattern}
                          shape={a.badgeShape}
                          tier={a.tier}
                          size="xs"
                        />
                      )}
                      <span className="truncate">{a?.shortName}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs font-bold tabular-nums">
                    {fix.played ? (
                      <>
                        <div>{fix.homeGoals} - {fix.awayGoals}</div>
                        {fix.decidedByPenalties && (
                          <div className="text-[10px]" style={{ color: 'var(--color-action)' }}>
                            ({fix.penaltyHome}x{fix.penaltyAway} p)
                          </div>
                        )}
                      </>
                    ) : isNext ? (
                      'Próx.'
                    ) : (
                      '—'
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </DeepAnalysisSection>
      )}
    </div>
  );
}
