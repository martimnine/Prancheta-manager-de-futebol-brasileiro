import type {
  ClubPriorityCompetition,
  ClubProfileArchetype,
  OpponentCoachProfile,
  SimAiCoachDetails,
  SimClub,
  SimClubProfile,
  SimFormationId,
  SimTacticalStyle,
} from '../types';

function hashKey(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function deriveDefaultClubProfile(
  club: Pick<
    SimClub,
    | 'id'
    | 'tier'
    | 'reputation'
    | 'budget'
    | 'fanBase'
    | 'coachProfile'
    | 'weeklyWageBudget'
    | 'youthAcademy'
    | 'stadiumCapacity'
    | 'clubProfile'
  >
): SimClubProfile {
  if (club.clubProfile && Array.isArray(club.clubProfile.archetypes) && club.clubProfile.archetypes.length > 0) {
    return {
      ...club.clubProfile,
      archetypes: [...club.clubProfile.archetypes],
    };
  }

  const h = hashKey(`club-prof:${club.id}`);
  const archetypes: ClubProfileArchetype[] = [];

  if (club.budget >= 25_000_000 || (club.tier === 'grande' && club.reputation >= 82)) {
    archetypes.push('rico');
  }
  if (club.tier === 'grande' || club.budget >= 18_000_000) {
    archetypes.push('comprador');
  } else if (club.tier === 'pequeno' || club.budget <= 4_500_000) {
    archetypes.push('vendedor');
    if (club.budget >= 1_500_000) {
      archetypes.push('pequeno_sustentavel');
    } else {
      archetypes.push('endividado');
    }
  } else {
    archetypes.push(h % 2 === 0 ? 'vendedor' : 'comprador');
  }

  if (club.coachProfile === 'formador' || club.tier === 'pequeno' || (club.youthAcademy?.length ?? 0) >= 5 && h % 3 === 0) {
    archetypes.push('formador');
    if (club.tier !== 'grande') archetypes.push('dependente_base');
  }

  if (club.fanBase >= 82 || club.stadiumCapacity >= 45_000) {
    archetypes.push('torcida_grande');
  } else if (club.tier === 'medio') {
    archetypes.push('dependente_premiacoes');
  }

  if (club.tier === 'grande' && h % 2 === 0) {
    archetypes.push('troca_muito_treinador');
  } else if (club.tier === 'pequeno' || club.coachProfile === 'formador') {
    archetypes.push('protege_treinador');
  } else {
    archetypes.push(h % 4 === 0 ? 'troca_muito_treinador' : 'protege_treinador');
  }

  const deduped = Array.from(new Set(archetypes));
  const priorityCompetition: ClubPriorityCompetition =
    club.tier === 'grande' && club.reputation >= 82
      ? h % 2 === 0
        ? 'continental'
        : 'liga'
      : club.tier === 'pequeno' && h % 3 === 0
        ? 'copa'
        : 'liga';

  const youthQuotaBias = deduped.includes('formador') || deduped.includes('dependente_base') ? 1.1 : 1.0;
  const wageDiscipline = deduped.includes('endividado') || deduped.includes('pequeno_sustentavel') ? 0.88 : deduped.includes('rico') ? 1.12 : 1.0;

  return {
    archetypes: deduped,
    priorityCompetition,
    youthQuotaBias,
    wageDiscipline,
  };
}

export function deriveDefaultAiCoachDetails(
  club: Pick<
    SimClub,
    | 'id'
    | 'coachProfile'
    | 'formation'
    | 'mentality'
    | 'tacticalStyle'
    | 'tier'
    | 'reputation'
    | 'aiCoachDetails'
  >
): SimAiCoachDetails {
  if (club.aiCoachDetails) {
    return {
      ...club.aiCoachDetails,
      preferredFormations: [...club.aiCoachDetails.preferredFormations],
      headToHeadMemory: club.aiCoachDetails.headToHeadMemory
        ? { ...club.aiCoachDetails.headToHeadMemory }
        : {},
    };
  }

  const h = hashKey(`coach-prof:${club.id}`);
  const philosophy: OpponentCoachProfile =
    club.coachProfile ??
    (club.tier === 'grande' ? 'ofensivo' : club.tier === 'pequeno' ? 'formador' : 'equilibrado');

  const secondaryFormations: SimFormationId[] =
    philosophy === 'ofensivo'
      ? ['4-3-3', '4-2-3-1', '3-4-3']
      : philosophy === 'reativo'
        ? ['4-4-2', '5-4-1', '3-5-2']
        : philosophy === 'formador'
          ? ['4-3-3', '4-2-3-1', '4-1-4-1']
          : ['4-2-3-1', '4-4-2', '4-3-3'];

  const preferredFormations = Array.from(
    new Set<SimFormationId>([club.formation, ...secondaryFormations])
  ).slice(0, 3);

  const intensity =
    philosophy === 'ofensivo' ? 76 + (h % 16) : philosophy === 'reativo' ? 48 + (h % 18) : 60 + (h % 18);
  const youthPreference =
    philosophy === 'formador' ? 80 + (h % 15) : club.tier === 'pequeno' ? 68 + (h % 16) : 42 + (h % 24);
  const riskTolerance =
    philosophy === 'ofensivo' ? 74 + (h % 18) : philosophy === 'reativo' ? 35 + (h % 20) : 52 + (h % 20);
  const possessionVsTransition =
    philosophy === 'ofensivo' || philosophy === 'formador'
      ? 62 + (h % 24)
      : philosophy === 'reativo'
        ? 25 + (h % 22)
        : 45 + (h % 20);

  const whenWinning: SimAiCoachDetails['whenWinning'] =
    philosophy === 'reativo' ? 'retrancar' : philosophy === 'ofensivo' ? 'contra_atacar' : 'controlar';
  const whenLosing: SimAiCoachDetails['whenLosing'] =
    philosophy === 'ofensivo' ? 'abafar' : philosophy === 'reativo' ? 'manter_estrutura' : 'pressionar';
  const subPattern: SimAiCoachDetails['subPattern'] =
    h % 3 === 0 ? 'cedo' : h % 3 === 1 ? 'padrao' : 'tardio';
  const redCardResponse: SimAiCoachDetails['redCardResponse'] =
    philosophy === 'reativo' ? 'fechar_linhas' : philosophy === 'ofensivo' ? 'contra_ataque' : 'fechar_linhas';

  return {
    philosophy,
    preferredFormations,
    intensity,
    youthPreference,
    riskTolerance,
    possessionVsTransition,
    whenWinning,
    whenLosing,
    subPattern,
    redCardResponse,
    opponentPrepByStyle: {
      posse: {
        pressing: philosophy === 'ofensivo' ? 'alto' : 'medio',
        defensiveLine: philosophy === 'reativo' ? 'baixa' : 'media',
        width: 'fechada',
      },
      'contra-ataque': {
        defensiveLine: 'media',
        tempo: 'medio',
        width: 'normal',
      },
      pressao_alta: {
        tempo: 'rapido',
        width: 'aberta',
      },
    },
    headToHeadMemory: {},
  };
}

export function recordHeadToHeadCoachMemory(
  club: SimClub,
  opponentClubId: string,
  goalsFor: number,
  goalsAgainst: number,
  opponentStyle: SimTacticalStyle
): SimAiCoachDetails {
  const details = deriveDefaultAiCoachDetails(club);
  const prevMem = details.headToHeadMemory ?? {};
  const existing = prevMem[opponentClubId] ?? {
    matches: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    lastGoalsFor: 0,
    lastGoalsAgainst: 0,
  };

  return {
    ...details,
    headToHeadMemory: {
      ...prevMem,
      [opponentClubId]: {
        matches: existing.matches + 1,
        wins: existing.wins + (goalsFor > goalsAgainst ? 1 : 0),
        draws: existing.draws + (goalsFor === goalsAgainst ? 1 : 0),
        losses: existing.losses + (goalsFor < goalsAgainst ? 1 : 0),
        lastGoalsFor: goalsFor,
        lastGoalsAgainst: goalsAgainst,
        lastOpponentStyle: opponentStyle,
      },
    },
  };
}
