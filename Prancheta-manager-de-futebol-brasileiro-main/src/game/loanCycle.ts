import type { Club, GameState, LoanAgreement, Player } from './types';

/**
 * Extra data is intentionally kept outside shared types so legacy saves remain
 * loadable. It is only needed when an offer points to a club that is not in the
 * local world (e.g. Portugal or MLS).
 */
type PersistedLoan = LoanAgreement & { playerSnapshot?: Player };

export interface LoanCycleResult {
  clubs: GameState['clubs'];
  loans: LoanAgreement[];
  expired: Array<{ loan: LoanAgreement; playerName: string }>;
}

function isValidWeeks(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isSafeInteger(value) && value >= 0;
}

function findPlayer(club: Club, playerId: string): Player | undefined {
  return club.players.find((player) => player.id === playerId);
}

/**
 * Advances loan terms on weekly boundaries and settles agreements that reach
 * zero. The function is deliberately defensive: malformed/legacy agreements
 * are retained with a safe non-negative counter, while an unknown external
 * destination is treated as having no local squad to remove from.
 */
export function processLoanCycle(
  state: Pick<GameState, 'clubs' | 'loans'>,
  shouldDecrement: boolean,
): LoanCycleResult {
  let clubs = state.clubs.map((club) => ({ ...club, players: [...club.players] }));
  const expired: LoanCycleResult['expired'] = [];
  const nextLoans: LoanAgreement[] = [];

  for (const rawLoan of state.loans ?? []) {
    const loan = rawLoan as PersistedLoan;
    const currentWeeks = isValidWeeks(loan.weeksRemaining) ? loan.weeksRemaining : 0;
    const weeksRemaining = shouldDecrement ? Math.max(0, currentWeeks - 1) : currentWeeks;

    if (weeksRemaining > 0) {
      nextLoans.push({ ...rawLoan, weeksRemaining });
      continue;
    }

    const origin = clubs.find((club) => club.id === loan.fromClubId);
    const destination = clubs.find((club) => club.id === loan.toClubId);
    const destinationPlayer = destination ? findPlayer(destination, loan.playerId) : undefined;
    const returnPlayer = destinationPlayer ?? loan.playerSnapshot;

    // Remove the loanee from a represented destination before returning it.
    if (destination && destination.id !== origin?.id) {
      clubs = clubs.map((club) =>
        club.id === destination.id
          ? { ...club, players: club.players.filter((player) => player.id !== loan.playerId) }
          : club,
      );
    }

    // External destinations have no local squad. The snapshot captured at
    // acceptance time lets the player come back without inventing a club.
    if (origin && returnPlayer && !findPlayer(origin, loan.playerId)) {
      const restored: Player = { ...returnPlayer, loanedOut: false, loanListed: false };
      clubs = clubs.map((club) =>
        club.id === origin.id ? { ...club, players: [...club.players, restored] } : club,
      );
    }

    expired.push({ loan: rawLoan, playerName: returnPlayer?.name ?? loan.playerName });
  }

  return { clubs, loans: nextLoans, expired };
}

/** Type-safe construction for the optional external-destination snapshot. */
export function withLoanSnapshot(loan: LoanAgreement, player: Player): LoanAgreement {
  return { ...(loan as PersistedLoan), playerSnapshot: { ...player } } as LoanAgreement;
}
