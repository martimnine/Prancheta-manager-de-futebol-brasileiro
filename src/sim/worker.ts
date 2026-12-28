import {
  deriveFixtureMatchSeed,
  runMatchSimulation,
  type MatchSectorAdjustments,
  type SimulateMatchOptions,
} from './match/engine';
import type {
  SimClub,
  SimMatchFixture,
  SimMatchResult,
} from './types';

export type SimWorkerRequest =
  | {
      id: string;
      type: 'SIMULATE_MATCH';
      payload: {
        fixture: SimMatchFixture;
        homeClub: SimClub;
        awayClub: SimClub;
        options?: Omit<SimulateMatchOptions, 'rng'>;
      };
    }
  | {
      id: string;
      type: 'SIMULATE_ROUND';
      payload: {
        fixtures: SimMatchFixture[];
        clubs: SimClub[];
        seed: number;
        userClubId?: string;
        sectorAdjustmentsByFixtureId?: Record<string, MatchSectorAdjustments>;
      };
    };

export type SimWorkerResponse =
  | {
      id: string;
      ok: true;
      type: 'SIMULATE_MATCH';
      result: SimMatchResult;
    }
  | {
      id: string;
      ok: true;
      type: 'SIMULATE_ROUND';
      results: SimMatchResult[];
    }
  | {
      id: string;
      ok: false;
      error: string;
    };

export function handleSimWorkerRequest(req: SimWorkerRequest): SimWorkerResponse {
  try {
    if (req.type === 'SIMULATE_MATCH') {
      const result = runMatchSimulation(
        req.payload.fixture,
        req.payload.homeClub,
        req.payload.awayClub,
        {
          ...req.payload.options,
          seed: req.payload.options?.seed ?? 2026,
        }
      );
      return { id: req.id, ok: true, type: 'SIMULATE_MATCH', result };
    }

    if (req.type === 'SIMULATE_ROUND') {
      const clubMap = new Map(req.payload.clubs.map((c) => [c.id, c]));
      const results: SimMatchResult[] = [];
      for (const fix of req.payload.fixtures) {
        const home = clubMap.get(fix.homeClubId);
        const away = clubMap.get(fix.awayClubId);
        if (!home || !away) continue;
        results.push(
          runMatchSimulation(fix, home, away, {
            seed: deriveFixtureMatchSeed(req.payload.seed, fix.id),
            userClubId: req.payload.userClubId,
            sectorAdjustments: req.payload.sectorAdjustmentsByFixtureId?.[fix.id],
          })
        );
      }
      return { id: req.id, ok: true, type: 'SIMULATE_ROUND', results };
    }

    return { id: (req as { id: string }).id, ok: false, error: 'Ação desconhecida no worker.' };
  } catch (err) {
    return {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Falha na simulação em worker.',
    };
  }
}

// Register Web Worker message handler when running inside a DedicatedWorkerGlobalScope
if (typeof self !== 'undefined' && typeof (self as unknown as { postMessage?: unknown }).postMessage === 'function' && typeof window === 'undefined') {
  self.addEventListener('message', (event: MessageEvent<SimWorkerRequest>) => {
    const response = handleSimWorkerRequest(event.data);
    (self as unknown as { postMessage: (msg: SimWorkerResponse) => void }).postMessage(response);
  });
}
