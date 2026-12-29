import { ensureClubDebt } from './clubFinanceCycle';
import { ensureCareerSocialFeed } from './socialNetwork';
import type { Club, ClubExtended, GameState, Player, YouthScoutAssignment } from './types';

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
  return {
    ...club,
    weeklyWageBudget: Math.max(club.weeklyWageBudget, floor),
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
    socialFeed: [],
  };
  next.socialFeed = ensureCareerSocialFeed(next);
  return next;
}
