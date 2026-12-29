import type {
  BoardObjective,
  Club,
  ClubExtended,
  CoachAppearance,
  CoachContract,
  CoachProfile,
  GameState,
  HumanManagerSlot,
  MatchFixture,
  PressPrompt,
  SackedAlert,
} from './types';

export const MIN_HOT_SEAT_MANAGERS = 2;
export const MAX_HOT_SEAT_MANAGERS = 4;

export interface HotSeatManagerSetupInput {
  id?: string;
  name: string;
  nationality?: string;
  clubId: string;
  philosophy?: CoachProfile['philosophy'];
  appearance?: CoachAppearance;
  boardConfidence?: number;
  supporterConfidence?: number;
  objectives?: BoardObjective[];
  coachContract?: CoachContract | null;
  pendingPress?: PressPrompt | null;
  trophiesCount?: number;
}

export interface HotSeatRoundAdvanceResult {
  state: GameState;
  nextPendingManager: HumanManagerSlot | null;
  allReady: boolean;
}

export interface HotSeatFixtureParticipants {
  homeManager: HumanManagerSlot | null;
  awayManager: HumanManagerSlot | null;
  isHumanDerby: boolean;
}

function clampConfidence(value: number): number {
  if (!Number.isFinite(value)) return 75;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function cloneAppearance(appearance?: CoachAppearance): CoachAppearance | undefined {
  return appearance ? { ...appearance } : undefined;
}

function cloneObjectives(objectives: BoardObjective[]): BoardObjective[] {
  return objectives.map((obj) => ({ ...obj }));
}

function cloneCoachContract(contract?: CoachContract | null): CoachContract | null {
  return contract ? { ...contract } : null;
}

function cloneSackedAlert(alert?: SackedAlert | null): SackedAlert | null {
  return alert ? { ...alert } : null;
}

function clonePressPrompt(prompt?: PressPrompt | null): PressPrompt | null {
  if (!prompt) return null;
  return {
    ...prompt,
    options: prompt.options.map((option) => ({ ...option })),
  };
}

function cloneHumanManagerSlot(slot: HumanManagerSlot): HumanManagerSlot {
  return {
    ...slot,
    appearance: cloneAppearance(slot.appearance),
    objectives: cloneObjectives(slot.objectives),
    coachContract: cloneCoachContract(slot.coachContract),
    sackedAlert: cloneSackedAlert(slot.sackedAlert),
    pendingPress: clonePressPrompt(slot.pendingPress),
  };
}

function resolveClubLeagueContext(
  state: GameState,
  club: (Club & ClubExtended) | undefined
): {
  leagueId: string;
  leagueName: string;
  leagueShortName: string;
  country: string;
  totalRounds: number;
  clubCount: number;
  tier: number;
} {
  if (!club) {
    return {
      leagueId: state.leagueId,
      leagueName: state.leagueName,
      leagueShortName: state.leagueName,
      country: state.country,
      totalRounds: state.totalRounds,
      clubCount: Math.max(2, Math.round(state.totalRounds / 2) + 1),
      tier: 1,
    };
  }

  const leagueComp = state.competitions?.find(
    (comp) => comp.id === club.leagueId && comp.type === 'league'
  );
  const leagueClubsCount =
    leagueComp?.clubIds.length ??
    state.clubs.filter((item) => item.leagueId === club.leagueId).length;
  const computedRounds =
    leagueComp?.rules.rounds ??
    (leagueClubsCount >= 2 ? (leagueClubsCount - 1) * 2 : state.totalRounds);

  return {
    leagueId: club.leagueId,
    leagueName: leagueComp?.name ?? (club.leagueId === state.leagueId ? state.leagueName : club.leagueId),
    leagueShortName:
      leagueComp?.shortName ??
      leagueComp?.name ??
      (club.leagueId === state.leagueId ? state.leagueName : club.leagueId),
    country: club.country || state.country,
    totalRounds: computedRounds > 0 ? computedRounds : state.totalRounds,
    clubCount: leagueClubsCount > 0 ? leagueClubsCount : 20,
    tier: leagueComp?.tier ?? 1,
  };
}

function buildDefaultClubObjectives(
  state: GameState,
  club: Club & ClubExtended
): BoardObjective[] {
  const ctx = resolveClubLeagueContext(state, club);
  const targetRank =
    ctx.clubCount >= 20
      ? club.reputation >= 82
        ? 4
        : club.reputation >= 76
          ? 8
          : 14
      : ctx.tier === 4
        ? club.reputation >= 59
          ? 4
          : 6
        : ctx.tier === 3
          ? club.reputation >= 64
            ? 4
            : 6
          : club.reputation >= 70
            ? 4
            : 6;

  return [
    {
      id: `obj-rank-${club.id}`,
      title: `Terminar entre os ${targetRank} primeiros da ${ctx.leagueShortName}`,
      category: 'esportiva',
      targetRankMax: targetRank,
      status: 'em_andamento',
    },
    {
      id: `obj-finance-${club.id}`,
      title: 'Manter saldo financeiro positivo no caixa do clube',
      category: 'financeira',
      keepPositiveBalance: true,
      status: club.budget >= 0 ? 'cumprido' : 'em_risco',
    },
  ];
}

function buildOpeningPressPrompt(
  day: number,
  coachName: string,
  club: Club & ClubExtended
): PressPrompt {
  return {
    id: `press-intro-${club.id}`,
    day,
    question: `Como técnico recém-chegado ao ${club.name}, qual será sua prioridade imediata para a temporada?`,
    options: [
      {
        id: 'opt-title',
        label: 'Vamos brigar no topo da tabela desde a primeira rodada.',
        moraleDelta: 3,
        boardDelta: 2,
        supporterDelta: 5,
        headline: `${coachName} promete equipe competitiva e empolga torcida do ${club.shortName}`,
      },
      {
        id: 'opt-work',
        label: 'Foco no equilíbrio tático, disciplina e respeito ao orçamento.',
        moraleDelta: 2,
        boardDelta: 4,
        supporterDelta: 1,
        headline: `Diretoria elogia discurso realista de ${coachName} na chegada ao ${club.shortName}`,
      },
      {
        id: 'opt-youth',
        label: 'Dar espaço aos jovens da base e evoluir o elenco passo a passo.',
        moraleDelta: 4,
        boardDelta: 1,
        supporterDelta: 2,
        headline: `${coachName} destaca projeto de formação no ${club.name}`,
      },
    ],
  };
}

function resolveActiveIndex(state: GameState): number {
  const managers = state.humanManagers;
  if (!Array.isArray(managers) || managers.length === 0) return 0;
  const rawIndex = state.activeHumanManagerIndex ?? 0;
  if (Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < managers.length) {
    return rawIndex;
  }
  return 0;
}

function snapshotActiveManagerSlot(
  state: GameState,
  existingSlot: HumanManagerSlot
): HumanManagerSlot {
  const liveClub = state.clubs.find((club) => club.id === state.userClubId);
  return {
    ...existingSlot,
    name: state.coach.name,
    nationality: state.coach.nationality,
    philosophy: state.coach.philosophy,
    appearance: cloneAppearance(state.coach.appearance),
    clubId: state.userClubId,
    clubName: liveClub?.name ?? existingSlot.clubName,
    clubShortName: liveClub?.shortName ?? existingSlot.clubShortName,
    clubPrimary: liveClub?.colors.primary ?? existingSlot.clubPrimary,
    boardConfidence: clampConfidence(state.boardConfidence),
    supporterConfidence: clampConfidence(state.supporterConfidence),
    objectives: cloneObjectives(state.objectives),
    coachContract: cloneCoachContract(state.coachContract),
    sackedAlert: cloneSackedAlert(state.sackedAlert),
    pendingPress: clonePressPrompt(state.pendingPress),
    readyForRound: existingSlot.readyForRound,
    trophiesCount: existingSlot.trophiesCount ?? 0,
  };
}

function projectManagerOntoState(
  state: GameState,
  managers: HumanManagerSlot[],
  targetIndex: number,
  handoffPending: boolean
): GameState {
  const target = managers[targetIndex];
  const targetClub = state.clubs.find((club) => club.id === target.clubId);
  const leagueCtx = resolveClubLeagueContext(state, targetClub);

  const syncedClubs = state.clubs.map((club) => {
    const owner = managers.find((manager) => manager.clubId === club.id);
    if (!owner) return club;
    if (club.managerName === owner.name) return club;
    return { ...club, managerName: owner.name };
  });

  const nextCoach: CoachProfile = {
    ...state.coach,
    name: target.name,
    nationality: target.nationality,
    philosophy: target.philosophy,
    appearance: cloneAppearance(target.appearance),
  };

  return {
    ...state,
    clubs: syncedClubs,
    humanManagers: managers.map(cloneHumanManagerSlot),
    activeHumanManagerIndex: targetIndex,
    hotSeatTurnHandoffPending: handoffPending,
    userClubId: target.clubId,
    leagueId: leagueCtx.leagueId,
    leagueName: leagueCtx.leagueName,
    country: leagueCtx.country,
    totalRounds: leagueCtx.totalRounds,
    coach: nextCoach,
    boardConfidence: clampConfidence(target.boardConfidence),
    supporterConfidence: clampConfidence(target.supporterConfidence),
    boardAlertActive: target.boardConfidence < 35,
    objectives: cloneObjectives(target.objectives),
    coachContract: cloneCoachContract(target.coachContract),
    sackedAlert: cloneSackedAlert(target.sackedAlert),
    pendingPress: clonePressPrompt(target.pendingPress),
  };
}

/**
 * Inicializa uma carreira Hot-Seat (Multi-Técnicos de 2 a 4 jogadores) sobre um GameState existente.
 * Valida clubes distintos e existentes, preserva 100% do universo e projeta o técnico 0 como ativo.
 */
export function initializeHotSeatCareer(
  baseState: GameState,
  managers: HotSeatManagerSetupInput[]
): GameState {
  if (!Array.isArray(managers)) {
    throw new Error('Lista de técnicos humanos inválida para o modo Hot-Seat.');
  }
  if (managers.length < MIN_HOT_SEAT_MANAGERS || managers.length > MAX_HOT_SEAT_MANAGERS) {
    throw new Error(
      `O modo Hot-Seat exige entre ${MIN_HOT_SEAT_MANAGERS} e ${MAX_HOT_SEAT_MANAGERS} técnicos humanos (recebido: ${managers.length}).`
    );
  }

  const clubsById = new Map(baseState.clubs.map((club) => [club.id, club]));
  const usedClubIds = new Set<string>();
  const usedManagerIds = new Set<string>();

  const slots: HumanManagerSlot[] = managers.map((input, index) => {
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new Error(`O técnico humano #${index + 1} precisa informar um nome válido.`);
    }

    const club = clubsById.get(input.clubId);
    if (!club) {
      throw new Error(
        `Clube "${input.clubId}" não encontrado no universo atual para o técnico "${trimmedName}".`
      );
    }

    if (usedClubIds.has(club.id)) {
      throw new Error(
        `O clube "${club.name}" (${club.id}) já foi escolhido por outro técnico humano. Cada jogador deve comandar um clube distinto.`
      );
    }
    usedClubIds.add(club.id);

    const id = input.id?.trim() || `hm-${index + 1}-${club.id}`;
    if (usedManagerIds.has(id)) {
      throw new Error(`Identificador de técnico duplicado no modo Hot-Seat: "${id}".`);
    }
    usedManagerIds.add(id);

    const inheritsBaseClub = index === 0 && club.id === baseState.userClubId;
    const nationality = input.nationality?.trim() || (inheritsBaseClub ? baseState.coach.nationality : 'Brasil');
    const philosophy = input.philosophy ?? (inheritsBaseClub ? baseState.coach.philosophy : 'equilibrado');
    const appearance = cloneAppearance(
      input.appearance ?? (inheritsBaseClub ? baseState.coach.appearance : undefined)
    );
    const boardConfidence = clampConfidence(
      input.boardConfidence ?? (inheritsBaseClub ? baseState.boardConfidence : 76)
    );
    const supporterConfidence = clampConfidence(
      input.supporterConfidence ?? (inheritsBaseClub ? baseState.supporterConfidence : 74)
    );
    const objectives =
      input.objectives && input.objectives.length > 0
        ? cloneObjectives(input.objectives)
        : inheritsBaseClub && baseState.objectives.length > 0
          ? cloneObjectives(baseState.objectives)
          : buildDefaultClubObjectives(baseState, club);
    const coachContract =
      input.coachContract !== undefined
        ? cloneCoachContract(input.coachContract)
        : inheritsBaseClub
          ? cloneCoachContract(baseState.coachContract)
          : null;
    const pendingPress =
      input.pendingPress !== undefined
        ? clonePressPrompt(input.pendingPress)
        : inheritsBaseClub
          ? clonePressPrompt(baseState.pendingPress)
          : baseState.pendingPress
            ? buildOpeningPressPrompt(baseState.currentDay, trimmedName, club)
            : null;

    return {
      id,
      name: trimmedName,
      nationality,
      clubId: club.id,
      clubName: club.name,
      clubShortName: club.shortName,
      clubPrimary: club.colors.primary,
      appearance,
      philosophy,
      boardConfidence,
      supporterConfidence,
      objectives,
      coachContract,
      sackedAlert: null,
      pendingPress,
      readyForRound: false,
      trophiesCount: input.trophiesCount ?? 0,
    };
  });

  return projectManagerOntoState(baseState, slots, 0, false);
}

/**
 * Indica se a carreira atual está configurada em modo Hot-Seat (2 a 4 técnicos humanos).
 */
export function isHotSeatCareer(state: GameState): boolean {
  return Array.isArray(state.humanManagers) && state.humanManagers.length >= MIN_HOT_SEAT_MANAGERS;
}

/**
 * Retorna o técnico humano ativo no momento (com os dados vivos do GameState sincronizados),
 * ou null em carreiras solo de 1 jogador.
 */
export function getActiveHumanManager(state: GameState): HumanManagerSlot | null {
  if (!isHotSeatCareer(state)) return null;
  const managers = state.humanManagers!;
  const activeIdx = resolveActiveIndex(state);
  return snapshotActiveManagerSlot(state, managers[activeIdx]);
}

/**
 * Salva todos os campos vivos do técnico atual de volta em `humanManagers[activeIdx]`
 * e projeta os dados do técnico alvo em `GameState` de forma limpa e determinística.
 */
export function switchActiveHumanManager(
  state: GameState,
  targetIndexOrId: number | string
): GameState {
  if (!isHotSeatCareer(state)) return state;
  const managers = state.humanManagers!;

  let targetIndex = -1;
  if (typeof targetIndexOrId === 'number') {
    if (
      Number.isInteger(targetIndexOrId) &&
      targetIndexOrId >= 0 &&
      targetIndexOrId < managers.length
    ) {
      targetIndex = targetIndexOrId;
    }
  } else if (typeof targetIndexOrId === 'string') {
    targetIndex = managers.findIndex((manager) => manager.id === targetIndexOrId);
  }

  if (targetIndex < 0) {
    throw new Error(
      `Técnico humano alvo inválido ao alternar turno no modo Hot-Seat: "${String(targetIndexOrId)}".`
    );
  }

  const currentIndex = resolveActiveIndex(state);
  const updatedManagers = managers.map((slot, idx) =>
    idx === currentIndex
      ? snapshotActiveManagerSlot(state, slot)
      : cloneHumanManagerSlot(slot)
  );

  return projectManagerOntoState(state, updatedManagers, targetIndex, false);
}

/**
 * Confirma que o jogador seguinte assumiu o controle na tela de passagem de turno.
 */
export function acknowledgeHotSeatHandoff(state: GameState): GameState {
  if (!isHotSeatCareer(state) || !state.hotSeatTurnHandoffPending) return state;
  return {
    ...state,
    hotSeatTurnHandoffPending: false,
  };
}

/**
 * Marca o técnico atual como pronto para a rodada (`readyForRound: true`),
 * encontra o próximo técnico humano pendente e retorna `{ state, nextPendingManager, allReady }`.
 * Quando ainda há técnicos pendentes, projeta o próximo técnico com `hotSeatTurnHandoffPending: true`.
 * Quando todos estão prontos (`allReady: true`), libera a simulação conjunta da rodada.
 */
export function markActiveManagerReady(state: GameState): HotSeatRoundAdvanceResult {
  if (!isHotSeatCareer(state)) {
    return {
      state,
      nextPendingManager: null,
      allReady: true,
    };
  }

  const managers = state.humanManagers!;
  const currentIndex = resolveActiveIndex(state);

  const updatedManagers = managers.map((slot, idx) => {
    if (idx === currentIndex) {
      return {
        ...snapshotActiveManagerSlot(state, slot),
        readyForRound: true,
      };
    }
    return cloneHumanManagerSlot(slot);
  });

  let nextPendingIndex = -1;
  for (let offset = 1; offset < updatedManagers.length; offset++) {
    const candidateIdx = (currentIndex + offset) % updatedManagers.length;
    if (!updatedManagers[candidateIdx].readyForRound) {
      nextPendingIndex = candidateIdx;
      break;
    }
  }

  if (nextPendingIndex === -1) {
    const readyState = projectManagerOntoState(state, updatedManagers, currentIndex, false);
    return {
      state: readyState,
      nextPendingManager: null,
      allReady: true,
    };
  }

  const handoffState = projectManagerOntoState(state, updatedManagers, nextPendingIndex, true);
  return {
    state: handoffState,
    nextPendingManager: cloneHumanManagerSlot(handoffState.humanManagers![nextPendingIndex]),
    allReady: false,
  };
}

/**
 * Reseta `readyForRound: false` para todos os técnicos humanos após a rodada ser simulada
 * e retorna o turno ao técnico 0.
 */
export function resetHotSeatRoundReadiness(state: GameState): GameState {
  if (!isHotSeatCareer(state)) return state;
  const managers = state.humanManagers!;
  const currentIndex = resolveActiveIndex(state);

  const resetManagers = managers.map((slot, idx) => {
    const base =
      idx === currentIndex
        ? snapshotActiveManagerSlot(state, slot)
        : cloneHumanManagerSlot(slot);
    return {
      ...base,
      readyForRound: false,
    };
  });

  return projectManagerOntoState(state, resetManagers, 0, false);
}

/**
 * Retorna todos os `clubId` controlados por jogadores humanos.
 * Em carreiras solo retorna `[state.userClubId]`; em Hot-Seat retorna todos os clubes humanos sem duplicatas,
 * impedindo que a IA escale ou negocie automaticamente os times dos outros jogadores humanos.
 */
export function getHotSeatHumanClubIds(state: GameState): string[] {
  if (!isHotSeatCareer(state)) {
    return state.userClubId ? [state.userClubId] : [];
  }

  const managers = state.humanManagers!;
  const activeIndex = resolveActiveIndex(state);
  const seen = new Set<string>();
  const clubIds: string[] = [];

  managers.forEach((slot, idx) => {
    const clubId = idx === activeIndex ? state.userClubId : slot.clubId;
    if (clubId && !seen.has(clubId)) {
      seen.add(clubId);
      clubIds.push(clubId);
    }
  });

  return clubIds;
}

/**
 * Detecta confrontos diretos Humano × Humano (Clássico entre Amigos).
 */
export function isHumanVsHumanFixture(
  state: GameState,
  fixture: Pick<MatchFixture, 'homeClubId' | 'awayClubId'>
): boolean {
  if (!isHotSeatCareer(state)) return false;
  if (!fixture.homeClubId || !fixture.awayClubId || fixture.homeClubId === fixture.awayClubId) {
    return false;
  }
  const humanClubIds = new Set(getHotSeatHumanClubIds(state));
  return humanClubIds.has(fixture.homeClubId) && humanClubIds.has(fixture.awayClubId);
}

/**
 * Retorna os técnicos humanos envolvidos como mandante e visitante em uma partida.
 */
export function getHumanManagersForFixture(
  state: GameState,
  fixture: Pick<MatchFixture, 'homeClubId' | 'awayClubId'>
): HotSeatFixtureParticipants {
  if (!isHotSeatCareer(state)) {
    return { homeManager: null, awayManager: null, isHumanDerby: false };
  }

  const managers = state.humanManagers!;
  const activeIndex = resolveActiveIndex(state);
  const syncedManagers = managers.map((slot, idx) =>
    idx === activeIndex ? snapshotActiveManagerSlot(state, slot) : cloneHumanManagerSlot(slot)
  );

  const homeManager = syncedManagers.find((m) => m.clubId === fixture.homeClubId) ?? null;
  const awayManager = syncedManagers.find((m) => m.clubId === fixture.awayClubId) ?? null;

  return {
    homeManager,
    awayManager,
    isHumanDerby: Boolean(
      homeManager && awayManager && homeManager.id !== awayManager.id
    ),
  };
}
