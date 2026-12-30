import { ensureClubDebt } from './clubFinanceCycle';
import { ensureCareerSocialFeed } from './socialNetwork';
import type { Club, ClubExtended, GameState, Player, PlayerConversation, YouthScoutAssignment } from './types';

export type CareerClub = Club & ClubExtended;

export function weeklyPayroll(players: Player[]): number {
  return players.reduce((sum, player) => sum + (player.loanedOut ? 0 : player.weeklyWage), 0);
}

/**
 * After aging, inherited wages can exceed the previous wage budget.
 * Keep promotion/relegation adjustments already applied, then guarantee
 * enough room to keep the inherited squad playable.
 */
export function carryClubWageBudget(club: CareerClub): CareerClub {
  const payroll = weeklyPayroll(club.players);
  const floor = Math.round(payroll * 1.18);
  const current = Number.isFinite(club.weeklyWageBudget) ? club.weeklyWageBudget : 0;
  return {
    ...club,
    weeklyWageBudget: Math.max(current, floor),
  };
}

export function carryClubConstruction(club: CareerClub): CareerClub {
  const withDebt = ensureClubDebt(club);
  return carryClubWageBudget({
    ...withDebt,
    debt: Math.max(0, Math.round(withDebt.debt ?? 0)),
    stadiumCapacity: club.stadiumCapacity,
    ticketPrice: club.ticketPrice,
    facilities: club.facilities ? { ...club.facilities } : club.facilities,
    staff: club.staff ? club.staff.map((member) => ({ ...member })) : club.staff,
    socioCount: club.socioCount,
  });
}

export function rebaseYouthScoutAssignmentsForNewSeason(
  assignments: YouthScoutAssignment[] | undefined,
): YouthScoutAssignment[] {
  return (assignments ?? []).map((assignment) => {
    if (assignment.status !== 'active') return assignment;
    return {
      ...assignment,
      startedDay: 1,
      lastProcessedDay: 0,
    };
  });
}

export function rebaseConversationsForNewSeason(
  conversations: PlayerConversation[] | undefined,
  nextSeasonYear: number,
): PlayerConversation[] {
  return (conversations ?? []).map((conversation) => {
    if (conversation.resolved) {
      return {
        ...conversation,
        seasonYear: conversation.seasonYear ?? nextSeasonYear - 1,
      };
    }
    return {
      ...conversation,
      day: 1,
      seasonYear: nextSeasonYear,
    };
  });
}

export function conversationSceneDay(
  conversation: Pick<PlayerConversation, 'day' | 'seasonYear'>,
  state: Pick<GameState, 'currentDay' | 'seasonYear'>,
): number {
  if (typeof conversation.seasonYear === 'number' && conversation.seasonYear !== state.seasonYear) {
    return state.currentDay;
  }
  if (conversation.day > state.currentDay) {
    return state.currentDay;
  }
  return conversation.day;
}

export function applySeasonContinuity(params: {
  rolledState: GameState;
  clubs: CareerClub[];
}): GameState {
  const clubs = params.clubs.map(carryClubConstruction);
  const next: GameState = {
    ...params.rolledState,
    clubs,
    loanOffers: [],
    recentMediaHistory: [],
    youthScoutAssignments: rebaseYouthScoutAssignmentsForNewSeason(params.rolledState.youthScoutAssignments),
    conversations: rebaseConversationsForNewSeason(
      params.rolledState.conversations,
      params.rolledState.seasonYear,
    ),
    socialFeed: [],
  };
  next.socialFeed = ensureCareerSocialFeed(next);
  return next;
}
