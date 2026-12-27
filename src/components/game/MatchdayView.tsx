import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  FastForward,
  Pause,
  Play,
  RefreshCw,
  SkipForward,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  advanceLiveMatchMinutes,
  applyHalftimeLockerRoomChoices,
  applyLiveSubstitution,
  applyLiveTacticalChange,
  applyLiveTouchlineShout,
  computeLiveStandingsSnapshot,
  computeStandings,
  createLiveMatchState,
  finalizeLiveMatch,
  type HalftimeTalkTone,
  type LiveHalftimeSnapshot,
} from '../../game/matchEngine';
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
  computePreMatchBriefing,
  filterMatchEventsByPresentation,
  resolveMatchPlaybackConfig,
  type MatchPlaybackSpeed,
} from '../../game/deepSystems';
import { playMatchEventSound } from '../../game/soundFx';
import type {
  FieldWidth,
  GameSettings,
  GameState,
  MatchEvent,
  MatchFixture,
  MatchTempo,
  Mentality,
  Pressing,
  ScreenId,
  TacticalStyle,
  TouchlineShoutId,
} from '../../game/types';
import type { MatchVisualProfile } from '../../game/matchPresentation/matchVisualSettings';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import { LiveMatchPitch } from './LiveMatchPitch';
import { MatchHighlight3DStage, type MatchHighlight3DData } from './MatchHighlight3DStage';

interface MatchdayViewProps {
  state: GameState;
  settings: GameSettings;
  onCommitSimulatedState: (next: GameState) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onNavigate: (screen: ScreenId) => void;
  onApplyCounterTactic?: (patch: {
    tacticalStyle?: TacticalStyle;
    mentality?: Mentality;
    pressing?: Pressing;
    width?: FieldWidth;
  }) => void;
}

type BroadcastTab = 'geral' | 'numeros' | 'notas' | 'subs' | 'tabela';

function getAiDifficultyMult(diff?: GameSettings['aiDifficulty']): number {
  if (diff === 'desafiadora') return 1.05;
  if (diff === 'lendaria') return 1.1;
  return 1.0;
}

function computeLiveOtherFixtureScore(
  fix: MatchFixture,
  minute: number,
  seed: number,
  homeRep: number,
  awayRep: number
): { home: number; away: number } {
  if (fix.played && fix.homeGoals !== null && fix.awayGoals !== null) {
    return { home: fix.homeGoals, away: fix.awayGoals };
  }
  let hash = seed ^ (fix.round * 31);
  for (let i = 0; i < fix.id.length; i += 1) {
    hash = ((hash << 5) - hash + fix.id.charCodeAt(i)) | 0;
  }
  const absHash = Math.abs(hash);
  const homeAdvantage = Math.max(-10, Math.min(14, homeRep - awayRep + 4));
  const homeTotal = (absHash % 4) + (homeAdvantage > 8 && absHash % 3 === 0 ? 1 : 0);
  const awayTotal = ((absHash >> 3) % 3) + (homeAdvantage < -6 && (absHash >> 2) % 2 === 0 ? 1 : 0);

  let hGoals = 0;
  for (let g = 0; g < Math.min(4, homeTotal); g += 1) {
    const goalMin = 9 + ((absHash + g * 29) % 78);
    if (minute >= goalMin) hGoals += 1;
  }
  let aGoals = 0;
  for (let g = 0; g < Math.min(3, awayTotal); g += 1) {
    const goalMin = 12 + (((absHash >> 2) + g * 31) % 76);
    if (minute >= goalMin) aGoals += 1;
  }
  return { home: hGoals, away: aGoals };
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

function buildAssistantLiveTip(
  snapshot: LiveHalftimeSnapshot,
  minute: number,
  homePossPct: number,
  userClubId: string
): { tag: string; tagColor: string; message: string; telemetry: string } {
  const isHome = snapshot.homeClub.id === userClubId;
  const userSide = isHome ? snapshot.homeSide : snapshot.awaySide;
  const oppSide = isHome ? snapshot.awaySide : snapshot.homeSide;
  const userClub = isHome ? snapshot.homeClub : snapshot.awayClub;

  const userGoals = isHome ? snapshot.homeGoals : snapshot.awayGoals;
  const oppGoals = isHome ? snapshot.awayGoals : snapshot.homeGoals;
  const goalDiff = userGoals - oppGoals;

  const userPoss = isHome ? homePossPct : 100 - homePossPct;
  const userShots = isHome ? snapshot.homeShots : snapshot.awayShots;
  const oppShots = isHome ? snapshot.awayShots : snapshot.homeShots;

  const activeOnPitch = userSide.onPitchIds.filter((id) => !userSide.redCardedIds.has(id));
  const avgStamina =
    activeOnPitch.length > 0
      ? Math.round(
          activeOnPitch.reduce((acc, id) => acc + (userSide.staminaById[id] ?? 80), 0) /
            activeOnPitch.length
        )
      : 80;

  let mostTiredName = '';
  let lowestStam = 101;
  for (const id of activeOnPitch) {
    const st = Math.round(userSide.staminaById[id] ?? 80);
    if (st < lowestStam) {
      lowestStam = st;
      mostTiredName = userClub.players.find((p) => p.id === id)?.shortName ?? '';
    }
  }

  const subsLeft = Math.max(0, userSide.maxSubs - userSide.subsUsed);
  const telemetry = `Fôlego médio ${avgStamina}% · ${subsLeft} ${subsLeft === 1 ? 'troca livre' : 'trocas livres'}`;

  if (userSide.redCardedIds.size > oppSide.redCardedIds.size) {
    return {
      tag: 'EXPULSÃO',
      tagColor: '#F87171',
      message: 'Com um a menos em campo, feche o meio-campo e explore a transição rápida pelos lados.',
      telemetry,
    };
  }

  if (oppSide.redCardedIds.size > userSide.redCardedIds.size) {
    return {
      tag: 'VANTAGEM NUMÉRICA',
      tagColor: '#4ADE80',
      message: 'Adversário com um a menos — acelere o ritmo e pressione alto para ampliar o placar.',
      telemetry,
    };
  }

  if (minute >= 55 && avgStamina < 68 && subsLeft > 0) {
    return {
      tag: 'ALERTA FÍSICO',
      tagColor: '#FFC53D',
      message:
        mostTiredName && lowestStam < 60
          ? `Fôlego caindo no 2º tempo (${mostTiredName} em ${lowestStam}%): hora de mexer no banco.`
          : 'Fôlego caindo no 2º tempo: hora de mexer no banco para recuperar intensidade.',
      telemetry,
    };
  }

  if (minute >= 16 && userPoss >= 56 && userShots <= Math.max(2, oppShots)) {
    return {
      tag: 'LEITURA TÁTICA',
      tagColor: '#6CC4F5',
      message: 'Estamos dominando a posse mas finalizando pouco — tente atacar mais direto.',
      telemetry,
    };
  }

  if (minute >= 65 && goalDiff < 0) {
    return {
      tag: 'REAÇÃO',
      tagColor: '#F87171',
      message: 'Placar adverso na reta final: suba a mentalidade para Ofensiva e pressione a saída.',
      telemetry,
    };
  }

  if (minute >= 72 && goalDiff > 0) {
    return {
      tag: 'GESTÃO',
      tagColor: '#4ADE80',
      message: 'Vantagem importante nos minutos finais: cadencie o ritmo e proteja a entrada da área.',
      telemetry,
    };
  }

  if (minute >= 20 && oppShots >= userShots + 4) {
    return {
      tag: 'DEFESA',
      tagColor: '#FFC53D',
      message: 'Adversário finalizando com facilidade — recue a linha de pressão e compacte o meio.',
      telemetry,
    };
  }

  if (goalDiff < 0 && minute >= 18) {
    return {
      tag: 'AJUSTE',
      tagColor: '#FFC53D',
      message: 'Atrás no placar: aumente o ritmo e peça mais presença ofensiva na beira de campo.',
      telemetry,
    };
  }

  if (goalDiff >= 2) {
    return {
      tag: 'CONTROLE',
      tagColor: '#4ADE80',
      message: 'Controle sólido da partida; administre a posse e poupe o fôlego dos titulares.',
      telemetry,
    };
  }

  if (minute < 15) {
    return {
      tag: 'OBSERVAÇÃO',
      tagColor: '#6CC4F5',
      message: 'Início estudado — observe os espaços nas costas dos laterais antes de mudar o plano.',
      telemetry,
    };
  }

  return {
    tag: 'EQUILÍBRIO',
    tagColor: '#6CC4F5',
    message: 'Jogo parelho no meio-campo; uma mudança de ritmo ou instrução da beira pode destravar.',
    telemetry,
  };
}

export function MatchdayView({
  state,
  settings,
  onCommitSimulatedState,
  onAdvanceDay,
  onAdvanceToMatchday,
  onNavigate,
  onApplyCounterTactic,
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
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [show3DHighlights, setShow3DHighlights] = useState<boolean>(() => !settings.economyMode);
  const [active3DHighlight, setActive3DHighlight] = useState<MatchHighlight3DData | null>(null);
  const lastShownHighlightKeyRef = useRef<string>('');
  const lastChance3DMinuteRef = useRef<number>(-99);

  useEffect(() => {
    if (settings.economyMode) {
      setShow3DHighlights(false);
      setActive3DHighlight(null);
    }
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

  const [halftimeTalk, setHalftimeTalk] = useState<HalftimeTalkTone>('motivar');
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
  const [isStartingSim, setIsStartingSim] = useState(false);
  const [calendarFilter, setCalendarFilter] = useState<string>('all');
  const [friendlyOppId, setFriendlyOppId] = useState<string>(
    () => state.clubs.find((c) => c.id !== userClub.id)?.id ?? ''
  );
  const [friendlyFeedback, setFriendlyFeedback] = useState<string | null>(null);
  const [counterAppliedMsg, setCounterAppliedMsg] = useState<string | null>(null);

  const compNameMap = useMemo(
    () =>
      new Map(
        (state.competitions ?? []).map((c) => [c.id, c.shortName ?? c.name])
      ),
    [state.competitions]
  );

  const clubById = useMemo(
    () => new Map(state.clubs.map((c) => [c.id, c])),
    [state.clubs]
  );

  const getCompLabel = (compId?: string) =>
    (compId ? compNameMap.get(compId) : undefined) ?? state.leagueName;

  const lastUserFix = state.lastMatchId
    ? state.fixtures.find((f) => f.id === state.lastMatchId) ?? null
    : null;

  useEffect(() => {
    soundEngine.configure({
      enabled: settings.soundEnabled,
      sfxVolume: (settings.sfxVolume ?? 80) / 100,
    });
    if (liveSim && liveSim.phase !== 'halftime' && !liveSim.paused && settings.soundEnabled) {
      soundEngine.startAmbience();
    } else {
      soundEngine.stopAmbience();
    }
    return () => {
      soundEngine.stopAmbience();
    };
  }, [liveSim?.phase, liveSim?.paused, settings.soundEnabled, settings.sfxVolume]);

  useEffect(() => {
    if (!liveSim) return;
    if (liveSim.phase === 'halftime' || liveSim.paused || active3DHighlight) return;

    if (liveSim.phase === 'first_half' && liveSim.minute >= 45) {
      setActive3DHighlight(null);
      if (settings.soundEnabled) {
        playMatchEventSound('whistle');
        soundEngine.play('whistle_start');
      }
      const userSide =
        liveSim.snapshot.homeClub.id === userClub.id
          ? liveSim.snapshot.homeSide
          : liveSim.snapshot.awaySide;
      const tiredStarter = [...userSide.onPitchIds]
        .filter((id) => !userSide.redCardedIds.has(id))
        .sort((a, b) => (userSide.staminaById[a] ?? 80) - (userSide.staminaById[b] ?? 80))[0] ?? '';
      setHalftimeSubOut(tiredStarter);
      setHalftimeSubIn(userSide.benchIds[0] ?? '');
      setHalftimeSubs([]);
      setHalftimeTalk('motivar');
      setHalftimeMentality(userSide.tactics.mentality);
      setHalftimePressing(userSide.tactics.pressing);
      setLiveSim((prev) => (prev ? { ...prev, phase: 'halftime', minute: 45, pendingAlert: null } : null));
      return;
    }

    if (liveSim.phase === 'second_half' && liveSim.minute >= 90) {
      const doneTimer = window.setTimeout(() => {
        if (settings.soundEnabled) {
          playMatchEventSound('whistle');
          soundEngine.play('whistle_end');
        }
        const finalRes = finalizeLiveMatch(liveSim.snapshot, aiDifficultyMult);
        const nextState = commitLiveUserMatchResult(
          state,
          finalRes,
          liveSim.seed + 99,
          aiDifficultyMult
        );
        onCommitSimulatedState(nextState);
        setLiveSim(null);
      }, 450);
      return () => window.clearTimeout(doneTimer);
    }

    const playback = resolveMatchPlaybackConfig(liveSim.speed);
    const delay = playback.tickDelayMs;
    const step = playback.minutesPerTick;
    const limit = liveSim.phase === 'first_half' ? 45 : 90;

    const timer = window.setTimeout(() => {
      const nextMin = Math.min(limit, liveSim.minute + step);
      const prevEventsLen = liveSim.snapshot.events.length;
      const nextSnap = advanceLiveMatchMinutes(liveSim.snapshot, nextMin, aiDifficultyMult);
      const justOccurred = nextSnap.events.slice(prevEventsLen);

      if (settings.soundEnabled && justOccurred.length > 0) {
        const hasGoal = justOccurred.some((e) => e.type === 'goal' || e.type === 'penalty');
        const hasCard = justOccurred.some((e) => e.type === 'yellow' || e.type === 'red');
        if (hasGoal) {
          playMatchEventSound('goal');
          soundEngine.play('goal_roar');
        } else if (hasCard) {
          playMatchEventSound('card');
          soundEngine.play('card_alert');
        }
      }

      const criticalUserEvent =
        liveSim.speed !== 'summary'
          ? justOccurred.find(
              (ev) =>
                ev.clubId === userClub.id && (ev.type === 'red' || ev.type === 'injury')
            )
          : undefined;

      setLiveSim((prev) =>
        prev
          ? {
              ...prev,
              snapshot: nextSnap,
              minute: nextMin,
              paused: criticalUserEvent ? true : prev.paused,
              pendingAlert: criticalUserEvent
                ? `${criticalUserEvent.minute}' — ${criticalUserEvent.text} (Partida pausada para decisão)`
                : prev.pendingAlert,
            }
          : null
      );
    }, delay);

    return () => window.clearTimeout(timer);
  }, [liveSim, state, userClub.id, aiDifficultyMult, onCommitSimulatedState, settings.soundEnabled, active3DHighlight]);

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
    setIsStartingSim(true);
    try {
      const seed = state.currentDay * 1000 + nextFix.round * 17;
      if (mode === 'instant') {
        const simulated = await simulateCurrentRoundAsync(state, seed);
        if (settings.soundEnabled) {
          playMatchEventSound('whistle');
          soundEngine.play('whistle_end');
        }
        onCommitSimulatedState(simulated);
        return;
      }

      const homeClub = state.clubs.find((c) => c.id === nextFix.homeClubId);
      const awayClub = state.clubs.find((c) => c.id === nextFix.awayClubId);
      if (!homeClub || !awayClub) return;

      const snap = createLiveMatchState(nextFix, homeClub, awayClub, state.userClubId, seed);
      const uSide = snap.homeClub.id === userClub.id ? snap.homeSide : snap.awaySide;
      setLiveSubOutId(uSide.onPitchIds[uSide.onPitchIds.length - 1] ?? '');
      setLiveSubInId(uSide.benchIds[0] ?? '');
      setLiveSubFeedback(null);
      setActive3DHighlight(null);
      lastShownHighlightKeyRef.current = '';
      lastChance3DMinuteRef.current = -99;
      window.scrollTo({ top: 0, behavior: 'auto' });

      if (settings.soundEnabled) {
        playMatchEventSound('whistle');
        soundEngine.play('whistle_start');
      }
      setLiveSim({
        phase: 'first_half',
        fixture: nextFix,
        snapshot: snap,
        minute: 0,
        speed: mode,
        paused: false,
        pendingAlert: null,
        seed,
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
        mentality: halftimeMentality,
        pressing: halftimePressing,
      },
    });
    if (settings.soundEnabled) playMatchEventSound('whistle');
    const uSide = updatedSnap.homeClub.id === userClub.id ? updatedSnap.homeSide : updatedSnap.awaySide;
    setLiveSubOutId(uSide.onPitchIds[uSide.onPitchIds.length - 1] ?? '');
    setLiveSubInId(uSide.benchIds[0] ?? '');
    setLiveSim({
      ...liveSim,
      phase: 'second_half',
      snapshot: updatedSnap,
      minute: 45,
      paused: false,
    });
  };

  const handleSkipLive = () => {
    if (!liveSim) return;
    setActive3DHighlight(null);
    if (settings.soundEnabled) playMatchEventSound('whistle');
    let baseSnap = liveSim.snapshot;
    if (liveSim.phase === 'halftime') {
      baseSnap = applyHalftimeLockerRoomChoices(baseSnap, {
        talkTone: halftimeTalk,
        substitutions: halftimeSubs,
        tacticsPatch: { mentality: halftimeMentality, pressing: halftimePressing },
      });
    }
    const finalResult = finalizeLiveMatch(baseSnap, aiDifficultyMult);
    const committed = commitLiveUserMatchResult(state, finalResult, liveSim.seed + 99, aiDifficultyMult);
    onCommitSimulatedState(committed);
    setLiveSim(null);
  };

  const handleLiveShout = (shoutId: TouchlineShoutId) => {
    if (!liveSim || liveSim.phase === 'halftime') return;
    setLiveSim((prev) =>
      prev ? { ...prev, snapshot: applyLiveTouchlineShout(prev.snapshot, shoutId) } : null
    );
  };

  const handleLiveTacticPatch = (patch: {
    mentality?: Mentality;
    pressing?: Pressing;
    tempo?: MatchTempo;
    width?: FieldWidth;
  }) => {
    if (!liveSim || liveSim.phase === 'halftime') return;
    setLiveSim((prev) =>
      prev ? { ...prev, snapshot: applyLiveTacticalChange(prev.snapshot, patch) } : null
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
    const nextTired = [...uSide.onPitchIds]
      .filter((id) => !uSide.redCardedIds.has(id))
      .sort((a, b) => (uSide.staminaById[a] ?? 80) - (uSide.staminaById[b] ?? 80))[0] ?? '';
    setLiveSubOutId(nextTired);
    setLiveSubInId(uSide.benchIds[0] ?? '');
    setLiveSubFeedback(`Substituição realizada aos ${liveSim.minute}' (${uSide.subsUsed}/${uSide.maxSubs}).`);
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

  const liveStandingsRows = useMemo(() => {
    if (!liveSim) return [];
    return computeLiveStandingsSnapshot(
      state.clubs,
      state.fixtures,
      state.leagueId,
      state.competitions,
      liveSim.fixture,
      liveHomeGoals,
      liveAwayGoals
    );
  }, [state.clubs, state.fixtures, state.leagueId, state.competitions, liveSim, liveHomeGoals, liveAwayGoals]);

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

  const resultCard =
    !liveSim && resultFixture && resultHome && resultAway ? (
      <section className="stadium-panel cut-corner-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h2 className="font-display text-lg font-bold uppercase">
            Resultado Final — {getCompLabel(resultFixture.competitionId)} · {resultFixture.stageLabel ?? `Rodada ${resultFixture.round}`}
          </h2>
          <span className="text-xs font-bold uppercase tabular-nums" style={{ color: 'var(--color-success)' }}>
            {resultFixture.decidedByPenalties
              ? `Pênaltis ${resultFixture.penaltyHome}x${resultFixture.penaltyAway}`
              : resultFixture.extraTime
                ? 'Prorrogação'
                : 'Fim de jogo'}
          </span>
        </div>

        <div className="stadium-panel-alt mt-4 flex flex-col items-center justify-between gap-4 p-5 sm:flex-row">
          <div className="flex items-center gap-3">
            <ClubCrest
              shortName={resultHome.shortName}
              colors={resultHome.colors}
              pattern={resultHome.badgePattern}
              tier={resultHome.tier}
              size="md"
            />
            <span className="font-display text-lg font-bold uppercase">{resultHome.name}</span>
          </div>

          <div className="text-center">
            <div className="font-display text-4xl font-bold tabular-nums">
              {resultFixture.homeGoals} - {resultFixture.awayGoals}
            </div>
            {resultFixture.decidedByPenalties && (
              <div className="mt-1 text-xs font-bold tabular-nums" style={{ color: 'var(--color-action)' }}>
                Pênaltis: {resultFixture.penaltyHome} x {resultFixture.penaltyAway}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 sm:flex-row-reverse">
            <ClubCrest
              shortName={resultAway.shortName}
              colors={resultAway.colors}
              pattern={resultAway.badgePattern}
              tier={resultAway.tier}
              size="md"
            />
            <span className="font-display text-lg font-bold uppercase">{resultAway.name}</span>
          </div>
        </div>

        {resultFixture.stats && (
          <>
            <div className="stadium-panel-alt mt-4 p-4 text-xs">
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
              {(resultFixture.stats.reasons ?? []).length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-white/10 pt-2 text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                  {(resultFixture.stats.reasons ?? []).slice(0, 4).map((reason, rIdx) => (
                    <li key={rIdx}>• {reason}</li>
                  ))}
                </ul>
              )}
              <div className="mt-2 inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--color-action)' }}>
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Craque do Jogo: {resultFixture.stats.manOfTheMatch}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-center text-xs sm:grid-cols-4">
              <div className="stadium-panel-alt p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>Posse</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homePossession}% · {resultFixture.stats.awayPossession}%
                </div>
              </div>
              <div className="stadium-panel-alt p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>Finalizações</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homeShots} · {resultFixture.stats.awayShots}
                </div>
              </div>
              <div className="stadium-panel-alt p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>No Alvo</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homeShotsOnTarget} · {resultFixture.stats.awayShotsOnTarget}
                </div>
              </div>
              <div className="stadium-panel-alt p-3">
                <div style={{ color: 'var(--color-text-secondary)' }}>Escanteios</div>
                <div className="mt-1 font-bold tabular-nums">
                  {resultFixture.stats.homeCorners} · {resultFixture.stats.awayCorners}
                </div>
              </div>
            </div>
          </>
        )}

        <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-xs">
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

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('standings')}
            className="btn-confirm focus-ring inline-flex items-center gap-2 rounded-[4px] px-4 py-2 text-xs font-bold"
          >
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ver Classificação</span>
          </button>

          {!state.seasonFinished && (
            <button
              type="button"
              onClick={() => onCommitSimulatedState(advanceDay(state))}
              className="btn-action focus-ring inline-flex items-center gap-2 rounded-[4px] px-4 py-2 text-xs font-bold"
            >
              <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Próximo dia</span>
            </button>
          )}
        </div>

        {resultRoundOtherFixtures.length > 0 && (
          <div className="mt-4 rounded-[5px] border border-white/10 bg-[#0B1220]/80 p-3">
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
                    className="flex items-center justify-between rounded bg-[#131E32] px-2 py-1 border border-white/5"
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
    ) : null;

  const showResultFirst = Boolean(
    resultCard && resultFixture && resultFixture.day === state.currentDay && !matchToday
  );

  const userLiveSide = liveSim
    ? liveSim.snapshot.homeClub.id === userClub.id
      ? liveSim.snapshot.homeSide
      : liveSim.snapshot.awaySide
    : null;
  const userPMap = useMemo(() => new Map(userClub.players.map((p) => [p.id, p])), [userClub.players]);

  const queuedOutSet = new Set(halftimeSubs.map((s) => s.outPlayerId));
  const queuedInSet = new Set(halftimeSubs.map((s) => s.inPlayerId));
  const maxAllowedHtSubs = userLiveSide ? Math.max(0, userLiveSide.maxSubs - userLiveSide.subsUsed) : 5;

  return (
    <div className="space-y-6">
      {showResultFirst && resultCard}

      {/* Broadcast Live Match Console OR Halftime Locker Room */}
      {liveSim && resultHome && resultAway ? (
        liveSim.phase === 'halftime' && userLiveSide ? (
          <section className="stadium-panel cut-corner-card overflow-hidden p-5" aria-label="Intervalo de Vestiário">
            <div className="relative mb-4 min-h-32 overflow-hidden rounded-[6px] border border-white/15">
              <img
                src="/assets/aistudio/fundo_vesti_rio_16_9_14630806.jpeg"
                alt="Vestiário no intervalo da partida"
                className="absolute inset-0 h-full w-full object-cover opacity-45"
              />
              <div
                className="relative z-10 flex min-h-32 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                style={{ background: 'linear-gradient(90deg, rgba(11,18,32,0.92), rgba(11,18,32,0.68))' }}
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

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Team Talk + 2nd Half Tactics */}
              <div className="space-y-4 lg:col-span-5">
                <div className="stadium-panel-alt p-4 text-xs">
                  <h3 className="font-display text-sm font-bold uppercase" style={{ color: 'var(--color-info)' }}>
                    1. Palestra no Vestiário
                  </h3>
                  <div className="mt-2.5 space-y-2">
                    {([
                      { id: 'elogiar', label: 'Elogiar organização', desc: 'Mantém foco e reduz erros (+3% fôlego)' },
                      { id: 'motivar', label: 'Motivar grupo', desc: 'Injeta energia para virar o ritmo (+5% fôlego)' },
                      { id: 'cobrar', label: 'Cobrar intensidade', desc: 'Ativa pressão alta imediata no 2º tempo' },
                    ] as const).map((talk) => (
                      <button
                        key={talk.id}
                        type="button"
                        onClick={() => setHalftimeTalk(talk.id)}
                        className="focus-ring w-full rounded-[4px] border px-3 py-2 text-left"
                        style={{
                          borderColor: halftimeTalk === talk.id ? 'var(--color-info)' : 'rgba(255,255,255,0.1)',
                          backgroundColor: halftimeTalk === talk.id ? 'rgba(108,196,245,0.16)' : 'rgba(11,18,32,0.55)',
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
                  <div className="grid grid-cols-2 gap-2">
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
                                {POSITION_LABEL_PT[p.position]} · {p.shortName} (OVR {p.overall})
                              </option>
                            );
                          })}
                      </select>
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={!halftimeSubOut || !halftimeSubIn || halftimeSubs.length >= maxAllowedHtSubs}
                    onClick={() => {
                      if (!halftimeSubOut || !halftimeSubIn) return;
                      const nextSubs = [...halftimeSubs, { outPlayerId: halftimeSubOut, inPlayerId: halftimeSubIn }];
                      setHalftimeSubs(nextSubs);
                      const nextOut = userLiveSide.onPitchIds.find(
                        (id) => id !== halftimeSubOut && !nextSubs.some((s) => s.outPlayerId === id)
                      ) ?? '';
                      const nextIn = userLiveSide.benchIds.find(
                        (id) => id !== halftimeSubIn && !nextSubs.some((s) => s.inPlayerId === id)
                      ) ?? '';
                      setHalftimeSubOut(nextOut);
                      setHalftimeSubIn(nextIn);
                    }}
                    className="stadium-panel focus-ring mt-2.5 inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-bold hover:brightness-110 disabled:opacity-45"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confirmar Troca no Intervalo</span>
                  </button>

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

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={handleSkipLive}
                    className="stadium-panel focus-ring rounded-[4px] px-4 py-2 font-semibold"
                  >
                    Simular Direto até 90&apos;
                  </button>
                  <button
                    type="button"
                    onClick={handleStartSecondHalf}
                    className="btn-confirm focus-ring inline-flex items-center gap-2 rounded-[4px] px-5 py-2.5 font-bold"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Iniciar 2º Tempo</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
        <section className="stadium-panel cut-corner-card p-5" aria-live="polite">
          {/* Broadcast Top Scoreboard */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs">
            <span className="font-bold uppercase tabular-nums" style={{ color: 'var(--color-info)' }}>
              {getCompLabel(liveSim.fixture.competitionId)} · R{liveSim.fixture.round} · {resultHome.stadium} ·{' '}
              {liveSim.phase === 'first_half' ? '1º Tempo' : '2º Tempo'}
            </span>
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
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
                  setShow3DHighlights((prev) => {
                    const next = !prev;
                    if (!next) setActive3DHighlight(null);
                    return next;
                  });
                }}
                className={`focus-ring rounded-[4px] border px-2 py-0.5 text-[10px] font-bold uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  show3DHighlights && !settings.economyMode
                    ? 'border-[#4ADE80]/60 bg-[#0F2D1F] text-[#4ADE80]'
                    : 'border-white/15 bg-[#0B1220]/75 text-[#9EB2C9] hover:border-white/35'
                }`}
              >
                Cenas 3D
              </button>
              <span className="text-[11px] font-medium text-[#9EB2C9]">
                xG {liveSim.snapshot.homeXG.toFixed(2)} — {liveSim.snapshot.awayXG.toFixed(2)}
              </span>
              <span className="font-display text-lg font-bold tracking-wide" style={{ color: 'var(--color-accent)' }}>
                {String(liveSim.minute).padStart(2, '0')}:00 / 90:00
              </span>
            </div>
          </div>

          {/* Score Strip */}
          <div className="stadium-panel-alt mt-3 grid grid-cols-3 items-center gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <ClubCrest
                shortName={resultHome.shortName}
                colors={resultHome.colors}
                pattern={resultHome.badgePattern}
                tier={resultHome.tier}
                size="md"
              />
              <div className="min-w-0">
                <div className="truncate font-display text-lg font-bold uppercase">{resultHome.name}</div>
                <div className="text-[11px] tabular-nums text-[#9EB2C9]">
                  Posse {liveHomePossPct}% · Chutes {liveSim.snapshot.homeShots}
                </div>
              </div>
            </div>

            <div className="text-center">
              <div className="font-display text-4xl font-bold tabular-nums">
                {liveHomeGoals} - {liveAwayGoals}
              </div>
              <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                <div style={{ width: `${liveHomePossPct}%`, backgroundColor: '#157A3A' }} />
                <div style={{ width: `${100 - liveHomePossPct}%`, backgroundColor: '#6CC4F5' }} />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 text-right">
              <div className="min-w-0">
                <div className="truncate font-display text-lg font-bold uppercase">{resultAway.name}</div>
                <div className="text-[11px] tabular-nums text-[#9EB2C9]">
                  Chutes {liveSim.snapshot.awayShots} · Posse {100 - liveHomePossPct}%
                </div>
              </div>
              <ClubCrest
                shortName={resultAway.shortName}
                colors={resultAway.colors}
                pattern={resultAway.badgePattern}
                tier={resultAway.tier}
                size="md"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left 8 Cols: Animated 2D Pitch + Momentum + Touchline Shouts + Playback Controls */}
            <div className="space-y-3.5 lg:col-span-8">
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
                    ['broadcast', 'Broadcast'],
                    ['cinematic', 'Cinemático'],
                    ['tactical', 'Tático'],
                  ] as const).map(([profile, label]) => (
                    <button
                      key={profile}
                      type="button"
                      aria-pressed={matchVisualProfile === profile}
                      onClick={() => setMatchVisualProfile(profile)}
                      className={`focus-ring min-h-9 rounded-[4px] border px-2.5 text-[10px] font-bold uppercase ${
                        matchVisualProfile === profile
                          ? 'border-[#6CC4F5] bg-[#17334A] text-white'
                          : 'border-white/15 bg-[#0B1220]/75 text-[#CBD5E1] hover:border-white/35'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {(settings.economyMode || settings.reduceMotion || prefersReducedMotion) && (
                  <span role="status" className="text-[10px] font-semibold text-[#FFC53D]">
                    {settings.economyMode
                      ? 'Modo econômico: renderização Compacta.'
                      : 'Movimento reduzido ativo.'}
                  </span>
                )}
              </div>
              <div className="relative overflow-hidden rounded-[6px]">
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
                {active3DHighlight && (
                  <MatchHighlight3DStage
                    highlight={active3DHighlight}
                    onFinish={() => setActive3DHighlight(null)}
                  />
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
                    className="grid grid-cols-1 gap-3 rounded-[6px] border border-white/12 p-3.5 backdrop-blur-md md:grid-cols-12"
                    style={{ backgroundColor: 'rgba(6, 13, 26, 0.88)' }}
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
                          <div className="h-full w-[2px] shrink-0 bg-[#060D1A]" />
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
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border bg-[#0D182A]/90"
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
                              className="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide"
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

              {/* PLACARES DA RODADA (CM16 + Brasfoot Live Round Scores Strip) */}
              {liveRoundOtherFixtures.length > 0 && (
                <div
                  aria-label="Placares da Rodada ao Vivo"
                  className="rounded-[5px] border border-white/15 bg-[#0B1220]/90 px-3 py-2"
                >
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                    <span className="inline-flex items-center gap-1.5 text-[#FFC53D]">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
                      Placares da Rodada · {getCompLabel(liveSim.fixture.competitionId)} R{liveSim.fixture.round}
                    </span>
                    <span className="text-[#9EB2C9] tabular-nums">
                      AO VIVO {liveSim.minute}&apos;
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums sm:grid-cols-3">
                    {liveRoundOtherFixtures.map((fix) => {
                      const h = clubById.get(fix.homeClubId);
                      const a = clubById.get(fix.awayClubId);
                      if (!h || !a) return null;
                      const score = computeLiveOtherFixtureScore(
                        fix,
                        liveSim.minute,
                        liveSim.seed,
                        h.reputation,
                        a.reputation
                      );
                      return (
                        <div
                          key={fix.id}
                          className="flex items-center justify-between gap-1 rounded bg-[#142034] px-2 py-1 border border-white/5"
                        >
                          <span className="flex min-w-0 items-center gap-1">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: h.colors.primary }}
                            />
                            <span className="truncate font-bold text-[#E2E8F0]">{h.shortName}</span>
                          </span>
                          <span className="shrink-0 rounded bg-black/50 px-1.5 py-0.5 font-extrabold text-[#FFC53D] tabular-nums">
                            {score.home}-{score.away}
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
                className="rounded-[4px] px-3 py-2 text-center text-xs font-bold tabular-nums"
                style={{
                  backgroundColor:
                    latestEvent?.type === 'goal' || latestEvent?.type === 'penalty'
                      ? 'var(--color-confirm)'
                      : 'rgba(11,18,32,0.85)',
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
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
                    {TOUCHLINE_SHOUTS.map((shout) => {
                      const active = liveSim.snapshot.activeShoutId === shout.id;
                      return (
                        <button
                          key={shout.id}
                          type="button"
                          title={shout.desc}
                          onClick={() => handleLiveShout(shout.id)}
                          className="focus-ring rounded-[4px] border px-2 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap"
                          style={
                            active
                              ? {
                                  backgroundColor: '#FFC53D',
                                  color: '#0B1220',
                                  borderColor: '#FFC53D',
                                }
                              : {
                                  backgroundColor: 'rgba(11,18,32,0.65)',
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

              {liveSim.pendingAlert && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border px-3 py-2 text-xs font-bold"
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
                    className="btn-action rounded px-2.5 py-1 text-[11px] font-bold"
                  >
                    Ciente · Retomar
                  </button>
                </div>
              )}

              {/* Playback Speed & Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setLiveSim((prev) =>
                        prev ? { ...prev, paused: !prev.paused, pendingAlert: null } : null
                      )
                    }
                    className="stadium-panel-alt focus-ring inline-flex items-center gap-1 rounded-[4px] px-3 py-1.5 font-bold"
                  >
                    {liveSim.paused ? (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>Retomar</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pausar</span>
                      </>
                    )}
                  </button>
                  {(['1x', '2x', '4x', '8x', 'highlights', 'summary'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setLiveSim((prev) => (prev ? { ...prev, speed: sp } : null))}
                      className="rounded-[4px] px-2.5 py-1.5 font-bold tabular-nums"
                      style={
                        liveSim.speed === sp
                          ? { backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }
                          : { backgroundColor: 'var(--color-panel-alt)' }
                      }
                    >
                      {sp === 'summary' ? 'Resumo' : sp === 'highlights' ? 'Lances' : sp}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSkipLive}
                  className="btn-danger focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2 text-xs font-bold"
                >
                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ir p/ Fim (90&apos;)</span>
                </button>
              </div>
            </div>

            {/* Right 4 Cols: CM16 Matchday Tabs (Lances, Números, Notas, Subs ao Vivo, Tabela ao Vivo) */}
            <aside className="stadium-panel-alt flex flex-col p-3.5 lg:col-span-4">
              <div role="tablist" aria-label="Abas do centro de jogo" className="grid grid-cols-5 gap-1 text-[11px]">
                {([
                  { id: 'geral', label: 'Lances' },
                  { id: 'subs', label: `Subs (${userLiveSide?.subsUsed ?? 0}/5)` },
                  { id: 'notas', label: 'Notas' },
                  { id: 'numeros', label: 'Stats' },
                  { id: 'tabela', label: 'Tabela' },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={broadcastTab === tab.id}
                    onClick={() => setBroadcastTab(tab.id)}
                    className="focus-ring rounded-[4px] px-1.5 py-1.5 font-bold truncate"
                    style={
                      broadcastTab === tab.id
                        ? { backgroundColor: 'var(--color-info)', color: 'var(--color-on-info)' }
                        : { backgroundColor: 'rgba(11,18,32,0.55)', color: 'var(--color-text-secondary)' }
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
                              {POSITION_LABEL_PT[p.position]} · {p.shortName} (OVR {p.overall})
                            </option>
                          );
                        })}
                      </select>
                    </label>

                    <button
                      type="button"
                      disabled={
                        !liveSubOutId ||
                        !liveSubInId ||
                        userLiveSide.subsUsed >= userLiveSide.maxSubs ||
                        userLiveSide.subStopsUsed >= userLiveSide.maxSubStops
                      }
                      onClick={handleExecuteLiveSub}
                      className="btn-confirm focus-ring inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] px-3 py-2 text-xs font-bold disabled:opacity-45"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Executar Substituição Agora</span>
                    </button>

                    {liveSubFeedback && (
                      <div className="rounded bg-[#0B1220] px-2.5 py-1.5 text-[11px] font-semibold text-[#6CC4F5]">
                        {liveSubFeedback}
                      </div>
                    )}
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
      ) : activeMatch && activeHome && activeAway && !state.seasonFinished ? (
        <section className="stadium-panel cut-corner-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h1 className="font-display text-xl font-bold uppercase">
              {matchToday ? 'Dia de Jogo' : 'Próximo Jogo'} · {getCompLabel(activeMatch.competitionId)} ·{' '}
              {activeMatch.stageLabel ?? `Rodada ${activeMatch.round}`}
            </h1>
            <span className="text-xs tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
              {formatCareerDate(activeMatch.day, state.seasonYear)} · Hoje:{' '}
              {formatCareerDate(state.currentDay, state.seasonYear)}
            </span>
          </div>

          <div className="stadium-panel-alt mt-4 grid grid-cols-1 items-center gap-4 p-5 sm:grid-cols-3">
            <div className="flex items-center gap-3">
              <ClubCrest
                shortName={activeHome.shortName}
                colors={activeHome.colors}
                pattern={activeHome.badgePattern}
                tier={activeHome.tier}
                size="lg"
              />
              <div>
                <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Mandante</div>
                <div className="font-display text-xl font-bold uppercase">{activeHome.name}</div>
                <div className="text-xs tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                  {activeHome.formation}
                </div>
              </div>
            </div>

            <div className="text-center text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              <div className="font-display text-xl font-bold" style={{ color: 'var(--color-text-primary)' }}>VS</div>
              <div className="mt-1">{activeHome.stadium}</div>
            </div>

            <div className="flex items-center justify-end gap-3 text-right">
              <div>
                <div className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>Visitante</div>
                <div className="font-display text-xl font-bold uppercase">{activeAway.name}</div>
                <div className="text-xs tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                  {activeAway.formation}
                </div>
              </div>
              <ClubCrest
                shortName={activeAway.shortName}
                colors={activeAway.colors}
                pattern={activeAway.badgePattern}
                tier={activeAway.tier}
                size="lg"
              />
            </div>
          </div>

          {/* Pre-Match CM16 Opposition Scout Report & Briefing */}
          {(() => {
            const briefing = computePreMatchBriefing(state, activeMatch);
            const oppClub = activeHome.id === userClub.id ? activeAway : activeHome;
            const standings = computeStandings(
              state.clubs,
              state.fixtures,
              activeMatch.competitionId ?? state.leagueId,
              state.competitions
            );
            const scout = buildOppositionScoutReport(userClub, oppClub, standings);
            return (
              <div className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="stadium-panel-alt p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6CC4F5]">
                      Clima e Importância
                    </div>
                    <div className="mt-1 font-semibold">{briefing.importanceLabel}</div>
                    <div className="mt-0.5 text-[11px] text-[#9EB2C9]">
                      {briefing.weatherLabel} · {briefing.pitchLabel}
                    </div>
                  </div>
                  <div className="stadium-panel-alt p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider tabular-nums text-[#FFC53D]">
                      Dossiê do Olheiro · {scout.opponentShort} ({scout.opponentRank}º · {scout.opponentFormation})
                    </div>
                    <div className="mt-1 font-semibold">{scout.strengths[0]}</div>
                    <div className="mt-0.5 text-[11px] text-[#9EB2C9]">
                      Ponto fraco: {scout.weaknesses[0]}
                    </div>
                  </div>
                  <div className="stadium-panel-alt p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#4ADE80]">
                      Contramedida Tática Sugerida
                    </div>
                    <div className="mt-1 font-semibold">{scout.counterRecommendation.headline}</div>
                    <div className="mt-0.5 text-[11px] text-[#9EB2C9]">
                      {scout.counterRecommendation.detail}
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
                          setCounterAppliedMsg(`Plano "${scout.counterRecommendation.headline}" aplicado!`);
                        }}
                        className="mt-2 font-bold text-[#6CC4F5] hover:underline"
                      >
                        Aplicar contramedida agora →
                      </button>
                    )}
                    {counterAppliedMsg && (
                      <div className="mt-1 text-[10px] font-semibold text-[#4ADE80]">{counterAppliedMsg}</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {matchToday ? (
              <>
                <button
                  type="button"
                  onClick={() => startLiveMatch('1x')}
                  className="btn-confirm focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2.5 text-xs font-bold"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Manual (1x)</span>
                </button>
                <button
                  type="button"
                  onClick={() => startLiveMatch('4x')}
                  className="stadium-panel-alt focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2.5 text-xs font-bold hover:brightness-110"
                >
                  <Zap className="h-3.5 w-3.5" style={{ color: '#6CC4F5' }} aria-hidden="true" />
                  <span>Acelerado (4x/8x)</span>
                </button>
                <button
                  type="button"
                  onClick={() => startLiveMatch('highlights')}
                  className="stadium-panel-alt focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2.5 text-xs font-semibold hover:brightness-110"
                >
                  <span>Lances Importantes</span>
                </button>
                <button
                  type="button"
                  onClick={() => startLiveMatch('summary')}
                  className="stadium-panel-alt focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-3.5 py-2.5 text-xs font-semibold hover:brightness-110"
                >
                  <span>Resumo Rápido</span>
                </button>
                <button
                  type="button"
                  onClick={() => startLiveMatch('instant')}
                  className="btn-action focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-4 py-2.5 text-xs font-bold"
                >
                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Instantâneo</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onAdvanceDay}
                  className="btn-action focus-ring inline-flex items-center gap-2 rounded-[4px] px-4 py-2.5 text-xs font-bold"
                >
                  <span>Avançar 1 dia</span>
                </button>
                <button
                  type="button"
                  onClick={onAdvanceToMatchday}
                  className="btn-confirm focus-ring inline-flex items-center gap-2 rounded-[4px] px-4 py-2.5 text-xs font-bold"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ir para Dia de Jogo ({formatCareerDate(activeMatch.day, state.seasonYear)})</span>
                </button>
              </>
            )}
          </div>
        </section>
      ) : null}

      {!showResultFirst && resultCard}

      {/* Unified Multi-Competition Calendar & Friendly Scheduler */}
      <section className="stadium-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold uppercase">
              Calendário Unificado · {userClub.name} ({userCalendar.length} jogos)
            </h2>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setCalendarFilter('all')}
                className="focus-ring rounded-[4px] px-2.5 py-1 font-bold"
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
                  className="focus-ring rounded-[4px] px-2.5 py-1 font-bold"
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
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Adversário para amistoso"
                value={friendlyOppId}
                onChange={(e) => setFriendlyOppId(e.target.value)}
                className="stadium-panel-alt px-2.5 py-1.5 text-xs"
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
                className="stadium-panel-alt focus-ring rounded-[4px] px-3 py-1.5 font-bold hover:brightness-110"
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
                  className="stadium-panel-alt flex items-center justify-between px-3 py-2"
                  style={isNext ? { borderColor: 'var(--color-info)' } : undefined}
                >
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-semibold tabular-nums" style={{ color: 'var(--color-info)' }}>
                      {getCompLabel(fix.competitionId)} · {fix.stageLabel ?? `R${fix.round}`}
                    </div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--color-text-secondary)' }}>
                      {formatCareerDate(fix.day, state.seasonYear)}
                    </div>
                    <div className="truncate font-semibold">
                      {h?.shortName} x {a?.shortName}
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
      </section>
    </div>
  );
}
