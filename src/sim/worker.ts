import { createSeededRng } from './rng';
import { runMatchSimulation, type SimulateMatchOptions } from './match/engine';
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
      const rng = createSeededRng(req.payload.options?.seed ?? 2026);
      const result = runMatchSimulation(
        req.payload.fixture,
        req.payload.homeClub,
        req.payload.awayClub,
        {
          ...req.payload.options,
          rng,
        }
      );
      return { id: req.id, ok: true, type: 'SIMULATE_MATCH', result };
    }

    if (req.type === 'SIMULATE_ROUND') {
      const clubMap = new Map(req.payload.clubs.map((c) => [c.id, c]));
      const rng = createSeededRng(req.payload.seed);
      const results: SimMatchResult[] = [];
      for (const fix of req.payload.fixtures) {
        const home = clubMap.get(fix.homeClubId);
        const away = clubMap.get(fix.awayClubId);
        if (!home || !away) continue;
        results.push(
          runMatchSimulation(fix, home, away, {
            rng: rng.fork(fix.id),
            userClubId: req.payload.userClubId,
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
