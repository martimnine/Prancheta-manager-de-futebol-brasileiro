import { useEffect, useState } from 'react';
import { Briefcase, Handshake, Minus, Plus, X } from 'lucide-react';
import { formatCurrencyBRL, formatCurrencyShortBRL } from '../../game/simulationLoop';
import { DEFAULT_TRANSFER_CLAUSE_CONFIG } from '../../game/transferClauses';
import type { Club, CoachAppearance, NegotiationSession, Player } from '../../game/types';
import { POSITION_LABEL_PT } from '../../game/worldGenerator';
import { ClubCrest } from './ClubCrest';
import {
  Negotiation3DStage,
  isWebGLAvailable,
  type NegotiationMood,
} from './PressConference3DStage';

interface NegotiationModalProps {
  isOpen: boolean;
  userClub: Club;
  sellerClub: Club | null;
  player: Player | null;
  activeSession: NegotiationSession | null;
  coachAppearance?: CoachAppearance;
  clubPrimary?: string;
  economyMode?: boolean;
  onSubmitOffer: (params: {
    clubId: string;
    playerId: string;
    offerAmount: number;
    sellOnRateBps: number;
    releaseClauseAmount: number;
  }) => void;
  onClose: () => void;
}

export function NegotiationModal({
  isOpen,
  userClub,
  sellerClub,
  player,
  activeSession,
  coachAppearance,
  clubPrimary,
  economyMode = false,
  onSubmitOffer,
  onClose,
}: NegotiationModalProps) {
  const baseAsking = player ? Math.round(player.marketValue * 1.15) : 1_000_000;
  const sessionMatches =
    activeSession &&
    sellerClub &&
    player &&
    activeSession.clubId === sellerClub.id &&
    activeSession.playerId === player.id;

  const [offerAmount, setOfferAmount] = useState<number>(baseAsking);
  const [sellOnRateBps, setSellOnRateBps] = useState<number>(0);
  const [releaseClauseAmount, setReleaseClauseAmount] = useState<number>(0);

  useEffect(() => {
    if (!player) return;
    if (sessionMatches && activeSession?.counterOffer) {
      setOfferAmount(activeSession.counterOffer);
    } else {
      setOfferAmount(Math.round(player.marketValue * 1.05));
    }
    setSellOnRateBps(0);
    setReleaseClauseAmount(0);
  }, [player?.id, sellerClub?.id]);

  if (!isOpen || !sellerClub || !player) return null;

  const currentRound = sessionMatches ? activeSession!.round : 0;
  const patience = sessionMatches ? activeSession!.patience : 100;
  const isAccepted = sessionMatches && activeSession!.status === 'accepted';
  const isRejected = sessionMatches && activeSession!.status === 'rejected';
  const negotiationMood: NegotiationMood = isAccepted
    ? 'accepted'
    : isRejected
      ? 'rejected'
      : sessionMatches && (Boolean(activeSession!.counterOffer) || currentRound > 0)
        ? 'thinking'
        : 'neutral';
  const moodCaption =
    negotiationMood === 'accepted'
      ? 'Acordo fechado!'
      : negotiationMood === 'rejected'
        ? 'Negociação encerrada'
        : negotiationMood === 'thinking'
          ? 'Contraproposta na mesa'
          : 'Reunião em andamento...';
  const show3DRoom = !economyMode && isWebGLAvailable();
  const effectiveClubPrimary = clubPrimary || userClub.colors.primary || '#1D4ED8';
  const stepDelta = Math.max(100_000, Math.round(baseAsking * 0.08 / 50_000) * 50_000);
  const releaseClauseOptions = DEFAULT_TRANSFER_CLAUSE_CONFIG.releaseClauseMultipliers.map((multiple) => ({
    amount: Math.round(player.marketValue * multiple),
    multiple,
  }));
  const cashOutlay = offerAmount;
  const remainingBudget = userClub.budget - cashOutlay;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="neg-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        className="stadium-panel cut-corner-card max-h-[92dvh] w-full max-w-xl overflow-y-auto p-5"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Handshake className="h-4 w-4" style={{ color: 'var(--color-info)' }} aria-hidden="true" />
            <h2 id="neg-modal-title" className="font-display text-lg font-bold uppercase tracking-wide">
              Mesa de Negociação · Transferência
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar negociação"
            onClick={onClose}
            className="focus-ring rounded p-1.5 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* FIFA-style 3D Executive Negotiation Room */}
        {show3DRoom && (
          <div className="relative mt-3 overflow-hidden rounded border border-white/10 bg-[#0B101A]">
            <Negotiation3DStage
              negotiationMood={negotiationMood}
              clubPrimary={effectiveClubPrimary}
              sellerClubPrimary={sellerClub.colors.primary}
              coachAppearance={coachAppearance}
              sellerSeed={`director-${sellerClub.id}`}
              economyMode={economyMode}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2 text-[11px]">
              <span className="font-mono font-semibold uppercase tracking-wider text-white/90">
                {moodCaption}
              </span>
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{
                  backgroundColor:
                    negotiationMood === 'accepted'
                      ? '#10B981'
                      : negotiationMood === 'rejected'
                        ? '#EF4444'
                        : negotiationMood === 'thinking'
                          ? '#F59E0B'
                          : '#60A5FA',
                }}
              />
            </div>
          </div>
        )}

        {/* 3-Step Indicator */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-[11px] font-bold uppercase">
          {[
            { step: 1, label: '1. Proposta' },
            { step: 2, label: '2. Contraproposta' },
            { step: 3, label: '3. Fechamento' },
          ].map((s) => {
            const active =
              (s.step === 1 && currentRound === 0) ||
              (s.step === 2 && currentRound >= 1 && !isRejected) ||
              (s.step === 3 && currentRound >= 3);
            return (
              <div
                key={s.step}
                className="rounded px-2 py-1"
                style={{
                  backgroundColor: active ? 'var(--color-info)' : 'var(--color-panel-alt)',
                  color: active ? 'var(--color-on-info)' : 'var(--color-text-secondary)',
                }}
              >
                {s.label}
              </div>
            );
          })}
        </div>

        {/* Player & Seller Club Header */}
        <div className="stadium-panel-alt mt-4 flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
          <div className="flex items-center gap-3">
            <ClubCrest
              shortName={sellerClub.shortName}
              colors={sellerClub.colors}
              pattern={sellerClub.badgePattern}
              tier={sellerClub.tier}
              size="md"
            />
            <div>
              <div className="text-sm font-bold">
                <span className="font-mono mr-1.5" style={{ color: 'var(--color-info)' }}>
                  {POSITION_LABEL_PT[player.position]}
                </span>
                {player.name}
              </div>
              <div style={{ color: 'var(--color-text-secondary)' }}>
                {sellerClub.name} · {player.age} anos · OVR {player.overall} · POT {player.potential}
              </div>
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>Pedida estimada</div>
            <div className="text-sm font-bold" style={{ color: 'var(--color-action)' }}>
              {formatCurrencyBRL(baseAsking)}
            </div>
          </div>
        </div>

        {/* Director Patience Bar */}
        <div className="mt-3 text-xs">
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span style={{ color: 'var(--color-text-secondary)' }}>
              Paciência do Diretor ({sellerClub.shortName})
            </span>
            <span
              className="font-bold"
              style={{
                color: patience >= 60 ? 'var(--color-success)' : patience >= 30 ? 'var(--color-action)' : 'var(--color-danger)',
              }}
            >
              {patience}%
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-black/40">
            <div
              className="h-full transition-all"
              style={{
                width: `${patience}%`,
                backgroundColor:
                  patience >= 60 ? 'var(--color-confirm)' : patience >= 30 ? 'var(--color-action)' : 'var(--color-danger)',
              }}
            />
          </div>
        </div>

        {sessionMatches && activeSession!.lastReasons.length > 0 && (
          <div className="stadium-panel-alt mt-3 border-l-4 p-3 text-xs" style={{ borderLeftColor: isRejected ? 'var(--color-danger)' : 'var(--color-action)' }}>
            <div className="font-bold">
              {isRejected
                ? 'Negociação encerrada'
                : `Resposta da rodada ${activeSession!.round}/3`}
            </div>
            <ul className="mt-1 space-y-0.5" style={{ color: 'var(--color-text-secondary)' }}>
              {activeSession!.lastReasons.slice(0, 2).map((r, idx) => (
                <li key={idx}>• {r}</li>
              ))}
            </ul>
            {activeSession!.counterOffer && !isRejected && (
              <button
                type="button"
                onClick={() => setOfferAmount(activeSession!.counterOffer!)}
                className="mt-2 font-bold underline"
                style={{ color: 'var(--color-info)' }}
              >
                Ajustar oferta para contraproposta ({formatCurrencyBRL(activeSession!.counterOffer)})
              </button>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="mt-4 space-y-3 text-xs">
          <div className="stadium-panel-alt p-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                Valor da Proposta
              </span>
              <span className="font-mono text-base font-bold tabular-nums" style={{ color: 'var(--color-info)' }}>
                {formatCurrencyBRL(offerAmount)}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                aria-label="Diminuir oferta"
                onClick={() => setOfferAmount((v) => Math.max(200_000, v - stepDelta))}
                className="stadium-panel focus-ring rounded p-2 hover:brightness-110"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={Math.max(200_000, Math.round(baseAsking * 0.55))}
                max={Math.round(baseAsking * 1.45)}
                step={50_000}
                value={offerAmount}
                onChange={(e) => setOfferAmount(Number(e.target.value))}
                className="flex-1 accent-[#6CC4F5]"
              />
              <button
                type="button"
                aria-label="Aumentar oferta"
                onClick={() => setOfferAmount((v) => v + stepDelta)}
                className="stadium-panel focus-ring rounded p-2 hover:brightness-110"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.sell_on && <label className="stadium-panel-alt block p-2.5">
              <span className="block font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                Venda futura
              </span>
              <select
                value={sellOnRateBps}
                onChange={(e) => setSellOnRateBps(Number(e.target.value))}
                className="mt-1 w-full rounded bg-black/30 px-2 py-1 text-xs"
              >
                <option value={0}>Sem direito</option>
                {DEFAULT_TRANSFER_CLAUSE_CONFIG.allowedSellOnRatesBps.filter((rate) => rate > 0).map((rate) => (
                  <option key={rate} value={rate}>{rate / 100}% da mais-valia</option>
                ))}
              </select>
              <span className="mt-1 block text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                {DEFAULT_TRANSFER_CLAUSE_CONFIG.labels.sellOnExplanation}
              </span>
            </label>}

            {DEFAULT_TRANSFER_CLAUSE_CONFIG.enabled.release && <label className="stadium-panel-alt block p-2.5">
              <span className="block font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                Multa de liberação
              </span>
              <select
                value={releaseClauseAmount}
                onChange={(e) => setReleaseClauseAmount(Number(e.target.value))}
                className="mt-1 w-full rounded bg-black/30 px-2 py-1 text-xs"
              >
                <option value={0}>Sem multa de liberação</option>
                {releaseClauseOptions.map(({ amount, multiple }) => (
                  <option key={amount} value={amount}>
                    {formatCurrencyShortBRL(amount)} ({multiple}× valor atual)
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-[10px]" style={{ color: 'var(--color-text-secondary)' }}>
                {DEFAULT_TRANSFER_CLAUSE_CONFIG.labels.releaseExplanation}
              </span>
            </label>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-black/25 px-3 py-2 font-mono tabular-nums">
            <span style={{ color: 'var(--color-text-secondary)' }}>
              Impacto imediato: <strong>-{formatCurrencyShortBRL(cashOutlay)}</strong>
            </span>
            <span style={{ color: remainingBudget >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
              Saldo pós-acordo: {formatCurrencyShortBRL(remainingBudget)}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="stadium-panel-alt focus-ring rounded-[4px] px-4 py-2 text-xs font-semibold hover:brightness-110"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isRejected || remainingBudget < 0}
            onClick={() =>
              onSubmitOffer({
                clubId: sellerClub.id,
                playerId: player.id,
                offerAmount,
                sellOnRateBps,
                releaseClauseAmount,
              })
            }
            className="btn-confirm focus-ring inline-flex items-center gap-1.5 rounded-[4px] px-5 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Enviar Proposta Oficial</span>
          </button>
        </div>
      </div>
    </div>
  );
}
