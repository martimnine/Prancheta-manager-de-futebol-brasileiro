import { useMemo, useRef, useState } from 'react';
import { buildOppositionScoutReport } from '../../game/cm16Systems';
import { getDisplayStadiumName } from '../../game/clubEconomyDepth';
import { buildClubNarrativeSnapshot } from '../../game/careerNarrativeEngine';
import {
  computeOnboardingChecklist,
  type PendingDecisionItem,
  type ScreenNavigationIntent,
} from '../../game/careerGuidance';
import { buildDecisionCenterRows, type DecisionCenterRow } from '../../game/decisionCenter';
import { sanitizeDisplayText } from '../../game/displayText';
import { DataTable, type DataTableColumn } from '../data/DataTable';
import { computeStandings } from '../../game/matchEngine';
import { listRecentUserMatches, RECENT_MATCH_HISTORY_LIMIT } from '../../game/recentMatchHistory';
import {
  formatCurrencyShortBRL,
  getNextUserFixture,
  getUserClub,
  isMatchDay,
} from '../../game/simulationLoop';
import { buildCoachSocialHandle, socialQuickReplies } from '../../game/socialNetwork';
import { resolvePlayer3DAppearance } from '../../game/playerAppearance';
import type {
  FormResult,
  GameState,
  NewsItem,
  OnboardingProgressState,
  PlayerConversation,
  ScreenId,
  SocialPost,
} from '../../game/types';
import { POSITION_LABEL_PT, formatCareerDate } from '../../game/worldGenerator';
import {
  DeepAnalysisSection,
  StateButton,
  StatusPill,
  SubTabStrip,
} from '../ui/PranchetaUI';
import { ClubCrest } from './ClubCrest';
import { SeasonCalendarPanel } from './SeasonCalendarPanel';
import { PortraitAvatar, type PortraitAppearance } from './PortraitAvatar';
import {
  AlertTriangleIcon,
  BookmarkTagIcon,
  BroadcastScreenIcon,
  CalendarMatchIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  CloseCrossIcon,
  ClubOfficeIcon,
  EditPencilIcon,
  ExpandViewIcon,
  FinanceVaultIcon,
  HeartLikeIcon,
  InboxEnvelopeIcon,
  MatchWhistleIcon,
  PressMicIcon,
  ReplyBubbleIcon,
  RepostArrowsIcon,
  SendPaperIcon,
  SocialFeedIcon,
  StandingsTableIcon,
  StepCircleIcon,
  TacticsBoardIcon,
  TransferArrowsIcon,
  VerifiedCrestIcon,
} from './PranchetaIcons';

interface DashboardViewProps {
  state: GameState;
  onNavigate: (screen: ScreenId, intent?: ScreenNavigationIntent) => void;
  onAdvanceDay: () => void;
  onAdvanceToMatchday?: () => void;
  onAdvanceToNextEvent?: () => void;
  onDismissOnboarding?: () => void;
  onOnboardingEvent?: (patch: Partial<OnboardingProgressState>) => void;
  onResolveScene?: (choiceId: string) => void;
  onSkipScene?: () => void;
  onOpenImmersiveScene?: () => void;
  onOpenImmersivePress?: () => void;
  onOpenImmersiveConversation?: (conversation: PlayerConversation) => void;
  onOpenSeasonEnd?: () => void;
  onInteractSocialPost?: (
    postId: string,
    action: 'like' | 'save' | 'repost' | 'reply',
    replyText?: string,
  ) => void;
}

type DeepAnalysisTabId = 'decisions' | 'calendar' | 'social' | 'club_details';

type ClipboardStampTone = 'blue' | 'green' | 'amber' | 'crimson';

interface ClipboardDecisionOption {
  label: string;
  hint?: string;
  onClick: () => void;
}

interface ClipboardDecisionCard {
  id: string;
  stampLabel: string;
  tone: ClipboardStampTone;
  title: string;
  detail: string;
  options: [ClipboardDecisionOption, ClipboardDecisionOption];
}

const FORM_STYLE: Record<FormResult, { bar: string; text: string; label: string }> = {
  V: { bar: '#2E6F40', text: '#4ADE80', label: 'Vitória' },
  E: { bar: '#7D8781', text: '#CBD5E1', label: 'Empate' },
  D: { bar: '#B91C1C', text: '#F87171', label: 'Derrota' },
};

const PAPER_STAMP_STYLES: Record<
  ClipboardStampTone,
  { bg: string; border: string; text: string }
> = {
  blue: {
    bg: 'rgba(43, 76, 126, 0.11)',
    border: 'rgba(43, 76, 126, 0.34)',
    text: '#2B4C7E',
  },
  green: {
    bg: 'rgba(46, 111, 64, 0.12)',
    border: 'rgba(46, 111, 64, 0.36)',
    text: '#1F5C32',
  },
  amber: {
    bg: 'rgba(217, 119, 6, 0.12)',
    border: 'rgba(180, 83, 9, 0.36)',
    text: '#92400E',
  },
  crimson: {
    bg: 'rgba(185, 28, 28, 0.11)',
    border: 'rgba(185, 28, 28, 0.36)',
    text: '#991B1B',
  },
};

function lowerFirst(value: string): string {
  if (!value) return '';
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function pressureBarColor(value: number): string {
  if (value >= 65) return '#34A853';
  if (value >= 40) return '#D97706';
  return '#DC2626';
}

function toPortraitHairStyle(hairStyle: string): PortraitAppearance['hairStyle'] {
  if (hairStyle === 'moicano' || hairStyle === 'topete') return 'moicano';
  if (hairStyle === 'preso' || hairStyle === 'trancas' || hairStyle === 'longo_faixa') return 'preso';
  if (hairStyle === 'calvo') return 'calvo';
  if (
    hairStyle === 'ondulado' ||
    hairStyle === 'afro' ||
    hairStyle === 'dreads' ||
    hairStyle === 'mullet'
  ) {
    return 'ondulado';
  }
  return 'curto';
}

function toPortraitBeardStyle(beardStyle: string): PortraitAppearance['beardStyle'] {
  if (beardStyle === 'cheia') return 'cheia';
  if (beardStyle === 'cavanhaque') return 'cavanhaque';
  if (beardStyle === 'curta' || beardStyle === 'por_fazer') return 'curta';
  return 'nenhuma';
}

function playerPortraitAppearance(player: {
  id: string;
  name: string;
  nationality?: string;
  age?: number;
  position?: string;
  heightCm?: number;
}): PortraitAppearance {
  const appearance = resolvePlayer3DAppearance({
    id: player.id,
    name: player.name,
    nationality: player.nationality,
    age: player.age,
    position: player.position,
    heightCm: player.heightCm,
  });
  return {
    skinTone: appearance.skinTone,
    faceShape:
      appearance.faceShape === 'afilado'
        ? 'afilado'
        : appearance.faceShape === 'quadrado' || appearance.faceShape === 'largo'
          ? 'quadrado'
          : 'oval',
    hairStyle: toPortraitHairStyle(String(appearance.hairStyle)),
    hairColor: appearance.hairColor,
    beardStyle: toPortraitBeardStyle(String(appearance.beardStyle)),
    eyeColor: appearance.eyeColor,
    outfit: 'camisa',
  };
}

function decisionPriorityColor(priority: DecisionCenterRow['priority']): string {
  if (priority === 'Alta') return 'text-[#F87171]';
  if (priority === 'Média') return 'text-[#FBBF24]';
  return 'text-[#93C5FD]';
}

export function DashboardView({
  state,
  onNavigate,
  onAdvanceDay,
  onAdvanceToMatchday,
  onAdvanceToNextEvent,
  onDismissOnboarding,
  onResolveScene,
  onSkipScene,
  onOpenImmersiveScene,
  onOpenImmersivePress,
  onOpenImmersiveConversation,
  onOpenSeasonEnd,
  onInteractSocialPost,
}: DashboardViewProps) {
  const [selectedNewsId, setSelectedNewsId] = useState<string | null>(null);
  const [expandedNewsItem, setExpandedNewsItem] = useState<NewsItem | null>(null);
  const [socialFilter, setSocialFilter] = useState<'todos' | 'criticos' | 'salvos'>('todos');
  const [replyingPostId, setReplyingPostId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [onboardingTab, setOnboardingTab] = useState<'week_1' | 'transfer_window'>('week_1');
  const [deepOpen, setDeepOpen] = useState(false);
  const [deepTab, setDeepTab] = useState<DeepAnalysisTabId>('decisions');
  const deepSectionRef = useRef<HTMLDivElement | null>(null);

  const openDeepAnalysis = (tab: DeepAnalysisTabId) => {
    setDeepTab(tab);
    setDeepOpen(true);
    window.requestAnimationFrame(() => {
      deepSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const coachHandle = useMemo(
    () => buildCoachSocialHandle(state.coach.name),
    [state.coach.name]
  );

  const narrative = useMemo(() => buildClubNarrativeSnapshot(state), [state]);
  const onboardingChecklist = useMemo(() => computeOnboardingChecklist(state), [state]);
  const decisionTableRows = useMemo(() => buildDecisionCenterRows(state), [state]);

  const userClub = getUserClub(state);
  const nextFix = getNextUserFixture(state);
  const matchToday = isMatchDay(state);

  const standings = useMemo(
    () => computeStandings(state.clubs, state.fixtures, state.leagueId, state.competitions),
    [state.clubs, state.fixtures, state.leagueId, state.competitions]
  );

  const rankIdx = standings.findIndex((s) => s.clubId === userClub.id);
  const rank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const userRow = standings[rankIdx] ?? standings[0];

  const recentUserMatches = useMemo(
    () => listRecentUserMatches(state, RECENT_MATCH_HISTORY_LIMIT),
    [state]
  );

  const nextFixComp = nextFix
    ? state.competitions?.find((c) => c.id === nextFix.competitionId)
    : undefined;

  const clubMap = useMemo(
    () => new Map(state.clubs.map((c) => [c.id, c])),
    [state.clubs]
  );

  const homeClub = nextFix ? clubMap.get(nextFix.homeClubId) ?? null : null;
  const awayClub = nextFix ? clubMap.get(nextFix.awayClubId) ?? null : null;
  const userStadiumName = getDisplayStadiumName(userClub, state.currentDay);
  const matchStadiumName = homeClub
    ? getDisplayStadiumName(homeClub, state.currentDay)
    : userStadiumName;

  const oppClub = nextFix
    ? nextFix.homeClubId === userClub.id
      ? awayClub
      : homeClub
    : null;

  const oppScoutReport = useMemo(
    () => (oppClub ? buildOppositionScoutReport(userClub, oppClub, standings) : null),
    [oppClub, userClub, standings]
  );

  const upcomingUserFixtures = useMemo(() => {
    return state.fixtures
      .filter(
        (f) =>
          !f.played &&
          (f.homeClubId === userClub.id || f.awayClubId === userClub.id) &&
          (!nextFix || f.id !== nextFix.id)
      )
      .sort((a, b) => a.day - b.day || a.round - b.round || a.id.localeCompare(b.id))
      .slice(0, 3);
  }, [state.fixtures, userClub.id, nextFix]);

  const roundTickerFixtures = useMemo(() => {
    const refFix =
      nextFix ??
      [...state.fixtures]
        .filter((f) => (f.competitionId ?? state.leagueId) === state.leagueId)
        .sort((a, b) => b.round - a.round)[0];
    if (!refFix) return [];
    const targetComp = refFix.competitionId ?? state.leagueId;
    return state.fixtures
      .filter(
        (f) =>
          f.id !== refFix.id &&
          f.round === refFix.round &&
          (f.competitionId ?? state.leagueId) === targetComp
      )
      .slice(0, 8);
  }, [nextFix, state.fixtures, state.leagueId]);

  const avgOverall = Math.round(
    userClub.players.reduce((sum, p) => sum + p.overall, 0) / Math.max(1, userClub.players.length)
  );
  const avgMorale = Math.round(
    userClub.players.reduce((sum, p) => sum + p.morale, 0) / Math.max(1, userClub.players.length)
  );
  const weeklyWages = userClub.players.reduce((s, p) => s + p.weeklyWage, 0);

  const blockedStarters = useMemo(
    () =>
      userClub.startingIds
        .map((id) => userClub.players.find((pl) => pl.id === id))
        .filter((p): p is NonNullable<typeof p> =>
          Boolean(p && (p.injuredDays > 0 || p.suspensionMatches > 0))
        ),
    [userClub.players, userClub.startingIds]
  );

  const expiringContracts = useMemo(
    () => userClub.players.filter((p) => p.contractYears <= 1),
    [userClub.players]
  );

  const openConversations = (state.conversations ?? []).filter((c) => !c.resolved);
  const pendingScene = state.pendingScene;
  const mainObjective = state.objectives[0] ?? null;

  const facilities = userClub.facilities ?? {
    stadiumLevel: 2,
    ctLevel: 2,
    medicalLevel: 2,
    youthLevel: 2,
  };
  const staffCount = userClub.staff?.length ?? 0;

  const journalItems = state.news.slice(0, 3);
  const selectedNewsItem =
    journalItems.find((n) => n.id === selectedNewsId) ?? journalItems[0] ?? null;
  const unreadCount = state.news.filter((n) => !n.read).length;

  const socialFeed: SocialPost[] = state.socialFeed ?? [];
  const featuredSocialPost = socialFeed[0] ?? null;
  const visibleSocialPosts = socialFeed.filter((post) => {
    if (socialFilter === 'salvos') return Boolean(post.savedByUser);
    if (socialFilter === 'criticos') return post.sentiment === 'critico';
    return true;
  });

  const playedMatches = userRow?.played ?? 0;
  const winRatePct =
    playedMatches > 0 ? Math.round(((userRow?.points ?? 0) / (playedMatches * 3)) * 100) : null;
  const goalDiff = userRow?.goalDiff ?? 0;

  const isCrisisMode = Boolean(
    state.sackedAlert ||
      typeof state.ultimatumRemaining === 'number' ||
      state.boardConfidence < 35
  );

  const lowestPressure = Math.min(state.boardConfidence, state.supporterConfidence, avgMorale);
  const pressureStatus = isCrisisMode || lowestPressure < 35
    ? {
        label: 'Alerta Crítico',
        bg: 'rgba(185, 28, 28, 0.24)',
        border: 'rgba(248, 113, 113, 0.45)',
        text: '#FCA5A5',
      }
    : lowestPressure < 58 || state.boardConfidence < 55
      ? {
          label: 'Atenção',
          bg: 'rgba(217, 119, 6, 0.22)',
          border: 'rgba(251, 191, 36, 0.45)',
          text: '#FCD34D',
        }
      : {
          label: 'Estável',
          bg: 'rgba(46, 111, 64, 0.24)',
          border: 'rgba(74, 222, 128, 0.38)',
          text: '#86EFAC',
        };

  const showOnboardingInDeep = !onboardingDismissed && onboardingChecklist.visible;
  const nextOnboardingStep = showOnboardingInDeep
    ? onboardingChecklist.steps.find((step) => !step.done) ?? null
    : null;
  const daysToNextMatch = nextFix ? Math.max(1, nextFix.day - state.currentDay) : null;
  const emptyRecentSlots = Math.max(0, RECENT_MATCH_HISTORY_LIMIT - recentUserMatches.length);

  const nextMatchCompetitionTitle = useMemo(() => {
    if (state.seasonFinished) {
      return `Temporada ${state.seasonYear} · Encerramento`;
    }
    if (!nextFix) {
      return sanitizeDisplayText(state.leagueName);
    }
    const compLabel = sanitizeDisplayText(
      nextFixComp?.name ?? nextFixComp?.shortName ?? state.leagueName
    );
    const stageLabel = sanitizeDisplayText(nextFix.stageLabel ?? `Rodada ${nextFix.round}`);
    const hasRoundToken = /\bR\d+\b|Rodada\s+\d+/i.test(stageLabel);
    if (hasRoundToken) {
      return `${compLabel} · ${stageLabel}`;
    }
    return `${compLabel} · ${stageLabel} · R${nextFix.round}`;
  }, [state.seasonFinished, state.seasonYear, state.leagueName, nextFix, nextFixComp]);

  const assistantCoachNote = useMemo(() => {
    if (oppClub && oppScoutReport) {
      const counterLine = lowerFirst(
        sanitizeDisplayText(oppScoutReport.counterRecommendation.headline).replace(/\.$/, '')
      );
      const keyMan = oppScoutReport.keyPlayer;
      const keyWarning = keyMan
        ? ` e atenção redobrada em ${sanitizeDisplayText(keyMan.name)} (${POSITION_LABEL_PT[keyMan.position]} ${keyMan.overall})`
        : '';
      return `Chefe, analisei o ${sanitizeDisplayText(oppClub.name)}: eles jogam no ${oppScoutReport.opponentFormation}. Sugiro ${counterLine}${keyWarning}.`;
    }
    if (narrative.squad.urgentGapLabel) {
      return `Chefe, com o calendário livre, sugiro atacar a prioridade do elenco: ${lowerFirst(
        sanitizeDisplayText(narrative.squad.urgentGapLabel)
      )} e ajustar a carga dos treinos no CT.`;
    }
    return `Chefe, o grupo está respondendo bem no CT (moral em ${avgMorale}%). Boa hora para lapidar o ${userClub.formation}, testar bolas paradas e observar jovens da base.`;
  }, [oppClub, oppScoutReport, narrative.squad.urgentGapLabel, avgMorale, userClub.formation]);

  // 3 decisões reais e acionáveis na folha da prancheta
  const actionCards = useMemo<ClipboardDecisionCard[]>(() => {
    const cards: ClipboardDecisionCard[] = [];

    // 1. Escalação, Vestiário ou Elenco
    if (blockedStarters.length > 0) {
      const blockedNames = blockedStarters
        .slice(0, 2)
        .map((p) => sanitizeDisplayText(p.name))
        .join(', ');
      cards.push({
        id: 'decision-lineup',
        stampLabel: 'ESCALAÇÃO · PRIORIDADE ALTA',
        tone: 'crimson',
        title:
          blockedStarters.length === 1
            ? `1 titular impedido na escalação (${blockedNames})`
            : `${blockedStarters.length} titulares impedidos antes da partida`,
        detail: `${blockedNames}${blockedStarters.length > 2 ? ' e outros' : ''} estão no DM ou suspensos. Defina o substituto antes de entrar em campo.`,
        options: [
          {
            label: 'Ajustar Escalação na Tática',
            hint: `Formação ${userClub.formation}`,
            onClick: () => onNavigate('tactics'),
          },
          {
            label: 'Ver Elenco e DM',
            hint: 'Lesionados e suspensos',
            onClick: () => onNavigate('squad', { squadFilter: 'INJURED' }),
          },
        ],
      });
    } else if (openConversations.length > 0) {
      const leadConv = openConversations[0];
      cards.push({
        id: 'decision-locker',
        stampLabel: 'VESTIÁRIO · CONVERSA ABERTA',
        tone: 'amber',
        title:
          openConversations.length === 1
            ? `${sanitizeDisplayText(leadConv.playerName)} pediu conversa`
            : `${openConversations.length} atletas aguardam conversa no vestiário`,
        detail: `O moral do elenco está em ${avgMorale}%. Responder diretamente evita desgaste no vestiário antes do próximo jogo.`,
        options: [
          {
            label: `Conversar com ${sanitizeDisplayText(leadConv.playerName)}`,
            hint: 'Atendimento direto',
            onClick: () =>
              onOpenImmersiveConversation
                ? onOpenImmersiveConversation(leadConv)
                : onNavigate('squad', { squadTab: 'conversas' }),
          },
          {
            label: 'Abrir Elenco e Vestiário',
            hint: `OVR ${avgOverall} · Moral ${avgMorale}%`,
            onClick: () => onNavigate('squad', { squadTab: 'conversas' }),
          },
        ],
      });
    } else if (narrative.squad.urgentGapLabel) {
      cards.push({
        id: 'decision-squad-gap',
        stampLabel: 'ELENCO · PRIORIDADE TÁTICA',
        tone: 'blue',
        title: `Ajuste no plantel: ${sanitizeDisplayText(narrative.squad.urgentGapLabel)}`,
        detail: `${sanitizeDisplayText(narrative.squad.headline)} OVR médio ${avgOverall} e moral do grupo em ${avgMorale}%.`,
        options: [
          {
            label: 'Ajustar Escalação na Tática',
            hint: `Esquema ${userClub.formation}`,
            onClick: () => onNavigate('tactics'),
          },
          {
            label: 'Ver Elenco e Base',
            hint: 'Peças e alternativas',
            onClick: () => onNavigate('squad'),
          },
        ],
      });
    } else {
      cards.push({
        id: 'decision-prep',
        stampLabel: 'ESCALAÇÃO · PREPARAÇÃO',
        tone: 'blue',
        title: `11 titulares prontos no ${userClub.formation}`,
        detail: `Plantel equilibrado (OVR médio ${avgOverall}, moral ${avgMorale}%). Ajuste instruções de jogo ou carga de treino para o próximo duelo.`,
        options: [
          {
            label: 'Ajustar Escalação na Tática',
            hint: 'Prancheta e funções',
            onClick: () => onNavigate('tactics'),
          },
          {
            label: 'Ver Elenco e DM',
            hint: 'Condição física e ritmo',
            onClick: () => onNavigate('squad'),
          },
        ],
      });
    }

    // 2. Imprensa, Contratos ou Meta da Diretoria
    if (state.pendingPress) {
      cards.push({
        id: 'decision-press',
        stampLabel: 'IMPRENSA · COLETIVA ABERTA',
        tone: 'crimson',
        title: 'Coletiva de imprensa aguardando resposta',
        detail: `Suas declarações mexem diretamente no apoio da torcida (${state.supporterConfidence}%) e na leitura da diretoria (${state.boardConfidence}%).`,
        options: [
          {
            label: 'Responder Coletiva 3D',
            hint: 'Microfone aberto agora',
            onClick: () =>
              onOpenImmersivePress
                ? onOpenImmersivePress()
                : onNavigate('press', { pressTab: 'press_room', clubOpsTab: 'board_press' }),
          },
          {
            label: 'Abrir Imprensa',
            hint: 'Notícias e bastidores',
            onClick: () => onNavigate('press', { pressTab: 'news', clubOpsTab: 'news' }),
          },
        ],
      });
    } else if (expiringContracts.length > 0) {
      cards.push({
        id: 'decision-contracts',
        stampLabel: 'CONTRATOS · RENOVAÇÃO',
        tone: 'amber',
        title:
          expiringContracts.length === 1
            ? `1 contrato entra no último ano (${sanitizeDisplayText(expiringContracts[0].name)})`
            : `${expiringContracts.length} contratos entram no último ano`,
        detail:
          'Antecipar renovações protege o patrimônio esportivo do clube e evita saída sem compensação na próxima janela.',
        options: [
          {
            label: 'Ver Contratos a Vencer',
            hint: 'Lista de renovações',
            onClick: () =>
              onNavigate('squad', { squadFilter: 'EXPIRING', squadTab: 'situacao' }),
          },
          {
            label: 'Abrir Diretoria e Carreira',
            hint: `Confiança ${state.boardConfidence}%`,
            onClick: () =>
              onNavigate('club', { clubTab: 'overview', clubOpsTab: 'board_press' }),
          },
        ],
      });
    } else {
      const boardTone: ClipboardStampTone =
        state.boardConfidence < 40 ? 'crimson' : state.boardConfidence < 58 ? 'amber' : 'green';
      cards.push({
        id: 'decision-board',
        stampLabel: 'DIRETORIA · META',
        tone: boardTone,
        title: mainObjective
          ? sanitizeDisplayText(mainObjective.title)
          : 'Consolidar campanha estável na temporada',
        detail: `${sanitizeDisplayText(narrative.boardAndFans.headline)} Diretoria em ${state.boardConfidence}% · ${sanitizeDisplayText(narrative.boardAndFans.pressureLabel)}.`,
        options: [
          {
            label: 'Abrir Diretoria e Carreira',
            hint: 'Metas e avaliação',
            onClick: () =>
              onNavigate('club', { clubTab: 'overview', clubOpsTab: 'board_press' }),
          },
          {
            label: 'Ver Classificação',
            hint: sanitizeDisplayText(narrative.standings.zoneLabel),
            onClick: () => onNavigate('standings'),
          },
        ],
      });
    }

    // 3. Mercado e Caixa
    const financeTone: ClipboardStampTone =
      userClub.budget < 0 || narrative.finance.tone === 'danger'
        ? 'crimson'
        : narrative.finance.tone === 'warning'
          ? 'amber'
          : 'green';

    cards.push({
      id: 'decision-finance-market',
      stampLabel: narrative.market.isOpen
        ? 'MERCADO E CAIXA · JANELA ABERTA'
        : 'MERCADO E CAIXA',
      tone: financeTone,
      title: `${sanitizeDisplayText(narrative.finance.headline)}`,
      detail: `Caixa em ${formatCurrencyShortBRL(userClub.budget)} · Folha ${formatCurrencyShortBRL(weeklyWages)}/sem (${narrative.finance.wageRatioPct}%). ${sanitizeDisplayText(narrative.market.windowBadge)}.`,
      options: [
        {
          label: 'Abrir Finanças e Naming Rights',
          hint: sanitizeDisplayText(narrative.finance.badge),
          onClick: () => onNavigate('club', { clubTab: 'finance', clubOpsTab: 'finance' }),
        },
        {
          label: 'Explorar Mercado',
          hint: narrative.market.isOpen ? 'Janela aberta' : 'Monitorar alvos',
          onClick: () => onNavigate('club_ops', { clubOpsTab: 'transfers' }),
        },
      ],
    });

    return cards;
  }, [
    blockedStarters,
    openConversations,
    narrative,
    avgOverall,
    avgMorale,
    userClub.formation,
    userClub.budget,
    state.pendingPress,
    state.supporterConfidence,
    state.boardConfidence,
    expiringContracts,
    mainObjective,
    weeklyWages,
    onNavigate,
    onOpenImmersiveConversation,
    onOpenImmersivePress,
  ]);

  const totalClipboardPoints = actionCards.length + (pendingScene ? 1 : 0);

  const handleDecisionAction = (item: PendingDecisionItem) => {
    if (item.actionKind === 'open_season_end' && onOpenSeasonEnd) {
      onOpenSeasonEnd();
      return;
    }
    if (item.actionKind === 'open_scene' && onOpenImmersiveScene) {
      onOpenImmersiveScene();
      return;
    }
    if (item.actionKind === 'open_press' && onOpenImmersivePress) {
      onOpenImmersivePress();
      return;
    }
    if (item.actionKind === 'open_conversation' && onOpenImmersiveConversation) {
      const firstOpen = openConversations[0];
      if (firstOpen) {
        onOpenImmersiveConversation(firstOpen);
        return;
      }
    }
    onNavigate(item.targetScreen, item.navigationIntent);
  };

  const renderDecisionAction = (r: DecisionCenterRow) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        handleDecisionAction({
          id: r.id,
          priority:
            r.priority === 'Alta'
              ? 'urgent'
              : r.priority === 'Média'
                ? 'important'
                : 'info',
          category:
            r.category === 'financas'
              ? 'diretoria'
              : (r.category as PendingDecisionItem['category']),
          title: r.pendency,
          detail: r.detail,
          ctaLabel: r.actionLabel,
          targetScreen: r.targetScreen,
          actionKind: r.actionKind,
          navigationIntent: r.navigationIntent,
        });
      }}
      className="focus-ring min-h-[40px] rounded-md bg-[#2B4C7E] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#37609E] sm:min-h-[32px]"
    >
      {sanitizeDisplayText(r.actionLabel)}
    </button>
  );

  const renderSocialPostCard = (post: SocialPost, compactMode = false) => {
    const authorLabel =
      post.authorType === 'torcedor'
        ? 'Torcedor'
        : post.authorType === 'jogador'
          ? 'Jogador'
          : post.authorType === 'midia'
            ? 'Imprensa'
            : 'Clube';

    const sentimentTone =
      post.sentiment === 'positivo'
        ? 'positive'
        : post.sentiment === 'critico'
          ? 'danger'
          : 'neutral';
    const sentimentLabel =
      post.sentiment === 'positivo'
        ? 'Positivo'
        : post.sentiment === 'critico'
          ? 'Crítico'
          : 'Neutro';

    const formattedHandle = post.handle.startsWith('@') ? post.handle : `@${post.handle}`;
    const isReplying = replyingPostId === post.id;
    const relatedPlayer =
      (post.authorPlayerId
        ? userClub.players.find((p) => p.id === post.authorPlayerId)
        : undefined) ??
      (post.mediaCard?.playerId
        ? userClub.players.find((p) => p.id === post.mediaCard?.playerId) ??
          state.clubs
            .flatMap((c) => c.players)
            .find((p) => p.id === post.mediaCard?.playerId)
        : undefined);
    const authorClub =
      (post.authorClubId ? clubMap.get(post.authorClubId) : undefined) ??
      (post.authorType === 'clube' ? userClub : undefined);
    const homeCardClub = post.mediaCard?.homeClubId
      ? clubMap.get(post.mediaCard.homeClubId)
      : undefined;
    const awayCardClub = post.mediaCard?.awayClubId
      ? clubMap.get(post.mediaCard.awayClubId)
      : undefined;
    const quickReplies = socialQuickReplies(post, userClub, state.coach.name);

    const submitReply = (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      onInteractSocialPost?.(post.id, 'reply', trimmed);
      setReplyDraft('');
      setReplyingPostId(null);
    };

    return (
      <article
        key={post.id}
        className={`flex flex-col justify-between text-xs ${
          compactMode
            ? 'py-1'
            : 'stadium-subcard p-3.5 transition-colors hover:border-white/20'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {post.authorType === 'jogador' && relatedPlayer ? (
                <PortraitAvatar
                  seed={relatedPlayer.id}
                  name={relatedPlayer.name}
                  accentColor={userClub.colors.primary}
                  appearance={playerPortraitAppearance(relatedPlayer)}
                  size={34}
                />
              ) : post.authorType === 'clube' && authorClub ? (
                <ClubCrest
                  shortName={authorClub.shortName}
                  colors={authorClub.colors}
                  pattern={authorClub.badgePattern}
                  shape={authorClub.badgeShape}
                  tier={authorClub.tier}
                  reputation={authorClub.reputation}
                  clubName={authorClub.name}
                  size="sm"
                />
              ) : post.authorType === 'midia' ? (
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.05] text-[#C6CEC8]"
                  aria-hidden="true"
                >
                  <PressMicIcon className="h-4 w-4" />
                </div>
              ) : (
                <PortraitAvatar
                  seed={post.authorSeed ?? post.handle}
                  name={post.authorName}
                  accentColor={userClub.colors.primary}
                  size={34}
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="truncate font-semibold text-white">
                    {sanitizeDisplayText(post.authorName)}
                  </span>
                  {post.verified && (
                    <VerifiedCrestIcon
                      className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1]"
                      aria-label="Conta verificada"
                    />
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-[#9EA6A0]">
                  <span className="truncate">{formattedHandle}</span>
                  <span>·</span>
                  <span className="shrink-0 font-medium">{authorLabel}</span>
                </div>
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center rounded-[2px] border-l-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] ${
                sentimentTone === 'positive'
                  ? 'border-[#2EA043] bg-[#2EA043]/15 text-[#4ADE80]'
                  : sentimentTone === 'danger'
                    ? 'border-[#C95A5A] bg-[#C95A5A]/15 text-[#FCA5A5]'
                    : 'border-[#9EA6A0] bg-white/[0.06] text-[#CBD5E1]'
              }`}
            >
              {sentimentLabel}
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#E2E6E3]">
            {sanitizeDisplayText(post.text)}
          </p>
          {post.contextLine && (
            <p className="mt-1 text-[10px] font-medium text-[#9EA6A0]">
              {sanitizeDisplayText(post.contextLine)}
            </p>
          )}

          {post.mediaCard && !compactMode && (
            <div
              className="relative mt-2.5 overflow-hidden rounded-[8px] border border-white/15 p-2.5 shadow-md"
              style={{
                background: `linear-gradient(135deg, ${post.mediaCard.primaryColor || userClub.colors.primary} 0%, ${post.mediaCard.secondaryColor || '#151917'} 68%, #0C0F0D 100%)`,
              }}
            >
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded bg-black/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-white">
                  <BroadcastScreenIcon className="h-2.5 w-2.5 text-[#4ADE80]" aria-hidden />
                  {sanitizeDisplayText(post.mediaCard.channel)}
                </span>
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/75">
                  {post.mediaCard.kind === 'match'
                    ? 'PARTIDA'
                    : post.mediaCard.kind === 'signing'
                      ? 'CONTRATAÇÃO'
                      : 'DESTAQUE'}
                </span>
              </div>

              {post.mediaCard.kind === 'match' &&
              (homeCardClub || awayCardClub || post.mediaCard.score) ? (
                <div className="relative z-10 mt-2 flex items-center justify-between gap-2 rounded-[7px] border border-white/15 bg-black/65 px-3 py-1.5">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
                    {homeCardClub && (
                      <ClubCrest
                        shortName={homeCardClub.shortName}
                        colors={homeCardClub.colors}
                        pattern={homeCardClub.badgePattern}
                        shape={homeCardClub.badgeShape}
                        size="xs"
                      />
                    )}
                    <span className="truncate">
                      {post.mediaCard.badgeLeft ?? userClub.shortName}
                    </span>
                  </span>
                  <span className="font-display text-xl font-bold tracking-[0.1em] text-white tabular-nums drop-shadow">
                    {post.mediaCard.score ?? 'x'}
                  </span>
                  <span className="flex min-w-0 items-center justify-end gap-1.5 text-xs font-bold uppercase tracking-wider text-white">
                    <span className="truncate">{post.mediaCard.badgeRight ?? 'ADV'}</span>
                    {awayCardClub && (
                      <ClubCrest
                        shortName={awayCardClub.shortName}
                        colors={awayCardClub.colors}
                        pattern={awayCardClub.badgePattern}
                        shape={awayCardClub.badgeShape}
                        size="xs"
                      />
                    )}
                  </span>
                </div>
              ) : (
                <div className="relative z-10 mt-2 flex items-start gap-2.5">
                  {relatedPlayer && (
                    <PortraitAvatar
                      seed={relatedPlayer.id}
                      name={relatedPlayer.name}
                      accentColor={userClub.colors.primary}
                      appearance={playerPortraitAppearance(relatedPlayer)}
                      size={44}
                    />
                  )}
                  <div className="min-w-0">
                    {post.mediaCard.badgeLeft && (
                      <span className="mb-1 inline-block rounded border border-white/25 bg-black/35 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/90">
                        {sanitizeDisplayText(post.mediaCard.badgeLeft)}
                      </span>
                    )}
                    <div className="font-display text-base font-bold uppercase leading-tight tracking-wide text-white drop-shadow">
                      {sanitizeDisplayText(post.mediaCard.headline)}
                    </div>
                  </div>
                </div>
              )}

              <div className="relative z-10 mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-white/85">
                <span className="truncate">{sanitizeDisplayText(post.mediaCard.subline)}</span>
                {post.mediaCard.score && (
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-white/90">
                    {sanitizeDisplayText(post.mediaCard.headline)}
                  </span>
                )}
              </div>
              {(post.mediaCard.scorers?.length ||
                post.mediaCard.motmName ||
                post.mediaCard.factLine) && (
                <p className="relative z-10 mt-1 text-[10px] text-white/80">
                  {[
                    post.mediaCard.scorers && post.mediaCard.scorers.length > 0
                      ? `Gols: ${post.mediaCard.scorers.join(', ')}`
                      : null,
                    post.mediaCard.motmName ? `Destaque: ${post.mediaCard.motmName}` : null,
                    post.mediaCard.factLine ? sanitizeDisplayText(post.mediaCard.factLine) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          )}

          {post.userReply && (
            <div
              className="mt-2 rounded-[7px] border border-white/[0.08] bg-black/35 px-3 py-2"
              style={{ borderLeft: `2px solid ${userClub.colors.primary}` }}
            >
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="font-semibold text-white">
                  {sanitizeDisplayText(state.coach.name)}
                </span>
                <span className="text-[#4ADE80]">{post.userReplyHandle ?? coachHandle}</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#E2E6E3]">
                {sanitizeDisplayText(post.userReply)}
              </p>
            </div>
          )}

          {isReplying && (
            <div className="mt-2 space-y-2 rounded-[7px] border border-white/12 bg-black/45 p-2.5">
              <div className="flex items-center justify-between gap-2 text-[10px] text-[#9EA6A0]">
                <span>
                  Respondendo como <strong className="text-[#4ADE80]">{coachHandle}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReplyingPostId(null);
                    setReplyDraft('');
                  }}
                  className="text-[#9EA6A0] hover:text-white"
                  aria-label="Fechar resposta"
                >
                  <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickReplies.map((qr) => (
                  <button
                    key={qr}
                    type="button"
                    onClick={() => submitReply(qr)}
                    className="focus-ring rounded-md border border-white/12 bg-white/[0.05] px-2 py-1 text-left text-[10px] text-[#D8DDD9] transition-colors hover:border-[#2E6F40] hover:bg-[#2E6F40]/20 hover:text-white"
                  >
                    {sanitizeDisplayText(qr)}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitReply(replyDraft);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder={`Escreva como ${coachHandle}...`}
                  maxLength={180}
                  className="flex-1 rounded-md border border-white/15 bg-black/50 px-2.5 py-1.5 text-[11px] text-white placeholder-[#7A827C] focus:border-[#4ADE80]/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!replyDraft.trim()}
                  className="focus-ring inline-flex items-center gap-1 rounded-md bg-[#2E6F40] px-2.5 py-1.5 text-[11px] font-bold text-white transition-opacity hover:bg-[#38844D] disabled:opacity-40"
                >
                  <SendPaperIcon className="h-3 w-3" aria-hidden />
                  <span>Enviar</span>
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2 text-[10px] text-[#9EA6A0]">
          <div className="flex items-center gap-1 tabular-nums">
            <button
              type="button"
              onClick={() => onInteractSocialPost?.(post.id, 'like')}
              aria-pressed={Boolean(post.likedByUser)}
              className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
              style={{ color: post.likedByUser ? '#EF4444' : '#9EA6A0' }}
              title="Curtir"
            >
              <HeartLikeIcon className="h-3.5 w-3.5" filled={Boolean(post.likedByUser)} aria-hidden />
              <span>{post.likes.toLocaleString('pt-BR')}</span>
            </button>

            {!compactMode && (
              <button
                type="button"
                onClick={() => onInteractSocialPost?.(post.id, 'repost')}
                aria-pressed={Boolean(post.repostedByUser)}
                className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
                style={{ color: post.repostedByUser ? '#4ADE80' : '#9EA6A0' }}
                title="Repostar"
              >
                <RepostArrowsIcon className="h-3.5 w-3.5" aria-hidden />
                <span>{post.repostedByUser ? 'Repostado' : 'Repostar'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setReplyingPostId((prev) => (prev === post.id ? null : post.id));
                setReplyDraft('');
              }}
              className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
              style={{ color: isReplying || post.userReply ? '#93C5FD' : '#9EA6A0' }}
              title={`Responder como ${coachHandle}`}
            >
              <ReplyBubbleIcon className="h-3.5 w-3.5" aria-hidden />
              <span>{compactMode ? 'Responder' : post.replies.toLocaleString('pt-BR')}</span>
            </button>

            <button
              type="button"
              onClick={() => onInteractSocialPost?.(post.id, 'save')}
              aria-pressed={Boolean(post.savedByUser)}
              className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-white/[0.06]"
              style={{ color: post.savedByUser ? '#F59E0B' : '#9EA6A0' }}
              title="Salvar"
            >
              <BookmarkTagIcon
                className="h-3.5 w-3.5"
                filled={Boolean(post.savedByUser)}
                aria-hidden
              />
              {compactMode && <span>{post.savedByUser ? 'Salvo' : 'Salvar'}</span>}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {post.tag && !compactMode && (
              <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#D8DDD9]">
                {post.tag.startsWith('#') ? post.tag : `#${post.tag}`}
              </span>
            )}
            <span className="tabular-nums">{formatCareerDate(post.day, state.seasonYear)}</span>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-w-0 space-y-3.5 sm:space-y-4 [@media(orientation:landscape)_and_(max-height:540px)]:space-y-2.5">
      {nextOnboardingStep && (
        <section
          aria-label="Próximos passos da carreira"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#4ADE80]/20 bg-[#2E6F40]/10 px-3 py-2"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#86EFAC]">
              Primeiros Passos · {onboardingChecklist.completedCount}/
              {onboardingChecklist.totalCount}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-white">
              Próximo passo: {sanitizeDisplayText(nextOnboardingStep.label)}
            </div>
          </div>
          <button
            type="button"
            aria-label={`Ir para ${sanitizeDisplayText(nextOnboardingStep.ctaLabel)}`}
            onClick={() =>
              onNavigate(nextOnboardingStep.targetScreen, nextOnboardingStep.navigationIntent)
            }
            className="focus-ring inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-[#D8F3DE] transition-colors hover:bg-white/[0.1] hover:text-white"
          >
            <span>{sanitizeDisplayText(nextOnboardingStep.ctaLabel)}</span>
            <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden />
          </button>
        </section>
      )}

      {/* ======================================================================
          1. FAIXA SUPERIOR DA MESA DE COMANDO (Identidade + Termômetro | Próximo Jogo)
          ====================================================================== */}
      <section
        aria-label="Mesa de comando e próximo jogo"
        className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-12 [@media(orientation:landscape)_and_(max-height:540px)]:gap-2.5"
      >
        {/* ESQUERDA (7/12 desktop, 5/12 landscape mobile) — Identidade do Clube + Termômetro de Pressão */}
        <article className="p-surface flex min-w-0 flex-col justify-between gap-3 p-4 sm:flex-row sm:items-stretch sm:justify-between lg:col-span-7 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-5 [@media(orientation:landscape)_and_(max-height:540px)]:flex-col [@media(orientation:landscape)_and_(max-height:540px)]:gap-2 [@media(orientation:landscape)_and_(max-height:540px)]:p-2.5">
          {/* Identidade do Clube */}
          <div className="flex min-w-0 flex-1 items-start gap-3 [@media(orientation:landscape)_and_(max-height:540px)]:items-center [@media(orientation:landscape)_and_(max-height:540px)]:gap-2">
            <span
              className="relative mt-0.5 inline-flex shrink-0 items-center justify-center rounded-full p-1 [@media(orientation:landscape)_and_(max-height:540px)]:mt-0 [@media(orientation:landscape)_and_(max-height:540px)]:p-0.5"
              style={{
                background: `radial-gradient(circle, color-mix(in srgb, ${userClub.colors.primary} 34%, transparent) 0%, transparent 72%)`,
              }}
            >
              <ClubCrest
                shortName={userClub.shortName}
                colors={userClub.colors}
                pattern={userClub.badgePattern}
                shape={userClub.badgeShape}
                tier={userClub.tier}
                reputation={userClub.reputation}
                clubName={userClub.name}
                size="md"
              />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#9EA6A0]">
                <span className="tabular-nums">
                  Temporada {state.seasonYear} ·{' '}
                  {playedMatches > 0 ? `Rodada ${state.currentRound}` : 'Pré-temporada'}
                </span>
                <span className="p-stamp border border-white/15 bg-white/[0.06] text-[#DCE1DD]">
                  {sanitizeDisplayText(state.leagueName)}
                </span>
              </div>

              <h1 className="mt-1 font-display text-2xl font-bold leading-none tracking-wide text-white sm:text-[30px] [@media(orientation:landscape)_and_(max-height:540px)]:text-lg">
                {sanitizeDisplayText(userClub.name)}
              </h1>

              <p className="mt-1 text-xs font-medium tabular-nums text-[#C2CAC4] [@media(orientation:landscape)_and_(max-height:540px)]:text-[11px]">
                {playedMatches > 0 ? (
                  <>
                    <strong className="font-bold text-white">{rank}º lugar</strong>
                    {' · '}
                    <span>{userRow?.points ?? 0} pts</span>
                    {' · '}
                    <span className="text-[#9EA6A0]">
                      {sanitizeDisplayText(narrative.standings.zoneLabel)}
                    </span>
                  </>
                ) : (
                  <>
                    <strong className="font-bold text-white">Pré-temporada</strong>
                    {' · '}
                    <span>{sanitizeDisplayText(userStadiumName)}</span>
                  </>
                )}
              </p>

              <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-[#AEB6B0] sm:text-[13px] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                {sanitizeDisplayText(narrative.clubPulseSummary)}
              </p>

              <div className="mt-2 hidden flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#8E9791] sm:flex [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                <span>
                  Comandante{' '}
                  <strong className="font-semibold text-[#D6DCD8]">
                    {sanitizeDisplayText(state.coach.name)}
                  </strong>
                </span>
                <span>·</span>
                <span className="truncate max-w-[260px]">
                  Meta:{' '}
                  <span className="text-[#D6DCD8]">
                    {mainObjective
                      ? sanitizeDisplayText(mainObjective.title)
                      : 'Estabilidade na temporada'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Termômetro de Pressão (3 barras limpas) */}
          <div
            aria-label="Termômetro de pressão do clube"
            className="flex shrink-0 flex-col justify-between border-t border-white/[0.08] pt-3 sm:w-[220px] sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0 lg:w-[236px] [@media(orientation:landscape)_and_(max-height:540px)]:w-full [@media(orientation:landscape)_and_(max-height:540px)]:border-l-0 [@media(orientation:landscape)_and_(max-height:540px)]:border-t [@media(orientation:landscape)_and_(max-height:540px)]:pl-0 [@media(orientation:landscape)_and_(max-height:540px)]:pt-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9EA6A0]">
                Termômetro
              </span>
              <span
                className="p-stamp border"
                style={{
                  backgroundColor: pressureStatus.bg,
                  borderColor: pressureStatus.border,
                  color: pressureStatus.text,
                }}
              >
                {pressureStatus.label}
              </span>
            </div>

            <div className="mt-2.5 space-y-2 [@media(orientation:landscape)_and_(max-height:540px)]:mt-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:grid [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-3 [@media(orientation:landscape)_and_(max-height:540px)]:gap-2 [@media(orientation:landscape)_and_(max-height:540px)]:space-y-0">
              {(
                [
                  {
                    id: 'board',
                    label: 'Diretoria',
                    value: state.boardConfidence,
                    onClick: () =>
                      onNavigate('club', { clubTab: 'overview', clubOpsTab: 'board_press' }),
                  },
                  {
                    id: 'fans',
                    label: 'Torcida',
                    value: state.supporterConfidence,
                    onClick: () =>
                      onNavigate('press', { pressTab: 'social', clubOpsTab: 'board_press' }),
                  },
                  {
                    id: 'squad',
                    label: 'Elenco',
                    value: avgMorale,
                    onClick: () => onNavigate('squad'),
                  },
                ] as const
              ).map((meter) => {
                const clamped = Math.max(0, Math.min(100, Math.round(meter.value)));
                const barColor = pressureBarColor(clamped);
                return (
                  <button
                    key={meter.id}
                    type="button"
                    onClick={meter.onClick}
                    className="focus-ring group block w-full rounded-md px-1.5 py-1 text-left transition-colors hover:bg-white/[0.05] [@media(orientation:landscape)_and_(max-height:540px)]:px-1 [@media(orientation:landscape)_and_(max-height:540px)]:py-0.5"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] leading-none">
                      <span className="font-medium text-[#C2CAC4] group-hover:text-white [@media(orientation:landscape)_and_(max-height:540px)]:text-[10px]">
                        {meter.label}
                      </span>
                      <span className="font-display text-sm font-bold tabular-nums text-white [@media(orientation:landscape)_and_(max-height:540px)]:text-xs">
                        {clamped}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.09]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${clamped}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </article>

        {/* DIREITA (5/12 desktop, 7/12 landscape mobile) — Próximo Jogo em Destaque */}
        <article className="p-surface-hero flex min-w-0 flex-col justify-between overflow-hidden lg:col-span-5 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-7">
          {/* Cabeçalho da Competição (sem corte) */}
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5 [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <MatchWhistleIcon
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--club-primary, #2E6F40)' }}
              />
              <span className="whitespace-normal break-words text-[11px] font-semibold leading-snug text-[#E4E8E5] sm:text-xs">
                {nextMatchCompetitionTitle}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {state.seasonFinished ? (
                <span className="p-stamp border border-white/15 bg-white/[0.07] text-[#D4DBD6]">
                  Fim de Temporada
                </span>
              ) : nextFix ? (
                matchToday ? (
                  <span className="p-stamp border border-[#4ADE80]/35 bg-[#2E6F40] text-white">
                    Dia de Jogo
                  </span>
                ) : (
                  <span className="p-stamp border border-white/15 bg-white/[0.08] tabular-nums text-[#E4E8E5]">
                    {daysToNextMatch === 1 ? 'Em 1 dia' : `Em ${daysToNextMatch} dias`}
                  </span>
                )
              ) : (
                <span className="p-stamp border border-white/15 bg-white/[0.07] text-[#D4DBD6]">
                  Agenda Livre
                </span>
              )}
            </div>
          </header>

          {/* Corpo do Confronto + Ações Diretas */}
          <div className="flex flex-1 flex-col justify-between px-4 py-3 [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-2">
            {state.seasonFinished ? (
              <div className="my-auto space-y-2.5">
                <div className="font-display text-2xl font-bold leading-none tracking-wide text-white">
                  Temporada {state.seasonYear} Encerrada
                </div>
                <p className="text-xs leading-relaxed text-[#C2CAC4]">
                  Posição final:{' '}
                  <strong className="font-display text-base tabular-nums text-white">{rank}º</strong>{' '}
                  <span className="tabular-nums text-[#9EA6A0]">({userRow?.points ?? 0} pts)</span>.
                  Confira o balanço e a premiação da temporada.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {onOpenSeasonEnd && (
                    <StateButton
                      variant="primary"
                      size="sm"
                      onClick={onOpenSeasonEnd}
                      rightIcon={<ChevronRightIcon className="h-3.5 w-3.5" />}
                    >
                      Balanço {state.seasonYear}
                    </StateButton>
                  )}
                  <StateButton
                    variant="match"
                    size="sm"
                    onClick={() => onNavigate('awards')}
                    rightIcon={<ChevronRightIcon className="h-3.5 w-3.5" />}
                  >
                    Gala de Premiação
                  </StateButton>
                </div>
              </div>
            ) : nextFix && homeClub && awayClub ? (
              <>
                <div>
                  {/* Confronto com os 2 escudos e nome completo do adversário */}
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-2 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5"
                    style={{
                      backgroundImage: `linear-gradient(90deg, color-mix(in srgb, ${homeClub.colors.primary} 14%, rgba(17,20,18,0.6)) 0%, rgba(17,20,18,0.52) 50%, color-mix(in srgb, ${awayClub.colors.primary} 14%, rgba(17,20,18,0.6)) 100%)`,
                    }}
                  >
                    {/* Mandante */}
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="hero-crest-slot shrink-0">
                        <ClubCrest
                          shortName={homeClub.shortName}
                          colors={homeClub.colors}
                          pattern={homeClub.badgePattern}
                          shape={homeClub.badgeShape}
                          tier={homeClub.tier}
                          reputation={homeClub.reputation}
                          clubName={homeClub.name}
                          size="md"
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="font-display line-clamp-2 text-base font-bold leading-tight text-white sm:text-lg [@media(orientation:landscape)_and_(max-height:540px)]:text-sm">
                          {sanitizeDisplayText(homeClub.name)}
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9EA6A0]">
                          Casa
                        </div>
                      </div>
                    </div>

                    {/* Centro VS + Estádio */}
                    <div className="flex flex-col items-center justify-center px-1 text-center">
                      <span className="font-display text-base font-bold leading-none tracking-[0.16em] text-[#B8C0BA] sm:text-lg">
                        VS
                      </span>
                      <span className="mt-0.5 max-w-[96px] truncate text-[10px] font-medium text-[#9EA6A0] sm:max-w-[118px]">
                        {sanitizeDisplayText(matchStadiumName)}
                      </span>
                      <span className="text-[9px] tabular-nums text-[#7F8882] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                        {formatCareerDate(nextFix.day, state.seasonYear)}
                      </span>
                    </div>

                    {/* Visitante */}
                    <div className="flex min-w-0 items-center justify-end gap-2 text-right">
                      <div className="min-w-0">
                        <div className="font-display line-clamp-2 text-base font-bold leading-tight text-white sm:text-lg [@media(orientation:landscape)_and_(max-height:540px)]:text-sm">
                          {sanitizeDisplayText(awayClub.name)}
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9EA6A0]">
                          Fora
                        </div>
                      </div>
                      <span className="hero-crest-slot shrink-0">
                        <ClubCrest
                          shortName={awayClub.shortName}
                          colors={awayClub.colors}
                          pattern={awayClub.badgePattern}
                          shape={awayClub.badgeShape}
                          tier={awayClub.tier}
                          reputation={awayClub.reputation}
                          clubName={awayClub.name}
                          size="md"
                        />
                      </span>
                    </div>
                  </div>

                  {/* Frase viva do confronto */}
                  <p className="mt-2 line-clamp-2 text-xs leading-snug text-[#CBD3CD] [@media(orientation:landscape)_and_(max-height:540px)]:mt-1 [@media(orientation:landscape)_and_(max-height:540px)]:line-clamp-1 [@media(orientation:landscape)_and_(max-height:540px)]:text-[11px]">
                    {sanitizeDisplayText(narrative.nextMatch.headline)}
                  </p>
                </div>

                {/* Ações diretas */}
                <div className="mt-2.5 flex flex-wrap items-center gap-2 [@media(orientation:landscape)_and_(max-height:540px)]:mt-1.5">
                  {matchToday ? (
                    <StateButton
                      variant="match"
                      size="md"
                      onClick={() => onNavigate('matchday')}
                      rightIcon={<ChevronRightIcon className="h-4 w-4" />}
                      className="flex-1 px-3.5 uppercase tracking-[0.06em] [@media(orientation:landscape)_and_(max-height:540px)]:min-h-[34px] [@media(orientation:landscape)_and_(max-height:540px)]:py-1"
                    >
                      IR PARA O JOGO
                    </StateButton>
                  ) : (
                    <StateButton
                      variant="action"
                      size="md"
                      onClick={onAdvanceToMatchday ?? onAdvanceDay}
                      rightIcon={<ChevronRightIcon className="h-4 w-4" />}
                      className="flex-1 px-3.5 uppercase tracking-[0.06em] [@media(orientation:landscape)_and_(max-height:540px)]:min-h-[34px] [@media(orientation:landscape)_and_(max-height:540px)]:py-1"
                    >
                      AVANÇAR ATÉ O JOGO
                    </StateButton>
                  )}

                  <StateButton
                    variant="ghost"
                    size="md"
                    icon={<TacticsBoardIcon className="h-3.5 w-3.5" />}
                    onClick={() => onNavigate('tactics')}
                    className="[@media(orientation:landscape)_and_(max-height:540px)]:min-h-[34px] [@media(orientation:landscape)_and_(max-height:540px)]:py-1"
                  >
                    Tática
                  </StateButton>

                  {!matchToday && onAdvanceToNextEvent && (
                    <button
                      type="button"
                      onClick={onAdvanceToNextEvent}
                      className="focus-ring rounded-md px-2 py-1 text-[11px] font-semibold text-[#A8B0AA] transition-colors hover:bg-white/[0.06] hover:text-white [@media(orientation:landscape)_and_(max-height:540px)]:hidden"
                    >
                      Próx. evento
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="my-auto space-y-2">
                <p className="text-xs font-semibold text-white">
                  {sanitizeDisplayText(narrative.nextMatch.headline)}
                </p>
                <p className="text-xs leading-relaxed text-[#9EA6A0]">
                  {sanitizeDisplayText(narrative.nextMatch.opponentSummary)}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <StateButton
                    variant="action"
                    size="sm"
                    onClick={onAdvanceDay}
                    rightIcon={<ChevronRightIcon className="h-3.5 w-3.5" />}
                  >
                    Avançar calendário
                  </StateButton>
                  <StateButton
                    variant="ghost"
                    size="sm"
                    icon={<TacticsBoardIcon className="h-3.5 w-3.5" />}
                    onClick={() => onNavigate('tactics')}
                  >
                    Tática
                  </StateButton>
                </div>
              </div>
            )}
          </div>

          {/* Mini-faixa inferior: Momento (5 jogos) + A seguir (3 escudos) + Calendário */}
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-black/20 px-4 py-2 [@media(orientation:landscape)_and_(max-height:540px)]:px-3 [@media(orientation:landscape)_and_(max-height:540px)]:py-1.5">
            <div
              data-testid="recent-matches-strip"
              aria-label="Últimos cinco jogos"
              className="flex min-w-0 items-center gap-1.5"
            >
              <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.11em] text-[#8E9791]">
                Momento
              </span>
              <ol className="flex items-center gap-1">
                {recentUserMatches.map((item) => {
                  const style = FORM_STYLE[item.result];
                  return (
                    <li
                      key={item.fixtureId}
                      title={`${style.label} ${item.scoreLabel} contra ${sanitizeDisplayText(item.opponentName)} (${item.venue === 'casa' ? 'Casa' : 'Fora'})`}
                      className="flex min-w-[34px] flex-col items-center rounded border border-white/[0.08] bg-[#141715] px-1 py-0.5 text-center"
                      style={{ borderBottom: `2px solid ${style.bar}` }}
                    >
                      <span className="max-w-[32px] truncate text-[8px] font-semibold uppercase text-[#9EA6A0]">
                        {item.opponentShortName}
                      </span>
                      <span className="font-display text-[11px] font-bold leading-none tabular-nums text-white">
                        {item.userGoals}–{item.opponentGoals}
                      </span>
                    </li>
                  );
                })}
                {Array.from({ length: emptyRecentSlots }, (_, idx) => (
                  <li
                    key={`empty-form-${idx}`}
                    aria-hidden="true"
                    className="flex min-w-[26px] flex-col items-center justify-center rounded border border-white/[0.05] bg-[#141715]/60 px-1 py-0.5 text-center"
                  >
                    <span className="text-[8px] font-semibold text-[#66706A]">
                      J{recentUserMatches.length + idx + 1}
                    </span>
                    <span className="font-display text-[11px] font-bold leading-none text-[#4C544F]">
                      —
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex items-center gap-1.5">
              {upcomingUserFixtures.length > 0 && (
                <div className="flex items-center gap-1">
                  <span className="hidden text-[9px] font-bold uppercase tracking-[0.1em] text-[#8E9791] xl:inline">
                    A seguir
                  </span>
                  {upcomingUserFixtures.map((fix) => {
                    const isHome = fix.homeClubId === userClub.id;
                    const rival = clubMap.get(isHome ? fix.awayClubId : fix.homeClubId);
                    if (!rival) return null;
                    return (
                      <span
                        key={fix.id}
                        title={`${sanitizeDisplayText(rival.name)} (${isHome ? 'Casa' : 'Fora'}) · ${formatCareerDate(fix.day, state.seasonYear)}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-1 py-0.5"
                      >
                        <ClubCrest
                          shortName={rival.shortName}
                          colors={rival.colors}
                          pattern={rival.badgePattern}
                          shape={rival.badgeShape}
                          size="xs"
                        />
                      </span>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => openDeepAnalysis('calendar')}
                className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-semibold leading-none text-[#CBD5E1] transition-colors hover:bg-white/[0.07] hover:text-white"
              >
                <span>Calendário</span>
                <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </footer>
        </article>
      </section>

      {/* ======================================================================
          2. MODO GABINETE DE CRISE CONTEXTUAL (Condicional)
          ====================================================================== */}
      {isCrisisMode && (
        <section
          aria-label="Gabinete de crise da diretoria"
          className="p-crisis-surface flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4 [@media(orientation:landscape)_and_(max-height:540px)]:flex-row [@media(orientation:landscape)_and_(max-height:540px)]:p-2.5"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-stamp bg-[#B91C1C] text-white">
                <AlertTriangleIcon className="h-3 w-3" />
                <span>ESTADO DE ALERTA</span>
              </span>
              {typeof state.ultimatumRemaining === 'number' && !state.sackedAlert && (
                <span className="text-[11px] font-bold tabular-nums text-[#FCA5A5]">
                  Ultimato ativo · {state.ultimatumRemaining}{' '}
                  {state.ultimatumRemaining === 1 ? 'jogo restante' : 'jogos restantes'}
                </span>
              )}
              <span className="text-[11px] tabular-nums text-[#D8B4B4]">
                Diretoria {state.boardConfidence}% · Torcida {state.supporterConfidence}% ·
                Vestiário {avgMorale}%
              </span>
            </div>

            <p className="text-xs font-semibold leading-snug text-[#F4EFE6] sm:text-sm">
              {state.sackedAlert
                ? `Diretoria encerrou o vínculo em ${sanitizeDisplayText(state.sackedAlert.clubName)}: ${sanitizeDisplayText(state.sackedAlert.reason)}`
                : typeof state.ultimatumRemaining === 'number'
                  ? `A diretoria impôs prazo curto para reação imediata em campo. Cada ponto nas próximas rodadas decide sua permanência no cargo.`
                  : `Confiança da diretoria caiu para ${state.boardConfidence}%. Reúna o vestiário e ajuste a rota antes de receber um ultimato.`}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {state.sackedAlert ? (
              <StateButton
                variant="danger"
                size="sm"
                icon={<AlertTriangleIcon className="h-3.5 w-3.5" />}
                onClick={() => onNavigate('club_ops', { clubOpsTab: 'board_press' })}
              >
                Abrir Mercado de Técnicos
              </StateButton>
            ) : (
              <>
                <StateButton
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    onNavigate('club', { clubTab: 'overview', clubOpsTab: 'board_press' })
                  }
                >
                  Abrir Diretoria e Carreira
                </StateButton>
                <StateButton
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate('squad', { squadTab: 'conversas' })}
                >
                  Reunir Elenco
                </StateButton>
              </>
            )}
          </div>
        </section>
      )}

      {/* ======================================================================
          3. CORPO PRINCIPAL DA MESA DE COMANDO (Prancheta de Papel | Jornal + Bilhete + Arquibancada)
          ====================================================================== */}
      <section
        aria-label="Prancheta de decisões e bastidores do dia"
        className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-12 [@media(orientation:landscape)_and_(max-height:540px)]:gap-2.5"
      >
        {/* ESQUERDA (7/12) — A PRANCHETA DE DECISÕES DO DIA */}
        <div className="min-w-0 pt-2 lg:col-span-7 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-7 [@media(orientation:landscape)_and_(max-height:540px)]:pt-1.5">
          <article className="p-clipboard">
            <div className="p-clipboard-clip" aria-hidden="true" />

            <div className="p-paper p-4 sm:p-5 [@media(orientation:landscape)_and_(max-height:540px)]:p-3">
              {/* Cabeçalho editorial da folha */}
              <header className="flex flex-wrap items-end justify-between gap-2 border-b border-[#1C1E1C]/15 pb-3 [@media(orientation:landscape)_and_(max-height:540px)]:pb-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#585D59]">
                    ORDEM DO DIA · CENTRO DE TREINAMENTO
                  </div>
                  <h2 className="mt-0.5 font-display text-2xl font-bold leading-none tracking-wide text-[#1C1E1C] sm:text-[28px] [@media(orientation:landscape)_and_(max-height:540px)]:text-xl">
                    Prancheta de Decisões
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="p-stamp border tabular-nums"
                    style={{
                      backgroundColor: 'rgba(43, 76, 126, 0.1)',
                      borderColor: 'rgba(43, 76, 126, 0.35)',
                      color: '#2B4C7E',
                    }}
                  >
                    {totalClipboardPoints}{' '}
                    {totalClipboardPoints === 1 ? 'ponto' : 'pontos'}
                  </span>
                </div>
              </header>

              {/* Itens da Prancheta */}
              <div className="mt-3.5 space-y-3 [@media(orientation:landscape)_and_(max-height:540px)]:mt-2.5 [@media(orientation:landscape)_and_(max-height:540px)]:space-y-2">
                {/* ITEM 1 EM DESTAQUE — Cena Pendente (se houver) */}
                {pendingScene && (
                  <div className="p-paper-card border-l-[3px] border-l-[#2B4C7E] p-3.5 [@media(orientation:landscape)_and_(max-height:540px)]:p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="p-stamp border"
                        style={{
                          backgroundColor: PAPER_STAMP_STYLES.blue.bg,
                          borderColor: PAPER_STAMP_STYLES.blue.border,
                          color: PAPER_STAMP_STYLES.blue.text,
                        }}
                      >
                        1. DESPACHO IMEDIATO · SALA DO TÉCNICO
                      </span>

                      {onSkipScene && (
                        <button
                          type="button"
                          onClick={onSkipScene}
                          className="focus-ring rounded px-1.5 py-0.5 text-[11px] font-semibold text-[#585D59] transition-colors hover:bg-black/5 hover:text-[#1C1E1C]"
                        >
                          Adiar
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-start gap-3">
                      <PortraitAvatar
                        seed={pendingScene.portraitSeed}
                        name={pendingScene.speakerName}
                        accentColor={userClub.colors.primary}
                        size={42}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#585D59]">
                          {sanitizeDisplayText(pendingScene.speakerName)} ·{' '}
                          {sanitizeDisplayText(pendingScene.speakerRole)}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold leading-snug text-[#1C1E1C]">
                          {sanitizeDisplayText(pendingScene.title)}
                        </h3>
                        <p className="mt-1 text-xs italic leading-relaxed text-[#363A37]">
                          &ldquo;{sanitizeDisplayText(pendingScene.dialogue)}&rdquo;
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {onOpenImmersiveScene && (
                        <button
                          type="button"
                          onClick={onOpenImmersiveScene}
                          className="p-paper-option focus-ring flex items-center justify-between gap-2 px-3 py-2 text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#2B4C7E]">
                              Abrir cena completa
                            </div>
                            <div className="truncate text-[10px] text-[#585D59]">
                              Atendimento presencial no CT
                            </div>
                          </div>
                          <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-[#2B4C7E]" />
                        </button>
                      )}
                      {pendingScene.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          title={sanitizeDisplayText(ch.effectHint)}
                          onClick={() => onResolveScene?.(ch.id)}
                          className="p-paper-option focus-ring flex items-center justify-between gap-2 px-3 py-2 text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#1C1E1C]">
                              {sanitizeDisplayText(ch.label)}
                            </div>
                            {ch.effectHint && (
                              <div className="truncate text-[10px] text-[#585D59]">
                                {sanitizeDisplayText(ch.effectHint)}
                              </div>
                            )}
                          </div>
                          <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-[#2B4C7E]" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3 DECISÕES REAIS E ACIONÁVEIS */}
                {actionCards.map((card, idx) => {
                  const numberIndex = pendingScene ? idx + 2 : idx + 1;
                  const stamp = PAPER_STAMP_STYLES[card.tone];
                  return (
                    <div
                      key={card.id}
                      className="p-paper-card p-3.5 [@media(orientation:landscape)_and_(max-height:540px)]:p-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="p-stamp border"
                          style={{
                            backgroundColor: stamp.bg,
                            borderColor: stamp.border,
                            color: stamp.text,
                          }}
                        >
                          {numberIndex}. {card.stampLabel}
                        </span>
                      </div>

                      <h3 className="mt-2 text-sm font-bold leading-snug text-[#1C1E1C] [@media(orientation:landscape)_and_(max-height:540px)]:mt-1.5 [@media(orientation:landscape)_and_(max-height:540px)]:text-xs">
                        {card.title}
                      </h3>

                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#585D59] [@media(orientation:landscape)_and_(max-height:540px)]:text-[11px]">
                        {card.detail}
                      </p>

                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 [@media(orientation:landscape)_and_(max-height:540px)]:mt-2 [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-2">
                        {card.options.map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={opt.onClick}
                            className="p-paper-option focus-ring group flex min-h-[38px] items-center justify-between gap-2 px-3 py-1.5 text-left [@media(orientation:landscape)_and_(max-height:540px)]:min-h-[32px] [@media(orientation:landscape)_and_(max-height:540px)]:px-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-[#1C1E1C] group-hover:text-[#2B4C7E] [@media(orientation:landscape)_and_(max-height:540px)]:text-[11px]">
                                {opt.label}
                              </div>
                              {opt.hint && (
                                <div className="truncate text-[10px] text-[#585D59] [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
                                  {opt.hint}
                                </div>
                              )}
                            </div>
                            <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-[#585D59] transition-colors duration-150 group-hover:text-[#2B4C7E]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Rodapé fino na folha: Caixa + Mercado + atalho para Central de Decisões */}
              <footer className="mt-3.5 border-t border-[#1C1E1C]/15 pt-3 [@media(orientation:landscape)_and_(max-height:540px)]:mt-2.5 [@media(orientation:landscape)_and_(max-height:540px)]:pt-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 [@media(orientation:landscape)_and_(max-height:540px)]:grid-cols-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('club', { clubTab: 'finance', clubOpsTab: 'finance' })
                    }
                    className="p-paper-option focus-ring flex items-center justify-between gap-2 px-3 py-2 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FinanceVaultIcon className="h-4 w-4 shrink-0 text-[#2B4C7E]" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#585D59]">
                          Caixa
                        </div>
                        <div className="flex flex-wrap items-baseline gap-x-1.5">
                          <span
                            className="font-display text-base font-bold leading-none tabular-nums"
                            style={{
                              color: userClub.budget < 0 ? '#991B1B' : '#1C1E1C',
                            }}
                          >
                            {formatCurrencyShortBRL(userClub.budget)}
                          </span>
                          <span className="truncate text-[10px] font-semibold text-[#585D59]">
                            · {sanitizeDisplayText(narrative.finance.badge)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-[#2B4C7E]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('club_ops', { clubOpsTab: 'transfers' })}
                    className="p-paper-option focus-ring flex items-center justify-between gap-2 px-3 py-2 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <TransferArrowsIcon className="h-4 w-4 shrink-0 text-[#2B4C7E]" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#585D59]">
                          Mercado
                        </div>
                        <div className="flex flex-wrap items-baseline gap-x-1.5">
                          <span className="truncate text-xs font-bold text-[#1C1E1C]">
                            {sanitizeDisplayText(narrative.market.windowBadge)}
                          </span>
                          <span
                            className="text-[10px] font-bold uppercase"
                            style={{
                              color: narrative.market.isOpen ? '#1F5C32' : '#585D59',
                            }}
                          >
                            · {narrative.market.isOpen ? 'Aberta' : 'Fechada'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-[#2B4C7E]" />
                  </button>
                </div>

                {decisionTableRows.length > 0 && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#585D59]">
                    <span className="tabular-nums">
                      {decisionTableRows.length}{' '}
                      {decisionTableRows.length === 1
                        ? 'pendência registrada na central'
                        : 'pendências registradas na central'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openDeepAnalysis('decisions')}
                      className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-bold leading-none text-[#2B4C7E] transition-colors hover:bg-[#2B4C7E]/10"
                    >
                      <span>Ver Central</span>
                      <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  </div>
                )}
              </footer>
            </div>
          </article>
        </div>

        {/* DIREITA (5/12) — Diário da Bola + Bilhete do Auxiliar Técnico + Voz da Arquibancada */}
        <aside className="min-w-0 space-y-3.5 lg:col-span-5 [@media(orientation:landscape)_and_(max-height:540px)]:col-span-5 [@media(orientation:landscape)_and_(max-height:540px)]:space-y-2.5">
          {/* 1. Recorte de Jornal DIÁRIO DA BOLA */}
          <article
            aria-label="Recorte de jornal Diário da Bola"
            className="p-paper-aged p-4 [@media(orientation:landscape)_and_(max-height:540px)]:p-3"
          >
            <header className="flex items-baseline justify-between gap-2 border-b-2 border-[#1C1E1C]/80 pb-1.5">
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-lg font-bold tracking-[0.08em] text-[#1C1E1C]">
                  DIÁRIO DA BOLA
                </h2>
                {unreadCount > 0 && (
                  <span
                    className="h-2 w-2 rounded-full bg-[#B91C1C]"
                    title={`${unreadCount} não lida(s)`}
                    aria-label={`${unreadCount} notícias não lidas`}
                  />
                )}
              </div>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.08em] tabular-nums text-[#585D59]">
                EDIÇÃO DE{' '}
                {formatCareerDate(
                  selectedNewsItem?.day ?? state.currentDay,
                  state.seasonYear
                ).toUpperCase()}
              </span>
            </header>

            <div className="flex items-center justify-between gap-2 border-b border-[#1C1E1C]/20 py-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#585D59]">
              <span className="truncate">
                Caderno de Esportes · {sanitizeDisplayText(userClub.shortName)}
              </span>
              {selectedNewsItem && (
                <span className="shrink-0 text-[#2B4C7E]">
                  {sanitizeDisplayText(
                    (
                      {
                        clube: 'Clube',
                        transferencias: 'Mercado',
                        competicoes: 'Competições',
                        selecao: 'Seleção',
                        imprensa: 'Imprensa',
                        diretoria: 'Diretoria',
                        lesoes: 'Lesões',
                        torcida: 'Torcida',
                      } as Record<string, string>
                    )[selectedNewsItem.category] ?? selectedNewsItem.category
                  )}
                </span>
              )}
            </div>

            {journalItems.length === 0 ? (
              <p className="py-5 text-center text-xs text-[#585D59]">
                Edição em fechamento. Avance o calendário para acompanhar as manchetes do clube.
              </p>
            ) : (
              <>
                {selectedNewsItem && (
                  <div className="mt-2.5">
                    <h3 className="font-display text-xl font-bold leading-[1.12] tracking-tight text-[#1C1E1C] sm:text-2xl [@media(orientation:landscape)_and_(max-height:540px)]:text-lg">
                      {sanitizeDisplayText(selectedNewsItem.title)}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#363A37]">
                      {sanitizeDisplayText(selectedNewsItem.body)}
                    </p>
                  </div>
                )}

                {/* Seletor discreto das 3 notícias recentes */}
                {journalItems.length > 1 && (
                  <div
                    role="tablist"
                    aria-label="Edições recentes do Diário da Bola"
                    className="mt-3 space-y-1 border-t border-[#1C1E1C]/15 pt-2"
                  >
                    {journalItems.map((item, idx) => {
                      const active = selectedNewsItem?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedNewsId(item.id)}
                          className={`focus-ring flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1 text-left text-[11px] transition-colors ${
                            active
                              ? 'border-l-2 border-l-[#2B4C7E] bg-[#1C1E1C]/[0.07] font-bold text-[#1C1E1C]'
                              : 'border-l-2 border-l-transparent font-medium text-[#585D59] hover:bg-[#1C1E1C]/[0.04] hover:text-[#1C1E1C]'
                          }`}
                        >
                          <span className="truncate">
                            {idx + 1}. {sanitizeDisplayText(item.title)}
                          </span>
                          <span className="shrink-0 text-[10px] tabular-nums text-[#585D59]">
                            {formatCareerDate(item.day, state.seasonYear)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#1C1E1C]/15 pt-2.5">
                  {selectedNewsItem ? (
                    <button
                      type="button"
                      onClick={() => setExpandedNewsItem(selectedNewsItem)}
                      className="focus-ring inline-flex items-center gap-1 rounded border border-[#2B4C7E]/30 bg-[#2B4C7E]/[0.08] px-2.5 py-1 text-[11px] font-bold text-[#2B4C7E] transition-colors hover:bg-[#2B4C7E]/15"
                    >
                      <ExpandViewIcon className="h-3 w-3" aria-hidden />
                      <span>Expandir</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={() => onNavigate('press', { pressTab: 'news', clubOpsTab: 'news' })}
                    className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-bold leading-none text-[#2B4C7E] transition-colors hover:bg-[#2B4C7E]/10"
                  >
                    <span>Abrir Imprensa</span>
                    <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </>
            )}
          </article>

          {/* 2. BILHETE DO AUXILIAR TÉCNICO */}
          <article aria-label="Bilhete do auxiliar técnico" className="p-note-card p-3.5">
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#EEC14B]">
                <EditPencilIcon className="h-3.5 w-3.5 shrink-0" />
                <span>BILHETE DO AUXILIAR TÉCNICO</span>
              </div>
              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider tabular-nums text-[#B8AE93]">
                {oppClub
                  ? `vs ${oppClub.shortName}`
                  : formatCareerDate(state.currentDay, state.seasonYear)}
              </span>
            </header>

            <p className="mt-2 text-xs italic leading-relaxed text-[#F1EEE5]">
              &ldquo;{assistantCoachNote}&rdquo;
            </p>

            {oppScoutReport?.weaknesses[0] && (
              <p className="mt-1.5 text-[11px] leading-snug text-[#D6C9A5]">
                Brecha observada: {sanitizeDisplayText(oppScoutReport.weaknesses[0])}
              </p>
            )}

            <footer className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#D97706]/25 pt-2">
              <span className="min-w-0 truncate text-[10px] font-medium text-[#B8AE93]">
                {oppScoutReport
                  ? `Rival: ${oppScoutReport.opponentFormation} · OVR ${oppScoutReport.avgOverall}`
                  : `Esquema atual: ${userClub.formation}`}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('tactics')}
                className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-bold leading-none text-[#EEC14B] transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <TacticsBoardIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Abrir Prancheta Tática</span>
                <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
              </button>
            </footer>
          </article>

          {/* 3. Card Compacto Voz da Arquibancada */}
          <article aria-label="Voz da arquibancada" className="p-surface p-3.5">
            <header className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <PortraitAvatar
                  seed={state.coach.avatarSeed ?? state.coach.name}
                  name={state.coach.name}
                  accentColor={userClub.colors.primary}
                  appearance={state.coach.appearance}
                  size={34}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-[15px] font-extrabold leading-tight tracking-[-0.01em] text-white">
                      Voz da Arquibancada
                    </h2>
                    <span
                      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-[2px] border border-white/[0.08] border-l-[3px] px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] ${
                        narrative.boardAndFans.tone === 'positive'
                          ? 'border-l-[#2EA043] bg-[#2EA043]/15 text-[#4ADE80]'
                          : narrative.boardAndFans.tone === 'warning'
                            ? 'border-l-[#D4A359] bg-[#D4A359]/15 text-[#E5B869]'
                            : narrative.boardAndFans.tone === 'danger'
                              ? 'border-l-[#C95A5A] bg-[#C95A5A]/15 text-[#FCA5A5]'
                              : 'border-l-[#5B9BD5] bg-[#5B9BD5]/15 text-[#7DD3FC]'
                      }`}
                    >
                      {sanitizeDisplayText(narrative.boardAndFans.fanMoodLabel)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs">
                    <span className="truncate font-medium text-[#2EA043]">{coachHandle}</span>
                    <svg
                      aria-label="Perfil oficial do técnico"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-3.5 w-3.5 shrink-0 text-[#2EA043]"
                    >
                      <path
                        fillRule="evenodd"
                        clipRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openDeepAnalysis('social')}
                className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-xs font-medium leading-none tabular-nums text-[#9EA6A0] transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <span>Ver tudo ({socialFeed.length})</span>
                <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 translate-y-[0.5px]" />
              </button>
            </header>

            <div className="mt-2.5">
              {!featuredSocialPost ? (
                <p className="py-3 text-center text-xs text-[#9EA6A0]">
                  Ainda não há repercussão da arquibancada. Entre em campo ou movimente o mercado
                  para agitar a torcida.
                </p>
              ) : (
                renderSocialPostCard(featuredSocialPost, true)
              )}
            </div>
          </article>
        </aside>
      </section>

      {/* ======================================================================
          4. CAMADA 3 — ANÁLISE DETALHADA EM 1 CLIQUE (100% preservada)
          ====================================================================== */}
      <div ref={deepSectionRef}>
        <DeepAnalysisSection
          title="Análise Detalhada do Clube e Operações"
          summary={`Decisões (${decisionTableRows.length}) · Calendário · Rede Social (${socialFeed.length}) · Estrutura`}
          badge={
            decisionTableRows.length > 0 ? (
              <StatusPill tone="warning" size="xs">
                {decisionTableRows.length}{' '}
                {decisionTableRows.length === 1 ? 'pendência' : 'pendências'}
              </StatusPill>
            ) : showOnboardingInDeep ? (
              <StatusPill tone="info" size="xs">
                Primeiros Passos {onboardingChecklist.completedCount}/
                {onboardingChecklist.totalCount}
              </StatusPill>
            ) : undefined
          }
          defaultOpen={false}
          open={deepOpen}
          onOpenChange={setDeepOpen}
        >
          <SubTabStrip<DeepAnalysisTabId>
            ariaLabel="Seções da Análise Detalhada"
            activeId={deepTab}
            onChange={setDeepTab}
            items={[
              {
                id: 'decisions',
                label: 'Central de Decisões',
                count: decisionTableRows.length,
                icon: <AlertTriangleIcon className="h-3.5 w-3.5" />,
              },
              {
                id: 'calendar',
                label: 'Calendário e Janelas',
                icon: <CalendarMatchIcon className="h-3.5 w-3.5" />,
              },
              {
                id: 'social',
                label: 'Rede Social Completa',
                count: socialFeed.length,
                icon: <SocialFeedIcon className="h-3.5 w-3.5" />,
              },
              {
                id: 'club_details',
                label: 'Estrutura, Comissão e Rodada',
                icon: <ClubOfficeIcon className="h-3.5 w-3.5" />,
              },
            ]}
          />

          <div className="mt-3.5">
            {/* ABA 1: CENTRAL DE DECISÕES + PRIMEIROS PASSOS */}
            {deepTab === 'decisions' && (
              <div className="space-y-4">
                {showOnboardingInDeep && (
                  <section
                    aria-label="Primeiros Passos da Carreira"
                    className="stadium-subcard p-3 sm:p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <h3 className="font-sans font-bold text-white">
                            Primeiros Passos da Carreira
                          </h3>
                          <span className="text-[#9EA6A0]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold tabular-nums text-[#4ADE80]">
                            {onboardingChecklist.completedCount}/{onboardingChecklist.totalCount}{' '}
                            concluídos
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#AEB6B0]">
                          Siga os passos da primeira semana e da primeira janela. O guia fecha ao
                          concluir tudo.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div
                          role="tablist"
                          aria-label="Fases dos Primeiros Passos"
                          className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/25 p-0.5"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={onboardingTab === 'week_1'}
                            onClick={() => setOnboardingTab('week_1')}
                            className={`focus-ring min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-0 ${
                              onboardingTab === 'week_1'
                                ? 'bg-[#2B4C7E] text-white'
                                : 'text-[#AEB6B0] hover:text-white'
                            }`}
                          >
                            1ª Semana ({onboardingChecklist.week1Completed}/
                            {onboardingChecklist.week1Total})
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={onboardingTab === 'transfer_window'}
                            onClick={() => setOnboardingTab('transfer_window')}
                            className={`focus-ring min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors sm:min-h-0 ${
                              onboardingTab === 'transfer_window'
                                ? 'bg-[#2B4C7E] text-white'
                                : 'text-[#AEB6B0] hover:text-white'
                            }`}
                          >
                            1ª Janela ({onboardingChecklist.windowCompleted}/
                            {onboardingChecklist.windowTotal})
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOnboardingDismissed(true);
                            onDismissOnboarding?.();
                          }}
                          aria-label="Ocultar guia inicial"
                          className="focus-ring inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#9EA6A0] transition-colors hover:bg-white/[0.1] hover:text-white"
                        >
                          <CloseCrossIcon className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {onboardingChecklist.steps
                        .filter((step) => step.phase === onboardingTab)
                        .map((step) => (
                          <button
                            key={step.id}
                            type="button"
                            title={sanitizeDisplayText(step.hint)}
                            onClick={() => onNavigate(step.targetScreen, step.navigationIntent)}
                            className="focus-ring flex min-h-[42px] items-center justify-between gap-2.5 rounded-[8px] border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-left transition-colors hover:border-white/20 hover:bg-white/[0.05] sm:min-h-0"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {step.done ? (
                                <CheckCircleIcon
                                  className="h-4 w-4 shrink-0 text-[#4ADE80]"
                                  aria-hidden
                                />
                              ) : (
                                <StepCircleIcon
                                  className="h-4 w-4 shrink-0 text-[#8E9791]"
                                  aria-hidden
                                />
                              )}
                              <div className="min-w-0">
                                <div
                                  className={`truncate text-xs font-semibold ${
                                    step.done ? 'text-[#8E9791] line-through' : 'text-white'
                                  }`}
                                >
                                  {sanitizeDisplayText(step.label)}
                                </div>
                                <div className="truncate text-[10px] text-[#8E9791]">
                                  {step.done ? 'Concluído' : sanitizeDisplayText(step.ctaLabel)}
                                </div>
                              </div>
                            </div>
                          </button>
                        ))}
                    </div>
                  </section>
                )}

                {decisionTableRows.length === 0 ? (
                  <div className="py-5 text-center text-xs text-[#9EA6A0]">
                    Nenhuma pendência aberta na Central de Decisões. Tudo pronto para seguir a
                    temporada.
                  </div>
                ) : (
                  <>
                    <ul className="space-y-2 md:hidden" aria-label="Decisões pendentes do clube">
                      {decisionTableRows.map((r) => (
                        <li
                          key={r.id}
                          className="rounded-lg border border-white/10 bg-[#151816] p-3 text-xs [&>button]:mt-2.5 [&>button]:w-full"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className={`font-bold ${decisionPriorityColor(r.priority)}`}>
                              {r.priority}
                            </span>
                            <span className="tabular-nums text-[#FBBF24]">
                              {sanitizeDisplayText(r.deadline)}
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-semibold text-white">
                            {sanitizeDisplayText(r.pendency)}
                          </div>
                          <div className="mt-0.5 text-[#AEB6B0]">
                            {sanitizeDisplayText(r.detail)}
                          </div>
                          <div className="mt-1 text-[#D2D8D4]">
                            Impacto: {sanitizeDisplayText(r.impact)}
                          </div>
                          {renderDecisionAction(r)}
                        </li>
                      ))}
                    </ul>

                    <div className="hidden md:block">
                      <DataTable<DecisionCenterRow>
                        ariaLabel="Tabela de decisões pendentes do clube"
                        rows={decisionTableRows}
                        getRowId={(r) => r.id}
                        compact
                        maxHeightClass="max-h-[300px]"
                        columns={
                          [
                            {
                              id: 'priority',
                              label: 'Prioridade',
                              sticky: true,
                              essential: true,
                              sortable: false,
                              render: (r) => (
                                <span
                                  className={`font-bold ${decisionPriorityColor(r.priority)}`}
                                >
                                  {r.priority}
                                </span>
                              ),
                            },
                            {
                              id: 'pendency',
                              label: 'Pendência',
                              essential: true,
                              sortable: false,
                              render: (r) => (
                                <div className="min-w-[180px] max-w-md whitespace-normal">
                                  <div className="font-semibold text-white">
                                    {sanitizeDisplayText(r.pendency)}
                                  </div>
                                  <div className="text-[11px] text-[#AEB6B0]">
                                    {sanitizeDisplayText(r.detail)}
                                  </div>
                                </div>
                              ),
                            },
                            {
                              id: 'impact',
                              label: 'Impacto',
                              essential: false,
                              sortable: false,
                              render: (r) => (
                                <span className="text-[#D2D8D4]">
                                  {sanitizeDisplayText(r.impact)}
                                </span>
                              ),
                            },
                            {
                              id: 'deadline',
                              label: 'Prazo',
                              essential: true,
                              sortable: false,
                              render: (r) => (
                                <span className="font-semibold tabular-nums text-[#FBBF24]">
                                  {sanitizeDisplayText(r.deadline)}
                                </span>
                              ),
                            },
                            {
                              id: 'action',
                              label: 'Ação',
                              essential: true,
                              sortable: false,
                              align: 'right',
                              render: renderDecisionAction,
                            },
                          ] satisfies DataTableColumn<DecisionCenterRow>[]
                        }
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ABA 2: CALENDÁRIO E JANELAS */}
            {deepTab === 'calendar' && (
              <SeasonCalendarPanel state={state} onNavigate={onNavigate} />
            )}

            {/* ABA 3: REDE SOCIAL COMPLETA */}
            {deepTab === 'social' && (
              <div className="space-y-3">
                <div className="stadium-subcard flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PortraitAvatar
                      seed={state.coach.avatarSeed ?? state.coach.name}
                      name={state.coach.name}
                      accentColor={userClub.colors.primary}
                      appearance={state.coach.appearance}
                      size={36}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-white">
                          {sanitizeDisplayText(state.coach.name)}
                        </span>
                        <VerifiedCrestIcon
                          className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]"
                          aria-label="Perfil oficial do técnico"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#9EA6A0]">
                        <span className="font-semibold text-[#4ADE80]">{coachHandle}</span>
                        <span>·</span>
                        <span className="truncate">Técnico · {userClub.shortName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums text-[#9EA6A0]">
                    <span>
                      <strong className="text-white">
                        {socialFeed.filter((p) => p.likedByUser).length}
                      </strong>{' '}
                      curtidos
                    </span>
                    <span>
                      <strong className="text-white">
                        {socialFeed.filter((p) => p.savedByUser).length}
                      </strong>{' '}
                      salvos
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['todos', 'Tudo'],
                        ['criticos', 'Cobranças'],
                        ['salvos', 'Salvos'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSocialFilter(id)}
                        className={`focus-ring min-h-[34px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          socialFilter === id
                            ? 'border-white/20 bg-white/[0.08] text-white'
                            : 'border-white/10 text-[#9EA6A0] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#9EA6A0]">
                    Curtir atletas anima o vestiário; responder à torcida mexe na confiança.
                  </p>
                </div>

                {visibleSocialPosts.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#9EA6A0]">
                    {socialFeed.length === 0
                      ? 'Ainda não há repercussão da torcida. Avance o calendário ou entre em campo.'
                      : socialFilter === 'salvos'
                        ? 'Nenhuma publicação salva. Salve uma cobrança para acompanhar depois.'
                        : 'Nenhuma cobrança no momento. A torcida está acompanhando o trabalho.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {visibleSocialPosts.slice(0, 16).map((post) => renderSocialPostCard(post, false))}
                  </div>
                )}
              </div>
            )}

            {/* ABA 4: ESTRUTURA, COMISSÃO E RODADA */}
            {deepTab === 'club_details' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                  {/* Estrutura (Estádio, CT, Médico, Base) */}
                  <div className="stadium-subcard p-3.5 lg:col-span-7">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 font-sans text-xs font-bold uppercase tracking-[0.1em] text-[#D8DDD9]">
                        <ClubOfficeIcon className="h-3.5 w-3.5 text-[#9EA6A0]" />
                        <span>Infraestrutura do Clube</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('club', { clubTab: 'infrastructure', clubOpsTab: 'finance' })
                        }
                        className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-semibold leading-none text-[#CBD5E1] transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span>Expandir obras</span>
                        <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {(
                        [
                          { label: 'Estádio', lvl: facilities.stadiumLevel },
                          { label: 'CT', lvl: facilities.ctLevel },
                          { label: 'Médico', lvl: facilities.medicalLevel },
                          { label: 'Base', lvl: facilities.youthLevel },
                        ] as const
                      ).map((fac) => (
                        <div
                          key={fac.label}
                          className="rounded-[8px] border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px]">
                            <span className="font-medium text-[#9EA6A0]">{fac.label}</span>
                            <span className="font-display text-base font-bold leading-none tabular-nums text-white">
                              {fac.lvl}
                              <span className="text-[#78827B]">/5</span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${(fac.lvl / 5) * 100}%`,
                                backgroundColor: 'var(--club-primary, #2E6F40)',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Comissão Técnica e Resumo da Campanha */}
                  <div className="stadium-subcard flex flex-col justify-between gap-3 p-3.5 lg:col-span-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 font-sans text-xs font-bold uppercase tracking-[0.1em] text-[#D8DDD9]">
                          <StandingsTableIcon className="h-3.5 w-3.5 text-[#9EA6A0]" />
                          <span>Campanha e Comissão</span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => onNavigate('club_ops', { clubOpsTab: 'staff' })}
                          className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-semibold leading-none text-[#CBD5E1] transition-colors hover:bg-white/[0.06] hover:text-white"
                        >
                          <span>Comissão</span>
                          <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9EA6A0]">
                            Comissão Técnica
                          </div>
                          <div className="mt-0.5 font-semibold tabular-nums text-white">
                            {staffCount > 0 ? `${staffCount} profissionais` : 'Padrão do clube'}
                          </div>
                        </div>
                        <div className="rounded-[8px] border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9EA6A0]">
                            Aprov. · SG
                          </div>
                          <div className="mt-0.5 font-semibold tabular-nums text-white">
                            {winRatePct !== null ? `${winRatePct}%` : '—'}{' '}
                            <span className="text-[#9EA6A0]">·</span>{' '}
                            <span
                              style={{
                                color:
                                  goalDiff > 0
                                    ? '#4ADE80'
                                    : goalDiff < 0
                                      ? '#F87171'
                                      : '#CBD5E1',
                              }}
                            >
                              {goalDiff > 0 ? `+${goalDiff}` : goalDiff}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px] tabular-nums text-[#AEB6B0]">
                      <span>
                        {playedMatches} J · {userRow?.won ?? 0}V {userRow?.drawn ?? 0}E{' '}
                        {userRow?.lost ?? 0}D (GP {userRow?.goalsFor ?? 0} · GC{' '}
                        {userRow?.goalsAgainst ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('standings')}
                        className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-semibold leading-none text-[#CBD5E1] transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span>Tabela</span>
                        <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Partidas da Rodada */}
                {roundTickerFixtures.length > 0 && (
                  <div className="stadium-subcard px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] tabular-nums text-[#9EA6A0]">
                        <MatchWhistleIcon className="h-3.5 w-3.5" />
                        <span>Partidas da Rodada {roundTickerFixtures[0].round}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('standings')}
                        className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-[11px] font-semibold leading-none text-[#CBD5E1] transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <span>Ver classificação</span>
                        <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </div>
                    <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                      {roundTickerFixtures.map((fix) => {
                        const h = clubMap.get(fix.homeClubId);
                        const a = clubMap.get(fix.awayClubId);
                        if (!h || !a) return null;
                        return (
                          <div
                            key={fix.id}
                            className="flex items-center justify-between gap-2 rounded-[7px] border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-[11px] tabular-nums"
                          >
                            <span className="flex min-w-0 items-center gap-1.5 font-semibold text-white">
                              <ClubCrest
                                shortName={h.shortName}
                                colors={h.colors}
                                pattern={h.badgePattern}
                                shape={h.badgeShape}
                                size="xs"
                              />
                              <span className="truncate">{h.shortName}</span>
                            </span>
                            <span className="shrink-0 font-display text-sm font-bold text-[#AEB6B0]">
                              {fix.played ? `${fix.homeGoals}–${fix.awayGoals}` : 'vs'}
                            </span>
                            <span className="flex min-w-0 items-center justify-end gap-1.5 font-semibold text-white">
                              <span className="truncate">{a.shortName}</span>
                              <ClubCrest
                                shortName={a.shortName}
                                colors={a.colors}
                                pattern={a.badgePattern}
                                shape={a.badgeShape}
                                size="xs"
                              />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </DeepAnalysisSection>
      </div>

      {/* ======================================================================
          5. MODAL EDITORIAL EM PAPEL TÁTICO (#F4EFE6) PARA NOTÍCIA EXPANDIDA
          ====================================================================== */}
      {expandedNewsItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={sanitizeDisplayText(expandedNewsItem.title)}
          onClick={() => setExpandedNewsItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="p-paper flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-md border-t-[3px] border-t-[#2B4C7E] shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#1C1E1C]/80 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-bold tracking-[0.08em] text-[#1C1E1C]">
                    DIÁRIO DA BOLA
                  </span>
                  <span className="text-[#585D59]">·</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#2B4C7E]">
                    <InboxEnvelopeIcon className="h-3 w-3 shrink-0" aria-hidden />
                    <span>
                      {sanitizeDisplayText(
                        (
                          {
                            clube: 'Clube',
                            transferencias: 'Mercado',
                            competicoes: 'Competições',
                            selecao: 'Seleção',
                            imprensa: 'Imprensa',
                            diretoria: 'Diretoria',
                            lesoes: 'Lesões',
                            torcida: 'Torcida',
                          } as Record<string, string>
                        )[expandedNewsItem.category] ?? expandedNewsItem.category
                      )}
                    </span>
                  </span>
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.09em] tabular-nums text-[#585D59]">
                  EDIÇÃO DE{' '}
                  {formatCareerDate(expandedNewsItem.day, state.seasonYear).toUpperCase()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExpandedNewsItem(null)}
                aria-label="Fechar mensagem"
                className="focus-ring inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded border border-[#1C1E1C]/20 bg-[#EAE3D5] p-1 text-[#1C1E1C] transition-colors hover:border-[#2B4C7E] hover:text-[#2B4C7E]"
              >
                <CloseCrossIcon className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="game-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              <h3 className="font-display text-2xl font-bold leading-tight tracking-tight text-[#1C1E1C] sm:text-3xl">
                {sanitizeDisplayText(expandedNewsItem.title)}
              </h3>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#2C302D]">
                {sanitizeDisplayText(expandedNewsItem.body)}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#1C1E1C]/15 bg-[#EAE3D5]/75 px-4 py-2.5 sm:px-6 sm:py-3">
              <button
                type="button"
                onClick={() => {
                  setExpandedNewsItem(null);
                  onNavigate('press', { pressTab: 'news', clubOpsTab: 'news' });
                }}
                className="focus-ring inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] px-2 py-1.5 text-xs font-bold leading-none text-[#2B4C7E] transition-colors hover:bg-[#2B4C7E]/10"
              >
                <span>Abrir arquivo da Imprensa</span>
                <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setExpandedNewsItem(null)}
                className="focus-ring min-h-[36px] rounded border border-[#1C1E1C]/25 bg-[#1C1E1C] px-4 py-1.5 text-xs font-bold text-[#F4EFE6] transition-colors hover:bg-[#2B4C7E]"
              >
                Fechar recorte
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
