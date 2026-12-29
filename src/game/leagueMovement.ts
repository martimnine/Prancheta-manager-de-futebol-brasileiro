import { getLeagueShortNameForTier, getLeagueTierFromId } from './competitionsEngine';
import { computeStandings } from './matchEngine';
import type { GameState } from './types';

export type LeagueMovement = 'acesso' | 'rebaixamento';

/** Regra única de acesso e rebaixamento, usada na virada, nos eventos e nas ofertas. */
export function getLeaguePromotionRelegationSummary(state: GameState) {
  const comps = state.competitions ?? [];
  const leagueComps = comps
    .filter((c) => c.type === 'league')
    .sort((a, b) => (a.tier ?? getLeagueTierFromId(a.id)) - (b.tier ?? getLeagueTierFromId(b.id)));

  const serieAComp = leagueComps.find((c) => (c.tier ?? getLeagueTierFromId(c.id)) === 1);
  const serieBComp = leagueComps.find((c) => (c.tier ?? getLeagueTierFromId(c.id)) === 2);

  const tableByCompId = new Map<string, ReturnType<typeof computeStandings>>();
  for (const lg of leagueComps) {
    tableByCompId.set(lg.id, computeStandings(state.clubs, state.fixtures, lg.id, comps));
  }

  const serieATable = serieAComp ? (tableByCompId.get(serieAComp.id) ?? []) : [];
  const serieBTable = serieBComp ? (tableByCompId.get(serieBComp.id) ?? []) : [];

  const promotedIds = new Set<string>();
  const relegatedIds = new Set<string>();
  const promotedToCompId = new Map<string, string>();
  const relegatedToCompId = new Map<string, string>();
  const promotedToLabel = new Map<string, string>();
  const relegatedToLabel = new Map<string, string>();

  const pairSummaries: Array<{
    upperShort: string;
    lowerShort: string;
    promotedNames: string[];
    relegatedNames: string[];
  }> = [];

  for (let i = 0; i < leagueComps.length - 1; i++) {
    const upperComp = leagueComps[i];
    const lowerComp = leagueComps[i + 1];
    const upperTier = upperComp.tier ?? getLeagueTierFromId(upperComp.id);
    const lowerTier = lowerComp.tier ?? getLeagueTierFromId(lowerComp.id);
    if (lowerTier !== upperTier + 1) continue;

    const upperTable = tableByCompId.get(upperComp.id) ?? [];
    const lowerTable = tableByCompId.get(lowerComp.id) ?? [];
    const configuredSwap = Math.min(
      upperComp.rules?.relegatedCount ?? 4,
      lowerComp.rules?.promotedCount ?? 4
    );
    const swap = Math.min(
      configuredSwap > 0 ? configuredSwap : 4,
      Math.floor(upperTable.length / 3),
      Math.floor(lowerTable.length / 3)
    );
    if (swap <= 0) continue;

    const upperShort = upperComp.shortName ?? getLeagueShortNameForTier(upperTier as 1 | 2 | 3 | 4);
    const lowerShort = lowerComp.shortName ?? getLeagueShortNameForTier(lowerTier as 1 | 2 | 3 | 4);
    const relRows = upperTable.slice(upperTable.length - swap);
    const promRows = lowerTable.slice(0, swap);

    for (const r of relRows) {
      relegatedIds.add(r.clubId);
      relegatedToCompId.set(r.clubId, lowerComp.id);
      relegatedToLabel.set(r.clubId, lowerShort);
    }
    for (const r of promRows) {
      promotedIds.add(r.clubId);
      promotedToCompId.set(r.clubId, upperComp.id);
      promotedToLabel.set(r.clubId, upperShort);
    }

    pairSummaries.push({
      upperShort,
      lowerShort,
      promotedNames: promRows.map((r) => r.clubName),
      relegatedNames: relRows.map((r) => r.clubName),
    });
  }

  // Backward-compatible top-pair fields (Série A <-> Série B) + full pyramid maps
  const topSwap =
    serieAComp && serieBComp
      ? Math.min(4, Math.floor(serieATable.length / 4), Math.floor(serieBTable.length / 3))
      : 0;
  const topRelegatedRows = topSwap > 0 ? serieATable.slice(serieATable.length - topSwap) : [];
  const topPromotedRows = topSwap > 0 ? serieBTable.slice(0, topSwap) : [];

  return {
    leagueComps,
    tableByCompId,
    serieAComp,
    serieBComp,
    serieATable,
    serieBTable,
    swapCount: topSwap,
    promotedIds,
    relegatedIds,
    promotedToCompId,
    relegatedToCompId,
    promotedToLabel,
    relegatedToLabel,
    pairSummaries,
    relegatedClubNames: topRelegatedRows.map((r) => r.clubName),
    promotedClubNames: topPromotedRows.map((r) => r.clubName),
  };
}

export function getLeagueMovement(state: GameState, clubId: string = state.userClubId): LeagueMovement | null {
  const summary = getLeaguePromotionRelegationSummary(state);
  if (summary.promotedIds.has(clubId)) return 'acesso';
  if (summary.relegatedIds.has(clubId)) return 'rebaixamento';
  return null;
}
