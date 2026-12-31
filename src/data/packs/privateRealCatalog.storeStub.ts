/**
 * Store-safe stub for `privateRealCatalog.ts`.
 * Automatically aliased by Vite when building with `--mode store` (`VITE_STORE_PUBLIC_BUILD=true`)
 * so public store bundles (APK / EXE / AppImage) contain zero real-world club or player names.
 */
import type { RegionId } from '../../game/types';
import type { DataPack, NationalTeamSeed } from './types';

export const NATIONAL_TEAM_SEEDS: NationalTeamSeed[] = [];

export function listAllPrivateRealCatalogFullNames(): string[] {
  return [];
}

export function reserveAllPrivateRealCatalogNames(usedNames: Set<string>): Set<string> {
  return usedNames;
}

export function buildPrivateRealBlueprintPack(
  region: RegionId = 'brasil',
  season = 2026
): DataPack {
  return {
    id: `prancheta-store-stub-${region}-${season}`,
    name: 'Universo Oficial Prancheta (Loja)',
    version: '1.0',
    profile: 'fictional',
    season,
    region: 'brasil',
    source: 'Prancheta Universo Oficial',
    licenseNote: 'Universo 100% original e fictício.',
    competitions: [],
    clubs: [],
    players: [],
    staff: [],
    nationalTeams: [],
  };
}
