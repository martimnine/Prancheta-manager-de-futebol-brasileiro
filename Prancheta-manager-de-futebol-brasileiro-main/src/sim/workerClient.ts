import type { SimClub, SimMatchFixture, SimMatchResult } from './types';
import {
  handleSimWorkerRequest,
  type SimWorkerRequest,
  type SimWorkerResponse,
} from './worker';

let workerInstance: Worker | null = null;
let workerFailed = false;
let reqSeq = 1;

function getOrCreateWorker(): Worker | null {
  if (workerFailed) return null;
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module',
      });
      workerInstance.addEventListener('error', () => {
        workerFailed = true;
        workerInstance = null;
      });
    } catch {
      workerFailed = true;
      workerInstance = null;
    }
  }
  return workerInstance;
}

function dispatchWorker<T extends SimWorkerResponse>(req: SimWorkerRequest): Promise<T> {
  const worker = getOrCreateWorker();
  if (!worker) {
    return Promise.resolve(handleSimWorkerRequest(req) as T);
  }

  return new Promise<T>((resolve, reject) => {
    const onMessage = (ev: MessageEvent<SimWorkerResponse>) => {
      if (ev.data?.id !== req.id) return;
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      if (ev.data.ok) {
        resolve(ev.data as T);
      } else {
        reject(new Error(ev.data.error));
      }
    };

    const onError = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      workerFailed = true;
      workerInstance = null;
      // Graceful fallback on worker failure
      resolve(handleSimWorkerRequest(req) as T);
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage(req);
  });
}

export async function simulateRoundAsync(params: {
  fixtures: SimMatchFixture[];
  clubs: SimClub[];
  seed: number;
  userClubId?: string;
  sectorAdjustmentsByFixtureId?: Record<string, import('./match/engine').MatchSectorAdjustments>;
}): Promise<SimMatchResult[]> {
  const id = `sim-req-${reqSeq++}`;
  const res = await dispatchWorker<Extract<SimWorkerResponse, { type: 'SIMULATE_ROUND' }>>({
    id,
    type: 'SIMULATE_ROUND',
    payload: params,
  });
  return res.results;
}

export async function simulateMatchAsync(params: {
  fixture: SimMatchFixture;
  homeClub: SimClub;
  awayClub: SimClub;
  seed: number;
  userClubId?: string;
}): Promise<SimMatchResult> {
  const id = `sim-req-${reqSeq++}`;
  const res = await dispatchWorker<Extract<SimWorkerResponse, { type: 'SIMULATE_MATCH' }>>({
    id,
    type: 'SIMULATE_MATCH',
    payload: {
      fixture: params.fixture,
      homeClub: params.homeClub,
      awayClub: params.awayClub,
      options: {
        seed: params.seed,
        userClubId: params.userClubId,
      },
    },
  });
  return res.result;
}
