import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  INDIVIDUAL_TRAINING_LABELS,
  computePlayerStars,
} from '../../game/cm16Systems';
import { buildClubNarrativeSnapshot } from '../../game/careerNarrativeEngine';
import {
  computeDressingRoomHierarchy,
  computePlayerPersonality,
} from '../../game/deepSystems';
import type { ScreenNavigationIntent } from '../../game/careerGuidance';
import {
  formatHistoryInjuryReturn,
  formatInjurySeverity,
  projectPlayerAvailability,
} from '../../game/playerAvailability';
import { getTransferWindowStatus } from '../../game/marketDealsEngine';
import { formatCurrencyShortBRL, getUserClub, selectSaleBuyerClub } from '../../game/simulationLoop';
import type {
  GameState,
  IndividualTrainingFocus,
  Player,
  PlayerPosition,
  PlayerPromise,
  PositionGroup,
  TeamMeetingTone,
} from '../../game/types';
import {
  POSITION_LABEL_PT,
  formatCareerDate,
  getPlayerImportance,
  getPositionGroup,
} from '../../game/worldGenerator';
import {
  DeepAnalysisSection,
  StatusPill,
  SubTabStrip,
} from '../ui/PranchetaUI';
import { ClubLifePanel } from './ClubLifePanel';
import { SquadDataCenter } from './SquadDataCenter';

const Player3DPreview = lazy(() =>
  import('./Player3DPreview').then((m) => ({ default: m.Player3DPreview }))
);
import {
  AlertTriangleIcon,
  CheckMarkIcon,
  CloseCrossIcon,
  ContractPenIcon,
  MedicalCrossIcon,
  ScoutGlassIcon,
  SocialFeedIcon,
  SquadJerseyIcon,
  StarCrestIcon,
  TransferArrowsIcon,
  TrendDownIcon,
  TrendFlatIcon,
  TrendUpIcon,
} from './PranchetaIcons';

interface SquadViewProps {
  state: GameState;
  initialIntent?: (ScreenNavigationIntent & { nonce: number }) | null;
  actionFeedback?: string | null;
  onRenewContract: (playerId: string, extraYears?: number, weeklyWage?: number) => void;
  onSellPlayer: (playerId: string) => void;
  onLoanPlayer?: (playerId: string, targetClubId: string) => void;
  onToggleLoanList?: (playerId: string) => void;
  onAcceptLoanOffer?: (offerId: string) => void;
  onRejectLoanOffer?: (offerId: string) => void;
  onStartPlayerConversation?: (playerId: string) => void;
  onAnswerConversation?: (conversationId: string, decision: 'accept' | 'decline') => void;
  onSetIndividualTraining?: (playerId: string, focus: IndividualTrainingFocus) => void;
  onSetPositionRetraining?: (playerId: string, targetPosition: PlayerPosition | null) => string;
  onCreateMentoringPair?: (mentorId: string, menteeId: string) => string;
  onRemoveMentoringPair?: (pairId: string) => void;
  onMedicalRiskDecision?: (playerId: string, mode: 'poupar' | 'intensivo' | 'sacrificio') => string;
  onRegisterPromise?: (playerId: string, kind: PlayerPromise['kind']) => string;
  onHoldTeamMeeting?: (tone: TeamMeetingTone) => string;
  onPraisePlayer?: (playerId: string) => void;
  onCriticizePlayer?: (playerId: string) => void;
}

const POS_MAP_COORDS: Record<PlayerPosition, { x: number; y: number }> = {
  GK: { x: 16, y: 45 },
  LB: { x: 42, y: 16 },
  CB: { x: 38, y: 45 },
  RB: { x: 42, y: 74 },
  DM: { x: 64, y: 45 },
  CM: { x: 88, y: 45 },
  AM: { x: 112, y: 45 },
  LW: { x: 118, y: 17 },
  RW: { x: 118, y: 73 },
  ST: { x: 138, y: 45 },
};

type FilterMode =
  | 'ALL'
  | 'STARTERS'
  | PositionGroup
  | 'AVAILABLE'
  | 'INJURED'
  | 'EXPIRING'
  | 'YOUTH'
  | 'NEGOTIABLE';
type PlayerTab = 'atributos' | 'situacao' | 'desempenho' | 'historico' | 'conversas';
type SortKey = 'position' | 'overall' | 'age' | 'stamina' | 'morale' | 'goals';
type SquadTableViewMode = 'resumido' | 'detalhado' | 'fichas';
type DeepSquadTab = 'dressing_room' | 'data_center';

function buildPlayerCareerStory(params: {
  player: Player;
  club: ReturnType<typeof getUserClub>;
  isStarter: boolean;
  clubAvgOverall: number;
  openConvCount: number;
  availability: ReturnType<typeof projectPlayerAvailability> | null;
}): { tone: 'positive' | 'warning' | 'danger' | 'info' | 'club'; text: string } {
  const { player, club, isStarter, clubAvgOverall, openConvCount, availability } = params;
  if (player.injuredDays > 0) {
    const ret = availability?.injury?.returnDateLabel;
    return {
      tone: 'danger',
      text: ret
        ? `No departamento médico por mais ${player.injuredDays} dia(s), com retorno previsto para ${ret}.`
        : `Em recuperação no departamento médico (${player.injuredDays} dia(s) fora).`,
    };
  }
  if (player.suspensionMatches > 0) {
    return {
      tone: 'warning',
      text: `Cumprindo gancho de ${player.suspensionMatches} jogo(s) — opção descansada para a sequência.`,
    };
  }
  if (openConvCount > 0) {
    return {
      tone: 'warning',
      text: 'Pediu conversa no vestiário — vale ouvir agora para proteger a harmonia do grupo.',
    };
  }
  if (player.contractYears <= 1) {
    return {
      tone: 'warning',
      text: isStarter
        ? 'Titular em último ano de contrato — vale renovar antes que rivais avancem.'
        : 'Entra no último ano de vínculo — hora de decidir entre renovar ou negociar.',
    };
  }
  if (player.age <= 21 && player.potential >= clubAvgOverall + 4) {
    return {
      tone: 'info',
      text: `Promessa Sub-21 (potencial ${player.potential}) pedindo espaço e minutos para evoluir.`,
    };
  }
  if (player.morale < 58) {
    return {
      tone: 'warning',
      text: 'Insatisfeito no vestiário — uma conversa direta ou sequência em campo pode virar o jogo.',
    };
  }
  if (isStarter && player.morale >= 80) {
    return {
      tone: 'positive',
      text:
        club.captainId === player.id
          ? 'Capitão embalado e referência absoluta dentro de campo e no vestiário.'
          : 'Titular em alta no CT, confiante e totalmente alinhado ao plano de jogo.',
    };
  }
  const roleLabel = isStarter ? 'Titular' : getPlayerImportance(player, club);
  return {
    tone: 'club',
    text: `${roleLabel} com condição em ${player.stamina}% e moral em ${player.morale}% — pronto para ajudar.`,
  };
}

const GROUP_ORDER: Record<PositionGroup, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };

function getSquadPositionPillClasses(pos: PlayerPosition): string {
  if (pos === 'GK') return 'border-[#F59E0B]/45 bg-[#F59E0B]/18 text-[#FCD34D]';
  if (pos === 'CB' || pos === 'LB' || pos === 'RB') {
    return 'border-[#3B82F6]/45 bg-[#3B82F6]/18 text-[#93C5FD]';
  }
  if (pos === 'DM' || pos === 'CM') {
    return 'border-[#06B6D4]/45 bg-[#06B6D4]/18 text-[#67E8F9]';
  }
  if (pos === 'AM') return 'border-[#A855F7]/45 bg-[#A855F7]/20 text-[#D8B4FE]';
  if (pos === 'LW' || pos === 'RW') {
    return 'border-[#10B981]/45 bg-[#10B981]/18 text-[#6EE7B7]';
  }
  return 'border-[#F43F5E]/45 bg-[#F43F5E]/18 text-[#FDA4AF]';
}

function getSquadOvrSquareClasses(ovr: number): string {
  if (ovr >= 82) return 'border-[#22C55E]/70 bg-[#14532D] text-[#86EFAC]';
  if (ovr >= 75) return 'border-[#4ADE80]/50 bg-[#16A34A]/30 text-[#4ADE80]';
  if (ovr >= 68) return 'border-[#F59E0B]/50 bg-[#B45309]/30 text-[#FCD34D]';
  return 'border-[#FB7185]/50 bg-[#BE123C]/30 text-[#FDA4AF]';
}

function getSquadMetricBarColor(value: number): string {
  if (value >= 80) return '#22C55E';
  if (value >= 68) return '#84CC16';
  if (value >= 55) return '#F59E0B';
  return '#FB7185';
}

function formatPlayerFootAndHeight(player: Player): string {
  const foot =
    player.preferredFoot === 'left'
      ? 'Esq'
      : player.preferredFoot === 'both'
        ? 'Amb'
        : 'Dir';
  let cm = player.heightCm;
  if (!cm) {
    let hash = 0;
    for (let i = 0; i < player.id.length; i += 1) {
      hash = (hash * 31 + player.id.charCodeAt(i)) % 997;
    }
    if (player.position === 'GK') cm = 185 + (hash % 11);
    else if (player.position === 'CB') cm = 181 + (hash % 12);
    else if (player.position === 'ST') cm = 176 + (hash % 13);
    else cm = 170 + (hash % 14);
  }
  return `${foot} · ${(cm / 100).toFixed(2).replace('.', ',')}m`;
}

function normalizeSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function sanitizeAmpersand(text: string): string {
  return text.replace(/\s*&\s*/g, ' e ');
}

interface FifaAttrItem {
  key: string;
  label: string;
  value: number;
  boostedByTraining: boolean;
}

interface FifaAttrGroups {
  tecnicos: FifaAttrItem[];
  mentais: FifaAttrItem[];
  fisicos: FifaAttrItem[];
}

function buildFifaAttributeGroups(
  player: Player,
  personality: ReturnType<typeof computePlayerPersonality> | null
): FifaAttrGroups {
  const a = player.attributes;
  const focus: IndividualTrainingFocus = player.individualTraining ?? 'equilibrado';
  const boosted = new Set(INDIVIDUAL_TRAINING_LABELS[focus].boostedKeys);
  const clamp = (v: number) => Math.max(1, Math.min(99, Math.round(v)));
  const item = (key: string, label: string, value: number): FifaAttrItem => ({
    key,
    label,
    value: clamp(value),
    boostedByTraining: boosted.has(key),
  });

  const crossing = a.crossing ?? Math.round(a.pas * 0.85 + a.dri * 0.15);
  const longShot = a.longShot ?? Math.round(a.sho * 0.78 + a.phy * 0.22);
  const firstTouch = a.firstTouch ?? Math.round(a.dri * 0.65 + a.pas * 0.35);
  const heading =
    a.heading ?? Math.round(a.phy * 0.55 + (player.position === 'ST' ? a.sho : a.def) * 0.45);
  const marking = a.marking ?? Math.round(a.def * 0.8 + a.dec * 0.2);
  const movement = a.movement ?? Math.round(a.dec * 0.6 + a.pac * 0.4);
  const staminaAttr = a.staminaAttr ?? Math.round(a.phy * 0.7 + a.pac * 0.3);
  const composure = personality
    ? Math.round(personality.pressureResistance * 0.55 + a.dec * 0.3 + a.dri * 0.15)
    : Math.round(a.dec * 0.7 + a.vis * 0.3);
  const workRate = personality
    ? Math.round(personality.professionalism * 0.5 + personality.discipline * 0.25 + staminaAttr * 0.25)
    : Math.round(staminaAttr * 0.6 + a.ldr * 0.4);
  const jumping =
    player.position === 'GK'
      ? Math.round(a.gk * 0.55 + a.phy * 0.45)
      : Math.round(a.phy * 0.5 + heading * 0.35 + a.pac * 0.15);

  const tecnicos: FifaAttrItem[] = [
    item('sho', 'Finalização', a.sho),
    item('pas', 'Passe', a.pas),
    item('dri', 'Drible', a.dri),
    item('crossing', 'Cruzamento', crossing),
    item('longShot', 'Chute de Longe', longShot),
    item('firstTouch', 'Domínio', firstTouch),
    item('heading', 'Cabeceio', heading),
    item('def', 'Desarme', a.def),
    item('marking', 'Marcação', marking),
  ];

  if (player.position === 'GK') {
    tecnicos.push(item('gk', 'Reflexos', a.gk));
  }

  return {
    tecnicos,
    mentais: [
      item('vis', 'Visão de Jogo', a.vis),
      item('dec', 'Decisão', a.dec),
      item('movement', 'Movimentação', movement),
      item('ldr', 'Liderança', a.ldr),
      item('composure', 'Compostura', composure),
      item('workRate', 'Dedicação', workRate),
    ],
    fisicos: [
      item('pac', 'Velocidade', a.pac),
      item('phy', 'Força', a.phy),
      item('staminaAttr', 'Resistência', staminaAttr),
      item('jumping', 'Impulsão', jumping),
      item('fitness', 'Condição Física', player.stamina),
    ],
  };
}

function getFifaBarColor(value: number): string {
  if (value >= 80) return '#16A34A';
  if (value >= 70) return '#22C55E';
  if (value >= 60) return '#4ADE80';
  if (value >= 50) return '#A3E635';
  if (value >= 40) return '#F59E0B';
  return '#EF4444';
}

function detectSquadMobileLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth > window.innerHeight && window.innerHeight <= 540;
}

export function SquadView({
  state,
  initialIntent,
  actionFeedback,
  onRenewContract,
  onSellPlayer,
  onToggleLoanList,
  onAcceptLoanOffer,
  onRejectLoanOffer,
  onStartPlayerConversation,
  onAnswerConversation,
  onSetIndividualTraining,
  onSetPositionRetraining,
  onCreateMentoringPair,
  onRemoveMentoringPair,
  onMedicalRiskDecision,
  onRegisterPromise,
  onHoldTeamMeeting,
  onPraisePlayer,
  onCriticizePlayer,
}: SquadViewProps) {
  const userClub = getUserClub(state);
  const marketOpen = getTransferWindowStatus(state.currentDay).isOpen;
  const clubAvgOverall = useMemo(
    () =>
      Math.round(
        userClub.players.reduce((s, p) => s + p.overall, 0) / Math.max(1, userClub.players.length)
      ),
    [userClub.players]
  );
  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('position');
  const [sortDesc, setSortDesc] = useState(false);
  const [tableViewMode, setTableViewMode] = useState<SquadTableViewMode>('resumido');
  const [playerTab, setPlayerTab] = useState<PlayerTab>('atributos');
  const [selectedId, setSelectedId] = useState<string>(userClub.players[0]?.id ?? '');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [isLandscapeCompact, setIsLandscapeCompact] = useState<boolean>(() =>
    detectSquadMobileLandscape()
  );
  const [showLandscapePanels, setShowLandscapePanels] = useState(false);
  const [deepOpen, setDeepOpen] = useState(false);
  const [deepTab, setDeepTab] = useState<DeepSquadTab>('dressing_room');
  const deepSectionRef = useRef<HTMLDivElement | null>(null);
  const [confirmSellId, setConfirmSellId] = useState<string | null>(null);
  const [renewYears, setRenewYears] = useState<number>(2);
  const [renewWagePct, setRenewWagePct] = useState<number>(12);

  const narrative = useMemo(() => buildClubNarrativeSnapshot(state), [state]);
  const avgMorale = useMemo(
    () =>
      Math.round(
        userClub.players.reduce((s, p) => s + p.morale, 0) / Math.max(1, userClub.players.length)
      ),
    [userClub.players]
  );

  const openDeepSquad = (tab: DeepSquadTab) => {
    setDeepTab(tab);
    setDeepOpen(true);
    window.setTimeout(() => {
      deepSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    const updateViewport = () => {
      const next = detectSquadMobileLandscape();
      setIsLandscapeCompact(next);
      if (next) setMobileSheetOpen(false);
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
  }, []);

  const expiringPlayers = useMemo(
    () =>
      userClub.players
        .filter((p) => p.contractYears <= 1)
        .sort((a, b) => b.overall - a.overall),
    [userClub.players]
  );

  useEffect(() => {
    if (!initialIntent) return;
    if (initialIntent.squadFilter) {
      setFilter(initialIntent.squadFilter);
      if (initialIntent.squadFilter === 'EXPIRING' && expiringPlayers.length > 0) {
        setSelectedId((prev) =>
          expiringPlayers.some((p) => p.id === prev) ? prev : expiringPlayers[0].id
        );
      }
    }
    if (initialIntent.squadTab) {
      setPlayerTab(initialIntent.squadTab);
    }
    if (initialIntent.squadSortBy) {
      setSortBy(initialIntent.squadSortBy);
      setSortDesc(false);
    }
    setMobileSheetOpen(false);
  }, [initialIntent?.nonce]);

  const starterSet = useMemo(() => new Set(userClub.startingIds), [userClub.startingIds]);

  const filteredPlayers = useMemo(() => {
    const q = normalizeSearch(search.trim());
    return [...userClub.players]
      .filter((p) => {
        if (filter === 'STARTERS') {
          if (!starterSet.has(p.id)) return false;
        } else if (filter === 'GK' || filter === 'DEF' || filter === 'MID' || filter === 'FWD') {
          if (getPositionGroup(p.position) !== filter) return false;
        } else if (filter === 'AVAILABLE') {
          if (p.injuredDays > 0 || p.suspensionMatches > 0) return false;
        } else if (filter === 'INJURED') {
          if (p.injuredDays === 0 && p.suspensionMatches === 0) return false;
        } else if (filter === 'EXPIRING') {
          if (p.contractYears > 1) return false;
        } else if (filter === 'YOUTH') {
          if (p.age > 21) return false;
        } else if (filter === 'NEGOTIABLE') {
          if (!p.loanListed && starterSet.has(p.id)) return false;
        }
        if (
          q &&
          !normalizeSearch(p.name).includes(q) &&
          !normalizeSearch(POSITION_LABEL_PT[p.position]).includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'position') {
          cmp =
            GROUP_ORDER[getPositionGroup(a.position)] - GROUP_ORDER[getPositionGroup(b.position)] ||
            b.overall - a.overall;
        } else if (sortBy === 'overall') {
          cmp = b.overall - a.overall;
        } else if (sortBy === 'age') {
          cmp = a.age - b.age;
        } else if (sortBy === 'stamina') {
          cmp = b.stamina - a.stamina;
        } else if (sortBy === 'morale') {
          cmp = b.morale - a.morale;
        } else if (sortBy === 'goals') {
          cmp = b.goals - a.goals;
        }
        return sortDesc ? -cmp : cmp;
      });
  }, [userClub.players, filter, search, sortBy, sortDesc]);

  const selectedPlayer: Player | undefined =
    userClub.players.find((p) => p.id === selectedId) ?? filteredPlayers[0] ?? userClub.players[0];

  const handleSortClick = (key: SortKey) => {
    if (sortBy === key) setSortDesc((prev) => !prev);
    else {
      setSortBy(key);
      setSortDesc(false);
    }
  };

  const playerConvs = (state.conversations ?? []).filter(
    (c) => !selectedPlayer || c.playerId === selectedPlayer.id || !c.resolved
  );
  const hierarchy = useMemo(() => computeDressingRoomHierarchy(userClub), [userClub]);
  const selectedPersonality = useMemo(
    () => (selectedPlayer ? computePlayerPersonality(selectedPlayer) : null),
    [selectedPlayer]
  );
  const selectedAvailability = useMemo(
    () =>
      selectedPlayer
        ? projectPlayerAvailability(selectedPlayer, state, userClub.id)
        : null,
    [selectedPlayer, state, userClub.id]
  );

  const injuredOrSuspendedCount = useMemo(
    () => userClub.players.filter((p) => p.injuredDays > 0 || p.suspensionMatches > 0).length,
    [userClub.players]
  );
  const youthCount = useMemo(
    () => userClub.players.filter((p) => p.age <= 21).length,
    [userClub.players]
  );
  const negotiableCount = useMemo(
    () => userClub.players.filter((p) => p.loanListed || !starterSet.has(p.id)).length,
    [userClub.players, starterSet]
  );
  const openConvByPlayerId = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of state.conversations ?? []) {
      if (!c.resolved) {
        map.set(c.playerId, (map.get(c.playerId) ?? 0) + 1);
      }
    }
    return map;
  }, [state.conversations]);

  const selectedPlayerStory = useMemo(() => {
    if (!selectedPlayer) return null;
    return buildPlayerCareerStory({
      player: selectedPlayer,
      club: userClub,
      isStarter: starterSet.has(selectedPlayer.id),
      clubAvgOverall,
      openConvCount: openConvByPlayerId.get(selectedPlayer.id) ?? 0,
      availability: selectedAvailability,
    });
  }, [selectedPlayer, userClub, starterSet, clubAvgOverall, openConvByPlayerId, selectedAvailability]);

  return (
    <div
      className={
        isLandscapeCompact && !showLandscapePanels
          ? 'flex h-[calc(100dvh-60px)] flex-col gap-2 overflow-hidden'
          : 'space-y-3 sm:space-y-4'
      }
    >
      {/* Mobile Paisagem: CT/DataCenter sob demanda quando o usuário clicar em "Vestiário" */}
      {isLandscapeCompact && showLandscapePanels && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-white/[0.07] bg-[#191C1A]/95 px-3 py-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span className="font-semibold text-[#6CC4F5]">
                Vestiário · Harmonia {hierarchy.harmonyScore}%
              </span>
              <span className="text-white/60">
                Capitão: <strong className="text-white">{hierarchy.captain?.shortName ?? 'A definir'}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowLandscapePanels(false)}
              className="focus-ring inline-flex min-h-[36px] shrink-0 items-center rounded-[8px] border border-[#6CC4F5]/45 bg-[#6CC4F5]/15 px-2.5 py-1 text-[11px] font-bold text-[#6CC4F5] active:scale-[0.97]"
            >
              Voltar ao split 3D
            </button>
          </div>
          {onSetPositionRetraining &&
            onCreateMentoringPair &&
            onRemoveMentoringPair &&
            onMedicalRiskDecision &&
            onRegisterPromise &&
            onHoldTeamMeeting && (
              <ClubLifePanel
                state={state}
                club={userClub}
                onSetPositionRetraining={onSetPositionRetraining}
                onCreateMentoringPair={onCreateMentoringPair}
                onRemoveMentoringPair={onRemoveMentoringPair}
                onMedicalRiskDecision={onMedicalRiskDecision}
                onRegisterPromise={onRegisterPromise}
                onHoldTeamMeeting={onHoldTeamMeeting}
              />
            )}
          <SquadDataCenter
            state={state}
            club={userClub}
            selectedPlayerId={selectedId}
            onSelectPlayer={(p) => setSelectedId(p.id)}
            onRenewContract={(pid) => onRenewContract(pid)}
            onSellPlayer={onSellPlayer}
            onToggleLoanList={onToggleLoanList}
            onStartPlayerConversation={onStartPlayerConversation}
            onSetIndividualTraining={onSetIndividualTraining}
            initialExpiringOnly={initialIntent?.squadFilter === 'EXPIRING'}
          />
        </>
      )}

      {/* Header e Filtros — compacto em 1 faixa no mobile paisagem; Editorial "Meu Grupo de Jogadores" no Desktop */}
      {isLandscapeCompact ? (
        <div className="flex shrink-0 items-center gap-1.5 rounded-[12px] border border-white/[0.08] bg-[#1D201E]/95 px-2.5 py-1.5">
          <div className="relative w-32 shrink-0">
            <ScoutGlassIcon
              className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-white/45"
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar..."
              aria-label="Buscar jogador no elenco"
              className="focus-ring h-9 w-full rounded-[8px] border border-white/[0.1] bg-[#191C1A] py-1 pr-2 pl-7 text-xs text-white placeholder:text-white/40"
            />
          </div>

          <select
            aria-label="Ordenar elenco"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="focus-ring h-9 shrink-0 rounded-[8px] border border-white/[0.1] bg-[#191C1A] px-2 py-1 text-xs font-medium text-white"
          >
            <option value="position">Posição</option>
            <option value="overall">OVR</option>
            <option value="stamina">Cond.</option>
            <option value="age">Idade</option>
            <option value="goals">Gols</option>
          </select>

          <nav
            aria-label="Filtros de posição e situação do elenco"
            className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap"
          >
            {([
              { id: 'ALL', label: 'Todos' },
              { id: 'GK', label: 'Goleiros' },
              { id: 'DEF', label: 'Defesa' },
              { id: 'MID', label: 'Meio' },
              { id: 'FWD', label: 'Ataque' },
              { id: 'AVAILABLE', label: 'Disponíveis' },
              { id: 'INJURED', label: 'DM / Susp.' },
              {
                id: 'EXPIRING',
                label: expiringPlayers.length > 0 ? `≤ 1a (${expiringPlayers.length})` : '≤ 1a',
              },
              { id: 'YOUTH', label: 'Sub-21' },
            ] as const).map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`focus-ring inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-[2px] border px-2.5 text-[11px] uppercase tracking-wider transition-colors active:scale-[0.97] ${
                    active
                      ? 'border-white/[0.12] border-l-[3px] border-l-[var(--club-primary,#22C55E)] bg-[#282B28] font-bold text-white'
                      : 'border-white/[0.08] bg-[#141716] font-medium text-white/60 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setShowLandscapePanels((prev) => !prev)}
            className="focus-ring inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-[8px] border border-white/[0.12] bg-white/[0.05] px-2.5 text-[11px] font-semibold text-[#6CC4F5] active:scale-[0.97]"
          >
            {showLandscapePanels ? 'Ocultar CT' : 'Vestiário'}
          </button>
        </div>
      ) : (
        <>
          {/* Camada 1 — Cabeçalho Editorial "Meu Grupo de Jogadores" (Contexto antes de dados) */}
          <header className="flex flex-col gap-3 border-b border-white/[0.07] pb-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 h-10 w-[3px] shrink-0 rounded-[1px]"
                style={{
                  backgroundColor: 'var(--club-primary, #22C55E)',
                }}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold leading-none tracking-[-0.02em] text-white sm:text-[30px]">
                    Meu Elenco
                  </h1>
                  <StatusPill tone={narrative.dressingRoom.tone} size="xs" dot>
                    {sanitizeAmpersand(narrative.dressingRoom.badge)}
                  </StatusPill>
                  <span className="text-xs font-medium tabular-nums text-[#9EB2C9]">
                    {userClub.players.length} atletas · OVR {clubAvgOverall} · Moral {avgMorale}% · Harmonia{' '}
                    {hierarchy.harmonyScore}%
                  </span>
                </div>
                <p className="mt-1 text-xs leading-snug text-[#C6D4E5] sm:text-[13px]">
                  {sanitizeAmpersand(narrative.dressingRoom.headline)}
                  {narrative.squad.urgentGapLabel ? (
                    <span className="text-[#FFC53D]">
                      {' · '}
                      {sanitizeAmpersand(narrative.squad.urgentGapLabel)}
                    </span>
                  ) : null}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8FA4BE]">
                  <span>
                    Capitão:{' '}
                    <strong className="font-semibold text-white">
                      {hierarchy.captain?.shortName ?? 'A definir'}
                    </strong>
                  </span>
                  <span>
                    Líderes: <strong className="text-white">{hierarchy.leaders.length}</strong> · Sub-21:{' '}
                    <strong className="text-white">{youthCount}</strong>
                  </span>
                  {hierarchy.warnings.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#FFC53D]">
                      <AlertTriangleIcon className="h-3 w-3 shrink-0" aria-hidden />
                      <span>{sanitizeAmpersand(hierarchy.warnings[0])}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none">
                <ScoutGlassIcon
                  className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-white/45"
                  aria-hidden
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar atleta..."
                  aria-label="Buscar jogador no elenco"
                  className="focus-ring min-h-[38px] w-full rounded-[9px] border border-white/[0.09] bg-[#191C1A] py-1.5 pr-3 pl-8 text-xs text-white placeholder:text-white/40 sm:w-44"
                />
              </div>

              <select
                aria-label="Ordenar elenco"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="focus-ring min-h-[38px] rounded-[9px] border border-white/[0.09] bg-[#191C1A] px-2.5 py-1.5 text-xs font-medium text-white"
              >
                <option value="position">Ordenar: Posição</option>
                <option value="overall">Ordenar: OVR</option>
                <option value="morale">Ordenar: Moral</option>
                <option value="stamina">Ordenar: Condição</option>
                <option value="age">Ordenar: Idade</option>
                <option value="goals">Ordenar: Gols</option>
              </select>

              <button
                type="button"
                onClick={() => openDeepSquad('dressing_room')}
                className="p-interactive focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-[9px] border border-white/[0.09] bg-[#191C1A] px-3 py-1.5 text-xs font-semibold text-[#C6D4E5] hover:text-white"
              >
                <SquadJerseyIcon className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden />
                <span>Vestiário e CT</span>
              </button>
            </div>
          </header>

          {/* Camada 2 — Pílulas de Decisão de Carreira + Setores */}
          <nav
            aria-label="Filtros de carreira e posição do elenco"
            className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {([
              { id: 'ALL', label: 'Todos', count: userClub.players.length },
              { id: 'STARTERS', label: 'Titulares', count: starterSet.size },
              { id: 'YOUTH', label: 'Promessas Sub-21', count: youthCount },
              { id: 'EXPIRING', label: 'Contratos ≤ 1a', count: expiringPlayers.length },
              { id: 'INJURED', label: 'Depto. Médico', count: injuredOrSuspendedCount },
              { id: 'NEGOTIABLE', label: 'Reservas e Emprést.', count: negotiableCount },
            ] as const).map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`focus-ring inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border px-2.5 py-1 text-[11px] uppercase tracking-wider transition-colors ${
                    active
                      ? 'border-white/[0.12] border-l-[3px] font-bold text-white'
                      : 'border-white/[0.08] bg-[#141716] font-medium text-[#A6ACA7] hover:border-white/[0.16] hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          borderLeftColor: 'var(--club-primary, #22C55E)',
                          backgroundColor:
                            'color-mix(in srgb, var(--club-primary, #22C55E) 14%, #191C1A)',
                        }
                      : undefined
                  }
                >
                  <span>{item.label}</span>
                  <span className="rounded-[2px] border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none text-white/80">
                    {item.count}
                  </span>
                </button>
              );
            })}

            <span className="mx-1 h-4 w-px shrink-0 bg-white/[0.09]" aria-hidden="true" />

            {([
              { id: 'GK', label: 'GOL' },
              { id: 'DEF', label: 'DEF' },
              { id: 'MID', label: 'MEI' },
              { id: 'FWD', label: 'ATA' },
            ] as const).map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`focus-ring inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                    active
                      ? 'border-white/[0.16] border-l-[3px] border-l-[#22C55E] bg-[#282B28] text-white'
                      : 'border-white/[0.06] bg-[#141716]/60 text-[#A6ACA7] hover:border-white/[0.14] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </>
      )}

      {actionFeedback && (
        <div
          role="status"
          className="shrink-0 rounded-[10px] border border-[#10B981]/35 bg-[#10B981]/12 px-3.5 py-2 text-xs font-semibold text-[#86EFAC] sm:px-4 sm:py-2.5"
        >
          {sanitizeAmpersand(actionFeedback)}
        </div>
      )}

      {filter === 'EXPIRING' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#FFC53D]/30 bg-[#FFC53D]/10 px-3.5 py-2 text-xs text-white">
          <span>
            {expiringPlayers.length > 0
              ? `${expiringPlayers.length} atleta(s) com até 1 ano de vínculo. Selecione abaixo e abra Contrato para renovar ou negociar.`
              : 'Nenhum atleta em fim de contrato no elenco atual.'}
          </span>
          {selectedPlayer && selectedPlayer.contractYears <= 1 && playerTab !== 'situacao' && (
            <button
              type="button"
              onClick={() => setPlayerTab('situacao')}
              className="btn-action focus-ring min-h-[36px] shrink-0 rounded-[8px] px-3 py-1 text-[11px] font-bold sm:min-h-0"
            >
              Abrir Contrato de {selectedPlayer.shortName}
            </button>
          )}
        </div>
      )}

      <div
        className={
          isLandscapeCompact
            ? 'grid min-h-0 flex-1 grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] gap-2 overflow-hidden'
            : 'grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5'
        }
      >
        {/* Squad Table — EA FC / Console Clean (scroll independente em mobile paisagem) */}
        <div
          className={
            isLandscapeCompact
              ? 'game-scrollbar min-h-0 overflow-y-auto rounded-[12px] border border-white/[0.08] bg-[#1D201E]/95'
              : 'overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 lg:col-span-7'
          }
        >
          {!isLandscapeCompact && (
            <div className="hidden items-center justify-between gap-3 border-b border-white/[0.08] bg-[#151816]/85 px-4 py-2 sm:flex">
              <span className="text-[11px] font-semibold tabular-nums text-white/55">
                {filteredPlayers.length} atleta(s) · {starterSet.size} titulares escalados
              </span>
              <div className="inline-flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/50">
                  Visual:
                </span>
                <div
                  role="group"
                  aria-label="Modo de exibição do elenco"
                  className="inline-flex rounded-[6px] border border-white/[0.1] bg-[#111412] p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    aria-pressed={tableViewMode === 'fichas'}
                    onClick={() => setTableViewMode('fichas')}
                    className={`focus-ring rounded-[5px] px-2.5 py-1 font-bold transition-colors ${
                      tableViewMode === 'fichas'
                        ? 'p-selected text-white'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    Fichas
                  </button>
                  <button
                    type="button"
                    aria-pressed={tableViewMode === 'resumido'}
                    onClick={() => setTableViewMode('resumido')}
                    className={`focus-ring rounded-[5px] px-2.5 py-1 font-bold transition-colors ${
                      tableViewMode === 'resumido'
                        ? 'p-selected text-white'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    Resumido
                  </button>
                  <button
                    type="button"
                    aria-pressed={tableViewMode === 'detalhado'}
                    onClick={() => setTableViewMode('detalhado')}
                    className={`focus-ring rounded-[5px] px-2.5 py-1 font-bold transition-colors ${
                      tableViewMode === 'detalhado'
                        ? 'p-selected text-white'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    Detalhado
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            {(() => {
              if (!isLandscapeCompact && tableViewMode === 'fichas') {
                const leaders = filteredPlayers.filter(
                  (p) => p.id === userClub.captainId || p.attributes.ldr >= 78
                );
                const leaderIds = new Set(leaders.map((p) => p.id));
                const startersGroup = filteredPlayers.filter(
                  (p) => !leaderIds.has(p.id) && starterSet.has(p.id)
                );
                const usedIds = new Set([...leaderIds, ...startersGroup.map((p) => p.id)]);
                const prospectsGroup = filteredPlayers.filter(
                  (p) => !usedIds.has(p.id) && p.age <= 21
                );
                for (const p of prospectsGroup) usedIds.add(p.id);
                const benchGroup = filteredPlayers.filter((p) => !usedIds.has(p.id));

                const groups = [
                  {
                    id: 'lideres',
                    title: 'Líderes e Capitães',
                    badge: 'Voz do vestiário',
                    tone: '#E6B84C',
                    players: leaders,
                  },
                  {
                    id: 'titulares',
                    title: 'Titulares',
                    badge: 'Base do time',
                    tone: '#4ADE80',
                    players: startersGroup,
                  },
                  {
                    id: 'banco',
                    title: 'Opções de Banco',
                    badge: 'Rotação',
                    tone: '#6CC4F5',
                    players: benchGroup,
                  },
                  {
                    id: 'base',
                    title: 'Promessas da Base',
                    badge: 'Sub-21',
                    tone: '#C59B27',
                    players: prospectsGroup,
                  },
                ].filter((g) => g.players.length > 0);

                if (groups.length === 0) {
                  return (
                    <div className="p-6 text-center text-xs text-white/55">
                      Nenhum atleta encontrado com os filtros atuais.
                    </div>
                  );
                }

                return (
                  <div className="space-y-5 p-3.5 sm:p-4">
                    {groups.map((group) => (
                      <section key={group.id} aria-label={group.title}>
                        <div className="mb-2.5 flex items-center justify-between border-b border-white/[0.08] pb-1.5">
                          <h3 className="font-display text-base font-bold uppercase tracking-[0.04em] text-[#E1E3DF]">
                            {group.title}
                          </h3>
                          <span
                            className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]"
                            style={{
                              color: group.tone,
                              backgroundColor: 'rgba(255,255,255,0.05)',
                            }}
                          >
                            {group.badge} · {group.players.length}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {group.players.map((p) => {
                            const isSelected = p.id === selectedPlayer?.id;
                            const isCaptain = p.id === userClub.captainId;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => {
                                  setSelectedId(p.id);
                                  setMobileSheetOpen(true);
                                }}
                                className={`focus-ring relative rounded-[6px] border p-3 text-left transition-all ${
                                  isSelected
                                    ? 'p-selected bg-[#282B28]'
                                    : 'border-white/[0.08] bg-[#191C1A] hover:border-white/20 hover:bg-[#232724]'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute -top-1.5 left-3.5 h-2 w-7 rounded-sm bg-gradient-to-b from-[#8D909A] to-[#43474F] shadow-sm"
                                />
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-bold uppercase tabular-nums text-[#E1E3DF]">
                                        {POSITION_LABEL_PT[p.position]}
                                      </span>
                                      {isCaptain && (
                                        <span className="rounded bg-[#E6B84C]/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#E6B84C]">
                                          Capitão
                                        </span>
                                      )}
                                      {p.injuredDays > 0 && (
                                        <span className="rounded bg-[#B91C1C]/25 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#FCA5A5]">
                                          DM {p.injuredDays}d
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-1 truncate font-display text-base font-bold leading-tight text-white">
                                      {p.shortName}
                                    </p>
                                    <p className="text-[11px] text-[#A8ACA8]">
                                      {p.age} anos · {p.goals}G {p.assists}A · Moral {p.morale}%
                                    </p>
                                  </div>
                                  <div
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border font-display text-lg font-bold tabular-nums ${getSquadOvrSquareClasses(
                                      p.overall
                                    )}`}
                                  >
                                    {p.overall}
                                  </div>
                                </div>
                                <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5 text-[10px] text-[#A8ACA8]">
                                  <span className="tabular-nums">Condição {p.stamina}%</span>
                                  <span className="tabular-nums">
                                    {formatCurrencyShortBRL(p.weeklyWage)}/sem
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                );
              }
              const isDetailedDesktop = !isLandscapeCompact && tableViewMode === 'detalhado';
              const emptyColSpan = isLandscapeCompact ? 5 : isDetailedDesktop ? 10 : 7;
              return (
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className={isLandscapeCompact ? 'sticky top-0 z-10 bg-[#1D201E]' : ''}>
                    <tr className="border-b border-white/[0.08] text-[10px] font-semibold uppercase tracking-[0.1em] text-white/45 sm:text-[11px] sm:tracking-[0.1em]">
                      <th scope="col" className="py-2.5 pr-1.5 pl-3 sm:py-3 sm:pr-2 sm:pl-4">
                        <button type="button" onClick={() => handleSortClick('position')} className="hover:text-white">
                          Pos
                        </button>
                      </th>
                      <th scope="col" className="px-2 py-2.5 sm:px-2.5 sm:py-3">Atleta</th>
                      {isDetailedDesktop && (
                        <>
                          <th scope="col" className="hidden px-2 py-3 sm:table-cell">Pos. Sec.</th>
                          <th scope="col" className="hidden whitespace-nowrap px-2 py-3 sm:table-cell">Pé / Alt</th>
                        </>
                      )}
                      <th scope="col" className="px-1.5 py-2.5 text-right sm:px-2 sm:py-3">
                        <button type="button" onClick={() => handleSortClick('age')} className="hover:text-white">
                          Ida
                        </button>
                      </th>
                      <th scope="col" className="px-1.5 py-2.5 text-center text-white/75 sm:px-2 sm:py-3">
                        <button type="button" onClick={() => handleSortClick('overall')} className="hover:text-white">
                          OVR
                        </button>
                      </th>
                      <th scope="col" className="py-2.5 pr-3 pl-1.5 text-right sm:px-2 sm:py-3">
                        <button type="button" onClick={() => handleSortClick('stamina')} className="hover:text-white">
                          Cond
                        </button>
                      </th>
                      {isDetailedDesktop && (
                        <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">
                          <button type="button" onClick={() => handleSortClick('morale')} className="hover:text-white">
                            Moral
                          </button>
                        </th>
                      )}
                      {!isLandscapeCompact && (
                        <>
                          <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">
                            <button type="button" onClick={() => handleSortClick('goals')} className="hover:text-white">
                              Gols
                            </button>
                          </th>
                          <th scope="col" className="hidden py-3 pr-4 pl-2 text-right sm:table-cell">Salário</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPlayers.length === 0 ? (
                      <tr>
                        <td colSpan={emptyColSpan} className="px-5 py-10 text-center text-xs text-white/50">
                          Nenhum jogador encontrado com esse filtro.{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setFilter('ALL');
                              setSearch('');
                            }}
                            className="font-semibold text-[#6CC4F5] underline"
                          >
                            Limpar filtros
                          </button>
                        </td>
                      </tr>
                    ) : (
                      filteredPlayers.map((p) => {
                        const isSelected = selectedPlayer?.id === p.id;
                        const isStarter = starterSet.has(p.id);
                        const condColor = getSquadMetricBarColor(p.stamina);
                        const moraleColor = getSquadMetricBarColor(p.morale);
                        return (
                          <tr
                            key={p.id}
                            onClick={() => {
                              setSelectedId(p.id);
                              setConfirmSellId(null);
                              if (!isLandscapeCompact) {
                                setMobileSheetOpen(true);
                              }
                            }}
                            className={`min-h-[48px] h-12 cursor-pointer border-b border-white/[0.06] transition-colors last:border-b-0 ${
                              isSelected
                                ? 'bg-[#6CC4F5]/14 text-white'
                                : 'text-white/80 hover:bg-white/[0.025]'
                            }`}
                          >
                            <td className="py-2 pr-1.5 pl-3 sm:py-2.5 sm:pr-2 sm:pl-4">
                              <span
                                className={`inline-flex min-w-[38px] items-center justify-center rounded-[2px] border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider leading-none ${getSquadPositionPillClasses(
                                  p.position
                                )}`}
                              >
                                {POSITION_LABEL_PT[p.position]}
                              </span>
                            </td>
                            <td className="max-w-[145px] px-2 py-2 sm:max-w-[220px] sm:px-2.5 sm:py-2.5">
                              <div className={`truncate ${isSelected ? 'font-semibold text-white' : 'font-medium text-white/90'}`}>
                                {p.name}
                              </div>
                              <div className="truncate text-[11px] text-white/50">
                                {isStarter ? 'Titular' : getPlayerImportance(p, userClub)}
                                {p.injuredDays > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[#EF4444]">
                                    {' '}
                                    · <MedicalCrossIcon className="h-3 w-3 shrink-0" aria-hidden /> Lesionado ({p.injuredDays}d · ret.{' '}
                                    {projectPlayerAvailability(p, state, userClub.id).injury
                                      ?.returnDateLabel ?? 'após a alta'})
                                  </span>
                                )}
                                {p.suspensionMatches > 0 && (
                                  <span className="text-[#F59E0B]">
                                    {' '}
                                    · Suspenso ({p.suspensionMatches}j · ret.{' '}
                                    {projectPlayerAvailability(p, state, userClub.id).suspension
                                      ?.returnDateLabel ?? 'após o gancho'}
                                    )
                                  </span>
                                )}
                                {p.contractYears <= 1 && (
                                  <span className="text-[#FFC53D]"> · Vence 1a</span>
                                )}
                                {p.loanListed && (
                                  <span className="text-[#6CC4F5]"> · Lista de Empréstimo</span>
                                )}
                              </div>
                            </td>
                            {isDetailedDesktop && (
                              <>
                                <td className="hidden px-2 py-2.5 sm:table-cell">
                                  {(p.secondaryPositions ?? []).length > 0 ? (
                                    <div className="flex flex-wrap items-center gap-1">
                                      {p.secondaryPositions.slice(0, 2).map((secPos) => (
                                        <span
                                          key={secPos}
                                          className={`inline-flex items-center justify-center rounded-[2px] border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider leading-none opacity-85 ${getSquadPositionPillClasses(
                                            secPos
                                          )}`}
                                        >
                                          {POSITION_LABEL_PT[secPos]}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-white/30">—</span>
                                  )}
                                </td>
                                <td className="hidden whitespace-nowrap px-2 py-2.5 text-[11px] font-medium tabular-nums text-white/65 sm:table-cell">
                                  {formatPlayerFootAndHeight(p)}
                                </td>
                              </>
                            )}
                            <td className="px-1.5 py-2 text-right tabular-nums text-white/60 sm:px-2 sm:py-2.5">
                              {p.age}
                            </td>
                            <td className="px-1.5 py-2 text-center sm:px-2 sm:py-2.5">
                              <span
                                className={`inline-flex h-7 w-8 items-center justify-center rounded-[6px] border font-display text-[15px] font-bold leading-none tabular-nums ${getSquadOvrSquareClasses(
                                  p.overall
                                )}`}
                              >
                                {p.overall}
                              </span>
                            </td>
                            <td className="py-2 pr-3 pl-1.5 text-right tabular-nums sm:px-2 sm:py-2.5">
                              {isDetailedDesktop ? (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <div className="h-1.5 w-11 overflow-hidden rounded-full bg-white/10">
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${Math.max(4, Math.min(100, p.stamina))}%`,
                                        backgroundColor: condColor,
                                      }}
                                    />
                                  </div>
                                  <span
                                    className="w-7 text-right text-[11px] font-semibold"
                                    style={{ color: p.stamina < 70 ? condColor : 'rgba(255,255,255,0.8)' }}
                                  >
                                    {p.stamina}%
                                  </span>
                                </div>
                              ) : (
                                <span
                                  className={
                                    p.stamina < 70 ? 'font-semibold text-[#FFC53D]' : 'text-white/65'
                                  }
                                >
                                  {p.stamina}%
                                </span>
                              )}
                            </td>
                            {isDetailedDesktop && (
                              <td className="hidden px-2 py-2.5 text-right tabular-nums sm:table-cell">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <div className="h-1.5 w-11 overflow-hidden rounded-full bg-white/10">
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${Math.max(4, Math.min(100, p.morale))}%`,
                                        backgroundColor: moraleColor,
                                      }}
                                    />
                                  </div>
                                  <span
                                    className="w-7 text-right text-[11px] font-semibold"
                                    style={{ color: p.morale < 65 ? moraleColor : 'rgba(255,255,255,0.8)' }}
                                  >
                                    {p.morale}%
                                  </span>
                                </div>
                              </td>
                            )}
                            {!isLandscapeCompact && (
                              <>
                                <td className="hidden px-2 py-2.5 text-right tabular-nums text-white/65 sm:table-cell">
                                  {p.goals}
                                </td>
                                <td className="hidden whitespace-nowrap py-2.5 pr-4 pl-2 text-right tabular-nums text-white/60 sm:table-cell">
                                  {formatCurrencyShortBRL(p.weeklyWage)}
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              );
            })()}
          </div>
        </div>

        {/* Estádio 16-Attribute Player Sheet (Split lateral com scroll independente em mobile paisagem; Sheet em retrato; Side column em Desktop lg+) */}
        <aside
          className={
            isLandscapeCompact
              ? 'game-scrollbar min-h-0 overflow-y-auto rounded-[12px] border border-white/[0.08] bg-[#1D201E]/95 p-3'
              : mobileSheetOpen
                ? 'game-scrollbar fixed inset-0 z-40 overflow-y-auto bg-[#111412] p-3.5 pb-12 lg:static lg:inset-auto lg:z-auto lg:col-span-5 lg:block lg:rounded-[14px] lg:border lg:border-white/[0.08] lg:bg-[#1D201E]/95 lg:p-5'
                : 'hidden rounded-[14px] border border-white/[0.08] bg-[#1D201E]/95 p-5 lg:col-span-5 lg:block'
          }
        >
          {selectedPlayer ? (
            <div>
              {!isLandscapeCompact && (
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(false)}
                    className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-[9px] border border-white/15 bg-white/[0.06] px-3 text-xs font-bold text-white active:scale-[0.97]"
                  >
                    <CloseCrossIcon className="h-4 w-4" aria-hidden />
                    <span>Voltar ao elenco</span>
                  </button>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                    Ficha do Atleta
                  </span>
                </div>
              )}

              {actionFeedback && (
                <div
                  role="status"
                  className="mb-3 rounded-[10px] border border-[#10B981]/35 bg-[#10B981]/12 px-3 py-2 text-xs font-semibold text-[#86EFAC] lg:hidden"
                >
                  {sanitizeAmpersand(actionFeedback)}
                </div>
              )}

              <div className="flex items-center gap-3.5 border-b border-white/[0.07] pb-3">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border font-display text-2xl font-bold tabular-nums ${getSquadOvrSquareClasses(
                    selectedPlayer.overall
                  )}`}
                >
                  {selectedPlayer.overall}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-display text-xl font-bold text-white">
                      {selectedPlayer.name}
                    </h2>
                    {starterSet.has(selectedPlayer.id) && (
                      <StatusPill tone="club" size="xs">
                        Titular
                      </StatusPill>
                    )}
                  </div>
                  <p className="text-xs text-[#9EB2C9]">
                    {POSITION_LABEL_PT[selectedPlayer.position]} · {selectedPlayer.nationality} ·{' '}
                    {selectedPlayer.age} anos · {getPlayerImportance(selectedPlayer, userClub)}
                  </p>
                </div>
              </div>

              {/* História Viva do Atleta no Vestiário */}
              {selectedPlayerStory && (
                <div
                  data-testid="player-availability"
                  className="mt-2.5 rounded-[9px] border border-white/[0.07] bg-black/20 px-3 py-2 text-xs leading-snug text-[#D9E2EA]"
                  style={{
                    borderLeftWidth: '2px',
                    borderLeftColor:
                      selectedPlayerStory.tone === 'danger'
                        ? '#EF4444'
                        : selectedPlayerStory.tone === 'warning'
                          ? '#F59E0B'
                          : selectedPlayerStory.tone === 'positive'
                            ? '#22C55E'
                            : selectedPlayerStory.tone === 'info'
                              ? '#6CC4F5'
                              : 'var(--club-primary, #10B981)',
                  }}
                >
                  <p>{selectedPlayerStory.text}</p>
                  {selectedAvailability && !selectedAvailability.available && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                      {selectedAvailability.injury && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#FCA5A5]">
                          <MedicalCrossIcon className="h-3 w-3 shrink-0" aria-hidden />
                          {selectedAvailability.injury.type}
                          {formatInjurySeverity(selectedAvailability.injury.severity)
                            ? ` (${formatInjurySeverity(selectedAvailability.injury.severity)})`
                            : ''}
                          {' · '}ret. {selectedAvailability.injury.returnDateLabel}
                        </span>
                      )}
                      {selectedAvailability.suspension && (
                        <span className="font-semibold text-[#FCD34D]">
                          Gancho: {selectedAvailability.suspension.remainingMatches} jogo(s) · ret.{' '}
                          {selectedAvailability.suspension.returnDateLabel}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3">
                <Suspense
                  fallback={
                    <div className="flex h-44 items-center justify-center rounded-lg border border-white/10 bg-[#151816] text-xs text-[#9EB2C9]">
                      Preparando visual 3D do atleta...
                    </div>
                  }
                >
                  <Player3DPreview
                    player={selectedPlayer}
                    clubPrimary={userClub.colors.primary}
                    clubSecondary={userClub.colors.secondary}
                    isCaptain={userClub.captainId === selectedPlayer.id}
                  />
                </Suspense>
              </div>

              {/* CM16 CA / PA Stars + Set pieces summary */}
              {(() => {
                const stars = computePlayerStars(
                  selectedPlayer.overall,
                  selectedPlayer.potential,
                  clubAvgOverall
                );
                return (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3 tabular-nums">
                      <span>
                        <span className="text-white/50">Atual: </span>
                        <span className="text-[#FFC53D]" title={`${stars.currentStars} estrelas`}>
                          {stars.currentLabel}
                        </span>
                      </span>
                      <span>
                        <span className="text-white/50">Potencial ({selectedPlayer.potential}): </span>
                        <span className="text-[#6CC4F5]" title={`${stars.potentialStars} estrelas`}>
                          {stars.potentialLabel}
                        </span>
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-2">
                      {userClub.penaltyTakerId === selectedPlayer.id && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#FFC53D]">
                          Pênalti <StarCrestIcon filled className="h-3 w-3" aria-hidden />
                        </span>
                      )}
                      {userClub.freeKickTakerId === selectedPlayer.id && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#6CC4F5]">
                          Falta <StarCrestIcon filled className="h-3 w-3" aria-hidden />
                        </span>
                      )}
                      {userClub.cornerTakerId === selectedPlayer.id && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#10B981]">
                          Escanteio <StarCrestIcon filled className="h-3 w-3" aria-hidden />
                        </span>
                      )}
                    </span>
                  </div>
                );
              })()}

              {/* Player Tabs — EA FC / Console Clean (deslizáveis por toque) */}
              <div
                role="tablist"
                aria-label="Abas da ficha do atleta"
                className="no-scrollbar mt-4 flex flex-nowrap items-center gap-4 overflow-x-auto whitespace-nowrap border-b border-white/[0.08]"
              >
                {([
                  { id: 'atributos', label: 'Atributos' },
                  { id: 'situacao', label: 'Contrato' },
                  { id: 'desempenho', label: 'Números' },
                  { id: 'historico', label: 'Histórico' },
                  { id: 'conversas', label: 'Conversas' },
                ] as const).map((t) => {
                  const active = playerTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPlayerTab(t.id)}
                      className={`focus-ring relative -mb-px inline-flex min-h-[40px] shrink-0 items-center border-b-2 whitespace-nowrap pb-1.5 text-xs transition-colors sm:min-h-[34px] sm:pb-2 ${
                        active
                          ? 'border-white font-bold text-white'
                          : 'border-transparent font-medium text-white/45 hover:text-white/80'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* FIFA/Empire Eleven Attribute Blocks (Técnico / Mental / Físico) + Mini Positional Map + Individual Training */}
              {playerTab === 'atributos' && (() => {
                const groups = buildFifaAttributeGroups(selectedPlayer, selectedPersonality);
                const currentFocus: IndividualTrainingFocus =
                  selectedPlayer.individualTraining ?? 'equilibrado';
                const avgOf = (items: FifaAttrItem[]) =>
                  Math.round(items.reduce((s, it) => s + it.value, 0) / Math.max(1, items.length));

                const renderAttrRow = (attr: FifaAttrItem) => {
                  const barColor = getFifaBarColor(attr.value);
                  return (
                    <div key={attr.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] leading-none">
                        <span className="truncate font-medium text-white/60">
                          {attr.label}
                        </span>
                        <span className="inline-flex shrink-0 items-center text-[11px] font-bold tabular-nums text-white">
                          {attr.value}
                          {attr.boostedByTraining ? (
                            <span className="ml-0.5 text-[#10B981]" title="Treino individual ativo">
                              ↑
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${attr.value}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="mt-4 space-y-3">
                    {/* Bloco Técnico */}
                    <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                      <div className="mb-2.5 flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#10B981]">
                          Técnico
                        </span>
                        <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#22C55E]/[0.09] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[#4ADE80]">
                          Média {avgOf(groups.tecnicos)}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                        {groups.tecnicos.map(renderAttrRow)}
                      </div>
                    </div>

                    {/* Blocos Mental e Físico */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                        <div className="mb-2.5 flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#10B981]">
                            Mental
                          </span>
                          <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#22C55E]/[0.09] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[#4ADE80]">
                            Média {avgOf(groups.mentais)}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {groups.mentais.map(renderAttrRow)}
                        </div>
                      </div>

                      <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                        <div className="mb-2.5 flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#10B981]">
                            Físico
                          </span>
                          <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#22C55E]/[0.09] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[#4ADE80]">
                            Média {avgOf(groups.fisicos)}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {groups.fisicos.map(renderAttrRow)}
                        </div>
                      </div>
                    </div>

                    {/* Mini Positional Proficiency Map + Individual Training Selector */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-2.5 sm:col-span-5">
                        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/50">
                          Mapa Posicional
                        </div>
                        <svg
                          viewBox="0 0 156 90"
                          className="w-full rounded-[8px] border border-white/10"
                          role="img"
                          aria-label={`Posições de ${selectedPlayer.name}`}
                        >
                          <rect x="0" y="0" width="156" height="90" fill="#133D29" />
                          <rect x="4" y="4" width="148" height="82" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
                          <line x1="78" y1="4" x2="78" y2="86" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                          <circle cx="78" cy="45" r="12" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
                          {(Object.keys(POS_MAP_COORDS) as PlayerPosition[]).map((posKey) => {
                            const c = POS_MAP_COORDS[posKey];
                            const isPrimary = selectedPlayer.position === posKey;
                            const isSecondary = (selectedPlayer.secondaryPositions ?? []).includes(posKey);
                            if (!isPrimary && !isSecondary) {
                              return (
                                <circle
                                  key={posKey}
                                  cx={c.x}
                                  cy={c.y}
                                  r={2.5}
                                  fill="rgba(255,255,255,0.16)"
                                />
                              );
                            }
                            return (
                              <g key={posKey}>
                                <circle
                                  cx={c.x}
                                  cy={c.y}
                                  r={isPrimary ? 7.5 : 5.5}
                                  fill={isPrimary ? '#10B981' : '#FFC53D'}
                                  stroke="#FFFFFF"
                                  strokeWidth="1.2"
                                />
                                <text
                                  x={c.x}
                                  y={c.y + 2.5}
                                  textAnchor="middle"
                                  fill={isPrimary ? '#FFFFFF' : '#0B1220'}
                                  fontSize="6"
                                  fontWeight="800"
                                  fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                                >
                                  {POSITION_LABEL_PT[posKey]}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-white/55">
                          <span>Natural: <strong className="text-[#10B981]">{POSITION_LABEL_PT[selectedPlayer.position]}</strong></span>
                          {(selectedPlayer.secondaryPositions ?? []).length > 0 && (
                            <span>
                              Alt: <strong className="text-[#FFC53D]">{selectedPlayer.secondaryPositions.map((sp) => POSITION_LABEL_PT[sp]).join('/')}</strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col justify-between rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3 text-xs sm:col-span-7">
                        <div>
                          <label className="block">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6CC4F5]">
                              Treino Individual
                            </span>
                            <select
                              aria-label="Foco de treino individual do jogador"
                              value={currentFocus}
                              disabled={!onSetIndividualTraining}
                              onChange={(e) =>
                                onSetIndividualTraining?.(
                                  selectedPlayer.id,
                                  e.target.value as IndividualTrainingFocus
                                )
                              }
                              className="focus-ring mt-1.5 min-h-[40px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1.5 text-xs font-semibold text-white sm:min-h-0"
                            >
                              {(Object.keys(INDIVIDUAL_TRAINING_LABELS) as IndividualTrainingFocus[]).map(
                                (focusKey) => (
                                  <option key={focusKey} value={focusKey}>
                                    {sanitizeAmpersand(INDIVIDUAL_TRAINING_LABELS[focusKey].label)}
                                  </option>
                                )
                              )}
                            </select>
                          </label>
                          <p className="mt-2 text-[11px] leading-snug text-white/55">
                            {sanitizeAmpersand(INDIVIDUAL_TRAINING_LABELS[currentFocus].desc)}
                          </p>
                        </div>
                        <div className="mt-2 text-[10px] font-medium text-[#10B981]">
                          {currentFocus === 'equilibrado'
                            ? 'Sem foco específico destacado.'
                            : 'Atributos com ↑ evoluem com prioridade semanal.'}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {playerTab === 'situacao' && (
                <div className="mt-4 space-y-3 text-xs">
                  <dl className="divide-y divide-white/[0.06]">
                    <div className="flex justify-between py-2.5">
                      <dt className="text-white/55">Condição física</dt>
                      <dd className="font-semibold tabular-nums text-white">{selectedPlayer.stamina}%</dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-white/55">Moral no vestiário</dt>
                      <dd className="inline-flex items-center gap-1 font-semibold tabular-nums text-white">
                        <span>{selectedPlayer.morale}%</span>
                        {selectedPlayer.morale >= 75 ? (
                          <TrendUpIcon className="h-3.5 w-3.5 text-[#10B981]" aria-hidden />
                        ) : selectedPlayer.morale <= 55 ? (
                          <TrendDownIcon className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden />
                        ) : (
                          <TrendFlatIcon className="h-3.5 w-3.5 text-white/45" aria-hidden />
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-white/55">Situação médica</dt>
                      <dd className="inline-flex items-center gap-1 text-right font-semibold">
                        {selectedAvailability?.injury ? (
                          <span className="inline-flex flex-col items-end gap-0.5 text-[#EF4444]">
                            <span className="inline-flex items-center gap-1">
                              <MedicalCrossIcon className="h-3.5 w-3.5" aria-hidden />
                              <span>
                                {selectedAvailability.injury.type} ({selectedAvailability.injury.remainingDays} dias)
                              </span>
                            </span>
                            <span className="tabular-nums text-[11px] font-semibold text-white">
                              Retorno {selectedAvailability.injury.returnDateLabel}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[#10B981]">Liberado</span>
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-white/55">Suspensão</dt>
                      <dd className="text-right font-semibold">
                        {selectedAvailability?.suspension ? (
                          <span className="inline-flex flex-col items-end gap-0.5 text-[#F59E0B]">
                            <span>{selectedAvailability.suspension.remainingMatches} jogo(s)</span>
                            <span className="tabular-nums text-[11px] font-semibold text-white">
                              Retorno {selectedAvailability.suspension.returnDateLabel}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[#10B981]">Sem gancho</span>
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-white/55">Contrato restante</dt>
                      <dd className="font-semibold tabular-nums text-white">
                        {selectedPlayer.contractYears} ano(s)
                      </dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-white/55">Salário semanal</dt>
                      <dd className="font-semibold tabular-nums text-white">
                        {formatCurrencyShortBRL(selectedPlayer.weeklyWage)}
                      </dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-white/55">Valor estimado</dt>
                      <dd className="font-bold tabular-nums text-[#6CC4F5]">
                        {formatCurrencyShortBRL(selectedPlayer.marketValue)}
                      </dd>
                    </div>
                  </dl>

                  {selectedPersonality && (
                    <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                      <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6CC4F5]">
                          Personalidade e Relação
                        </span>
                        <span className="text-[11px] font-semibold text-[#FFC53D]">
                          {selectedPersonality.archetype}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] tabular-nums">
                        <div className="flex justify-between"><span className="text-white/55">Liderança</span><strong className="text-white">{selectedPersonality.leadership}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Ambição</span><strong className="text-white">{selectedPersonality.ambition}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Profissionalismo</span><strong className="text-white">{selectedPersonality.professionalism}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Ego</span><strong className="text-white">{selectedPersonality.ego}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Lealdade</span><strong className="text-white">{selectedPersonality.loyalty}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Disciplina</span><strong className="text-white">{selectedPersonality.discipline}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Toler. Banco</span><strong className="text-white">{selectedPersonality.benchTolerance}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Pressão</span><strong className="text-white">{selectedPersonality.pressureResistance}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Paciência</span><strong className="text-white">{selectedPersonality.patience ?? 60}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Adaptação</span><strong className="text-white">{selectedPersonality.adaptation ?? 65}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Relação Técnico</span><strong className="text-[#6CC4F5]">{selectedPersonality.coachRelation ?? 68}</strong></div>
                        <div className="flex justify-between"><span className="text-white/55">Química</span><strong className="text-[#10B981]">{selectedPersonality.teammateChemistry ?? 66}</strong></div>
                      </div>

                      {(onPraisePlayer || onCriticizePlayer) && (
                        <div className="mt-3 flex gap-2 border-t border-white/[0.06] pt-2.5">
                          {onPraisePlayer && (
                            <button
                              type="button"
                              onClick={() => onPraisePlayer(selectedPlayer.id)}
                              className="focus-ring min-h-[36px] flex-1 rounded-[8px] border border-[#10B981]/35 bg-[#10B981]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#86EFAC] hover:bg-[#10B981]/20 sm:min-h-0"
                            >
                              Elogiar na Imprensa
                            </button>
                          )}
                          {onCriticizePlayer && (
                            <button
                              type="button"
                              onClick={() => onCriticizePlayer(selectedPlayer.id)}
                              className="focus-ring min-h-[36px] flex-1 rounded-[8px] border border-[#FFC53D]/35 bg-[#FFC53D]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#FFC53D] hover:bg-[#FFC53D]/20 sm:min-h-0"
                            >
                              Criticar na Imprensa
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {confirmSellId === selectedPlayer.id ? (
                    <div className="space-y-2.5 rounded-[10px] border border-[#EF4444]/35 bg-[#EF4444]/10 p-3">
                      {(() => {
                        const saleAmount = Math.round(selectedPlayer.marketValue * 0.9);
                        const buyer = selectSaleBuyerClub(state, selectedPlayer, saleAmount);
                        return (
                      <>
                      <p className="font-semibold text-white">
                        {buyer
                          ? `Vender ${selectedPlayer.name} por ${formatCurrencyShortBRL(saleAmount)} ao ${buyer.name}? Ele sai do elenco agora.`
                          : `Não há clube com vaga no elenco para comprar ${selectedPlayer.name} agora.`}
                      </p>
                      <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={!buyer}
                            onClick={() => {
                              onSellPlayer(selectedPlayer.id);
                              setConfirmSellId(null);
                            }}
                            className="btn-danger focus-ring min-h-[44px] flex-1 rounded-[9px] px-3 py-2 font-bold disabled:opacity-45 sm:min-h-0"
                          >
                            Vender agora
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmSellId(null)}
                            className="focus-ring min-h-[44px] flex-1 rounded-[9px] border border-white/[0.12] bg-white/[0.04] px-3 py-2 font-semibold text-white/80 hover:bg-white/[0.08] sm:min-h-0"
                          >
                            Cancelar
                          </button>
                        </div>
                      </>
                        );
                      })()}
                      </div>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <div className="space-y-2.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                          <div className="font-semibold text-white">Proposta de Renovação</div>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block">
                              <span className="text-white/55">Duração extra</span>
                              <select
                                value={renewYears}
                                onChange={(e) => setRenewYears(Number(e.target.value))}
                                className="focus-ring mt-1 min-h-[40px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1.5 text-xs text-white sm:min-h-0"
                              >
                                <option value={1}>+1 ano</option>
                                <option value={2}>+2 anos</option>
                                <option value={3}>+3 anos</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-white/55">Reajuste salarial</span>
                              <select
                                value={renewWagePct}
                                onChange={(e) => setRenewWagePct(Number(e.target.value))}
                                className="focus-ring mt-1 min-h-[40px] w-full rounded-[9px] border border-white/[0.1] bg-[#191C1A] px-2.5 py-1.5 text-xs text-white sm:min-h-0"
                              >
                                <option value={-10}>-10% (redução)</option>
                                <option value={5}>+5% (moderado)</option>
                                <option value={12}>+12% (padrão)</option>
                                <option value={20}>+20% (valorização)</option>
                              </select>
                            </label>
                          </div>
                          <div className="flex items-center justify-between text-[11px] tabular-nums text-white/55">
                            <span>Novo salário:</span>
                            <strong className="text-white">
                              {formatCurrencyShortBRL(Math.round(selectedPlayer.weeklyWage * (1 + renewWagePct / 100)))}/sem
                            </strong>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onRenewContract(
                                  selectedPlayer.id,
                                  renewYears,
                                  Math.round(selectedPlayer.weeklyWage * (1 + renewWagePct / 100))
                                )
                              }
                              className="btn-confirm focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[9px] px-3 py-2 font-bold sm:min-h-0"
                            >
                              <ContractPenIcon className="h-3.5 w-3.5" aria-hidden />
                              <span>Renovar (+{renewYears}a)</span>
                            </button>
                            <button
                              type="button"
                              disabled={!marketOpen}
                              title={!marketOpen ? 'Janela de transferências fechada' : undefined}
                              onClick={() => setConfirmSellId(selectedPlayer.id)}
                              className="focus-ring min-h-[44px] rounded-[9px] border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 font-semibold text-white/80 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-0"
                            >
                              Vender
                            </button>
                          </div>
                        </div>

                      {/* Empréstimos Realistas: Lista de Empréstimo e Propostas Recebidas */}
                      {(() => {
                        const allOffers = state.loanOffers ?? [];
                        const playerOffers = allOffers.filter((o) => o.playerId === selectedPlayer.id);
                        const otherOffers = allOffers.filter((o) => o.playerId !== selectedPlayer.id);
                        const isLoanListed = Boolean(selectedPlayer.loanListed);

                        return (
                          <div className="space-y-2.5 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                                <TransferArrowsIcon className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden />
                                <span>Mercado de Empréstimos</span>
                              </span>
                              {isLoanListed && (
                                <span className="rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#60A5FA] bg-[#60A5FA]/[0.09] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#93C5FD]">
                                  Disponível
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={!onToggleLoanList}
                              onClick={() => onToggleLoanList?.(selectedPlayer.id)}
                              className={`focus-ring flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[9px] px-3 py-2 text-xs font-bold transition-colors sm:min-h-0 ${
                                isLoanListed
                                  ? 'border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5] hover:bg-[#EF4444]/20'
                                  : 'btn-action'
                              }`}
                            >
                              <TransferArrowsIcon className="h-3.5 w-3.5" aria-hidden />
                              <span>
                                {isLoanListed
                                  ? 'Remover da Lista de Empréstimo'
                                  : 'Colocar na Lista de Empréstimo'}
                              </span>
                            </button>

                            <p className="text-[11px] leading-snug text-white/55">
                              {isLoanListed
                                ? 'Atleta listado para empréstimo. Clubes interessados enviarão propostas oficiais conforme o calendário avança.'
                                : 'Coloque o atleta na lista para receber propostas formais de empréstimo de clubes do Brasil e do exterior.'}
                            </p>

                            {/* Propostas Recebidas para este Atleta */}
                            <div className="space-y-2 border-t border-white/[0.06] pt-2.5">
                              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.1em]">
                                <span className="text-[#6CC4F5]">
                                  Propostas de Empréstimo Recebidas ({playerOffers.length})
                                </span>
                                {otherOffers.length > 0 && (
                                  <span className="tabular-nums text-white/45">
                                    +{otherOffers.length} no elenco
                                  </span>
                                )}
                              </div>

                              {playerOffers.length === 0 ? (
                                <p className="text-[11px] text-white/50">
                                  Nenhuma proposta de empréstimo recebida para {selectedPlayer.shortName} no momento.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {playerOffers.map((offer) => (
                                    <div
                                      key={offer.id}
                                      className="space-y-2 rounded-[10px] border border-white/[0.08] bg-[#151816]/75 p-2.5"
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <div className="truncate font-semibold text-white">
                                            {offer.fromClubName}{' '}
                                            <span className="text-[10px] text-white/50">
                                              ({offer.fromClubShort})
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-white/50">
                                            {offer.country} · {offer.tierLabel}
                                          </div>
                                        </div>
                                        <span className="shrink-0 rounded-[2px] border border-white/[0.08] border-l-[3px] border-l-[#22C55E] bg-[#22C55E]/[0.09] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[#4ADE80]">
                                          {offer.weeks} sem.
                                        </span>
                                      </div>

                                      <div className="grid grid-cols-2 gap-2 rounded-[8px] bg-white/[0.03] px-2.5 py-1.5 text-[11px] tabular-nums">
                                        <div>
                                          <span className="block text-[9px] uppercase tracking-wider text-white/45">
                                            Salário pago
                                          </span>
                                          <strong className="text-white">{offer.wageSharePct}%</strong>
                                        </div>
                                        <div>
                                          <span className="block text-[9px] uppercase tracking-wider text-white/45">
                                            Taxa
                                          </span>
                                          <strong className="text-[#10B981]">
                                            {offer.loanFee > 0 ? formatCurrencyShortBRL(offer.loanFee) : 'Sem taxa'}
                                          </strong>
                                        </div>
                                      </div>

                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          disabled={!onAcceptLoanOffer}
                                          onClick={() => onAcceptLoanOffer?.(offer.id)}
                                          className="btn-confirm focus-ring inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-[9px] px-2.5 py-1.5 text-[11px] font-bold sm:min-h-0"
                                        >
                                          <CheckMarkIcon className="h-3.5 w-3.5" aria-hidden />
                                          <span>Aceitar</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={!onRejectLoanOffer}
                                          onClick={() => onRejectLoanOffer?.(offer.id)}
                                          className="focus-ring inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-[9px] border border-white/[0.12] bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-white/80 hover:bg-white/[0.08] sm:min-h-0"
                                        >
                                          <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
                                          <span>Recusar</span>
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {otherOffers.length > 0 && (
                                <div className="space-y-1.5 border-t border-white/[0.06] pt-2">
                                  <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#FFC53D]">
                                    Outras Propostas do Elenco ({otherOffers.length})
                                  </div>
                                  {otherOffers.slice(0, 3).map((offer) => (
                                    <div
                                      key={offer.id}
                                      className="space-y-1.5 rounded-[10px] border border-white/[0.07] bg-[#151816]/70 p-2.5"
                                    >
                                      <div className="flex items-center justify-between gap-2 text-[11px]">
                                        <span className="truncate font-semibold text-white">
                                          {offer.playerName} → {offer.fromClubName}
                                        </span>
                                        <span className="shrink-0 text-[10px] text-white/50">
                                          {offer.country} · {offer.tierLabel}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums text-white/65">
                                        <span>
                                          Salário {offer.wageSharePct}% · Taxa{' '}
                                          {offer.loanFee > 0 ? formatCurrencyShortBRL(offer.loanFee) : 'Grátis'} · {offer.weeks} sem.
                                        </span>
                                      </div>
                                      <div className="flex gap-1.5">
                                        <button
                                          type="button"
                                          disabled={!onAcceptLoanOffer}
                                          onClick={() => onAcceptLoanOffer?.(offer.id)}
                                          className="btn-confirm focus-ring inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-[9px] px-2 py-1 text-[10px] font-bold sm:min-h-0"
                                        >
                                          <CheckMarkIcon className="h-3 w-3" aria-hidden />
                                          <span>Aceitar</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={!onRejectLoanOffer}
                                          onClick={() => onRejectLoanOffer?.(offer.id)}
                                          className="focus-ring inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-[9px] border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-white/80 hover:bg-white/[0.08] sm:min-h-0"
                                        >
                                          <CloseCrossIcon className="h-3 w-3" aria-hidden />
                                          <span>Recusar</span>
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {(state.loans ?? []).length > 0 && (
                        <div className="space-y-1 rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                          <div className="font-semibold text-[#6CC4F5]">
                            Empréstimos Ativos ({state.loans!.length})
                          </div>
                          {state.loans!.slice(0, 3).map((l) => (
                            <div key={l.id} className="flex justify-between text-[11px] tabular-nums text-white/60">
                              <span>{l.playerName} → {l.toClubShort}</span>
                              <span>{l.weeksRemaining} sem.</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {playerTab === 'desempenho' && (
                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                  <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-white/55">Jogos</div>
                    <div className="mt-1 font-display text-2xl font-bold text-white">{selectedPlayer.appearances}</div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-white/55">Nota média</div>
                    <div className="mt-1 font-display text-2xl font-bold text-white">{selectedPlayer.averageRating.toFixed(1)}</div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-white/55">Gols</div>
                    <div className="mt-1 font-display text-2xl font-bold text-[#10B981]">
                      {selectedPlayer.goals}
                    </div>
                  </div>
                  <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="text-white/55">Assistências</div>
                    <div className="mt-1 font-display text-2xl font-bold text-[#6CC4F5]">
                      {selectedPlayer.assists}
                    </div>
                  </div>
                  <div className="col-span-2 flex justify-between rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                    <span className="text-white/55">
                      Cartões amarelos / vermelhos
                    </span>
                    <span className="font-bold text-white">
                      {selectedPlayer.yellowCards}A · {selectedPlayer.redCards}V
                    </span>
                  </div>
                </div>
              )}

              {playerTab === 'historico' && (() => {
                const pHist = state.playerHistory?.[selectedPlayer.id];
                const prog = pHist?.overallProgression ?? [{ season: state.seasonYear, overall: selectedPlayer.overall }];
                const kindLabel: Record<string, string> = {
                  transfer: 'Compra',
                  loan: 'Empréstimo',
                  free: 'Livre',
                  academy: 'Base',
                };
                return (
                  <div className="mt-4 space-y-3 text-xs">
                    {/* Overall Progression */}
                    <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6CC4F5]">
                        Evolução de Overall
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5 tabular-nums">
                        {prog.map((pt) => (
                          <span
                            key={pt.season}
                            className="rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#22C55E] bg-[#141716] px-2 py-0.5 text-[11px] font-semibold text-white/85"
                          >
                            {pt.season}: <strong className="text-[#10B981]">{pt.overall}</strong>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Titles */}
                    {pHist && pHist.titles.length > 0 && (
                      <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFC53D]">
                          Títulos ({pHist.titles.length})
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {pHist.titles.map((t, i) => (
                            <span
                              key={`${t}-${i}`}
                              className="rounded-[2px] border border-white/[0.08] border-l-2 border-l-[#F59E0B] bg-[#141716] px-2 py-0.5 text-[11px] font-semibold text-white/85"
                            >
                              {sanitizeAmpersand(t)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Past Seasons */}
                    <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/50">
                        Temporadas Anteriores
                      </div>
                      {!pHist || pHist.seasons.length === 0 ? (
                        <p className="mt-1.5 text-[11px] text-white/50">
                          Primeira temporada registrada. O histórico anual será salvo automaticamente no encerramento de {state.seasonYear}.
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-white/[0.06] text-[11px] tabular-nums">
                          {pHist.seasons.slice(0, 6).map((s, idx) => (
                            <div key={`${s.season}-${s.clubId}-${idx}`} className="flex items-center justify-between gap-2 py-1.5">
                              <span className="truncate font-semibold text-white">
                                {s.season} · {s.clubName}
                              </span>
                              <span className="shrink-0 text-white/60">
                                {s.appearances}J · {s.goals}G · {s.assists}A · {s.averageRating.toFixed(1)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Transfers */}
                    <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/50">
                        Histórico de Movimentações ({pHist?.transfers.length ?? 0})
                      </div>
                      {!pHist || pHist.transfers.length === 0 ? (
                        <p className="mt-1.5 text-[11px] text-white/50">
                          Nenhuma transferência registrada nesta carreira.
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-white/[0.06] text-[11px]">
                          {pHist.transfers.slice(0, 5).map((tr, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-2 py-1.5">
                              <span className="truncate text-white/75">
                                {tr.season} ({kindLabel[tr.kind] ?? tr.kind}): {tr.fromClub} → <strong className="text-white">{tr.toClub}</strong>
                              </span>
                              <span className="shrink-0 font-semibold tabular-nums text-[#6CC4F5]">
                                {tr.fee > 0 ? formatCurrencyShortBRL(tr.fee) : 'Sem taxa'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Injuries */}
                    {pHist && pHist.injuries.length > 0 && (
                      <div className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EF4444]">
                          Histórico Médico ({pHist.injuries.length})
                        </div>
                        <div className="mt-1.5 divide-y divide-white/[0.06] text-[11px]">
                          {pHist.injuries.slice(0, 4).map((inj, idx) => {
                            const historyReturn = formatHistoryInjuryReturn(
                              inj.day,
                              inj.days,
                              inj.season
                            );
                            return (
                              <div key={idx} className="flex justify-between gap-2 py-1.5 text-white/75">
                                <span>
                                  {inj.season} ({formatCareerDate(inj.day, inj.season)}) · {inj.type}
                                </span>
                                <span className="shrink-0 text-right tabular-nums text-white">
                                  {inj.days}d · ret. {historyReturn.returnDateLabel}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {playerTab === 'conversas' && (
                <div className="mt-4 space-y-2.5 text-xs">
                  {onStartPlayerConversation && (
                    <button
                      type="button"
                      onClick={() => onStartPlayerConversation(selectedPlayer.id)}
                      className="btn-action focus-ring flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[9px] px-3 py-2 text-xs font-bold sm:min-h-0"
                    >
                      <SocialFeedIcon className="h-3.5 w-3.5" aria-hidden />
                      <span>Chamar {selectedPlayer.shortName} para conversa</span>
                    </button>
                  )}
                  {playerConvs.length === 0 ? (
                    <p className="py-4 text-center text-white/50">
                      Nenhuma conversa pendente no momento. Avance rodadas para acompanhar pedidos do elenco.
                    </p>
                  ) : (
                    playerConvs.map((c) => (
                      <div key={c.id} className="rounded-[10px] border border-white/[0.07] bg-white/[0.025] p-3">
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span className="inline-flex items-center gap-1.5 text-white">
                            <SocialFeedIcon className="h-3.5 w-3.5 text-[#6CC4F5]" aria-hidden />
                            <span>{c.playerName}</span>
                          </span>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                            {sanitizeAmpersand(c.topic)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-white/70">
                          &ldquo;{sanitizeAmpersand(c.message)}&rdquo;
                        </p>
                        {c.resolved ? (
                          <div className="mt-2 font-semibold text-[#10B981]">
                            {sanitizeAmpersand(c.promiseMade ?? '')}
                          </div>
                        ) : (
                          onAnswerConversation && (
                            <div className="mt-2.5 flex gap-2">
                              <button
                                type="button"
                                onClick={() => onAnswerConversation(c.id, 'accept')}
                                className="btn-confirm focus-ring min-h-[40px] flex-1 rounded-[9px] px-2.5 py-1.5 font-bold sm:min-h-0"
                              >
                                Atender pedido (+Moral)
                              </button>
                              <button
                                type="button"
                                onClick={() => onAnswerConversation(c.id, 'decline')}
                                className="focus-ring min-h-[40px] flex-1 rounded-[9px] border border-white/[0.12] bg-white/[0.04] px-2.5 py-1.5 font-semibold text-white/80 hover:bg-white/[0.08] sm:min-h-0"
                              >
                                Pedir paciência
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : null}
        </aside>
      </div>

      {/* Camada 3 — Análise Detalhada do Vestiário, CT, Mentoria e Central de Dados (1 clique, ZERO profundidade removida) */}
      {!isLandscapeCompact && (
        <div ref={deepSectionRef}>
          <DeepAnalysisSection
            title="Análise Detalhada do Vestiário, CT e Contratos"
            summary={`Harmonia ${hierarchy.harmonyScore}% · Reuniões, Mentoria, Retreinamento, DM e Central de Dados`}
            count={expiringPlayers.length > 0 ? `${expiringPlayers.length} vencendo` : `${userClub.players.length} atletas`}
            open={deepOpen}
            onOpenChange={setDeepOpen}
          >
            <div className="space-y-3.5">
              <SubTabStrip<DeepSquadTab>
                ariaLabel="Abas da análise detalhada do elenco"
                activeId={deepTab}
                onChange={setDeepTab}
                items={[
                  {
                    id: 'dressing_room',
                    label: 'Vestiário, Mentoria e DM',
                    count: hierarchy.warnings.length > 0 ? hierarchy.warnings.length : undefined,
                  },
                  {
                    id: 'data_center',
                    label: 'Central de Dados e Contratos',
                    count: expiringPlayers.length > 0 ? expiringPlayers.length : undefined,
                  },
                ]}
              />

              {deepTab === 'dressing_room' ? (
                onSetPositionRetraining &&
                onCreateMentoringPair &&
                onRemoveMentoringPair &&
                onMedicalRiskDecision &&
                onRegisterPromise &&
                onHoldTeamMeeting ? (
                  <ClubLifePanel
                    state={state}
                    club={userClub}
                    onSetPositionRetraining={onSetPositionRetraining}
                    onCreateMentoringPair={onCreateMentoringPair}
                    onRemoveMentoringPair={onRemoveMentoringPair}
                    onMedicalRiskDecision={onMedicalRiskDecision}
                    onRegisterPromise={onRegisterPromise}
                    onHoldTeamMeeting={onHoldTeamMeeting}
                  />
                ) : (
                  <p className="py-4 text-center text-xs text-[#8FA4BE]">
                    Dinâmica de vestiário disponível durante a carreira ativa.
                  </p>
                )
              ) : (
                <SquadDataCenter
                  state={state}
                  club={userClub}
                  selectedPlayerId={selectedId}
                  onSelectPlayer={(p) => setSelectedId(p.id)}
                  onRenewContract={(pid) => onRenewContract(pid)}
                  onSellPlayer={onSellPlayer}
                  onToggleLoanList={onToggleLoanList}
                  onStartPlayerConversation={onStartPlayerConversation}
                  onSetIndividualTraining={onSetIndividualTraining}
                  initialExpiringOnly={initialIntent?.squadFilter === 'EXPIRING'}
                />
              )}
            </div>
          </DeepAnalysisSection>
        </div>
      )}
    </div>
  );
}
