import type { PlayerPosition, RatingProvenance, RatingSourceValue } from '../../game/types';

export interface DerivedRatingWeights {
  sourceAWeight: number;
  sourceBWeight: number;
  performanceWeight: number;
}

export const DEFAULT_RATING_WEIGHTS: DerivedRatingWeights = {
  sourceAWeight: 0.4,
  sourceBWeight: 0.35,
  performanceWeight: 0.25,
};

export const DERIVED_RATING_FORMULA_VERSION = 'prancheta-derived-v1.0';

export interface DerivedRatingInput {
  sources: Array<{
    sourceId: string;
    sourceName: string;
    rawRating: number;
    weight?: number;
    updatedAt?: string;
    license: RatingSourceValue['license'];
  }>;
  age: number;
  position: PlayerPosition;
  seasonAppearances?: number;
  seasonGoals?: number;
  seasonAssists?: number;
  averageMatchRating?: number;
  leagueTier?: 1 | 2 | 3;
  leagueStrength?: number; // 60-95
  origin: RatingProvenance['origin'];
  weights?: Partial<DerivedRatingWeights>;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes an auditable, recalculable derived player rating:
 * rating_final = weighted_avg(authorized_sources)
 *              + performance_adjustment
 *              + age_adjustment
 *              + position_adjustment
 *              + consistency_adjustment
 *              + league_context_adjustment
 */
export function computeDerivedRating(input: DerivedRatingInput): RatingProvenance {
  const weights: DerivedRatingWeights = {
    sourceAWeight: input.weights?.sourceAWeight ?? DEFAULT_RATING_WEIGHTS.sourceAWeight,
    sourceBWeight: input.weights?.sourceBWeight ?? DEFAULT_RATING_WEIGHTS.sourceBWeight,
    performanceWeight: input.weights?.performanceWeight ?? DEFAULT_RATING_WEIGHTS.performanceWeight,
  };

  const nowIso = new Date().toISOString();
  const normalizedSources: RatingSourceValue[] = (input.sources.length > 0
    ? input.sources
    : [
        {
          sourceId: 'prancheta-baseline',
          sourceName: 'Modelo Base Prancheta',
          rawRating: 70,
          weight: 1,
          updatedAt: nowIso,
          license: 'derived-model' as const,
        },
      ]
  ).map((src, idx) => {
    const defaultWeight =
      idx === 0 ? weights.sourceAWeight : idx === 1 ? weights.sourceBWeight : 0.2;
    return {
      sourceId: src.sourceId,
      sourceName: src.sourceName,
      rawRating: clamp(Math.round(src.rawRating), 40, 96),
      weight: src.weight ?? defaultWeight,
      updatedAt: src.updatedAt ?? nowIso,
      license: src.license,
    };
  });

  const totalWeight = normalizedSources.reduce((acc, s) => acc + Math.max(0.01, s.weight), 0);
  const weightedBase =
    normalizedSources.reduce((acc, s) => acc + s.rawRating * Math.max(0.01, s.weight), 0) /
    Math.max(0.01, totalWeight);

  const apps = Math.max(0, input.seasonAppearances ?? 0);
  const goals = Math.max(0, input.seasonGoals ?? 0);
  const assists = Math.max(0, input.seasonAssists ?? 0);
  const avgMatch = input.averageMatchRating ?? 6.75;

  // Performance adjustment scaled by configured performanceWeight
  const goalImpact =
    input.position === 'ST' || input.position === 'LW' || input.position === 'RW'
      ? (goals * 0.22 + assists * 0.14) / Math.max(8, apps)
      : (goals * 0.28 + assists * 0.2) / Math.max(8, apps);
  const matchDelta = (avgMatch - 6.7) * 3.2;
  const rawPerformance = apps > 0 ? clamp(matchDelta + goalImpact * 4.5, -4, 4.5) : 0;
  const performanceAdj = round2(rawPerformance * (weights.performanceWeight / 0.25));

  // Age curve adjustment (peak 23-29)
  const ageAdj = round2(
    input.age <= 20
      ? -0.6
      : input.age >= 23 && input.age <= 29
        ? 0.5
        : input.age >= 35
          ? -1.4
          : input.age >= 32
            ? -0.6
            : 0
  );

  // Position maturity adjustment (GK/CB peak later, wingers peak earlier)
  const positionAdj = round2(
    (input.position === 'GK' || input.position === 'CB') && input.age >= 27 && input.age <= 34
      ? 0.7
      : (input.position === 'LW' || input.position === 'RW') && input.age <= 25
        ? 0.5
        : 0
  );

  // Consistency adjustment based on sample of matches played
  const consistencyAdj = round2(
    apps >= 25 && avgMatch >= 6.9
      ? 1.0
      : apps >= 15 && avgMatch >= 6.7
        ? 0.4
        : apps > 0 && apps < 5
          ? -0.5
          : 0
  );

  // League context adjustment
  const leagueStrength = input.leagueStrength ?? (input.leagueTier === 2 ? 70 : 80);
  const leagueContextAdj = round2(clamp((leagueStrength - 78) * 0.12, -2, 2.2));

  const finalRating = clamp(
    Math.round(
      weightedBase + performanceAdj + ageAdj + positionAdj + consistencyAdj + leagueContextAdj
    ),
    45,
    96
  );

  // Confidence rises with number of independent sources and match appearances
  const sourceConfidence = Math.min(0.65, 0.35 + normalizedSources.length * 0.15);
  const matchConfidence = Math.min(0.3, apps * 0.012);
  const confidence = round2(clamp(sourceConfidence + matchConfidence, 0.35, 0.96));

  return {
    sources: normalizedSources,
    weights,
    adjustments: {
      performance: performanceAdj,
      age: ageAdj,
      position: positionAdj,
      consistency: consistencyAdj,
      leagueContext: leagueContextAdj,
    },
    finalRating,
    calculatedAt: nowIso,
    formulaVersion: DERIVED_RATING_FORMULA_VERSION,
    confidence,
    origin: input.origin,
  };
}

/**
 * Parses a user-provided local CSV of private player ratings (e.g. name,club,position,sourceA,sourceB,age)
 * into DerivedRatingInput records. Never fetches or scrapes external proprietary sites.
 */
export function parseLocalPrivateRatingsCsv(csvText: string): Array<{
  name: string;
  clubName: string;
  position: PlayerPosition;
  age: number;
  nationality: string;
  provenance: RatingProvenance;
}> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length === 0) return [];
  const startIdx = lines[0].toLowerCase().includes('name') || lines[0].toLowerCase().includes('nome') ? 1 : 0;
  const validPos = new Set<PlayerPosition>(['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST']);
  const out: Array<{
    name: string;
    clubName: string;
    position: PlayerPosition;
    age: number;
    nationality: string;
    provenance: RatingProvenance;
  }> = [];

  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(/[;,]/).map((c) => c.trim());
    if (cols.length < 4) continue;
    const [name, clubName, rawPos, rawA, rawB, rawAge, rawNat] = cols;
    const pos = validPos.has(rawPos.toUpperCase() as PlayerPosition)
      ? (rawPos.toUpperCase() as PlayerPosition)
      : 'CM';
    const ratingA = Number(rawA);
    const ratingB = rawB ? Number(rawB) : NaN;
    const age = Number(rawAge) || 24;
    const nationality = rawNat || 'Brasil';

    const sources: DerivedRatingInput['sources'] = [];
    if (Number.isFinite(ratingA)) {
      sources.push({
        sourceId: 'local-source-a',
        sourceName: 'Arquivo Privado (Fonte A)',
        rawRating: ratingA,
        license: 'private-user-file',
      });
    }
    if (Number.isFinite(ratingB)) {
      sources.push({
        sourceId: 'local-source-b',
        sourceName: 'Arquivo Privado (Fonte B)',
        rawRating: ratingB,
        license: 'private-user-file',
      });
    }
    if (sources.length === 0) continue;

    out.push({
      name,
      clubName,
      position: pos,
      age,
      nationality,
      provenance: computeDerivedRating({
        sources,
        age,
        position: pos,
        origin: 'private-local',
      }),
    });
  }

  return out;
}
