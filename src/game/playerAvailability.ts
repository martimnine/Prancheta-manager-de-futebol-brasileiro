import type { GameState, MatchFixture, Player } from './types';
import { formatCareerDate } from './worldGenerator';

export interface PlayerInjuryAvailability {
  type: string;
  severity: Player['injurySeverity'] | null;
  remainingDays: number;
  returnDay: number;
  returnDateLabel: string;
}

export interface PlayerSuspensionAvailability {
  remainingMatches: number;
  lastMissedFixtureDay: number | null;
  returnDay: number | null;
  returnDateLabel: string;
  firstAvailableFixtureDay: number | null;
}

export interface PlayerAvailabilityProjection {
  available: boolean;
  injury: PlayerInjuryAvailability | null;
  suspension: PlayerSuspensionAvailability | null;
}

function severityLabel(severity: Player['injurySeverity'] | null): string | null {
  if (severity === 'leve') return 'leve';
  if (severity === 'media') return 'média';
  if (severity === 'grave') return 'grave';
  return null;
}

export function listUpcomingClubFixtures(
  fixtures: MatchFixture[],
  clubId: string
): MatchFixture[] {
  return fixtures
    .filter(
      (fixture) =>
        !fixture.played &&
        (fixture.homeClubId === clubId || fixture.awayClubId === clubId)
    )
    .sort((a, b) => a.day - b.day || a.round - b.round || a.id.localeCompare(b.id));
}

/**
 * Converte os dias restantes já calculados pela simulação em dia de retorno.
 * Cada avanço de calendário reduz `injuredDays` em 1; o atleta volta no dia
 * em que o contador zera.
 */
export function projectInjuryReturnDay(currentDay: number, injuredDays: number): number {
  return currentDay + Math.max(0, injuredDays);
}

/**
 * A suspensão é cumprida nos próximos jogos do clube. O retorno é o dia do
 * primeiro compromisso em que o atleta já pode ser relacionado. Sem jogos
 * suficientes no calendário, o retorno cai no dia seguinte ao último jogo
 * restante que ele ainda precisa cumprir.
 */
export function projectSuspensionReturn(
  remainingMatches: number,
  upcomingFixtures: MatchFixture[]
): Pick<
  PlayerSuspensionAvailability,
  'lastMissedFixtureDay' | 'returnDay' | 'firstAvailableFixtureDay'
> {
  if (remainingMatches <= 0) {
    return {
      lastMissedFixtureDay: null,
      returnDay: null,
      firstAvailableFixtureDay: upcomingFixtures[0]?.day ?? null,
    };
  }

  const lastMissed = upcomingFixtures[remainingMatches - 1] ?? null;
  const firstAvailable = upcomingFixtures[remainingMatches] ?? null;

  if (firstAvailable) {
    return {
      lastMissedFixtureDay: lastMissed?.day ?? null,
      returnDay: firstAvailable.day,
      firstAvailableFixtureDay: firstAvailable.day,
    };
  }

  if (lastMissed) {
    return {
      lastMissedFixtureDay: lastMissed.day,
      returnDay: lastMissed.day + 1,
      firstAvailableFixtureDay: null,
    };
  }

  return {
    lastMissedFixtureDay: null,
    returnDay: null,
    firstAvailableFixtureDay: null,
  };
}

export function projectPlayerAvailability(
  player: Player,
  state: Pick<GameState, 'currentDay' | 'seasonYear' | 'fixtures'>,
  clubId: string
): PlayerAvailabilityProjection {
  const injuredDays = Math.max(0, player.injuredDays ?? 0);
  const remainingMatches = Math.max(0, player.suspensionMatches ?? 0);
  const upcoming = listUpcomingClubFixtures(state.fixtures, clubId);

  const injury =
    injuredDays > 0
      ? (() => {
          const returnDay = projectInjuryReturnDay(state.currentDay, injuredDays);
          return {
            type: player.injuryType?.trim() || 'Lesão',
            severity: player.injurySeverity ?? null,
            remainingDays: injuredDays,
            returnDay,
            returnDateLabel: formatCareerDate(returnDay, state.seasonYear),
          };
        })()
      : null;

  const suspension =
    remainingMatches > 0
      ? (() => {
          const projected = projectSuspensionReturn(remainingMatches, upcoming);
          return {
            remainingMatches,
            lastMissedFixtureDay: projected.lastMissedFixtureDay,
            returnDay: projected.returnDay,
            firstAvailableFixtureDay: projected.firstAvailableFixtureDay,
            returnDateLabel: projected.returnDay
              ? formatCareerDate(projected.returnDay, state.seasonYear)
              : 'Após cumprir os jogos restantes',
          };
        })()
      : null;

  return {
    available: !injury && !suspension,
    injury,
    suspension,
  };
}

export function formatInjurySeverity(severity: Player['injurySeverity'] | null): string | null {
  return severityLabel(severity);
}

export function formatHistoryInjuryReturn(
  injuryDay: number,
  durationDays: number,
  seasonYear: number
): { returnDay: number; returnDateLabel: string } {
  const returnDay = injuryDay + Math.max(0, durationDays);
  return {
    returnDay,
    returnDateLabel: formatCareerDate(returnDay, seasonYear),
  };
}
