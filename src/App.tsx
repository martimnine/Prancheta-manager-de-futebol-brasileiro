import { useCallback, useEffect, useRef, useState } from 'react';
import { LegacyWorkbench } from './components/LegacyWorkbench';
import { AssetLibraryModal } from './components/game/AssetLibraryModal';
import { AwardsRankingsView } from './components/game/AwardsRankingsView';
import { ClubOpsView } from './components/game/ClubOpsView';
import { ContextualCutsceneOverlay } from './components/game/ContextualCutsceneOverlay';
import { DashboardView } from './components/game/DashboardView';
import { DiagnosticsModal } from './components/game/DiagnosticsModal';
import { EndOfSeasonModal } from './components/game/EndOfSeasonModal';
import { DataPackModal } from './components/game/DataPackModal';
import { GameShell, type AdvancingCalendarInfo } from './components/game/GameShell';
import {
  InteractiveSceneStage,
  PlayerFarewellOverlay,
  TransferPresentationOverlay,
  type InteractiveSceneMode,
} from './components/game/InteractiveSceneStage';
import { LandscapeOrientationBanner } from './components/game/LandscapeOrientationBanner';
import { LeaguesTrophiesView } from './components/game/LeaguesTrophiesView';
import { MatchdayView } from './components/game/MatchdayView';
import { NationalTeamView } from './components/game/NationalTeamView';
import {
  DEFAULT_COACH_APPEARANCE,
  NewGameWizard,
  type WizardStepId,
} from './components/game/NewGameWizard';
import { SquadView } from './components/game/SquadView';
import { StandingsView } from './components/game/StandingsView';
import { TacticsView } from './components/game/TacticsView';
import { TitleScreen } from './components/game/TitleScreen';
import { createGameStateFromDataPack } from './data/packs/loader';
import {
  getActiveDataProfile,
  isStorePublicBuild,
  loadPrivateDataPack,
  setActiveDataProfile as persistDataProfile,
} from './data/packs/storage';
import type { DataProfileId } from './data/packs/types';
import { CHALLENGE_SCENARIOS, CLUB_TEMPLATES, LEAGUE_TEMPLATES } from './data/seed/clubs';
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
  advanceDay,
  advanceToMatchdaySmart,
  answerPlayerConversation,
  answerPressConference,
  assignSigningShirtNumber,
  buyPlayerFromClub,
  dismissPendingCutscene,
  getUserClub,
  hireStaffMember,
  interactSocialPost,
  isMatchDay,
  loanOutPlayer,
  markAllNewsRead,
  negotiateTransferOffer,
  promoteYouthPlayer,
  rejectLoanOffer,
  renewPlayerContractCustom,
  requestBoardFavor,
  resolveCareerScene,
  scoutNewYouthProspect,
  sellPlayerFromClub,
  setPlayerIndividualTraining,
  setScoutingAssignment,
  setTrainingFocus,
  setTrainingIntensity,
  setUserTicketPrice,
  signFreeAgent,
  skipCareerScene,
  startNextSeason,
  swapClubPlayersInLineup,
  togglePlayerLoanList,
  toggleShortlistPlayer,
  updateUserTactics,
  upgradeClubFacility,
} from './game/simulationLoop';
import {
  buildPlayerFarewellEvent,
  buildTransferPresentationEvent,
  computeClubIdentificationTier,
  type PlayerFarewellPayload,
  type PresentationEvent,
  type TransferPresentationPayload,
} from './game/presentationEvents';
import {
  completePresentationEvent,
  enqueuePresentationEvent,
  peekPresentationEvent,
} from './game/presentationQueue';
import {
  exportSaveJson,
  getLatestSave,
  hydrateSettingsFromIndexedDb,
  listSaveSummaries,
  loadSettings,
  saveGameState,
  saveSettings,
  syncIndexedDbSlotsToLocal,
} from './game/storage';
import type {
  AppPhase,
  CareerMode,
  Cm16TeamInstructions,
  CoachProfile,
  CustomTacticSlot,
  DefensiveLine,
  FieldWidth,
  FormationId,
  GameSettings,
  GameState,
  IndividualTrainingFocus,
  MatchTempo,
  Mentality,
  Pressing,
  RegionId,
  SaveSlotSummary,
  ScoutingAssignmentId,
  ScreenId,
  SlotRoleAssignment,
  TacticalStyle,
  ThemeMode,
  TrainingFocus,
} from './game/types';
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

function resolveDocumentTheme(mode: ThemeMode): 'stadium' | 'light' | 'dark' {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'stadium';
  }
  return mode;
}

export default function App() {
  const [legacyMode, setLegacyMode] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [saveSummaries, setSaveSummaries] = useState<SaveSlotSummary[]>(() => listSaveSummaries());

  const [initialBoot] = useState(() => {
    if (shouldAutostart()) {
      const existing = getLatestSave();
      if (existing) {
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

  const [phase, setPhase] = useState<AppPhase>(initialBoot.phase);
  const [gameState, setGameState] = useState<GameState | null>(initialBoot.state);
  const latestGameStateRef = useRef<GameState | null>(initialBoot.state);
  latestGameStateRef.current = gameState;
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
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [screenHistory, setScreenHistory] = useState<ScreenId[]>([]);
  const [paused, setPaused] = useState(false);
  const [seasonEndModalOpen, setSeasonEndModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [advancingInfo, setAdvancingInfo] = useState<AdvancingCalendarInfo | null>(null);
  const advancingLockRef = useRef(false);
  const advanceTimersRef = useRef<number[]>([]);
  const saveStatusTimerRef = useRef<number | null>(null);
  const [clubOpsFeedback, setClubOpsFeedback] = useState<string | null>(null);
  const [nationalTeamFeedback, setNationalTeamFeedback] = useState<string | null>(null);
  const storePublicBuild = isStorePublicBuild();
  const [activeDataProfile, setActiveDataProfile] = useState<DataProfileId>(() =>
    getActiveDataProfile()
  );
  const [allowDataPackFallback, setAllowDataPackFallback] = useState(true);
  const [dataPackModalOpen, setDataPackModalOpen] = useState(false);
  const [assetLibraryOpen, setAssetLibraryOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);

  useEffect(() => {
    try {
      if (!legacyMode && window.location.hash === '#diagnostico') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // ignore history errors
    }
    setSaveSummaries(listSaveSummaries());
    void hydrateSettingsFromIndexedDb()
      .then((idbSettings) => {
        if (idbSettings) setSettings(idbSettings);
      })
      .catch(() => {});
    void syncIndexedDbSlotsToLocal()
      .then(() => {
        setSaveSummaries(listSaveSummaries());
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      for (const timerId of advanceTimersRef.current) {
        window.clearTimeout(timerId);
      }
      advanceTimersRef.current = [];
      if (saveStatusTimerRef.current !== null) {
        window.clearTimeout(saveStatusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const applyAppearance = () => {
      const resolved = resolveDocumentTheme(settings.theme);
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.textScale = settings.textSize;
      document.documentElement.dataset.reduceMotion = String(Boolean(settings.reduceMotion));
      document.documentElement.dataset.oneHand = String(Boolean(settings.oneHandMode));
      document.documentElement.dataset.economy = String(Boolean(settings.economyMode));
    };
    applyAppearance();

    if (settings.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyAppearance);
      return () => mq.removeEventListener('change', applyAppearance);
    }
    return undefined;
  }, [settings.theme, settings.textSize, settings.reduceMotion, settings.oneHandMode, settings.economyMode]);

  useEffect(() => {
    if (legacyMode) {
      document.body.dataset.state = 'legacy';
    } else if (phase === 'playing') {
      document.body.dataset.state = paused ? 'paused' : 'playing';
    } else {
      document.body.dataset.state = 'title';
    }
  }, [legacyMode, phase, paused]);

  const navigateScreen = useCallback((next: ScreenId) => {
    setClubOpsFeedback(null);
    setActiveScreen((prev) => {
      if (prev !== next) {
        setScreenHistory((hist) => [...hist.slice(-11), prev]);
      }
      return next;
    });
  }, []);

  const goBackScreen = useCallback(() => {
    setClubOpsFeedback(null);
    setScreenHistory((hist) => {
      if (hist.length === 0) return hist;
      const last = hist[hist.length - 1];
      setActiveScreen(last);
      return hist.slice(0, -1);
    });
  }, []);

  const commitGameState = useCallback(
    (next: GameState, statusMsg?: string) => {
      latestGameStateRef.current = next;
      setGameState((prev) => {
        if (!prev?.seasonFinished && next.seasonFinished) {
          setSeasonEndModalOpen(true);
        }
        return next;
      });
      saveGameState(next);
      setSaveSummaries(listSaveSummaries());
      if (statusMsg) {
        setSaveStatus(statusMsg);
        if (saveStatusTimerRef.current !== null) {
          window.clearTimeout(saveStatusTimerRef.current);
        }
        saveStatusTimerRef.current = window.setTimeout(() => {
          setSaveStatus(null);
          saveStatusTimerRef.current = null;
        }, 2300);
      }
    },
    []
  );

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleCompletePresentationEvent = useCallback(
    (eventId: string) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      commitGameState({ ...current, ...completePresentationEvent(current, eventId) });
    },
    [commitGameState]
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

  const handleInteractSocialPost = useCallback(
    (
      postId: string,
      action: 'like' | 'save' | 'repost' | 'reply',
      replyText?: string
    ) => {
      const current = latestGameStateRef.current;
      if (!current) return;
      const next = interactSocialPost(current, postId, action, replyText);
      const msg =
        action === 'reply'
          ? 'Resposta publicada na rede social'
          : action === 'repost'
            ? 'Publicação repostada'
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
    if (effectiveProfile === 'private-real') {
      const priv = loadPrivateDataPack(reg);
      const leagueComp = priv.competitions.find((c) => c.type === 'league') ?? priv.competitions[0];
      if (leagueComp) setSelectedLeagueId(leagueComp.id);
      const firstClub =
        priv.clubs.find((c) => c.competitionId === leagueComp?.id || c.leagueId === leagueComp?.id) ??
        priv.clubs[0];
      if (firstClub) setSelectedClubId(firstClub.id);
      setSelectedNationalTeamId(priv.nationalTeams?.[0]?.id ?? NATIONAL_TEAM_SEEDS[0].id);
    } else {
      setSelectedLeagueId(LEAGUE_TEMPLATES[0].id);
      setSelectedClubId(CLUB_TEMPLATES[0].id);
      setSelectedNationalTeamId(FICTIONAL_NATIONAL_TEAM_SEEDS[0].id);
    }
  };

  const handleStartNewGame = () => {
    syncWizardDefaultsFor(activeDataProfile, regionId);
    setPhase('new_game_career_type');
  };

  const handleChangeWizardProfile = (nextProfile: DataProfileId) => {
    const effectiveProfile: DataProfileId = storePublicBuild ? 'fictional' : nextProfile;
    persistDataProfile(effectiveProfile);
    setActiveDataProfile(effectiveProfile);
    syncWizardDefaultsFor(effectiveProfile, regionId);
  };

  const handleChangeWizardRegion = (nextRegion: RegionId) => {
    setRegionId(nextRegion);
    syncWizardDefaultsFor(activeDataProfile, nextRegion);
  };

  const handleSelectLeague = (leagueId: string) => {
    setSelectedLeagueId(leagueId);
    if (!storePublicBuild && activeDataProfile === 'private-real') {
      const priv = loadPrivateDataPack(regionId);
      const matchClub =
        priv.clubs.find((c) => c.competitionId === leagueId || c.leagueId === leagueId) ??
        priv.clubs[0];
      if (matchClub) {
        setSelectedClubId(matchClub.id);
        return;
      }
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
    const latest = getLatestSave();
    if (!latest) return;
    setGameState(latest);
    setActiveScreen('dashboard');
    setScreenHistory([]);
    setPaused(false);
    setPhase('playing');
  };

  const handleLoadSaveState = (loaded: GameState) => {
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

  const handleConfirmCareer = () => {
    let created: GameState | undefined;
    const ntId = careerMode === 'national' || careerMode === 'dual' ? selectedNationalTeamId : null;
    if (!storePublicBuild && activeDataProfile === 'private-real') {
      const priv = loadPrivateDataPack(regionId);
      const res = createGameStateFromDataPack(priv, {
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
        setSaveStatus(res.error ?? 'Erro ao carregar base privada.');
        return;
      }
    } else {
      created = createNewGameState({
        userClubId: selectedClubId,
        leagueId: selectedLeagueId,
        coach: coachDraft,
        careerMode,
        regionId,
        userNationalTeamId: ntId,
        includeLowerDivisions: true,
      });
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

  const handleAdvanceDay = () => {
    if (!gameState || advancingLockRef.current) return;
    const nextState = advanceDay(gameState);
    const fromCompact = formatCompactCareerDate(gameState.currentDay, gameState.seasonYear);
    const toFull = formatCareerDate(nextState.currentDay, nextState.seasonYear);
    const toCompact = formatCompactCareerDate(nextState.currentDay, nextState.seasonYear);
    const totalMs = settings.reduceMotion ? 110 : 260;

    clearAdvanceTimers();
    advancingLockRef.current = true;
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

  const handleAdvanceToMatchday = () => {
    if (!gameState || advancingLockRef.current) return;
    const res = advanceToMatchdaySmart(gameState);
    const daysDiff = Math.max(0, res.state.currentDay - gameState.currentDay);

    if (daysDiff === 0) {
      const immediateMsg =
        res.stopReason ?? (isMatchDay(res.state) ? 'Dia de Jogo!' : undefined);
      commitGameState(res.state, immediateMsg);
      return;
    }

    const totalMs = settings.reduceMotion ? 140 : 420;
    const stepCount = Math.min(daysDiff, 5);
    const isTargetMatchday = isMatchDay(res.state);
    const stepLabel = isTargetMatchday
      ? 'Avançando até o Dia de Jogo...'
      : 'Processando calendário...';

    const checkpoints: number[] = [];
    for (let s = 1; s <= stepCount; s++) {
      const mappedDay =
        s === stepCount
          ? res.state.currentDay
          : gameState.currentDay + Math.max(1, Math.round((daysDiff * s) / stepCount));
      checkpoints.push(mappedDay);
    }

    clearAdvanceTimers();
    advancingLockRef.current = true;

    const firstTargetDay = checkpoints[0];
    setAdvancingInfo({
      fromDate: formatCompactCareerDate(gameState.currentDay, gameState.seasonYear),
      toDate: formatCompactCareerDate(firstTargetDay, res.state.seasonYear),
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
          fromDate: formatCompactCareerDate(prevDay, res.state.seasonYear),
          toDate: formatCompactCareerDate(currDay, res.state.seasonYear),
          label: stepLabel,
          progress: Math.min(96, Math.round(((idx + 1) / (stepCount + 0.15)) * 100)),
        });
      }, delay);
      timers.push(t);
    }

    const toFull = formatCareerDate(res.state.currentDay, res.state.seasonYear);
    const finishTimer = window.setTimeout(() => {
      advancingLockRef.current = false;
      setAdvancingInfo(null);
      const toastMsg =
        res.stopReason ??
        (isTargetMatchday
          ? 'Dia de Jogo!'
          : daysDiff === 1
            ? `${toFull} · Dia avançado`
            : `${toFull} · +${daysDiff} dias`);
      commitGameState(res.state, toastMsg);
    }, totalMs);
    timers.push(finishTimer);

    advanceTimersRef.current = timers;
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
    autoPick?: boolean;
  }) => {
    if (!gameState) return;
    commitGameState(updateUserTactics(gameState, patch));
  };

  const handleSetIndividualTraining = (playerId: string, focus: IndividualTrainingFocus) => {
    if (!gameState) return;
    commitGameState(setPlayerIndividualTraining(gameState, playerId, focus), 'Treino individual salvo');
  };

  const handleToggleShortlist = (playerId: string) => {
    if (!gameState) return;
    commitGameState(toggleShortlistPlayer(gameState, playerId));
  };

  const handleSetScoutingAssignment = (assignmentId: ScoutingAssignmentId) => {
    if (!gameState) return;
    commitGameState(setScoutingAssignment(gameState, assignmentId), 'Missão de olheiro atualizada');
  };

  const handleSwapPlayers = (idA: string, idB: string) => {
    if (!gameState) return;
    const next = swapClubPlayersInLineup(gameState, idA, idB);
    commitGameState(next, next === gameState ? undefined : undefined);
  };

  const handleRenewContract = (playerId: string, extraYears = 1, weeklyWage?: number) => {
    if (!gameState) return;
    const res = renewPlayerContractCustom(gameState, playerId, extraYears, weeklyWage);
    if (res.error) {
      commitGameState(res.state, res.error);
    } else {
      commitGameState(res.state, 'Contrato renovado');
    }
  };

  const handleLoanPlayer = (playerId: string, targetClubId: string) => {
    if (!gameState) return;
    const res = loanOutPlayer(gameState, playerId, targetClubId);
    if (res.error) {
      commitGameState(res.state, res.error);
    } else {
      commitGameState(res.state, 'Empréstimo fechado');
    }
  };

  const handleToggleLoanList = (playerId: string) => {
    if (!gameState) return;
    const res = togglePlayerLoanList(gameState, playerId);
    if (res.error) {
      commitGameState(res.state, res.error);
    } else if (res.listed) {
      commitGameState(
        res.state,
        res.offersGenerated > 0
          ? `Listado para empréstimo (${res.offersGenerated} proposta(s))`
          : 'Listado para empréstimo'
      );
    } else {
      commitGameState(res.state, 'Removido da lista de empréstimos');
    }
  };

  const handleAcceptLoanOffer = (offerId: string) => {
    if (!gameState) return;
    const res = acceptLoanOffer(gameState, offerId);
    if (res.error) {
      commitGameState(res.state, res.error);
    } else {
      commitGameState(res.state, res.message ?? 'Proposta de empréstimo aceita');
    }
  };

  const handleRejectLoanOffer = (offerId: string) => {
    if (!gameState) return;
    commitGameState(rejectLoanOffer(gameState, offerId), 'Proposta de empréstimo recusada');
  };

  const handleSellPlayer = (playerId: string) => {
    if (!gameState) return;
    const userClubBefore = getUserClub(gameState);
    const soldPlayer = userClubBefore.players.find((p) => p.id === playerId);
    const identification = soldPlayer ? computeClubIdentificationTier(soldPlayer) : null;

    const res = sellPlayerFromClub(gameState, playerId);
    if (!res.error) {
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
            destinationClubName: 'Mercado Livre',
            transferFee: Math.round(soldPlayer.marketValue * 0.9),
            coachName: nextState.coach.name,
          },
        });
        nextState = enqueuePresentationEvent(nextState, farewellEvent) as GameState;
      }
      commitGameState(nextState, 'Venda concluída');
    }
  };

  const handleAnswerConversation = (conversationId: string, decision: 'accept' | 'decline') => {
    if (!gameState) return;
    setManualStageMode(null);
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

  const handleSetTraining = (focus: TrainingFocus) => {
    if (!gameState) return;
    commitGameState(setTrainingFocus(gameState, focus));
  };

  const handleSetTrainingIntensity = (intensity: 'leve' | 'media' | 'alta') => {
    if (!gameState) return;
    commitGameState(setTrainingIntensity(gameState, intensity), `Intensidade: ${intensity}`);
  };

  const handleSignFreeAgent = (playerId: string) => {
    if (!gameState) return;
    const res = signFreeAgent(gameState, playerId);
    if (res.error) {
      setClubOpsFeedback(res.error);
    } else {
      setClubOpsFeedback('Reforço livre integrado ao elenco.');
      const withPresentation = attachTransferPresentation(res.state, playerId, 'livre', 0);
      commitGameState(withPresentation);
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
      commitGameState(withPresentation);
    }
  };

  const handleNegotiateTransfer = (params: {
    clubId: string;
    playerId: string;
    offerAmount: number;
    sellOnRateBps: number;
    releaseClauseAmount: number;
  }) => {
    if (!gameState) return;
    const res = negotiateTransferOffer(gameState, params);
    setClubOpsFeedback(res.message);
    const nextState =
      res.outcome === 'accepted'
        ? attachTransferPresentation(
            res.state,
            params.playerId,
            'compra',
            params.offerAmount,
            params.clubId
          )
        : res.state;
    commitGameState(nextState);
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
    } else {
      setClubOpsFeedback('Infraestrutura do clube ampliada com sucesso.');
      commitGameState(res.state);
    }
  };

  const handleRequestBoardFavor = (kind: 'budget' | 'medical' | 'scout') => {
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
        id: `cut-nt-${teamId}-${Date.now()}`,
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
        id: `cut-awards-${Date.now()}`,
        kind: 'awards',
        title: `Bola de Ouro ${gameState.seasonYear}: ${winnerName}`,
        subtitle: `Cerimônia oficial de premiação destaca ${winnerName} (${clubName}) pelo desempenho real da temporada.`,
        badgeText: `GALA ${gameState.seasonYear}`,
      },
    });
  };

  if (legacyMode) {
    return (
      <LegacyWorkbench
        onBackToGame={() => {
          try {
            if (window.location.hash) {
              window.history.replaceState(
                null,
                '',
                window.location.pathname + window.location.search
              );
            }
          } catch {
            // ignore
          }
          setLegacyMode(false);
        }}
      />
    );
  }

  if (phase === 'title') {
    return (
      <>
        <LandscapeOrientationBanner
          dismissed={settings.landscapeHintDismissed}
          onDismiss={() => handleUpdateSettings({ ...settings, landscapeHintDismissed: true })}
        />
        <TitleScreen
          saves={saveSummaries}
          settings={settings}
          activeDataProfile={activeDataProfile}
          onNewGame={handleStartNewGame}
          onContinue={handleContinueLatest}
          onLoadSaveState={handleLoadSaveState}
          onStartChallenge={handleStartChallenge}
          onUpdateSettings={handleUpdateSettings}
          onOpenDataPacks={() => {
            if (!storePublicBuild) setDataPackModalOpen(true);
          }}
          onOpenAssetLibrary={() => setAssetLibraryOpen(true)}
          onOpenLegacyApkTool={() => setLegacyMode(true)}
        />
        {!storePublicBuild && (
          <DataPackModal
            isOpen={dataPackModalOpen}
            activeProfile={activeDataProfile}
            allowFallback={allowDataPackFallback}
            onChangeAllowFallback={setAllowDataPackFallback}
            onClose={() => setDataPackModalOpen(false)}
            onProfileUpdated={(nextProfile) =>
              setActiveDataProfile(storePublicBuild ? 'fictional' : nextProfile)
            }
          />
        )}
        <AssetLibraryModal
          isOpen={assetLibraryOpen}
          activeProfile={activeDataProfile}
          onClose={() => setAssetLibraryOpen(false)}
        />
      </>
    );
  }

  if (
    phase === 'new_game_profile' ||
    phase === 'new_game_career_type' ||
    phase === 'new_game_country' ||
    phase === 'new_game_league' ||
    phase === 'new_game_club' ||
    phase === 'new_game_coach' ||
    phase === 'new_game_summary'
  ) {
    const stepMap: Record<
      | 'new_game_profile'
      | 'new_game_career_type'
      | 'new_game_country'
      | 'new_game_league'
      | 'new_game_club'
      | 'new_game_coach'
      | 'new_game_summary',
      WizardStepId
    > = {
      new_game_profile: 'profile',
      new_game_career_type: 'career_type',
      new_game_country: 'country',
      new_game_league: 'league',
      new_game_club: 'club',
      new_game_coach: 'coach',
      new_game_summary: 'summary',
    };
    const privPack =
      !storePublicBuild && activeDataProfile === 'private-real'
        ? loadPrivateDataPack(regionId)
        : null;

    return (
      <>
        <LandscapeOrientationBanner
          dismissed={settings.landscapeHintDismissed}
          onDismiss={() => handleUpdateSettings({ ...settings, landscapeHintDismissed: true })}
        />
        <NewGameWizard
          step={stepMap[phase]}
          careerMode={careerMode}
          regionId={regionId}
          selectedLeagueId={selectedLeagueId}
          selectedClubId={selectedClubId}
          selectedNationalTeamId={selectedNationalTeamId}
          coachDraft={coachDraft}
          activeDataProfile={activeDataProfile}
          activeDataPack={privPack}
          onChangeProfile={handleChangeWizardProfile}
          onChangeCareerMode={setCareerMode}
          onChangeRegion={handleChangeWizardRegion}
          onOpenDataPacks={() => {
            if (!storePublicBuild) setDataPackModalOpen(true);
          }}
          onOpenAssetLibrary={() => setAssetLibraryOpen(true)}
          onSelectLeague={handleSelectLeague}
          onSelectClub={setSelectedClubId}
          onSelectNationalTeam={setSelectedNationalTeamId}
          onChangeCoach={setCoachDraft}
          onBack={() => {
            if (phase === 'new_game_profile' || phase === 'new_game_career_type') setPhase('title');
            else if (phase === 'new_game_country') setPhase('new_game_career_type');
            else if (phase === 'new_game_league') setPhase('new_game_country');
            else if (phase === 'new_game_club') setPhase('new_game_league');
            else if (phase === 'new_game_coach') setPhase('new_game_club');
            else setPhase('new_game_coach');
          }}
          onNextStep={() => {
            if (phase === 'new_game_profile') setPhase('new_game_career_type');
            else if (phase === 'new_game_career_type') setPhase('new_game_country');
            else if (phase === 'new_game_country') setPhase('new_game_league');
            else if (phase === 'new_game_league') setPhase('new_game_club');
            else if (phase === 'new_game_club') setPhase('new_game_coach');
            else if (phase === 'new_game_coach') setPhase('new_game_summary');
          }}
          onConfirmCareer={handleConfirmCareer}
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
              setActiveDataProfile(effectiveProfile);
              syncWizardDefaultsFor(effectiveProfile, regionId);
            }}
          />
        )}
        <AssetLibraryModal
          isOpen={assetLibraryOpen}
          activeProfile={activeDataProfile}
          onClose={() => setAssetLibraryOpen(false)}
        />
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
        if (liveConv) return { kind: 'conversation', conversation: liveConv };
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
    setManualStageMode(null);
  };

  return (
    <>
      <LandscapeOrientationBanner
        dismissed={settings.landscapeHintDismissed}
        onDismiss={() => handleUpdateSettings({ ...settings, landscapeHintDismissed: true })}
      />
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
        onTogglePause={setPaused}
        onSaveNow={() => commitGameState(gameState, 'Salvo manualmente')}
        onLoadSaveState={handleLoadSaveState}
        onOpenSeasonEnd={() => setSeasonEndModalOpen(true)}
        onOpenAssetLibrary={() => setAssetLibraryOpen(true)}
        onOpenDiagnostics={() => setDiagnosticsOpen(true)}
        onExportCurrentSave={() => triggerJsonDownload(gameState)}
        onUpdateSettings={handleUpdateSettings}
        onExitToTitle={() => {
          commitGameState(gameState);
          setPaused(false);
          setPhase('title');
        }}
      >
        {activeScreen === 'dashboard' && (
          <DashboardView
            state={gameState}
            onNavigate={navigateScreen}
            onAdvanceDay={handleAdvanceDay}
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
        )}

        {activeScreen === 'squad' && (
          <SquadView
            state={gameState}
            onRenewContract={handleRenewContract}
            onSellPlayer={handleSellPlayer}
            onLoanPlayer={handleLoanPlayer}
            onToggleLoanList={handleToggleLoanList}
            onAcceptLoanOffer={handleAcceptLoanOffer}
            onRejectLoanOffer={handleRejectLoanOffer}
            onAnswerConversation={handleAnswerConversation}
            onSetIndividualTraining={handleSetIndividualTraining}
          />
        )}

        {activeScreen === 'tactics' && (
          <TacticsView
            state={gameState}
            onUpdateTactics={handleUpdateTactics}
            onSwapPlayers={handleSwapPlayers}
          />
        )}

        {activeScreen === 'matchday' && (
          <MatchdayView
            state={gameState}
            settings={settings}
            onCommitSimulatedState={(next) => commitGameState(next, 'Rodada salva')}
            onAdvanceDay={handleAdvanceDay}
            onAdvanceToMatchday={handleAdvanceToMatchday}
            onApplyCounterTactic={handleUpdateTactics}
            onNavigate={navigateScreen}
          />
        )}

        {activeScreen === 'standings' && <StandingsView state={gameState} />}

        {activeScreen === 'national_team' && (
          <NationalTeamView
            state={gameState}
            onToggleCallUp={handleToggleNationalCallUp}
            onAutoPickSquad={handleAutoPickNationalSquad}
            onSetNaturalizationRule={handleSetNationalNaturalization}
            onSimulateNextWindow={handleSimulateNextInternationalWindow}
            onAssumeNationalTeam={handleAssumeNationalTeam}
            onAcceptNationalTeamInvite={handleAcceptNationalTeamInvite}
            onDeclineNationalTeamInvite={handleDeclineNationalTeamInvite}
            feedback={nationalTeamFeedback}
          />
        )}

        {activeScreen === 'awards' && (
          <AwardsRankingsView
            state={gameState}
            onTriggerAwardsCeremony={handleTriggerAwardsCeremony}
          />
        )}

        {activeScreen === 'leagues' && <LeaguesTrophiesView state={gameState} />}

        {activeScreen === 'club_ops' && (
          <ClubOpsView
            state={gameState}
            onSetTrainingFocus={handleSetTraining}
            onSetTrainingIntensity={handleSetTrainingIntensity}
            onSetTicketPrice={handleSetTicketPrice}
            onSignFreeAgent={handleSignFreeAgent}
            onBuyPlayer={handleBuyPlayer}
            onNegotiateTransfer={handleNegotiateTransfer}
            onToggleShortlist={handleToggleShortlist}
            onSetScoutingAssignment={handleSetScoutingAssignment}
            onHireStaff={handleHireStaff}
            onUpgradeFacility={handleUpgradeFacility}
            onRequestBoardFavor={handleRequestBoardFavor}
            onScoutYouth={handleScoutYouth}
            onPromoteYouth={handlePromoteYouth}
            onAnswerPress={handleAnswerPress}
            onMarkNewsRead={handleMarkNewsRead}
            actionFeedback={clubOpsFeedback}
            economyMode={Boolean(settings.economyMode)}
          />
        )}
      </GameShell>

      <EndOfSeasonModal
        state={gameState}
        isOpen={seasonEndModalOpen}
        onClose={() => setSeasonEndModalOpen(false)}
        onStartNextSeason={handleStartNextSeason}
      />

      <AssetLibraryModal
        isOpen={assetLibraryOpen}
        activeProfile={gameState.dataProfile ?? activeDataProfile}
        onClose={() => setAssetLibraryOpen(false)}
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

      <InteractiveSceneStage
        mode={activeStageMode}
        state={gameState}
        onResolveScene={handleResolveScene}
        onSkipScene={handleSkipScene}
        onAnswerPress={handleAnswerPress}
        onAnswerConversation={handleAnswerConversation}
        onDismiss={handleDismissStage}
      />

      {(() => {
        const pendingPresentation = peekPresentationEvent(gameState);
        const activeTransferEvent =
          pendingPresentation && pendingPresentation.type === 'TransferCompleted'
            ? (pendingPresentation as PresentationEvent<TransferPresentationPayload>)
            : null;
        const activeFarewellEvent =
          pendingPresentation && pendingPresentation.type === 'PlayerFarewell'
            ? (pendingPresentation as PresentationEvent<PlayerFarewellPayload>)
            : null;
        const isEconomyOrReduced = Boolean(settings.economyMode || settings.reduceMotion);
        return (
          <>
            <TransferPresentationOverlay
              event={activeTransferEvent}
              economyMode={isEconomyOrReduced}
              onConfirmShirtNumber={handleConfirmShirtNumber}
              onComplete={() => {
                if (activeTransferEvent) {
                  handleCompletePresentationEvent(activeTransferEvent.id);
                }
              }}
            />
            <PlayerFarewellOverlay
              event={activeFarewellEvent}
              economyMode={isEconomyOrReduced}
              onComplete={() => {
                if (activeFarewellEvent) {
                  handleCompletePresentationEvent(activeFarewellEvent.id);
                }
              }}
            />
          </>
        );
      })()}
    </>
  );
}
