import { CURRENT_SAVE_VERSION, SEASON_YEAR } from '../../game/constants';
import {
  DEFAULT_DATA_PACK_VERSION,
  resolveSaveEnvelopeMetadata,
} from '../../game/saveMetadata';
import { buildSimultaneousCompetitions } from '../../game/competitionsEngine';
import { migrateGameState } from '../../game/migration';
import {
  buildInitialNationalTeams,
  buildInternationalSchedule,
} from '../../game/nationalTeamsEngine';
import { computeWorldRankings } from '../../game/awardsAndRankingsEngine';
import type {
  BoardObjective,
  CareerMode,
  Club,
  ClubExtended,
  CoachProfile,
  GameState,
  Player,
  PlayerHistoryRecord,
  PlayerPosition,
  RegionId,
  StaffMember,
  StaffRole,
  WorldHistoricalRecord,
} from '../../game/types';
import {
  buildGeneratedPlayer,
  generateDefaultStaffMarket,
  generateStaffMember,
  pickBestLineup,
} from '../../game/worldGenerator';
import { buildOpeningCareerNews } from '../../game/careerNews';
import {
  MIN_GOALKEEPERS,
  SENIOR_SQUAD_SIZE,
  YOUTH_SQUAD_SIZE,
  buildPositionAttributes,
  missingSeniorPositions,
  nextYouthPosition,
  type ClubSquadIdentity,
} from '../../game/squadPopulation';
import { ensureRealisticPlayerEconomics } from '../../game/marketDealsEngine';
import { calculateOverall } from '../../game/playerOverall';
import { reserveAllPrivateRealCatalogNames } from './privateRealCatalog';
import type { DataPack, PlayerSeed, StaffSeed } from './types';
import { validateDataPack } from './validator';

const SECONDARY_MAP: Record<PlayerPosition, PlayerPosition[]> = {
  GK: [],
  CB: ['DM'],
  LB: ['LW', 'CB'],
  RB: ['RW', 'CB'],
  DM: ['CM', 'CB'],
  CM: ['DM', 'AM'],
  AM: ['CM', 'RW', 'LW'],
  LW: ['RW', 'AM', 'ST'],
  RW: ['LW', 'AM', 'ST'],
  ST: ['LW', 'RW'],
};

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function makeShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return fullName;
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}

function hydrateNamedPlayer(seed: PlayerSeed, rng: () => number): Player {
  // O overall do seed/pack é apenas a ÂNCORA de geração dos atributos.
  // O overall final do jogador é CALCULADO a partir dos atributos
  // (fonte única de verdade), nunca o inverso.
  const anchorOverall = clamp(seed.overall, 45, 96);
  const anchorPotential = clamp(
    seed.potential ?? Math.max(anchorOverall, anchorOverall + 3),
    anchorOverall,
    97,
  );
  const isYouth = Boolean(seed.isYouthProspect);

  const generated = buildPositionAttributes(seed.position, anchorOverall, seed.age, rng);
  const pac = clamp(seed.attributes?.pac ?? generated.pac, 35, 98);
  const sho = clamp(seed.attributes?.sho ?? generated.sho, 30, 98);
  const pas = clamp(seed.attributes?.pas ?? generated.pas, 35, 98);
  const dri = clamp(seed.attributes?.dri ?? generated.dri, 35, 98);
  const def = clamp(seed.attributes?.def ?? generated.def, 26, 98);
  const phy = clamp(seed.attributes?.phy ?? generated.phy, 40, 98);
  const vis = clamp(seed.attributes?.vis ?? generated.vis, 35, 97);
  const dec = clamp(seed.attributes?.dec ?? generated.dec, 38, 97);
  const ldr = clamp(seed.attributes?.ldr ?? generated.ldr, 30, 96);
  const gk = clamp(seed.attributes?.gk ?? generated.gk, 15, 97);

  const attributes: Player['attributes'] = {
    pac,
    sho,
    pas,
    dri,
    def,
    phy,
    vis,
    dec,
    ldr,
    gk,
    crossing: seed.attributes?.crossing ?? generated.crossing,
    longShot: seed.attributes?.longShot ?? generated.longShot,
    firstTouch: seed.attributes?.firstTouch ?? generated.firstTouch,
    movement: seed.attributes?.movement ?? generated.movement,
    staminaAttr: seed.attributes?.staminaAttr ?? generated.staminaAttr,
    heading: seed.attributes?.heading ?? generated.heading,
    marking: seed.attributes?.marking ?? generated.marking,
  };
  const overall = calculateOverall(seed.position, attributes);
  const potential = clamp(Math.max(anchorPotential, overall), overall, 97);

  const economics = ensureRealisticPlayerEconomics({
    overall,
    age: seed.age,
    potential,
    marketValue: seed.marketValue,
    weeklyWage: seed.weeklyWage,
    isYouthProspect: isYouth,
  });
  const marketValue = economics.marketValue;
  const weeklyWage = economics.weeklyWage;

  const lastSeason = seed.seasonHistory?.[seed.seasonHistory.length - 1];

  return {
    id: seed.id,
    name: seed.name,
    shortName: seed.shortName ?? makeShortName(seed.name),
    age: seed.age,
    nationality: seed.nationality,
    position: seed.position,
    secondaryPositions:
      seed.secondaryPositions && seed.secondaryPositions.length > 0
        ? seed.secondaryPositions
        : SECONDARY_MAP[seed.position].slice(0, 1),
    preferredFoot: seed.preferredFoot ?? (seed.position === 'LB' || seed.position === 'LW' ? 'left' : 'right'),
    overall,
    potential,
    stamina: clamp(88 + rng() * 11, 78, 100),
    morale: clamp(74 + rng() * 16, 62, 95),
    form: clamp(68 + rng() * 16, 56, 90),
    goals: 0,
    assists: 0,
    appearances: 0,
    averageRating: lastSeason?.averageRating ?? 6.8,
    yellowCards: 0,
    redCards: 0,
    injuredDays: seed.status === 'injured' ? 5 : 0,
    suspensionMatches: seed.status === 'suspended' ? 1 : 0,
    contractYears: seed.contractYears ?? clamp(1 + Math.floor(rng() * 4), 1, 5),
    weeklyWage,
    marketValue,
    squadRole: isYouth ? 'Jovem' : overall >= 75 ? 'Titular' : 'Rodízio',
    status: seed.status ?? 'active',
    transferListed: seed.status === 'transfer_listed',
    isYouthProspect: isYouth,
    shirtNumber: seed.shirtNumber,
    ratingProvenance: seed.ratingProvenance,
    minutesPlayed: 0,
    xg: 0,
    xa: 0,
    shots: 0,
    keyPasses: 0,
    tackles: 0,
    interceptions: 0,
    saves: 0,
    cleanSheets: 0,
    internationalCaps: 0,
    internationalGoals: 0,
    attributes,
  };
}

function hydrateNamedStaff(seed: StaffSeed, rng: () => number): StaffMember {
  const rating = clamp(seed.rating, 55, 95);
  return {
    id: seed.id,
    name: seed.name,
    role: seed.role,
    rating,
    salaryMonthly: seed.salaryMonthly ?? Math.round(((rating - 40) ** 1.7) * 850 + 18_000),
    contractMonths: seed.contractMonths ?? clamp(12 + Math.floor(rng() * 24), 12, 36),
    specialty: seed.specialty ?? 'Gestão de elenco e rendimento',
  };
}

export interface CreateFromDataPackParams {
  userClubId?: string;
  leagueId?: string;
  coach: CoachProfile;
  seed?: number;
  allowIncompleteFallback?: boolean;
  careerMode?: CareerMode;
  regionId?: RegionId;
  userNationalTeamId?: string | null;
}

export function createGameStateFromDataPack(
  pack: DataPack,
  params: CreateFromDataPackParams
): { state?: GameState; error?: string } {
  const allowFallback = Boolean(params.allowIncompleteFallback);
  const validation = validateDataPack(pack, { allowIncompleteFallback: allowFallback });
  if (!validation.valid) {
    return {
      error: validation.errors.map((e) => e.message).slice(0, 3).join(' '),
    };
  }

  const rng = createRng(params.seed ?? Date.now());
  const usedNames = reserveAllPrivateRealCatalogNames(new Set<string>(pack.players.map((p) => p.name)));
  const seasonYear = pack.season || SEASON_YEAR;

  const targetClubSeed =
    pack.clubs.find((c) => c.id === params.userClubId) ??
    pack.clubs.find((c) => c.competitionId === params.leagueId || c.leagueId === params.leagueId) ??
    pack.clubs[0];

  const primaryLeagueComp =
    pack.competitions.find((c) => c.id === (params.leagueId ?? targetClubSeed.competitionId)) ??
    pack.competitions[0];

  // Include all pack clubs when multiple competitions exist so Série A/B, Estaduais, and Copa coexist
  const activeClubSeeds = pack.clubs;

  const playerHistory: Record<string, PlayerHistoryRecord> = {};
  const historicalRecords: WorldHistoricalRecord[] = [...(pack.historicalRecords ?? [])];

  const clubs: Array<Club & ClubExtended> = activeClubSeeds.map((seedClub) => {
    const clubIdentity: ClubSquadIdentity = {
      id: seedClub.id,
      name: seedClub.name,
      shortName: seedClub.shortName,
      city: seedClub.city,
      state: seedClub.state,
      country: seedClub.country,
      reputation: seedClub.reputation,
      youthStrength: seedClub.youthStrength,
      formation: seedClub.preferredFormation,
      coachProfile: seedClub.coachProfile,
    };

    const namedClubPlayers = pack.players.filter(
      (p) => p.clubId === seedClub.id && !p.isYouthProspect
    );
    const namedYouth = pack.players.filter(
      (p) => p.clubId === seedClub.id && Boolean(p.isYouthProspect)
    );

    const seniorPlayers: Player[] = namedClubPlayers.map((np) => {
      const hydrated = hydrateNamedPlayer(np, rng);
      playerHistory[hydrated.id] = {
        playerId: hydrated.id,
        playerName: hydrated.name,
        previousClubs: Array.from(
          new Set((np.seasonHistory ?? []).map((sh) => sh.clubName).filter((n) => n !== seedClub.name))
        ),
        titles: [],
        injuries: (np.injuryHistory ?? []).map((inj) => ({
          season: inj.season,
          day: inj.day ?? 1,
          type: inj.type,
          days: inj.days,
        })),
        transfers: (np.transferHistory ?? []).map((tr) => ({
          season: tr.season,
          day: tr.day ?? 1,
          fromClub: tr.fromClubName,
          toClub: tr.toClubName,
          fee: tr.fee,
          kind: tr.type,
        })),
        overallProgression: [{ season: seasonYear, overall: hydrated.overall }],
        seasons: (np.seasonHistory ?? []).map((sh) => ({
          season: sh.season,
          clubId: sh.clubId ?? seedClub.id,
          clubName: sh.clubName,
          appearances: sh.appearances,
          goals: sh.goals,
          assists: sh.assists,
          yellowCards: 0,
          redCards: 0,
          averageRating: sh.averageRating ?? hydrated.averageRating,
          overall: hydrated.overall,
          marketValue: hydrated.marketValue,
          weeklyWage: hydrated.weeklyWage,
        })),
      };
      return hydrated;
    });

    // Procedural fallback ONLY when needed (explicitly requested / incomplete squad)
    if (allowFallback) {
      let gkCount = seniorPlayers.filter((p) => p.position === 'GK').length;
      let fillIdx = 1;
      while (gkCount < MIN_GOALKEEPERS) {
        seniorPlayers.push(
          buildGeneratedPlayer(
            `${seedClub.id}-fb-gk-${fillIdx++}`,
            'GK',
            seedClub.reputation - 10,
            rng,
            usedNames,
            { squadRole: 'Reserva', club: clubIdentity }
          )
        );
        gkCount++;
      }
      const missingPositions = missingSeniorPositions(seniorPlayers.map((p) => p.position));
      while (seniorPlayers.length < SENIOR_SQUAD_SIZE) {
        const pos = missingPositions.shift() ?? 'CM';
        seniorPlayers.push(
          buildGeneratedPlayer(
            `${seedClub.id}-fb-${fillIdx++}`,
            pos,
            seedClub.reputation - 11,
            rng,
            usedNames,
            { squadRole: 'Reserva', club: clubIdentity }
          )
        );
      }
    }

    const youthAcademy: Player[] = namedYouth.map((ny) => hydrateNamedPlayer(ny, rng));
    while (youthAcademy.length < YOUTH_SQUAD_SIZE) {
      youthAcademy.push(
        buildGeneratedPlayer(
          `${seedClub.id}-y-fb-${youthAcademy.length + 1}`,
          nextYouthPosition(youthAcademy.length),
          seedClub.reputation - 16,
          rng,
          usedNames,
          { isYouth: true, squadRole: 'Jovem', club: clubIdentity }
        )
      );
    }

    const clubStaffSeeds = pack.staff.filter((s) => s.clubId === seedClub.id);
    const staff: StaffMember[] = clubStaffSeeds.map((s) => hydrateNamedStaff(s, rng));
    const neededRoles: StaffRole[] = ['auxiliar', 'preparador', 'goleiros', 'olheiro', 'base'];
    for (const role of neededRoles) {
      if (!staff.some((s) => s.role === role)) {
        staff.push(
          generateStaffMember(
            `${seedClub.id}-st-fb-${role}`,
            role,
            seedClub.reputation - 5,
            rng,
            usedNames
          )
        );
      }
    }

    const formation = seedClub.preferredFormation ?? '4-3-3';
    const startingIds = pickBestLineup(seniorPlayers, formation);
    const starters = startingIds
      .map((id) => seniorPlayers.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));

    const captain = [...starters].sort((a, b) => b.attributes.ldr - a.attributes.ldr)[0] ?? seniorPlayers[0];
    const penaltyTaker = [...starters].sort((a, b) => b.attributes.sho - a.attributes.sho)[0] ?? seniorPlayers[0];
    const freeKickTaker =
      [...starters].sort((a, b) => b.attributes.pas + b.attributes.sho - (a.attributes.pas + a.attributes.sho))[0] ??
      penaltyTaker;
    const cornerTaker =
      [...starters].sort((a, b) => (b.attributes.crossing ?? b.attributes.pas) - (a.attributes.crossing ?? a.attributes.pas))[0] ??
      freeKickTaker;

    // Assign realistic Day-1 squad importance (so Pilar/Titular pricing & rivalry resistance apply immediately)
    const starterIdSet = new Set(startingIds);
    for (const p of seniorPlayers) {
      if (p.importance) continue;
      if (p.id === captain?.id || p.overall >= seedClub.reputation - 2) {
        p.importance = 'Pilar';
      } else if (starterIdSet.has(p.id)) {
        p.importance = 'Titular';
      } else if (p.age <= 20) {
        p.importance = 'Promessa';
      } else if (p.transferListed) {
        p.importance = 'Fora dos planos';
      } else {
        p.importance = 'Rodízio';
      }
    }

    const totalWages = seniorPlayers.reduce((sum, p) => sum + p.weeklyWage, 0);
    const tier =
      seedClub.tier ??
      (seedClub.reputation >= 78 ? 'grande' : seedClub.reputation >= 71 ? 'medio' : 'pequeno');

    if (seedClub.history) {
      historicalRecords.push(...seedClub.history);
    }

    const isUser = seedClub.id === targetClubSeed.id;

    return {
      id: seedClub.id,
      name: seedClub.name,
      shortName: seedClub.shortName,
      city: seedClub.city,
      state: seedClub.state,
      country: seedClub.country,
      leagueId: seedClub.leagueId ?? seedClub.competitionId,
      stadium: seedClub.stadium,
      stadiumCapacity: seedClub.stadiumCapacity,
      colors: seedClub.colors,
      badgePattern: seedClub.badgePattern ?? 'vertical',
      badgeShape: seedClub.badgeShape ?? 'cut_corner',
      tier,
      cohesion: 78,
      budget: seedClub.budget,
      weeklyWageBudget: seedClub.weeklyWageBudget ?? Math.round(totalWages * 1.18),
      reputation: seedClub.reputation,
      fanBase: seedClub.fanBase,
      formation,
      mentality: isUser
        ? params.coach.philosophy === 'ofensivo'
          ? 'ofensiva'
          : params.coach.philosophy === 'contra-ataque'
            ? 'defensiva'
            : 'equilibrada'
        : 'equilibrada',
      pressing: isUser && params.coach.philosophy === 'ofensivo' ? 'alto' : 'medio',
      tacticalStyle:
        seedClub.tacticalStyle ??
        (isUser
          ? params.coach.philosophy === 'ofensivo'
            ? 'posse'
            : params.coach.philosophy === 'contra-ataque'
              ? 'contra-ataque'
              : 'equilibrado'
          : 'equilibrado'),
      defensiveLine: 'media',
      tempo: 'medio',
      width: 'normal',
      coachProfile: seedClub.coachProfile ?? (tier === 'grande' ? 'ofensivo' : 'equilibrado'),
      managerName: isUser ? params.coach.name : seedClub.coachName,
      rivalries: seedClub.rivalries ?? [],
      captainId: captain?.id ?? null,
      penaltyTakerId: penaltyTaker?.id ?? null,
      freeKickTakerId: freeKickTaker?.id ?? null,
      cornerTakerId: cornerTaker?.id ?? null,
      startingIds,
      players: seniorPlayers,
      youthAcademy,
      staff,
      facilities: {
        stadiumLevel: tier === 'grande' ? 3 : 2,
        ctLevel: tier === 'grande' ? 3 : 2,
        medicalLevel: tier === 'grande' ? 3 : 2,
        youthLevel: tier === 'pequeno' ? 3 : 2,
      },
      sponsor: {
        name: pack.profile === 'private-real' ? 'Patrocinador Master' : 'Banco do Vale',
        monthlyIncome: tier === 'grande' ? 2_400_000 : tier === 'medio' ? 1_250_000 : 720_000,
        remainingMonths: 11,
      },
      socioCount: Math.round(seedClub.fanBase * 450 + seedClub.reputation * 120),
      continent: seedClub.continent,
      boardProject: seedClub.boardProject,
      pressForecast: seedClub.pressForecast,
      difficultyLabel: seedClub.difficultyLabel,
      youthStrength: seedClub.youthStrength,
      inCrisis: seedClub.inCrisis,
      newlyPromoted: seedClub.newlyPromoted,
      titlesCount: seedClub.titlesCount,
    };
  });

  // Defense-in-depth: never leak legacy foreign international call-up seeds (`real-intl-*`) into Day-1 free agents
  const freeAgents: Player[] = pack.players
    .filter((p) => p.clubId === null && !p.id.startsWith('real-intl-'))
    .map((fa) => hydrateNamedPlayer(fa, rng));

  const packFreeStaff: StaffMember[] = pack.staff
    .filter((s) => !s.clubId)
    .map((st) => hydrateNamedStaff(st, rng));
  const usedStaffNames = new Set<string>([
    ...packFreeStaff.map((s) => s.name),
    ...clubs.flatMap((c) => (c.staff ?? []).map((s) => s.name)),
  ]);
  const staffMarket: StaffMember[] =
    packFreeStaff.length >= 12
      ? packFreeStaff
      : [
          ...packFreeStaff,
          ...generateDefaultStaffMarket(
            rng,
            usedStaffNames,
            15 - packFreeStaff.length,
            'stm-pack'
          ),
        ];

  const userClub = clubs.find((c) => c.id === targetClubSeed.id) ?? clubs[0];
  const leagueDefs = pack.competitions
    .filter((c) => c.type === 'league')
    .map((c) => ({
      id: c.id,
      name: c.name,
      shortName: c.shortName ?? c.name,
      tier: ((c.tier === 4 ? 4 : c.tier === 3 ? 3 : c.tier === 2 ? 2 : 1) as 1 | 2 | 3 | 4),
      clubIds:
        c.clubIds && c.clubIds.length >= 2
          ? c.clubIds.filter((id) => clubs.some((cl) => cl.id === id))
          : clubs.filter((cl) => cl.leagueId === c.id).map((cl) => cl.id),
      prizeTable: c.prizeTable,
    }))
    .filter((l) => l.clubIds.length >= 2);

  const { competitions, fixtures } = buildSimultaneousCompetitions({
    clubs,
    seasonYear,
    leagueDefinitions: leagueDefs.length > 0 ? leagueDefs : undefined,
    includeStateCups: clubs.length >= 8,
    includeNationalCup: clubs.length >= 4,
    seed: params.seed ?? seasonYear,
  });

  const userLeagueClubsCount =
    leagueDefs.find((l) => l.id === primaryLeagueComp.id)?.clubIds.length ??
    clubs.filter((c) => c.leagueId === primaryLeagueComp.id).length ??
    clubs.length;
  const totalRounds = Math.max(2, (Math.max(2, userLeagueClubsCount) - 1) * 2);
  const targetRank =
    userLeagueClubsCount >= 18
      ? userClub.reputation >= 82
        ? 4
        : userClub.reputation >= 76
          ? 8
          : 14
      : Math.min(4, Math.max(2, Math.ceil(userLeagueClubsCount / 2)));

  const objectives: BoardObjective[] = [
    {
      id: 'obj-rank',
      title: `Terminar entre os ${targetRank} primeiros da ${primaryLeagueComp.shortName ?? primaryLeagueComp.name}`,
      targetRankMax: targetRank,
      status: 'em_andamento',
    },
    {
      id: 'obj-finance',
      title: 'Manter saldo financeiro positivo no caixa do clube',
      keepPositiveBalance: true,
      status: 'cumprido',
    },
  ];

  const careerMode: CareerMode = params.careerMode ?? 'club';
  const regionId: RegionId = params.regionId ?? pack.region ?? 'brasil';
  const nationalTeams = buildInitialNationalTeams({
    clubs,
    freeAgents,
    profile: pack.profile,
    customSeeds: pack.nationalTeams,
    userNationalTeamId: params.userNationalTeamId ?? null,
    coachName: params.coach.name,
  });
  const effectiveUserNationalTeamId =
    careerMode === 'national' || careerMode === 'dual'
      ? params.userNationalTeamId ?? nationalTeams[0]?.id ?? null
      : null;
  const internationalFixtures = buildInternationalSchedule(nationalTeams, seasonYear);

  const nowIso = new Date().toISOString();
  const state: GameState = {
    version: CURRENT_SAVE_VERSION,
    slotKey: 'auto',
    saveId: `save-${Date.now()}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    dataProfile: pack.profile,
    dataPackId: pack.id,
    dataPackName: pack.name,
    careerMode,
    regionId,
    userNationalTeamId: effectiveUserNationalTeamId,
    nationalTeams,
    internationalFixtures,
    awardsHistory: [],
    country: userClub.country,
    leagueId: primaryLeagueComp.id,
    leagueName: primaryLeagueComp.name,
    seasonYear,
    currentDay: 1,
    currentRound: 1,
    totalRounds,
    userClubId: userClub.id,
    coach: params.coach,
    boardConfidence: 76,
    supporterConfidence: 74,
    trainingFocus: 'tatico',
    promotedYouthCount: 0,
    clubs,
    fixtures,
    competitions,
    freeAgents,
    staffMarket,
    loans: [],
    objectives,
    finances: [
      {
        id: 'fin-init',
        day: 1,
        label: `Cota inicial de patrocínio (${primaryLeagueComp.shortName ?? primaryLeagueComp.name})`,
        amount: Math.round(userClub.budget * 0.12),
        category: 'patrocinio',
      },
    ],
    news: [
      ...buildOpeningCareerNews({
        day: 1,
        coachName: params.coach.name,
        club: userClub as Club & ClubExtended,
        leagueName: primaryLeagueComp.name,
        targetRank,
        fixtures,
        clubs,
        seasonYear,
        packLabel: `${pack.name} · ${pack.profile === 'private-real' ? 'Base Real Privada' : 'Universo Fictício'}`,
      }),
      ...(effectiveUserNationalTeamId
        ? [
            {
              id: 'news-nt-welcome',
              day: 1,
              category: 'selecao' as const,
              title: `${params.coach.name} assume a ${nationalTeams.find((n) => n.id === effectiveUserNationalTeamId)?.name ?? 'Seleção'}`,
              body: `Projeto internacional iniciado (${careerMode === 'dual' ? 'Carreira Dupla Clube + Seleção' : 'Carreira Exclusiva de Seleção'}). Convocação aberta para a Data FIFA.`,
              read: false,
            },
          ]
        : []),
    ],
    pendingPress: {
      id: 'press-intro',
      day: 1,
      question: `Como técnico recém-chegado ao ${userClub.name}, qual será sua prioridade imediata para a temporada?`,
      options: [
        {
          id: 'opt-title',
          label: 'Vamos brigar no topo da tabela desde a primeira rodada.',
          moraleDelta: 3,
          boardDelta: 2,
          supporterDelta: 5,
          headline: `${params.coach.name} promete equipe competitiva no ${userClub.shortName}`,
        },
        {
          id: 'opt-work',
          label: 'Foco no equilíbrio tático, disciplina e respeito ao orçamento.',
          moraleDelta: 2,
          boardDelta: 4,
          supporterDelta: 1,
          headline: `Diretoria elogia discurso realista de ${params.coach.name}`,
        },
      ],
    },
    pendingScene: {
      id: 'scene-presentation',
      day: 1,
      trigger: 'presentation',
      speakerName: 'Presidência do Clube',
      speakerRole: `Diretoria · ${userClub.name}`,
      portraitSeed: 42,
      title: 'Apresentação Oficial no Centro de Comando',
      dialogue: `Bem-vindo ao ${userClub.name}, ${params.coach.name}. ${userClub.boardProject ?? `Nossa meta é ficar entre os ${targetRank} primeiros.`} Qual será sua postura inicial com o elenco?`,
      choices: [
        {
          id: 'sc-demand',
          label: 'Cobrar intensidade máxima e mirar a parte de cima desde a estreia.',
          effectHint: 'Moral +2 · Torcida +4 · Diretoria +2',
          moraleDelta: 2,
          boardDelta: 2,
          supporterDelta: 4,
          cohesionDelta: 2,
          headline: `${params.coach.name} chega cobrando padrão alto no ${userClub.shortName}.`,
        },
        {
          id: 'sc-cohesion',
          label: 'Priorizar organização tática, equilíbrio financeiro e constância.',
          effectHint: 'Entrosamento +4 · Diretoria +4 · Moral +2',
          moraleDelta: 2,
          boardDelta: 4,
          supporterDelta: 1,
          cohesionDelta: 4,
          headline: `Diretoria celebra projeto estruturado de ${params.coach.name}.`,
        },
      ],
    },
    conversations: [],
    trophies: [],
    historicalRecords,
    playerHistory,
    lastMatchId: null,
    seasonFinished: false,
  };

  const stateWithMetadata: GameState = {
    ...state,
    saveMetadata: resolveSaveEnvelopeMetadata(state, {
      dataPackVersion: pack.version?.trim() || DEFAULT_DATA_PACK_VERSION,
    }),
  };
  const migrated = migrateGameState(stateWithMetadata);
  migrated.worldRankings = computeWorldRankings(migrated);
  return { state: migrated };
}
