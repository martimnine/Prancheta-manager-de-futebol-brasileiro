import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ContextualCutsceneOverlay } from './components/game/ContextualCutsceneOverlay';
import { DiagnosticsModal } from './components/game/DiagnosticsModal';
import { EndOfSeasonModal } from './components/game/EndOfSeasonModal';
import { DataPackModal } from './components/game/DataPackModal';
import { GameShell, type AdvancingCalendarInfo } from './components/game/GameShell';
import {
  HolidayMinimizedPill,
  HolidaySimulatorModal,
} from './components/game/HolidaySimulatorModal';
import { ScreenLoadingSkeleton } from './components/ui/PranchetaUI';
import type { InteractiveSceneMode } from './components/game/InteractiveSceneStage';

const LazyClubOpsView = lazy(() =>
  import('./components/game/ClubOpsView').then((m) => ({ default: m.ClubOpsView }))
);
const LazyDashboardView = lazy(() =>
  import('./components/game/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const LazyMatchdayView = lazy(() =>
  import('./components/game/MatchdayView').then((m) => ({ default: m.MatchdayView }))
);
const LazyNewGameWizard = lazy(() =>
  import('./components/game/NewGameWizard').then((m) => ({ default: m.NewGameWizard }))
);
const LazyTacticsView = lazy(() =>
  import('./components/game/TacticsView').then((m) => ({ default: m.TacticsView }))
);

const LazyInteractiveSceneStage = lazy(() =>
  import('./components/game/InteractiveSceneStage').then((m) => ({
    default: m.InteractiveSceneStage,
  }))
);
const LazyPlayerFarewellOverlay = lazy(() =>
  import('./components/game/InteractiveSceneStage').then((m) => ({
    default: m.PlayerFarewellOverlay,
  }))
);
const LazyTransferPresentationOverlay = lazy(() =>
  import('./components/game/InteractiveSceneStage').then((m) => ({
    default: m.TransferPresentationOverlay,
  }))
);
import { PressHubView } from './components/game/PressHubView';
import { WorldHubView, type WorldTabId } from './components/game/WorldHubView';
import { DEFAULT_COACH_APPEARANCE } from './components/game/coachAppearance';
import type { WizardStepId } from './components/game/NewGameWizard';
import { SquadView } from './components/game/SquadView';
import { TitleScreen } from './components/game/TitleScreen';
import { createGameStateFromDataPack } from './data/packs/loader';
import {
  getActiveDataPack,
  getActiveDataProfile,
  isStorePublicBuild,
  loadPrivateDataPack,
  setActiveDataProfile as persistDataProfile,
} from './data/packs/storage';
import type { DataProfileId } from './data/packs/types';
import { CHALLENGE_SCENARIOS, CLUB_TEMPLATES, LEAGUE_TEMPLATES } from './data/seed/clubs';
import {
  acceptIncomingTransferOffer,
  counterIncomingTransferOffer,
  rejectIncomingTransferOffer,
} from './game/marketDealsEngine';
import {
  acceptNationalTeamInvite,
  autoPickNationalTeamSquad,
  declineNationalTeamInvite,
  FICTIONAL_NATIONAL_TEAM_SEEDS,
  setNationalTeamNaturalizationRule,
  simulateInternationalWindow,
  toggleNationalTeamCallUp,
} from './game/nationalTeamsEngine';
import { NATIONAL_TEAM_SEEDS } from './data/packs/privateRealCatalog';
import {
  acceptLoanOffer,
  acceptMidSeasonManagerJob,
  advanceDay,
  advanceToMatchdaySmart,
  advanceToNextEventSmart,
  type SmartAdvanceResult,
  answerPlayerConversation,
  answerPressConference,
  applyForManagerJob,
  applyMedicalRiskDecision,
  assignSigningShirtNumber,
  buyPlayerFromClub,
  cancelYouthScoutingMission,
  completeManagerInterview,
  createMentoringPair,
  criticizePlayerPublicly,
  dismissPendingCutscene,
  exerciseLoanBuyOption,
  getUserClub,
  hireStaffMember,
  holdTeamMeeting,
  interactSocialPost,
  isMatchDay,
  loanOutPlayer,
  markAllNewsRead,
  negotiateTransferOffer,
  praisePlayerPublicly,
  promoteYouthPlayer,
  reassignSquadShirtNumber,
  refreshMidSeasonJobMarket,
  registerPlayerPromise,
  rejectLoanOffer,
  removeMentoringPair,
  renewPlayerContractCustom,
  requestBoardFavor,
  resolveCareerScene,
  scoutNewYouthProspect,
  sellPlayerFromClub,
  setPlayerIndividualTraining,
  setPlayerPositionRetraining,
  setScoutingAssignment,
  setTrainingFocus,
  setTrainingIntensity,
  repayClubDebt,
  setUserTicketPrice,
  takeClubCredit,
  signBosmanPreContract,
  signFreeAgent,
  signLoanWithBuyOption,
  skipCareerScene,
  skipPlayerConversation,
  skipPressConference,
  startNextSeason,
  startYouthScoutingMission,
  swapClubPlayersInLineup,
  togglePlayerLoanList,
  toggleShortlistPlayer,
  updateOpponentInstruction,
  updateUserTactics,
  upgradeClubFacility,
} from './game/simulationLoop';
import {
  resolveBudgetBargain,
  signStadiumNamingRights,
} from './game/clubEconomyDepth';
import { inaugurateLegendBust } from './game/squadDepthAndLegacy';
import {
  buildPlayerFarewellEvent,
  buildTransferPresentationEvent,
  computeClubIdentificationTier,
  type MilestonePresentationPayload,
  type PlayerFarewellPayload,
  type PresentationEvent,
  type TransferPresentationPayload,
} from './game/presentationEvents';
import {
  completePresentationEvent,
  deferPresentationEvent,
  enqueuePresentationEvent,
  peekPresentationEvent,
} from './game/presentationQueue';
import {
  exportSaveJson,
  getLatestSave,
  listSaveSummaries,
  saveGameState,
  syncIndexedDbSlotsToLocal,
} from './game/storage';
import { MilestonePresentationOverlay } from './components/game/MilestonePresentationOverlay';
import { FactualPresentationOverlay } from './components/game/FactualPresentationOverlay';
import { markOnboardingProgress, type ScreenNavigationIntent } from './game/careerGuidance';
import { useCareerSession } from './hooks/useCareerSession';
import { useHolidaySimulation } from './hooks/useHolidaySimulation';
import type {
  AppPhase,
  BoardFavorKind,
  CareerMode,
  Cm16TeamInstructions,
  CoachProfile,
  CustomTacticSlot,
  DefensiveLine,
  FieldWidth,
  FormationId,
  SetPieceTactics,
  GameState,
  IndividualTrainingFocus,
  MatchTempo,
  Mentality,
  OnboardingProgressState,
  OpponentMatchInstruction,
  PlayerPosition,
  PlayerPromise,
  Pressing,
  RegionId,
  ScoutingAssignmentId,
  ScoutingRegionId,
  ScreenId,
  SlotRoleAssignment,
  TacticalStyle,
  TeamMeetingTone,
  TrainingFocus,
} from './game/types';
import { conversationSceneDay } from './game/seasonContinuity';
import { createNewGameState, formatCareerDate } from './game/worldGenerator';

function formatCompactCareerDate(day: number, seasonYear: number): string {
  return formatCareerDate(day, seasonYear).split(' ').slice(0, 2).join(' ');
}

function shouldAutostart(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [initialBoot] = useState(() => {
    if (shouldAutostart()) {
      const existing = getLatestSave();
      if (existing) {
        saveGameState(existing);
        return { phase: 'playing' as AppPhase, state: existing };
      }
      const quick = createNewGameState({
        userClubId: CLUB_TEMPLATES[0].id,
        leagueId: LEAGUE_TEMPLATES[0].id,
        coach: {
          name: 'Rafael Mendes',
          nationality: 'Brasil',
          philosophy: 'equilibrado',
          outfit: 'agasalho',
          appearance: { ...DEFAULT_COACH_APPEARANCE },
          portraitUrl: undefined,
          avatarUrl: undefined,
          assetOrigin: 'generated-fallback',
        },
      });
      saveGameState(quick);
      return { phase: 'playing' as AppPhase, state: quick };
    }
    return { phase: 'title' as AppPhase, state: null as GameState | null };
  });

  const {
    settings,
    saveSummaries,
    setSaveSummaries,
    savesHydrated,
    phase,
    setPhase,
    gameState,
    setGameState,
    latestGameStateRef,
    activeScreen,
    setActiveScreen,
    screenHistory,
    setScreenHistory,
    paused,
    setPaused,
    seasonEndModalOpen,
    setSeasonEndModalOpen,
    saveStatus,
    setSaveStatus,
    commitGameState,
    handleUpdateSettings,
    navigateScreen: sessionNavigateScreen,
    goBackScreen: sessionGoBackScreen,
  } = useCareerSession(initialBoot);

  const [careerMode, setCareerMode] = useState<CareerMode>('club');
  const [regionId, setRegionId] = useState<RegionId>('brasil');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(LEAGUE_TEMPLATES[0].id);
  const [selectedClubId, setSelectedClubId] = useState<string>(CLUB_TEMPLATES[0].id);
  const [selectedNationalTeamId, setSelectedNationalTeamId] = useState<string>(
    NATIONAL_TEAM_SEEDS[0].id
  );
  const [coachDraft, setCoachDraft] = useState<CoachProfile>({
    name: 'Rafael Mendes',
    nationality: 'Brasil',
    philosophy: 'equilibrado',
    outfit: 'agasalho',
    appearance: { ...DEFAULT_COACH_APPEARANCE },
    portraitUrl: undefined,
    avatarUrl: undefined,
    assetOrigin: 'generated-fallback',
  });
  const [dismissedSceneId, setDismissedSceneId] = useState<string | null>(null);
  const [manualStageMode, setManualStageMode] = useState<InteractiveSceneMode | null>(null);
  const [advancingInfo, setAdvancingInfo] = useState<AdvancingCalendarInfo | null>(null);
  const advancingLockRef = useRef(false);
  const advanceTimersRef = useRef<number[]>([]);
  const [clubOpsFeedback, setClubOpsFeedback] = useState<string | null>(null);
  const [squadFeedback, setSquadFeedback] = useState<string | null>(null);
  const [navIntent, setNavIntent] = useState<(ScreenNavigationIntent & { nonce: number }) | null>(null);

  useEffect(() => {
    if (!squadFeedback) return;
    const t = window.setTimeout(() => setSquadFeedback(null), 4200);
    return () => window.clearTimeout(t);
  }, [squadFeedback]);

  useEffect(() => {
    if (!clubOpsFeedback) return;
    const t = window.setTimeout(() => setClubOpsFeedback(null), 4800);
    return () => window.clearTimeout(t);
  }, [clubOpsFeedback]);
  const [nationalTeamFeedback, setNationalTeamFeedback] = useState<string | null>(null);
  const storePublicBuild = isStorePublicBuild();
  const [activeDataProfile, setActiveDataProfile] = useState<DataProfileId>(() =>
    getActiveDataProfile()
  );
  const [allowDataPackFallback, setAllowDataPackFallback] = useState(true);
  const [dataPackModalOpen, setDataPackModalOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);

  const holiday = useHolidaySimulation({
    latestGameStateRef,
    commitGameState,
    onSeasonEndedDuringHoliday: () => setSeasonEndModalOpen(true),
  });

  useEffect(() => {
    if (holiday.summary?.completed && !holiday.isRunning) {
      setHolidayModalOpen(true);
    }
  }, [holiday.summary?.completed, holiday.isRunning]);

  const handleOpenHoliday = useCallback(() => {
    if (holiday.isMinimized) {
      holiday.setMinimized(false);
    }
    setHolidayModalOpen(true);
  }, [holiday]);

  useEffect(() => {
    return () => {
      for (const timerId of advanceTimersRef.current) {
        window.clearTimeout(timerId);
      }
      advanceTimersRef.current = [];
    };
  }, []);

  const liveMatchActiveRef = useRef(false);

  const confirmLeaveLiveMatch = useCallback((targetScreen?: ScreenId): boolean => {
    if (!liveMatchActiveRef.current) return true;
    if (targetScreen === 'matchday') return true;
    const ok = window.confirm(
      'Há uma partida ao vivo em andamento. Sair agora encerrará a transmissão atual sem salvar o placar. Deseja sair mesmo assim?'
    );
    if (ok) {
      liveMatchActiveRef.current = false;
    }
    return ok;
  }, []);

  const navigateScreen = useCallback(
    (next: ScreenId, intent?: ScreenNavigationIntent) => {
      if (!confirmLeaveLiveMatch(next)) return;
      setClubOpsFeedback(null);
      setSquadFeedback(null);
      let resolvedScreen: ScreenId = next;
      let resolvedIntent = intent;

      // Redireciona deep links legados de club_ops para os pilares dedicados (Clube / Imprensa)
      if (next === 'club_ops' && intent?.clubOpsTab === 'news') {
        resolvedScreen = 'press';
        resolvedIntent = { ...intent, pressTab: intent.pressTab ?? 'news' };
      } else if (
        next === 'club_ops' &&
        (intent?.clubOpsTab === 'finance' ||
          intent?.clubOpsTab === 'training_youth' ||
          intent?.clubOpsTab === 'staff' ||
          intent?.clubOpsTab === 'board_press')
      ) {
        resolvedScreen = 'club';
        const mappedClubTab =
          intent.clubOpsTab === 'finance'
            ? 'finance'
            : intent.clubOpsTab === 'training_youth'
              ? 'training_youth'
              : intent.clubOpsTab === 'staff'
                ? 'infrastructure'
                : 'overview';
        resolvedIntent = { ...intent, clubTab: intent.clubTab ?? mappedClubTab };
      } else if (resolvedScreen === 'club' && !intent?.clubOpsTab) {
        const mappedTab =
          intent?.clubTab === 'overview'
            ? 'board_press'
            : intent?.clubTab === 'training_youth'
              ? 'training_youth'
              : intent?.clubTab === 'infrastructure'
                ? 'staff'
                : 'finance';
        resolvedIntent = { ...intent, clubOpsTab: mappedTab };
      } else if (resolvedScreen === 'press' && !intent?.pressTab) {
        resolvedIntent = {
          ...intent,
          pressTab: intent?.clubOpsTab === 'board_press' ? 'press_room' : 'news',
        };
      }
      if (resolvedIntent) {
        setNavIntent({ ...resolvedIntent, nonce: Date.now() });
      }
      sessionNavigateScreen(resolvedScreen);
    },
    [sessionNavigateScreen]
  );

  const goBackScreen = useCallback(() => {
    if (!confirmLeaveLiveMatch()) return;
    setClubOpsFeedback(null);
    setSquadFeedback(null);
    sessionGoBackScreen();
  }, [confirmLeaveLiveMatch, sessionGoBackScreen]);

  const handleCompletePresentationEvent = useCallback(
    (eventId: string) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      commitGameState({ ...current, ...completePresentationEvent(current, eventId) });
    },
    [commitGameState, latestGameStateRef]
  );

  const handleDeferPresentationEvent = useCallback(
    (eventId: string) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      commitGameState(
        { ...current, ...deferPresentationEvent(current, eventId) },
        'Aviso adiado para depois'
      );
    },
    [commitGameState, latestGameStateRef]
  );

  const handleConfirmShirtNumber = useCallback(
    (playerId: string, chosenNumber: number, preferredNumber?: number) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      const res = assignSigningShirtNumber(current, playerId, chosenNumber, preferredNumber);
      const msg = res.satisfiedStar
        ? `Camisa #${chosenNumber} confirmada! Estrela satisfeita (+vendas)`
        : `Camisa #${chosenNumber} atribuída ao reforço`;
      commitGameState(res.state, msg);
    },
    [commitGameState]
  );

  const handleReassignShirtNumber = useCallback(
    (playerId: string, chosenNumber: number) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      const { state: nextState, preview } = reassignSquadShirtNumber(
        current,
        playerId,
        chosenNumber
      );
      if (!preview || nextState === current) return;
      const formatDelta = (delta: number) => (delta > 0 ? `+${delta}` : `${delta}`);
      const moraleParts: string[] = [];
      if (preview.targetMoraleDelta !== 0) {
        moraleParts.push(
          `${preview.targetPlayerName}: ${formatDelta(preview.targetMoraleDelta)} Moral`
        );
      }
      if (preview.previousOwner && preview.previousOwnerMoraleDelta !== 0) {
        moraleParts.push(
          `${preview.previousOwner.name}: ${formatDelta(preview.previousOwnerMoraleDelta)} Moral`
        );
      }
      const msg =
        moraleParts.length > 0
          ? `Camisa #${preview.chosenNumber} para ${preview.targetPlayerName} (${moraleParts.join(' · ')})`
          : `Camisa #${preview.chosenNumber} atribuída a ${preview.targetPlayerName}`;
      setSquadFeedback(msg);
      commitGameState(nextState, msg);
    },
    [commitGameState, latestGameStateRef]
  );

  const handleInteractSocialPost = useCallback(
    (
      postId: string,
      action: 'like' | 'save' | 'repost' | 'reply',
      replyText?: string
    ) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      const next = interactSocialPost(current, postId, action, replyText);
      const moraleChanged = current.clubs.some((club) =>
        club.players.some((player) => {
          const after = next.clubs
            .find((item) => item.id === club.id)
            ?.players.find((item) => item.id === player.id);
          return after != null && after.morale !== player.morale;
        }),
      );
      const supporterChanged = next.supporterConfidence !== current.supporterConfidence;
      const msg =
        action === 'reply'
          ? supporterChanged
            ? `Resposta publicada. Confiança da torcida: ${next.supporterConfidence}`
            : 'Resposta publicada na rede social'
          : action === 'repost'
            ? supporterChanged
              ? `Publicação repostada. Confiança da torcida: ${next.supporterConfidence}`
              : 'Publicação repostada'
            : action === 'like' && (moraleChanged || supporterChanged)
              ? moraleChanged
                ? 'Curtida no vestiário: o jogador reagiu'
                : `A torcida notou o apoio. Confiança: ${next.supporterConfidence}`
              : action === 'save' && next.socialFeed?.find((post) => post.id === postId)?.savedByUser
                ? 'Publicação salva para acompanhar depois'
                : undefined;
      commitGameState(next, msg);
    },
    [commitGameState]
  );

  const attachTransferPresentation = useCallback(
    (
      nextState: GameState,
      playerId: string,
      transferType: 'compra' | 'livre',
      transferFee: number,
      opponentClubId?: string
    ): GameState => {
      const club = getUserClub(nextState);
      const signedPlayer = club.players.find((p) => p.id === playerId);
      if (!signedPlayer) return nextState;
      const event = buildTransferPresentationEvent({
        careerId: nextState.saveId,
        season: nextState.seasonYear,
        day: nextState.currentDay,
        clubId: club.id,
        playerId: signedPlayer.id,
        opponentClubId,
        payload: {
          playerId: signedPlayer.id,
          playerName: signedPlayer.name,
          playerPosition: signedPlayer.position,
          playerNationality: signedPlayer.nationality,
          shirtNumber: signedPlayer.shirtNumber ?? 0,
          overall: signedPlayer.overall,
          clubName: club.name,
          clubShortName: club.shortName,
          clubColors: {
            primary: club.colors.primary,
            secondary: club.colors.secondary,
          },
          transferType,
          transferFee,
          contractYears: Math.max(1, signedPlayer.contractYears || 2),
          coachName: nextState.coach.name,
          presentationText:
            transferType === 'livre'
              ? `${signedPlayer.name} chega livre no mercado para reforçar o ${club.name}.`
              : `${signedPlayer.name} chega para fortalecer o projeto do ${club.name}.`,
        },
      });
      return enqueuePresentationEvent(nextState, event) as GameState;
    },
    []
  );

  const syncWizardDefaultsFor = (profile: DataProfileId, reg: RegionId) => {
    const effectiveProfile: DataProfileId = storePublicBuild ? 'fictional' : profile;
    const pack = effectiveProfile === 'private-real' ? loadPrivateDataPack(reg) : getActiveDataPack(reg);
    const leagueComp = pack.competitions.find((competition) => competition.type === 'league') ?? pack.competitions[0];
    if (leagueComp) setSelectedLeagueId(leagueComp.id);
    const firstClub =
      pack.clubs.find((club) => club.competitionId === leagueComp?.id || club.leagueId === leagueComp?.id) ??
      pack.clubs[0];
    if (firstClub) setSelectedClubId(firstClub.id);
    setSelectedNationalTeamId(
      pack.nationalTeams?.[0]?.id ??
        (effectiveProfile === 'private-real' ? NATIONAL_TEAM_SEEDS[0].id : FICTIONAL_NATIONAL_TEAM_SEEDS[0].id)
    );
  };

  const handleStartNewGame = () => {
    const effectiveProfile: DataProfileId = storePublicBuild ? 'fictional' : activeDataProfile;
    if (storePublicBuild) {
      persistDataProfile('fictional');
      setActiveDataProfile('fictional');
    }
    const effectiveRegion = regionId;
    setRegionId(effectiveRegion);
    syncWizardDefaultsFor(effectiveProfile, effectiveRegion);
    setPhase('new_game_career_type');
  };

  const handleChangeWizardRegion = (nextRegion: RegionId) => {
    setRegionId(nextRegion);
    syncWizardDefaultsFor(activeDataProfile, nextRegion);
  };

  const handleSelectLeague = (leagueId: string) => {
    setSelectedLeagueId(leagueId);
    const effectiveProfile: DataProfileId = storePublicBuild ? 'fictional' : activeDataProfile;
    const pack = effectiveProfile === 'private-real' ? loadPrivateDataPack(regionId) : getActiveDataPack(regionId);
    const matchClub =
      pack.clubs.find((club) => club.competitionId === leagueId || club.leagueId === leagueId) ?? pack.clubs[0];
    if (matchClub) {
      setSelectedClubId(matchClub.id);
      return;
    }
    const firstClub = CLUB_TEMPLATES.find((c) => c.leagueId === leagueId) ?? CLUB_TEMPLATES[0];
    setSelectedClubId(firstClub.id);
  };

  const handleStartChallenge = (challengeId: string) => {
    const ch = CHALLENGE_SCENARIOS.find((c) => c.id === challengeId);
    if (!ch) return;
    const created = createNewGameState({
      userClubId: ch.clubId,
      leagueId: ch.leagueId,
      challengeId: ch.id,
      coach: coachDraft,
    });
    commitGameState(created, 'Desafio iniciado');
    setActiveScreen('dashboard');
    setScreenHistory([]);
    setPaused(false);
    setPhase('playing');
  };

  const handleContinueLatest = () => {
    void syncIndexedDbSlotsToLocal()
      .then(() => {
        const latest = getLatestSave();
        if (!latest) return;
        saveGameState(latest);
        setGameState(latest);
        latestGameStateRef.current = latest;
        setActiveScreen('dashboard');
        setScreenHistory([]);
        setPaused(false);
        setPhase('playing');
      })
      .catch(() => {
        const latest = getLatestSave();
        if (!latest) return;
        saveGameState(latest);
        setGameState(latest);
        latestGameStateRef.current = latest;
        setActiveScreen('dashboard');
        setScreenHistory([]);
        setPaused(false);
        setPhase('playing');
      });
  };

  const handleLoadSaveState = (loaded: GameState) => {
    holiday.clearSummary();
    setHolidayModalOpen(false);
    saveGameState(loaded);
    setSaveSummaries(listSaveSummaries());
    setGameState(loaded);
    setActiveScreen('dashboard');
    setScreenHistory([]);
    setPaused(false);
    setSeasonEndModalOpen(false);
    setPhase('playing');
  };

  const triggerJsonDownload = (stateToExport: GameState) => {
    const raw = exportSaveJson(stateToExport);
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prancheta-${stateToExport.userClubId}-r${stateToExport.currentRound}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;

    let removeListener: (() => Promise<void>) | null = null;
    void import('@capacitor/app')
      .then(async ({ App: CapApp }) => {
        const handle = await CapApp.addListener('backButton', () => {
          if (dataPackModalOpen) {
            setDataPackModalOpen(false);
            return;
          }
          if (diagnosticsOpen) {
            setDiagnosticsOpen(false);
            return;
          }
          if (seasonEndModalOpen) {
            setSeasonEndModalOpen(false);
            return;
          }
          if (paused) {
            setPaused(false);
            return;
          }
          if (phase === 'new_game_career_type') {
            setPhase('title');
            return;
          }
          if (phase === 'new_game_country') {
            setPhase('new_game_career_type');
            return;
          }
          if (phase === 'new_game_league') {
            setPhase('new_game_country');
            return;
          }
          if (phase === 'new_game_club') {
            setPhase('new_game_league');
            return;
          }
          if (phase === 'new_game_coach') {
            setPhase('new_game_club');
            return;
          }
          if (phase === 'new_game_summary') {
            setPhase('new_game_coach');
            return;
          }
          if (phase === 'playing') {
            if (screenHistory.length > 0) {
              goBackScreen();
              return;
            }
            if (activeScreen !== 'dashboard') {
              navigateScreen('dashboard');
              return;
            }
            setPaused(true);
            return;
          }
          const exitConfirmed = window.confirm('Deseja fechar o Prancheta?');
          if (exitConfirmed) {
            void CapApp.exitApp();
          }
        });
        removeListener = () => handle.remove();
      })
      .catch(() => {
        // Running outside native Capacitor runtime
      });

    return () => {
      if (removeListener) {
        void removeListener();
      }
    };
  }, [
    activeDataProfile,
    activeScreen,
    dataPackModalOpen,
    diagnosticsOpen,
    goBackScreen,
    navigateScreen,
    paused,
    phase,
    screenHistory.length,
    seasonEndModalOpen,
    storePublicBuild,
  ]);

  // Pré-aquecimento silencioso em tempo ocioso das telas mais acessadas na carreira
  useEffect(() => {
    if (phase !== 'playing' || settings.economyMode) return;
    const warmUp = () => {
      void import('./components/game/ClubOpsView');
      void import('./components/game/TacticsView');
      void import('./components/game/MatchdayView');
    };
    const timer = window.setTimeout(warmUp, 450);
    return () => window.clearTimeout(timer);
  }, [phase, settings.economyMode]);

  const handleConfirmCareer = () => {
    let created: GameState | undefined;
    const ntId = careerMode === 'national' || careerMode === 'dual' ? selectedNationalTeamId : null;
    const effectiveProfile: DataProfileId = storePublicBuild ? 'fictional' : activeDataProfile;
    const pack = effectiveProfile === 'private-real' ? loadPrivateDataPack(regionId) : getActiveDataPack(regionId);
    const res = createGameStateFromDataPack(pack, {
      userClubId: selectedClubId,
      leagueId: selectedLeagueId,
      coach: coachDraft,
      allowIncompleteFallback: allowDataPackFallback,
      careerMode,
      regionId,
      userNationalTeamId: ntId,
    });
    if (res.state) {
      created = res.state;
    } else {
      setSaveStatus(res.error ?? 'Erro ao carregar a base selecionada.');
      return;
    }
    commitGameState(created, 'Carreira iniciada');
    setActiveScreen(careerMode === 'national' ? 'national_team' : 'dashboard');
    setScreenHistory([]);
    setPaused(false);
    setPhase('playing');
  };

  const clearAdvanceTimers = useCallback(() => {
    for (const timerId of advanceTimersRef.current) {
      window.clearTimeout(timerId);
    }
    advanceTimersRef.current = [];
  }, []);

  const handleOnboardingEvent = useCallback(
    (patch: Partial<OnboardingProgressState>) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      const next = markOnboardingProgress(current, patch);
      if (next !== current) {
        commitGameState(next);
      }
    },
    [commitGameState, latestGameStateRef]
  );

  const handleDismissOnboarding = useCallback(() => {
    handleOnboardingEvent({ dismissed: true });
  }, [handleOnboardingEvent]);

  const handleAdvanceDay = () => {
    if (!gameState || advancingLockRef.current || holiday.isRunning) return;
    let nextState = advanceDay(gameState);
    if (nextState === gameState) {
      commitGameState(gameState, 'Avanço bloqueado: mantenha pelo menos 18 jogadores no elenco.');
      return;
    }
    if (nextState.lastMatchId) {
      nextState = markOnboardingProgress(nextState, { calendarAdvancedAfterPlan: true });
    }
    const fromCompact = formatCompactCareerDate(gameState.currentDay, gameState.seasonYear);
    const toFull = formatCareerDate(nextState.currentDay, nextState.seasonYear);
    const toCompact = formatCompactCareerDate(nextState.currentDay, nextState.seasonYear);
    const totalMs = settings.reduceMotion ? 110 : 260;

    clearAdvanceTimers();
    advancingLockRef.current = true;
    latestGameStateRef.current = nextState;
    saveGameState(nextState);
    setAdvancingInfo({
      fromDate: fromCompact,
      toDate: toCompact,
      label: 'Processando calendário...',
      progress: 26,
    });

    const midTimer = window.setTimeout(() => {
      setAdvancingInfo((prev) => (prev ? { ...prev, progress: 82 } : null));
    }, Math.round(totalMs * 0.4));

    const finishTimer = window.setTimeout(() => {
      advancingLockRef.current = false;
      setAdvancingInfo(null);
      const toastMsg = isMatchDay(nextState) ? 'Dia de Jogo!' : `${toFull} · Dia avançado`;
      commitGameState(nextState, toastMsg);
    }, totalMs);

    advanceTimersRef.current = [midTimer, finishTimer];
  };

  const applySmartAdvanceUiSideEffects = (res: SmartAdvanceResult) => {
    if (res.trigger === 'evento_carreira' && res.state.pendingScene) {
      if (activeScreen !== 'dashboard') {
        navigateScreen('dashboard');
      }
      setDismissedSceneId(null);
      setManualStageMode({ kind: 'scene', scene: res.state.pendingScene });
    } else if (res.trigger === 'coletiva' && res.state.pendingPress) {
      setManualStageMode({ kind: 'press', press: res.state.pendingPress });
    } else if (res.trigger === 'conversa_urgente') {
      const urgentConv = (res.state.conversations ?? []).find((c) => !c.resolved);
      if (urgentConv) {
        setManualStageMode({ kind: 'conversation', conversation: urgentConv });
      }
    } else if (res.trigger === 'decisao_diretoria' && activeScreen !== 'dashboard') {
      navigateScreen('dashboard');
    }
  };

  const runSmartCalendarAdvance = (mode: 'matchday' | 'next_event') => {
    if (!gameState || advancingLockRef.current || holiday.isRunning) return;
    const res =
      mode === 'next_event'
        ? advanceToNextEventSmart(gameState)
        : advanceToMatchdaySmart(gameState);
    const daysDiff = Math.max(0, res.state.currentDay - gameState.currentDay);
    const finalState =
      daysDiff > 0 && res.state.lastMatchId
        ? markOnboardingProgress(res.state, { calendarAdvancedAfterPlan: true })
        : res.state;
    const normalizedRes: SmartAdvanceResult = { ...res, state: finalState };

    latestGameStateRef.current = finalState;
    saveGameState(finalState);

    if (daysDiff === 0) {
      const immediateMsg =
        normalizedRes.stopReason ?? (isMatchDay(finalState) ? 'Dia de Jogo!' : undefined);
      commitGameState(finalState, immediateMsg);
      if (normalizedRes.stopReason) {
        applySmartAdvanceUiSideEffects(normalizedRes);
      }
      return;
    }

    const totalMs = settings.reduceMotion ? 140 : 420;
    const stepCount = Math.min(daysDiff, 5);
    const isTargetMatchday = isMatchDay(finalState);
    const stepLabel =
      mode === 'next_event'
        ? 'Avançando até o próximo evento...'
        : isTargetMatchday
          ? 'Avançando até o Dia de Jogo...'
          : 'Processando calendário...';

    const checkpoints: number[] = [];
    for (let s = 1; s <= stepCount; s++) {
      const mappedDay =
        s === stepCount
          ? finalState.currentDay
          : gameState.currentDay + Math.max(1, Math.round((daysDiff * s) / stepCount));
      checkpoints.push(mappedDay);
    }

    clearAdvanceTimers();
    advancingLockRef.current = true;

    const firstTargetDay = checkpoints[0];
    setAdvancingInfo({
      fromDate: formatCompactCareerDate(gameState.currentDay, gameState.seasonYear),
      toDate: formatCompactCareerDate(firstTargetDay, finalState.seasonYear),
      label: stepLabel,
      progress: Math.max(20, Math.round((1 / (stepCount + 0.35)) * 100)),
    });

    const timers: number[] = [];
    for (let idx = 1; idx < checkpoints.length; idx++) {
      const prevDay = checkpoints[idx - 1];
      const currDay = checkpoints[idx];
      const delay = Math.round((totalMs * idx) / stepCount);
      const t = window.setTimeout(() => {
        setAdvancingInfo({
          fromDate: formatCompactCareerDate(prevDay, finalState.seasonYear),
          toDate: formatCompactCareerDate(currDay, finalState.seasonYear),
          label: stepLabel,
          progress: Math.min(96, Math.round(((idx + 1) / (stepCount + 0.15)) * 100)),
        });
      }, delay);
      timers.push(t);
    }

    const toFull = formatCareerDate(finalState.currentDay, finalState.seasonYear);
    const finishTimer = window.setTimeout(() => {
      advancingLockRef.current = false;
      setAdvancingInfo(null);
      const toastMsg =
        normalizedRes.stopReason ??
        (isTargetMatchday
          ? 'Dia de Jogo!'
          : daysDiff === 1
            ? `${toFull} · Dia avançado`
            : `${toFull} · +${daysDiff} dias`);
      commitGameState(finalState, toastMsg);
      if (normalizedRes.stopReason) {
        applySmartAdvanceUiSideEffects(normalizedRes);
      }
    }, totalMs);
    timers.push(finishTimer);

    advanceTimersRef.current = timers;
  };

  const handleAdvanceToMatchday = () => {
    runSmartCalendarAdvance('matchday');
  };

  const handleAdvanceToNextEvent = () => {
    runSmartCalendarAdvance('next_event');
  };

  const handleUpdateTactics = (patch: {
    formation?: FormationId;
    customSlots?: CustomTacticSlot[] | null;
    slotRoles?: Record<number, SlotRoleAssignment>;
    teamInstructions?: Cm16TeamInstructions;
    mentality?: Mentality;
    pressing?: Pressing;
    tacticalStyle?: TacticalStyle;
    defensiveLine?: DefensiveLine;
    tempo?: MatchTempo;
    width?: FieldWidth;
    captainId?: string | null;
    penaltyTakerId?: string | null;
    freeKickTakerId?: string | null;
    cornerTakerId?: string | null;
    setPieceTactics?: SetPieceTactics;
    autoPick?: boolean;
  }) => {
    if (!gameState) return;
    const next = markOnboardingProgress(updateUserTactics(gameState, patch), {
      tacticsReviewed: true,
    });
    commitGameState(next);
  };

  const handleSetIndividualTraining = (playerId: string, focus: IndividualTrainingFocus) => {
    if (!gameState) return;
    setSquadFeedback('Treino individual atualizado.');
    const next = markOnboardingProgress(setPlayerIndividualTraining(gameState, playerId, focus), {
      trainingPlanned: true,
    });
    commitGameState(next, 'Treino individual salvo');
  };

  const handleToggleShortlist = (playerId: string) => {
    if (!gameState) return;
    const next = markOnboardingProgress(toggleShortlistPlayer(gameState, playerId), {
      marketNeedIdentified: true,
    });
    commitGameState(next);
  };

  const handleSetScoutingAssignment = (assignmentId: ScoutingAssignmentId) => {
    if (!gameState) return;
    const next = markOnboardingProgress(setScoutingAssignment(gameState, assignmentId), {
      marketSearched: true,
    });
    commitGameState(next, 'Missão de olheiro atualizada');
  };

  const handleSwapPlayers = (idA: string, idB: string) => {
    if (!gameState) return;
    const swapped = swapClubPlayersInLineup(gameState, idA, idB);
    const next =
      swapped === gameState
        ? swapped
        : markOnboardingProgress(swapped, { tacticsReviewed: true });
    commitGameState(next, next === gameState ? undefined : undefined);
  };

  const handleRenewContract = (playerId: string, extraYears = 1, weeklyWage?: number) => {
    if (!gameState) return;
    const target = getUserClub(gameState).players.find((p) => p.id === playerId);
    const res = renewPlayerContractCustom(gameState, playerId, extraYears, weeklyWage);
    if (res.error) {
      setSquadFeedback(res.error);
      commitGameState(res.state, res.error);
    } else {
      const okMsg = target
        ? `Contrato de ${target.shortName} renovado (+${extraYears} ano${extraYears > 1 ? 's' : ''}).`
        : 'Contrato renovado com sucesso.';
      setSquadFeedback(okMsg);
      const next = markOnboardingProgress(res.state, {
        contractsOrRotationReviewed: true,
      });
      commitGameState(next, 'Contrato renovado');
    }
  };

  const handleLoanPlayer = (playerId: string, targetClubId: string) => {
    if (!gameState) return;
    const res = loanOutPlayer(gameState, playerId, targetClubId);
    if (res.error) {
      setSquadFeedback(res.error);
      commitGameState(res.state, res.error);
    } else {
      setSquadFeedback('Empréstimo fechado e registrado.');
      commitGameState(res.state, 'Empréstimo fechado');
    }
  };

  const handleToggleLoanList = (playerId: string) => {
    if (!gameState) return;
    const res = togglePlayerLoanList(gameState, playerId);
    if (res.error) {
      setSquadFeedback(res.error);
      commitGameState(res.state, res.error);
    } else if (res.listed) {
      const msg =
        res.offersGenerated > 0
          ? `Listado para empréstimo (${res.offersGenerated} proposta(s) recebida(s)).`
          : 'Atleta listado para empréstimo.';
      setSquadFeedback(msg);
      commitGameState(
        res.state,
        res.offersGenerated > 0
          ? `Listado para empréstimo (${res.offersGenerated} proposta(s))`
          : 'Listado para empréstimo'
      );
    } else {
      setSquadFeedback('Removido da lista de empréstimos.');
      commitGameState(res.state, 'Removido da lista de empréstimos');
    }
  };

  const handleAcceptLoanOffer = (offerId: string) => {
    if (!gameState) return;
    const res = acceptLoanOffer(gameState, offerId);
    if (res.error) {
      setSquadFeedback(res.error);
      commitGameState(res.state, res.error);
    } else {
      const msg = res.message ?? 'Proposta de empréstimo aceita.';
      setSquadFeedback(msg);
      commitGameState(res.state, msg);
    }
  };

  const handleRejectLoanOffer = (offerId: string) => {
    if (!gameState) return;
    setSquadFeedback('Proposta de empréstimo recusada.');
    commitGameState(rejectLoanOffer(gameState, offerId), 'Proposta de empréstimo recusada');
  };

  const handleSellPlayer = (playerId: string) => {
    if (!gameState) return;
    const userClubBefore = getUserClub(gameState);
    const soldPlayer = userClubBefore.players.find((p) => p.id === playerId);
    const identification = soldPlayer ? computeClubIdentificationTier(soldPlayer) : null;

    const res = sellPlayerFromClub(gameState, playerId);
    if (res.error) {
      setSquadFeedback(res.error);
    } else {
      let nextState = res.state;
      if (soldPlayer && identification?.shouldPlayFarewellScene) {
        const farewellEvent = buildPlayerFarewellEvent({
          careerId: nextState.saveId,
          season: nextState.seasonYear,
          day: nextState.currentDay,
          clubId: userClubBefore.id,
          playerId: soldPlayer.id,
          payload: {
            playerName: soldPlayer.name,
            playerPosition: soldPlayer.position,
            shirtNumber: soldPlayer.shirtNumber ?? 0,
            overall: soldPlayer.overall,
            clubName: userClubBefore.name,
            clubShortName: userClubBefore.shortName,
            clubColors: {
              primary: userClubBefore.colors.primary,
              secondary: userClubBefore.colors.secondary,
            },
            loyalty: identification.loyalty,
            identificationTier: identification.tier,
            appearances: soldPlayer.appearances,
            goals: soldPlayer.goals,
            assists: soldPlayer.assists,
            isYouthProspect: Boolean(soldPlayer.isYouthProspect),
            destinationClubName: res.buyerClubName ?? 'Clube comprador',
            transferFee: Math.round(soldPlayer.marketValue * 0.9),
            coachName: nextState.coach.name,
          },
        });
        nextState = enqueuePresentationEvent(nextState, farewellEvent) as GameState;
      }
      setSquadFeedback(
        soldPlayer && res.buyerClubName
          ? `${soldPlayer.shortName} vendido ao ${res.buyerClubName}.`
          : soldPlayer
            ? `${soldPlayer.shortName} negociado e liberado do elenco.`
            : 'Venda concluída.'
      );
      commitGameState(nextState, 'Venda concluída');
    }
  };

  const handleAnswerConversation = (conversationId: string, decision: 'accept' | 'decline') => {
    if (!gameState) return;
    setManualStageMode(null);
    setSquadFeedback('Resposta registrada no vestiário.');
    commitGameState(answerPlayerConversation(gameState, conversationId, decision), 'Conversa registrada');
  };

  const handleResolveScene = (choiceId: string) => {
    if (!gameState) return;
    setManualStageMode(null);
    setDismissedSceneId(null);
    commitGameState(resolveCareerScene(gameState, choiceId), 'Decisão registrada');
  };

  const handleSkipScene = () => {
    if (!gameState) return;
    setManualStageMode(null);
    setDismissedSceneId(null);
    commitGameState(skipCareerScene(gameState));
  };

  const handleSkipPress = () => {
    if (!gameState) return;
    setManualStageMode(null);
    commitGameState(skipPressConference(gameState), 'Coletiva pulada');
  };

  const handleSkipConversation = (conversationId: string) => {
    if (!gameState) return;
    setManualStageMode(null);
    commitGameState(skipPlayerConversation(gameState, conversationId), 'Conversa pulada');
  };

  const handleSetTraining = (focus: TrainingFocus) => {
    if (!gameState) return;
    const next = markOnboardingProgress(setTrainingFocus(gameState, focus), {
      trainingPlanned: true,
    });
    commitGameState(next);
  };

  const handleSetTrainingIntensity = (intensity: 'leve' | 'media' | 'alta') => {
    if (!gameState) return;
    const next = markOnboardingProgress(setTrainingIntensity(gameState, intensity), {
      trainingPlanned: true,
    });
    commitGameState(next, `Intensidade: ${intensity}`);
  };

  const handleApplyTrainingAdjustment = (patch: {
    focus?: TrainingFocus;
    intensity?: 'leve' | 'media' | 'alta';
  }) => {
    const current = latestGameStateRef.current;
    if (!current) return;
    let next = current;
    if (patch.focus) {
      next = setTrainingFocus(next, patch.focus);
    }
    if (patch.intensity) {
      next = setTrainingIntensity(next, patch.intensity);
    }
    next = markOnboardingProgress(next, { trainingPlanned: true });
    commitGameState(next, 'Treino da semana atualizado');
  };

  const handleSignFreeAgent = (playerId: string) => {
    if (!gameState) return;
    const res = signFreeAgent(gameState, playerId);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Reforço livre integrado ao elenco.');
      const withPresentation = attachTransferPresentation(res.state, playerId, 'livre', 0);
      const next = markOnboardingProgress(withPresentation, {
        proposalOrLoanSent: true,
        costAnalyzed: true,
      });
      commitGameState(next);
    }
  };

  const handleBuyPlayer = (fromClubId: string, playerId: string, offerOverride?: number) => {
    if (!gameState) return;
    const sellerPlayer = gameState.clubs
      .find((c) => c.id === fromClubId)
      ?.players.find((p) => p.id === playerId);
    const res = buyPlayerFromClub(gameState, fromClubId, playerId, offerOverride);
    if (res.error) {
      setClubOpsFeedback(res.error);
      commitGameState(res.state);
    } else {
      setClubOpsFeedback('Transferência concluída com sucesso.');
      const fee = offerOverride ?? sellerPlayer?.marketValue ?? 0;
      const withPresentation = attachTransferPresentation(
        res.state,
        playerId,
        'compra',
        fee,
        fromClubId
      );
      const next = markOnboardingProgress(withPresentation, {
        proposalOrLoanSent: true,
        costAnalyzed: true,
      });
      commitGameState(next);
    }
  };

  const handleNegotiateTransfer = (params: {
    clubId: string;
    playerId: string;
    offerAmount: number;
    sellOnRateBps: number;
    releaseClauseAmount: number;
    installmentCount?: 0 | 2 | 3;
    installmentTotal?: number;
    appearanceBonusAmount?: number;
    appearanceBonusMatches?: number;
    swapPlayerId?: string | null;
  }) => {
    if (!gameState) return;
    const res = negotiateTransferOffer(gameState, params);
    setClubOpsFeedback(res.message);
    const totalHeadlineFee =
      params.offerAmount + (params.installmentTotal ?? 0) + (params.appearanceBonusAmount ?? 0);
    const nextState =
      res.outcome === 'accepted'
        ? attachTransferPresentation(
            res.state,
            params.playerId,
            'compra',
            totalHeadlineFee,
            params.clubId
          )
        : res.state;
    const withOnboarding = markOnboardingProgress(nextState, {
      proposalOrLoanSent: true,
      costAnalyzed: true,
    });
    commitGameState(withOnboarding);
  };

  const handleAcceptManagerJob = (openingId: string) => {
    if (!gameState) return;
    const res = acceptMidSeasonManagerJob(gameState, openingId);
    if (res.error) {
      setClubOpsFeedback(res.error);
      return;
    }
    const newClub = getUserClub(res.state);
    setClubOpsFeedback(`Você assumiu o comando do ${newClub.name}!`);
    commitGameState(res.state, `Novo clube: ${newClub.shortName}`);
  };

  const handleApplyManagerJob = (openingId: string) => {
    if (!gameState) return;
    const res = applyForManagerJob(gameState, openingId);
    if (res.error) {
      setClubOpsFeedback(res.error);
      return;
    }
    setClubOpsFeedback('Candidatura enviada! Responda à entrevista da diretoria abaixo.');
    commitGameState(res.state, 'Entrevista liberada');
  };

  const handleCompleteManagerInterview = (openingId: string, selectedOptionIds: string[]) => {
    if (!gameState) return;
    const res = completeManagerInterview(gameState, openingId, selectedOptionIds);
    if (res.error) {
      setClubOpsFeedback(res.error);
      return;
    }
    setClubOpsFeedback(res.feedback);
    commitGameState(res.state, res.accepted ? 'Proposta recebida' : 'Entrevista concluída');
  };

  const handlePraisePlayer = (playerId: string) => {
    if (!gameState) return;
    const res = praisePlayerPublicly(gameState, playerId);
    if (res.error) {
      setSquadFeedback(res.error);
      return;
    }
    setSquadFeedback(res.message);
    commitGameState(res.state, 'Elogio publicado');
  };

  const handleCriticizePlayer = (playerId: string) => {
    if (!gameState) return;
    const res = criticizePlayerPublicly(gameState, playerId);
    if (res.error) {
      setSquadFeedback(res.error);
      return;
    }
    setSquadFeedback(res.message);
    commitGameState(res.state, 'Cobrança publicada');
  };

  const handleRefreshManagerMarket = () => {
    if (!gameState) return;
    const openings = refreshMidSeasonJobMarket(gameState, {
      forceEmergency: Boolean(gameState.sackedAlert) || gameState.boardConfidence <= 25,
    });
    commitGameState({ ...gameState, managerJobOpenings: openings });
    setClubOpsFeedback(`${openings.length} vaga(s) ativa(s) no mercado de técnicos.`);
  };

  const handleApplyEditorState = (nextState: GameState, feedback: string) => {
    setClubOpsFeedback(feedback);
    commitGameState(nextState, 'Editor salvo');
  };

  const handleAcceptIncomingOffer = (offerId: string) => {
    if (!gameState) return;
    const res = acceptIncomingTransferOffer(gameState, offerId);
    setClubOpsFeedback(res.message);
    if (res.ok) {
      commitGameState(res.state, 'Venda concluída');
    }
  };

  const handleRejectIncomingOffer = (offerId: string) => {
    if (!gameState) return;
    const res = rejectIncomingTransferOffer(gameState, offerId);
    setClubOpsFeedback(res.message);
    if (res.ok) {
      commitGameState(res.state, 'Proposta recusada');
    }
  };

  const handleCounterIncomingOffer = (offerId: string, requestedFee: number) => {
    if (!gameState) return;
    const res = counterIncomingTransferOffer(gameState, offerId, requestedFee);
    setClubOpsFeedback(res.message);
    if (res.ok) {
      commitGameState(
        res.state,
        res.outcome === 'withdrawn' ? 'Comprador desistiu' : 'Contraproposta respondida'
      );
    }
  };

  const handleUpdateOpponentInstruction = (next: OpponentMatchInstruction | null) => {
    if (!gameState) return;
    commitGameState(updateOpponentInstruction(gameState, next));
  };

  const handleSetPositionRetraining = (
    playerId: string,
    targetPosition: PlayerPosition | null
  ): string => {
    if (!gameState) return '';
    const res = setPlayerPositionRetraining(gameState, playerId, targetPosition);
    if (res.error) return res.error;
    commitGameState(res.state);
    return res.message;
  };

  const handleCreateMentoringPair = (mentorId: string, menteeId: string): string => {
    if (!gameState) return '';
    const res = createMentoringPair(gameState, mentorId, menteeId);
    if (res.error) return res.error;
    commitGameState(res.state);
    return res.message;
  };

  const handleRemoveMentoringPair = (pairId: string) => {
    if (!gameState) return;
    commitGameState(removeMentoringPair(gameState, pairId));
  };

  const handleMedicalRiskDecision = (
    playerId: string,
    mode: 'poupar' | 'intensivo' | 'sacrificio'
  ): string => {
    if (!gameState) return '';
    const res = applyMedicalRiskDecision(gameState, playerId, mode);
    if (res.error) return res.error;
    commitGameState(res.state);
    return res.message;
  };

  const handleRegisterPromise = (
    playerId: string,
    kind: PlayerPromise['kind']
  ): string => {
    if (!gameState) return '';
    const res = registerPlayerPromise(gameState, playerId, kind);
    if (res.error) return res.error;
    commitGameState(res.state);
    return res.message;
  };

  const handleHoldTeamMeeting = (tone: TeamMeetingTone): string => {
    if (!gameState) return '';
    const res = holdTeamMeeting(gameState, tone);
    if (res.error) return res.error;
    commitGameState(res.state);
    return res.message;
  };

  const handleSignBosman = (
    fromClubId: string,
    playerId: string,
    weeklyWage?: number
  ): string => {
    if (!gameState) return '';
    const res = signBosmanPreContract(gameState, fromClubId, playerId, weeklyWage);
    if (res.error) {
      setClubOpsFeedback(res.error);
      return res.error;
    }
    setClubOpsFeedback(res.message);
    const next = markOnboardingProgress(res.state, {
      proposalOrLoanSent: true,
      costAnalyzed: true,
    });
    commitGameState(next, 'Pré-contrato fechado');
    return res.message;
  };

  const handleSignLoanWithOption = (
    fromClubId: string,
    playerId: string,
    opts: { loanFee: number; buyOptionFee: number }
  ): string => {
    if (!gameState) return '';
    const res = signLoanWithBuyOption(gameState, fromClubId, playerId, opts);
    if (res.error) {
      setClubOpsFeedback(res.error);
      return res.error;
    }
    setClubOpsFeedback(res.message);
    const next = markOnboardingProgress(res.state, {
      proposalOrLoanSent: true,
      costAnalyzed: true,
    });
    commitGameState(next, 'Empréstimo fechado');
    return res.message;
  };

  const handleExerciseLoanOption = (loanId: string): string => {
    if (!gameState) return '';
    const res = exerciseLoanBuyOption(gameState, loanId);
    if (res.error) {
      setClubOpsFeedback(res.error);
      return res.error;
    }
    setClubOpsFeedback(res.message);
    commitGameState(res.state, 'Compra definitiva');
    return res.message;
  };

  const handleHireStaff = (staffId: string) => {
    if (!gameState) return;
    const res = hireStaffMember(gameState, staffId);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Novo profissional integrado à comissão técnica.');
      commitGameState(res.state);
    }
  };

  const handleUpgradeFacility = (
    facilityKey: 'stadiumLevel' | 'ctLevel' | 'medicalLevel' | 'youthLevel'
  ) => {
    if (!gameState) return;
    const res = upgradeClubFacility(gameState, facilityKey);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else if (facilityKey === 'stadiumLevel') {
      setClubOpsFeedback('Obra do estádio iniciada. A entrega segue o prazo de 14 dias.');
      commitGameState(res.state);
    } else {
      setClubOpsFeedback('Infraestrutura do clube ampliada com sucesso.');
      commitGameState(res.state);
    }
  };

  const handleRequestBoardFavor = (kind: BoardFavorKind) => {
    if (!gameState) return;
    const res = requestBoardFavor(gameState, kind);
    setClubOpsFeedback(res.message);
    commitGameState(res.state);
  };

  const handleScoutYouth = () => {
    if (!gameState) return;
    const res = scoutNewYouthProspect(gameState);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Nova promessa captada pela peneira Sub-20!');
      commitGameState(res.state);
    }
  };

  const handleStartYouthScoutMission = (regionId: ScoutingRegionId) => {
    if (!gameState) return;
    const res = startYouthScoutingMission(gameState, regionId);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Olheiro enviado para missão regional de base.');
      const next = markOnboardingProgress(res.state, { marketSearched: true });
      commitGameState(next, 'Missão regional iniciada');
    }
  };

  const handleCancelYouthScoutMission = (assignmentId: string) => {
    if (!gameState) return;
    const res = cancelYouthScoutingMission(gameState, assignmentId);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Missão regional encerrada.');
      commitGameState(res.state);
    }
  };

  const handleStartNextSeason = (newClubId?: string) => {
    if (!gameState) return;
    const next = startNextSeason(gameState, newClubId);
    setSeasonEndModalOpen(false);
    setActiveScreen('dashboard');
    commitGameState(next, `Temporada ${next.seasonYear} iniciada!`);
  };

  const handleSetTicketPrice = (price: number) => {
    if (!gameState) return;
    commitGameState(setUserTicketPrice(gameState, price), `Ingresso: R$ ${price}`);
  };

  const handleRepayDebt = (amount: number) => {
    if (!gameState) return;
    const res = repayClubDebt(gameState, amount);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Dívida amortizada com o caixa do clube.');
      commitGameState(res.state);
    }
  };

  const handleTakeCredit = (amount: number) => {
    if (!gameState) return;
    const res = takeClubCredit(gameState, amount);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Crédito contratado: o caixa sobe e a dívida também.');
      commitGameState(res.state);
    }
  };

  const handleSignNamingRights = (
    sponsorName: string,
    commercialName: string,
    monthlyValueBrl: number,
    durationMonths: number
  ) => {
    if (!gameState) return;
    const safeMonths = Math.max(1, Math.round(durationMonths));
    const res = signStadiumNamingRights(gameState, {
      sponsorName,
      commercialName,
      monthlyValueBrl,
      durationDays: safeMonths * 30,
    });
    if (res.error || !res.contract) {
      setClubOpsFeedback(res.error ?? 'Não foi possível assinar o contrato de naming rights.');
      return;
    }
    const msg = `Naming rights fechado: ${res.contract.commercialName} (${res.contract.sponsorName}) por ${safeMonths} meses.`;
    setClubOpsFeedback(msg);
    commitGameState(res.state, msg);
  };

  const handleResolveBudgetBargain = (accept: boolean) => {
    if (!gameState) return;
    const res = resolveBudgetBargain(gameState, accept);
    if (res.error || !res.resolved) {
      setClubOpsFeedback(res.error ?? 'Nenhuma revisão de orçamento pendente.');
      return;
    }
    const msg = accept
      ? `Acordo de orçamento aceito: nova meta Top ${res.resolved.proposedTargetRankMax}.`
      : `Revisão de orçamento recusada: mantida a meta Top ${res.resolved.currentTargetRankMax}.`;
    setClubOpsFeedback(msg);
    commitGameState(res.state, msg);
  };

  const handleInaugurateLegendBust = (playerId: string) => {
    if (!gameState) return;
    const res = inaugurateLegendBust(gameState, playerId);
    if (res.error || !res.bust) {
      setClubOpsFeedback(res.error ?? 'Não foi possível inaugurar o busto no estádio.');
      return;
    }
    const msg = `Busto inaugurado: ${res.bust.playerName} no ${res.bust.stadiumName} (+${res.bust.youthMoraleBonusApplied} de moral na base).`;
    setClubOpsFeedback(msg);
    commitGameState(res.state, msg);
  };

  const handlePromoteYouth = (youthId: string) => {
    if (!gameState) return;
    const res = promoteYouthPlayer(gameState, youthId);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Jovem promovido da base ao elenco principal.');
      commitGameState(res.state);
    }
  };

  const handleAnswerPress = (optionId: string) => {
    if (!gameState) return;
    setManualStageMode(null);
    setClubOpsFeedback('Declaração registrada pela imprensa.');
    commitGameState(answerPressConference(gameState, optionId));
  };

  const handleMarkNewsRead = () => {
    if (!gameState) return;
    commitGameState(markAllNewsRead(gameState));
  };

  const handleToggleNationalCallUp = (teamId: string, playerId: string) => {
    if (!gameState) return;
    const res = toggleNationalTeamCallUp(gameState, teamId, playerId);
    if (res.error) {
      setNationalTeamFeedback(res.error);
    } else {
      setNationalTeamFeedback(res.message);
      commitGameState(res.state);
    }
  };

  const handleAutoPickNationalSquad = (teamId: string) => {
    if (!gameState) return;
    const next = autoPickNationalTeamSquad(gameState, teamId);
    setNationalTeamFeedback('Lista de 23 convocados atualizada automaticamente.');
    commitGameState(next);
  };

  const handleSetNationalNaturalization = (teamId: string, rule: 'padrao' | 'flexivel') => {
    if (!gameState) return;
    commitGameState(setNationalTeamNaturalizationRule(gameState, teamId, rule));
  };

  const handleSimulateNextInternationalWindow = () => {
    if (!gameState) return;
    const unplayed = (gameState.internationalFixtures ?? []).filter((f) => !f.played);
    if (unplayed.length === 0) {
      setNationalTeamFeedback('Todas as janelas internacionais desta temporada já foram disputadas.');
      return;
    }
    const nextDay = Math.min(...unplayed.map((f) => f.day));
    const sim = simulateInternationalWindow(gameState, nextDay);
    setNationalTeamFeedback(
      sim.highlights.length > 0
        ? `Data FIFA simulada (${sim.playedCount} jogos): ${sim.highlights.slice(0, 2).join(' · ')}`
        : 'Nenhuma partida internacional pendente.'
    );
    commitGameState(sim.state, 'Data FIFA salva');
  };

  const handleAssumeNationalTeam = (teamId: string) => {
    if (!gameState) return;
    const team = (gameState.nationalTeams ?? []).find((t) => t.id === teamId);
    if (!team) return;
    const nextTeams = (gameState.nationalTeams ?? []).map((t) =>
      t.id === teamId ? { ...t, coachName: gameState.coach.name } : t
    );
    const nextState: GameState = {
      ...gameState,
      careerMode: 'dual',
      userNationalTeamId: teamId,
      nationalTeams: nextTeams,
      pendingCutscene: {
        id: `cut-nt-${gameState.seasonYear}-d${gameState.currentDay}-${teamId}`,
        kind: 'call_up',
        title: `Novo Técnico da ${team.name}`,
        subtitle: `${gameState.coach.name} assume o comando internacional em carreira dupla!`,
        badgeText: team.shortName,
      },
      updatedAt: new Date().toISOString(),
    };
    setNationalTeamFeedback(`Você assumiu o comando da ${team.name} em Carreira Dupla!`);
    commitGameState(nextState, 'Seleção assumida');
  };

  const handleAcceptNationalTeamInvite = (inviteId: string) => {
    if (!gameState) return;
    const res = acceptNationalTeamInvite(gameState, inviteId);
    if (res.error) {
      setNationalTeamFeedback(res.error);
    } else {
      setNationalTeamFeedback(res.message);
      commitGameState(res.state, 'Convite de seleção aceito');
    }
  };

  const handleDeclineNationalTeamInvite = (inviteId: string) => {
    if (!gameState) return;
    const next = declineNationalTeamInvite(gameState, inviteId);
    setNationalTeamFeedback('Convite de seleção recusado.');
    commitGameState(next);
  };

  const handleTriggerAwardsCeremony = (winnerName: string, clubName: string) => {
    if (!gameState) return;
    commitGameState({
      ...gameState,
      pendingCutscene: {
        id: `cut-awards-${gameState.seasonYear}-d${gameState.currentDay}`,
        kind: 'awards',
        title: `Bola de Ouro ${gameState.seasonYear}: ${winnerName}`,
        subtitle: `Cerimônia oficial de premiação destaca ${winnerName} (${clubName}) pelo desempenho real da temporada.`,
        badgeText: `GALA ${gameState.seasonYear}`,
      },
    });
  };

  if (phase === 'title') {
    return (
      <>
        <TitleScreen
          saves={saveSummaries}
          savesHydrated={savesHydrated}
          settings={settings}
          activeDataProfile={activeDataProfile}
          onNewGame={handleStartNewGame}
          onContinue={handleContinueLatest}
          onLoadSaveState={handleLoadSaveState}
          onStartChallenge={handleStartChallenge}
          onUpdateSettings={handleUpdateSettings}
          showDataPacks={!storePublicBuild}
          onOpenDataPacks={() => {
            if (!storePublicBuild) setDataPackModalOpen(true);
          }}
        />
        {!storePublicBuild && (
          <DataPackModal
            isOpen={dataPackModalOpen}
            activeProfile={activeDataProfile}
            allowFallback={allowDataPackFallback}
            onChangeAllowFallback={setAllowDataPackFallback}
            onClose={() => setDataPackModalOpen(false)}
            onProfileUpdated={(nextProfile) => {
              const effectiveProfile: DataProfileId = storePublicBuild ? 'fictional' : nextProfile;
              persistDataProfile(effectiveProfile);
              setActiveDataProfile(effectiveProfile);
            }}
          />
        )}
      </>
    );
  }

  if (
    phase === 'new_game_career_type' ||
    phase === 'new_game_country' ||
    phase === 'new_game_league' ||
    phase === 'new_game_club' ||
    phase === 'new_game_coach' ||
    phase === 'new_game_summary'
  ) {
    const stepMap: Record<
      | 'new_game_career_type'
      | 'new_game_country'
      | 'new_game_league'
      | 'new_game_club'
      | 'new_game_coach'
      | 'new_game_summary',
      WizardStepId
    > = {
      new_game_career_type: 'career_type',
      new_game_country: 'country',
      new_game_league: 'league',
      new_game_club: 'club',
      new_game_coach: 'coach',
      new_game_summary: 'summary',
    };
    const wizardPack =
      storePublicBuild || activeDataProfile === 'fictional'
        ? getActiveDataPack(regionId)
        : loadPrivateDataPack(regionId);

    return (
      <>
        <Suspense fallback={<ScreenLoadingSkeleton variant="newsprint" label="Preparando caderno de nova carreira..." />}>
          <LazyNewGameWizard
          step={stepMap[phase]}
          careerMode={careerMode}
          regionId={regionId}
          selectedLeagueId={selectedLeagueId}
          selectedClubId={selectedClubId}
          selectedNationalTeamId={selectedNationalTeamId}
          coachDraft={coachDraft}
          activeDataProfile={storePublicBuild ? 'fictional' : activeDataProfile}
          activeDataPack={wizardPack}
          onChangeCareerMode={setCareerMode}
          onChangeRegion={handleChangeWizardRegion}
          onSelectLeague={handleSelectLeague}
          onSelectClub={setSelectedClubId}
          onSelectNationalTeam={setSelectedNationalTeamId}
          onChangeCoach={setCoachDraft}
          onBack={() => {
            if (phase === 'new_game_career_type') setPhase('title');
            else if (phase === 'new_game_country') setPhase('new_game_career_type');
            else if (phase === 'new_game_league')
              setPhase('new_game_country');
            else if (phase === 'new_game_club') setPhase('new_game_league');
            else if (phase === 'new_game_coach') setPhase('new_game_club');
            else setPhase('new_game_coach');
          }}
          onNextStep={() => {
            if (phase === 'new_game_career_type')
              setPhase('new_game_country');
            else if (phase === 'new_game_country') setPhase('new_game_league');
            else if (phase === 'new_game_league') setPhase('new_game_club');
            else if (phase === 'new_game_club') setPhase('new_game_coach');
            else if (phase === 'new_game_coach') setPhase('new_game_summary');
          }}
          onConfirmCareer={handleConfirmCareer}
          />
        </Suspense>
      </>
    );
  }

  if (!gameState) return null;

  const activeStageMode: InteractiveSceneMode | null = (() => {
    if (manualStageMode) {
      if (manualStageMode.kind === 'scene' && gameState.pendingScene) {
        return { kind: 'scene', scene: gameState.pendingScene };
      }
      if (manualStageMode.kind === 'press' && gameState.pendingPress) {
        return { kind: 'press', press: gameState.pendingPress };
      }
      if (manualStageMode.kind === 'conversation') {
        const liveConv = (gameState.conversations ?? []).find(
          (c) => c.id === manualStageMode.conversation.id && !c.resolved
        );
        if (liveConv) {
          return {
            kind: 'conversation',
            conversation: { ...liveConv, day: conversationSceneDay(liveConv, gameState) },
          };
        }
      }
    }
    if (
      gameState.pendingScene &&
      gameState.pendingScene.id !== dismissedSceneId &&
      !gameState.pendingCutscene
    ) {
      return { kind: 'scene', scene: gameState.pendingScene };
    }
    return null;
  })();

  const handleDismissStage = () => {
    if (activeStageMode?.kind === 'scene') {
      setDismissedSceneId(activeStageMode.scene.id);
    }
    if (activeStageMode?.kind === 'press') {
      handleSkipPress();
      return;
    }
    if (activeStageMode?.kind === 'conversation') {
      handleSkipConversation(activeStageMode.conversation.id);
      return;
    }
    setManualStageMode(null);
  };

  return (
    <>
      <GameShell
        state={gameState}
        activeScreen={activeScreen}
        paused={paused}
        settings={settings}
        saveStatus={saveStatus}
        advancingInfo={advancingInfo}
        canGoBack={screenHistory.length > 0}
        onBackScreen={goBackScreen}
        onSelectScreen={navigateScreen}
        onAdvanceDay={handleAdvanceDay}
        onAdvanceToMatchday={handleAdvanceToMatchday}
        onOpenHoliday={handleOpenHoliday}
        holidayRunning={holiday.isRunning}
        holidayPillSlot={
          (holiday.isRunning || holiday.isPaused) &&
          holiday.isMinimized &&
          holiday.progress &&
          holiday.summary ? (
            <HolidayMinimizedPill
              progress={holiday.progress}
              summary={holiday.summary}
              isRunning={holiday.isRunning}
              isPaused={holiday.isPaused}
              onExpand={() => {
                holiday.setMinimized(false);
                setHolidayModalOpen(true);
              }}
              onPause={holiday.pauseHoliday}
              onResume={holiday.resumeHoliday}
              onStop={() => {
                holiday.stopHoliday();
                setHolidayModalOpen(true);
              }}
            />
          ) : null
        }
        onTogglePause={setPaused}
        onSaveNow={() => commitGameState(gameState, 'Salvo manualmente')}
        onLoadSaveState={handleLoadSaveState}
        onSavedSlot={(saved) => {
          saveGameState(saved);
          setSaveSummaries(listSaveSummaries());
          setGameState(saved);
          latestGameStateRef.current = saved;
        }}
        onOpenSeasonEnd={() => setSeasonEndModalOpen(true)}
        onOpenDiagnostics={() => setDiagnosticsOpen(true)}
        onExportCurrentSave={() => triggerJsonDownload(gameState)}
        onUpdateSettings={handleUpdateSettings}
        onExitToTitle={() => {
          if (!confirmLeaveLiveMatch()) return;
          holiday.clearSummary();
          setHolidayModalOpen(false);
          commitGameState(gameState);
          setPaused(false);
          setPhase('title');
        }}
      >
        {activeScreen === 'dashboard' && (
          <Suspense fallback={<ScreenLoadingSkeleton label="Carregando Gabinete..." />}>
          <LazyDashboardView
            state={gameState}
            onNavigate={navigateScreen}
            onAdvanceDay={handleAdvanceDay}
            onAdvanceToMatchday={handleAdvanceToMatchday}
            onAdvanceToNextEvent={handleAdvanceToNextEvent}
            onOpenHoliday={handleOpenHoliday}
            onDismissOnboarding={handleDismissOnboarding}
            onOnboardingEvent={handleOnboardingEvent}
            onResolveScene={handleResolveScene}
            onSkipScene={handleSkipScene}
            onOpenImmersiveScene={() => {
              setDismissedSceneId(null);
              if (gameState.pendingScene) {
                setManualStageMode({ kind: 'scene', scene: gameState.pendingScene });
              }
            }}
            onOpenImmersivePress={() => {
              if (gameState.pendingPress) {
                setManualStageMode({ kind: 'press', press: gameState.pendingPress });
              }
            }}
            onOpenImmersiveConversation={(conversation) => {
              setManualStageMode({ kind: 'conversation', conversation });
            }}
            onOpenSeasonEnd={() => setSeasonEndModalOpen(true)}
            onInteractSocialPost={handleInteractSocialPost}
          />
          </Suspense>
        )}

        {activeScreen === 'squad' && (
          <SquadView
            state={gameState}
            initialIntent={navIntent}
            actionFeedback={squadFeedback}
            onRenewContract={handleRenewContract}
            onSellPlayer={handleSellPlayer}
            onLoanPlayer={handleLoanPlayer}
            onToggleLoanList={handleToggleLoanList}
            onAcceptLoanOffer={handleAcceptLoanOffer}
            onRejectLoanOffer={handleRejectLoanOffer}
            onAnswerConversation={handleAnswerConversation}
            onSetIndividualTraining={handleSetIndividualTraining}
            onSetPositionRetraining={handleSetPositionRetraining}
            onCreateMentoringPair={handleCreateMentoringPair}
            onRemoveMentoringPair={handleRemoveMentoringPair}
            onMedicalRiskDecision={handleMedicalRiskDecision}
            onRegisterPromise={handleRegisterPromise}
            onHoldTeamMeeting={handleHoldTeamMeeting}
            onPraisePlayer={handlePraisePlayer}
            onCriticizePlayer={handleCriticizePlayer}
            onReassignShirtNumber={handleReassignShirtNumber}
          />
        )}

        {activeScreen === 'tactics' && (
          <Suspense fallback={<ScreenLoadingSkeleton label="Carregando Prancheta Tática..." />}>
          <LazyTacticsView
            state={gameState}
            onUpdateTactics={handleUpdateTactics}
            onSwapPlayers={handleSwapPlayers}
          />
          </Suspense>
        )}

        {activeScreen === 'matchday' && (
          <Suspense fallback={<ScreenLoadingSkeleton label="Preparando Dia de Jogo..." />}>
          <LazyMatchdayView
            state={gameState}
            settings={settings}
            onCommitSimulatedState={(next) => commitGameState(next, 'Rodada salva')}
            onAdvanceDay={handleAdvanceDay}
            onAdvanceToMatchday={handleAdvanceToMatchday}
            onAdvanceToNextEvent={handleAdvanceToNextEvent}
            onOnboardingEvent={handleOnboardingEvent}
            onUpdateOpponentInstruction={handleUpdateOpponentInstruction}
            onApplyCounterTactic={handleUpdateTactics}
            onApplyTrainingAdjustment={handleApplyTrainingAdjustment}
            onToggleSound={() => handleUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
            onUpdateSettings={handleUpdateSettings}
            onNavigate={navigateScreen}
            onLiveMatchActiveChange={(active) => {
              liveMatchActiveRef.current = active;
            }}
          />
          </Suspense>
        )}

        {(activeScreen === 'world' ||
          activeScreen === 'standings' ||
          activeScreen === 'awards' ||
          activeScreen === 'leagues' ||
          activeScreen === 'national_team') && (
          <WorldHubView
            state={gameState}
            onOpenHoliday={handleOpenHoliday}
            initialTab={
              (activeScreen === 'awards'
                ? 'awards'
                : activeScreen === 'leagues'
                  ? 'trophies'
                  : activeScreen === 'national_team'
                    ? 'national_team'
                    : 'standings') as WorldTabId
            }
            initialIntent={navIntent}
            onNavigate={navigateScreen}
            onTriggerAwardsCeremony={handleTriggerAwardsCeremony}
            onToggleCallUp={handleToggleNationalCallUp}
            onAutoPickSquad={handleAutoPickNationalSquad}
            onSetNaturalizationRule={handleSetNationalNaturalization}
            onSimulateNextWindow={handleSimulateNextInternationalWindow}
            onAssumeNationalTeam={handleAssumeNationalTeam}
            onAcceptNationalTeamInvite={handleAcceptNationalTeamInvite}
            onDeclineNationalTeamInvite={handleDeclineNationalTeamInvite}
            nationalTeamFeedback={nationalTeamFeedback}
          />
        )}

        {activeScreen === 'press' && (
          <PressHubView
            state={gameState}
            initialIntent={navIntent}
            onNavigate={navigateScreen}
            onMarkNewsRead={handleMarkNewsRead}
            onAnswerPress={handleAnswerPress}
            onOpenImmersivePress={() => {
              if (gameState.pendingPress) {
                setManualStageMode({ kind: 'press', press: gameState.pendingPress });
              }
            }}
            onInteractSocialPost={handleInteractSocialPost}
          />
        )}

        {(activeScreen === 'club_ops' || activeScreen === 'club') && (
          <Suspense
            fallback={
              <ScreenLoadingSkeleton
                label={activeScreen === 'club' ? 'Carregando Clube e Finanças...' : 'Carregando Mercado...'}
              />
            }
          >
          <LazyClubOpsView
            state={gameState}
            surfaceMode={activeScreen === 'club' ? 'club' : 'market'}
            initialIntent={navIntent}
            onSetTrainingFocus={handleSetTraining}
            onSetTrainingIntensity={handleSetTrainingIntensity}
            onSetTicketPrice={handleSetTicketPrice}
            onRepayDebt={handleRepayDebt}
            onTakeCredit={handleTakeCredit}
            onSignNamingRights={handleSignNamingRights}
            onResolveBudgetBargain={handleResolveBudgetBargain}
            onInaugurateLegendBust={handleInaugurateLegendBust}
            onSignFreeAgent={handleSignFreeAgent}
            onBuyPlayer={handleBuyPlayer}
            onNegotiateTransfer={handleNegotiateTransfer}
            onToggleShortlist={handleToggleShortlist}
            onSetScoutingAssignment={handleSetScoutingAssignment}
            onHireStaff={handleHireStaff}
            onUpgradeFacility={handleUpgradeFacility}
            onRequestBoardFavor={handleRequestBoardFavor}
            onScoutYouth={handleScoutYouth}
            onStartYouthScoutMission={handleStartYouthScoutMission}
            onCancelYouthScoutMission={handleCancelYouthScoutMission}
            onPromoteYouth={handlePromoteYouth}
            onAnswerPress={handleAnswerPress}
            onMarkNewsRead={handleMarkNewsRead}
            onAcceptManagerJob={handleAcceptManagerJob}
            onApplyManagerJob={handleApplyManagerJob}
            onCompleteManagerInterview={handleCompleteManagerInterview}
            onRefreshManagerMarket={handleRefreshManagerMarket}
            onApplyEditorState={handleApplyEditorState}
            onAcceptIncomingOffer={handleAcceptIncomingOffer}
            onRejectIncomingOffer={handleRejectIncomingOffer}
            onCounterIncomingOffer={handleCounterIncomingOffer}
            onSignBosman={handleSignBosman}
            onSignLoanWithOption={handleSignLoanWithOption}
            onExerciseLoanOption={handleExerciseLoanOption}
            onRenewOwnPlayer={(pid) => handleRenewContract(pid)}
            onOnboardingEvent={handleOnboardingEvent}
            actionFeedback={clubOpsFeedback}
            economyMode={Boolean(settings.economyMode)}
          />
          </Suspense>
        )}
      </GameShell>

      <EndOfSeasonModal
        state={gameState}
        isOpen={seasonEndModalOpen}
        onClose={() => setSeasonEndModalOpen(false)}
        onStartNextSeason={handleStartNextSeason}
      />

      <HolidaySimulatorModal
        isOpen={holidayModalOpen && !holiday.isMinimized}
        state={gameState}
        isRunning={holiday.isRunning}
        isPaused={holiday.isPaused}
        progress={holiday.progress}
        summary={holiday.summary}
        initialConfig={holiday.config}
        onClose={() => setHolidayModalOpen(false)}
        onStart={(preset, cfg, opts) => {
          holiday.startHoliday(preset, cfg, opts);
          if (opts?.startMinimized) {
            setHolidayModalOpen(false);
          }
        }}
        onPause={holiday.pauseHoliday}
        onResume={holiday.resumeHoliday}
        onStop={holiday.stopHoliday}
        onMinimize={() => {
          holiday.setMinimized(true);
          setHolidayModalOpen(false);
        }}
        onClearSummary={holiday.clearSummary}
        onNavigateToEvent={(screen, intent) => {
          navigateScreen(screen, intent);
        }}
      />

      <DiagnosticsModal
        isOpen={diagnosticsOpen}
        state={gameState}
        onApplyRepairedState={(repaired, note) => commitGameState(repaired, note)}
        onClose={() => setDiagnosticsOpen(false)}
      />

      <ContextualCutsceneOverlay
        cutscene={gameState.pendingCutscene}
        settings={settings}
        onDismiss={() => commitGameState(dismissPendingCutscene(gameState))}
      />

      {activeStageMode && (
        <Suspense fallback={null}>
          <LazyInteractiveSceneStage
            mode={activeStageMode}
            state={gameState}
            onResolveScene={handleResolveScene}
            onSkipScene={handleSkipScene}
            onAnswerPress={handleAnswerPress}
            onAnswerConversation={handleAnswerConversation}
            onDismiss={handleDismissStage}
          />
        </Suspense>
      )}

      {(() => {
        const hasBlockingOverlay =
          Boolean(gameState.pendingCutscene) ||
          Boolean(activeStageMode) ||
          seasonEndModalOpen ||
          (holidayModalOpen && !holiday.isMinimized);
        const pendingPresentation = hasBlockingOverlay ? null : peekPresentationEvent(gameState);
        const activeTransferEvent =
          pendingPresentation && pendingPresentation.type === 'TransferCompleted'
            ? (pendingPresentation as PresentationEvent<TransferPresentationPayload>)
            : null;
        const activeFarewellEvent =
          pendingPresentation && pendingPresentation.type === 'PlayerFarewell'
            ? (pendingPresentation as PresentationEvent<PlayerFarewellPayload>)
            : null;
        const activeMilestoneEvent =
          pendingPresentation &&
          (pendingPresentation.type === 'DerbyStarted' ||
            pendingPresentation.type === 'SeasonWon' ||
            pendingPresentation.type === 'PromotionConfirmed' ||
            pendingPresentation.type === 'RelegationConfirmed' ||
            pendingPresentation.type === 'BoardMeetingRequired')
            ? (pendingPresentation as PresentationEvent<MilestonePresentationPayload>)
            : null;
        const activeFactualEvent =
          pendingPresentation && !activeTransferEvent && !activeFarewellEvent && !activeMilestoneEvent
            ? pendingPresentation
            : null;
        const isEconomyOrReduced = Boolean(settings.economyMode || settings.reduceMotion);
        return (
          <>
            {activeTransferEvent && (
              <Suspense fallback={null}>
                <LazyTransferPresentationOverlay
                  event={activeTransferEvent}
                  economyMode={isEconomyOrReduced}
                  onConfirmShirtNumber={handleConfirmShirtNumber}
                  onComplete={() => {
                    handleCompletePresentationEvent(activeTransferEvent.id);
                  }}
                />
              </Suspense>
            )}
            {activeFarewellEvent && (
              <Suspense fallback={null}>
                <LazyPlayerFarewellOverlay
                  event={activeFarewellEvent}
                  economyMode={isEconomyOrReduced}
                  onComplete={() => {
                    handleCompletePresentationEvent(activeFarewellEvent.id);
                  }}
                />
              </Suspense>
            )}
            <MilestonePresentationOverlay
              event={activeMilestoneEvent}
              economyMode={isEconomyOrReduced}
              onDefer={handleDeferPresentationEvent}
              onComplete={(id, nav) => {
                handleCompletePresentationEvent(id);
                if (nav === 'club_ops') {
                  navigateScreen('club', { clubOpsTab: 'board_press' });
                } else if (nav) {
                  navigateScreen(nav);
                }
              }}
            />
            <FactualPresentationOverlay
              event={activeFactualEvent}
              onDefer={handleDeferPresentationEvent}
              onComplete={handleCompletePresentationEvent}
            />
          </>
        );
      })()}
    </>
  );
}
