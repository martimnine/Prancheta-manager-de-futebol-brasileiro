import type { Club, FormResult, MatchFixture } from './types';

export const RECENT_MATCH_HISTORY_LIMIT = 5;

export interface RecentMatchHistoryItem {
  fixtureId: string;
  day: number;
  round: number;
  competitionId?: string;
  stageLabel?: string;
  venue: 'casa' | 'fora';
  userGoals: number;
  opponentGoals: number;
  opponentClubId: string;
  opponentShortName: string;
  opponentName: string;
  result: FormResult;
  decidedByPenalties: boolean;
  penaltyUser: number | null;
  penaltyOpponent: number | null;
  scoreLabel: string;
}

function isPlayedUserFixture(fixture: MatchFixture, userClubId: string): boolean {
  if (!fixture.played) return false;
  if (fixture.homeGoals === null || fixture.awayGoals === null) return false;
  return fixture.homeClubId === userClubId || fixture.awayClubId === userClubId;
}

function formResultFromScore(userGoals: number, opponentGoals: number): FormResult {
  if (userGoals > opponentGoals) return 'V';
  if (userGoals < opponentGoals) return 'D';
  return 'E';
}

function formatScoreLabel(
  userGoals: number,
  opponentGoals: number,
  decidedByPenalties: boolean,
  penaltyUser: number | null,
  penaltyOpponent: number | null
): string {
  const base = `${userGoals}–${opponentGoals}`;
  if (
    decidedByPenalties &&
    penaltyUser !== null &&
    penaltyOpponent !== null
  ) {
    return `${base} (${penaltyUser}–${penaltyOpponent} pen.)`;
  }
  return base;
}

function clubLookup(
  clubs: Array<Pick<Club, 'id' | 'name' | 'shortName'>>
): Map<string, Pick<Club, 'id' | 'name' | 'shortName'>> {
  return new Map(clubs.map((club) => [club.id, club]));
}

type RecentHistoryState = {
  userClubId: string;
  fixtures: MatchFixture[];
  clubs: Array<Pick<Club, 'id' | 'name' | 'shortName'>>;
};

/**
 * Histórico derivado das fixtures já jogadas. Não persiste estado extra no save.
 * Ordem cronológica: o jogo mais antigo dos recortes fica à esquerda.
 */
export function listRecentUserMatches(
  state: RecentHistoryState,
  limit = RECENT_MATCH_HISTORY_LIMIT
): RecentMatchHistoryItem[] {
  const clubs = clubLookup(state.clubs);
  const played = state.fixtures
    .filter((fixture) => isPlayedUserFixture(fixture, state.userClubId))
    .sort((a, b) => a.day - b.day || a.round - b.round || a.id.localeCompare(b.id));

  const recent = played.slice(Math.max(0, played.length - Math.max(0, limit)));

  return recent.map((fixture) => {
    const isHome = fixture.homeClubId === state.userClubId;
    const userGoals = isHome ? fixture.homeGoals! : fixture.awayGoals!;
    const opponentGoals = isHome ? fixture.awayGoals! : fixture.homeGoals!;
    const opponentClubId = isHome ? fixture.awayClubId : fixture.homeClubId;
    const opponent = clubs.get(opponentClubId);
    const decidedByPenalties = Boolean(fixture.decidedByPenalties);
    const penaltyUser = decidedByPenalties
      ? (isHome ? fixture.penaltyHome : fixture.penaltyAway) ?? null
      : null;
    const penaltyOpponent = decidedByPenalties
      ? (isHome ? fixture.penaltyAway : fixture.penaltyHome) ?? null
      : null;

    return {
      fixtureId: fixture.id,
      day: fixture.day,
      round: fixture.round,
      competitionId: fixture.competitionId,
      stageLabel: fixture.stageLabel,
      venue: isHome ? 'casa' : 'fora',
      userGoals,
      opponentGoals,
      opponentClubId,
      opponentShortName: opponent?.shortName ?? opponentClubId,
      opponentName: opponent?.name ?? opponentClubId,
      result: formResultFromScore(userGoals, opponentGoals),
      decidedByPenalties,
      penaltyUser,
      penaltyOpponent,
      scoreLabel: formatScoreLabel(
        userGoals,
        opponentGoals,
        decidedByPenalties,
        penaltyUser,
        penaltyOpponent
      ),
    };
  });
}
