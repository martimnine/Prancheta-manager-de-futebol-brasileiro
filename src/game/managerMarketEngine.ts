import type {
  GameState,
  LeagueTier,
  ManagerJobOpening,
  NewsItem,
} from './types';
import { getLeagueShortNameForTier, getLeagueTierFromId } from './competitionsEngine';
import { computeStandings } from './matchEngine';

function buildOpeningId(seasonYear: number, day: number, clubId: string, kind: ManagerJobOpening['kind']): string {
  return `job-${seasonYear}-d${day}-${kind}-${clubId}`;
}

/**
 * Deterministically refreshes mid-season managerial job openings and direct club approaches.
 * Also supports emergency rescue openings if the user is under sacking threat or dismissed.
 */
export function refreshMidSeasonJobMarket(
  state: GameState,
  options?: { forceEmergency?: boolean }
): ManagerJobOpening[] {
  const existing = (state.managerJobOpenings ?? []).filter(
    (o) =>
      o.clubId !== state.userClubId &&
      o.expiresDay >= state.currentDay &&
      state.clubs.some((c) => c.id === o.clubId)
  );

  const userClub = state.clubs.find((c) => c.id === state.userClubId);
  const coachRep = state.coachHistory?.reputation ?? 62;
  const forceEmergency = Boolean(options?.forceEmergency);

  if (!forceEmergency && existing.length >= 3 && state.currentDay % 12 !== 0) {
    return existing;
  }

  // Compute rank per league for realistic pressure
  const rankByClub = new Map<string, number>();
  const leagueIds = Array.from(new Set(state.clubs.map((c) => c.leagueId)));
  for (const lid of leagueIds) {
    const table = computeStandings(state.clubs, state.fixtures, lid, state.competitions);
    table.forEach((row, idx) => rankByClub.set(row.clubId, idx + 1));
  }

  const candidates = state.clubs
    .filter((c) => c.id !== state.userClubId)
    .map((c) => {
      const tier: LeagueTier = getLeagueTierFromId(c.leagueId);
      const pos = rankByClub.get(c.id) ?? 10;
      const hash = Math.abs(
        (state.seasonYear * 73 + Math.floor(state.currentDay / 10) * 37 + c.id.charCodeAt(c.id.length - 1) * 19) | 0
      );
      const underperforming =
        (tier === 1 && c.reputation >= 76 && pos >= 11) ||
        (tier === 1 && pos >= 15) ||
        (tier >= 2 && pos >= 7);
      const directInterest =
        !forceEmergency &&
        coachRep >= c.reputation - 10 &&
        (state.boardConfidence >= 65 || (userClub && (rankByClub.get(userClub.id) ?? 10) <= 6));
      return { club: c, tier, pos, underperforming, directInterest, hash };
    });

  const openings: ManagerJobOpening[] = [...existing];
  const usedClubIds = new Set(openings.map((o) => o.clubId));

  if (forceEmergency) {
    // Guarantee 3 accessible rescue openings so a dismissed manager ALWAYS has a way to keep playing
    const rescues = candidates
      .filter((c) => !usedClubIds.has(c.club.id))
      .sort((a, b) => Math.abs(a.club.reputation - Math.min(72, coachRep + 4)) - Math.abs(b.club.reputation - Math.min(72, coachRep + 4)));
    for (const item of rescues.slice(0, 3)) {
      usedClubIds.add(item.club.id);
      openings.unshift({
        id: buildOpeningId(state.seasonYear, state.currentDay, item.club.id, 'resgate'),
        clubId: item.club.id,
        clubName: item.club.name,
        shortName: item.club.shortName,
        leagueName: getLeagueShortNameForTier(item.tier),
        tier: item.tier,
        reputation: item.club.reputation,
        budget: item.club.budget,
        currentPosition: item.pos,
        reason: 'Diretoria busca mudança imediata no comando para reagir na temporada.',
        kind: 'resgate',
        minReputation: 0,
        createdDay: state.currentDay,
        expiresDay: state.currentDay + 25,
      });
    }
    return openings.slice(0, 5);
  }

  // Regular mid-season vacancies (underperforming clubs) + 1 direct invitation if coach is doing well
  const sortedVacancies = candidates
    .filter((c) => !usedClubIds.has(c.club.id))
    .sort((a, b) => {
      const scoreA = (a.underperforming ? 40 : 0) + (a.directInterest ? 20 : 0) + (a.hash % 25);
      const scoreB = (b.underperforming ? 40 : 0) + (b.directInterest ? 20 : 0) + (b.hash % 25);
      return scoreB - scoreA || a.club.id.localeCompare(b.club.id);
    });

  for (const item of sortedVacancies) {
    if (openings.length >= 4) break;
    usedClubIds.add(item.club.id);
    const isDirect = item.directInterest && !openings.some((o) => o.kind === 'convite_direto');
    openings.push({
      id: buildOpeningId(state.seasonYear, state.currentDay, item.club.id, isDirect ? 'convite_direto' : 'vaga_aberta'),
      clubId: item.club.id,
      clubName: item.club.name,
      shortName: item.club.shortName,
      leagueName: getLeagueShortNameForTier(item.tier),
      tier: item.tier,
      reputation: item.club.reputation,
      budget: item.club.budget,
      currentPosition: item.pos,
      reason: isDirect
        ? `Seu trabalho chamou atenção da diretoria do ${item.club.shortName}, que abriu convite direto.`
        : item.underperforming
          ? `Campanha abaixo do esperado (${item.pos}º lugar) abriu vaga no comando técnico.`
          : `Clube avalia novo projeto esportivo ainda nesta temporada.`,
      kind: isDirect ? 'convite_direto' : 'vaga_aberta',
      minReputation: isDirect ? 0 : Math.max(30, item.club.reputation - 18),
      createdDay: state.currentDay,
      expiresDay: state.currentDay + 22,
    });
  }

  return openings.slice(0, 4);
}

/**
 * Pure mid-season club switch: moves the user manager to an open club vacancy without breaking
 * the active season calendar, standings, or history.
 */
export function acceptMidSeasonManagerJob(
  state: GameState,
  openingId: string
): { state: GameState; error?: string } {
  const openings = state.managerJobOpenings ?? [];
  const opening = openings.find((o) => o.id === openingId);
  if (!opening) {
    return { state, error: 'Esta vaga não está mais disponível no mercado de técnicos.' };
  }
  const targetClub = state.clubs.find((c) => c.id === opening.clubId);
  if (!targetClub) {
    return { state, error: 'Clube da vaga não encontrado no save.' };
  }
  const coachRep = state.coachHistory?.reputation ?? 62;
  if (opening.kind === 'vaga_aberta' && coachRep < opening.minReputation) {
    return {
      state,
      error: `Diretoria exige reputação mínima de ${opening.minReputation} (sua atual: ${coachRep}).`,
    };
  }

  const oldClub = state.clubs.find((c) => c.id === state.userClubId);
  const nextClubs = state.clubs.map((c) =>
    c.id === targetClub.id ? { ...c, managerName: state.coach.name } : c
  );

  const newsItem: NewsItem = {
    id: `news-job-switch-${state.seasonYear}-d${state.currentDay}-${targetClub.id}`,
    day: state.currentDay,
    category: 'clube',
    title: `Bomba no mercado! ${state.coach.name} assume o ${targetClub.name}`,
    body: oldClub
      ? `Após deixar o ${oldClub.name}, ${state.coach.name} aceitou o desafio no ${targetClub.name} (${opening.leagueName}) ainda durante a temporada ${state.seasonYear}.`
      : `${state.coach.name} assume oficialmente o comando do ${targetClub.name}.`,
    read: false,
  };

  const nextState: GameState = {
    ...state,
    userClubId: targetClub.id,
    leagueId: targetClub.leagueId,
    clubs: nextClubs,
    boardConfidence: opening.kind === 'resgate' ? 68 : 74,
    supporterConfidence: opening.kind === 'resgate' ? 64 : 72,
    boardAlertActive: false,
    ultimatumRemaining: null,
    coachFired: false,
    sackedAlert: null,
    transferNegotiation: null,
    transferSession: null,
    managerJobOpenings: openings.filter((o) => o.id !== openingId && o.clubId !== targetClub.id),
    news: [newsItem, ...state.news].slice(0, 40),
  };

  return { state: nextState };
}
