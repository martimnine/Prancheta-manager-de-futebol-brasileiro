import type { PresentationEvent, PresentationPriority } from './presentationEvents';

/**
 * Eventos de apresentação pendentes no estado da carreira.
 *
 * Este módulo é deliberadamente puro: não importa React, DOM, Capacitor,
 * Tauri ou APIs de armazenamento. A UI pode consumir a fila, mas não deve
 * possuir regras para criá-la ou deduplicá-la.
 */
export type PendingPresentationEvent = PresentationEvent<unknown>;

export interface PresentationQueueState {
  pendingPresentationEvents?: PendingPresentationEvent[];
  completedPresentationEventIds?: string[];
}

const PRIORITY_WEIGHT: Record<PresentationPriority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  historic: 3,
};

function sortPendingEvents(events: PendingPresentationEvent[]): PendingPresentationEvent[] {
  return [...events].sort((a, b) => {
    const priorityDelta = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (priorityDelta !== 0) return priorityDelta;
    if (a.day !== b.day) return a.day - b.day;
    return a.id.localeCompare(b.id);
  });
}

/** Adiciona um evento uma única vez e mantém prioridade histórica primeiro. */
export function enqueuePresentationEvent<TPayload>(
  state: PresentationQueueState,
  event: PresentationEvent<TPayload>,
): PresentationQueueState {
  const pending = state.pendingPresentationEvents ?? [];
  const completed = new Set(state.completedPresentationEventIds ?? []);
  if (completed.has(event.id) || pending.some((item) => item.id === event.id)) {
    return state;
  }

  return {
    ...state,
    pendingPresentationEvents: sortPendingEvents([
      ...pending,
      event as PendingPresentationEvent,
    ]),
  };
}

/** Retorna o próximo evento sem removê-lo do estado. */
export function peekPresentationEvent(
  state: PresentationQueueState,
): PendingPresentationEvent | null {
  return state.pendingPresentationEvents?.[0] ?? null;
}

/** Marca um evento como concluído ou pulado e o remove da fila. */
export function completePresentationEvent(
  state: PresentationQueueState,
  eventId: string,
): PresentationQueueState {
  const pending = state.pendingPresentationEvents ?? [];
  if (!pending.some((event) => event.id === eventId)) return state;

  const completed = Array.from(
    new Set([...(state.completedPresentationEventIds ?? []), eventId]),
  ).slice(-200);

  return {
    ...state,
    pendingPresentationEvents: pending.filter((event) => event.id !== eventId),
    completedPresentationEventIds: completed,
  };
}

/** Adia um evento sem marcá-lo como concluído. */
export function deferPresentationEvent(
  state: PresentationQueueState,
  eventId: string,
): PresentationQueueState {
  const pending = state.pendingPresentationEvents ?? [];
  const event = pending.find((item) => item.id === eventId);
  if (!event) return state;

  return {
    ...state,
    pendingPresentationEvents: [...pending.filter((item) => item.id !== eventId), event],
  };
}

/** Remove eventos órfãos de saves antigos ou dados incompletos. */
export function normalizePresentationQueue(
  state: PresentationQueueState,
): PresentationQueueState {
  const completed = new Set(state.completedPresentationEventIds ?? []);
  const unique = new Map<string, PendingPresentationEvent>();

  for (const event of state.pendingPresentationEvents ?? []) {
    if (!event?.id || completed.has(event.id)) continue;
    unique.set(event.id, event);
  }

  return {
    ...state,
    pendingPresentationEvents: sortPendingEvents(Array.from(unique.values())),
    completedPresentationEventIds: Array.from(completed).slice(-200),
  };
}
