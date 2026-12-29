import type { CareerFactPresentationPayload, PresentationEvent } from '../../game/presentationEvents';
import type { PendingPresentationEvent } from '../../game/presentationQueue';

interface FactualPresentationOverlayProps {
  event: PresentationEvent<CareerFactPresentationPayload> | PendingPresentationEvent | null;
  onDefer: (eventId: string) => void;
  onComplete: (eventId: string) => void;
}

/** Fallback 2D neutro: exibe somente dados e consequência fornecidos pelo domínio. */
export function FactualPresentationOverlay({
  event,
  onDefer,
  onComplete,
}: FactualPresentationOverlayProps) {
  if (!event) return null;
  const payload = event.payload as Partial<CareerFactPresentationPayload>;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 sm:p-5"
    >
      <section className="stadium-panel w-full max-w-lg rounded-[14px] border border-white/10 p-5 shadow-2xl sm:p-6">
        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
          Temporada {event.season} · Dia {event.day}
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold text-white">{event.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#B4C2D4]">{event.context}</p>
        {payload.headline && <h3 className="mt-5 text-base font-bold text-white">{payload.headline}</h3>}
        {payload.evidence && payload.evidence.length > 0 && (
          <ul className="mt-3 space-y-1 border-l border-white/15 pl-3 text-sm text-[#CBD5E1]">
            {payload.evidence.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
          </ul>
        )}
        {payload.consequence && (
          <p className="mt-4 text-sm leading-relaxed text-white/80">{payload.consequence}</p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-white/10 pt-4 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={() => onDefer(event.id)}
            className="focus-ring min-h-[44px] rounded-[9px] border border-white/15 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-[#CBD5E1] hover:bg-white/[0.1]"
          >
            Ver depois
          </button>
          <button
            type="button"
            onClick={() => onComplete(event.id)}
            className="btn-confirm focus-ring min-h-[44px] rounded-[9px] px-5 py-2 text-sm font-bold"
          >
            Continuar
          </button>
        </div>
      </section>
    </div>
  );
}
