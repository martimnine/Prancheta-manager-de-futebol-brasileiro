import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, MenuLinesIcon } from './PranchetaIcons';
import {
  resolveEffectivePresentationTier,
  resolveValidShirtNumber,
  type PlayerFarewellPayload,
  type PresentationEvent,
  type TransferPresentationPayload,
} from '../../game/presentationEvents';
import { getUserClub } from '../../game/simulationLoop';
import { loadSettings } from '../../game/storage';
import type {
  CareerScene,
  GameState,
  PlayerConversation,
  PressPrompt,
} from '../../game/types';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import { PortraitAvatar, type PortraitAppearance } from './PortraitAvatar';
import {
  isWebGLAvailable,
  resolvePlayerAppearanceByMeta,
  type StageActionCue,
} from './stageAppearance';

const LazyPressConference3DStage = lazy(() =>
  import('./PressConference3DStage').then((m) => ({ default: m.PressConference3DStage }))
);

export type InteractiveSceneEnvironment = 'coletiva' | 'vestiario' | 'ct' | 'estadio';

export type InteractiveSceneMode =
  | { kind: 'scene'; scene: CareerScene }
  | { kind: 'press'; press: PressPrompt }
  | { kind: 'conversation'; conversation: PlayerConversation };

interface InteractiveSceneStageProps {
  mode: InteractiveSceneMode | null;
  state: GameState;
  economyMode?: boolean;
  onResolveScene: (choiceId: string) => void;
  onSkipScene: () => void;
  onAnswerPress: (optionId: string) => void;
  onAnswerConversation: (conversationId: string, decision: 'accept' | 'decline') => void;
  onDismiss: () => void;
}

type CameraShot = 'speaker' | 'coach';

const ENVIRONMENT_META: Record<
  InteractiveSceneEnvironment,
  { label: string; bgUrl: string }
> = {
  coletiva: {
    label: 'Sala de Coletiva',
    bgUrl: '/assets/aistudio/fundo_sala_de_coletiva_16_9_0290355e.jpeg',
  },
  vestiario: {
    label: 'Vestiário',
    bgUrl: '/assets/aistudio/fundo_vesti_rio_16_9_14630806.jpeg',
  },
  ct: {
    label: 'Centro de Treinamento',
    bgUrl: '/assets/aistudio/fundo_centro_de_treinamento_16_9_5b502417.jpeg',
  },
  estadio: {
    label: 'Estádio',
    bgUrl: '/assets/aistudio/fundo_est_dio_de_dia_16_9_d0dd9170.jpeg',
  },
};

type InterlocutorRole = 'president' | 'reporter' | 'player';

const PORTRAIT_RADIAL_MASK =
  'radial-gradient(ellipse 68% 82% at 50% 42%, black 52%, transparent 94%)';

const PORTRAIT_AVATAR_STAGE_MASK =
  'radial-gradient(ellipse 74% 84% at 50% 45%, black 58%, transparent 96%)';

const PORTRAIT_BOTTOM_BLEND_MASK =
  'linear-gradient(to bottom, black 76%, transparent 100%)';

const SPONSOR_BRANDS = [
  'PRANCHETA',
  'BANCO SUL',
  'ENERGIA BR',
  'ARENA+',
  'SPORT TV',
] as const;

function resolveSceneEnvironment(mode: InteractiveSceneMode): InteractiveSceneEnvironment {
  if (mode.kind === 'press') return 'coletiva';
  if (mode.kind === 'conversation') return 'ct';
  switch (mode.scene.trigger) {
    case 'presentation':
      return 'coletiva';
    case 'derby':
    case 'crisis':
      return 'vestiario';
    case 'star_bid':
      return 'ct';
    case 'season_end':
      return 'estadio';
    default:
      return 'ct';
  }
}

function resolveInterlocutorRole(mode: InteractiveSceneMode): InterlocutorRole {
  if (mode.kind === 'press') return 'reporter';
  if (mode.kind === 'conversation') return 'player';
  const roleLower = mode.scene.speakerRole.toLowerCase();
  if (
    roleLower.includes('imprensa') ||
    roleLower.includes('repórter') ||
    roleLower.includes('reporter') ||
    roleLower.includes('jornalista')
  ) {
    return 'reporter';
  }
  if (
    roleLower.includes('capitão') ||
    roleLower.includes('capitao') ||
    roleLower.includes('jogador') ||
    roleLower.includes('atleta') ||
    roleLower.includes('elenco')
  ) {
    return 'player';
  }
  return 'president';
}

function mixHex(hexA: string, hexB: string, weightA: number): string {
  const parse = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return [18, 36, 62];
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [18, 36, 62];
    return [r, g, b];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const w = Math.max(0, Math.min(1, weightA));
  const r = Math.round(r1 * w + r2 * (1 - w));
  const g = Math.round(g1 * w + g2 * (1 - w));
  const b = Math.round(b1 * w + b2 * (1 - w));
  return `rgb(${r}, ${g}, ${b})`;
}

function resolveToneLabel(
  deltas: {
    morale?: number;
    board?: number;
    supporter?: number;
    cohesion?: number;
  },
  labelText: string,
  index: number,
): string {
  const text = labelText.toLowerCase();
  if (
    text.includes('título') ||
    text.includes('campeão') ||
    text.includes('vencer') ||
    text.includes('ambição') ||
    text.includes('protagon') ||
    text.includes('atacar')
  ) {
    return 'Ambicioso';
  }
  if (
    text.includes('cobrar') ||
    text.includes('exigir') ||
    text.includes('firme') ||
    text.includes('recusar') ||
    text.includes('disciplina') ||
    text.includes('critério')
  ) {
    return 'Firme';
  }
  if (
    text.includes('elenco') ||
    text.includes('confio') ||
    text.includes('juntos') ||
    text.includes('grupo') ||
    text.includes('torcida') ||
    text.includes('apoio')
  ) {
    return 'Motivador';
  }
  if (
    text.includes('calma') ||
    text.includes('passo') ||
    text.includes('trabalho') ||
    text.includes('respeito') ||
    text.includes('avaliar')
  ) {
    return 'Equilibrado';
  }

  const morale = deltas.morale ?? 0;
  const board = deltas.board ?? 0;
  const supporter = deltas.supporter ?? 0;
  const cohesion = deltas.cohesion ?? 0;

  if (morale + cohesion >= 6 && morale >= board) return 'Motivador';
  if (supporter >= 5 && supporter >= morale) return 'Carismático';
  if (board >= 4 && morale <= 0) return 'Institucional';
  if (morale < 0 || supporter < 0) return 'Firme';
  if (morale === 0 && board === 0 && supporter === 0) return 'Diplomático';

  const fallback = ['Motivador', 'Equilibrado', 'Firme'];
  return fallback[index % fallback.length];
}

function getConversationOptions(topic: PlayerConversation['topic']): Array<{
  decision: 'accept' | 'decline';
  label: string;
  tone: string;
}> {
  if (topic === 'minutos') {
    return [
      {
        decision: 'accept',
        label: 'Prometer mais minutos nas próximas rodadas',
        tone: 'Motivador',
      },
      {
        decision: 'decline',
        label: 'Manter critério técnico e cobrar desempenho nos treinos',
        tone: 'Firme',
      },
    ];
  }
  if (topic === 'renovacao') {
    return [
      {
        decision: 'accept',
        label: 'Confirmar que o clube quer renovar o contrato',
        tone: 'Conciliador',
      },
      {
        decision: 'decline',
        label: 'Adiar conversas contratuais para o fim da temporada',
        tone: 'Equilibrado',
      },
    ];
  }
  return [
    {
      decision: 'accept',
      label: 'Aceitar ouvir propostas adequadas na próxima janela',
      tone: 'Diplomático',
    },
    {
      decision: 'decline',
      label: 'Recusar saída e reforçar importância no projeto',
      tone: 'Firme',
    },
  ];
}

function SponsorLogoMark({ brand }: { brand: (typeof SPONSOR_BRANDS)[number] }) {
  switch (brand) {
    case 'PRANCHETA':
      return (
        <span className="font-display text-sm font-bold italic tracking-[0.14em] text-white/65 sm:text-base">
          PRANCHETA
        </span>
      );
    case 'BANCO SUL':
      return (
        <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-bold tracking-[0.2em] text-white/60 sm:text-xs">
          <span className="inline-block h-2 w-2 rotate-45 bg-white/55" />
          BANCO SUL
        </span>
      );
    case 'ENERGIA BR':
      return (
        <span className="font-display text-xs font-bold uppercase tracking-[0.18em] text-white/60 sm:text-sm">
          ENERGIA <span className="text-white/80">BR</span>
        </span>
      );
    case 'ARENA+':
      return (
        <span className="font-display text-sm font-bold tracking-[0.12em] text-white/65 sm:text-base">
          ARENA<span className="font-light text-white/85">+</span>
        </span>
      );
    case 'SPORT TV':
      return (
        <span className="inline-flex items-center gap-1 font-sans text-[10px] font-bold tracking-[0.18em] text-white/65 tabular-nums sm:text-xs">
          <span>SPORT</span>
          <span className="rounded-[2px] border border-white/45 px-1 py-0.2 text-[9px] leading-tight text-white/80">
            TV
          </span>
        </span>
      );
  }
}

function GooseneckMicrophoneSvg() {
  return (
    <svg
      viewBox="0 0 180 155"
      className="pointer-events-none h-24 w-28 drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)] sm:h-32 sm:w-36"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pesMicBaseGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#39404A" />
          <stop offset="55%" stopColor="#1A1E24" />
          <stop offset="100%" stopColor="#0C0F14" />
        </linearGradient>
        <linearGradient id="pesMicStemGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#12151A" />
          <stop offset="45%" stopColor="#4A525E" />
          <stop offset="100%" stopColor="#111419" />
        </linearGradient>
        <radialGradient id="pesMicFoamGrad" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#464D58" />
          <stop offset="55%" stopColor="#1B1F26" />
          <stop offset="100%" stopColor="#090B0E" />
        </radialGradient>
      </defs>

      {/* Contact shadow on wooden desk */}
      <ellipse cx="90" cy="143" rx="46" ry="7" fill="rgba(0,0,0,0.48)" />

      {/* Weighted conference mic base */}
      <path
        d="M52 140 L60 123 C62 119 67 117 72 117 L108 117 C113 117 118 119 120 123 L128 140 C129 143 126 145 122 145 L58 145 C54 145 51 143 52 140 Z"
        fill="url(#pesMicBaseGrad)"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
      />
      {/* Top chamfer highlight on base */}
      <path
        d="M62 124 L118 124"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Subtle live mic LED */}
      <circle cx="90" cy="134" r="2.2" fill="#EF4444" opacity="0.9" />
      <circle cx="90" cy="134" r="5" fill="#EF4444" opacity="0.22" />

      {/* Gooseneck collar */}
      <rect x="84" y="109" width="12" height="10" rx="2" fill="#1F242C" />

      {/* Curved flexible gooseneck stem */}
      <path
        d="M90 112 C90 88, 86 64, 91 44 C93 34, 98 28, 102 25"
        fill="none"
        stroke="url(#pesMicStemGrad)"
        strokeWidth="5.2"
        strokeLinecap="round"
      />
      {/* Subtle metallic highlight along stem */}
      <path
        d="M89.2 110 C89.2 88, 85.4 64, 90.2 44 C92.2 35, 96.8 29, 100.5 26"
        fill="none"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Foam windscreen capsule */}
      <g transform="translate(105, 21) rotate(32)">
        <ellipse
          cx="0"
          cy="0"
          rx="11"
          ry="16"
          fill="url(#pesMicFoamGrad)"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="0.9"
        />
        <ellipse
          cx="-3"
          cy="-4"
          rx="3"
          ry="6"
          fill="rgba(255,255,255,0.09)"
        />
      </g>
    </svg>
  );
}

interface UnifiedChoiceOption {
  key: string;
  label: string;
  tone: string;
  onSelect: () => void;
}

export function InteractiveSceneStage({
  mode,
  state,
  economyMode,
  onResolveScene,
  onSkipScene,
  onAnswerPress,
  onAnswerConversation,
  onDismiss,
}: InteractiveSceneStageProps) {
  const sceneKey = useMemo(() => {
    if (!mode) return '';
    if (mode.kind === 'scene') return `scene:${mode.scene.id}`;
    if (mode.kind === 'press') return `press:${mode.press.id}`;
    return `conversation:${mode.conversation.id}`;
  }, [mode]);

  const [cameraShot, setCameraShot] = useState<CameraShot>('speaker');
  const [stageCue, setStageCue] = useState<StageActionCue>('enter');
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const cueTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCameraShot('speaker');
    setStageCue('enter');
    setPendingSubmit(false);
    if (cueTimerRef.current !== null) {
      window.clearTimeout(cueTimerRef.current);
      cueTimerRef.current = null;
    }
  }, [sceneKey]);

  useEffect(() => {
    return () => {
      if (cueTimerRef.current !== null) {
        window.clearTimeout(cueTimerRef.current);
        cueTimerRef.current = null;
      }
    };
  }, []);

  const handleCutToCoach = () => {
    setCameraShot('coach');
    setStageCue('talk');
  };

  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cueTimerRef.current !== null) {
          window.clearTimeout(cueTimerRef.current);
          cueTimerRef.current = null;
        }
        onDismiss();
        return;
      }
      if (
        cameraShot === 'speaker' &&
        (e.key === 'Enter' || e.key === ' ') &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        handleCutToCoach();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, cameraShot, onDismiss]);

  if (!mode) return null;

  const userClub = getUserClub(state);
  const envKey = resolveSceneEnvironment(mode);
  const envMeta = ENVIRONMENT_META[envKey];
  const isPressBackdrop =
    mode.kind === 'press' || (mode.kind === 'scene' && envKey === 'coletiva');
  const isEconomyMode = economyMode ?? Boolean(loadSettings().economyMode);
  const use3DStage =
    (mode.kind === 'press' || mode.kind === 'scene' || mode.kind === 'conversation') &&
    !isEconomyMode &&
    !webglFailed &&
    isWebGLAvailable();

  const interlocutorRole = resolveInterlocutorRole(mode);
  const useCustomCoachAvatar =
    Boolean(state.coach.appearance) || !state.coach.portraitUrl?.trim();
  const coachAppearance: PortraitAppearance = state.coach.appearance ?? {
    outfit:
      state.coach.outfit === 'terno'
        ? 'terno'
        : state.coach.outfit === 'moderno'
          ? 'polo'
          : 'agasalho',
  };

  let speakerName = '';
  let speakerRole = '';
  let sceneTitle = '';
  let dialogue = '';
  let sceneDay = state.currentDay;
  let conversationPlayerId: string | undefined;
  let conversationPlayerNationality: string | undefined;

  if (mode.kind === 'scene') {
    speakerName = mode.scene.speakerName;
    speakerRole = mode.scene.speakerRole;
    sceneTitle = mode.scene.title;
    dialogue = mode.scene.dialogue;
    sceneDay = mode.scene.day;
  } else if (mode.kind === 'press') {
    speakerName = 'Carla Vasconcelos';
    speakerRole = 'Imprensa · Coletiva Oficial';
    sceneTitle = 'Coletiva de Imprensa';
    dialogue = mode.press.question;
    sceneDay = mode.press.day;
  } else {
    const player = userClub.players.find((p) => p.id === mode.conversation.playerId);
    conversationPlayerId = player?.id ?? mode.conversation.playerId;
    conversationPlayerNationality = player?.nationality;
    speakerName = mode.conversation.playerName;
    speakerRole = player
      ? `${POSITION_LABEL_PT[player.position]} · Elenco Principal`
      : 'Atleta do Elenco';
    sceneTitle =
      mode.conversation.topic === 'minutos'
        ? 'Conversa no CT'
        : mode.conversation.topic === 'renovacao'
          ? 'Renovação Contratual'
          : 'Reunião Privada';
    dialogue = mode.conversation.message;
    sceneDay = mode.conversation.day;
  }

  const clubPrimary = userClub.colors.primary || '#1D4ED8';
  const interlocutorSeed =
    interlocutorRole === 'player'
      ? (conversationPlayerId ?? `player-${userClub.id}-${speakerName}`)
      : interlocutorRole === 'president'
        ? `president-${userClub.id}-${speakerName}`
        : `reporter-${speakerName}`;
  const interlocutorAccent =
    interlocutorRole === 'reporter' ? '#334155' : clubPrimary;
  const interlocutorAppearance: PortraitAppearance =
    interlocutorRole === 'president'
      ? { outfit: 'terno', mouthStyle: 'serio' }
      : interlocutorRole === 'player'
        ? resolvePlayerAppearanceByMeta(
            speakerName,
            conversationPlayerNationality,
            interlocutorSeed,
          )
        : { outfit: 'polo', mouthStyle: 'confiante' };
  const studioDeep = mixHex(clubPrimary, '#0E110F', 0.44);
  const studioMid = mixHex(clubPrimary, '#171C19', 0.64);
  const studioLit = mixHex(clubPrimary, '#262E29', 0.76);

  const isCoachPresentation =
    mode.kind === 'scene' && mode.scene.trigger === 'presentation';

  const triggerChoiceWithCue = (cue: StageActionCue, action: () => void) => {
    if (pendingSubmit) return;
    if (!use3DStage) {
      action();
      return;
    }
    setPendingSubmit(true);
    setStageCue(cue);
    if (cueTimerRef.current !== null) {
      window.clearTimeout(cueTimerRef.current);
    }
    cueTimerRef.current = window.setTimeout(() => {
      cueTimerRef.current = null;
      setPendingSubmit(false);
      action();
    }, cue === 'sign' ? 540 : 420);
  };

  const responseOptions: UnifiedChoiceOption[] =
    mode.kind === 'scene'
      ? mode.scene.choices.map((choice, idx) => {
          const isPositive =
            (choice.moraleDelta ?? 0) + (choice.boardDelta ?? 0) + (choice.supporterDelta ?? 0) >= 0;
          return {
            key: choice.id,
            label: choice.label,
            tone: resolveToneLabel(
              {
                morale: choice.moraleDelta,
                board: choice.boardDelta,
                supporter: choice.supporterDelta,
                cohesion: choice.cohesionDelta,
              },
              choice.label,
              idx,
            ),
            onSelect: () =>
              triggerChoiceWithCue(
                isCoachPresentation ? 'sign' : isPositive ? 'nod' : 'talk',
                () => onResolveScene(choice.id),
              ),
          };
        })
      : mode.kind === 'press'
        ? mode.press.options.map((option, idx) => {
            const isPositive =
              (option.moraleDelta ?? 0) + (option.boardDelta ?? 0) + (option.supporterDelta ?? 0) >= 0;
            return {
              key: option.id,
              label: option.label,
              tone: resolveToneLabel(
                {
                  morale: option.moraleDelta,
                  board: option.boardDelta,
                  supporter: option.supporterDelta,
                },
                option.label,
                idx,
              ),
              onSelect: () =>
                triggerChoiceWithCue(isPositive ? 'nod' : 'talk', () =>
                  onAnswerPress(option.id),
                ),
            };
          })
        : getConversationOptions(mode.conversation.topic).map((opt) => ({
            key: opt.decision,
            label: opt.label,
            tone: opt.tone,
            onSelect: () =>
              triggerChoiceWithCue(opt.decision === 'accept' ? 'nod' : 'talk', () =>
                onAnswerConversation(mode.conversation.id, opt.decision),
              ),
          }));

  const sponsorRows = [0, 1, 2, 3, 4];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={sceneTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-0 sm:p-4 [@media(max-height:540px)]:p-0"
    >
      <style>{`
        @keyframes pesStageCut {
          0% { opacity: 0; transform: scale(1.028); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes pesCameraFlashA {
          0%, 14% { opacity: 0; }
          18% { opacity: 0.48; }
          26% { opacity: 0; }
          54% { opacity: 0; }
          57% { opacity: 0.28; }
          66%, 100% { opacity: 0; }
        }
        @keyframes pesCameraFlashB {
          0%, 34% { opacity: 0; }
          38% { opacity: 0.36; }
          47% { opacity: 0; }
          78% { opacity: 0; }
          81% { opacity: 0.22; }
          90%, 100% { opacity: 0; }
        }
        @keyframes pesStudioBreathe {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-3px) scale(1.015); }
        }
        .pes-cut-in {
          animation: pesStageCut 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .pes-flash-a {
          animation: pesCameraFlashA 2.4s ease-out 1 both;
        }
        .pes-flash-b {
          animation: pesCameraFlashB 2.8s ease-out 1 both;
        }
        .pes-studio-breathe {
          animation: pesStudioBreathe 3.6s ease-in-out infinite;
          transform-origin: center bottom;
        }
      `}</style>

      {/* Edge-to-Edge 16:9 Cinematographic Stage (Zero Dashboard Cards) */}
      <div
        className="relative flex min-h-[100dvh] w-full max-w-[1200px] flex-col justify-between overflow-hidden bg-[#060A12] shadow-[0_32px_100px_rgba(0,0,0,0.95)] sm:min-h-0 sm:aspect-[16/9] sm:max-h-[92dvh] [@media(max-height:540px)]:h-[92dvh] [@media(max-height:540px)]:max-h-[92dvh] [@media(max-height:540px)]:min-h-0 [@media(max-height:540px)]:aspect-auto [@media(max-height:540px)]:rounded-[12px]"
      >
        {/* ================= BACKDROP LAYER ================= */}
        {use3DStage ? (
          <>
            <Suspense fallback={null}>
              <LazyPressConference3DStage
                clubPrimary={clubPrimary}
                clubSecondary={userClub.colors.secondary || '#FFFFFF'}
                clubShortName={userClub.shortName}
                clubName={userClub.name}
                sceneMode={
                  mode.kind === 'conversation'
                    ? 'conversation'
                    : isCoachPresentation && stageCue === 'sign'
                      ? 'signing'
                      : 'press'
                }
                actionCue={stageCue}
                cameraShot={cameraShot}
                coachSeed={state.coach.avatarSeed ?? 12}
                coachAppearance={coachAppearance}
                interlocutorSeed={interlocutorSeed}
                interlocutorRole={interlocutorRole}
                interlocutorAppearance={interlocutorAppearance}
                triggerFlashKey={`${sceneKey}-${cameraShot}`}
                onWebGLError={() => setWebglFailed(true)}
              />
            </Suspense>
            {/* Subtle cinema vignette preserving full 3D stage visibility */}
            <div
              className="pointer-events-none absolute inset-0 z-10 select-none"
              style={{
                background:
                  'radial-gradient(ellipse 94% 88% at 50% 44%, transparent 56%, rgba(4,7,14,0.68) 100%)',
              }}
            />
          </>
        ) : isPressBackdrop ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
            {/* Club Primary Studio Wall Base */}
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 72% 58% at 50% 24%, ${studioLit} 0%, ${studioMid} 48%, ${studioDeep} 100%)`,
              }}
            />

            {/* Step-and-Repeat PES 2021 Sponsor + ClubCrest Grid (soft depth-of-field) */}
            <div
              className="absolute -inset-6 flex flex-col justify-center gap-6 opacity-80 blur-[1.1px] sm:gap-7"
              style={{
                transform: 'perspective(900px) rotateX(2deg) scale(1.03)',
              }}
            >
              {sponsorRows.map((rowIdx) => (
                <div
                  key={rowIdx}
                  className="flex items-center justify-around gap-6 whitespace-nowrap sm:gap-10"
                  style={{
                    transform: rowIdx % 2 === 1 ? 'translateX(-4.5%)' : 'translateX(2%)',
                  }}
                >
                  {Array.from({ length: 8 }).map((_, colIdx) => {
                    const isCrestSlot = (rowIdx + colIdx) % 2 === 0;
                    if (isCrestSlot) {
                      return (
                        <div
                          key={`${rowIdx}-${colIdx}`}
                          className="flex shrink-0 items-center justify-center opacity-70"
                        >
                          <ClubCrest
                            shortName={userClub.shortName}
                            colors={userClub.colors}
                            pattern={userClub.badgePattern}
                            shape={userClub.badgeShape}
                            tier={userClub.tier}
                            size="sm"
                          />
                        </div>
                      );
                    }
                    const brand =
                      SPONSOR_BRANDS[(rowIdx * 3 + colIdx) % SPONSOR_BRANDS.length];
                    return (
                      <div
                        key={`${rowIdx}-${colIdx}`}
                        className="flex shrink-0 items-center justify-center"
                      >
                        <SponsorLogoMark brand={brand} />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Studio Overhead Key Lights + Soft Cinema Vignette */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 56% 42% at 50% 8%, rgba(255,255,255,0.16) 0%, transparent 70%), radial-gradient(ellipse 92% 84% at 50% 46%, transparent 40%, rgba(4,7,14,0.86) 100%), linear-gradient(to top, rgba(4,7,14,0.92) 0%, rgba(4,7,14,0.22) 36%, rgba(4,7,14,0.35) 100%)',
              }}
            />

            {/* Subtle Press Camera Flashes on Entrance */}
            <div
              key={`flash-a-${sceneKey}-${cameraShot}`}
              className="pes-flash-a absolute -top-12 -left-12 h-72 w-72 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(220,238,255,0.38) 32%, transparent 72%)',
              }}
            />
            <div
              key={`flash-b-${sceneKey}-${cameraShot}`}
              className="pes-flash-b absolute top-8 -right-12 h-64 w-64 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(220,238,255,0.32) 30%, transparent 70%)',
              }}
            />
          </div>
        ) : (
          /* Real Full-Screen 16:9 Photo Environment (CT / Vestiário / Estádio) */
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
            <img
              src={envMeta.bgUrl}
              alt={envMeta.label}
              className="h-full w-full scale-[1.02] object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 85% 78% at 50% 38%, rgba(8,14,26,0.12) 0%, rgba(5,9,18,0.84) 100%), linear-gradient(to top, rgba(5,9,18,0.95) 0%, rgba(5,9,18,0.42) 38%, rgba(5,9,18,0.22) 72%, rgba(5,9,18,0.58) 100%)',
              }}
            />
          </div>
        )}

        {/* ================= MINIMAL TOP BROADCAST WATERMARK ================= */}
        <div className="pointer-events-none relative z-30 flex items-center justify-between px-4 pt-3 sm:px-6 sm:pt-4">
          <div className="flex items-center gap-2.5 opacity-90">
            <ClubCrest
              shortName={userClub.shortName}
              colors={userClub.colors}
              pattern={userClub.badgePattern}
              shape={userClub.badgeShape}
              tier={userClub.tier}
              size="xs"
            />
            <div className="flex items-center gap-2 text-[11px] tracking-[0.14em] text-white/80 uppercase drop-shadow">
              <span className="font-display font-bold text-white">{userClub.name}</span>
              <span className="text-white/35">·</span>
              <span className="text-[10px] font-semibold text-white/65">{envMeta.label}</span>
            </div>
          </div>

          <div className="hidden text-[10px] font-semibold tracking-[0.14em] text-white/55 uppercase tabular-nums sm:block">
            {formatCareerDate(sceneDay, state.seasonYear)} · {state.seasonYear}
          </div>
        </div>

        {/* ================= SHOT 1: INTERLOCUTOR (SPEAKER) ================= */}
        {cameraShot === 'speaker' && (
          <div
            key={`shot-speaker-${sceneKey}`}
            onClick={handleCutToCoach}
            className="pes-cut-in relative z-20 flex flex-1 cursor-pointer flex-col justify-end"
          >
            {/* Interlocutor Avatar Blended into Studio Depth (2D fallback only) */}
            {!use3DStage && (
              <div className="pointer-events-none absolute inset-x-0 top-0 bottom-24 flex items-end justify-center overflow-hidden sm:bottom-20">
                {/* Soft Studio Rim Backlight */}
                <div
                  className="animate-pulse absolute bottom-6 h-72 w-72 rounded-full opacity-35 blur-3xl sm:h-80 sm:w-80"
                  style={{ backgroundColor: clubPrimary }}
                />
                <div
                  className="pes-studio-breathe relative flex items-end justify-center"
                  style={{
                    WebkitMaskImage: PORTRAIT_BOTTOM_BLEND_MASK,
                    maskImage: PORTRAIT_BOTTOM_BLEND_MASK,
                  }}
                >
                  <div
                    className="drop-shadow-[0_18px_40px_rgba(0,0,0,0.75)] [&_svg]:border-0 [&_svg]:bg-transparent"
                    style={{
                      WebkitMaskImage: PORTRAIT_AVATAR_STAGE_MASK,
                      maskImage: PORTRAIT_AVATAR_STAGE_MASK,
                    }}
                  >
                    <PortraitAvatar
                      seed={interlocutorSeed}
                      name={speakerName}
                      size={260}
                      accentColor={interlocutorAccent}
                      appearance={interlocutorAppearance}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Clean Broadcast Subtitle Bar (Edge-to-Edge Gradient, Zero Box Clutter) */}
            <div className="scene-lower-third relative z-30 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-5 pt-14 pb-12 sm:px-10 sm:pt-16 sm:pb-11 [@media(max-height:540px)]:px-4 [@media(max-height:540px)]:pt-4 [@media(max-height:540px)]:pb-9">
              <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6 [@media(max-height:540px)]:flex-row [@media(max-height:540px)]:items-end [@media(max-height:540px)]:gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-4 w-1 shrink-0"
                      style={{ backgroundColor: clubPrimary }}
                      aria-hidden="true"
                    />
                    <span className="font-display text-lg font-bold tracking-[0.06em] text-white uppercase sm:text-2xl [@media(max-height:540px)]:text-base">
                      {speakerName}
                    </span>
                    <span className="text-[10px] font-semibold tracking-[0.12em] text-white/60 uppercase sm:text-[11px]">
                      {speakerRole}
                    </span>
                  </div>

                  <p className="mt-2 max-w-3xl text-sm leading-relaxed font-medium text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-lg [@media(max-height:540px)]:mt-1 [@media(max-height:540px)]:line-clamp-3 [@media(max-height:540px)]:text-xs [@media(max-height:540px)]:leading-snug">
                    &ldquo;{dialogue}&rdquo;
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCutToCoach();
                  }}
                  className="focus-ring group inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 self-end border-b-2 border-white/80 bg-white/10 px-5 py-2 font-display text-sm font-bold tracking-[0.14em] text-white uppercase backdrop-blur-sm transition-all hover:bg-white hover:text-[#111412] [@media(max-height:540px)]:min-h-[36px] [@media(max-height:540px)]:px-4 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:text-xs"
                >
                  <span>Responder</span>
                  <ChevronRightIcon
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= SHOT 2: COACH BEHIND PRESS DESK ================= */}
        {cameraShot === 'coach' && (
          <div
            key={`shot-coach-${sceneKey}`}
            className="pes-cut-in relative z-20 flex flex-1 flex-col justify-end"
          >
            {/* Coach Centered Behind the Desk (2D fallback only) */}
            {!use3DStage && (
              <div
                className={`pointer-events-none absolute inset-x-0 top-0 flex items-end justify-center overflow-hidden ${
                  isPressBackdrop ? 'bottom-[21%] sm:bottom-[19%]' : 'bottom-28 sm:bottom-24'
                }`}
              >
                {/* Soft Studio Key Rim behind Coach */}
                <div
                  className="animate-pulse absolute bottom-2 h-64 w-64 rounded-full opacity-30 blur-3xl sm:h-72 sm:w-72"
                  style={{ backgroundColor: clubPrimary }}
                />
                <div
                  className="pes-studio-breathe relative flex items-end justify-center"
                  style={{
                    WebkitMaskImage: isPressBackdrop
                      ? 'linear-gradient(to bottom, black 82%, transparent 100%)'
                      : PORTRAIT_BOTTOM_BLEND_MASK,
                    maskImage: isPressBackdrop
                      ? 'linear-gradient(to bottom, black 82%, transparent 100%)'
                      : PORTRAIT_BOTTOM_BLEND_MASK,
                  }}
                >
                  {useCustomCoachAvatar ? (
                    <div
                      className="drop-shadow-[0_16px_36px_rgba(0,0,0,0.8)] [&_svg]:border-0 [&_svg]:bg-transparent"
                      style={{
                        WebkitMaskImage: PORTRAIT_AVATAR_STAGE_MASK,
                        maskImage: PORTRAIT_AVATAR_STAGE_MASK,
                      }}
                    >
                      <PortraitAvatar
                        seed={state.coach.avatarSeed ?? 12}
                        name={state.coach.name}
                        size={260}
                        accentColor={clubPrimary}
                        appearance={coachAppearance}
                      />
                    </div>
                  ) : (
                    <img
                      src={state.coach.portraitUrl}
                      alt={state.coach.name}
                      className="relative h-[320px] w-auto max-w-[78%] object-contain object-bottom drop-shadow-[0_16px_36px_rgba(0,0,0,0.8)] sm:h-[360px]"
                      style={{
                        WebkitMaskImage: PORTRAIT_RADIAL_MASK,
                        maskImage: PORTRAIT_RADIAL_MASK,
                      }}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Warm Honey-Oak Wood Press Desk + Centered Gooseneck Microphone (2D fallback only) */}
            {!use3DStage && isPressBackdrop && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[27%] sm:h-[24%]">
                {/* Contact Shadow along top of desk */}
                <div className="absolute -top-4 inset-x-0 h-5 bg-gradient-to-t from-black/55 to-transparent" />

                {/* Tabletop Surface (Warm Honey Oak + Subtle Wood Grain) */}
                <div
                  className="relative h-full w-full"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(178deg, rgba(255,244,224,0.04) 0px, rgba(255,244,224,0.04) 2px, rgba(58,32,12,0.06) 2px, rgba(58,32,12,0.06) 6px), linear-gradient(180deg, #D5A36B 0%, #B98047 22%, #8F5B2D 54%, #573316 88%, #2E1A0B 100%)',
                  }}
                >
                  {/* Illuminated Studio Front Top Bevel */}
                  <div
                    className="h-[3px] w-full"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(255,232,196,0.22) 0%, rgba(255,243,220,0.72) 50%, rgba(255,232,196,0.22) 100%)',
                    }}
                  />
                  {/* Soft Overhead Studio Reflection on Wood */}
                  <div
                    className="absolute inset-x-0 top-0 h-14"
                    style={{
                      background:
                        'radial-gradient(ellipse 46% 90% at 50% 0%, rgba(255,241,214,0.24) 0%, transparent 72%)',
                    }}
                  />
                </div>

                {/* Centered Gooseneck Microphone in Front of Coach */}
                <div className="absolute -top-[74px] left-1/2 z-30 -translate-x-1/2 sm:-top-[98px]">
                  <GooseneckMicrophoneSvg />
                </div>
              </div>
            )}

            {/* Ultra-Clean 3 Response Options Overlay (PES 2021 Master League Style) */}
            <div className="scene-lower-third relative z-30 max-h-[82%] overflow-y-auto bg-gradient-to-t from-black/92 via-black/70 to-transparent px-4 pt-10 pb-12 sm:px-10 sm:pt-12 sm:pb-11 [@media(max-height:540px)]:px-4 [@media(max-height:540px)]:pt-3 [@media(max-height:540px)]:pb-9">
              <div className="mx-auto max-w-3xl">
                {/* Subtle Context Strip + Back to Speaker */}
                <div className="mb-2.5 flex items-center justify-between gap-3 [@media(max-height:540px)]:mb-1.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3.5 w-1 shrink-0"
                      style={{ backgroundColor: clubPrimary }}
                      aria-hidden="true"
                    />
                    <span className="shrink-0 font-display text-sm font-bold tracking-[0.08em] text-white uppercase sm:text-base [@media(max-height:540px)]:text-xs">
                      {state.coach.name}
                    </span>
                    <span className="hidden truncate text-xs text-white/55 sm:inline">
                      — &ldquo;{dialogue}&rdquo;
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCameraShot('speaker')}
                    className="focus-ring inline-flex min-h-[32px] shrink-0 items-center gap-0.5 text-[11px] font-medium tracking-wide text-white/60 transition-colors hover:text-white"
                  >
                    <ChevronLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pergunta</span>
                  </button>
                </div>

                {/* Clean Dialogue Choices (Phrase + 1 Discreet Tone Indicator, Zero Badge Spam) */}
                <div className="flex flex-col gap-2 [@media(max-height:540px)]:gap-1.5">
                  {responseOptions.map((opt, idx) => (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={pendingSubmit}
                      onClick={opt.onSelect}
                      className="focus-ring group flex min-h-[40px] w-full items-center justify-between gap-4 border-l-[3px] border-white/25 bg-[#151816]/85 px-4 py-2.5 text-left backdrop-blur-md transition-colors duration-150 hover:border-white hover:bg-[#222623]/95 disabled:opacity-70 sm:py-3 [@media(max-height:540px)]:min-h-[36px] [@media(max-height:540px)]:px-3 [@media(max-height:540px)]:py-1.5"
                    >
                      <div className="flex min-w-0 items-baseline gap-3">
                        <span className="text-[11px] font-semibold tabular-nums text-white/40 transition-colors group-hover:text-white/90">
                          0{idx + 1}
                        </span>
                        <span className="text-xs leading-snug font-semibold text-white/95 sm:text-sm [@media(max-height:540px)]:text-xs">
                          {opt.label}
                        </span>
                      </div>

                      <span className="shrink-0 text-[10px] font-semibold tracking-[0.14em] text-white/50 uppercase transition-colors group-hover:text-white/90">
                        {opt.tone}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= DISCREET BOTTOM-LEFT PES 2021 [≡ Pular] CONTROL ================= */}
        <div className="scene-skip-controls absolute bottom-3 left-4 z-40 flex items-center gap-3 sm:bottom-3.5 sm:left-6 [@media(max-height:540px)]:bottom-2">
          <button
            type="button"
            onClick={mode.kind === 'scene' ? onSkipScene : onDismiss}
            className="focus-ring group inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-white/65 uppercase transition-colors hover:text-white"
          >
            <span className="inline-flex h-4 w-5 items-center justify-center rounded-[2px] border border-white/35 bg-black/50 text-white/80 transition-colors group-hover:border-white/80 group-hover:text-white">
              <MenuLinesIcon className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span>Pular</span>
          </button>

          {mode.kind === 'scene' && (
            <>
              <span className="text-white/25" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={onDismiss}
                className="focus-ring text-[11px] font-medium tracking-[0.1em] text-white/45 uppercase transition-colors hover:text-white/85"
              >
                Adiar
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * PROVA DE CONCEITO Nº 1 — APRESENTAÇÃO DE CONTRATAÇÃO (transfer_presentation)
 * ============================================================================ */

export interface TransferPresentationOverlayProps {
  event: PresentationEvent<TransferPresentationPayload> | null;
  economyMode?: boolean;
  onConfirmShirtNumber?: (
    playerId: string,
    chosenNumber: number,
    preferredNumber?: number,
  ) => void;
  onComplete: () => void;
}

function formatTransferFeeLabel(
  fee: number,
  transferType: TransferPresentationPayload['transferType'],
): string {
  if (transferType === 'livre') return 'Passe livre';
  if (transferType === 'base') return 'Base';
  if (transferType === 'emprestimo' && fee <= 0) return 'Empréstimo';
  if (fee >= 1_000_000) {
    const millions = fee / 1_000_000;
    const formatted =
      millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1).replace('.', ',');
    return `R$ ${formatted}M`;
  }
  if (fee >= 1_000) {
    return `R$ ${Math.round(fee / 1_000)} mil`;
  }
  if (fee > 0) {
    return `R$ ${fee.toLocaleString('pt-BR')}`;
  }
  return 'Sem custo';
}

function formatTransferTypeLabel(
  transferType: TransferPresentationPayload['transferType'],
): string {
  switch (transferType) {
    case 'compra':
      return 'Contratação Definitiva';
    case 'livre':
      return 'Agente Livre';
    case 'emprestimo':
      return 'Empréstimo Oficial';
    case 'base':
      return 'Promoção da Base';
  }
}

export function TransferPresentationOverlay({
  event,
  economyMode = false,
  onConfirmShirtNumber,
  onComplete,
}: TransferPresentationOverlayProps) {
  const [webglFailed, setWebglFailed] = useState(false);

  const initialShirtNumber = useMemo(() => {
    if (!event) return 9;
    const { payload } = event;
    if (
      typeof payload.preferredShirtNumber === 'number' &&
      Number.isFinite(payload.preferredShirtNumber) &&
      payload.preferredShirtNumber >= 1 &&
      payload.preferredShirtNumber <= 99
    ) {
      return Math.floor(payload.preferredShirtNumber);
    }
    return resolveValidShirtNumber(payload.shirtNumber, payload.playerPosition);
  }, [event]);

  const [selectedShirtNumber, setSelectedShirtNumber] = useState<number>(initialShirtNumber);
  const [transferCue, setTransferCue] = useState<StageActionCue>('enter');
  const [isSigningContract, setIsSigningContract] = useState(false);
  const signTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setWebglFailed(false);
    setSelectedShirtNumber(initialShirtNumber);
    setTransferCue('enter');
    setIsSigningContract(false);
    if (signTimerRef.current !== null) {
      window.clearTimeout(signTimerRef.current);
      signTimerRef.current = null;
    }
  }, [event?.id, initialShirtNumber]);

  useEffect(() => {
    return () => {
      if (signTimerRef.current !== null) {
        window.clearTimeout(signTimerRef.current);
        signTimerRef.current = null;
      }
    };
  }, []);

  const effectivePlayerId = event?.payload.playerId ?? event?.playerId;

  const finalizeTransferConfirmation = () => {
    if (event && effectivePlayerId && onConfirmShirtNumber) {
      const clamped = Math.max(1, Math.min(99, Math.floor(selectedShirtNumber) || initialShirtNumber));
      onConfirmShirtNumber(effectivePlayerId, clamped, event.payload.preferredShirtNumber);
    }
    onComplete();
  };

  const handleConfirmAndContinue = () => {
    if (isSigningContract) return;
    const canAnimate3DSign = !economyMode && !webglFailed && isWebGLAvailable();
    if (!canAnimate3DSign) {
      finalizeTransferConfirmation();
      return;
    }
    setIsSigningContract(true);
    setTransferCue('sign');
    if (signTimerRef.current !== null) {
      window.clearTimeout(signTimerRef.current);
    }
    signTimerRef.current = window.setTimeout(() => {
      signTimerRef.current = null;
      setIsSigningContract(false);
      finalizeTransferConfirmation();
    }, 620);
  };

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (signTimerRef.current !== null) {
          window.clearTimeout(signTimerRef.current);
          signTimerRef.current = null;
        }
        onComplete();
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        handleConfirmAndContinue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, selectedShirtNumber, isSigningContract, onComplete, onConfirmShirtNumber]);

  if (!event) return null;

  const { payload } = event;
  const clubPrimary = payload.clubColors.primary || '#1D4ED8';
  const clubSecondary = payload.clubColors.secondary || '#FFFFFF';
  const shirtNum = Math.max(1, Math.min(99, Math.floor(selectedShirtNumber) || initialShirtNumber));
  const feeLabel = formatTransferFeeLabel(payload.transferFee, payload.transferType);
  const transferTypeLabel = formatTransferTypeLabel(payload.transferType);
  const contractLabel =
    payload.contractYears === 1 ? '1 ano' : `${payload.contractYears} anos`;
  const isEconomyMode = Boolean(economyMode);

  const playerAppearance = resolvePlayerAppearanceByMeta(
    payload.playerName,
    payload.playerNationality,
    effectivePlayerId ?? payload.playerName,
  );

  const quickShirtOptions = (() => {
    const candidates: number[] = [];
    if (
      typeof payload.preferredShirtNumber === 'number' &&
      payload.preferredShirtNumber >= 1 &&
      payload.preferredShirtNumber <= 99
    ) {
      candidates.push(Math.floor(payload.preferredShirtNumber));
    }
    for (const num of [7, 9, 10, 11, 19, 23]) {
      if (!candidates.includes(num)) candidates.push(num);
    }
    return candidates.slice(0, 6);
  })();

  const hasStarRequest = Boolean(
    payload.isStarSigning &&
      typeof payload.preferredShirtNumber === 'number' &&
      payload.preferredShirtNumber >= 1 &&
      payload.preferredShirtNumber <= 99,
  );
  const honoredStarRequest =
    hasStarRequest && shirtNum === Math.floor(payload.preferredShirtNumber ?? 0);

  const clubCrestColors = {
    primary: clubPrimary,
    secondary: clubSecondary,
    accent: clubSecondary,
  };

  /* ================= MODO ECONÔMICO: CARD COMPACTO SEM WEBGL ================= */
  if (isEconomyMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={event.title}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      >
        <div
          className="max-h-[92dvh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-[14px] border border-white/15 bg-[#0A111F] text-white shadow-2xl"
          style={{ borderTop: `3px solid ${clubPrimary}` }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <ClubCrest
                shortName={payload.clubShortName}
                colors={clubCrestColors}
                clubName={payload.clubName}
                size="sm"
              />
              <div>
                <p className="text-[10px] font-semibold tracking-[0.14em] text-white/55 uppercase">
                  Apresentação Oficial
                </p>
                <p className="font-display text-sm font-bold tracking-[0.06em] uppercase">
                  {payload.clubName}
                </p>
              </div>
            </div>
            <span className="rounded-[2px] border border-white/20 bg-white/5 px-2 py-0.5 font-display text-xs font-bold tracking-[0.12em] text-white/90 uppercase tabular-nums">
              OVR {payload.overall} · #{shirtNum}
            </span>
          </div>

          <div className="flex items-center gap-4 px-5 py-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden bg-[#0E1729]">
              <PortraitAvatar
                seed={effectivePlayerId ?? payload.playerName}
                name={payload.playerName}
                size={80}
                accentColor={clubPrimary}
                appearance={playerAppearance}
              />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-xl font-bold tracking-[0.04em] uppercase">
                {payload.playerName}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-white/70">
                {payload.playerPosition} · {transferTypeLabel}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-white/80">
                <span>
                  <span className="text-white/50">Valor:</span> {feeLabel}
                </span>
                <span>
                  <span className="text-white/50">Contrato:</span> {contractLabel}
                </span>
              </div>
            </div>
          </div>

          {effectivePlayerId && (
            <div className="border-t border-white/10 bg-white/[0.025] px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold tracking-[0.14em] text-white/65 uppercase">
                  Número da Camisa
                </span>
                {hasStarRequest && (
                  <span
                    className="rounded px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: honoredStarRequest
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(245, 158, 11, 0.16)',
                      color: honoredStarRequest ? '#6EE7B7' : '#FDE68A',
                      border: `1px solid ${
                        honoredStarRequest
                          ? 'rgba(16, 185, 129, 0.4)'
                          : 'rgba(245, 158, 11, 0.4)'
                      }`,
                    }}
                  >
                    Pedido da estrela: Camisa #{payload.preferredShirtNumber}
                  </span>
                )}
              </div>
              {hasStarRequest && (
                <p className="mt-1 text-[11px] text-white/60">
                  Atender ao pedido aumenta moral do reforço e impulsiona vendas de camisas.
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {quickShirtOptions.map((num) => {
                  const isSelected = shirtNum === num;
                  const isPreferred = hasStarRequest && num === payload.preferredShirtNumber;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSelectedShirtNumber(num)}
                      className="focus-ring rounded border px-2.5 py-1 text-xs font-bold tabular-nums transition-colors"
                      style={
                        isSelected
                          ? {
                              backgroundColor: clubPrimary,
                              borderColor: 'rgba(255,255,255,0.85)',
                              color: '#FFFFFF',
                            }
                          : isPreferred
                            ? {
                                backgroundColor: 'rgba(245, 158, 11, 0.12)',
                                borderColor: 'rgba(245, 158, 11, 0.5)',
                                color: '#FDE68A',
                              }
                            : {
                                backgroundColor: 'rgba(255,255,255,0.05)',
                                borderColor: 'rgba(255,255,255,0.14)',
                                color: '#CBD5E1',
                              }
                      }
                    >
                      #{num}
                    </button>
                  );
                })}
                <label className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-semibold text-white/60 uppercase">
                  <span>Outro</span>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={selectedShirtNumber}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) {
                        setSelectedShirtNumber(Math.max(1, Math.min(99, val)));
                      }
                    }}
                    aria-label="Número personalizado da camisa"
                    className="w-14 rounded border border-white/20 bg-black/50 px-2 py-1 text-center text-xs font-bold tabular-nums text-white focus:border-white/60 focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="border-t border-white/10 bg-black/25 px-5 py-3">
            <p className="text-xs leading-relaxed text-white/85">
              &ldquo;{payload.presentationText}&rdquo;
            </p>
            <p className="mt-1 text-[10px] font-semibold tracking-[0.12em] text-white/50 uppercase">
              — {payload.coachName}
            </p>
          </div>

          <div className="sticky bottom-0 z-10 flex items-center justify-between border-t border-white/10 bg-[#0A111F] px-5 py-3">
            <button
              type="button"
              onClick={onComplete}
              className="focus-ring text-[11px] font-semibold tracking-[0.12em] text-white/60 uppercase hover:text-white"
            >
              Pular
            </button>
            <button
              type="button"
              onClick={handleConfirmAndContinue}
              className="focus-ring inline-flex items-center gap-1.5 border-b-2 border-white/80 bg-white/10 px-4 py-1.5 font-display text-xs font-bold tracking-[0.14em] text-white uppercase hover:bg-white hover:text-[#111412]"
            >
              <span>Continuar</span>
              <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ================= MODO CINEMATOGRÁFICO 3D 16:9 PES 2021 MASTER LEAGUE ================= */
  const use3DStage = !webglFailed && isWebGLAvailable();
  const studioDeep = mixHex(clubPrimary, '#0E110F', 0.44);
  const studioMid = mixHex(clubPrimary, '#171C19', 0.64);
  const studioLit = mixHex(clubPrimary, '#262E29', 0.76);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-0 sm:p-4 [@media(max-height:540px)]:p-0"
    >
      <style>{`
        @keyframes pesTransferCut {
          0% { opacity: 0; transform: scale(1.028); }
          100% { opacity: 1; transform: scale(1); }
        }
        .pes-transfer-in {
          animation: pesTransferCut 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div className="pes-transfer-in relative flex min-h-[100dvh] w-full max-w-[1200px] flex-col justify-between overflow-hidden bg-[#060A12] shadow-[0_32px_100px_rgba(0,0,0,0.95)] sm:min-h-0 sm:aspect-[16/9] sm:max-h-[92dvh] [@media(max-height:540px)]:h-[92dvh] [@media(max-height:540px)]:max-h-[92dvh] [@media(max-height:540px)]:min-h-0 [@media(max-height:540px)]:aspect-auto [@media(max-height:540px)]:rounded-[12px]">
        {/* ================= 3D STAGE BACKDROP (player_3d.glb IN CLUB COLORS) ================= */}
        {use3DStage ? (
          <>
            <Suspense fallback={null}>
              <LazyPressConference3DStage
                modeKind="scene"
                sceneMode={isSigningContract ? 'signing' : 'press'}
                actionCue={transferCue}
                speakerRole="player"
                cameraShot="speaker"
                clubPrimary={clubPrimary}
                clubSecondary={clubSecondary}
                clubShortName={payload.clubShortName}
                clubName={payload.clubName}
                interlocutorSeed={effectivePlayerId ?? payload.playerName}
                interlocutorAppearance={playerAppearance}
                triggerFlashKey={`transfer-${event.id}`}
                onWebGLError={() => setWebglFailed(true)}
              />
            </Suspense>
            <div
              className="pointer-events-none absolute inset-0 z-10 select-none"
              style={{
                background:
                  'radial-gradient(ellipse 94% 88% at 50% 44%, transparent 52%, rgba(4,7,14,0.72) 100%)',
              }}
            />
          </>
        ) : (
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 72% 58% at 50% 24%, ${studioLit} 0%, ${studioMid} 48%, ${studioDeep} 100%)`,
              }}
            />
            <div className="absolute inset-x-0 top-0 bottom-[21%] flex items-end justify-center overflow-hidden">
              <div
                className="drop-shadow-[0_18px_40px_rgba(0,0,0,0.82)] [&_svg]:border-0 [&_svg]:bg-transparent"
                style={{
                  WebkitMaskImage: PORTRAIT_AVATAR_STAGE_MASK,
                  maskImage: PORTRAIT_AVATAR_STAGE_MASK,
                }}
              >
                <PortraitAvatar
                  seed={effectivePlayerId ?? payload.playerName}
                  name={payload.playerName}
                  size={260}
                  accentColor={clubPrimary}
                  appearance={playerAppearance}
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= TOP BROADCAST HEADER ================= */}
        <div className="pointer-events-none relative z-30 flex items-center justify-between gap-4 px-4 pt-3 sm:px-6 sm:pt-4">
          <div className="flex items-center gap-2.5 opacity-95">
            <ClubCrest
              shortName={payload.clubShortName}
              colors={clubCrestColors}
              clubName={payload.clubName}
              size="xs"
            />
            <div className="flex items-center gap-2 text-[11px] tracking-[0.14em] text-white/85 uppercase drop-shadow">
              <span className="font-display font-bold text-white">{payload.clubName}</span>
              <span className="text-white/35">·</span>
              <span className="text-[10px] font-semibold text-white/75">
                APRESENTAÇÃO OFICIAL
              </span>
            </div>
          </div>

          <span className="rounded-[2px] border border-white/25 bg-black/45 px-2.5 py-0.5 font-display text-xs font-bold tracking-[0.14em] text-white/95 uppercase tabular-nums backdrop-blur-sm">
            OVR {payload.overall} · #{shirtNum}
          </span>
        </div>

        {/* ================= CLEAN BROADCAST LOWER-THIRD OVERLAY ================= */}
        <div className="scene-lower-third relative z-30 max-h-[82%] overflow-y-auto bg-gradient-to-t from-black/95 via-black/82 to-transparent px-5 pt-14 pb-12 sm:px-10 sm:pt-16 sm:pb-11 [@media(max-height:540px)]:px-4 [@media(max-height:540px)]:pt-4 [@media(max-height:540px)]:pb-9">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span
                  className="h-5 w-1 shrink-0"
                  style={{ backgroundColor: clubPrimary }}
                  aria-hidden="true"
                />
                <h2 className="font-display text-2xl font-extrabold tracking-[0.06em] text-white uppercase sm:text-3xl">
                  {payload.playerName}
                </h2>
                <span className="text-xs font-semibold tracking-[0.14em] text-white/75 uppercase">
                  {payload.playerPosition}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold tracking-[0.1em] text-white/75 uppercase tabular-nums">
                <span>{transferTypeLabel}</span>
                <span className="text-white/30">·</span>
                <span>{feeLabel}</span>
                <span className="text-white/30">·</span>
                <span>Contrato: {contractLabel}</span>
              </div>

              <p className="mt-2 max-w-3xl text-sm leading-relaxed font-medium text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-base">
                &ldquo;{payload.presentationText}&rdquo;{' '}
                <span className="text-[11px] font-semibold tracking-[0.1em] text-white/60 uppercase">
                  — {payload.coachName}
                </span>
              </p>

              {/* Seletor discreto de Número da Camisa */}
              {effectivePlayerId && (
                <div className="mt-3 rounded-lg border border-white/12 bg-black/55 px-3 py-2 backdrop-blur-md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold tracking-[0.14em] text-white/70 uppercase">
                      Escolher Número da Camisa
                    </span>
                    {hasStarRequest && (
                      <span
                        className="rounded px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: honoredStarRequest
                            ? 'rgba(16, 185, 129, 0.2)'
                            : 'rgba(245, 158, 11, 0.2)',
                          color: honoredStarRequest ? '#6EE7B7' : '#FDE68A',
                          border: `1px solid ${
                            honoredStarRequest
                              ? 'rgba(16, 185, 129, 0.45)'
                              : 'rgba(245, 158, 11, 0.45)'
                          }`,
                        }}
                      >
                        Pedido da estrela: Camisa #{payload.preferredShirtNumber} — atende moral e vendas!
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {quickShirtOptions.map((num) => {
                      const isSelected = shirtNum === num;
                      const isPreferred = hasStarRequest && num === payload.preferredShirtNumber;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setSelectedShirtNumber(num)}
                          className="focus-ring rounded border px-2.5 py-1 text-[11px] font-bold tabular-nums transition-colors"
                          style={
                            isSelected
                              ? {
                                  backgroundColor: clubPrimary,
                                  borderColor: 'rgba(255,255,255,0.9)',
                                  color: '#FFFFFF',
                                }
                              : isPreferred
                                ? {
                                    backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                    borderColor: 'rgba(245, 158, 11, 0.55)',
                                    color: '#FDE68A',
                                  }
                                : {
                                    backgroundColor: 'rgba(255,255,255,0.06)',
                                    borderColor: 'rgba(255,255,255,0.16)',
                                    color: '#E2E8F0',
                                  }
                          }
                        >
                          #{num}
                        </button>
                      );
                    })}
                    <label className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-semibold text-white/65 uppercase tabular-nums">
                      <span>1–99</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={selectedShirtNumber}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (!Number.isNaN(val)) {
                            setSelectedShirtNumber(Math.max(1, Math.min(99, val)));
                          }
                        }}
                        aria-label="Número personalizado da camisa"
                        className="w-14 rounded border border-white/25 bg-black/60 px-2 py-1 text-center text-[11px] font-bold tabular-nums text-white focus:border-white/75 focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isSigningContract}
              onClick={handleConfirmAndContinue}
              className="focus-ring group inline-flex shrink-0 items-center justify-center gap-1.5 self-end border-b-2 border-white/80 bg-white/10 px-5 py-2 font-display text-sm font-bold tracking-[0.14em] text-white uppercase backdrop-blur-sm transition-all hover:bg-white hover:text-[#111412] disabled:opacity-75"
            >
              <span>{isSigningContract ? 'Assinando...' : 'Continuar'}</span>
              <ChevronRightIcon
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* ================= DISCREET BOTTOM-LEFT PES 2021 [≡ Pular] CONTROL ================= */}
        <div className="scene-skip-controls absolute bottom-3 left-4 z-40 flex items-center gap-3 sm:bottom-3.5 sm:left-6 [@media(max-height:540px)]:bottom-2">
          <button
            type="button"
            onClick={onComplete}
            className="focus-ring group inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-white/65 uppercase transition-colors hover:text-white"
          >
            <span className="inline-flex h-4 w-5 items-center justify-center rounded-[2px] border border-white/35 bg-black/50 text-white/80 transition-colors group-hover:border-white/80 group-hover:text-white">
              <MenuLinesIcon className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span>Pular</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export interface PlayerFarewellOverlayProps {
  event: PresentationEvent<PlayerFarewellPayload> | null;
  economyMode?: boolean;
  onComplete: () => void;
}

export function PlayerFarewellOverlay({
  event,
  economyMode = false,
  onComplete,
}: PlayerFarewellOverlayProps) {
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    setWebglFailed(false);
  }, [event?.id]);

  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, onComplete]);

  if (!event) return null;

  const { payload } = event;
  const effectiveTier = resolveEffectivePresentationTier(event, { economyMode });
  const clubPrimary = payload.clubColors.primary || '#1D4ED8';
  const clubSecondary = payload.clubColors.secondary || '#FFFFFF';
  const shirtNum = resolveValidShirtNumber(payload.shirtNumber, payload.playerPosition);
  const clubCrestColors = {
    primary: clubPrimary,
    secondary: clubSecondary,
    accent: clubSecondary,
  };
  const isIdol = payload.identificationTier === 'idolo';
  const identificationLabel = isIdol ? 'ÍDOLO DO CLUBE' : 'IDENTIFICADO';
  const loyaltyPct = Math.max(0, Math.min(100, Math.round(payload.loyalty)));
  const feeLabel =
    payload.transferFee > 0 ? formatTransferFeeLabel(payload.transferFee, 'compra') : null;
  const farewellAppearance = resolvePlayerAppearanceByMeta(
    payload.playerName,
    undefined,
    event.playerId ?? payload.playerName,
  );

  /* ================= MODO COMPACTO (economyMode / basic) ================= */
  if (economyMode || effectiveTier === 'basic') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={event.title}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      >
        <div
          className="max-h-[92dvh] w-full max-w-lg overflow-x-hidden overflow-y-auto rounded-[14px] border border-white/15 bg-[#0A111F] text-white shadow-2xl"
          style={{ borderTop: `3px solid ${isIdol ? '#F59E0B' : '#10B981'}` }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <ClubCrest
                shortName={payload.clubShortName}
                colors={clubCrestColors}
                clubName={payload.clubName}
                size="sm"
              />
              <div>
                <p className="text-[10px] font-semibold tracking-[0.14em] text-white/55 uppercase">
                  Despedida Oficial
                </p>
                <p className="font-display text-sm font-bold tracking-[0.06em] uppercase">
                  {payload.clubName}
                </p>
              </div>
            </div>
            <span
              className="rounded px-2 py-0.5 text-[10px] font-bold tracking-[0.14em] uppercase"
              style={{
                backgroundColor: isIdol ? 'rgba(245,158,11,0.18)' : 'rgba(16,185,129,0.18)',
                color: isIdol ? '#FCD34D' : '#6EE7B7',
                border: `1px solid ${isIdol ? 'rgba(245,158,11,0.45)' : 'rgba(16,185,129,0.45)'}`,
              }}
            >
              {identificationLabel}
            </span>
          </div>

          <div className="flex items-center gap-4 px-5 py-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden bg-[#0E1729]">
              <PortraitAvatar
                seed={event.playerId ?? payload.playerName}
                name={payload.playerName}
                size={80}
                accentColor={clubPrimary}
                appearance={farewellAppearance}
              />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-xl font-bold tracking-[0.04em] uppercase">
                {payload.playerName}
              </h2>
              <p className="mt-0.5 text-xs font-medium tabular-nums text-white/70">
                {payload.playerPosition} · Camisa #{shirtNum} · OVR {payload.overall}
              </p>

              {/* Barra de Amor pelo Clube */}
              <div className="mt-2">
                <div className="flex items-center justify-between text-[10px] font-semibold tracking-[0.1em] uppercase tabular-nums">
                  <span className="text-white/60">Amor pelo Clube</span>
                  <span style={{ color: isIdol ? '#FCD34D' : '#6EE7B7' }}>{loyaltyPct}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${loyaltyPct}%`,
                      backgroundColor: isIdol ? '#F59E0B' : '#10B981',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-white/10 bg-black/20 px-5 py-2.5 text-center tabular-nums">
            <div>
              <div className="text-[10px] font-semibold text-white/50 uppercase">Jogos</div>
              <div className="text-sm font-bold text-white">{payload.appearances}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-white/50 uppercase">Gols</div>
              <div className="text-sm font-bold text-white">{payload.goals}</div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-white/50 uppercase">Assistências</div>
              <div className="text-sm font-bold text-white">{payload.assists}</div>
            </div>
          </div>

          <div className="border-t border-white/10 bg-black/30 px-5 py-3">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-white/55 uppercase tabular-nums">
              Destino: <span className="text-white/90">{payload.destinationClubName}</span>
              {feeLabel ? ` · ${feeLabel}` : ''}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-white/90">
              &ldquo;{payload.farewellQuote}&rdquo;
            </p>
          </div>

          <div className="sticky bottom-0 z-10 flex items-center justify-between border-t border-white/10 bg-[#0A111F] px-5 py-3">
            <button
              type="button"
              onClick={onComplete}
              className="focus-ring text-[11px] font-semibold tracking-[0.12em] text-white/60 uppercase hover:text-white"
            >
              Pular
            </button>
            <button
              type="button"
              onClick={onComplete}
              className="focus-ring inline-flex items-center gap-1.5 border-b-2 border-white/80 bg-white/10 px-4 py-1.5 font-display text-xs font-bold tracking-[0.14em] text-white uppercase hover:bg-white hover:text-[#111412]"
            >
              <span>Continuar</span>
              <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ================= MODO CINEMATOGRÁFICO 3D 16:9 PES 2021 MASTER LEAGUE ================= */
  const use3DStage = !webglFailed && isWebGLAvailable();
  const studioDeep = mixHex(clubPrimary, '#0E110F', 0.44);
  const studioMid = mixHex(clubPrimary, '#171C19', 0.64);
  const studioLit = mixHex(clubPrimary, '#262E29', 0.76);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-0 sm:p-4 [@media(max-height:540px)]:p-0"
    >
      <style>{`
        @keyframes pesFarewellCut {
          0% { opacity: 0; transform: scale(1.028); }
          100% { opacity: 1; transform: scale(1); }
        }
        .pes-farewell-in {
          animation: pesFarewellCut 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div className="pes-farewell-in relative flex min-h-[100dvh] w-full max-w-[1200px] flex-col justify-between overflow-hidden bg-[#060A12] shadow-[0_32px_100px_rgba(0,0,0,0.95)] sm:min-h-0 sm:aspect-[16/9] sm:max-h-[92dvh] [@media(max-height:540px)]:h-[92dvh] [@media(max-height:540px)]:max-h-[92dvh] [@media(max-height:540px)]:min-h-0 [@media(max-height:540px)]:aspect-auto [@media(max-height:540px)]:rounded-[12px]">
        {/* ================= 3D STAGE BACKDROP (player_3d.glb IN CLUB COLORS) ================= */}
        {use3DStage ? (
          <>
            <Suspense fallback={null}>
              <LazyPressConference3DStage
                clubPrimary={clubPrimary}
                clubSecondary={clubSecondary}
                clubShortName={payload.clubShortName}
                clubName={payload.clubName}
                modeKind="scene"
                sceneMode="farewell"
                actionCue="enter"
                speakerRole="player"
                cameraShot="speaker"
                interlocutorSeed={event.playerId ?? payload.playerName}
                interlocutorAppearance={farewellAppearance}
                triggerFlashKey={`farewell-${event.id}`}
                onWebGLError={() => setWebglFailed(true)}
              />
            </Suspense>
            <div
              className="pointer-events-none absolute inset-0 z-10 select-none"
              style={{
                background:
                  'radial-gradient(ellipse 94% 88% at 50% 44%, transparent 52%, rgba(4,7,14,0.72) 100%)',
              }}
            />
          </>
        ) : (
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 72% 58% at 50% 24%, ${studioLit} 0%, ${studioMid} 48%, ${studioDeep} 100%)`,
              }}
            />
            <div className="absolute inset-x-0 top-0 bottom-[21%] flex items-end justify-center overflow-hidden">
              <div
                className="drop-shadow-[0_18px_40px_rgba(0,0,0,0.82)] [&_svg]:border-0 [&_svg]:bg-transparent"
                style={{
                  WebkitMaskImage: PORTRAIT_AVATAR_STAGE_MASK,
                  maskImage: PORTRAIT_AVATAR_STAGE_MASK,
                }}
              >
                <PortraitAvatar
                  seed={event.playerId ?? payload.playerName}
                  name={payload.playerName}
                  size={260}
                  accentColor={clubPrimary}
                  appearance={farewellAppearance}
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= TOP BROADCAST HEADER ================= */}
        <div className="pointer-events-none relative z-30 flex items-start justify-between gap-4 px-4 pt-3 sm:px-6 sm:pt-4">
          <div className="flex items-center gap-2.5 opacity-95">
            <ClubCrest
              shortName={payload.clubShortName}
              colors={clubCrestColors}
              clubName={payload.clubName}
              size="xs"
            />
            <div className="flex items-center gap-2 text-[11px] tracking-[0.14em] text-white/85 uppercase drop-shadow">
              <span className="font-display font-bold text-white">{payload.clubName}</span>
              <span className="text-white/35">·</span>
              <span className="text-[10px] font-semibold text-white/75">
                Despedida Oficial
              </span>
            </div>
          </div>

          {/* Club Identification Badge + Love for the Club Bar */}
          <div className="flex flex-col items-end gap-1.5">
            <span
              className="rounded-[2px] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.16em] uppercase backdrop-blur-sm"
              style={{
                backgroundColor: isIdol ? 'rgba(245,158,11,0.22)' : 'rgba(16,185,129,0.22)',
                color: isIdol ? '#FDE68A' : '#A7F3D0',
                border: `1px solid ${isIdol ? 'rgba(251,191,36,0.55)' : 'rgba(52,211,153,0.55)'}`,
              }}
            >
              {identificationLabel}
            </span>
            <div className="w-36 sm:w-44">
              <div className="flex items-center justify-between text-[10px] font-semibold tracking-[0.12em] text-white/75 uppercase tabular-nums drop-shadow">
                <span>Amor pelo Clube</span>
                <span className="font-bold" style={{ color: isIdol ? '#FCD34D' : '#6EE7B7' }}>
                  {loyaltyPct}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/55">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${loyaltyPct}%`,
                    backgroundColor: isIdol ? '#F59E0B' : '#10B981',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ================= LOWER-THIRD BROADCAST OVERLAY ================= */}
        <div className="scene-lower-third relative z-30 max-h-[82%] overflow-y-auto bg-gradient-to-t from-black/95 via-black/82 to-transparent px-5 pt-16 pb-12 sm:px-10 sm:pt-20 sm:pb-11 [@media(max-height:540px)]:px-4 [@media(max-height:540px)]:pt-4 [@media(max-height:540px)]:pb-9">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span
                  className="h-5 w-1 shrink-0"
                  style={{ backgroundColor: isIdol ? '#F59E0B' : clubPrimary }}
                  aria-hidden="true"
                />
                <h2 className="font-display text-2xl font-extrabold tracking-[0.06em] text-white uppercase sm:text-3xl">
                  {payload.playerName}
                </h2>
                <span className="font-display text-sm font-bold tracking-[0.14em] text-white/80 uppercase tabular-nums">
                  {payload.playerPosition} · #{shirtNum} · OVR {payload.overall}
                </span>
              </div>

              {/* Career Passage Summary + Transfer Destination */}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold tracking-[0.1em] text-white/75 uppercase tabular-nums">
                <span>
                  <strong className="text-white">{payload.appearances}</strong> Jogos
                </span>
                <span className="text-white/30">·</span>
                <span>
                  <strong className="text-white">{payload.goals}</strong> Gols
                </span>
                <span className="text-white/30">·</span>
                <span>
                  <strong className="text-white">{payload.assists}</strong> Assistências
                </span>
                <span className="text-white/30">·</span>
                <span>
                  Destino: <strong className="text-white">{payload.destinationClubName}</strong>
                  {feeLabel ? ` (${feeLabel})` : ''}
                </span>
              </div>

              {/* Emotional Farewell Quote */}
              <p className="mt-2.5 max-w-3xl text-sm leading-relaxed font-medium text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-base">
                &ldquo;{payload.farewellQuote}&rdquo;
              </p>
            </div>

            <button
              type="button"
              onClick={onComplete}
              className="focus-ring group inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 self-end border-b-2 border-white/80 bg-white/10 px-5 py-2 font-display text-sm font-bold tracking-[0.14em] text-white uppercase backdrop-blur-sm transition-all hover:bg-white hover:text-[#111412] [@media(max-height:540px)]:min-h-[36px] [@media(max-height:540px)]:px-4 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:text-xs"
            >
              <span>Continuar</span>
              <ChevronRightIcon
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* ================= DISCREET BOTTOM-LEFT PES 2021 [≡ Pular] CONTROL ================= */}
        <div className="scene-skip-controls absolute bottom-3 left-4 z-40 flex items-center gap-3 sm:bottom-3.5 sm:left-6 [@media(max-height:540px)]:bottom-2">
          <button
            type="button"
            onClick={onComplete}
            className="focus-ring group inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-white/65 uppercase transition-colors hover:text-white"
          >
            <span className="inline-flex h-4 w-5 items-center justify-center rounded-[2px] border border-white/35 bg-black/50 text-white/80 transition-colors group-hover:border-white/80 group-hover:text-white">
              <MenuLinesIcon className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span>Pular</span>
          </button>
        </div>
      </div>
    </div>
  );
}
