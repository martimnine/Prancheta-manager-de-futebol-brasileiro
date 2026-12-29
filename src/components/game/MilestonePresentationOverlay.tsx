import {
  AwardsLaurelIcon,
  CalendarClockIcon,
  FormFlameIcon,
  MedalRibbonIcon,
  ShieldAlertIcon,
} from './PranchetaIcons';
import {
  resolveEffectivePresentationTier,
  type MilestonePresentationPayload,
  type PresentationEvent,
} from '../../game/presentationEvents';
import type { ScreenId } from '../../game/types';
import { ClubCrest } from './ClubCrest';

interface MilestonePresentationOverlayProps {
  event: PresentationEvent<MilestonePresentationPayload> | null;
  economyMode?: boolean;
  onDefer: (eventId: string) => void;
  onComplete: (eventId: string, navigateTo?: ScreenId) => void;
}

export function MilestonePresentationOverlay({
  event,
  economyMode = false,
  onDefer,
  onComplete,
}: MilestonePresentationOverlayProps) {
  if (!event) return null;

  const { payload, type } = event;
  const effectiveTier = resolveEffectivePresentationTier(event, { economyMode });
  const isTitle = type === 'SeasonWon';
  const isPromo = type === 'PromotionConfirmed';
  const isRelegation = type === 'RelegationConfirmed';
  const isDerby = type === 'DerbyStarted';

  const accentHex = isTitle
    ? '#FFC53D'
    : isPromo
      ? '#10B981'
      : isRelegation || type === 'BoardMeetingRequired'
        ? '#EF4444'
        : '#6CC4F5';

  const renderBadgeIcon = () => {
    if (isTitle) return <AwardsLaurelIcon className="h-5 w-5" style={{ color: accentHex }} aria-hidden="true" />;
    if (isPromo) return <MedalRibbonIcon className="h-5 w-5" style={{ color: accentHex }} aria-hidden="true" />;
    if (isDerby) return <FormFlameIcon className="h-5 w-5" style={{ color: accentHex }} aria-hidden="true" />;
    return <ShieldAlertIcon className="h-5 w-5" style={{ color: accentHex }} aria-hidden="true" />;
  };

  const targetActionLabel =
    payload.targetScreen === 'matchday'
      ? 'Ir para o Jogo'
      : payload.targetScreen === 'awards'
        ? 'Ver Premiação'
        : payload.targetScreen === 'standings'
          ? 'Ver Classificação'
          : payload.targetScreen === 'club_ops'
            ? 'Abrir Diretoria'
            : 'Continuar';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
    >
      <div
        className="stadium-panel relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[14px] border border-white/15 shadow-2xl"
        style={{
          borderTop: `3px solid ${accentHex}`,
          animation: effectiveTier === 'basic' ? undefined : 'fadeInUp 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="border-b border-white/10 bg-black/30 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: accentHex }}>
              {renderBadgeIcon()}
              <span>{payload.badgeText}</span>
            </div>
            <span className="text-[11px] font-medium tabular-nums text-[#8FA4BE]">
              Temporada {event.season} · Dia {event.day}
            </span>
          </div>
          <h2 className="mt-1.5 font-display text-xl font-bold uppercase leading-tight tracking-tight text-white break-words sm:text-2xl">
            {event.title}
          </h2>
          <p className="mt-0.5 text-xs leading-snug text-[#9EB2C9] break-words">{event.context}</p>
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          {/* Crest Spotlight */}
          <div className="flex items-center justify-center gap-4 rounded-[12px] border border-white/10 bg-black/25 px-4 py-4">
            <div className="flex flex-col items-center gap-1.5">
              <ClubCrest
                shortName={payload.clubShortName}
                colors={{ ...payload.clubColors, accent: payload.clubColors.secondary }}
                size="lg"
              />
              <span className="text-xs font-bold text-white">{payload.clubShortName}</span>
            </div>

            {isDerby && payload.opponentShortName && payload.opponentColors && (
              <>
                <span className="font-display text-xl font-bold text-[#FFC53D]">VS</span>
                <div className="flex flex-col items-center gap-1.5">
                  <ClubCrest
                    shortName={payload.opponentShortName}
                    colors={{ ...payload.opponentColors, accent: payload.opponentColors.secondary }}
                    size="lg"
                  />
                  <span className="text-xs font-bold text-white">{payload.opponentShortName}</span>
                </div>
              </>
            )}
          </div>

          <div className="space-y-1.5 text-center">
            <div className="text-base font-bold text-white">{payload.headline}</div>
            <p className="text-xs leading-relaxed text-[#CBD5E1]">{payload.subheadline}</p>
          </div>

          {payload.stats.length > 0 && (
            <div className="grid grid-cols-2 items-stretch gap-2.5 text-center">
              {payload.stats.map((st) => (
                <div
                  key={st.label}
                  className="flex flex-col justify-center rounded-[10px] border border-white/[0.08] bg-white/[0.03] px-3 py-2.5"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8FA4BE]">
                    {st.label}
                  </div>
                  <div className="mt-1 text-sm font-bold leading-snug tabular-nums text-white break-words">
                    {st.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => onDefer(event.id)}
              className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-[#CBD5E1] transition-colors hover:bg-white/[0.1] hover:text-white sm:min-h-[40px]"
            >
              <CalendarClockIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ver Depois</span>
            </button>

            <div className="flex flex-1 gap-2 sm:flex-initial sm:justify-end">
              {payload.targetScreen && (
                <button
                  type="button"
                  onClick={() => onComplete(event.id, payload.targetScreen as ScreenId)}
                  className="btn-confirm focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[8px] px-4 py-2 text-xs font-bold sm:min-h-[40px] sm:flex-initial"
                >
                  {targetActionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => onComplete(event.id)}
                className="focus-ring inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-white/15 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/[0.14] sm:min-h-[40px]"
              >
                Dispensar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
